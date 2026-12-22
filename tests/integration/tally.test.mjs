import { readTally } from "../../src/services/tally.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
const req = (body) =>
  new Request("http://localhost:3000/api/tally", {
    method: "POST",
    body: JSON.stringify(body),
  });
const input = { from: "2025-01-01", to: "2025-01-31", company: "A & B <HQ>" };
const fake = (xml) => async (url, opts) => {
  assert.equal(url, "http://127.0.0.1:9000");
  assert.match(opts.body, /<TALLYREQUEST>Export<\/TALLYREQUEST>/);
  assert.match(opts.body, /A &amp; B &lt;HQ&gt;/);
  assert.match(opts.body, /20250101/);
  assert.equal(opts.redirect, "error");
  return new Response(xml);
};
for (const to of ["2025-02-01", "2024-12-31", "2025-02-30"])
  assert.equal((await readTally(req({ ...input, to }), fake(""))).status, 400);
assert.equal(
  (
    await readTally(
      req(input),
      fake("<ENVELOPE><LINEERROR>missing</LINEERROR></ENVELOPE>"),
    )
  ).status,
  502,
);
assert.equal(
  (await readTally(req(input), fake(" ".repeat(5000001)))).status,
  413,
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  await p.setContent('<div id="xmlStatus"></div>');
  await p.addScriptTag({
    content:
      "const rows=[],today=()=> '2026-01-01',money=String,$=id=>document.getElementById(id),esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');" +
      fs
        .readFileSync("src/components/tally.js", "utf8")
        .match(/function tally\(\)[\s\S]*/)[0],
  });
  const xml = await p.evaluate(() =>
    voucherXml(
      ["Receipt", "Expense"].map((kind, i) => ({
        kind,
        amount: 12345,
        party: "A & B",
        ref: "ref" + i,
        day: "2025-01-10",
      })),
      "Cash",
    ),
  );
  const report = await readTally(
    req(input),
    fake(Buffer.from("\uFEFF" + xml, "utf16le")),
  );
  assert.equal((await report.json()).xml, xml);
  const count = (payload) =>
    p.evaluate((payload) => {
      previewTally(payload);
      return document.querySelectorAll(".tv").length;
    }, payload);
  assert.equal(await count(xml), 2);
  assert.equal(
    await count(xml.replace("<DATE>", "<ISCANCELLED>Yes</ISCANCELLED><DATE>")),
    1,
  );
  assert.equal(await count(xml.replace("123.45", "123.44")), 1);
  assert.equal(await count(xml.replace("ref1", "ref0")), 1);
  assert.equal(await count("<!DOCTYPE abc>" + xml), 0);
  console.log(
    "PASS · 11 Tally checks, isolated transport and browser fixtures",
  );
} finally {
  await b.close();
}
