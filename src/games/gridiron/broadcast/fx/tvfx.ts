/**
 * Transitions and celebrations of the eight stations of NFL mode. Each has one idea and does everything with it: CBS an iris of
 * rings, Fox slabs of steel, NBC a fan of feathers, Prime streaks of neon, ESPN scan lines, NFL Network a shield, Netflix threads
 * of light, YouTube a play button and its red bar. The season's shapes ride along on top. Fixed seeds, like all the others.
 */
import type { Station } from "../networks/stations";
import type { Moment } from "./bursts";
import { back, clamp, easeIn, easeInOut, easeOut, step, tint, type Cover, type Ctx, type Kit } from "./covers";
import { coBurst, coCover, scBurst, scCover, twBurst, twCover } from "./airfx";
import type { Burst } from "./freshfx";
import { lit, mark, put, shade } from "./netfx";
import { drawSeason, inkOf } from "./seasons";

const TAU = Math.PI * 2;
const hole = (c: Ctx, f: () => void) => { c.save(); c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; f(); c.restore(); };
const lean = (c: Ctx, x: number, y: number, w: number, h: number, by: number) => { c.beginPath(); c.moveTo(x + by, y); c.lineTo(x + w + by, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); };
const round = (c: Ctx, x: number, y: number, w: number, h: number, r: number) => { const q = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + q, y); c.arcTo(x + w, y, x + w, y + h, q); c.arcTo(x + w, y + h, x, y + h, q); c.arcTo(x, y + h, x, y, q); c.arcTo(x, y, x + w, y, q); c.closePath(); };
const down = (c: Ctx, y: number, h: number, a: string, b: string) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const across = (c: Ctx, x: number, w: number, a: string, b: string) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const ring = (c: Ctx, x: number, y: number, r: number, w: number, color: string) => { if (r <= 0 || w <= 0) return; c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
const far = (k: Kit) => Math.sqrt(k.w * k.w + k.h * k.h) / 2;
/** The season over a transition, while it holds. */
const hold = (st: Station, f: Cover): Cover => (c, inn, out, t, k) => { f(c, inn, out, t, k); drawSeason(st, c, k, t, clamp((inn - 0.7) / 0.2) * (1 - clamp(out / 0.3))); };
/** A celebration in season: all of it for a score, only what flies past for everything else. */
const dressed = (st: Station, f: Burst): Burst => (c, m, t, up, k) => { const big = /touchdown|safety|final/.test(m.kind); if (big) drawSeason(st, c, k, t, up); f(c, m, t, up, k); drawSeason(st, c, k, t + 3, big ? up * 0.9 : clamp(t / 0.3) * clamp((2.4 - t) / 0.5), true); };

const posts = (c: Ctx, k: Kit, u: number, color: string, w: number) => {
  const x = k.w / 2, y = k.h * 0.74, s = k.h * 0.24, line = (ax: number, ay: number, bx: number, by: number, v: number) => { if (v <= 0) return; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + (bx - ax) * clamp(v), ay + (by - ay) * clamp(v)); c.stroke(); };
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = "butt";
  line(x, y + s, x, y, u * 3); line(x, y, x - s, y, u * 3 - 1); line(x, y, x + s, y, u * 3 - 1); line(x - s, y + w / 2, x - s, y - s * 2, u * 3 - 2); line(x + s, y + w / 2, x + s, y - s * 2, u * 3 - 2);
};
/** Where a kicked ball is on its way through the posts, or wide of them. */
const flight = (k: Kit, u: number, good: boolean, dir: number): [number, number, number] => [k.w / 2 + dir * k.w * (0.3 * (1 - u) + (good ? 0 : -0.24 * u)), k.h * (1.05 - 0.75 * Math.sin(u * 1.75)), 1.5 - u];
const isTurn = (m: Moment) => /interception|fumble|downs/.test(m.kind);
const isKick = (m: Moment) => /field-goal/.test(m.kind);

// ---------------------------------------------------------------------------
// CBS: an iris

const cbsCover: Cover = (c, inn, out, t, k) => {
  const [x, y, R] = [k.w / 2, k.h / 2, far(k) * 1.05];
  const n = 7, list = [k.p.ink, k.p.a, tint(k.p.trim, -0.45), k.p.b, k.p.paper, tint(k.p.trim, -0.6), k.p.ink];
  for (let i = 0; i < n; i++) {
    const u = easeInOut(step(inn, i, n, 0.5)); if (u <= 0) continue;
    // Each ring closes from outside the picture to its own place.
    const from = R * 1.1, to = i === n - 1 ? 0 : R * (0.82 - i * 0.12), r = from + (to - from) * u;
    c.beginPath(); c.arc(x, y, R * 1.2, 0, TAU); c.arc(x, y, Math.max(0, r), 0, TAU, true); c.fillStyle = list[i]; c.fill();
    ring(c, x, y, r, 5, i % 2 ? "rgba(255,255,255,.9)" : k.p.trim);
  }
  // A tick of light runs round each ring.
  if (inn > 0.4) lit(c, () => { for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x, y, R * (0.78 - i * 0.13), t * (i % 2 ? 3 : -2.4) + i, t * (i % 2 ? 3 : -2.4) + i + 0.7); c.lineWidth = 10; c.strokeStyle = k.p.trim; c.globalAlpha = 0.7 * clamp((inn - 0.4) * 3); c.stroke(); } });
  if (out > 0) { const r = R * 1.1 * easeInOut(out); hole(c, () => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }); ring(c, x, y, r, 14 * (1 - out) + 3, "#fff"); ring(c, x, y, r + 26, 8, k.p.trim); }
};
const cbsBurst: Burst = (c, m, t, up, k) => {
  const [x, y] = [k.w / 2, k.h * 0.42];
  if (isTurn(m) || m.kind === "sack") { for (let i = 0; i < 5; i++) { const u = clamp((t - i * 0.12) / 0.55); if (u <= 0) continue; c.globalAlpha = clamp((2 - t) / 0.4) * 0.85; ring(c, x, y, k.h * (1.3 - 1.12 * easeOut(u)) + i * 24, m.kind === "sack" ? 9 : 16, i % 2 ? "#fff" : k.p.a); } c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp(t / 1.3); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.7, k.p.trim, 13); const [bx, by] = flight(k, u, good, m.dir); for (let i = 0; i < 4; i++) ring(c, bx, by, k.h * (0.05 + i * 0.035) * (0.6 + 0.4 * Math.sin(t * 8 - i)), 5, i % 2 ? "#fff" : k.p.a); if (good && t > 1.2) for (let i = 0; i < 4; i++) { c.globalAlpha = clamp(1 - (t - 1.2 - i * 0.12) / 0.9); ring(c, x, k.h * 0.35, k.h * easeOut((t - 1.2 - i * 0.12) / 1), 9, i % 2 ? k.p.trim : "#fff"); } c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const u = t / 1.5; if (u >= 1) return; for (let i = 0; i < 9; i++) { const a = u * 1.5 - i * 0.09; if (a < 0 || a > 1.1) continue; c.globalAlpha = 1 - i / 9; ring(c, k.w * (m.dir > 0 ? a : 1 - a), k.h * 0.5, k.h * (0.3 - i * 0.02), 9, i % 2 ? "#fff" : k.p.a); } c.globalAlpha = 1; return; }
  shade(c, k, 0.4 * up);
  // Rings turn against each other, in broken arcs, and every so often one goes out over the whole picture.
  for (let i = 0; i < 8; i++) { const r = k.h * (0.14 + i * 0.085) * back(clamp((t - i * 0.05) / 0.5)), n = 3 + (i % 3), spin = t * (i % 2 ? 0.8 : -0.6) * (m.take % 2 ? -1 : 1); c.lineWidth = 17 - i; c.strokeStyle = [k.p.a, "#FFFFFF", k.p.b, k.p.trim][i % 4]; c.globalAlpha = up * (0.95 - i * 0.07); for (let j = 0; j < n; j++) { c.beginPath(); c.arc(x, y, Math.max(0, r), spin + (j / n) * TAU, spin + ((j + 0.68) / n) * TAU); c.stroke(); } }
  for (let i = 0; i < 4; i++) { const u = (t - 0.5 - i * 1.2) / 1.2; if (u > 0 && u < 1) { c.globalAlpha = 1 - u; ring(c, x, y, k.w * 0.75 * easeOut(u), 20 * (1 - u) + 2, "#fff"); } }
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// Fox: steel

const steel = (c: Ctx, x: number, y: number, w: number, h: number, color: string, k: Kit, i: number) => {
  c.fillStyle = down(c, y, h, tint(color, 0.35), tint(color, -0.5)); c.fill();
  c.save(); c.clip(); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(x - h, y, w + h * 2, 4); c.fillStyle = "rgba(0,0,0,.4)"; c.fillRect(x - h, y + h - 7, w + h * 2, 7);
  c.fillStyle = "rgba(255,255,255,.07)"; for (let j = 0; j < 7; j++) c.fillRect(x - h, y + h * k.r[(i * 7 + j) % 390], w + h * 2, 2 + 3 * k.r[j]);
  c.restore();
};
const foxCover: Cover = (c, inn, out, t, k) => {
  const n = 5, h = k.h / n;
  // Beams ram in from both sides, meet in the middle with sparks, and are torn apart along the join.
  for (let i = 0; i < n; i++) for (const s of [-1, 1] as const) {
    const u = easeIn(step(inn, (i * 2) % n, n, 0.42)), o = easeIn(step(out, (i * 3) % n, n, 0.5)); if (u <= 0) continue;
    const w = k.w * 0.75, x = s < 0 ? -w - 90 + (w * 0.667 + 90 + (i % 2 ? 40 : -40)) * u - o * k.w : k.w + 60 - (k.w * 0.5 + 60 - (i % 2 ? 40 : -40)) * u + o * k.w;
    lean(c, x, i * h - 1, w, h + 2, h * 0.42); steel(c, x, i * h, w, h, (i + (s > 0 ? 1 : 0)) % 2 ? k.p.a : i === 2 ? k.p.trim : k.p.b, k, i + (s > 0 ? 9 : 0));
  }
  const hit = clamp((inn - 0.62) / 0.38);
  if (hit > 0 && out < 0.4) lit(c, () => { for (let i = 0; i < 60; i++) { const a = k.r[i] * TAU, d = hit * k.h * (0.2 + 0.7 * k.r[i + 60]) + (t % 1) * 30, y = k.h * k.r[i + 120]; c.globalAlpha = (1 - hit * 0.55) * (1 - out * 2.5); c.strokeStyle = i % 3 ? "#FFD35A" : "#fff"; c.lineWidth = 3; c.beginPath(); c.moveTo(k.w / 2 + Math.cos(a) * d, y + Math.sin(a) * d * 0.5); c.lineTo(k.w / 2 + Math.cos(a) * d * 1.13, y + Math.sin(a) * d * 0.57); c.stroke(); } });
  c.globalAlpha = 1;
};
const lamps = (c: Ctx, k: Kit, t: number, a: number) => lit(c, () => { for (let i = 0; i < 8; i++) { c.save(); c.translate(k.w * (i / 7), k.h * 1.05); c.rotate(Math.sin(t * 1.3 + i * 1.7) * 0.5 + (0.5 - i / 7) * 0.7); const g = c.createLinearGradient(0, 0, 0, -k.h * 1.4); g.addColorStop(0, i % 2 ? "#FFD35A" : "#7FB7FF"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.globalAlpha = a * 0.4; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.lineTo(k.w * 0.07, -k.h * 1.4); c.lineTo(-k.w * 0.07, -k.h * 1.4); c.fill(); c.restore(); } });
const foxBurst: Burst = (c, m, t, up, k) => {
  const bang = (at: number, x: number, y: number, n: number) => { const u = (t - at) / 0.9; if (u > 0 && u < 1) lit(c, () => { for (let i = 0; i < n; i++) { const a = k.r[i] * TAU, d = easeOut(u) * k.h * (0.2 + 0.7 * k.r[i + 80]); c.globalAlpha = 1 - u; c.strokeStyle = i % 3 ? "#FFC23C" : "#fff"; c.lineWidth = 5 * (1 - u) + 1; c.beginPath(); c.moveTo(x + Math.cos(a) * d * 0.8, y + Math.sin(a) * d * 0.8 + u * u * 90); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d + u * u * 110); c.stroke(); } }); c.globalAlpha = 1; };
  if (isTurn(m) || m.kind === "sack") { const u = easeIn(t / 0.28), o = easeIn((t - 1.5) / 0.4); if (o >= 1) return; for (const s of [-1, 1]) { const w = k.w * 0.7, x = s < 0 ? -w + w * 0.72 * u - o * w : k.w - w * 0.72 * u + o * w; lean(c, x, k.h * 0.3, w, k.h * 0.3, k.h * 0.13); steel(c, x, k.h * 0.3, w, k.h * 0.3, s < 0 ? k.p.a : k.p.trim, k, s + 2); } bang(0.26, k.w / 2, k.h * 0.45, m.kind === "sack" ? 34 : 60); return; }
  if (isKick(m)) { const good = m.kind === "field-goal"; c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.45, "#D8DEE6", 24); posts(c, k, t / 0.45, k.p.trim, 10); const u = clamp((t - 0.2) / 1.1), [x, y, s] = flight(k, u, good, m.dir); put(c, x, y, t * 9, s, () => { c.fillStyle = "#7A4322"; c.beginPath(); c.ellipse(0, 0, 40, 25, 0, 0, TAU); c.fill(); c.fillStyle = "#fff"; c.fillRect(-16, -3, 32, 6); }); c.globalAlpha = 1; if (good) { bang(1.2, k.w * 0.34, k.h * 0.3, 40); bang(1.35, k.w * 0.66, k.h * 0.3, 40); } return; }
  if (m.kind === "big-play") { for (let i = 0; i < 6; i++) { const u = (t - i * 0.08) / 0.9; if (u <= 0 || u >= 1) continue; const w = k.w * 0.55, x = m.dir > 0 ? -w + u * (k.w + w * 2) : k.w - u * (k.w + w * 2); lean(c, x, k.h * (0.26 + i * 0.07), w, k.h * 0.055, 26 * m.dir); steel(c, x, k.h * (0.26 + i * 0.07), w, k.h * 0.055, i % 2 ? k.p.trim : k.p.a, k, i); } return; }
  shade(c, k, 0.46 * up); lamps(c, k, t, up);
  // Two beams cross behind the word like girders, and the sparks keep coming.
  for (const s of [-1, 1]) { const u = back(clamp((t - (s > 0 ? 0.12 : 0)) / 0.45)); put(c, k.w / 2, k.h * 0.42, s * (0.5 + (m.take % 3) * 0.12), 1, () => { const w = k.w * 1.5; c.globalAlpha = up; c.beginPath(); c.rect(-w / 2 + s * (1 - u) * k.w * 1.4, -k.h * 0.075, w, k.h * 0.15); steel(c, -w / 2, -k.h * 0.075, w, k.h * 0.15, s > 0 ? k.p.a : k.p.trim, k, s + 5); }); }
  c.globalAlpha = 1; for (let i = 0; i < 7; i++) bang(0.4 + i * 0.75, k.w * (0.15 + 0.7 * k.r[i + 20]), k.h * (0.2 + 0.4 * k.r[i + 30]), 36);
 
};

// ---------------------------------------------------------------------------
// NBC: feathers

const FEATHERS = ["#F2C230", "#EF7A1E", "#D9293B", "#7A55B5", "#2C7BD1", "#2FA85A"];
/** One long feather from its quill at 0, 0 straight up. */
const feather = (c: Ctx, len: number, w: number, color: string, eye = true) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * 0.35, -len * 0.4, -w * 0.62, -len * 0.75, -w * 0.5, -len * 0.9); c.bezierCurveTo(-w * 0.35, -len * 1.03, w * 0.35, -len * 1.03, w * 0.5, -len * 0.9); c.bezierCurveTo(w * 0.62, -len * 0.75, w * 0.35, -len * 0.4, 0, 0); c.closePath(); c.fillStyle = down(c, -len, len, tint(color, 0.18), tint(color, -0.3)); c.fill(); if (eye) { c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.ellipse(0, -len * 0.83, w * 0.17, len * 0.06, 0, 0, TAU); c.fill(); } };
const nbcCover: Cover = (c, inn, out, t, k) => {
  const plumes = inkOf(k, FEATHERS);
  const len = k.h * 1.75 + k.w * 0.12, n = 12, [x, y] = [k.w / 2, k.h * 1.22];
  // The fan opens feather by feather over a metal sky, and folds away to the other side.
  if (inn > 0.7) { c.globalAlpha = clamp((inn - 0.7) / 0.2) * (1 - clamp((out - 0.1) / 0.3)); c.fillStyle = down(c, 0, k.h, k.p.ink, k.p.paper); c.fillRect(0, 0, k.w, k.h); c.globalAlpha = 1; }
  const open = easeInOut(inn), shut = easeInOut(out);
  for (let i = 0; i < n; i++) {
    const place = -1.36 + (i / (n - 1)) * 2.72, a = -1.9 + (place + 1.9) * open + (1.95 - place) * shut;
    put(c, x, y, a, 1, () => feather(c, len, k.h * 0.62, i === 0 ? k.p.a : i === n - 1 ? k.p.b : plumes[i % 6]));
  }
  if (inn > 0.6 && out < 0.3) { c.globalAlpha = clamp((inn - 0.6) / 0.3) * (1 - out * 3.3); c.fillStyle = down(c, k.h * 0.8, k.h * 0.2, "#F3F5F7", "#8D96A0"); c.beginPath(); c.ellipse(x, k.h * 1.12, k.h * 0.52, k.h * 0.32, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  void t;
};
const nbcBurst: Burst = (c, m, t, up, k) => {
  const plumes = inkOf(k, FEATHERS);
  const [x, y] = [k.w / 2, k.h * 0.72];
  if (isTurn(m) || m.kind === "sack") { const u = clamp(t / 0.5), o = clamp((t - 1.3) / 0.7); c.globalAlpha = 1 - o; for (let i = 0; i < 6; i++) put(c, x + (i - 2.5) * 30 * o * 8, y + o * o * k.h * 0.6, (-0.9 + i * 0.36) * (1 - easeOut(u)) + (i - 2.5) * o * 1.4, 1, () => feather(c, k.h * 0.56, k.h * 0.15, m.kind === "sack" ? ["#C9D3DE", "#8B939D"][i % 2] : plumes[i])); c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal"; c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.8, "#E9C767", 12); const u = clamp((t - 0.2) / 1.1), [bx, by] = flight(k, u, good, m.dir); for (let i = 0; i < 6; i++) { const [tx, ty] = flight(k, Math.max(0, u - i * 0.035), good, m.dir); c.fillStyle = plumes[i]; c.beginPath(); c.arc(tx, ty, 26 - i * 3, 0, TAU); c.fill(); } c.fillStyle = "#fff"; c.beginPath(); c.arc(bx, by, 14, 0, TAU); c.fill(); if (good && t > 1.2) for (let i = 0; i < 6; i++) put(c, x, k.h * 0.3, -1.25 + i * 0.5, easeOut((t - 1.2) / 0.5), () => feather(c, k.h * 0.26, k.h * 0.09, plumes[i])); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { for (let i = 0; i < 6; i++) { const u = (t - i * 0.05) / 1.1; if (u <= 0 || u >= 1) continue; const a = easeOut(u); c.globalAlpha = 1 - u * u; c.strokeStyle = plumes[i]; c.lineWidth = k.h * 0.03; c.beginPath(); for (let j = 0; j <= 24; j++) { const v = (j / 24) * a, px = m.dir > 0 ? v : 1 - v, py = k.h * (0.36 + i * 0.045 + 0.05 * Math.sin(v * 7 - t * 3)); if (j) c.lineTo(px * k.w, py); else c.moveTo(px * k.w, py); } c.stroke(); } c.globalAlpha = 1; return; }
  shade(c, k, 0.42 * up);
  // A great fan breathes behind the word while loose feathers come down.
  const n = 11; for (let i = 0; i < n; i++) { const u = back(clamp((t - Math.abs(i - 5) * 0.05) / 0.6)); c.globalAlpha = up * 0.95; put(c, x, y, (-1.35 + (i / (n - 1)) * 2.7) * u + Math.sin(t * 1.6 + i * 0.4) * 0.025, 0.2 + 0.8 * u, () => feather(c, k.h * 0.68, k.h * 0.17, i % 2 ? plumes[(i >> 1) % 6] : i % 4 ? k.p.a : k.p.trim)); }
  for (let i = 0; i < 26; i++) { const u = (t - 0.4 - k.r[i] * 3) / 2.6; if (u <= 0 || u >= 1) continue; c.globalAlpha = up * Math.min(1, (1 - u) * 3); put(c, k.w * k.r[i + 40] + Math.sin(u * 7 + i) * 60, u * k.h * 1.1, Math.sin(u * 7 + i) * 1.1, 1, () => (k.shape && i % 2 ? mark(c, k, 44, k.p.trim) : feather(c, 74, 22, plumes[i % 6], false))); }
  c.globalAlpha = 1; void m.take;
};

// ---------------------------------------------------------------------------
// Prime Video: neon at speed

const streaks = (c: Ctx, k: Kit, t: number, a: number, dir: number, n: number, list: string[]) => lit(c, () => { for (let i = 0; i < n; i++) { const w = k.w * (0.12 + 0.4 * k.r[i]), u = (k.r[i + 60] + t * (0.7 + 1.5 * k.r[i + 120])) % 1, x = (dir > 0 ? u : 1 - u) * (k.w + w * 2) - w * 1.5, y = k.h * k.r[i + 180], g = across(c, x, w, dir > 0 ? "transparent" : list[i % list.length], dir > 0 ? list[i % list.length] : "transparent"); c.globalAlpha = a * (0.4 + 0.6 * k.r[i + 240]); c.fillStyle = g; c.fillRect(x, y, w, 2 + 5 * k.r[i + 300]); } });
const tnfCover: Cover = (c, inn, out, t, k) => {
  const n = 9, h = k.h / n, by = k.h * 0.09;
  // Slanted plates shoot through at different speeds. None ever stops: they only pass each other.
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, u = easeOut(step(inn, (i * 4) % n, n, 0.5)), o = easeIn(step(out, (i * 4) % n, n, 0.5)); if (u <= 0 || o >= 1) continue;
    const w = k.w * 1.3, x = -k.w * 0.15 + s * (1 - u) * k.w * 1.5 - s * o * k.w * 1.5 - s * t * 14, color = [k.p.paper, k.p.a, k.p.ink, k.p.b][i % 4];
    lean(c, x, i * h - 1, w, h + 2, by); c.fillStyle = across(c, x, w, tint(color, 0.1), tint(color, -0.4)); c.fill();
    lit(c, () => { c.fillStyle = i % 3 ? k.p.trim : k.p.trim2; c.globalAlpha = 0.9; c.fillRect(x, (i + 1) * h - 3, w, 3); });
  }
  c.globalAlpha = 1; streaks(c, k, t, clamp(inn * 1.6) * (1 - out), 1, 34, [k.p.trim, k.p.trim2, "#fff"]); c.globalAlpha = 1;
};
const tnfBurst: Burst = (c, m, t, up, k) => {
  const neon = [k.p.trim, "#fff", tint(k.p.a, 0.35)];
  if (isTurn(m) || m.kind === "sack") { const a = clamp((2 - t) / 0.4); if (a <= 0) return; streaks(c, k, t * 1.4, a, m.dir > 0 ? -1 : 1, 46, neon); const u = easeOut(t / 0.35); lit(c, () => { for (let i = 0; i < 4; i++) { const x = k.w / 2 + (m.dir > 0 ? -1 : 1) * (i * 70 - 105 + (1 - u) * k.w * 0.6), s = k.h * 0.2; c.globalAlpha = a * (Math.floor(t * 9 - i) % 3 ? 0.45 : 1); c.strokeStyle = i % 2 ? "#fff" : k.p.trim; c.lineWidth = 17; c.beginPath(); c.moveTo(x + (m.dir > 0 ? s : -s) * 0.6, k.h * 0.42 - s); c.lineTo(x, k.h * 0.42); c.lineTo(x + (m.dir > 0 ? s : -s) * 0.6, k.h * 0.42 + s); c.stroke(); } }); c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.15) / 0.9); c.globalAlpha = clamp((3 - t) / 0.4); lit(c, () => { posts(c, k, t / 0.5, k.p.trim, 9); posts(c, k, t / 0.5, "#fff", 3); c.lineWidth = 9; c.strokeStyle = good ? k.p.trim : "#FF5C6C"; c.beginPath(); for (let j = 0; j <= 30; j++) { const [x, y] = flight(k, (j / 30) * u, good, m.dir); if (j) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }); c.globalAlpha = 1; if (good && t > 1) streaks(c, k, t * 1.2, clamp((2.8 - t) / 0.6), 1, 24, neon); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const a = clamp((1.7 - t) / 0.4); if (a > 0) streaks(c, k, t * 2.2, a, m.dir, 70, neon); c.globalAlpha = 1; return; }
  shade(c, k, 0.5 * up);
  // Down a tunnel of slanted frames, always faster.
  lit(c, () => { for (let i = 0; i < 13; i++) { const u = (i / 13 + t * (0.28 + 0.05 * (m.take % 3))) % 1, z = u * u * 1.5, w = k.w * z, h = k.h * z; c.globalAlpha = up * Math.min(1, u * 2.2) * 0.9; c.strokeStyle = neon[i % 3]; c.lineWidth = 2 + 13 * u; lean(c, k.w / 2 - w / 2 - h * 0.12, k.h * 0.42 - h / 2, w, h, h * 0.24); c.stroke(); } });
  streaks(c, k, t, up, 1, 30, neon); c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// ESPN: scan lines

const espnCover: Cover = (c, inn, out, t, k) => {
  const n = 18, h = k.h / n;
  c.save();
  // At the end the picture is switched off like an old set: down to one line, and gone.
  if (out > 0) { const u = easeInOut(clamp(out / 0.8)); c.translate(0, (k.h / 2) * u); c.scale(1, Math.max(0.004, 1 - u)); }
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, u = easeInOut(step(inn, i % 2 ? n - 1 - i : i, n, 0.45)); if (u <= 0) continue;
    const w = (k.w + 40) * u, x = s > 0 ? 0 : k.w - w;
    c.fillStyle = i % 6 === 2 ? tint(k.p.a, -0.35) : i % 6 === 5 ? tint(k.p.b, -0.35) : i % 2 ? "#0A0B0C" : "#17191B"; c.fillRect(x, i * h, w, h + 1);
    if (u < 1) { c.fillStyle = k.p.trim; c.fillRect(s > 0 ? w - 26 : x, i * h, 26, h + 1); c.fillStyle = "#fff"; c.fillRect(s > 0 ? w - 4 : x, i * h, 4, h + 1); }
  }
  const beam = ((t * 0.9) % 1.2) * k.h; if (inn > 0.5) { c.fillStyle = down(c, beam - 90, 90, "transparent", k.p.trim); c.globalAlpha = 0.5; c.fillRect(0, beam - 90, k.w, 90); c.globalAlpha = 1; }
  c.restore();
  if (out > 0.3 && out < 1) lit(c, () => { const a = clamp((out - 0.3) / 0.3) * (1 - clamp((out - 0.8) / 0.2)), w = k.w * (1 - clamp((out - 0.78) / 0.22)); c.globalAlpha = a; c.fillStyle = k.p.trim; c.fillRect((k.w - w) / 2, k.h / 2 - 7, w, 14); c.fillStyle = "#fff"; c.fillRect((k.w - w) / 2, k.h / 2 - 2, w, 4); });
  c.globalAlpha = 1;
};
const espnBurst: Burst = (c, m, t, up, k) => {
  const row = k.h / 36;
  if (isTurn(m) || m.kind === "sack") { const a = clamp((1.9 - t) / 0.3); if (a <= 0) return; const f = Math.floor(t * 16); for (let i = 0; i < 26; i++) { const r = k.r[(i * 7 + f * 13) % 390], w = k.w * (0.12 + 0.5 * r); c.globalAlpha = a * (t < 0.8 ? 0.85 : 0.35); c.fillStyle = i % 3 ? (i % 2 ? k.p.a : "#0A0B0C") : k.p.trim; c.fillRect(k.w * k.r[(i + f * 5) % 390] - w / 2, Math.floor(36 * k.r[(i * 3 + f) % 390]) * row, w, row * (m.kind === "sack" ? 0.5 : 1)); } c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.2) / 1), [x, y] = flight(k, u, good, m.dir); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.6, good && t > 1.1 && Math.floor(t * 8) % 2 ? "#fff" : k.p.trim, 11); c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(x - 34, y - 34, 68, 68); c.beginPath(); c.moveTo(x - 60, y); c.lineTo(x + 60, y); c.moveTo(x, y - 60); c.lineTo(x, y + 60); c.stroke(); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const u = t / 1.4; if (u >= 1) return; for (let i = 0; i < 16; i++) { const v = clamp(u * 2.2 - i * 0.05), w = k.w * v; c.globalAlpha = (1 - u) * (i % 2 ? 0.9 : 0.5); c.fillStyle = i % 4 ? k.p.a : k.p.trim; c.fillRect(m.dir > 0 ? 0 : k.w - w, k.h * 0.3 + i * row * 0.9, w, row * 0.5); } c.globalAlpha = 1; return; }
  shade(c, k, 0.52 * up);
  // A wall of level meters jumps with the crowd, and a red line keeps scanning it.
  const n = 40, w = k.w / n; for (let i = 0; i < n; i++) { const lv = (0.25 + 0.75 * Math.abs(Math.sin(i * 0.55 + t * (2.4 + 0.5 * (m.take % 3))) * Math.sin(i * 0.21 - t * 1.7))) * clamp(t / 0.4 - (Math.abs(i - n / 2) / n) * 0.6), top = Math.floor(17 * lv); for (let j = 0; j < top; j++) for (const s of [-1, 1]) { c.globalAlpha = up * (0.9 - j * 0.035); c.fillStyle = j > 12 ? "#fff" : j > 8 ? k.p.trim : i % 2 ? k.p.a : tint(k.p.a, 0.18); c.fillRect(i * w + 2, k.h * 0.42 + s * j * row - (s < 0 ? row : 0) + 2, w - 4, row - 4); } }
  lit(c, () => { const x = ((t * 0.55) % 1) * k.w * 1.2 - k.w * 0.1; c.globalAlpha = up * 0.8; c.fillStyle = across(c, x - 160, 160, "transparent", k.p.trim); c.fillRect(x - 160, 0, 160, k.h); }); c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// NFL Network: a shield

/** A shield `s` tall around 0, 0. */
const shield = (c: Ctx, s: number) => { const w = s * 0.42, h = s * 0.5; c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(w * 0.35, -h * 0.8, w * 0.75, -h * 0.78, w, -h * 0.9); c.lineTo(w, h * 0.22); c.bezierCurveTo(w, h * 0.62, w * 0.4, h * 0.72, 0, h); c.bezierCurveTo(-w * 0.4, h * 0.72, -w, h * 0.62, -w, h * 0.22); c.lineTo(-w, -h * 0.9); c.bezierCurveTo(-w * 0.75, -h * 0.78, -w * 0.35, -h * 0.8, 0, -h); c.closePath(); };
const NAVY = "#0B1B36", RED = "#D50A2B";
/** Navy, white and red, or the season's own. */
const inks = (k: Kit): [string, string, string] => (k.theme && k.theme !== "regular" ? [k.p.ink, "#FFFFFF", k.p.trim] : [NAVY, "#FFFFFF", RED]);
const nflnCover: Cover = (c, inn, out, t, k) => {
  const [x, y, big] = [k.w / 2, k.h / 2, k.w * 2.7], [navy, , red] = inks(k), list = [navy, "#FFFFFF", red, k.p.a, "#FFFFFF", k.p.b, k.p.paper];
  c.save(); if (out > 0) { c.beginPath(); c.rect(0, 0, k.w, k.h); c.clip(); }
  // Shield after shield comes at the camera. The last one opens in the middle.
  list.forEach((color, i) => { const u = easeIn(step(inn, i, list.length, 0.46)); if (u > 0) put(c, x, y, 0, 1, () => { shield(c, big * u); c.fillStyle = color; c.fill(); }); });
  if (inn > 0.8) { c.globalAlpha = 0.16; for (let i = 0; i < 5; i++) put(c, x, y, 0, 1, () => { shield(c, k.h * (0.5 + i * 0.42 + ((t * 0.3) % 0.42))); c.lineWidth = 5; c.strokeStyle = "#fff"; c.stroke(); }); c.globalAlpha = 1; }
  if (out > 0) { const s = big * easeIn(out) + 1; hole(c, () => put(c, x, y, 0, 1, () => { shield(c, s); c.fill(); })); put(c, x, y, 0, 1, () => { shield(c, s * 1.05); c.lineWidth = s * 0.05; c.strokeStyle = "#fff"; c.stroke(); shield(c, s * 1.12); c.lineWidth = s * 0.04; c.strokeStyle = red; c.stroke(); }); }
  c.restore();
};
const nflnBurst: Burst = (c, m, t, up, k) => {
  const [x, y] = [k.w / 2, k.h * 0.42], [navy, , red] = inks(k);
  if (isTurn(m) || m.kind === "sack") { const a = clamp((2 - t) / 0.3); if (a <= 0) return; const s = k.h * 0.62 * back(clamp(t / 0.35)), split = m.kind === "sack" ? 0 : easeOut((t - 0.7) / 0.5) * k.w * 0.09; for (const d of [-1, 1]) { c.save(); c.globalAlpha = a; c.translate(x + d * split, y + (d > 0 ? split * 0.4 : 0)); c.rotate(d * split * 0.0016); c.beginPath(); c.moveTo(0, -k.h); c.lineTo(d * k.w, -k.h); c.lineTo(d * k.w, k.h); c.lineTo(0, k.h); for (let i = 6; i >= 0; i--) c.lineTo((i % 2 ? 22 : -22) * (split ? 1 : 0), -s * 0.6 + (i / 6) * s * 1.2); c.clip(); shield(c, s); c.fillStyle = k.p.a; c.fill(); c.lineWidth = 14; c.strokeStyle = "#fff"; c.stroke(); c.restore(); } return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.2) / 1), [bx, by, s] = flight(k, u, good, m.dir); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.6, "#fff", 13); put(c, bx, by, t * 6, s, () => { shield(c, 90); c.fillStyle = good ? navy : red; c.fill(); c.lineWidth = 7; c.strokeStyle = "#fff"; c.stroke(); }); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { for (let i = 0; i < 7; i++) { const u = (t - i * 0.07) / 1; if (u <= 0 || u >= 1) continue; c.globalAlpha = (1 - i / 8) * (1 - u * 0.4); put(c, k.w * (m.dir > 0 ? u : 1 - u), k.h * 0.45, 0, 1 - i * 0.09, () => { shield(c, k.h * 0.4); if (i) { c.lineWidth = 8; c.strokeStyle = i % 2 ? "#fff" : k.p.a; c.stroke(); } else { c.fillStyle = k.p.a; c.fill(); c.lineWidth = 9; c.strokeStyle = "#fff"; c.stroke(); } }); } c.globalAlpha = 1; return; }
  shade(c, k, 0.38 * up);
  // Flag stripes roll behind, stars come out of the shield.
  for (let i = 0; i < 9; i++) { c.globalAlpha = up * 0.75 * clamp(t / 0.4 - i * 0.05); c.fillStyle = i % 2 ? "#fff" : i % 4 ? k.p.a : red; c.beginPath(); for (let j = 0; j <= 30; j++) { const px = (j / 30) * k.w; c.lineTo(px, k.h * (0.1 + i * 0.075) + 20 * Math.sin(j * 0.32 - t * 3.2)); } for (let j = 30; j >= 0; j--) { const px = (j / 30) * k.w; c.lineTo(px, k.h * (0.1 + (i + 0.62) * 0.075) + 20 * Math.sin(j * 0.32 - t * 3.2)); } c.fill(); }
  put(c, x, y, 0, back(clamp((t - 0.1) / 0.5)), () => { c.globalAlpha = up; shield(c, k.h * 0.74); c.fillStyle = navy; c.fill(); c.lineWidth = 16; c.strokeStyle = "#fff"; c.stroke(); });
  for (let i = 0; i < 30; i++) { const u = (t - 0.3 - k.r[i] * 3.2) / 1.6; if (u <= 0 || u >= 1) continue; const a = (i / 30) * TAU * (m.take % 2 ? 3 : 1); c.globalAlpha = up * (1 - u); put(c, x + Math.cos(a) * u * k.w * 0.55, y + Math.sin(a) * u * k.h * 0.6, u * 3, 0.4 + u, () => { if (k.shape) return mark(c, k, 50, "#fff"); c.beginPath(); for (let j = 0; j < 10; j++) { const q = j % 2 ? 9 : 22, b = (j / 10) * TAU - TAU / 4; c.lineTo(Math.cos(b) * q, Math.sin(b) * q); } c.closePath(); c.fillStyle = "#fff"; c.fill(); }); }
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// Netflix: threads of light

const WARM = ["#FF2B3A", "#B1060F", "#FF7A2F", "#7A0A5C", "#FFB23C", "#E5143C", "#3F2BD6", "#FF4F7B"];
const thread = (k: Kit, i: number) => (k.theme && k.theme !== "regular" ? (i % 7 === 0 ? k.p.a : i % 11 === 0 ? k.p.b : inkOf(k, WARM)[i % 6]) : i % 7 === 0 ? k.p.a : i % 11 === 0 ? k.p.b : WARM[i % 8]);
const netflixCover: Cover = (c, inn, out, t, k) => {
  const n = 64, w = k.w / n;
  if (inn > 0.6) { c.fillStyle = "#0A0607"; c.globalAlpha = clamp((inn - 0.6) / 0.25) * (1 - clamp(out / 0.3)); c.fillRect(0, 0, k.w, k.h); c.globalAlpha = 1; }
  // Threads grow from the middle line until they stand side by side; then the camera goes through between them.
  const zoom = easeIn(out);
  for (let i = 0; i < n; i++) {
    const u = easeInOut(clamp((inn * 1.5 - k.r[i] * 0.5))); if (u <= 0) continue;
    const mid = i - n / 2 + 0.5, x = k.w / 2 + mid * w * (1 + zoom * 26) + Math.sign(mid) * zoom * k.w * 0.18, tw = (w + 1.5) * (1 + zoom * 3), h = k.h * u;
    if (x + tw < 0 || x - tw > k.w) continue;
    const g = c.createLinearGradient(0, k.h / 2 - h / 2, 0, k.h / 2 + h / 2), color = thread(k, i); g.addColorStop(0, tint(color, -0.55)); g.addColorStop(clamp(0.5 + 0.35 * Math.sin(t * 4 + i * 0.7), 0.05, 0.95), tint(color, 0.3)); g.addColorStop(1, tint(color, -0.55));
    c.fillStyle = g; c.globalAlpha = 1 - clamp((out - 0.55) / 0.45); c.fillRect(x - tw / 2, k.h / 2 - h / 2, tw, h);
  }
  c.globalAlpha = 1;
};
const netflixBurst: Burst = (c, m, t, up, k) => {
  if (isTurn(m) || m.kind === "sack") { const a = clamp((2 - t) / 0.4), s = m.kind === "sack" ? 14 : 30; if (a <= 0) return; for (let i = 0; i < s; i++) { const u = easeOut((t - k.r[i] * 0.25) / 0.4), fall = easeIn((t - 0.9 - k.r[i + 40] * 0.4) / 0.7), h = k.h * (0.3 + 0.6 * k.r[i + 80]) * u; c.globalAlpha = a; put(c, k.w * (0.5 + (i / s - 0.5) * 0.8), k.h * (0.42 + fall), (k.r[i + 120] - 0.5) * fall * 2.4, 1, () => { c.fillStyle = down(c, -h / 2, h, thread(k, i), "transparent"); c.fillRect(-7, -h / 2, 14, h); }); } c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.15) / 1.1); c.globalAlpha = clamp((3 - t) / 0.4); lit(c, () => { for (let i = 0; i < 5; i++) { c.strokeStyle = thread(k, i + 1); c.lineWidth = 5; c.beginPath(); for (let j = 0; j <= 30; j++) { const [x, y] = flight(k, (j / 30) * u, good, m.dir); if (j) c.lineTo(x + (i - 2) * 12, y + Math.sin(j * 0.4 + i) * 9); else c.moveTo(x + (i - 2) * 12, y); } c.stroke(); } }); posts(c, k, t / 0.7, "#F5E9E6", 10); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const u = t / 1.5; if (u >= 1) return; lit(c, () => { for (let i = 0; i < 24; i++) { const y = k.h * (0.26 + 0.42 * (i / 24)), w = k.w * (0.4 + 0.5 * k.r[i]), x = (m.dir > 0 ? easeInOut(u) : 1 - easeInOut(u)) * (k.w + w * 2) - w * 1.5 + (k.r[i + 30] - 0.5) * 300; c.globalAlpha = 1 - u * u; c.fillStyle = across(c, x, w, m.dir > 0 ? "transparent" : thread(k, i), m.dir > 0 ? thread(k, i) : "transparent"); c.fillRect(x, y, w, k.h * 0.011); } }); c.globalAlpha = 1; return; }
  shade(c, k, 0.58 * up);
  // A curtain of threads sways, parted around the word, with a slow bloom behind.
  lit(c, () => { const n = 90; for (let i = 0; i < n; i++) { const p = i / (n - 1) - 0.5, bow = Math.sin(t * 1.5 + i * 0.22 * (m.take % 2 ? -1 : 1)), h = k.h * (0.45 + 0.55 * Math.abs(p) * 2) * easeOut((t - Math.abs(p) * 0.5) / 0.6); if (h <= 0) continue; const x = k.w * (0.5 + p * 1.05) + bow * 13, y = k.h * 0.42; const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, "transparent"); g.addColorStop(0.5 + 0.2 * bow, thread(k, i)); g.addColorStop(1, "transparent"); c.globalAlpha = up * (0.35 + 0.65 * Math.abs(p) * 2); c.fillStyle = g; c.fillRect(x, y - h / 2, 5 + 4 * k.r[i], h); } });
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// YouTube: a button and a bar

const inSeason = (k: Kit) => !!k.theme && k.theme !== "regular";
const play = (c: Ctx, s: number) => { c.beginPath(); c.moveTo(-s * 0.42, -s * 0.5); c.lineTo(s * 0.5, 0); c.lineTo(-s * 0.42, s * 0.5); c.closePath(); };
const ytCover: Cover = (c, inn, out, t, k) => {
  const [x, y] = [k.w / 2, k.h / 2], button = clamp(inn / 0.4), grow = easeInOut((inn - 0.5) / 0.5);
  // The button pops up, somebody presses it, and it becomes the whole picture.
  const press = inn > 0.36 && inn < 0.5 ? 0.86 : 1, bw = (k.h * 0.52 * back(button) * press) * (1 - grow) + (k.w + 60) * grow, bh = (k.h * 0.36 * back(button) * press) * (1 - grow) + (k.h + 60) * grow;
  round(c, x - bw / 2, y - bh / 2, bw, bh, k.h * 0.1 * (1 - grow)); c.fillStyle = inSeason(k) ? k.p.trim : k.p.a; c.fill();
  if (grow > 0) for (let i = 0; i < 3; i++) { const u = easeOut((inn - 0.62 - i * 0.09) / 0.25); if (u <= 0) continue; round(c, x - (k.w * u) / 2 - 30, y - ((k.h + 60) * u) / 2, k.w * u + 60, (k.h + 60) * u, k.h * 0.5 * (1 - u)); c.fillStyle = [k.p.b, k.p.paper, k.p.ink][i]; c.fill(); }
  if (grow < 0.6) { c.globalAlpha = 1 - grow / 0.6; put(c, x, y, 0, back(button) * press, () => { play(c, k.h * 0.17); c.fillStyle = "#fff"; c.fill(); }); c.globalAlpha = 1; }
  // The red bar fills along the bottom while it holds.
  if (inn > 0.85) { const u = clamp((t - 1) / 0.9 + 0.15); c.fillStyle = "rgba(255,255,255,.3)"; c.fillRect(0, k.h * 0.955, k.w, 12); c.fillStyle = inSeason(k) ? k.p.trim : "#FF0033"; c.fillRect(0, k.h * 0.955, k.w * u, 12); c.beginPath(); c.arc(k.w * u, k.h * 0.955 + 6, 17, 0, TAU); c.fill(); }
  if (out > 0) hole(c, () => put(c, x - k.w * 0.1 * out, y, 0, 1, () => { play(c, k.w * 3.4 * easeIn(out)); c.fill(); }));
};
const ytBurst: Burst = (c, m, t, up, k) => {
  const red = inSeason(k) ? k.p.trim : "#FF0033";
  if (isTurn(m) || m.kind === "sack") { const a = clamp((1.9 - t) / 0.3), s = back(clamp(t / 0.3)) * k.h * 0.4; if (a <= 0) return; c.globalAlpha = a; round(c, k.w / 2 - s * 0.72, k.h * 0.42 - s / 2, s * 1.44, s, s * 0.28); c.fillStyle = m.kind === "sack" ? "#0F0F0F" : k.p.a; c.fill(); c.fillStyle = "#fff"; if (m.kind === "sack") { c.fillRect(k.w / 2 - s * 0.2, k.h * 0.42 - s * 0.24, s * 0.13, s * 0.48); c.fillRect(k.w / 2 + s * 0.07, k.h * 0.42 - s * 0.24, s * 0.13, s * 0.48); } else put(c, k.w / 2, k.h * 0.42, Math.PI * easeInOut((t - 0.35) / 0.5), 1, () => { play(c, s * 0.5); c.fill(); }); c.globalAlpha = 1; return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.2) / 1), [x, y, s] = flight(k, u, good, m.dir); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.6, "#fff", 16); posts(c, k, t / 0.6, red, 7); put(c, x, y, 0, s, () => { round(c, -46, -32, 92, 64, 18); c.fillStyle = good ? red : "#0F0F0F"; c.fill(); play(c, 32); c.fillStyle = "#fff"; c.fill(); }); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { for (let i = 0; i < 3; i++) { const u = t / 1.2 - i * 0.12; if (u <= 0 || u >= 1) continue; put(c, k.w / 2 + m.dir * (i - 1) * k.h * 0.26, k.h * 0.45, m.dir > 0 ? 0 : Math.PI, 0.7 + 0.3 * back(u * 2.5), () => { play(c, k.h * 0.27); c.globalAlpha = Math.sin(u * Math.PI); c.fillStyle = i === 1 ? red : "#fff"; c.fill(); }); } c.globalAlpha = 1; return; }
  shade(c, k, 0.36 * up);
  // Bubbles of thumbs-up size come up like a live chat gone wild, round a ring that keeps loading.
  c.lineCap = "round"; c.lineWidth = 26; c.strokeStyle = "rgba(255,255,255,.25)"; c.globalAlpha = up; c.beginPath(); c.arc(k.w / 2, k.h * 0.42, k.h * 0.36, 0, TAU); c.stroke(); c.strokeStyle = k.p.a; c.beginPath(); c.arc(k.w / 2, k.h * 0.42, k.h * 0.36, t * 3, t * 3 + 1 + 3.4 * Math.abs(Math.sin(t * 1.2))); c.stroke();
  for (let i = 0; i < 48; i++) { const u = (t - k.r[i] * 3.6) / 2.1; if (u <= 0 || u >= 1) continue; const s = k.h * (0.035 + 0.04 * k.r[i + 50]) * back(clamp(u * 6)), side = i % 2 ? 1 : -1; c.globalAlpha = up * Math.min(1, (1 - u) * 3); put(c, k.w * (0.5 + side * (0.2 + 0.3 * k.r[i + 100])) + Math.sin(u * 8 + i) * 26, k.h * (1.05 - u * 1.1), Math.sin(u * 6 + i) * 0.25, 1, () => { if (k.shape && i % 3) return mark(c, k, s * 2, i % 2 ? k.p.trim : k.p.trim2); round(c, -s, -s * 0.72, s * 2, s * 1.44, s * 0.42); c.fillStyle = [red, k.p.a, "#fff", k.p.b][(i + m.take) % 4]; c.fill(); play(c, s * 0.8); c.fillStyle = (i + m.take) % 4 === 2 ? red : "#fff"; c.fill(); }); }
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// High school: a wall of amber bulbs, like the board at the end of the field

const bulbs = (c: Ctx, k: Kit, on: (x: number, y: number) => number, color: string, a = 1) => {
  const d = k.h / 15, nx = Math.ceil(k.w / d) + 1, path = [new Path2D(), new Path2D(), new Path2D()];
  for (let y = 0; y < 15; y++) for (let x = 0; x < nx; x++) { const v = clamp(on(x / nx, y / 15)); if (v <= 0.04) continue; const p = path[v > 0.75 ? 2 : v > 0.35 ? 1 : 0]; p.moveTo((x + 0.86) * d, (y + 0.5) * d); p.arc((x + 0.5) * d, (y + 0.5) * d, d * 0.36, 0, TAU); }
  c.fillStyle = color; path.forEach((p, i) => { c.globalAlpha = a * [0.22, 0.55, 1][i]; c.fill(p); }); c.globalAlpha = 1;
};
const hsCover: Cover = (c, inn, out, t, k) => {
  // The board comes down in planks, its bulbs warm up from the middle, and then somebody throws the switch.
  const n = 6, h = k.h / n;
  for (let i = 0; i < n; i++) {
    const u = back(step(inn, i, n, 0.4)), o = easeIn(step(out, n - 1 - i, n, 0.45)); if (inn <= 0 || o >= 1) continue;
    const x = (i % 2 ? 1 : -1) * k.w * 1.05 * (1 - Math.min(1, u)) + (i % 2 ? -1 : 1) * k.w * 1.05 * o;
    c.fillStyle = i % 2 ? "#16281E" : "#132219"; c.fillRect(x - 2, i * h, k.w + 4, h + 1); c.fillStyle = "rgba(243,235,214,.13)"; c.fillRect(x, i * h, k.w, 3);
  }
  const warm = clamp((inn - 0.55) / 0.3) * (1 - clamp(out / 0.25)); if (warm <= 0) return;
  lit(c, () => bulbs(c, k, (x, y) => { const e = Math.min(x, 1 - x, y * 0.8, (1 - y) * 0.8) < 0.075 ? 1 : 0; return e ? ((Math.floor(x * 30 + y * 15 + t * 9) % 3) ? 0.45 : 1) : 0; }, k.p.trim, warm));
};
const hsBurst: Burst = (c, m, t, up, k) => {
  if (isTurn(m) || m.kind === "sack") { const a = clamp((1.8 - t) / 0.3); if (a > 0) bulbs(c, k, (x, y) => (Math.abs(((x - 0.5) * k.w) / k.h) + Math.abs(y - 0.5) < t * 1.7 && Math.abs(((x - 0.5) * k.w) / k.h) + Math.abs(y - 0.5) > t * 1.7 - 0.4 ? 1 : 0), k.p.trim, a); return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.2) / 1), [x, y] = flight(k, u, good, m.dir); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.6, k.p.trim, 13); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(x, y, 34, 20, t * 7, 0, TAU); c.fill(); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const u = t / 1.5; if (u < 1) bulbs(c, k, (x, y) => { const v = (m.dir > 0 ? x : 1 - x) + Math.abs(y - 0.5) * 0.5, w = u * 1.8 - v; return w > 0 && w < 0.5 && Math.floor(v * 12) % 3 ? 1.2 - w : 0; }, tint(k.p.a, 0.4), 1 - u * 0.4); return; }
  // Everything on the board at once: a chase round the frame and rings of light from the middle, first in amber and then in the school's color.
  shade(c, k, 0.6 * up);
  lit(c, () => {
    bulbs(c, k, (x, y) => { const r = Math.hypot(((x - 0.5) * k.w) / k.h, y - 0.42); return 0.5 + 0.5 * Math.sin(r * 17 - t * 8) > 0.72 ? 1.1 - r * 0.45 : 0; }, tint(k.p.a, 0.4), up);
    bulbs(c, k, (x, y) => (Math.min(x, 1 - x, y * 0.8, (1 - y) * 0.8) < 0.075 && Math.floor(x * 30 + y * 15 - t * 12) % 4 < 2 ? 1 : 0), k.p.trim, up);
  });
};

// ---------------------------------------------------------------------------
// College: the student section holds up its cards

const cards = (c: Ctx, k: Kit, f: (x: number, y: number, i: number) => { u: number; color: string } | null) => {
  const nx = 26, ny = 14, w = k.w / nx, h = k.h / ny;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = f((x + 0.5) / nx, (y + 0.5) / ny, y * nx + x); if (!o || o.u <= 0) continue; const s = Math.min(1, o.u); c.fillStyle = o.color; c.fillRect(x * w, y * h + (h * (1 - s)) / 2, w + 0.6, h * s + 0.6); }
};
const collegeCover: Cover = (c, inn, out, t, k) => {
  // A wave of cards goes up from both corners. While it holds they turn over: his school, the others, gold.
  const field = (x: number, y: number) => (Math.abs(x - 0.5) * 1.3 + (1 - y) * 0.6) / 1.25;
  cards(c, k, (x, y, i) => {
    const w = field(x, y), u = easeOut((inn - (1 - w) * 0.62) / 0.36) * (1 - easeIn((out - w * 0.6) / 0.4)); if (u <= 0.01) return null;
    const turn = Math.floor(t * 1.5 + x * 2.2), stripe = (Math.floor(x * 26) + Math.floor(y * 14)) % 9 === 0, edge = Math.abs(y - 0.5) > 0.43;
    return { u, color: edge ? k.p.trim : stripe ? "#F6F0E0" : tint((x < 0.5) === (turn % 2 === 0) ? k.p.a : k.p.b, (k.r[i % 390] - 0.5) * 0.16) };
  });
};
const collegeBurst: Burst = (c, m, t, up, k) => {
  if (isTurn(m) || m.kind === "sack") { const a = clamp((1.8 - t) / 0.4); if (a > 0) { c.globalAlpha = a; cards(c, k, (x, _y, i) => { const u = t * 2.2 - Math.abs(x - 0.5) * 2; return u > 0 && u < 0.9 ? { u: Math.sin((u / 0.9) * Math.PI), color: i % 5 ? k.p.a : k.p.trim } : null; }); c.globalAlpha = 1; } return; }
  if (isKick(m)) { const good = m.kind === "field-goal", u = clamp((t - 0.2) / 1), [x, y] = flight(k, u, good, m.dir); c.globalAlpha = clamp((3 - t) / 0.4); posts(c, k, t / 0.6, "#F6F0E0", 18); posts(c, k, t / 0.6, k.p.trim, 8); c.fillStyle = "#7A4322"; c.beginPath(); c.ellipse(x, y, 36, 21, t * 7, 0, TAU); c.fill(); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const u = t / 1.5; if (u >= 1) return; for (let i = 0; i < 5; i++) { const v = (u * 1.9 - i * 0.13) * k.w, x = m.dir > 0 ? v - k.w * 0.2 : k.w * 1.2 - v; put(c, x, k.h / 2, m.dir > 0 ? 0 : Math.PI, 1, () => { c.beginPath(); c.moveTo(-150, -k.h * 0.3); c.lineTo(0, 0); c.lineTo(-150, k.h * 0.3); c.lineTo(-210, k.h * 0.3); c.lineTo(-60, 0); c.lineTo(-210, -k.h * 0.3); c.closePath(); c.globalAlpha = 1 - u; c.fillStyle = [k.p.a, k.p.trim, "#F6F0E0"][i % 3]; c.fill(); }); } c.globalAlpha = 1; return; }
  shade(c, k, 0.45 * up);
  // The stand does its trick along the top and the bottom, and streamers come down over the band.
  c.globalAlpha = up; cards(c, k, (x, y, i) => { if (y > 0.2 && y < 0.8) return null; const w = Math.sin(x * 9 - t * 5 + (y > 0.5 ? 2 : 0)); return { u: clamp(t * 3 - Math.abs(x - 0.5) * 2) * (0.55 + 0.45 * Math.abs(w)), color: w > 0.25 ? k.p.a : w < -0.45 ? k.p.trim : i % 2 ? k.p.b : "#F6F0E0" }; });
  c.lineWidth = 12; c.lineCap = "round";
  for (let i = 0; i < 22; i++) { const u = (t - k.r[i] * 1.6) / 2.4; if (u <= 0 || u >= 1) continue; const x = k.w * k.r[i + 60], y = k.h * (u * 1.5 - 0.3); c.globalAlpha = up * (1 - u * 0.5); c.strokeStyle = [k.p.a, k.p.trim, "#F6F0E0"][i % 3]; c.beginPath(); for (let j = 0; j < 9; j++) { const q = [x + Math.sin(j * 1.1 + t * 5 + i) * 24, y - j * 26] as const; if (j) c.lineTo(...q); else c.moveTo(...q); } c.stroke(); }
  c.globalAlpha = 1;
};

/** Two steel doors swing in from the sides, their near edges tall, and meet in the middle; then they swing away into the deep. */
const d3Cover: Cover = (c, inn, out, t, k) => {
  const u = easeOut(inn), o = easeIn(out), reach = u * (1 - o); if (reach <= 0) return;
  for (const s of [-1, 1]) {
    const edge = s < 0 ? 0 : k.w, tall = 1 + (1 - u) * 0.8 - o * 0.7, seam = edge - s * (k.w / 2 + 1) * reach;
    for (const [i, f] of [0, 0.05, 0.085].entries()) {
      const a = edge + (seam - edge) * f, b = edge + (seam - edge) * (1 - f), ha = k.h * (0.5 - f), hb = k.h * tall * (0.5 - f), y = k.h / 2;
      c.beginPath(); c.moveTo(a, y - ha); c.lineTo(b, y - hb); c.lineTo(b, y + hb); c.lineTo(a, y + ha); c.closePath();
      c.fillStyle = across(c, Math.min(edge, seam), Math.abs(seam - edge), i === 1 ? "#AEB6BF" : s < 0 ? k.p.a : "#07090C", i === 1 ? "#5B636C" : s < 0 ? "#07090C" : k.p.b); c.fill();
    }
    lit(c, () => { const x = edge + (seam - edge) * ((t * 0.7) % 1); c.fillStyle = across(c, x - 90, 180, "transparent", "rgba(255,255,255,.22)"); c.fillRect(x - 90, 0, 180, k.h); });
  }
};
/** A score has its wall of letters, and nothing is drawn behind that. Everything else gets the lines of the shield, coming out of the deep. */
const d3Burst: Burst = (c, m, t, up, k) => {
  if (!/sack|field-goal|big-play|final/.test(m.kind)) return;
  const end = m.kind === "final", kind = ["sack", "field-goal", "missed-field-goal", "big-play", "final"].indexOf(m.kind), a = end ? up : clamp((2.2 - t) / 0.5);
  if (a <= 0) return;
  if (end) shade(c, k, 0.6 * up);
  lit(c, () => { for (let i = 0; i < 5 + kind; i++) {
    const u = (i / (5 + kind) + t * (0.3 + 0.06 * (m.take % 3))) % 1, r = u * u * k.h * 1.5; if (r < 2) continue;
    c.globalAlpha = a * Math.min(1, u * 3) * (1 - u) * 1.6 > 1 ? 1 : Math.max(0, a * Math.min(1, u * 3) * (1 - u) * 1.6); c.strokeStyle = m.kind === "missed-field-goal" ? "#FF5C6C" : i % 3 ? k.p.trim : "#fff"; c.lineWidth = 1.5 + 5 * u;
    c.save(); c.translate(k.w / 2 + m.dir * u * k.w * 0.03, k.h * 0.46); c.beginPath(); for (const [x, y] of [[-0.94, -0.88], [0, -1], [0.94, -0.88], [0.79, 0.72], [0, 1], [-0.79, 0.72]]) c.lineTo(x * r, y * r); c.closePath(); c.stroke(); c.restore();
  } });
  c.globalAlpha = 1;
};

const all = <T,>(d3: T, cbs: T, fox: T, nbc: T, tnf: T, espn: T, nfln: T, netflix: T, yt: T, hs: T, college: T, tw: T, sc: T, colossus: T): Record<Station, T> => ({ tw, sc, colossus, d3, cbs, fox, nbc, tnf, espn, nfln, netflix, yt, hs, college });
export const TV_COVER = all<Cover>(hold("d3", d3Cover), hold("cbs", cbsCover), hold("fox", foxCover), hold("nbc", nbcCover), hold("tnf", tnfCover), hold("espn", espnCover), hold("nfln", nflnCover), hold("netflix", netflixCover), hold("yt", ytCover), hold("hs", hsCover), hold("college", collegeCover), hold("tw", twCover), hold("sc", scCover), hold("colossus", coCover));
export const TV_BURST = all<Burst>(dressed("d3", d3Burst), dressed("cbs", cbsBurst), dressed("fox", foxBurst), dressed("nbc", nbcBurst), dressed("tnf", tnfBurst), dressed("espn", espnBurst), dressed("nfln", nflnBurst), dressed("netflix", netflixBurst), dressed("yt", ytBurst), dressed("hs", hsBurst), dressed("college", collegeBurst), dressed("tw", twBurst), dressed("sc", scBurst), dressed("colossus", coBurst));
