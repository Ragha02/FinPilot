import assert from "node:assert/strict";
import { api } from "../../src/server/ledger.js";
import { analyse } from "../../src/lib/finance.js";
import { graph } from "../../src/agents/graph.js";
process.env.DB_PATH = ":memory:";
const { DB } = await import("../../src/database/connection.js");
async function send(body, status = 200) {
  const res = await api(
    new Request("http://localhost:3000/api/ledger", {
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "oai-authenticated-user-id": "tester",
      },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    }),
    DB,
  );
  const data = await res.json();
  assert.equal(res.status, status, data.error);
  return data;
}
const base = { day: "2025-01-01", party: "Example Co" };
const items = await send({
  rows: [
    { ...base, ref: "INV1", kind: "Invoice", amount: 118000, tax: 18000 },
    { ...base, kind: "Receipt", amount: 97500, ref: "P1" },
    { ...base, kind: "Receipt", amount: 25000, ref: "P2" },
    { ...base, kind: "Receipt", amount: 100, ref: "P3", party: "Someone else" },
  ],
});
for (const r of items) await send({ id: r.id, status: "Approved" });
const id = (ref) => items.find((x) => x.ref === ref).id;
const data = {
  confirm: true,
  source: "Independent test evidence",
  revision: 0,
};
const gst = { ...data, id: id("INV1"), evidence: "gst", value: "16200" };
const match = { ...data, id: id("P1"), evidence: "match", value: id("INV1") };
const date = "2025-02-02";
const rank = async () => ({ index: 0, reason: "Check source." });
const pre = await graph.invoke({ records: await send(), date, rank });
assert(pre.decision.items.some((x) => x.type === "hold"));
assert.match(
  pre.steps.find((s) => s.agent === "Collections").findings[0].note,
  /Reminder held/,
);
await send({ ...gst, confirm: false }, 409);
await send({ ...gst, value: "-2" }, 409);
assert.equal(analyse(await send(gst), date).gst.length, 1);
await send(gst, 409);
await send({ ...gst, value: "18000", revision: 1 });
await send({ ...match, id: id("P3") }, 409);
const before = analyse(await send(), date);
const post = analyse(await send(match), date);
assert.equal(post.cash, before.cash);
assert.equal(post.open[0].amount, 2050000);
assert.equal(post.gst.length, 0);
assert.equal(post.book.find((x) => x.ref === "INV1").history.length, 2);
await send(match, 409);
await send({ ...match, id: id("P2") }, 409);
assert.equal((await send()).find((x) => x.ref === "INV1").reported, 1800000);
console.log(
  "PASS: GST corrections, immutable history, stale edits, reminder hold, party checks, partial receipt and over-allocation rejection",
);
