# Evaluation report

Reproduce the measurements from the source root using Node 24 after npm ci.

```sh
node tests/evaluation/evaluate.mjs > current-results.json
diff -u docs/results.json current-results.json
```

The script runs the browser benchmark functions on bundled inputs, then invokes the actual compiled LangGraph with controlled records. Failed graph assertions stop execution. Use the diff to inspect changes before updating the saved baseline.

| Test | Observed | Interpretation |
| --- | ---: | --- |
| Invoice arithmetic | 2,000 / 2,000 | Label totals balance to the nearest paisa |
| Injected discrepancy | 2,000 / 2,000 | Raising each invoice total by ₹1 triggers a discrepancy |
| Bank amount exact match | 305 / 500 | 61% of supplied texts yielded the correct amount |
| Missing bank amount | 195 / 500 | The parser abstained on 39% |
| Incorrect numeric output | 0 / 500 | No wrong numeric outputs in this slice |
| Graph scenarios | 14 / 14 | Assertions passed on deliberately constructed edge cases |
| Triage policy | 4 / 4 | Simulated provider outputs with a disputed receipt and GST difference |

## Inputs and controls

- [Divya52 Indian GST invoices](https://huggingface.co/datasets/Divya52/indian-gst-invoices), revision fece40b9a96ac3949934fc05c714853a5283d730, synthetic metadata. The bundled subset retains invoice references, supplier names and totals under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Add taxable value, CGST, SGST, IGST and rounding, then compare with labelled gross total. The negative control changes only the gross total. This test measures arithmetic consistency. It says nothing about OCR accuracy, tax classification or fraudulent invoices.
- [TARizvi Indian bank transaction parsing](https://huggingface.co/datasets/TARizvi/indian-bank-txn-parsing), revision f3ef8f1fec07bfeefb4494b9bff77a90d4b61a21, test_ood.jsonl, [Apache 2.0](../src/benchmarks/LICENSE.txt). The bundled adaptation retains text and amount. The regex sees the text alone. Every missing or wrong prediction counts as a miss. This measures amount extraction only. The two datasets represent independent records and cannot establish reconciliation accuracy.
- The graph suite fixes the evaluation date at 23 December 2026. It covers approval gating, party and reference checks, duplicates, partial and excess payments, GST comparisons, due dates and projection boundaries. See [all scenarios](results.json). These are regression checks, not a statistical estimate of real-world success.

The four triage tests inject a same-priority recommendation, a lower-priority selection, an invalid index and a provider failure. They assert the selected case type and check for a collection hold. They measure orchestration and fallback behavior only. No live model is used.

## What to measure next

Visually verify a holdout set of invoice pages split by layout and language, with labels hidden from the model. Score exact matches per field, count nulls separately and report latency and quota consumption. For matching, use paired invoices and receipts with known allocations. For forecasts, compare predicted against actual closing cash at seven and thirty days. Keep a simple historical average as the comparison baseline. No quality score for these tasks is claimed here.

## Release verification

- The production Next.js build compiled in a separate checkout on the development Mac.
- `node tests/unit/evidence.test.mjs` uses an in-memory SQLite ledger. It covers stale revisions, GST corrections, partial allocation, party mismatch, over-allocation and a collection hold.
- `node tests/integration/workflow.test.mjs` uses Chrome and redirects ledger requests to an isolated SQLite API. An approved ₹97,500 receipt against ₹1,18,000 left ₹20,500 after reload. The receipt was already part of cash before matching.
- `node tests/integration/tally.test.mjs` passed 11 isolated checks. The local Tally HTTP service was unreachable. Production-company interoperability remains unverified.
- `node tests/integration/dashboard.test.mjs` covered the mobile dashboard, flow navigation, XML and forecasting. Both browser scripts need a running local app and Google Chrome.
- A single synthetic PDF extraction returned FP-1048, ₹1,18,000 gross, ₹18,000 GST and 6 January 2027 as the due date. A live controller request selected a missing GST comparison. These are smoke checks only.
