import fs from "node:fs";
const read = (f) => fs.readFileSync(f, "utf8");
fs.mkdirSync("public/vendor", { recursive: true });
fs.writeFileSync(
  "public/credits.txt",
  read("node_modules/lucide-static/LICENSE") +
    read("node_modules/@fontsource-variable/inter/LICENSE"),
);
fs.copyFileSync("src/benchmarks/LICENSE.txt", "public/LICENSE.txt");
for (const path of [
  "pdfjs-dist/build/pdf.min.mjs",
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "tesseract.js/dist/tesseract.min.js",
  "tesseract.js/dist/worker.min.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  ...fs
    .readdirSync("node_modules/tesseract.js-core")
    .filter((f) => f.endsWith(".wasm.js"))
    .map((f) => "tesseract.js-core/" + f),
])
  fs.copyFileSync(
    "node_modules/" + path,
    "public/vendor/" + path.split("/").pop(),
  );
