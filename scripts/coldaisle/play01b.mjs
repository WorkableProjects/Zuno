/**
 * The second half of release 0.1 through the screen: walk to the bench, train, the first contract, the Garage. It starts from a save with many
 * machines and the text already there, so that nobody waits; the real pace is measured in tests/coldaisle-playthrough.test.ts.
 *   node scripts/coldaisle/play01b.mjs [origin] [--out dir]
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
const args = process.argv.slice(2), at = args.indexOf("--out"), out = at < 0 ? "playtest" : args[at + 1];
const origin = args.find((a) => a.startsWith("http")) ?? "http://localhost:5199";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errors = [];
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
const started = Date.now(), say = (t) => console.log(`${((Date.now() - started) / 1000).toFixed(0)}s ${t}`), shot = (n) => page.screenshot({ path: join(out, `b-${n}.png`) });
const drawer = page.locator(".ca-drawer, .ca-win.is-front"), button = (hasText) => drawer.locator("button:not(.ca-tutorial-line)").filter({ hasText }).first(), press = (n) => button(n).click();
const hint = () => page.locator(".ca-tutorial-line").innerText().catch(() => "(no hint)");
const APP = { Terminal: "model", Contracts: "jobs", Research: "research", Shop: "shop", Monitor: "monitor", Chat: "chat", Library: "library", Skills: "skills", Type: "terminal" };
/** Bench and Machines are in the room, the rest are programs on the computer. */
const go = async (name) => {
  const os = page.locator(".ca-os:not(.is-leaving)"), hit = (l) => (false ? l.tap() : l.click());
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
let failed = null;
try {
  const url = `${origin}/src/games/coldaisle/dev/index.html?view=title`;
  await page.goto(url);
  await page.evaluate(async () => {
    const save = await import("/src/games/coldaisle/persist/caSave.ts");
    const state = save.defaultGameState(7);
    state.model.deployed = true; state.money = 5000;
    state.hardware = { "hw-01": 45, "hw-03": 45 }; state.plots = ["plot-1", "plot-2", "plot-3"];
    state.power.sources.circuit = 5; state.cooling.units.fan = 8;
    state.datasets = [{ uid: state.nextUid++, kind: "text", source: "crawl", amountTB: 2.4e-4, quality: 0.7, licensed: false, fromUsers: false, job: null, touched: true }];
    await save.writeSave({ saveVersion: 1, slot: 1, updatedAt: Date.now(), label: "Room 1", state });
  });
  await page.goto(url); await page.waitForTimeout(1000);
  await page.locator(".ca-root button").first().click(); await page.locator(".ca-tutorial-line").waitFor(); await page.waitForTimeout(1200);
  await page.keyboard.down("w");
  for (let i = 0; i < 40 && !(await page.locator(".ca-reach-prompt strong").count()); i++) await page.waitForTimeout(100);
  await page.keyboard.up("w"); await page.waitForTimeout(200);
  say(`walked up to: ${await page.locator(".ca-reach-prompt").innerText()}`); await shot("walked");
  await page.keyboard.press("e"); await page.locator(".ca-os").waitFor(); await page.waitForTimeout(500); say("E opens the computer");
  const train = async (size) => {
    await go("Terminal"); await press(size);
    // Gathered already: what is left is the junk, then the training.
    if (await drawer.locator(".ca-sheet").count()) { for (const l of await drawer.locator(".ca-sheet button").all()) if (/CLICK|asdf|Home \||visitor|r1ngt|404|win win|Lorem|the the|cookies/.test(await l.innerText())) await l.click(); await shot(`clean-${size}`); await press("Clean the text"); await button(/^Train /).waitFor({ timeout: 60000 }); }
    await press(/^Train /);
    await page.waitForFunction(() => { const p = document.querySelector("[role=progressbar]"); return p && Number(p.getAttribute("aria-valuenow")) >= 97; }, null, { timeout: 60000, polling: 50 });
    say(await hint()); const at = await page.locator("[role=progressbar]").getAttribute("aria-valuenow"); await press("Stop training"); say(`stopped just after ${at}%`); await shot(`train-${size}`); await press("Deploy the model"); await page.waitForTimeout(500);
    say(`${size}: ${await drawer.locator(".ca-work-note").first().innerText()} ${await hint()}`);
  };
  await train("150K");
  await go("Contracts"); await press("Take it"); await shot("contract"); say(await hint());
  for (let i = 0; i < 25 && (await button("Drop").count()); i++) { await press("Answer one by hand"); await page.waitForTimeout(60); }
  await page.locator(".ca-moment").getByText("Contract complete").waitFor(); say("first contract paid");
  await train("1M");
  // The sign stays a few seconds only; the era on the plate stays.
  await page.locator(".ca-brand-era").getByText("Era 2").waitFor(); say(`era: ${await page.locator(".ca-brand-era").innerText()}`);
  await go("Contracts"); await shot("era2-contracts"); say(`${await drawer.locator(".ca-contract-row").count()} offers. ${await hint()}`);
  await go("Machines"); await shot("era2-machines");
  await go("Terminal"); await shot("era2-terminal");
  await go("Research"); await shot("research"); await drawer.getByRole("button", { name: /^Research .* points$/ }).first().click(); await drawer.getByText("Done", { exact: true }).waitFor(); say("a research project is done");
  await go("Monitor"); await page.waitForTimeout(400); await shot("monitor");
} catch (e) { failed = e.message.split("\n").slice(0, 6).join("\n"); await shot("failed"); }
say(failed ? `FAILED: ${failed}` : "played through"); console.log("errors:", errors.length ? errors : "none");
await browser.close(); process.exit(failed || errors.length ? 1 : 0);
