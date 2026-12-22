# From document to decision

```mermaid
flowchart TD
    A[PDF or image] --> B[Browser preview]
    B --> C[Local OCR]
    B -->|Selected page| D[Next.js route and Groq vision]
    D --> E[Editable draft]
    F[CSV or Tally XML] --> E
    E --> G[SQLite pending entries]
    G --> H[Human decision]
    H --> I[Approved ledger]
    I --> J[Cash and forecast]
    I --> K[Aggregate question answering]
    G --> L[LangGraph review]
    H --> L
    L --> M[Local run history]
```

## Why these boundaries matter

The app uses the Next.js App Router for the shell and HTTP handlers. A versioned browser script renders the workspace. The local API validates input and writes SQLite entries. Amounts are stored in integer paise. Within a CSV batch, one duplicate reference rolls back the entire insert. The decisions table allows one approval or rejection per entry. The browser refreshes visible ledger data on a five-second interval and after writes.

The graph reads a snapshot of entries and decisions. Its outputs are observations. Each run persists a timestamp and step summaries. The interface shows up to ten recent runs and up to 50 findings for each node. Rerun after changing the ledger. Timing covers node work and excludes most request and storage latency.

```mermaid
flowchart LR
    S[Snapshot] --> I[Invoice]
    S --> G[GST]
    S --> R[Reconciliation]
    R --> C[Collections]
    I --> F[Controller]
    G --> F
    C --> F
    F --> T[Trace]
```

| Node | Decision | Important limit |
| --- | --- | --- |
| Invoice | Flags equal type, party, date and amount | Two legitimate orders can look identical |
| GST | Compares entered tax and reported tax | The app does not fetch portal truth |
| Reconciliation | Applies approved receipts by customer and reference | An equal amount alone is insufficient |
| Collections | Drafts follow-up for past-due open balances | A draft stays local |
| Controller | Combines findings and projects cash | A scenario depends on collection assumptions |

The five checks are deterministic functions coordinated by LangGraph.js. The reconciliation node passes residual balances to collections. The controller waits for the parallel branches. AI handles unstructured inputs and explanations. Model output must never authorize ledger writes.

## Forecast formula

For each day through day 30, start with approved receipts less approved expenses. Add the chosen percentage of unpaid balances due after today through that day. Subtract the trailing 30-day approved spend multiplied by elapsed days divided by 30. The graph defaults to 80%. The chart slider is for scenario analysis. Amounts due today, overdue amounts and future unrecorded sales contribute nothing.

## Data boundaries

Local OCR runs in the browser. Vision sends the selected page to Groq. Assistant requests include aggregates and recent messages, so avoid typing sensitive details. The server holds the API key. Model requests are spaced per model and a rate-limit response triggers a cooldown. The SQLite file and exports can contain financial records. Do not publish them.

A shared deployment would need authenticated roles, tenant isolation, database backups, independent approval controls, retention rules and authenticated integration endpoints. A production forecast would also need backtesting against actual settlement dates.

## Triage and resolution

The controller can request a recommendation over up to 15 eligible cases. The model receives indices, case types, priority and option counts. The validator accepts only an existing index in the highest priority band and requires a reason. A failed call or invalid selection restores rule ordering. An uncertain allocation can hold a collection case. A held case still needs investigation.

Receipt links and GST comparisons can be updated through confirmation. The SQLite evidence history retains source and revision. The effective ledger applies that history on read, preserving the original approved row.
