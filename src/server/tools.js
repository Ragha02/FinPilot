import { readTally } from "../services/tally.js";
import { respond } from "../services/groq.js";
import { graph } from "../agents/graph.js";
import { analyse } from "../lib/finance.js";
import { api } from "./ledger.js";
const json = (x, status = 200) =>
  Response.json(x, { status, headers: { "cache-control": "no-store" } });
export async function tools(req, env, path) {
  const owner = req.headers.get("oai-authenticated-user-id");
  if (!owner) return json({ error: "Sign in required" }, 401);
  const db = env.DB;
  if (req.method === "GET" && path === "/api/runs") {
    const { results } = await db
      .prepare(
        "SELECT id,stamp,steps FROM traces WHERE owner=? ORDER BY rowid DESC LIMIT 10",
      )
      .bind(owner)
      .all();
    return json({
      runs: results.map((x) => ({ ...x, steps: JSON.parse(x.steps) })),
      ai: !!process.env.GROQ_API_KEY,
    });
  }
  if (
    req.method !== "POST" ||
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return json({ error: "Invalid request" }, 403);
  if (path === "/api/tally") return readTally(req);
  const records = await (
    await api(new Request(req.url, { headers: req.headers }), db)
  ).json();
  const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  if (path === "/api/runs") {
    const id = crypto.randomUUID(),
      stamp = new Date().toISOString();
    const input = await req.json().catch(() => ({}));
    const rank =
      input?.triage === true
        ? async (cases) => {
            const res = await respond(
              new Request(req.url, {
                method: "POST",
                body: JSON.stringify({ cases }),
              }),
              null,
              "/internal/triage",
            );
            if (!res.ok) throw Error("Unavailable");
            return JSON.parse((await res.json()).answer);
          }
        : undefined;
    const report = await graph.invoke({ records, date, rank });
    const steps = report.steps.map((s) => ({
      ...s,
      count: s.findings.length,
      findings: s.findings.slice(0, 50),
    }));
    await db
      .prepare("INSERT INTO traces(id,owner,stamp,steps) VALUES(?,?,?,?)")
      .bind(id, owner, stamp, JSON.stringify(steps))
      .run();
    return json({ id, stamp, steps, decision: report.decision });
  }
  return respond(req, analyse(records, date), path);
}
