// Original approved rows stay immutable. Each subsequent confirmation carries its own source and revision.
export async function effectiveRows(query, owner) {
  const { results } = await query(
    "SELECT e.id,ref,party,day,kind,amount,against,tax,reported,created,coalesce(status,'Pending') status,stamp FROM entries e LEFT JOIN decisions d ON e.id=d.entry AND e.owner=d.owner WHERE e.owner=? ORDER BY e.rowid DESC",
    owner,
  ).all();
  const byId = new Map(results.map((r) => [r.id, r]));
  const events = await query(
    "SELECT entry,stamp,kind,value,source,revision FROM evidence WHERE owner=? ORDER BY revision",
    owner,
  ).all();
  for (const ev of events.results) {
    const row = byId.get(ev.entry);
    if (!row) continue;
    const field = ev.kind === "gst" ? "reported" : "against";
    (row.history ??= []).push({ ...ev, previous: row[field] });
    row[field] = field === "reported" ? Number(ev.value) : ev.value;
  }
  return results;
}
export async function confirmEvidence(query, owner, data, cents) {
  const records = await effectiveRows(query, owner);
  const row = records.find((r) => r.id === data.id && r.status === "Approved");
  const failure = (error) => ({ error });
  if (
    !row ||
    data.confirm !== true ||
    data.revision !== (row.history?.length || 0)
  )
    return failure("Record changed or unavailable. Refresh and review again.");
  const source = typeof data.source === "string" ? data.source.trim() : "";
  if (source.length < 3 || source.length > 120)
    return failure("Provide a source reference of 3–120 characters.");
  let value;
  if (data.evidence === "gst" && row.kind === "Invoice" && row.tax != null) {
    try {
      value = cents(data.value);
    } catch {
      return failure("Enter an amount with up to two decimal places.");
    }
    if (value == null || value > row.amount || row.reported === value)
      return failure(
        "Check the reported amount. It must differ from the last report and cannot exceed the invoice.",
      );
  } else if (data.evidence === "match" && row.kind === "Receipt") {
    const eligible = records.filter(
      (r) =>
        r.kind === "Invoice" &&
        r.status === "Approved" &&
        r.party.toLowerCase() === row.party.toLowerCase(),
    );
    const bill = eligible.find((r) => r.id === data.value);
    if (!bill || eligible.some((r) => r.ref === row.against))
      return failure(
        "Only unmatched receipts can be assigned to an approved invoice from the same party.",
      );
    const applied = records
      .filter(
        (r) =>
          r.kind === "Receipt" &&
          r.status === "Approved" &&
          r.party.toLowerCase() === bill.party.toLowerCase() &&
          r.against === bill.ref,
      )
      .reduce((n, r) => n + r.amount, 0);
    if (applied + row.amount > bill.amount)
      return failure(
        "Receipt exceeds the outstanding amount. Review manually.",
      );
    value = bill.ref;
  } else return failure("Unsupported evidence type.");
  const change = await query(
    "INSERT OR IGNORE INTO evidence(id,owner,entry,stamp,kind,value,source,revision) VALUES(?,?,?,?,?,?,?,?)",
    crypto.randomUUID(),
    owner,
    row.id,
    new Date().toISOString(),
    data.evidence,
    String(value),
    source,
    data.revision + 1,
  ).run();
  return change.meta.changes
    ? {}
    : failure("Another reviewer changed this record. Refresh and retry.");
}
