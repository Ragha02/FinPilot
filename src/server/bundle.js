import fs from "node:fs";
const read = (f) => fs.readFileSync(f, "utf8");
const icons = Object.fromEntries(
  "layout-dashboard wallet list-checks history flask-conical arrow-up-right arrow-down-left plus upload download circle-check x refresh-cw chart-no-axes-combined landmark receipt-text scan-line message-circle workflow"
    .split(" ")
    .map((n) => [n, read("node_modules/lucide-static/icons/" + n + ".svg")]),
);
import { createHash } from "node:crypto";
// Load shared browser scripts in dependency order. The dashboard boots last.
const views = [
  "workspace",
  "forecast",
  "runs",
  "assistant",
  "scanner",
  "tally",
];
export function bundle() {
  const features = views
    .map((name) => read("src/components/" + name + ".js"))
    .join("");
  const scripts = [
    read("src/benchmarks/data.js"),
    read("src/benchmarks/engine.js"),
    read("src/lib/finance.js").replace("export {analyse}", ""),
    features,
    read("src/components/actions.js"),
    read("src/components/dashboard.js"),
  ];
  const source =
    "const icons=" +
    JSON.stringify(icons) +
    ";\n" +
    read("src/agents/triage.js").replaceAll("export ", "") +
    ";\n" +
    scripts.join("\n;\n");
  return {
    source,
    version: createHash("sha256").update(source).digest("hex").slice(0, 12),
  };
}
