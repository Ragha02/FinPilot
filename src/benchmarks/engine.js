function parseAmount(text) {
  const hit =
    text.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i) ||
    text.match(/([\d,]+\.\d{2})\s*(?:Dr|Cr)\b/i);
  return hit ? Number(hit[1].replaceAll(",", "")) : null;
}
function check(t) {
  return (
    Math.round(
      (t.taxable_value + t.cgst + t.sgst + t.igst + (t.round_off || 0)) * 100,
    ) === Math.round(t.grand_total * 100)
  );
}
function evaluate() {
  return [
    bills.map(([id, name, t]) => [
      check(t),
      name + " #" + id,
      JSON.stringify(t),
    ]),
    bank.map(([s, a]) => [
      parseAmount(s) === a,
      s,
      "Expected " + a + " · Parsed " + parseAmount(s),
    ]),
  ];
}
