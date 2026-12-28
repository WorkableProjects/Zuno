/**
 * Cuts the drawings behind the games (src/games/scenes) into pictures for the painter: one to stand on, one sheet with every part
 * that moves, and the still that is up before either. Run it after changing a drawing or stage/table.ts:
 *
 *   node scripts/bake-scenes.mjs            all of them, about a minute
 *   node scripts/bake-scenes.mjs jeopardy   only the ones whose name starts with this
 *
 * Writes public/scenes/<scene>[-light].{base,sheet,still}.webp and src/games/scenes/stage/baked.json.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const only = process.argv[2] ?? "", PORT = 5291, OUT = "public/scenes", JSON_AT = "src/games/scenes/stage/baked.json";
const W = 1600, H = 900;
mkdirSync(OUT, { recursive: true });
const server = spawn("npx", ["vite", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const url = (q) => `http://localhost:${PORT}/src/games/scenes/dev/index.html?${q}`;
const baked = existsSync(JSON_AT) ? JSON.parse(readFileSync(JSON_AT, "utf8")) : {};
const save = (name, dataUrl) => { const b = Buffer.from(dataUrl.split(",")[1], "base64"); writeFileSync(`${OUT}/${name}.webp`, b); return b.length; };

/** Runs in the page: hides everything but one part, or everything that is a part. */
const only1 = ({ all, sel, n, css, shift }) => {
  const box = document.querySelector(".bg-scene"), parts = new Set();
  for (const s of all) box.querySelectorAll(s).forEach((e) => parts.add(e));
  document.querySelectorAll("[data-cut]").forEach((e) => { e.setAttribute("style", e.dataset.cut); delete e.dataset.cut; });
  const set = (e, k, v) => { if (!("cut" in e.dataset)) e.dataset.cut = e.getAttribute("style") ?? ""; e.style.setProperty(k, v, "important"); };
  if (!sel) { parts.forEach((e) => set(e, "visibility", "hidden")); parts.forEach((e) => e.querySelectorAll("*").forEach((c) => set(c, "visibility", "hidden"))); return 1; }
  const found = [...box.querySelectorAll(sel)], me = n === null ? found : [found[n]];
  if (!me[0]) return 0;
  box.querySelectorAll("*").forEach((e) => { if (!me.some((m) => m === e || m.contains(e))) set(e, "visibility", "hidden"); });
  // Hidden goes down to what is inside; this puts the part itself back.
  me.forEach((m) => set(m, "visibility", "visible"));
  // A part inside this part goes on its own.
  parts.forEach((e) => { if (!me.includes(e) && me.some((m) => m.contains(e))) { set(e, "visibility", "hidden"); e.querySelectorAll("*").forEach((c) => set(c, "visibility", "hidden")); } });
  for (const m of me) {
    // Only what turns and floats is taken away; where it stands stays.
    for (let e = m; e && e !== box; e = e.parentElement) if (e.classList.contains("p3d-rig")) set(e, "animation", "none");
    if (m.matches(".art-float")) { set(m, "animation", "none"); const z = parseFloat(getComputedStyle(m).getPropertyValue("--z")) || 0; set(m, "transform", `translateZ(${z}px)`); }
    m.querySelectorAll(".art-doodle path, .art-tile-flip").forEach((e) => { set(e, "animation", "none"); set(e, "stroke-dashoffset", "0"); });
    m.matches(".art-doodle") && m.querySelectorAll("path").forEach((e) => { set(e, "animation", "none"); set(e, "stroke-dashoffset", "0"); });
    for (const d of (css ?? "").split(";").filter(Boolean)) { const i = d.indexOf(":"); set(m, d.slice(0, i), d.slice(i + 1)); }
    if (shift) { set(m, "animation", "none"); set(m, "transform", `translate(${shift[0]}px, ${shift[1]}px)`); }
    // Everything around it shows it fully.
    for (let e = m.parentElement; e && e !== box; e = e.parentElement) { if (parts.has(e)) for (const [k, v] of [["opacity", "1"], ["animation", "none"]]) set(e, k, v); set(e, "-webkit-mask-image", "none"); set(e, "mask-image", "none"); }
  }
  return found.length;
};
/** Runs in the page: trims every shot to what is on it and lays them out on one sheet. */
const pack = async ({ shots, pixel, quality }) => {
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), cuts = [];
  for (const s of shots) {
    const i = await load(s.src), w = i.naturalWidth, h = i.naturalHeight;
    c.width = w; c.height = h; g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue;
    // Pixel art is cut along its own pixels.
    if (pixel) { x0 = Math.floor(x0 / 10) * 10; y0 = Math.floor(y0 / 10) * 10; x1 = Math.ceil((x1 + 1) / 10) * 10 - 1; y1 = Math.ceil((y1 + 1) / 10) * 10 - 1; }
    else { x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2); }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, q = pixel ? 0.1 : s.q;
    const t = document.createElement("canvas");
    t.width = Math.max(1, Math.round(cw * q)); t.height = Math.max(1, Math.round(ch * q));
    const tg = t.getContext("2d");
    if (pixel) { const o = tg.createImageData(t.width, t.height); for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) { const a = ((y0 + y * 10 + 5) * w + x0 + x * 10 + 5) * 4; o.data.set(d.subarray(a, a + 4), (y * t.width + x) * 4); } tg.putImageData(o, 0, 0); }
    else { tg.imageSmoothingQuality = "high"; tg.drawImage(c, x0, y0, cw, ch, 0, 0, t.width, t.height); }
    cuts.push({ t, part: s.part, x: x0 - (s.shift?.[0] ?? 0), y: y0 - (s.shift?.[1] ?? 0), w: cw, h: ch });
  }
  const width = pixel ? 256 : 2048, order = [...cuts].sort((a, b) => b.t.height - a.t.height);
  let x = 0, y = 0, row = 0;
  for (const k of order) { if (x + k.t.width > width) { x = 0; y += row + 2; row = 0; } k.sx = x; k.sy = y; x += k.t.width + 2; row = Math.max(row, k.t.height); }
  const out = document.createElement("canvas");
  out.width = Math.max(1, ...cuts.map((k) => k.sx + k.t.width)); out.height = Math.max(1, y + row);
  const og = out.getContext("2d");
  for (const k of cuts) og.drawImage(k.t, k.sx, k.sy);
  return { src: out.toDataURL("image/webp", pixel ? 1 : quality), size: [out.width, out.height], cuts: cuts.map(({ t, ...k }) => ({ sx: k.sx, sy: k.sy, sw: t.width, sh: t.height, x: k.x, y: k.y, w: k.w, h: k.h, part: k.part })) };
};
const flat = async ({ src, pixel }) => {
  const i = await new Promise((ok) => { const m = new Image(); m.onload = () => ok(m); m.src = src; }), c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = pixel ? 160 : 1600; c.height = pixel ? 90 : 900;
  if (pixel) { g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, 160, 90); } else g.drawImage(i, 0, 0);
  return c.toDataURL("image/webp", pixel ? 1 : 0.8);
};

try {
  for (let i = 0; i < 80 && !(await fetch(url("")).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 250));
  const browser = await chromium.launch();
  const first = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  await first.goto(url("scene=jeopardy"));
  await first.waitForFunction("window.ready");
  const ids = await first.evaluate(async () => Object.entries((await import("/src/games/scenes/stage/table.ts")).SCENES).map(([k, v]) => [k, !!v.one]));
  const jobs = ids.filter(([k]) => k.startsWith(only)).flatMap(([k, one]) => (one ? [[k, false]] : [[k, false], [k, true]]));
  const work = async (page) => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [id, light] = job, name = `${id}${light ? "-light" : ""}`;
      await page.goto(url(`scene=${id}${light ? "&light=1" : ""}`));
      await page.waitForFunction("window.ready");
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(150);
      const scene = await page.evaluate(() => window.sceneOf()), all = scene.parts.map((p) => p.sel);
      const shoot = async (omitBackground) => `data:image/png;base64,${(await page.screenshot({ omitBackground })).toString("base64")}`;
      await page.evaluate(only1, { all, sel: null });
      const base = await page.evaluate(flat, { src: await shoot(false), pixel: !!scene.pixel });
      const shots = [];
      for (const [part, p] of scene.parts.entries()) {
        const arg = { all, sel: p.sel, n: p.each ? 0 : null, css: p.css, shift: p.shift };
        const n = await page.evaluate(only1, arg);
        if (!n) throw new Error(`${name}: nothing matches ${p.sel}`);
        for (let i = 0; i < (p.each ? n : 1); i++) {
          if (i) await page.evaluate(only1, { ...arg, n: i });
          shots.push({ src: await shoot(true), part, q: p.q ?? 1, shift: p.shift });
        }
      }
      const sheet = shots.length ? await page.evaluate(pack, { shots, pixel: !!scene.pixel, quality: 0.82 }) : { src: null, cuts: [], size: [0, 0] };
      baked[name] = { sheet: !!sheet.src, cuts: sheet.cuts };
      const still = await page.evaluate((a) => window.still(...a), [base, sheet.src, baked[name], 1120, 630, 0.74]);
      const kb = [save(`${name}.base`, base), sheet.src ? save(`${name}.sheet`, sheet.src) : 0, save(`${name}.still`, still)].map((b) => Math.round(b / 1024));
      console.log(`${name.padEnd(28)} base ${kb[0]} KB, sheet ${kb[1]} KB (${sheet.size.join("x")}, ${sheet.cuts.length} parts), still ${kb[2]} KB`);
    }
  };
  const more = await Promise.all([1, 2].map(async () => (await browser.newContext({ viewport: { width: W, height: H } })).newPage()));
  await Promise.all([first, ...more].map(work));
  await browser.close();
  const sorted = Object.fromEntries(Object.keys(baked).sort().map((k) => [k, baked[k]]));
  writeFileSync(JSON_AT, `${JSON.stringify(sorted).replaceAll('},"', '},\n"').replaceAll('{"sx"', '\n{"sx"')}\n`);
} finally {
  try { process.kill(-server.pid); } catch { /* already gone */ }
}
