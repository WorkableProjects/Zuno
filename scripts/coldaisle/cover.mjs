/** Draws the logo of Cold Aisle (scripts/coldaisle/cover) into public/covers/coldaisle.webp. Usage, with a dev server: node scripts/coldaisle/cover.mjs [origin] */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-gl=angle", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 900, height: 1024 } });
p.on("pageerror", (e) => console.log(e.message));
await p.goto(`${process.argv[2] ?? "http://localhost:5199"}/scripts/coldaisle/cover/index.html`); await p.waitForFunction(() => document.title === "done", null, { timeout: 20000 });
const url = await p.evaluate(() => { const a = document.querySelector("canvas"), c = document.createElement("canvas"); c.width = 900; c.height = 1024; c.getContext("2d").drawImage(a, 0, 0, 900, 1024); return c.toDataURL("image/webp", 0.92); });
writeFileSync("public/covers/coldaisle.webp", Buffer.from(url.split(",")[1], "base64")); await b.close();
