/**
 * Plays the beginning of Cold Aisle through the screen: a new game, the first model, a server that boots, leaving and coming back.
 *   node scripts/coldaisle/play01.mjs [origin] [--size 1440x900] [--touch] [--out dir]
 * Needs a dev server and: npm install --no-save playwright@1.63.0
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { handsOn } from "./hands.mjs";

const args = process.argv.slice(2), opt = (n, or) => { const i = args.indexOf(`--${n}`); return i < 0 ? or : args[i + 1]; };
const origin = args.find((a) => a.startsWith("http")) ?? "http://localhost:5199", touch = args.includes("--touch");
const [width, height] = opt("size", "1440x900").split("x").map(Number), out = opt("out", "playtest");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
const page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
const url = `${origin}/src/games/coldaisle/dev/index.html`, started = Date.now();
const say = (t) => console.log(`${((Date.now() - started) / 1000).toFixed(0)}s ${t}`);
let n = 0;
const hands = handsOn(page, touch);
const shot = (name) => page.screenshot({ path: join(out, `${width}x${height}-${++n}-${name}.png`) });
const drawer = page.locator(".ca-drawer, .ca-win.is-front"), button = (hasText) => drawer.locator("button:not(.ca-tutorial-line)").filter({ hasText }).first();
const press = async (name) => { const b = button(name); await (touch ? b.tap() : b.click()); };
const hint = async () => (await page.locator(".ca-tutorial-line").count()) ? page.locator(".ca-tutorial-line").innerText() : "(no hint)";
const APP = { Terminal: "model", Contracts: "jobs", Research: "research", Shop: "shop", Monitor: "monitor", Chat: "chat", Library: "library", Skills: "skills", Type: "terminal" };
/** Bench and Machines are in the room, the rest are programs on the computer. */
const go = async (name) => {
  const os = page.locator(".ca-os:not(.is-leaving)"), hit = (l) => (touch ? l.tap() : l.click());
  if (APP[name]) {
    if (!(await os.count())) { await hit(page.getByRole("button", { name: "Open the computer" })); await page.waitForTimeout(700); }
    await page.locator(".ca-os-start").waitFor({ state: "detached" });
    const task = os.locator(`[data-task="${APP[name]}"]`);
    if (!(await task.count())) {
      // On a small screen the icons are under the window that is open.
      if (await os.locator(".ca-win.is-front").count()) { await hit(os.locator(".ca-win.is-front").getByRole("button", { name: /^Minimise/ })); await page.waitForTimeout(250); }
      await hit(os.locator(`[data-coach="app-${APP[name]}"]`));
    } else if ((await task.getAttribute("aria-pressed")) !== "true") await hit(task);
    await page.waitForTimeout(300);
  } else {
    if (await os.count()) { await hit(page.getByRole("button", { name: "Leave the computer" })); await page.waitForTimeout(400); }
    if (!(await page.locator(".ca-bench, .ca-drawer:not(.is-leaving)").count())) await hit(page.getByRole("button", { name: "Open the bench" }));
    await hit(page.locator(".ca-tab").filter({ hasText: name })); await page.waitForTimeout(700);
  }
};
/** Gets up, walks to what was delivered and unpacks all of it. */
const unpack = async () => {
  await page.keyboard.press("Escape"); await page.waitForTimeout(500);
  await page.evaluate(() => window.caStage.walkTo({ kind: "crates" }));
  for (let i = 0; i < 40; i++) {
    const at = await page.locator(".ca-reach-prompt strong").textContent({ timeout: 200 }).catch(() => "");
    if (/^Unpack/.test(at ?? "")) { say(at); await page.keyboard.press("e"); }
    await page.waitForTimeout(300);
    if (!(await page.evaluate(() => window.caStage.reach()?.target.kind === "crates")) && i > 3 && !/^Delivered/.test(await hint())) return;
  }
  throw new Error("the crates are not unpacked");
};
let failed = null;
try {
  await page.goto(`${url}?view=title`);
  await page.waitForTimeout(1500); await shot("title");
  await page.locator(".ca-root button").first().click();
  const coach = page.locator(".ca-coach");
  await coach.waitFor(); await page.waitForTimeout(1200); await shot("start");
  await page.mouse.move(width / 2, height / 2); await page.mouse.down(); await page.mouse.move(width / 2 + 160, height / 2, { steps: 8 }); await page.mouse.move(width / 2 - 260, height / 2, { steps: 12 }); await page.mouse.up();
  for (let i = 0, was = ""; i < 60 && (await coach.count()); i++) {
    const text = await coach.locator("p").innerText().catch(() => "");
    if (text !== was) { was = text; say(`tutorial: ${text}`); await page.waitForTimeout(350); await shot(`tutorial-${i}`); }
    if (/Machines make heat/.test(text)) { await coach.getByRole("button", { name: "Got it" }).click(); await page.waitForTimeout(500); break; }
    if (/Guess and answer/.test(text) && !(await page.locator('[data-coach="buy-machine"]:enabled').count())) { await go("Terminal"); for (let k = 0; k < 8; k++) await press("Predict a letter"); await go("Shop"); }
    // The frame says what to press; at the bench and at the crate it is done by hand.
    if (/memory|lid|power button/.test(text) && (await page.locator(".ca-bench").count())) { await hands.job(); continue; }
    if (/Get up/.test(text)) { await unpack(); continue; }
    const at = await page.evaluate(() => { const f = document.querySelector(".ca-aim"); if (!f || f.style.opacity !== "1") return null; const r = f.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (at) await (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
    await page.waitForTimeout(at ? 850 : 300);
  }
  if (await coach.count()) throw new Error("the tutorial does not end");
  say(`tutorial over. ${await hint()}`); await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  const earn = async (dollars) => {
    const cash = () => page.evaluate(async () => { const t = document.querySelector(".ca-root").textContent.match(/\$([\d.]+)(K?)/); return Number(t[1]) * (t[2] ? 1000 : 1); });
    if ((await cash()) < dollars) await go("Terminal");
    for (let i = 0; i < 400 && (await cash()) < dollars; i++) { for (let k = 0; k < 10; k++) await press("Predict a letter"); await page.waitForTimeout(260); }
  };
  await unpack(); await go("Bench"); await page.getByRole("button", { name: "New server" }).click(); await page.waitForTimeout(400);
  const PRICE = { chassis: 8, board: 10, processor: 13, cooler: 8, memory: 5, drive: 8, psu: 10, cable: 5 };
  // The answers of the old computer pay for the parts.
  const buy = async (slot) => { await earn(PRICE[slot]); await go("Bench"); await page.locator(".ca-bench-card.is-sale:enabled").first().click(); await page.waitForTimeout(400); };
  for (let i = 0; i < 40; i++) { const did = await hands.job(buy); if (!did) break; say(`${did}: ${await page.locator(".ca-bench-line p").innerText()}`); if (did === "Cable kit" || did === "System") await shot(`bench-${did}`); }
  if (!/Running/.test(await page.locator(".ca-bench-line p").innerText())) throw new Error("the server does not run");
  await shot("booted");
  await go("Machines"); await shot("machines");
  await earn(16); await go("Machines"); await drawer.getByRole("button", { name: /^Buy 1 / }).first().click(); say(await hint()); await unpack();
  await go("Terminal"); await press("150K"); await page.waitForTimeout(400); say(await hint());
  await press("Gather"); await page.waitForTimeout(1200); await shot("gathering");
  await go("Contracts"); await press("Answer one by hand"); await shot("contracts");
  for (const p of ["Research", "Shop", "Monitor", "Library", "Skills", "Chat"]) { await go(p); await page.waitForTimeout(350); await shot(`pc-${p}`); }
  await drawer.getByLabel("Your message").fill("hello, please"); await press("Send"); await page.waitForTimeout(300); await shot("pc-talk");
  say(`the model says: ${await drawer.locator(".ca-chat-lines p").last().innerText()}`);
  await go("Type"); await drawer.getByLabel("Command").fill("status"); await press("Run"); await page.waitForTimeout(200); await shot("pc-terminal");
  say(`terminal: ${(await drawer.locator(".ca-shell-lines").innerText()).split("\n").slice(-3).join(" | ")}`);
  await page.getByRole("button", { name: "Leave the computer" }).click();
  await page.waitForTimeout(16000);
  await page.goto(`${url}?view=title`); await page.waitForTimeout(1200);
  await page.locator(".ca-root button").first().click(); await page.waitForTimeout(2500); await shot("back");
  await go("Bench");
  say(`came back: ${await page.locator(".ca-bench-line p").innerText()}`); if (!/Running/.test(await page.locator(".ca-bench-line p").innerText())) throw new Error("the server did not come back");
} catch (e) { failed = e.message.split("\n").slice(0, 6).join("\n"); await shot("failed"); }
say(failed ? `FAILED: ${failed}` : "played through"); console.log("errors:", errors.length ? errors : "none");
await browser.close(); process.exit(failed || errors.length ? 1 : 0);
