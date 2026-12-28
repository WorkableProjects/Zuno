/**
 * How well passes thrown with a controller arrive: the same few hundred throws every time, by hands that tap, hold and move.
 *
 *   node scripts/gridiron-passing.mjs [throws=240]
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { build } from "vite";

const root = dirname(dirname(fileURLToPath(import.meta.url))), count = Number(process.argv[2] ?? 240), step = Math.max(1, availableParallelism() - 1);
// Inside the project, so the physics package is found where it is installed.
const out = mkdtempSync(join(root, "node_modules/.passing-"));
await build({ root, configFile: false, logLevel: "error", build: { ssr: join(root, "scripts/gridiron/passing.ts"), outDir: out, emptyOutDir: true, minify: false, target: "node22", rolldownOptions: { output: { entryFileNames: "a.mjs" } } } });
const rows = [], began = performance.now();
await Promise.all(Array.from({ length: step }, (_, from) => new Promise((ok, no) => {
  const w = new Worker(join(out, "a.mjs"), { workerData: { root, from, step, count } });
  w.on("message", (r) => rows.push(r)); w.on("error", no); w.on("exit", ok);
})));
rmSync(out, { recursive: true, force: true });
const mean = (l, f) => l.reduce((a, x) => a + f(x), 0) / Math.max(1, l.length), show = (name, l) => console.log(`${name.padEnd(24)}${String(l.length).padStart(5)}${[(x) => x.kind === "complete" || (x.kind === "fumble" && x.first === "catch"), (x) => x.kind === "interception", (x) => x.near < 0.35, (x) => x.near > 1].map((f) => (100 * mean(l, (x) => (f(x) ? 1 : 0))).toFixed(0).padStart(9)).join("")}${mean(l, (x) => x.near).toFixed(2).padStart(9)}`);
const sent = rows.filter((r) => r.thrown), open = sent.filter((r) => r.sep > 2.2);
console.log(`${"".padEnd(24)}throws  caught%   int%   in hands%  off>1m%   metres off`);
for (const h of [...new Set(rows.sort((a, b) => a.i - b.i).map((r) => r.hands))]) show(h, open.filter((r) => r.hands === h));
show("open men, all", open);
for (const [a, b] of [[0, 8], [8, 16], [16, 60]]) show(`open, ${a} to ${b} yards`, open.filter((r) => r.far >= a && r.far < b));
for (const x of ["Perfect", "Early", "Late", "Forced"]) show(`open, ${x.toLowerCase()}`, open.filter((r) => r.timing === x));
show("covered men", sent.filter((r) => r.sep <= 2.2));
console.log(`${rows.length - sent.length} plays without a throw. ${((performance.now() - began) / 1000).toFixed(0)} s`);
if (process.argv[3]) (await import("node:fs")).writeFileSync(process.argv[3], JSON.stringify(rows));
