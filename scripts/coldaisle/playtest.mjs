/**
 * Drives a page of Cold Aisle: pictures, frame times, __caStats(), page errors and requests to other servers.
 *   node scripts/coldaisle/playtest.mjs <url> [--out dir] [--shots 1,5] [--size 1440x900] [--touch] [--reduced] [--headed]
 *        [--click "css,css"] [--keys keys.json] [--seconds 60]
 * keys.json: [{ "at": 1.0, "key": "ArrowLeft", "hold": 0.5 }]. Needs: npm install --no-save playwright@1.63.0
 * Frame times without --headed say nothing about a real machine.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const args = process.argv.slice(2), url = args.find((a) => !a.startsWith("--") && /^https?:/.test(a));
const opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
const has = (name) => args.includes(`--${name}`);
if (!url) { console.error("Give a url."); process.exit(2); }
const out = opt("out", "playtest"), [width, height] = opt("size", "1440x900").split("x").map(Number);
const shots = opt("shots", "1,5").split(",").map(Number).filter((n) => n > 0);
const keys = has("keys") ? JSON.parse(readFileSync(opt("keys"), "utf8")) : [];
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: !has("headed"), args: ["--use-gl=angle", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width, height }, hasTouch: has("touch"), isMobile: has("touch"), reducedMotion: has("reduced") ? "reduce" : "no-preference" });
const page = await context.newPage(), errors = [], outside = new Set(), home = new URL(url).host;
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
page.on("request", (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.host !== home) outside.add(u.host); });
await page.addInitScript(() => {
  window.__ft = []; let last = null;
  const f = (t) => { if (last !== null) window.__ft.push(t - last); last = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
await page.goto(url);
for (const sel of (opt("click", "") || "").split(",").map((s) => s.trim()).filter(Boolean)) await page.locator(sel).first().click();
const events = [...shots.map((at) => ({ at, shot: at })), ...keys.flatMap((k) => [{ at: k.at, down: k.key }, { at: k.at + (k.hold ?? 0.08), up: k.key }])].sort((a, b) => a.at - b.at);
const start = Date.now(), until = async (s) => { const ms = s * 1000 - (Date.now() - start); if (ms > 0) await page.waitForTimeout(ms); };
const stats = [], size = `${width}x${height}`, read = () => page.evaluate(() => window.__caStats?.() ?? null);
for (const e of events) {
  await until(e.at);
  if (e.down) await page.keyboard.down(e.down);
  else if (e.up) await page.keyboard.up(e.up);
  else { await page.screenshot({ path: join(out, `${size}-${e.shot}s.png`) }); stats.push({ at: e.shot, stats: await read() }); }
}
if (has("seconds")) { await until(Number(opt("seconds"))); stats.push({ at: Number(opt("seconds")), stats: await read() }); }
const ft = (await page.evaluate(() => window.__ft)).sort((a, b) => a - b), pct = (p) => (ft.length ? +ft[Math.min(ft.length - 1, Math.floor(p * ft.length))].toFixed(1) : null);
const report = { url, size, headed: has("headed"), frames: ft.length, medianMs: pct(0.5), p95Ms: pct(0.95), worstMs: pct(1), stats, errors, outside: [...outside] };
writeFileSync(join(out, `${size}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
process.exit(errors.length ? 1 : 0);
