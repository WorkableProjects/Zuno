/**
 * What football the physics plays: a few hundred snaps from the core playbook, always the same ones, on every core but one.
 *
 *   node scripts/gridiron-averages.mjs [snaps=240] [save.json] [compare.json]
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { build } from "vite";

const root = dirname(dirname(fileURLToPath(import.meta.url))), count = Number(process.argv[2] ?? 240), step = Math.max(1, availableParallelism() - 1);
// Inside the project, so the physics package is found where it is installed.
const out = mkdtempSync(join(root, "node_modules/.averages-"));
await build({ root, configFile: false, logLevel: "error", build: { ssr: join(root, "scripts/gridiron/averages.ts"), outDir: out, emptyOutDir: true, minify: false, target: "node22", rolldownOptions: { output: { entryFileNames: "a.mjs" } } } });
const rows = [], began = performance.now();
await Promise.all(Array.from({ length: step }, (_, from) => new Promise((ok, no) => {
  const w = new Worker(join(out, "a.mjs"), { workerData: { root, from, step, count } });
  w.on("message", (r) => rows.push(r)); w.on("error", no); w.on("exit", ok);
})));
rmSync(out, { recursive: true, force: true });
rows.sort((a, b) => a.i - b.i);
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(rows));
const mean = (l, f) => l.reduce((a, x) => a + f(x), 0) / Math.max(1, l.length), pct = (l, f) => 100 * mean(l, (x) => (f(x) ? 1 : 0));
const sum = (all) => {
  const runs = all.filter((r) => r.run), pass = all.filter((r) => !r.run), att = pass.filter((r) => r.thrown), done = att.filter((r) => r.kind === "complete"), ms = all.map((r) => r.ms).sort((a, b) => a - b);
  return {
    "Yards a run": mean(runs, (r) => r.yards), "Runs for nothing or a loss, %": pct(runs, (r) => r.yards <= 0), "Runs of 10 or more, %": pct(runs, (r) => r.yards >= 10),
    "Completions, %": pct(att, (r) => r.kind === "complete"), "Yards a completion": mean(done, (r) => r.yards), "Run after the catch": mean(done, (r) => r.yards - r.air), "Interceptions, %": pct(att, (r) => r.kind === "interception"),
    "Sacks, % of passes": pct(pass, (r) => r.kind === "sack"), "Fumbles, %": pct(all, (r) => r.kind === "fumble"), "Holds broken a play": mean(all, (r) => r.broken), "Hands laid on a play": mean(all, (r) => r.grips),
    "Seconds of film": mean(all, (r) => r.seconds), "Planted foot slides, cm": mean(all, (r) => r.slide), "Slide, worst 5%, cm": mean(all, (r) => r.slideMax),
    "Time to work out, ms (middle)": ms[ms.length >> 1], "Per second of film, ms": mean(all, (r) => r.ms / r.seconds),
  };
};
const now = sum(rows), old = process.argv[4] ? sum(JSON.parse(readFileSync(process.argv[4], "utf8"))) : null;
for (const k in now) console.log(`${k.padEnd(34)}${now[k].toFixed(2).padStart(9)}${old ? old[k].toFixed(2).padStart(10) : ""}`);
console.log(`${rows.length} snaps in ${((performance.now() - began) / 1000).toFixed(0)} s`);
