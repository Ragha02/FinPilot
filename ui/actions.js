const actionLabels = {
  duplicate: "Check duplicate",
  missing: "Verify reported GST",
  difference: "Check GST difference",
  hold: "Hold reminder",
  collect: "Review reminder",
  match: "Match receipt",
};
function tasks() {
  const items = candidates(rows, today(), analyse(rows, today()).open);
  app
    .querySelector(".stats")
    .insertAdjacentHTML(
      "afterend",
      `<section class=actionPanel><div class=flex><h2>Next actions &nbsp;<mark>${items.length}</mark></h2><button id=prioritize onclick="prioritize()">${icons.workflow} Ask controller</button></div><div class=hint>Only issue types and counts go to Groq for ranking.</div><div id=advice role=status></div><div id=actions></div></section>`,
    );
  displayCases(items);
}
function displayCases(items) {
  $("actions").innerHTML =
    items
      .map((item) => {
        const r = rows.find((x) => x.id === item.id);
        if (!r) return "";
        const text = {
          missing:
            "Invoice GST " + money(r.tax) + " · No independent amount recorded",
          difference:
            money(r.tax) + " invoiced · " + money(r.reported) + " reported",
          match:
            item.choices?.length + " possible invoices · " + money(r.amount),
          duplicate: "Same details as " + item.other,
          hold: "Check unallocated receipts or duplicate invoices first.",
          collect: "Past due · No reminder sent",
        }[item.type];
        return `<div class="flex caseLine"><div><b>${esc(r.party)}</b> · ${esc(r.ref)}<div class=muted>${esc(text)}</div></div><button onclick="caseAction('${r.id}','${item.type}')">${actionLabels[item.type]} →</button></div>`;
      })
      .join("") || "<p>No exceptions detected in the current ledger.</p>";
  $("prioritize").disabled = !items.length;
}
async function prioritize() {
  const button = $("prioritize"),
    out = $("advice");
  button.disabled = true;
  out.textContent = "Checking ledger and ranking actions…";
  try {
    const { decision } = await call("runs", { triage: true });
    if (out !== $("advice")) return;
    out.textContent = decision.items.length
      ? decision.mode +
        " · " +
        decision.items[0].ref +
        " · " +
        (decision.reason || "Review this item first.")
      : "No open cases.";
    displayCases(decision.items);
  } catch (e) {
    out.textContent = e.message;
  } finally {
    button.disabled = false;
  }
}
function caseAction(id, type) {
  const r = rows.find((x) => x.id === id);
  if (!r) return;
  if (type === "duplicate" || type === "hold") return review(id);
  if (type === "collect")
    return openBox(
      "Reminder draft",
      `<p>Hello ${esc(r.party)}, could you confirm the payment date for the remaining ${money(remaining(r, approved()))} on invoice ${esc(r.ref)}, due ${r.day}?</p><small>Check recent bank activity before contacting the customer. No message has been sent.</small>`,
    );
  const gst = type !== "match";
  const options = analyse(rows, today()).open.filter(
    (x) =>
      x.party.toLowerCase() === r.party.toLowerCase() && x.amount >= r.amount,
  );
  const field = gst
    ? `<label>Reported GST (₹)<input name=value required min=0 max="${r.amount / 100}" type=number step=.01 placeholder="From a separate record"></label>`
    : `<label>Outstanding invoice<select name=value required><option value="">Choose invoice</option>${options.map((x) => '<option value="' + x.id + '">' + esc(x.ref) + " · " + money(x.amount) + " open</option>").join("")}</select></label>`;
  openBox(
    gst ? "Compare reported GST" : "Link an existing receipt",
    `<p>${esc(r.party)} · ${esc(r.ref)}</p><big>${money(gst ? r.tax : r.amount)}</big><p>${gst ? "GST on this invoice. Compare it with a separate sales tax report. If you have no independent record, leave this open." : "This receipt already counts towards cash. Linking it reduces the unpaid invoice balance without adding cash again."}</p>`,
  );
  if (!gst && !options.length) {
    $("err").textContent =
      "No eligible same-party invoice has enough outstanding balance. Review manually.";
    return;
  }
  modal.insertAdjacentHTML(
    "beforeend",
    `<form id=proof>${field}<label>Source reference<input required minlength=3 maxlength=120 name=source placeholder="${gst ? "Report name and period" : "Payment advice reference"}"></label><p id=effect></p><label><input type=checkbox required style="display:inline;width:auto"> I checked the source and confirm this change.</label><button class="primary space">Save evidence</button></form>`,
  );
  const form = $("proof");
  form.oninput = () => {
    const v = form.elements.value.value;
    $("effect").textContent = !v
      ? ""
      : gst
        ? r.tax === Math.round(Number(v) * 100)
          ? "Amounts match."
          : "Difference " + money(Math.abs(r.tax - Math.round(Number(v) * 100)))
        : "Remaining after link " +
          money(options.find((x) => x.id === v).amount - r.amount);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    save({
      id,
      evidence: gst ? "gst" : "match",
      revision: r.history?.length || 0,
      confirm: true,
      ...Object.fromEntries(new FormData(form)),
    });
  };
}
function recordPayment(id) {
  const r = rows.find((x) => x.id === id);
  modal.close();
  entry();
  const fields = $("form").elements;
  fields.party.value = r.party;
  fields.against.value = r.ref;
  fields.amount.max = remaining(r, approved()) / 100;
  $("form").insertAdjacentHTML(
    "afterbegin",
    "<p>Outstanding " +
      money(remaining(r, approved())) +
      ". Enter only money received. Use the actual payment reference and date.</p>",
  );
}
function showEvidence(r) {
  if (r.history)
    modal.insertAdjacentHTML(
      "beforeend",
      "<h3>Evidence history</h3>" +
        r.history
          .map(
            (e) =>
              "<div class=line>" +
              esc(e.source) +
              " · " +
              (e.kind === "gst" ? money(Number(e.value)) : esc(e.value)) +
              "<br><small>" +
              new Date(e.stamp).toLocaleString() +
              "</small></div>",
          )
          .join(""),
    );
  if (r.kind === "Invoice" && r.status === "Approved") {
    const n = remaining(r, approved());
    modal.insertAdjacentHTML(
      "beforeend",
      `<div class=line><b>${n < 0 ? "Overpaid" : "Outstanding"} · ${money(Math.abs(n))}</b> ${n > 0 ? `<button onclick="recordPayment('${r.id}')">Record receipt</button>` : ""}</div>`,
    );
  }
}
