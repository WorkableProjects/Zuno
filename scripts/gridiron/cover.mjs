/** Draws the emblem of Gridiron GM (scripts/gridiron/cover) into public/covers/gridiron.webp. Usage: node scripts/gridiron/cover.mjs */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), server = spawn("npx", ["vite", "--port", "5292", "--strictPort"], { stdio: "ignore", detached: true });
try {
  await new Promise((r) => setTimeout(r, 3500));
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 900, height: 1024 } });
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto("http://localhost:5292/scripts/gridiron/cover/index.html"); await p.waitForFunction(() => document.title === "done", null, { timeout: 40000 });
  const url = await p.evaluate(() => { const a = document.querySelector("canvas"), c = document.createElement("canvas"); c.width = 900; c.height = 1024; c.getContext("2d").drawImage(a, 0, 0, 900, 1024); return c.toDataURL("image/webp", 0.92); });
  writeFileSync("public/covers/gridiron.webp", Buffer.from(url.split(",")[1], "base64")); await b.close();
} finally { process.kill(-server.pid); }
