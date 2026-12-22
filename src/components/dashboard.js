const pages = ["Overview", "Ledger", "Review queue", "Audit log", "Benchmarks","Agent runs","Forecast","Assistant","TallyPrime"],
  glyph = [
    "layout-dashboard",
    "wallet",
    "list-checks",
    "history",
    "flask-conical","refresh-cw","chart-no-axes-combined","circle-check","landmark",
  ];
const $ = (id) => document.getElementById(id),
  app = $("app"),
  modal = $("modal"),
  menu = $("menu");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const money = (n) =>
  "₹" +
  (n / 100).toLocaleString("en-IN", {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
const day = (d) => new Date(d + 19800000).toISOString().slice(0, 10),
  today = () => day(Date.now()),
  nice = (s) =>
    new Date(s + "T00:00:00Z").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
let rows = [],
  page = Math.max(0,routes.indexOf(location.hash.slice(1))),
  range = 30,
  version = "",
  serial = 0,
  search = "",
  filter = "All",
  points = [],
  busy = false;
async function load(payload) {
  const seq = ++serial;
  try {
    const r = await fetch(
      "/api/ledger",
      payload
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        : { cache: "no-store" },
    );
    if (!r.ok) throw Error((await r.json()).error || "Server unavailable");
    const data = await r.json();
    if (seq !== serial) return;
    $("sync").textContent =
      "●  Synced · " + new Date().toLocaleTimeString("en-IN");
    const v = JSON.stringify(data);
    if (v !== version || payload) {
      rows = data;
      version = v;
      draw();
    }
    if (payload) modal.close();
  } catch (e) {
    $("sync").textContent = "Sync failed · Retrying";
    if ($("err")) $("err").textContent = e.message;
  }
}
async function save(payload) {
  if (busy) return;
  busy = true;
  try {
    await load(payload);
  } finally {
    busy = false;
  }
}
setInterval(() => {
  if (!busy && !document.hidden) load();
}, 5000);
window.onfocus = () => {
  if (!busy) load();
};
function go(i) {
  if(location.hash!=='#'+routes[i])history.pushState({},'', '#'+routes[i])
  page = i;
  search = "";
  filter = "All";
  draw();
}
window.onpopstate=()=>{page=Math.max(0,routes.indexOf(location.hash.slice(1)));draw()}
function approved() {
  return rows.filter((r) => r.status === "Approved");
}
function remaining(r, book) {
  return (
    r.amount -
    book
      .filter(
        (x) =>
          x.kind === "Receipt" &&
          x.against === r.ref &&
          x.party.toLowerCase() === r.party.toLowerCase(),
      )
      .reduce((a, x) => a + x.amount, 0)
  );
}
function flags(r, book) {
  let out = [];
  if (r.tax != null && r.reported != null && r.tax !== r.reported)
    out.push("GST difference " + money(Math.abs(r.tax - r.reported)));
  if (r.kind === "Receipt" && r.against) {
    const bill = book.find((x) => x.kind === "Invoice" && x.ref === r.against);
    if (!bill) out.push("No approved invoice for " + r.against);
    else if (bill.party.toLowerCase() !== r.party.toLowerCase())
      out.push("Party mismatch");
    else {
      const n =
        remaining(bill, book) - (r.status === "Approved" ? 0 : r.amount);
      out.push(
        n === 0
          ? "Fully matched"
          : n > 0
            ? money(n) + " outstanding"
            : money(-n) + " overpaid",
      );
    }
  }
  if (
    r.kind === "Invoice" &&
    r.status === "Approved" &&
    r.day < today() &&
    remaining(r, book) > 0
  )
    out.push(money(remaining(r, book)) + " overdue");
  return out.join(" · ");
}
function draw() {
  const pending = rows.filter((r) => r.status === "Pending");
  menu.innerHTML = pages
    .map(
      (t, i) =>
        `<button class="${page === i ? "active" : ""}" onclick="go(${i})">${icons[glyph[i]]}${t} ${i === 2 ? pending.length : ""}</button>`,
    )
    .join("");
  if(page>4)return workspace(page);
  app.innerHTML = `<div class=flex><h1>${page ? pages[page] : "Finance overview"}</h1><div class=flex>${page < 3 ? `<button onclick="intake()">${icons["scan-line"]} Scan invoice</button><button onclick="importer()">${icons.upload} Import CSV</button><button class=primary onclick="entry()">${icons.plus} Add entry</button>` : page === 3 ? '<button onclick="download()">Export CSV</button>' : '<button class=primary onclick="draw()">Run benchmark</button>'}</div></div>`;
  if (page === 4) return lab();
  if (!page) {overview(pending);tasks()}
  app.insertAdjacentHTML(
    "beforeend",
    `<section><div class="flex toolbar"><h2>${["Needs review", "All transactions", "Pending decisions", "Record history"][page]}</h2>${page === 0 ? '<button onclick="go(2)">View queue →</button>' : `<div class=flex><input type=search value="${esc(search)}" placeholder="Search party or reference" oninput="search=this.value;list()"><select aria-label="Type" onchange="filter=this.value;list()">${["All", "Invoice", "Receipt", "Expense"].map((t) => "<option " + (t === filter ? "selected" : "") + ">" + t + "</option>").join("")}</select></div>`}</div><div id=records></div></section>`,
  );
  list();
}
function list() {
  const book = approved();
  let a = rows.filter(
    (r) =>
      (page === 1 || page === 3 || r.status === "Pending") &&
      (filter === "All" || r.kind === filter) &&
      (r.party + " " + r.ref).toLowerCase().includes(search.toLowerCase()),
  );
  if (!page) a = a.slice(0, 5);
  if (page === 3)
    a.sort((a, b) =>
      (b.stamp || b.created).localeCompare(a.stamp || a.created),
    );
  $("records").innerHTML =
    a
      .map(
        (r) =>
          `<div class=row><div><b>${esc(r.party)}</b><br><small>${esc(r.ref)}</small></div><span>${r.kind}<br><small>${r.day}</small></span><span>${page === 3 ? r.status+" · "+new Date(r.stamp || r.created).toLocaleString() : esc(flags(r, book)) || r.status}</span><b>${money(r.amount)}</b><button onclick="review('${r.id}')">${r.status === "Pending" ? "Review" : "Details"} →</button></div>`,
      )
      .join("") ||
    "<div class=empty>" +
      (rows.length
        ? (!page?"No entries waiting for approval.":"No matching records.")
        : "Add an entry or import transactions to start your ledger.") +
      "</div>";
}
function overview(pending) {
  const book = approved(),
    sum = (kind) =>
      book.filter((r) => r.kind === kind).reduce((n, r) => n + r.amount, 0);
  const inc = sum("Receipt"),
    out = sum("Expense"),
    balance = inc - out,
    bills = book.filter((r) => r.kind === "Invoice");
  const due = bills.reduce((v, r) => v + Math.max(0, remaining(r, book)), 0);
  const overdue = bills
    .filter((r) => r.day < today())
    .reduce((v, r) => v + Math.max(0, remaining(r, book)), 0);
  app.insertAdjacentHTML(
    "beforeend",
    `<div class=stats>${["Cash balance", "Receipts", "Expenses", "Receivables"].map((s, i) => `<section><div class=flex><small>${s}</small>${icons[["wallet", "arrow-down-left", "arrow-up-right", "receipt-text"][i]]}</div><big>${money([balance, inc, out, due][i])}</big></section>`).join("")}</div>
 <div class=grid><section><div class=flex><h2>Cash balance · INR</h2><select aria-label="History" onchange="range=+this.value;chart()">${[7, 30, 90].map((n) => '<option value="' + n + '" ' + (range === n ? "selected" : "") + ">Last " + n + " days</option>").join("")}</select></div><div id=plot></div></section>
 <section><h2>Financial checks</h2><div class=line>Overdue receivables <b class=red>${money(overdue)}</b><div class=bar><div style="background:#e89749;width:${due ? (overdue / due) * 100 : 0}%"></div></div></div><div class="flex line">GST differences <b>${rows.filter((r) => r.status !== "Rejected" && r.tax != null && r.reported != null && r.tax !== r.reported).length}</b></div><div class="flex line">Awaiting approval <mark>${pending.length}</mark></div><small>Totals include all approved entries. Invoices affect cash only on receipt.</small></section></div>`,
  );
  chart();
  if(!inc && !out){
    const explain=()=>{$("plot").insertAdjacentHTML("beforeend",'<div class="emptyChart"><b>No cash movements yet</b>Approve a receipt or expense to see it here.</div>')}
    explain()
    $("plot").parentElement.querySelector("select").addEventListener("change",explain)
  }
}
function chart() {
  const a = approved().filter((r) => r.kind !== "Invoice");
  points = Array.from({ length: range }, (_, i) => {
    const d = day(Date.now() - (range - 1 - i) * 86400000);
    return [
      d,
      a.reduce(
        (v, r) =>
          v + (r.day <= d ? r.amount * (r.kind === "Expense" ? -1 : 1) : 0),
        0,
      ),
    ];
  });
  let vals = points.map((p) => p[1]),
    min = Math.min(0, ...vals),
    max = Math.max(0, ...vals),
    y = (v) => 166 - ((v - min) * 150) / (max - min || 1);
  const path = vals
    .map((v, i) => (i ? "L" : "M") + (i * 600) / (range - 1) + " " + y(v))
    .join(" ");
  $("plot").innerHTML =
    `<div id=tip class=hint></div><svg class=graph viewBox="-5 0 610 180" preserveAspectRatio="none" onpointermove="hoverGraph(event)" onpointerleave="point(range-1)" role=img aria-label="Daily closing balance"><defs><linearGradient id=g x2="0" y2="1"><stop stop-color="#2cc9a5" stop-opacity=".4"/><stop offset="1" stop-color="#2cc9a5" stop-opacity=".02"/></linearGradient></defs><path d="M0 16H600M0 66H600M0 116H600M0 166H600" stroke="#d8e1e8" stroke-dasharray="4 4"/><path fill="url(#g)" d="${path}L600 177H0Z"/><path d="${path}" fill="none" stroke="#07977e" stroke-width="3" vector-effect="non-scaling-stroke"/><circle id=dot r=5 fill="#087868"/></svg><div class="flex hint">${[0, 0.33, 0.66, 1].map((f) => "<span>" + nice(points[Math.round(f * (range - 1))][0]) + "</span>").join("")}</div>`;
  window.point = (i) => {
    let [d, v] = points[i];
    $("tip").textContent = nice(d) + " · " + money(v);
    $("dot").setAttribute("cx", (i * 600) / (range - 1));
    $("dot").setAttribute("cy", y(v));
  };
  point(range - 1);
}
function hoverGraph(e) {
  const b = e.currentTarget.getBoundingClientRect();
  point(
    Math.max(
      0,
      Math.min(
        range - 1,
        Math.round(((e.clientX - b.left) / b.width) * (range - 1)),
      ),
    ),
  );
}
function openBox(title, body) {
  modal.innerHTML = `<div class=flex><h2>${title}</h2><button aria-label=Close onclick="modal.close()">${icons.x}</button></div>${body}<div id=err role=alert class=error></div>`;
  modal.showModal();
}
function entry() {
  openBox(
    "Add ledger entry",
    `<form id=form><div class=fields><label>Type<select name=kind onchange="typeChange(this.value)"><option>Receipt</option><option>Expense</option><option>Invoice</option></select></label><label>Reference<input name=ref maxlength=60 required></label><label>Party<input name=party maxlength=90 required></label><label>Amount (₹)<input name=amount type=number step=.01 min=.01 required></label><label><span id=dateLabel>Date</span><input name=day type=date value="${today()}" max="${today()}" required></label><label id=linkBill>Invoice reference<input name=against placeholder=Optional></label><label>GST (₹)<input name=tax type=number step=.01 min=0></label><label>Reported GST (₹)<input name=reported type=number step=.01 min=0></label></div><p>Use a unique reference. Check entries before approval. Recorded decisions are final.</p><button class=primary>Submit for review</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    save({ rows: [Object.fromEntries(new FormData(e.target))] });
  };
}
function typeChange(k) {
  $("dateLabel").textContent = k === "Invoice" ? "Due date" : "Date";
  $("form").elements.day.max = k === "Invoice" ? "2099-12-31" : today();
  $("linkBill").hidden = k !== "Receipt";
  $("form").elements.against.disabled = k !== "Receipt";
}
function review(id) {
  const r = rows.find((r) => r.id === id);
  openBox(
    r.kind + " · " + esc(r.ref),
    `<h3>${esc(r.party)}</h3><big>${money(r.amount)}</big><p>${r.kind === "Invoice" ? "Due" : "Date"} · ${r.day} · ${r.status}</p>${r.against ? "Invoice " + esc(r.against) : ""}<p>GST · ${r.tax == null ? "—" : money(r.tax)} &nbsp; Reported · ${r.reported == null ? "—" : money(r.reported)}</p><b>${esc(flags(r, approved()))}</b><p>Created · ${new Date(r.created).toLocaleString()}</p>${r.stamp ? "Decision · " + new Date(r.stamp).toLocaleString() : `<p>Approval records this entry in your ledger. No funds move and no messages are sent.</p><div class=flex><button onclick="save({id:'${id}',status:'Rejected'})">Reject</button><button class=primary onclick="save({id:'${id}',status:'Approved'})">Approve</button></div>`}`,
  );
  showEvidence(r)
}
const columns = [
  "ref",
  "party",
  "day",
  "kind",
  "amount",
  "against",
  "tax",
  "reported",
];
function csv(text) {
  let a = [],
    r = [],
    s = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (c === '"') {
      if (q && text[i + 1] === '"') {
        s += '"';
        i++;
      } else q = !q;
    } else if (!q && (c === "," || c === "\n")) {
      r.push(s.trim());
      s = "";
      if (c === "\n") {
        if (r.some(Boolean)) a.push(r);
        r = [];
      }
    } else s += c;
  }
  r.push(s.trim());
  if (r.some(Boolean)) a.push(r);
  if (
    q ||
    a.shift()?.join(",") !== columns.join(",") ||
    a.length < 1 ||
    a.length > 75 ||
    a.some((x) => x.length !== 8)
  )
    throw Error("Use the exact header and 1–75 rows with eight fields.");
  return a.map((x) => Object.fromEntries(columns.map((k, i) => [k, x[i]])));
}
function importer() {
  openBox(
    "Import transactions",
    `<p>Use Invoice, Receipt or Expense. Enter dates as YYYY-MM-DD (due date for invoices) and amounts in rupees. Leave optional fields blank.</p><a download="ledger.csv" href="data:text/csv,${columns.join(",")}%0A">Download CSV header</a><p><input type=file id=file accept=".csv" style="max-width:100%"></p><div id=preview></div>`,
  );
  $("file").onchange = async (e) => {
    let f = e.target.files[0];
    $("preview").innerHTML = "";
    $("err").textContent = "";
    if (!f) return;
    try {
      if (f.size > 100000) throw Error("File exceeds 100 KB");
      const records = csv(await f.text());
      $("preview").innerHTML =
        "<div class=clip>" +
        records
          .map(
            (r) =>
              "<p>" +
              esc([r.ref, r.party, r.day, r.kind, "₹" + r.amount].join(" · ")) +
              "</p>",
          )
          .join("") +
        "</div><button class=primary id=submitBatch>Submit " +
        records.length +
        " for review</button>";
      $("submitBatch").onclick = () => save({ rows: records });
    } catch (e) {
      $("err").textContent = e.message;
    }
  };
}
function download() {
  const keys = columns.concat(["status", "created", "stamp"]);
  const content = [
    keys.join(","),
    ...rows.map((r) =>
      keys
        .map((k) => {
          let s = String(r[k] ?? "");
          if (["amount", "tax", "reported"].includes(k) && s)
            s = String(Number(s) / 100);
          return (
            '"' + (/^[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"'
          );
        })
        .join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = "finpilot-audit.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function lab() {
  evaluate().forEach((rows, i) => {
    const bad = rows.filter((x) => !x[0]);
    app.innerHTML += `<section><h2>${i ? "Bank amount extraction" : "GST invoice arithmetic"}</h2><big>${rows.length - bad.length} / ${rows.length}</big>${i ? "Exact matches on unseen-format bank messages using regular expressions." : "Taxable value plus taxes and rounding compared with supplied totals. No OCR performed."}<details><summary>${bad.length ? "Inspect " + bad.length + " misses" : "Inspect five samples"}</summary>${(bad.length ? bad : rows.slice(0, 5)).map((x) => `<p>${esc(x[1])}<br><b>${esc(x[2])}</b></p>`).join("")}</details></section>`;
  });
  app.innerHTML +=
    '<p>Adapted fields from <a href="https://huggingface.co/datasets/Divya52/indian-gst-invoices">Divya52 / Indian GST invoices</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> and <a href="https://huggingface.co/datasets/TARizvi/indian-bank-txn-parsing">TARizvi / Indian bank transactions</a> · <a href="LICENSE.txt">Apache 2.0</a>.</p>';
}
load();
