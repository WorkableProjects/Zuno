import { spawn } from "node:child_process"; import { createRequire } from "node:module";
const { webkit } = createRequire(import.meta.url)("playwright"); const v = process.argv[2];
const s = spawn("npx", ["vite", "preview", "--port", "5290", "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { if (await fetch("http://localhost:5290/").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 500)); }
let home = 0, crash = 0, n = 0; const when = [];
for (; n < 26; n++) {
  const b = await webkit.launch(), c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...(v === "calm" ? { reducedMotion: "reduce" } : {}) }), p = await c.newPage(); let dead = 0; const t = Date.now(), marks = []; p.on("console", (m) => marks.push(m.text().slice(0, 90)));
  p.on("crash", () => { dead = Date.now() - t; });
  await p.addInitScript((v) => {
    const say = (x) => console.log(`${Math.round(performance.now())} ${x}`);
    let f = 0; const tick = () => { if (++f % 10 === 1) say(`frame ${f}`); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    setInterval(() => say("timer"), 500);
    const g0 = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { say(`ask ${k}`); const c = g0.call(this, k, ...a); say(`got ${k}`); return c; };
    const P0 = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { say("play"); return P0.call(this); };
    localStorage.setItem("zuno.device", "desktop"); localStorage.setItem("zuno.tour.done", "1"); localStorage.setItem("zuno.hb.name", "Check");
    if (v === "nogl") { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; }
    if (v === "noaudio") { delete window.AudioContext; delete window.webkitAudioContext; HTMLMediaElement.prototype.play = () => Promise.resolve(); HTMLMediaElement.prototype.load = () => undefined; }
    if (v === "nocss") addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}"; document.head.append(s); });
    const all = (x) => `*,*::before,*::after{${x}}`;
    const css = { nofilter: all("filter:none!important"), nomask1: all("-webkit-mask:none!important;mask:none!important"), noblend: all("mix-blend-mode:normal!important"), nohit: ".gate-open>svg{animation:none!important}", nohalf: ".gate-open>svg path{animation:none!important}", noname: ".gate-open>span,.gate-open>span svg{animation:none!important}", noopen: ".gate-open{display:none!important}" }[v];
    if (css) addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); });
    if (v === "nomask") addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "*,*::before,*::after{-webkit-mask:none!important;mask:none!important;mix-blend-mode:normal!important;filter:none!important;backdrop-filter:none!important}"; document.head.append(s); });
  }, v);
  await Promise.race([p.goto("http://localhost:5290/").catch(() => 0), new Promise((r) => setTimeout(r, 8000))]);
  // The profile screen has to come up. Where it does not: how far the page got, as told from inside it before it stopped.
  const up = await p.waitForSelector(".gate-user:not(.is-add)", { timeout: 9000 }).then(() => 1, () => 0);
  if (!up && !dead) { dead = Date.now() - t; console.log(v, "load", n, "no profile screen; last words:", marks.slice(-6).join(" | ")); }
  if (dead) { crash++; when.push(dead); } else if (v === "home") {
    // On to the home screen, along the row and back: it has to answer after that.
    const alive = await Promise.race([(async () => { await p.locator(".gate-user:not(.is-add)").first().click({ timeout: 5000 }); await new Promise((r) => setTimeout(r, 2500)); for (let k = 0; k < 6; k++) { await p.keyboard.press("ArrowRight"); await new Promise((r) => setTimeout(r, 350)); } await new Promise((r) => setTimeout(r, 1200)); return p.evaluate(() => !!document.querySelector(".cx-home")); })().catch(() => false), new Promise((r) => setTimeout(() => r(false), 14000))]);
    if (!alive) { home++; console.log(v, "load", n, "home died; last words:", marks.slice(-4).join(" | ")); }
  }
  await Promise.race([b.close().catch(() => 0), new Promise((r) => setTimeout(r, 3000))]);
}
console.log(`RESULT ${v}: ${crash} dead at the profiles, ${home} on the home screen, of ${n} loads, at ${when.join(", ")} ms`); try { process.kill(-s.pid); } catch {} process.exit(0);
