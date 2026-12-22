import { candidates, choose } from "./triage.js";
import { StateGraph, Annotation, START, END } from "@langchain/langgraph";
import { analyse } from "../lib/finance.js";
const State = Annotation.Root({
  rank: Annotation(),
  decision: Annotation(),
  records: Annotation(),
  date: Annotation(),
  open: Annotation(),
  steps: Annotation({ reducer: (a, b) => a.concat(b), default: () => [] }),
});
const flow = new StateGraph(State);
for (const name of [
  "Invoice",
  "GST",
  "Reconciliation",
  "Collections",
  "Controller",
]) {
  flow.addNode(name, async (state) => {
    const start = performance.now();
    const report = analyse(state.records, state.date, 80, name, state.open);
    const step = report.steps[0];
    if (name === "Collections") {
      const blocked = new Set(
        candidates(state.records, state.date, state.open)
          .filter((x) => x.type === "hold")
          .map((x) => x.ref),
      );
      for (const finding of step.findings)
        if (blocked.has(finding.ref))
          finding.note =
            "Reminder held. Check possible duplicates and unallocated receipts first.";
    }
    if (name === "Controller")
      step.findings.push({
        ref: "Review",
        note:
          state.steps.reduce((s, x) => s + x.findings.length, 0) +
          " findings across four checks. No actions executed.",
      });
    let decision;
    if (name === "Controller" && state.rank) {
      const items = candidates(state.records, state.date, state.open);
      decision = await choose(items, state.rank);
      step.findings.push({
        ref: "Priorities",
        note: decision.items.length
          ? decision.mode +
            " · " +
            decision.items[0].ref +
            " · " +
            (decision.reason || decision.items[0].type)
          : "No open cases.",
      });
    }
    step.ms = +(performance.now() - start).toFixed(3);
    step.stage = name === "Controller" ? 3 : name === "Collections" ? 2 : 1;
    return {
      steps: [step],
      ...(decision ? { decision } : {}),
      ...(name === "Reconciliation" ? { open: report.open } : {}),
    };
  });
}
for (const node of ["Invoice", "GST", "Reconciliation"])
  flow.addEdge(START, node);
flow.addEdge("Reconciliation", "Collections");
flow.addEdge(["Invoice", "GST", "Collections"], "Controller");
flow.addEdge("Controller", END);
export const graph = flow.compile();
