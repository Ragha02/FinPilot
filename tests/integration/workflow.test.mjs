import { chromium } from "playwright";
import assert from "node:assert/strict";
import { api } from "../../src/server/ledger.js";
process.env.DB_PATH = ":memory:";
const { DB } = await import("../../src/database/connection.js");
const url = "http://localhost:3000/api/ledger";
const submit = async (body) =>
  api(
    new Request(url, {
      method: body ? "POST" : "GET",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
        "oai-authenticated-user-id": "fixture",
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    DB,
  );
const base = { party: "Fixture Traders", day: "2025-01-01" };
const created = await submit({
  rows: [
    { ...base, ref: "FIX1", kind: "Invoice", amount: 118000, tax: 18000 },
    { ...base, ref: "REC1", kind: "Receipt", amount: 97500 },
  ],
});
for (const row of await created.json())
  await submit({ id: row.id, status: "Approved" });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(7000);
  await p.route("**/api/ledger", async (route) => {
    const req = route.request();
    const response = await submit(
      req.method() === "POST" ? req.postDataJSON() : null,
    );
    await route.fulfill({
      status: response.status,
      json: await response.json(),
    });
  });
  await p.goto("http://localhost:3000");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  async function confirm() {
    await p.locator("#proof [name=source]").fill("Reference A");
    await p.locator("#proof input[type=checkbox]").check();
    await click("Save evidence");
    await p.locator("dialog").waitFor({ state: "hidden" });
  }
  await click("Verify reported GST →");
  await p.locator("#proof [name=value]").fill("18000");
  await confirm();
  await click("Match receipt →");
  await p.locator("#proof select").selectOption({ index: 1 });
  await confirm();
  await p.reload();
  await p.getByText("₹20,500", { exact: true }).first().waitFor();
  await click("Ledger");
  await p
    .locator(".row")
    .filter({ hasText: "FIX1" })
    .getByRole("button")
    .click();
  assert.match(await p.locator("dialog").innerText(), /Reference A/);
  await click("Record receipt");
  assert.equal(await p.locator("[name=against]").inputValue(), "FIX1");
  console.log(
    "PASS: browser with isolated SQLite, GST evidence, receipt allocation, reload, history and next payment",
  );
} finally {
  await browser.close();
}
