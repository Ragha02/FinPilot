export function candidates(records, date, open) {
  const list = [],
    hold = new Set(),
    seen = new Map();
  const bills = records.filter(
    (r) => r.kind === "Invoice" && r.status === "Approved",
  );
  const add = (r, type, priority, details = {}) =>
    list.push({ id: r.id, ref: r.ref, type, priority, ...details });
  for (const r of records.filter((x) => x.status !== "Rejected")) {
    const key = JSON.stringify([
      r.kind,
      r.party.toLowerCase(),
      r.day,
      r.amount,
    ]);
    if (seen.has(key)) {
      const prev = seen.get(key);
      add(r, "duplicate", 0, { other: prev.ref });
      hold.add(prev.id);
      hold.add(r.id);
    }
    seen.set(key, r);
    if (
      r.kind === "Invoice" &&
      r.status === "Approved" &&
      r.tax != null &&
      r.tax !== r.reported
    )
      add(
        r,
        r.reported == null ? "missing" : "difference",
        r.reported == null ? 3 : 1,
      );
    if (r.kind !== "Receipt") continue;
    const same = (b) => b.party.toLowerCase() === r.party.toLowerCase();
    if (
      r.status === "Approved" &&
      bills.some((b) => same(b) && b.ref === r.against)
    )
      continue;
    const possible = open.filter(same);
    possible.forEach((b) => hold.add(b.id));
    if (r.status === "Approved")
      add(r, "match", 1, {
        choices: possible.filter((b) => b.amount >= r.amount).map((b) => b.id),
      });
  }
  for (const b of open)
    if (b.day < date) add(b, hold.has(b.id) ? "hold" : "collect", 2);
  return list.sort((a, b) => a.priority - b.priority);
}
export async function choose(items, ask) {
  if (!items.length) return { mode: "rules", items };
  const pool = items.slice(0, 15);
  const allowed = pool.map((c, i) => ({
    index: i,
    type: c.type,
    priority: c.priority,
    options: c.choices?.length ?? 0,
  }));
  try {
    const { index, reason } = await ask(allowed);
    if (
      !Number.isInteger(index) ||
      !pool[index] ||
      pool[index].priority !== pool[0].priority ||
      typeof reason !== "string" ||
      !reason.trim()
    )
      throw Error("Invalid recommendation");
    return {
      mode: "Groq",
      reason: reason.slice(0, 320),
      items: [pool[index], ...items.filter((c) => c !== pool[index])],
    };
  } catch {
    return {
      mode: "rules",
      reason:
        "AI ranking unavailable or outside policy. Showing local priorities.",
      items,
    };
  }
}
