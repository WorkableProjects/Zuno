/**
 * The motion audit: everything that can be pressed must answer when it is pointed at and when it is pressed, and every part of a
 * screen must arrive. Lists what stands still. Needs the dev server (npm run dev) and Playwright:
 *
 *   node scripts/motion-audit.mjs [url]
 */
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const url = process.argv[2] ?? "http://localhost:5173/";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.addInitScript(() => { for (const [k, v] of Object.entries({ "zuno.device": "desktop", "zuno.tour.done": "1", "zuno.hb.name": "Audit", "zuno.boot": "off" })) localStorage.setItem(k, v); });
await page.goto(url);
await page.locator(".gate-user:not(.is-add)").first().click();
await page.waitForTimeout(2500);

/** Runs in the page: what a rule in the style sheets changes on this element, or on what it contains, for :hover and :active. */
const look = (scope) => {
  const rules = [], walk = (list) => { for (const r of list) { if (r.selectorText) rules.push(r); if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) try { walk(s.cssRules); } catch { /* another origin */ }
  const answers = (el, state) => rules.some((r) => {
    if (!r.selectorText.includes(state) || !/transform|scale|translate|rotate|opacity|background|color|animation|box-shadow|outline/.test(r.cssText)) return false;
    return r.selectorText.split(/,(?![^(]*\))/).some((sel) => { if (!sel.includes(state)) return false;
      // Another part that looks at this one: li:has(.this:active).
      const inside = /:has\(([^()]*)\)/.exec(sel)?.[1];
      if (inside?.includes(state)) try { return el.matches(inside.replaceAll(state, "")); } catch { return false; }
      // The state itself, and any choice of states it stands in, is what is being asked about.
      const clean = sel.replace(/::[\w-]+/g, "").replace(/:is\([^()]*\)/g, (m) => (m.includes(state) ? "" : m)).replaceAll(state, "").trim() || "*";
      try { return el.matches(clean) || !!el.querySelector(clean) || !!el.closest(clean); } catch { return false; } });
  });
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== "hidden"; };
  const name = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 40)}"`;
  const root = document.querySelector(scope) ?? document.body;
  const out = [];
  for (const el of root.querySelectorAll("button, [role=switch], input[type=range]")) if (seen(el) && !el.closest("[inert]") && el.tabIndex >= 0) {
    const miss = [!answers(el, ":hover") && "pointed at", !answers(el, ":active") && el.tagName !== "INPUT" && "pressed"].filter(Boolean);
    if (miss.length) out.push(`${name(el)}: nothing when ${miss.join(" or ")}`);
  }
  return out;
};
let bad = 0;
const audit = async (title, scope = "body") => { const out = await page.evaluate(look, scope); bad += out.length; console.log(`${title}: ${out.length ? `\n  ${out.join("\n  ")}` : "everything answers"}`); };
await audit("Welcome");
await page.evaluate(() => document.querySelectorAll(".cx-tile")[1].focus());
await page.waitForTimeout(1500);
await audit("A game's page");
await page.evaluate(() => document.querySelector(".hub:not(.is-ghost) .cx-card").click());
await page.waitForTimeout(1500);
await audit("Its trophies", ".hub-trophies");
await page.locator(".tl-pick").first().click();
await page.waitForTimeout(1200);
await audit("One trophy", ".tv");
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
await page.keyboard.press("v");
await page.waitForTimeout(1000);
await audit("Control center", ".cc");
await browser.close();
process.exit(bad ? 1 : 0);
