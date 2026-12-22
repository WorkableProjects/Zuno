import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const out = "/private/tmp/claude-501/-Users-caden-Zuno/18c1ed13-3659-483e-890b-0edefb11ed69/scratchpad/god";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`Page error: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/AudioContext|audio|favicon|WebGL|GL Driver/i.test(m.text())) problems.push(`Console: ${m.text().slice(0, 300)}`); });
await page.addInitScript(() => {
  localStorage.setItem("zuno.device", "desktop");
  localStorage.setItem("zuno.tour.done", "1");
});

await page.goto("http://localhost:5183/");
await page.waitForTimeout(1200);
await page.mouse.click(640, 360);
await page.waitForTimeout(500);
await page.getByRole("button", { name: /Library/i }).first().click().catch(() => undefined);
await page.locator('[aria-label*="Gridiron" i], :text("Gridiron GM")').first().click().catch(() => undefined);
await page.waitForTimeout(500);
await page.getByRole("button", { name: /Play Gridiron GM/i }).first().click().catch(() => undefined);
await page.waitForTimeout(500);
await page.getByRole("button", { name: /New career/i }).first().click().catch(() => undefined);
await page.waitForTimeout(800);
await page.getByRole("button", { name: /^Coach the/i }).first().click().catch(() => undefined);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/god-start-debug.png`, fullPage: true });

await page.locator("button.gx-ico").nth(1).click({ timeout: 10000 });
await page.getByRole("button", { name: /Enable God Mode/i }).click({ timeout: 10000 }).catch(() => undefined);
await page.getByRole("button", { name: /^Enable$/i }).click({ timeout: 10000 }).catch(() => undefined);
await page.waitForTimeout(300);
await page.locator("button.gx-x").first().click({ timeout: 10000 }).catch(() => undefined);
await page.locator(".gx-tabs button").filter({ hasText: "God" }).first().click({ timeout: 10000 }).catch(async () => {
  await page.keyboard.press("Escape").catch(() => undefined);
  await page.goto("http://localhost:5183/");
});
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/god-desktop.png`, fullPage: true });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/god-390.png`, fullPage: true });

await browser.close();
if (problems.length) {
  console.error([...new Set(problems)].join("\n"));
  process.exit(1);
}
console.log(`${out}/god-desktop.png`);
console.log(`${out}/god-390.png`);
