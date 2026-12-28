/**
 * Plays the built app in a real browser: starts a career, watches a Gridiron game on the 3D field and fails on any page
 * error or a game that stops moving.
 *
 *   node scripts/browser-check.mjs <chromium|firefox|webkit> [states] [device name] [url]
 *   NETWORK=prime|classic|one|vision|zuno holds it to one broadcast network; otherwise the game picks.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pw = require("playwright");
const [engine = "chromium", states = "8", device = "", url = "http://localhost:5290/"] = process.argv.slice(2);
const want = Number(states);
const out = "browser-check";
mkdirSync(out, { recursive: true });
const name = `${engine}${device ? `-${device.replace(/\W+/g, "-")}` : ""}`;

const server = url.includes(":5290") ? spawn("npx", ["vite", "preview", "--port", "5290", "--strictPort"], { stdio: "ignore", detached: true }) : null;
const stop = () => {
  try {
    if (server) process.kill(-server.pid);
  } catch {
    /* already gone */
  }
};
const problems = [];
let browser;
let page;
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await pw[engine].launch(engine === "chromium" ? { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } : engine === "firefox" ? { firefoxUserPrefs: { "webgl.force-enabled": true, "webgl.disabled": false } } : {});
  page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => problems.push(`Page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|audio|favicon|Failed to load resource|WebGL|GL Driver/i.test(m.text())) problems.push(`Console: ${m.text().slice(0, 300)}`);
  });
  await page.addInitScript((network) => {
    localStorage.setItem("zuno.device", "desktop");
    localStorage.setItem("zuno.tour.done", "1");
    // Somebody the profile screen already knows, so one press goes in.
    localStorage.setItem("zuno.hb.name", "Check");
    localStorage.setItem("gridiron.broadcast", JSON.stringify({ level: "off", quick: true, quality: "low", ...(network ? { network } : {}) }));
  }, process.env.NETWORK ?? "");
  await page.goto(url);
  await page.waitForTimeout(2000);
  // The startup asks for a press, and a second one goes straight to the profiles.
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  await page.keyboard.press("Enter");
  await page.locator(".gate-user:not(.is-add)").first().click();
  await page.waitForTimeout(2000);
  // Another player's page has to stay theirs once the pages have changed, and not turn into your own.
  await page.evaluate(() => { location.hash = "#/profile/somebody-else"; });
  await page.getByRole("heading", { name: "Player", exact: true }).waitFor();
  await page.waitForTimeout(1500);
  if (!(await page.getByRole("heading", { name: "Player", exact: true }).isVisible()) || !page.url().endsWith("#/profile/somebody-else")) problems.push(`Another player's page turned into: ${page.url()}`);
  await page.getByRole("button", { name: "Games", exact: true }).click();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: /Library/ }).first().click();
  await page.waitForTimeout(800);
  await page.locator('[aria-label*="Gridiron" i], :text("Gridiron GM")').first().click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: /Play Gridiron GM/ }).first().click();
  await page.getByRole("button", { name: /Press any button/i }).click({ timeout: 60000, force: true });
  await page.getByRole("button", { name: /New career/i }).first().click();
  await page.getByRole("button", { name: /^Zuno league/i }).click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: /^Coach the/i }).first().click();
  await page.waitForTimeout(3000);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  // The screen before a game: Ready can be read on its own button, and it can be left again.
  await page.getByRole("button", { name: /Call every play/i }).first().click();
  await page.locator(".mu-ready").waitFor();
  const paint = await page.locator(".mu-ready").evaluate((e) => { const s = getComputedStyle(e); return { ink: s.color, on: s.backgroundColor, size: parseFloat(s.fontSize) }; });
  // The package that has the game colors it, so it is measured: dark on light or light on dark, never close to each other.
  const lum = (x) => { const [r, g, b] = (x.match(/[\d.]+/g) ?? [0, 0, 0]).map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [hi, lo] = [lum(paint.ink), lum(paint.on)].sort((a, b) => b - a);
  if ((hi + 0.05) / (lo + 0.05) < 4.5 || paint.size < 30) problems.push(`Ready cannot be read: ${JSON.stringify(paint)}`);
  await page.locator(".mu-foot button").click();
  await page.locator(".mu").waitFor({ state: "detached" });
  await page.getByRole("button", { name: /^Watch/i }).first().click();
  await page.waitForSelector(".gr-gameday", { timeout: 60_000 });
  // The game runs at the size asked for: small by default, since these machines draw 3D in software.
  await page.setViewportSize(device ? pw.devices[device].viewport : { width: 640, height: 400 });
  await page.keyboard.press("4");
  // Every network has its own scorebug, and each says its state in words.
  const bug = page.locator(".bug .gr-sr, .nb .gr-sr").first();
  let last = "";
  let moved = Date.now();
  let seen = 0;
  const t0 = Date.now();
  while (seen < want) {
    const now = await bug.innerText().catch(() => "");
    if (now && now !== last) {
      last = now;
      seen++;
      moved = Date.now();
      if (seen % 10 === 1) console.log(`${seen}: ${now}`);
    }
    if ((await page.locator(".gr-gameday").getAttribute("data-status")) === "final") {
      console.log(`Final after ${seen} states, ${Math.round((Date.now() - t0) / 1000)} s: ${now}`);
      break;
    }
    if (Date.now() - moved > 150_000) {
      problems.push(`The game stopped moving at: ${last}`);
      break;
    }
    await page.waitForTimeout(400);
  }
  const canvas = await page.locator(".gd-stage canvas").count();
  const flat = await page.locator(".gd-stage .gr-field, .gd-stage .gr-field-canvas").count();
  console.log(`${name}: ${seen} states, ${flat ? "flat view" : canvas ? "3D field" : "no canvas"}`);
  if (!canvas) problems.push("No field was drawn.");
} catch (e) {
  problems.push(String(e?.message ?? e).slice(0, 600));
  // Was it slow, or did it freeze? A frozen page does not answer at all.
  const say = await Promise.race([
    page?.evaluate(() => `page alive at ${Math.round(performance.now() / 1000)} s, opening "${document.documentElement.dataset.opening ?? "over"}", ${document.querySelector(".gate") ? "profile screen up" : "no profile screen"}`).catch((x) => `page gone: ${x.message}`),
    new Promise((r) => setTimeout(() => r("The page is frozen: no answer in 5 s."), 5000)),
  ]);
  problems.push(String(say));
} finally {
  await page?.screenshot({ path: `${out}/${name}.png` }).catch(() => undefined);
  await browser?.close().catch(() => undefined);
  stop();
}
if (problems.length) {
  console.error([...new Set(problems)].join("\n"));
  process.exit(1);
}
