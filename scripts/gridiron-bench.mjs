/**
 * How long Gridiron GM's field takes to draw, and a play to work out, without a graphics card: the slow machine of the plan. Every
 * phase is measured against docs/gridiron/BASELINE.md. Needs the dev server and Playwright, and a machine that does nothing else:
 *
 *   node scripts/gridiron-bench.mjs [url]
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const url = (process.argv[2] ?? "http://localhost:5173").replace(/\/$/, ""), PAGE = "/src/games/gridiron/broadcast/dev/index.html?reel=any&bare=1&quality=low&seed=3";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const rows = [];
/** The camera of each, and which moment of the play: seconds from the snap or from the whistle. */
const SHOTS = [["Snap", "sideline", "snap", 0.3], ["Pile", "sideline", "whistle", 0.2], ["Replay, close", "show", "whistle", -0.5], ["Wide, the whole crowd", "all22", "snap", 1]];
for (const [name, cam, from, off] of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(`${url}${PAGE}&cam=${cam}`);
  await page.waitForFunction("window.gridironReady && window.gridironReady()", null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const ms = await page.evaluate(async ([from, off]) => {
    const e = window.__reel.events, at = (e.find((x) => x.kind === from) ?? e.find((x) => x.kind === "down") ?? e[e.length - 1]).t + off;
    const gl = document.querySelector(".gd-stage canvas").getContext("webgl2"), px = new Uint8Array(4), out = [];
    window.gridironStill(at);
    for (let i = 0; i < 9; i++) { const t = performance.now(); window.gridironDraw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(performance.now() - t); await new Promise((r) => setTimeout(r, 0)); }
    return out.slice(2).sort((a, b) => a - b)[3];
  }, [from, off]);
  rows.push([name, ms]);
  await page.close();
}
const page = await browser.newPage();
await page.goto(`${url}${PAGE}`);
await page.waitForFunction("window.__ready", null, { timeout: 90000 });
const play = await page.evaluate(async () => {
  const [{ createGame }, { PlayRoom }, { physicsPlay }, { newCareer }] = await Promise.all([import("/src/games/gridiron/gmEngine.ts"), import("/src/games/gridiron/sim/client.ts"), import("/src/games/gridiron/gmPhysics.ts"), import("/src/games/gridiron/gmCareer.ts")]);
  const c = newCareer({ seed: 7, teamId: 2, coachName: "Bench", slot: 9 }), g = createGame({ home: c.teams[0], away: c.teams[1], players: c.players, seed: 3, rules: c.rules }), room = new PlayRoom(), out = [];
  for (let i = 0; i < 10; i++) { const t = performance.now(), r = await physicsPlay(g, {}, undefined, { room, week: 3, prev: null }); if (r?.film) out.push(performance.now() - t); }
  return out.slice(1).sort((a, b) => a - b);
}).catch((e) => { console.error(String(e).slice(0, 200)); return []; });
await browser.close();
console.log("| What | Milliseconds | Pictures a second |\n|---|---|---|");
for (const [n, ms] of rows) console.log(`| ${n} | ${ms.toFixed(0)} | ${(1000 / ms).toFixed(1)} |`);
if (play.length) console.log(`| One play worked out (middle of ${play.length}) | ${play[play.length >> 1].toFixed(0)} | |\n| The slowest of them | ${play.at(-1).toFixed(0)} | |`);
