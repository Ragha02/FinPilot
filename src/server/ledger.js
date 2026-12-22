import {effectiveRows,confirmEvidence} from '../database/evidence.js'
const reply = (x, status = 200) =>
  Response.json(x, { status, headers: { "cache-control": "no-store" } });
function cents(s) {
  if (s === "" || s == null) return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(String(s))) throw Error("Invalid rupees");
  return Math.round(Number(s) * 100);
}
export function normalize(r) {
  let { day, kind } = r,
    ref = r.ref.trim().toUpperCase(),
    party = r.party.trim(),
    against = (r.against || "").trim().toUpperCase(),
    amount = cents(r.amount),
    tax = cents(r.tax),
    reported = cents(r.reported);
  if (
    (kind !== "Invoice" &&
      day > new Date(Date.now() + 19800000).toISOString().slice(0, 10)) ||
    !ref ||
    ref.length > 60 ||
    !party ||
    party.length > 90 ||
    !["Invoice", "Receipt", "Expense"].includes(kind) ||
    !amount ||
    !/^20\d\d-\d\d-\d\d$/.test(day) ||
    new Date(day).toISOString().slice(0, 10) !== day ||
    against.length > 60 ||
    against === ref ||
    (against && kind !== "Receipt") ||
    tax > amount ||
    reported > amount
  )
    throw Error("Invalid record");
  return [ref, party, day, kind, amount, against, tax, reported];
}
export async function api(req, db) {
  const owner = req.headers.get("oai-authenticated-user-id");
  if (!owner) return reply({ error: "Sign in required" }, 401);
  const query = (sql, ...params) => db.prepare(sql).bind(...params);
  if (req.method === "POST") {
    if (
      req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type") !== "application/json"
    )
      return reply({ error: "Invalid origin or format" }, 403);
    let data;
    try {
      data = await req.json();
    } catch {
      return reply({ error: "Invalid JSON" }, 400);
    }
    const now = new Date().toISOString();
    if(data?.evidence){
      const result=await confirmEvidence(query,owner,data,cents)
      if(result.error)return reply(result,409)
    }else if (
      Array.isArray(data?.rows) &&
      data.rows.length &&
      data.rows.length <= 75
    ) {
      let batch;
      try {
        batch = data.rows.map((r) =>
          query(
            "INSERT INTO entries(id,owner,ref,party,day,kind,amount,against,tax,reported,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            crypto.randomUUID(),
            owner,
            ...normalize(r),
            now,
          ),
        );
      } catch {
        return reply(
          {
            error: "Check dates, references, types and amounts. No rows saved.",
          },
          400,
        );
      }
      try {
        await db.batch(batch);
      } catch (e) {
        if (/unique/i.test(e.message))
          return reply({ error: "Duplicate reference. No rows saved." }, 409);
        throw e;
      }
    } else if (
      ["Approved", "Rejected"].includes(data?.status) &&
      typeof data.id === "string"
    ) {
      const result = await query(
        "INSERT OR IGNORE INTO decisions(entry,owner,status,stamp) SELECT id,owner,?,? FROM entries WHERE id=? AND owner=?",
        data.status,
        now,
        data.id,
        owner,
      ).run();
      if (!result.meta.changes)
        return reply(
          { error: "Decision already recorded or record unavailable." },
          409,
        );
    } else return reply({ error: "Provide a decision or 1–75 entries" }, 400);
  } else if (req.method !== "GET") return reply({}, 405);
  return reply(await effectiveRows(query,owner));
}
