import { DB } from "../../../database/connection.js";
import { api } from "../../../server/ledger.js";
import { tools } from "../../../server/tools.js";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request) {
  const host = request.headers.get("host");
  if (!/^(localhost|127\.0\.0\.1):3000$/.test(host))
    return new Response("Local access only", { status: 403 });
  const headers = new Headers(request.headers);
  headers.set("oai-authenticated-user-id", "local");
  const path = new URL(request.url).pathname;
  if (
    ![
      "/api/ledger",
      "/api/runs",
      "/api/ask",
      "/api/scan",
      "/api/tally",
    ].includes(path)
  )
    return new Response("Missing", { status: 404 });
  const req = new Request("http://" + host + path, {
    method: request.method,
    headers,
    body: request.method === "POST" ? await request.text() : undefined,
  });
  return path === "/api/ledger" ? api(req, DB) : tools(req, { DB }, path);
}
export { handle as GET, handle as POST };
