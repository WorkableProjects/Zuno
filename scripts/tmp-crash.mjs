import { spawn } from "node:child_process"; import { createRequire } from "node:module";
const { webkit } = createRequire(import.meta.url)("playwright"); const v = process.argv[2];
const s = spawn("npx", ["vite", "preview", "--port", "5290", "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { if (await fetch("http://localhost:5290/").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 500)); }
let crash = 0, n = 0; const when = [];
for (; n < 25; n++) {
  const b = await webkit.launch(), c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...(v === "calm" ? { reducedMotion: "reduce" } : {}) }), p = await c.newPage(); let dead = 0; const t = Date.now();
  p.on("crash", () => { dead = Date.now() - t; });
  await p.addInitScript((v) => {
    localStorage.setItem("zuno.device", "desktop"); localStorage.setItem("zuno.tour.done", "1"); localStorage.setItem("zuno.hb.name", "Check");
    if (v === "nogl") { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }
    if (v === "noaudio") { delete window.AudioContext; delete window.webkitAudioContext; HTMLMediaElement.prototype.play = () => Promise.resolve(); HTMLMediaElement.prototype.load = () => undefined; }
    if (v === "nocss") addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}"; document.head.append(s); });
    if (v === "nomask") addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "*,*::before,*::after{-webkit-mask:none!important;mask:none!important;mix-blend-mode:normal!important;filter:none!important;backdrop-filter:none!important}"; document.head.append(s); });
  }, v);
  await Promise.race([p.goto("http://localhost:5290/").catch(() => 0), new Promise((r) => setTimeout(r, 8000))]);
  for (let k = 0; k < 12 && !dead; k++) await new Promise((r) => setTimeout(r, 300));
  if (dead) { crash++; when.push(dead); }
  await Promise.race([b.close().catch(() => 0), new Promise((r) => setTimeout(r, 3000))]);
}
console.log(`RESULT ${v}: ${crash} crashes in ${n} loads, at ${when.join(", ")} ms`); try { process.kill(-s.pid); } catch {} process.exit(0);
