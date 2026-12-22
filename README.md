# FinPilot

**A local finance workspace for Indian small businesses, built with Next.js, SQLite and LangGraph.js.**

An approved ₹1,18,000 invoice increases receivables. It adds nothing to cash until a receipt is approved. FinPilot follows that distinction from document capture through payment matching, GST review and a 30-day cash projection.

[Quick start](#quick-start) · [Walkthrough](docs/interview.md) · [Architecture](docs/architecture.md) · [Evaluation](docs/evaluation.md) · [TallyPrime setup](docs/tally.md)

![FinPilot dashboard showing a missing GST comparison, a balance chart and a pending expense. All records shown are fictional.](docs/assets/dashboard.png)

## Quick start

Use **Node.js 24** and npm. The server listens on the local machine. SQLite initializes automatically on first use.

```sh
git clone https://github.com/Ragha02/FinPilot.git
cd FinPilot
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Manual entry, local OCR, financial checks, XML exchange and forecasting work without an API key.

To enable invoice extraction, chat and AI prioritisation, copy `.env.example` to `.env.local`, set `GROQ_API_KEY` and restart the server. Use `DB_PATH` to select a separate SQLite file for practice. Keep the server bound to loopback.

## Follow one invoice

1. **Capture.** Choose **Scan invoice** and upload the [fictional GST invoice](docs/assets/sample-invoice.pdf). Local OCR returns text. **Extract with Groq** sends the selected page for structured extraction. Without a key, choose **Add entry** and enter the invoice manually.
2. **Review.** Check FP-1048, the billed customer, ₹1,18,000 total and ₹18,000 GST. Approve the invoice in **Review queue**. Cash stays unchanged.
3. **Investigate.** Open **Agent runs** and run the checks. A missing reported GST value means the comparison is still open. Only record evidence from a separate source.
4. **Match.** In a practice ledger, open the invoice under **Ledger → Details → Record receipt**. Submit and approve a ₹90,000 receipt with a unique reference. The remaining balance is ₹28,000. For a receipt already in the ledger, use **Match receipt** to avoid counting cash twice.
5. **Forecast.** Choose a due date within the next 30 days when practising. At 80% collection, the outstanding ₹28,000 contributes ₹22,400 to expected cash. The projection also deducts spending based on the previous 30 days.

## How the agent workflow works

```mermaid
flowchart LR
  A[Ledger snapshot] --> B[Invoice checks]
  A --> C[GST comparison]
  A --> D[Reconciliation]
  D --> E[Collections]
  B --> F[Controller]
  C --> F
  E --> F
  F --> G[SQLite trace]
  F --> H[Review queue]
```

The five LangGraph nodes use deterministic accounting rules. Reconciliation passes outstanding balances to collections. The controller waits for all branches before summarising findings.

**Ask controller** offers Groq a shortlist of anonymous cases. A local policy accepts a choice only within the highest priority band. Invalid or unavailable responses fall back to rule ordering. Confirmed evidence is versioned separately from original ledger entries. The model cannot approve a payment, change a balance or send a reminder.

## Verification

| Command | What it checks |
| --- | --- |
| `node tests/evaluation/evaluate.mjs` | Offline graph scenarios, triage policy and synthetic benchmarks |
| `npm test` | Offline evaluation, in-memory SQLite evidence checks and Tally XML fixtures. Requires Chrome |
| `npm run test:browser` | Dashboard, mobile layout and receipt workflow. Start the app first and install Chrome |
| `node tests/integration/scan.test.mjs` | Optional synthetic scan with the app running. Uses Groq quota |
| `npm run build` | Next.js production build |

The offline suite passed **14 graph scenarios** and **4 triage policy tests**. A rules-based amount parser matched **305 of 500** bank messages and abstained on 195. All 2,000 invoice arithmetic checks passed, including detection of a separate set of 2,000 injected ₹1 discrepancies. These results measure arithmetic and parsing. They do not establish vision-model accuracy. See [measured results](docs/results.json) and [dataset licences and methodology](docs/evaluation.md).

## Data and integration boundaries

- **Local storage** — SQLite holds entries, decisions, evidence and traces. The workspace trusts one local operator.
- **Groq** — Vision receives a selected invoice page. Chat receives recent messages and aggregate figures. Triage receives category, priority, option count and index.
- **TallyPrime** — Read-only Day Book requests target the local XML service on port 9000. File exchange supports simple two-ledger Receipt and Payment vouchers. Isolated tests passed. Verification against a running company is still pending.
- **Scope** — This project does not file returns, move money or replace double-entry accounting software. The forecast is a scenario calculation. No backtested prediction accuracy is claimed.

## Repository map

| Location | Purpose |
| --- | --- |
| [src/app](src/app) | Next.js pages and API routes |
| [src/components](src/components) and [src/styles](src/styles) | Dashboard, invoice scanner, forecasts and other browser views |
| [src/agents](src/agents) and [src/lib](src/lib) | LangGraph orchestration, triage and finance calculations |
| [src/server](src/server) | Ledger requests, tool routing and browser bundle |
| [src/database](src/database) and [drizzle](drizzle) | SQLite connection, schema, migrations and evidence history |
| [src/services](src/services) | Groq and TallyPrime integrations |
| [src/benchmarks](src/benchmarks) | Synthetic data, parser and licence |
| [tests](tests) and [scripts](scripts) | Unit tests, integration tests, evaluation and asset preparation |
| [docs](docs) | System design, walkthrough, Tally setup and measured results |
