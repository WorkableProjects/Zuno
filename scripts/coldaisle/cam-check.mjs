/**
 * Looks around in Cold Aisle the way people do and fails when the view does not follow: a drag, a long drag, a two-finger swipe, a held mouse.
 * Then the Bench button has to step up to the bench from everywhere, and the icons of the computer have to stand in one column.
 *   node scripts/coldaisle/cam-check.mjs [origin] [--headed] [--webkit]
 * --headed gives the browser a real window, which the mouse lock needs.
 */
import { chromium, webkit } from "playwright";
const args = process.argv.slice(2), origin = args.find((a) => a.startsWith("http")) ?? "http://localhost:5199", safari = args.includes("--webkit");
const browser = safari ? await webkit.launch({ headless: !args.includes("--headed") }) : await chromium.launch({ headless: !args.includes("--headed"), args: ["--use-gl=angle", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.goto(`${origin}/src/games/coldaisle/dev/index.html?view=title`); await page.waitForTimeout(1200);
await page.locator(".ca-root button").first().click(); await page.locator(".ca-coach, .ca-tutorial-line").first().waitFor(); await page.waitForTimeout(1500);
const pose = () => page.evaluate(() => { const w = window.caStage.walkState(); return { yaw: w.yaw, pitch: w.pitch, lock: !!document.pointerLockElement, panel: !!document.querySelector(".ca-drawer, .ca-os") }; });
const over = await page.evaluate(() => [[200, 300], [640, 300], [640, 420], [900, 500], [300, 700], [1100, 700]].map(([x, y]) => `${x},${y}: ${document.elementFromPoint(x, y)?.className}`));
console.log("under the mouse:", over.join(" | "));
let bad = 0;
const check = async (name, act, want) => {
  const a = await pose(); await act(); await page.waitForTimeout(350); const b = await pose();
  const turned = Math.abs(b.yaw - a.yaw), ok = want(turned, a, b); if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: turned ${turned.toFixed(2)}, tilted ${(b.pitch - a.pitch).toFixed(2)}, lock ${b.lock}, panel ${b.panel}`);
  if (b.panel) { await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
};
const drag = async (dx, steps, wait) => { await page.mouse.move(640, 300); await page.mouse.down(); for (let i = 1; i <= steps; i++) { await page.mouse.move(640 + (dx * i) / steps, 300); if (wait) await page.waitForTimeout(wait); } await page.mouse.up(); };
await check("drag", () => drag(300, 15, 10), (t, a, b) => t > 0.4 && !b.panel);
await check("slow drag over three seconds", () => drag(-300, 30, 100), (t, a, b) => t > 0.4 && !b.panel);
await check("two-finger swipe", async () => { await page.mouse.move(640, 300); for (let i = 0; i < 10; i++) { await page.mouse.wheel(25, 0); await page.waitForTimeout(16); } }, (t) => t > 0.3);
await check("arrow key held", async () => { await page.keyboard.down("ArrowRight"); await page.waitForTimeout(500); await page.keyboard.up("ArrowRight"); }, (t) => t > 0.3);
if (args.includes("--headed")) await page.bringToFront();
await check("click, then move without a button", async () => {
  await page.mouse.move(640, 200); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(700);
  for (let i = 1; i <= 15; i++) { await page.mouse.move(640 + i * 12, 200); await page.waitForTimeout(16); }
}, (t, a, b) => (b.lock ? t > 0.2 : !args.includes("--headed")));
if (args.includes("--headed")) await check("held mouse, dragged with the button down", async () => { await page.mouse.down(); for (let i = 1; i <= 15; i++) { await page.mouse.move(820 - i * 12, 200); await page.waitForTimeout(16); } await page.mouse.up(); }, (t, a, b) => t > 0.2 && !b.panel);
await page.evaluate(() => document.exitPointerLock()); await page.keyboard.press("m"); await page.waitForTimeout(700);
await page.evaluate(() => { window.zooms = 1; const o = window.caStage.zoom; window.caStage.zoom = (f) => { window.zooms *= f; o(f); }; });
for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 6); await page.waitForTimeout(8); }
const z = await page.evaluate(() => window.zooms), fine = z < 0.95 && z > 0.6; if (!fine) bad++;
console.log(`${fine ? "ok  " : "FAIL"} overview: a small swipe zooms to ${z.toFixed(2)}`);
await page.keyboard.press("m"); await page.waitForTimeout(600);
const at = () => page.evaluate(() => ({ station: window.caStage.walkState().station?.kind ?? "none", tab: document.querySelector(":is(.ca-bench, .ca-drawer:not(.is-leaving)) .ca-tab[aria-pressed=true]")?.textContent ?? "none" }));
const expect = async (name, station, tab) => { await page.waitForTimeout(500); const a = await at(), ok = a.station === station && a.tab === tab; if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${name}: station ${a.station}, tab ${a.tab}`); };
const bench = page.getByRole("button", { name: "Open the bench" }), machines = page.locator(".ca-tab").filter({ hasText: "Machines" });
await bench.click(); await expect("the Bench button", "server", "Bench");
await machines.click(); await bench.click(); await expect("the Bench button with Machines open", "server", "Bench");
await machines.click(); await page.keyboard.press("Escape"); await page.waitForTimeout(400); await page.keyboard.press("b"); await expect("B after Machines", "server", "Bench");
await bench.click(); await expect("the Bench button at the bench", "none", "none");
await page.getByRole("button", { name: "Open the computer" }).click(); await page.waitForTimeout(2200);
for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [1000, 600], [900, 500]]) {
  await page.setViewportSize({ width, height }); await page.waitForTimeout(400);
  const s = await page.evaluate(() => { const a = document.querySelector(".ca-os-area").getBoundingClientRect(), r = [...document.querySelectorAll(".ca-os-icon")].map((e) => e.getBoundingClientRect()); return { columns: new Set(r.map((b) => Math.round(b.left))).size, cut: r.filter((b) => b.bottom > a.bottom + 1).length, low: Math.round(Math.min(...r.map((b) => b.height))), spill: [...document.querySelectorAll(".ca-os-icon")].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length }; });
  const ok = s.columns === 1 && !s.cut && !s.spill; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} icons at ${width}x${height}: ${s.columns} column, ${s.low} px a row, ${s.cut} cut off, ${s.spill} too big for their row`);
}
await bench.click(); await expect("the Bench button from the computer", "server", "Bench");
console.log(bad ? `${bad} failed` : "all fine"); await browser.close(); process.exit(bad ? 1 : 0);
