/**
 * Plays the beginning of Cold Aisle through the screen: a new game, the first model, a server that boots, leaving and coming back.
 *   node scripts/coldaisle/play01.mjs [origin] [--size 1440x900] [--touch] [--out dir]
 * Needs a dev server and: npm install --no-save playwright@1.63.0
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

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
const shot = (name) => page.screenshot({ path: join(out, `${width}x${height}-${++n}-${name}.png`) });
const drawer = page.locator(".ca-drawer, .ca-win.is-front"), button = (hasText) => drawer.locator("button:not(.ca-tutorial-line)").filter({ hasText }).first();
const press = async (name) => { const b = button(name); await (touch ? b.tap() : b.click()); };
const hint = async () => (await page.locator(".ca-tutorial-line").count()) ? page.locator(".ca-tutorial-line").innerText() : "(no hint)";
const APP = { Terminal: "model", Contracts: "jobs", Research: "research", Shop: "shop", Monitor: "monitor", Chat: "chat", Library: "library", Skills: "skills", Type: "terminal" };
/** Bench and Machines are in the drawer, the rest are programs on the computer. */
const go = async (name) => {
  const os = page.locator(".ca-os:not(.is-leaving)"), hit = (l) => (touch ? l.tap() : l.click());
  if (APP[name]) {
    if (!(await os.count())) { await hit(page.getByRole("button", { name: "Open the computer" })); await page.waitForTimeout(700); }
    if (await page.locator(".ca-os-start").count()) await hit(page.locator(".ca-os-start"));
    const task = os.locator(`[data-task="${APP[name]}"]`);
    if (!(await task.count())) {
      // On a small screen the icons are under the window that is open.
      if (await os.locator(".ca-win.is-front").count()) { await hit(os.locator(".ca-win.is-front").getByRole("button", { name: /^Minimise/ })); await page.waitForTimeout(250); }
      await hit(os.locator(`[data-coach="app-${APP[name]}"]`));
    } else if ((await task.getAttribute("aria-pressed")) !== "true") await hit(task);
    await page.waitForTimeout(300);
  } else {
    if (await os.count()) { await hit(page.getByRole("button", { name: "Leave the computer" })); await page.waitForTimeout(400); }
    if (!(await page.locator(".ca-drawer").count())) await hit(page.getByRole("button", { name: "Open the bench" }));
    await hit(page.locator(".ca-drawer .ca-tab").filter({ hasText: name }));
  }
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
    // The frame says what to press.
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
  await go("Bench"); await press("New server");
  for (const [slot, price] of [["Chassis", 8], ["Motherboard", 10], ["Processor", 13], ["Cooler", 8], ["Memory", 5], ["Drive", 8], ["Power supply", 10], ["Cable kit", 5]]) {
    await earn(price); await go("Bench");
    const card = drawer.locator(".ca-slot").filter({ has: page.locator(`strong:text-is("${slot}")`) });
    await card.getByRole("button", { name: /^Buy/ }).first().click();
    await card.getByRole("button", { name: "Fit", exact: true }).first().click();
    await card.getByRole("button", { name: "Take out" }).first().waitFor();
    say(`${slot} is in. ${await hint()}`);
  }
  await shot("bench");
  await press("Power on"); await page.waitForTimeout(500); say(`too early: ${(await page.locator(".ca-toasts").innerText()).replace(/\n/g, " ")}`);
  const strip = await button(/spread the paste/).boundingBox() ?? {};
  await button(/spread the paste/).scrollIntoViewIfNeeded();
  const box = (await button(/spread the paste/).boundingBox()) ?? strip;
  await page.mouse.move(box.x + 20, box.y + 15); await page.mouse.down(); await page.mouse.move(box.x + 170, box.y + 15, { steps: 10 }); await page.waitForTimeout(350); await page.mouse.up();
  await press("Connect the cables"); await press("Close the case"); await press("Install the system"); await press("Power on");
  await button("Power off").waitFor(); say(`booted. ${await drawer.locator("[role=status]").first().innerText()}`); await shot("booted");
  await go("Machines"); await shot("machines");
  await earn(16); await go("Machines"); await drawer.getByRole("button", { name: /^Buy 1 / }).first().click(); say(await hint());
  await go("Terminal"); await press("150K"); await page.waitForTimeout(400); say(await hint());
  await press("Gather"); await page.waitForTimeout(1200); await shot("design");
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
  await button("Power off").waitFor(); say(`came back: ${await drawer.locator("[role=status]").first().innerText()}`);
} catch (e) { failed = e.message.split("\n").slice(0, 6).join("\n"); await shot("failed"); }
say(failed ? `FAILED: ${failed}` : "played through"); console.log("errors:", errors.length ? errors : "none");
await browser.close(); process.exit(failed || errors.length ? 1 : 0);
