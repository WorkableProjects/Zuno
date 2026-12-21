/**
 * UPCYCLE Phase 1 visual gate: screenshots of the Shaft landing page and the play screen at 1440×900 and
 * 390×844, plus any page errors. Needs the dev server running (npm run dev -- --port 5199) and Playwright.
 *   node scripts/upcycle-shots.cjs [baseUrl] [outDir]
 */
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:5199/";
const out = (process.argv[3] || "shots/upcycle").replace(/\/$/, "") + "/";
require("node:fs").mkdirSync(out, { recursive: true });

async function openUpcycle(page, w, h) {
  await page.goto(base);
  await page.waitForTimeout(1200);
  await page.mouse.click(w / 2, h / 2);
  await page.waitForTimeout(1800);
  const lib = page.getByRole("button", { name: /Library/ }).first();
  if (await lib.count()) await lib.click();
  await page.waitForTimeout(900);
  const tile = page.locator('[aria-label*="UPCYCLE" i], :text("UPCYCLE")').first();
  await tile.click();
  await page.waitForTimeout(500);
  if (!(await page.locator(".up-detail").count())) {
    await tile.click();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1000);
  }
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [w, h, tag] of [[1440, 900, "1440"], [390, 844, "390"]]) {
    for (const motion of ["full", "reduce"]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: motion === "reduce" ? "reduce" : "no-preference" });
      page.on("pageerror", (e) => errors.push(`${tag}/${motion}: ${e.message}`));
      await page.addInitScript(() => {
        localStorage.setItem("zuno.device", "desktop");
        localStorage.setItem("zuno.tour.done", "1");
      });
      await openUpcycle(page, w, h);
      await page.waitForTimeout(motion === "reduce" ? 800 : 11000);
      await page.screenshot({ path: `${out}${tag}-${motion}-landing.png` });
      if (motion === "full") {
        await page.mouse.click(5, 5);
        await page.getByRole("button", { name: /Play UPCYCLE/ }).first().click();
        await page.waitForTimeout(2000);
        await page.getByRole("button", { name: /New run|Continue/ }).first().click();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `${out}${tag}-play.png`, fullPage: true });
      }
      await page.close();
    }
  }
  await browser.close();
  console.log(errors.length ? `Page errors:\n${errors.join("\n")}` : "No page errors.");
  process.exit(errors.length ? 1 : 0);
})();
