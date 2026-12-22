import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { graph } from "../../src/agents/graph.js";
import { analyse } from "../../src/lib/finance.js";
import assert from "node:assert/strict";
const read = (name) =>
  readFileSync(new URL("../../src/benchmarks/" + name + ".js", import.meta.url), "utf8");
const metrics = runInNewContext(
  read("data") +
    ";\n" +
    read("engine") +
    `
;({
 arithmeticMatches:bills.filter(([,,t])=>check(t)).length,
 arithmeticTotal:bills.length,
 oneRupeeErrorsDetected:bills.filter(([,,t])=>!check({...t,grand_total:t.grand_total+1})).length,
 amountMatches:bank.filter(([text,expected])=>parseAmount(text)===expected).length,
 amountTotal:bank.length,
 missing:bank.filter(([text])=>parseAmount(text)===null).length,
 wrong:bank.filter(([text,a])=>parseAmount(text)!==null&&parseAmount(text)!==a).length
})`,
  {},
  { timeout: 5000 },
);
const date = "2026-12-23";
const sale = {
  kind: "Invoice",
  ref: "INV1",
  party: "Example",
  day: "2026-12-22",
  amount: 100000,
  status: "Approved",
};
const paid = {
  ...sale,
  kind: "Receipt",
  ref: "REC1",
  against: "INV1",
  amount: 60000,
};
const later = { ...sale, day: "2027-01-06" };
const passed = [];
async function test(name, records, check) {
  const { steps, open } = await graph.invoke({ records, date });
  assert.equal(steps.length, 5);
  const by = Object.fromEntries(steps.map((s) => [s.agent, s.findings]));
  assert.equal(Object.keys(by).length, 5);
  assert.ok(by.Controller.length);
  check(by, open, analyse(records, date));
  passed.push(name);
}
await test("Empty ledger", [], (s, o, r) => assert.equal(r.cash, 0));
await test("Partial payment", [sale, paid], (s, o, r) => {
  assert.equal(o[0].amount, 40000);
  assert.equal(s.Collections.length, 1);
  assert.equal(r.cash, 60000);
});
await test("Settled invoice", [sale, { ...paid, amount: 100000 }], (s, o) => {
  assert.equal(o.length, 0);
  assert.equal(s.Collections.length, 0);
});
await test("Wrong customer", [sale, { ...paid, party: "Other" }], (s, o) => {
  assert.equal(o[0].amount, 100000);
  assert.equal(s.Reconciliation.length, 1);
});
await test(
  "Missing reference",
  [sale, { ...paid, against: "", amount: 100000 }],
  (s, o) => {
    assert.equal(o[0].amount, 100000);
    assert.equal(s.Reconciliation.length, 1);
  },
);
await test("Excess receipt", [sale, { ...paid, amount: 120000 }], (s, o) => {
  assert.equal(o.length, 0);
  assert.equal(s.Reconciliation.length, 1);
});
await test(
  "Rejected receipt and pending receipt",
  [
    sale,
    { ...paid, status: "Rejected" },
    { ...paid, ref: "REC2", status: "Pending" },
  ],
  (s, o, r) => {
    assert.equal(o[0].amount, 100000);
    assert.equal(r.cash, 0);
  },
);
await test("Duplicate candidate", [sale, { ...sale, ref: "INV2" }], (s) =>
  assert.equal(s.Invoice.length, 1),
);
await test("GST missing", [{ ...sale, tax: 1000 }], (s) =>
  assert.equal(s.GST.length, 1),
);
await test("GST differs", [{ ...sale, tax: 1000, reported: 900 }], (s) =>
  assert.equal(s.GST.length, 1),
);
await test("GST agrees", [{ ...sale, tax: 1000, reported: 1000 }], (s) =>
  assert.equal(s.GST.length, 0),
);
await test("Due today", [{ ...sale, day: date }], (s, o, r) => {
  assert.equal(s.Collections.length, 0);
  assert.equal(r.path[30].value, 0);
});
await test(
  "Projected receipt with costs",
  [later, { ...sale, ref: "COST1", kind: "Expense", amount: 10000 }],
  (s, o, r) => {
    assert.equal(r.path[30].value, 60000);
    assert.match(s.Controller[0].note, /₹600/);
  },
);
await test("Beyond horizon", [{ ...sale, day: "2027-01-23" }], (s, o, r) =>
  assert.equal(r.path[30].value, 0),
);
const triageChecks = [];
const disputed = [
  { ...sale, id: "inv", tax: 1000, reported: 900 },
  { ...paid, id: "rec", against: "" },
];
for (const [name, response, expected] of [
  [
    "Valid same-priority recommendation",
    { index: 1, reason: "Confirm allocation" },
    "Groq",
  ],
  ["Reject lower priority", { index: 2, reason: "Bypass" }, "rules"],
  ["Reject invalid index", { index: 998, reason: "Outside list" }, "rules"],
  ["Handle provider failure", null, "rules"],
]) {
  const run = await graph.invoke({
    records: disputed,
    date,
    rank: async (pool) => {
      assert.ok(
        pool.every((c) => !("ref" in c) && !("party" in c) && !("amount" in c)),
      );
      if (!response) throw new Error("Simulated unavailable service");
      return response;
    },
  });
  assert.equal(run.decision.mode, expected);
  assert.equal(
    run.decision.items[0].type,
    expected === "Groq" ? "match" : "difference",
  );
  assert.ok(run.decision.items.some((x) => x.type === "hold"));
  triageChecks.push(name);
}
console.log(
  JSON.stringify(
    { metrics, passedCount: passed.length, passed, triageChecks },
    null,
    2,
  ),
);
