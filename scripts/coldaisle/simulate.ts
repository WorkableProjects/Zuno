/**
 * Plays Cold Aisle's economy with a simulated player and prints the curve.
 *   node --experimental-strip-types scripts/coldaisle/simulate.ts [--day 7-9,14-16,20-22] [--seed 1] [--hours 900] [--step 5] [--json out.json]
 * The game's files import each other without endings, which node does not resolve, so they are bundled first with the rolldown that Vite brings.
 */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rolldown } from "rolldown";
import type { Gap, PlayerReport, play as Play } from "../../src/games/coldaisle/economy/player";

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};

const dir = await mkdtemp(join(tmpdir(), "coldaisle-"));
let play: typeof Play;
let rowCompute: (rank: number) => number;
let TREE_COST = 0;
try {
  const bundle = await rolldown({ input: fileURLToPath(new URL("../../src/games/coldaisle/economy/player.ts", import.meta.url)) });
  await bundle.write({ file: join(dir, "player.mjs"), format: "esm" });
  await bundle.close();
  ({ play, rowCompute, TREE_COST } = (await import(pathToFileURL(join(dir, "player.mjs")).href)) as { play: typeof Play; rowCompute: (rank: number) => number; TREE_COST: number });
} finally {
  await rm(dir, { recursive: true, force: true });
}

const day = arg("day")?.split(",").map((s) => s.split("-").map(Number) as [number, number]);
const started = performance.now();
const r: PlayerReport = play({
  seed: Number(arg("seed") ?? 1),
  maxHours: Number(arg("hours") ?? 900),
  step: Number(arg("step") ?? 5),
  ...(day ? { day } : {}), ...(arg('debug') ? { debug: Number(arg('debug')) } : {}), ...(arg('trace') ? { trace: true } : {}),
});
const took = (performance.now() - started) / 1000;

const num = (x: number): string => (x === 0 ? "0" : x >= 1e5 || x < 0.01 ? x.toExponential(1) : x >= 100 ? x.toFixed(0) : x.toFixed(2));
const h = (x: number): string => (x < 2 ? `${(x * 60).toFixed(1)} min` : `${x.toFixed(1)} h`);
const line = (...cells: (string | number)[]): void => console.log(cells.map((c) => String(c).padStart(11)).join(""));

console.log(`Simulated, not measured play. The run took ${took.toFixed(1)} s.`);
console.log(`Finished: ${r.finished}. Counted ${r.countedHours.toFixed(0)} h (played ${r.activeHours.toFixed(0)} h, the rest is paid time away), wall ${r.hours.toFixed(0)} h`);
console.log(`First purchase ${r.firstPurchaseS.toFixed(0)} s, first own server boots at ${(r.firstBootS / 60).toFixed(1)} min`);
console.log(`All tiles cost ${TREE_COST.toExponential(2)} research points`);
console.log("\nEras");
line("era", "played", "counted", "x first row");
for (const [e, s] of Object.entries(r.eraActiveS)) line(e, h(s / 3600), h(r.eraHours[Number(e) as 1] ?? 0), ((r.eraTF[Number(e) as 1] ?? 0) / rowCompute((Number(e) - 1) * 4 + 1)).toFixed(1));
const gap = (x: Gap): string => `${(x.seconds / 60).toFixed(1)} min from played ${h(x.atActiveS / 3600)}, era ${x.era}, tightest ${x.limit}`;
console.log(`\nLongest gap, first hour: ${gap(r.longestGapFirstHour)}`);
console.log(`Longest gap, later: ${gap(r.longestGapLater)}`);
console.log(`Releases ${r.releaseHours.length} at ${r.releaseHours.map((x) => x.toFixed(0)).join(" ")}`);
console.log(`Relaunches at ${r.relaunchHours.map((x) => x.toFixed(0)).join(" ")}; paradigms at ${r.paradigmHours.map((x) => x.toFixed(0)).join(" ")}`);
console.log("\nTightest limit: share of played time, first at");
for (const [l, s] of Object.entries(r.tightestShare).sort((a, b) => b[1] - a[1])) {
  const at = r.tightestAt[l as keyof typeof r.tightestAt];
  line(l, `${(s * 100).toFixed(2)}%`, at === undefined ? "never" : h(at));
}
console.log("\nCurve");
line("counted", "played", "era", "$/s", "$ ever", "tokens", "II", "pM", "rank", "releases", "tiles", "skills", "tightest");
for (const s of r.samples) {
  line(h(s.hours), h(s.activeHours), s.era, num(s.dollarsPerS), num(s.money), num(s.tokens), s.ii.toFixed(1), num(s.pM), s.rank, s.releases, s.tiles, s.levels, s.tightest);
}
console.log("\nTrophies that depend on numbers");
for (const t of r.trophies) console.log(`  ${h(t.hours).padStart(9)}  ${t.what}`);
if (r.missing.length) console.log(`  not reached: ${r.missing.join(", ")}`);
console.log(`\nHighest number: ${r.highest.value.toExponential(2)} (${r.highest.what})`);
const out = arg("json");
if (out) await writeFile(out, JSON.stringify(r, null, 1));
