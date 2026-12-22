/**
 * Screenshots of the broadcast graphics at three sizes.
 *   npx vite --port 5312 --strictPort   then   node src/games/gridiron/broadcast/dev/shots.cjs <outDir> [kind[:ms][?query] ...]
 */
const { chromium } = require("playwright");
const fs = require("fs");
const out = process.argv[2];
const BASE = (process.env.SHOTS_URL || "http://localhost:5312") + "/src/games/gridiron/broadcast/dev/index.html";
const SIZES = (process.env.SIZES || "1440x900,1024x768,390x844").split(",").map((s) => s.split("x").map(Number));
const ALL = ["none:9999", "touchdown:1500", "defensive-touchdown:1500", "return-touchdown:1500", "safety:1500", "final:1500", "interception:900", "fumble:900", "field-goal:900", "missed-field-goal:900", "downs:900", "ruling:900", "first-down:450", "sack:450", "flag:450", "timeout:300", "takeover:300", "red-zone:450", "lead:300", "point:450",
  "open:3000", "stakes:3000", "keys:3000", "lineup:3000", "toss:4000", "receive:900", "player:900", "drive:1500", "matchup:900", "rates:900", "drive-start:900", "turnovers:900", "win-prob:900", "injury:900", "timeout-card:900", "replay:2000", "quarter:3000", "league:3000", "two-minute:3000", "half-score:3000", "team-stats:3000", "performers:3000", "race:3000?week=14", "overtime:3000", "final-player:3000", "standings:3000", "trophy:3000?theme=bowl", "champions:3000?theme=bowl"];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const list = process.argv.slice(3).length ? process.argv.slice(3) : ALL;
  const b = await chromium.launch();
  for (const [width, height] of SIZES) {
    const p = await b.newPage({ viewport: { width, height } });
    p.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
    for (const spec of list) {
      const [head, query = ""] = spec.split("?");
      const [kind, ms = "0"] = head.split(":");
      await p.goto(`${BASE}?show=${kind}&${query}`);
      await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate((t) => window.__at(t), Number(ms));
      await p.waitForTimeout(60);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) console.log(`${kind} ${width}: ${over}px too wide`);
      await p.screenshot({ path: `${out}/${kind}${ms !== "0" ? `-${ms}` : ""}${query ? `-${query.replace(/[=&]/g, "_")}` : ""}-${width}.png` });
    }
    await p.close();
  }
  await b.close();
})();
