# Three-minute interview walkthrough

Start with an isolated local database. Keep a synthetic sales invoice ready. For a network-free run, enter the same record manually and explain that extraction is optional. Use a due date fourteen days from the presentation for the forecast example.

## 0:00–0:45 · Capture and approve

“My customer owes ₹1,18,000. I want to know what I can spend today and what still needs verification.”

Show the invoice preview. Verify the billed customer, reference FP-1048, gross amount ₹1,18,000 and GST ₹18,000. Submit it for review. Point out that pending entries do not change balances. Approve it. Cash stays at ₹0 and receivables become ₹1,18,000.

## 0:45–1:25 · Inspect the graph

Run all checks. Follow reconciliation into collections and identify where the controller waits for the other branches. Explain that reported GST is unavailable unless independently supplied. A missing value does not establish a mismatch. Show the saved trace. The finance checks run without a model call.

## 1:25–2:15 · Test a partial settlement

In this isolated ledger, enter receipt R-01 for ₹90,000 with the same customer and reference FP-1048 in the invoice field. Approve the receipt. Cash becomes ₹90,000 and the open amount drops to ₹28,000. Run checks again. The outstanding amount is not overdue until after the due date. Do not guess why the customer paid less.

## 2:15–3:00 · Explain uncertainty

Open Forecast. With zero expenses and the invoice due within the next 30 days, an 80% assumption adds ₹22,400 to cash, giving ₹1,12,400. At 100%, projected cash reaches ₹1,18,000. If the invoice is overdue or outside the window, explain its exclusion. Show the parsed bank-message misses in Benchmarks.

## Questions worth preparing

**Why LangGraph?** Parallel checks, an explicit dependency between reconciliation and collections, and a controller join make the workflow inspectable. A plain function would also work for a smaller pipeline.

**What is the hardest failure?** Applying the wrong receipt can suppress a valid reminder. Test equal amounts, wrong parties, missing references and overpayments. Keep ambiguous matches reviewable.

**What is actually proven?** Cite the [evaluation report](evaluation.md). A successful PDF example is a smoke test. Neither the arithmetic benchmark nor the XML round trip establishes production accuracy or live Tally connectivity.

**How much autonomy does the model have?** The controller can choose which urgent case to inspect first. The model sees a limited set of case attributes and can select only within the highest priority band. An invalid selection falls back to the rules. Human confirmation controls financial evidence changes. Show the four simulated policy tests in the evaluation report.

## Optional decision workflow

On Overview, select Ask controller. Explain which cases were eligible, what the model saw, and why the policy can reject its choice. Open the GST comparison for FP-1048. Leave it unresolved without a separate source. Use the evidence tests to show how stale edits and excessive payment allocations are blocked. Use Tally's Check connection button to demonstrate its status honestly. XML fixture tests and a live company test establish different things.
