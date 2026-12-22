import { createConnection } from "node:net";
const host = "127.0.0.1",
  port = 9000;
const fail = (error, status = 400) => Response.json({ error }, { status });
function probe() {
  return new Promise((resolve) => {
    const socket = createConnection({ host, port });
    const finish = (reachable) => {
      socket.destroy();
      resolve(Response.json({ reachable }));
    };
    socket.setTimeout(1600);
    socket
      .once("connect", () => finish(true))
      .once("timeout", () => finish(false))
      .once("error", () => finish(false));
  });
}
export async function readTally(req, transport = fetch) {
  const {
    from,
    to,
    company = "",
    check,
  } = (await req.json().catch(() => null)) || {};
  if (check === true) return probe();
  const valid = (x) =>
    typeof x === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(x) &&
    Number.isFinite(Date.parse(x)) &&
    new Date(x).toISOString().slice(0, 10) === x;
  if (
    !valid(from) ||
    !valid(to) ||
    from > to ||
    Date.parse(to) - Date.parse(from) > 30 * 86400000
  )
    return fail("Choose a valid range of up to 31 calendar days.");
  if (
    typeof company !== "string" ||
    company.length > 140 ||
    /[\x00-\x1f]/.test(company)
  )
    return fail("Check the company name.");
  const name = company
    .trim()
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const body = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Day Book</ID></HEADER><BODY><DESC><STATICVARIABLES>${name ? "<SVCURRENTCOMPANY>" + name + "</SVCURRENTCOMPANY>" : ""}<SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVFROMDATE TYPE="Date">${from.replaceAll("-", "")}</SVFROMDATE><SVTODATE TYPE="Date">${to.replaceAll("-", "")}</SVTODATE></STATICVARIABLES></DESC></BODY></ENVELOPE>`;
  try {
    const r = await transport("http://127.0.0.1:9000", {
      method: "POST",
      redirect: "error",
      body,
      headers: { "Content-Type": "text/xml;charset=utf-8" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok)
      return fail(
        "The local service returned HTTP " +
          r.status +
          ". Check the TallyPrime HTTP service.",
        502,
      );
    let size = 0;
    const chunks = [];
    for await (const chunk of r.body) {
      size += chunk.length;
      if (size > 5000000)
        return fail("Choose a shorter range. The response exceeded 5 MB.", 413);
      chunks.push(chunk);
    }
    const b = Buffer.concat(chunks);
    const xml = new TextDecoder(
      b[0] === 255 || b[1] === 0
        ? "utf-16le"
        : b[0] === 254
          ? "utf-16be"
          : "utf-8",
    ).decode(b);
    if (
      !/<ENVELOPE[\s>]/.test(xml) ||
      /<!(DOCTYPE|ENTITY)/i.test(xml) ||
      /<LINEERROR[\s>]|<STATUS>\s*0\s*<\/STATUS>/.test(xml)
    )
      return fail(
        "The service returned an unexpected report or a Tally error. Check the company name and date range.",
        502,
      );
    return Response.json({ xml });
  } catch {
    return fail(
      "No Day Book response on 127.0.0.1:9000. Check TallyPrime or open a Day Book XML file.",
      503,
    );
  }
}
