// Runs Lighthouse several times on desktop and mobile, reports medians and checks
// them against the budgets below.
//
// node audit.mjs --tools <dir> --out <dir> [--url <url>] [--runs 3] [--label name]
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const BUDGETS = [
  { key: "score", label: "Score", ok: (v) => v >= 90, limit: ">= 90" },
  { key: "lcp", label: "LCP (ms)", ok: (v) => v < 2500, limit: "< 2500" },
  { key: "tbt", label: "TBT (ms)", ok: (v) => v < 200, limit: "< 200" },
  { key: "cls", label: "CLS", ok: (v) => v < 0.1, limit: "< 0.1" },
];

const { values } = parseArgs({
  options: {
    tools: { type: "string" },
    out: { type: "string" },
    url: { type: "string", default: "http://localhost:3100" },
    runs: { type: "string", default: "3" },
    label: { type: "string", default: "audit" },
  },
});
const runs = Number(values.runs);
if (!values.tools || !values.out || !Number.isInteger(runs) || runs < 1) {
  console.error("Usage: node audit.mjs --tools <dir> --out <dir> [--url <url>] [--runs 3] [--label name]");
  process.exit(2);
}
const cli = resolve(values.tools, "node_modules/lighthouse/cli/index.js");
if (!existsSync(cli)) {
  console.error(`Lighthouse isn't installed in ${values.tools}`);
  process.exit(2);
}

// A new folder every time, so an old report can never be read as a new one.
const dir = resolve(values.out, `${values.label}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
mkdirSync(dir, { recursive: true });

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

function runOnce(form, i) {
  const file = join(dir, `${form}-${i}.json`);
  const args = [cli, values.url, "--only-categories=performance", "--output=json", `--output-path=${file}`, "--chrome-flags=--headless=new", "--quiet"];
  if (form === "desktop") args.push("--preset=desktop");
  const res = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 180_000 });
  // On Windows, Lighthouse can exit with an error while cleaning up after it has
  // written a good report, so the report decides whether the run counts.
  if (!existsSync(file)) throw new Error(`${form} run ${i}: no report.\n${res.stderr?.slice(-800)}`);
  const report = JSON.parse(readFileSync(file, "utf8"));
  if (report.runtimeError) throw new Error(`${form} run ${i}: ${report.runtimeError.message}`);
  if (report.categories.performance.score === null) throw new Error(`${form} run ${i}: no score`);
  const num = (id) => report.audits[id].numericValue;
  return {
    score: Math.round(report.categories.performance.score * 100),
    fcp: num("first-contentful-paint"),
    lcp: num("largest-contentful-paint"),
    tbt: num("total-blocking-time"),
    cls: num("cumulative-layout-shift"),
    si: num("speed-index"),
    kb: num("total-byte-weight") / 1024,
    lcpElement: report.audits["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.selector,
    warnings: report.runWarnings,
  };
}

const summary = { url: values.url, runs, results: {} };
let failed = false;

for (const form of ["desktop", "mobile"]) {
  const results = [];
  for (let i = 1; i <= runs; i++) results.push(runOnce(form, i));
  const med = Object.fromEntries(
    ["score", "fcp", "lcp", "tbt", "cls", "si", "kb"].map((k) => [k, median(results.map((r) => r[k]))]),
  );
  summary.results[form] = { median: med, runs: results };

  console.log(`\n${form.toUpperCase()}  scores: ${results.map((r) => r.score).join(" / ")}`);
  console.log(
    `  median: score ${med.score} | FCP ${Math.round(med.fcp)} | LCP ${Math.round(med.lcp)} | TBT ${Math.round(med.tbt)}` +
      ` | CLS ${med.cls.toFixed(3)} | SI ${Math.round(med.si)} | ${Math.round(med.kb)} KB`,
  );
  console.log(`  LCP element: ${[...new Set(results.map((r) => r.lcpElement))].join(", ")}`);
  for (const w of new Set(results.flatMap((r) => r.warnings))) console.log(`  warning: ${w}`);
  for (const b of BUDGETS) {
    const pass = b.ok(med[b.key]);
    if (!pass) failed = true;
    console.log(`  ${pass ? "PASS" : "FAIL"}  ${b.label} ${b.limit}`);
  }
}

writeFileSync(join(dir, "summary.json"), JSON.stringify(summary, null, 2));
console.log(`\nReports: ${dir}`);
process.exit(failed ? 1 : 0);
