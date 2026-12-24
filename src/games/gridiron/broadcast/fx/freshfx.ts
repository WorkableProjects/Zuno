/** Transitions and celebrations of the newspaper, the arcade, the blackboard, the pennants and the gala. Fixed seeds, like all the others. */
import type { Moment } from "./bursts";
import { back, clamp, easeIn, easeInOut, easeOut, star, step, tint, type Cover, type Ctx, type Kit } from "./covers";
import { mark, put, shade } from "./netfx";

const TAU = Math.PI * 2;
export type Burst = (c: Ctx, m: Moment, t: number, up: number, k: Kit) => void;
const turnover = /interception|fumble|downs/;
/** A line that is only drawn as far as `u`. */
const drawn = (c: Ctx, pts: Array<[number, number]>, u: number) => {
  if (u <= 0) return;
  const far = clamp(u) * (pts.length - 1), n = Math.floor(far);
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (n < pts.length - 1) { const f = far - n, [a, b] = [pts[n], pts[n + 1]]; c.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }
  c.stroke();
};
const curve = (f: (u: number) => [number, number], n = 40): Array<[number, number]> => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// ---------------------------------------------------------------------------
// Press

const PAPER = "#F4ECDA", INK = "#1B1714";
const page = (c: Ctx, k: Kit, w: number, h: number, i: number) => {
  c.fillStyle = "rgba(0,0,0,.28)"; c.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
  c.fillStyle = tint(PAPER, -0.03 * (i % 3)); c.fillRect(-w / 2, -h / 2, w, h);
  c.fillStyle = INK; c.fillRect(-w * 0.45, -h * 0.45, w * 0.9, h * 0.012); c.fillRect(-w * 0.45, -h * 0.42, w * 0.9, h * 0.075);
  c.fillStyle = [k.p.a, k.p.b, k.p.trim][i % 3]; c.fillRect(-w * 0.45, -h * 0.31, w * 0.55, h * 0.34);
  put(c, -w * 0.175, -h * 0.14, 0, 1, () => mark(c, k, h * 0.24, PAPER));
  c.fillStyle = "rgba(27,23,20,.5)";
  for (let col = 0; col < 4; col++) for (let l = 0; l < 13; l++) { const x = -w * 0.45 + col * w * 0.232, y = -h * 0.31 + l * h * 0.057; if (col < 3 && y < h * 0.06) { if (col < 2 || l > 6) continue; } c.fillRect(x, y, w * 0.2 * (0.72 + 0.28 * k.r[(i * 40 + col * 13 + l) % 390]), h * 0.017); }
};
const pressCover: Cover = (c, inn, out, t, k) => {
  // Page after page spins in out of the distance until the table is covered, then the lot is swept off.
  const n = 11;
  c.save(); c.translate(-easeIn(out) * k.w * 1.5, 0); c.rotate(-0.12 * easeIn(out));
  if (inn > 0.72) { c.fillStyle = tint(PAPER, -0.12); c.globalAlpha = clamp((inn - 0.72) / 0.18); c.fillRect(-k.w * 0.2, -k.h * 0.4, k.w * 1.8, k.h * 1.9); c.globalAlpha = 1; }
  for (let i = 0; i < n; i++) {
    const u = easeOut(step(inn, i, n, 0.4)); if (u <= 0) continue;
    const x = k.w * (i === n - 1 ? 0.5 : ((i * 0.37) % 1) * 1.04 - 0.02), y = k.h * (i === n - 1 ? 0.5 : ((i * 0.61 + 0.2) % 1)), size = k.h * (i === n - 1 ? 1.02 : 0.86);
    put(c, x, y, (1 - u) * 9 + (k.r[i] - 0.5) * 0.7, 0.05 + 0.95 * u, () => page(c, k, size * 0.8, size, i));
  }
  c.restore();
  void t;
};
const scraps = (c: Ctx, k: Kit, t: number, up: number, n: number, dir: number) => { for (let i = 0; i < n; i++) { const u = t - k.r[i] * 1.4; if (u <= 0) continue; const x = k.w * k.r[(i + 70) % 390] + Math.sin(u * 2.4 + i) * 60 * dir, y = -50 + u * k.h * (0.2 + 0.16 * k.r[(i + 140) % 390]); c.globalAlpha = up; put(c, x, y, Math.sin(u * 1.9 + i) * 1.1, 1, () => { c.scale(1, Math.cos(u * 4 + i)); const s = 13 + 26 * k.r[(i + 210) % 390]; c.fillStyle = i % 6 === 0 ? k.p.trim : i % 4 === 0 ? k.p.a : PAPER; if (k.shape && i % 7 === 0) mark(c, k, s * 1.8, k.p.trim); else { c.beginPath(); c.moveTo(-s, -s * 0.6); c.lineTo(s * 0.8, -s * 0.7); c.lineTo(s, s * 0.5); c.lineTo(-s * 0.7, s * 0.7); c.fill(); c.fillStyle = "rgba(27,23,20,.45)"; for (let l = 0; l < 3; l++) c.fillRect(-s * 0.6, -s * 0.3 + l * s * 0.3, s * 1.1, s * 0.09); } }); } c.globalAlpha = 1; };
const pressBurst: Burst = (c, m, t, up, k) => {
  if (turnover.test(m.kind) || m.kind === "sack") {
    // A bottle of ink goes over.
    const a = clamp((2.5 - t) / 0.5); c.globalAlpha = a; c.fillStyle = m.kind === "sack" ? INK : tint(k.p.a, -0.25);
    for (let i = 0; i < 26; i++) { const an = k.r[i] * TAU, d = easeOut(clamp(t / 0.5)) * k.h * (0.12 + 0.5 * k.r[i + 30]), r = k.h * (i ? 0.02 + 0.055 * k.r[i + 60] : 0.2) * easeOut(t / 0.35); c.beginPath(); c.ellipse(k.w / 2 + (i ? Math.cos(an) * d * 1.5 : 0), k.h * 0.42 + (i ? Math.sin(an) * d : 0), r * 1.15, r, an, 0, TAU); c.fill(); if (i % 3 === 0) c.fillRect(k.w / 2 + Math.cos(an) * d * 1.5 - 3, k.h * 0.42 + Math.sin(an) * d, 6, easeIn(clamp((t - 0.4) / 1.6)) * k.h * 0.3); }
    c.globalAlpha = 1; return;
  }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", a = clamp((3.2 - t) / 0.5), x = k.w / 2, y = k.h * 0.6, s = k.h * 0.26; c.globalAlpha = a; c.strokeStyle = INK; c.lineCap = "round"; c.lineWidth = 15; for (const [i, l] of ([[[x, k.h * 1.05], [x, y]], [[x - s, y], [x + s, y]], [[x - s, y], [x - s, y - s * 1.7]], [[x + s, y], [x + s, y - s * 1.7]]] as Array<Array<[number, number]>>).entries()) { c.strokeStyle = PAPER; c.lineWidth = 25; drawn(c, l, (t - i * 0.12) / 0.2); c.strokeStyle = INK; c.lineWidth = 13; drawn(c, l, (t - i * 0.12) / 0.2); } c.strokeStyle = good ? "#1D7A3E" : "#B3261E"; c.lineWidth = 24; if (good) drawn(c, [[x - s * 0.5, y - s * 0.8], [x - s * 0.1, y - s * 0.35], [x + s * 0.7, y - s * 1.6]], (t - 0.8) / 0.3); else { drawn(c, [[x - s * 0.6, y - s * 1.4], [x + s * 0.6, y - s * 0.3]], (t - 0.8) / 0.18); drawn(c, [[x + s * 0.6, y - s * 1.4], [x - s * 0.6, y - s * 0.3]], (t - 1) / 0.18); } c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { const a = clamp((1.8 - t) / 0.5); c.globalAlpha = a * 0.85; c.fillStyle = INK; for (let i = 0; i < 34; i++) { const y = k.h * k.r[i], u = clamp((t - k.r[i + 40] * 0.4) / 0.5), w = k.w * (0.2 + 0.5 * k.r[i + 80]) * u; c.beginPath(); c.moveTo(m.dir > 0 ? 0 : k.w, y - 5); c.lineTo(m.dir > 0 ? w : k.w - w, y); c.lineTo(m.dir > 0 ? 0 : k.w, y + 5); c.fill(); } c.globalAlpha = 1; return; }
  // Halftone rays, front pages and a storm of torn paper.
  const v = m.take % 3, cell = 26;
  for (let y = 0; y < k.h; y += cell) for (let x = 0; x < k.w; x += cell) { const dx = x - k.w / 2, dy = y - k.h * 0.4, a = Math.atan2(dy, dx) + t * (v ? 0.2 : -0.2), ray = Math.abs(((a / TAU) * 18 + 100) % 1 - 0.5) * 2, r = cell * 0.5 * clamp(ray * 1.3 - 0.35) * clamp(t * 2.6 - Math.hypot(dx, dy) / k.w); if (r < 0.8) continue; c.globalAlpha = up * 0.8; c.fillStyle = v === 1 ? k.p.trim : k.p.a; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  if (v !== 1) for (let i = 0; i < 6; i++) { const u = (t - 0.3 - i * 0.55) / 1.7; if (u <= 0 || u >= 1) continue; c.globalAlpha = up; put(c, k.w * (0.12 + 0.76 * k.r[i + 9]), k.h * (0.2 + 0.5 * k.r[i + 19]), (1 - easeOut(u)) * 8 + u, easeOut(u * 1.4) * (1 - easeIn((u - 0.6) / 0.4)), () => page(c, k, k.h * 0.27, k.h * 0.34, i)); c.globalAlpha = 1; }
  scraps(c, k, t, up, 110, v ? 1 : -1);
};

// ---------------------------------------------------------------------------
// Arcade: falling blocks and big square pixels

const block = (c: Ctx, x: number, y: number, s: number, color: string) => { c.fillStyle = color; c.fillRect(x, y, s, s); c.fillStyle = "rgba(255,255,255,.34)"; c.fillRect(x, y, s, s * 0.14); c.fillRect(x, y, s * 0.14, s); c.fillStyle = "rgba(0,0,0,.34)"; c.fillRect(x, y + s * 0.86, s, s * 0.14); c.fillRect(x + s * 0.86, y, s * 0.14, s); };
const arcadeCover: Cover = (c, inn, out, t, k) => {
  const nx = 16, s = Math.ceil(k.w / nx), ny = Math.ceil(k.h / s);
  // Pieces drop until the screen is full, then the rows are cleared one after another.
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const piece = Math.floor((x + (y % 2) * 2) / 4) + Math.floor(y / 2) * 7, order = (ny - 1 - y) / ny + k.r[piece % 390] * 0.12;
    const u = clamp((inn * 1.32 - order) / 0.2); if (u <= 0) continue;
    const gone = step(out, ny - 1 - y, ny, 0.3); if (gone >= 1) continue;
    const fy = Math.floor((y - (1 - u * u) * ny * 1.1) * 4) / 4;
    if (gone > 0) { if (Math.abs(x - nx / 2 + 0.5) < gone * nx * 0.52) continue; block(c, x * s, y * s, s, gone * 20 % 2 < 1 ? "#fff" : k.p.trim); continue; }
    block(c, x * s, fy * s, s, [k.p.a, k.p.b, tint(k.p.trim, -0.1), tint(k.p.a, 0.25), tint(k.p.b, 0.25)][piece % 5]);
  }
  if (inn > 0.92 && out <= 0 && k.shape) for (let i = 0; i < 8; i++) { c.globalAlpha = Math.floor(t * 5 + i) % 2 ? 1 : 0.35; put(c, k.w * (0.06 + i * 0.126), k.h * (i % 2 ? 0.14 : 0.86), 0, 1, () => mark(c, k, k.h * 0.13, "#fff")); c.globalAlpha = 1; }
};
const boom = (c: Ctx, k: Kit, x: number, y: number, u: number, size: number, i: number) => { if (u <= 0 || u >= 1) return; const f = Math.floor(u * 9) / 9, s = Math.round(size * 0.14); for (let j = 0; j < 20; j++) { const a = (j / 20) * TAU, d = size * f * (j % 2 ? 1 : 0.62); c.fillStyle = j % 3 === 0 ? "#fff" : [k.p.trim, k.p.a, "#FF6BAE"][(i + j) % 3]; c.globalAlpha = f > 0.66 ? 0.6 : 1; c.fillRect(Math.round((x + Math.cos(a) * d) / s) * s, Math.round((y + Math.sin(a) * d) / s) * s, s, s); } c.globalAlpha = 1; };
const arcadeBurst: Burst = (c, m, t, up, k) => {
  const f = Math.floor(t * 14) / 14, s = Math.round(k.h / 22);
  if (turnover.test(m.kind)) { const a = clamp((2.4 - t) / 0.1); if (a <= 0) return; for (let y = 0; y < 6; y++) for (let i = 0; i < 14; i++) { const x = ((i * 0.085 + f * 0.9 * (y % 2 ? 1 : -1)) % 1.2 + 1.2) % 1.2 - 0.1; block(c, Math.round((x * k.w) / s) * s, k.h * 0.22 + y * s * 1.6, s, (y + i) % 2 ? k.p.a : k.p.b); } return; }
  if (m.kind === "sack") { for (let i = 0; i < 5; i++) boom(c, k, k.w * (0.5 + (k.r[i] - 0.5) * 0.4), k.h * (0.4 + (k.r[i + 5] - 0.5) * 0.3), (f - i * 0.16) / 0.8, k.h * 0.3, i); return; }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal"; if (t > 3) return; const gx = Math.round(k.w / 2 / s) * s, gy = Math.round((k.h * 0.6) / s) * s; const n = Math.floor(clamp(f / 0.5) * 8); for (let i = 0; i <= n; i++) { block(c, gx - i * s, gy, s, "#FFE14D"); block(c, gx + i * s, gy, s, "#FFE14D"); if (i < 4) block(c, gx, gy + (i + 1) * s, s, "#FFE14D"); } for (let i = 0; i < Math.floor(clamp((f - 0.4) / 0.4) * 9); i++) for (const q of [-8, 8]) block(c, gx + q * s, gy - i * s, s, "#FFE14D"); const u = clamp((f - 0.9) / 0.9); if (u > 0) { const bx = gx + (good ? 0 : m.dir * 13 * s * u), by = k.h - u * k.h * 0.75; block(c, Math.round(bx / s) * s, Math.round(by / s) * s, s * 1.4, "#A2562A"); } if (good) boom(c, k, k.w / 2, k.h * 0.28, (f - 1.8) / 0.9, k.h * 0.3, 1); return; }
  if (m.kind === "big-play") { const u = f / 1.6; if (u >= 1) return; for (let y = 0; y < 5; y++) for (let i = 0; i < 9; i++) { const x = (m.dir > 0 ? u * 1.7 : 1 - u * 1.7) - m.dir * (i * 0.045 + Math.abs(y - 2) * 0.06); c.globalAlpha = 1 - i / 10; block(c, Math.round((x * k.w) / s) * s, k.h * 0.3 + y * s * 1.7, s, [k.p.trim, k.p.a, "#fff"][i % 3]); } c.globalAlpha = 1; return; }
  shade(c, k, 0.36 * up);
  const v = m.take % 3;
  // Rows of invaders march down, coins fly up, and the sky goes off.
  if (v !== 0) for (let y = 0; y < 4; y++) for (let i = 0; i < 9; i++) { const hop = Math.floor(f * 3) % 2, x = k.w * (0.1 + i * 0.1) + Math.sin(Math.floor(f * 3) * 0.7) * 40, py = k.h * (0.06 + y * 0.12) + hop * 6; if (f > 1 + k.r[y * 9 + i] * 3.6) { boom(c, k, x, py, (f - 1 - k.r[y * 9 + i] * 3.6) / 0.5, k.h * 0.09, i); continue; } c.globalAlpha = up; put(c, x, py, 0, 1, () => mark(c, k, k.h * 0.075, y % 2 ? k.p.trim : tint(k.p.a, 0.3))); c.globalAlpha = 1; }
  for (let i = 0; i < 9; i++) boom(c, k, k.w * (0.08 + 0.84 * k.r[i + 40]), k.h * (0.1 + 0.55 * k.r[i + 60]), (f - 0.15 - i * 0.42) / 0.95, k.h * (0.2 + 0.14 * k.r[i + 80]), i);
  if (v !== 1) for (let i = 0; i < 42; i++) { const u = (f - k.r[i] * 2.6) / 1.7; if (u <= 0 || u >= 1) continue; const x = k.w * k.r[i + 100], y = k.h * (1.05 - Math.sin(u * Math.PI) * (0.5 + 0.45 * k.r[i + 150])), w = s * [1.2, 0.8, 0.3, 0.8][Math.floor(f * 12 + i) % 4]; c.globalAlpha = up; c.fillStyle = "#FFD23A"; c.fillRect(x - w / 2, y, w, s * 1.3); c.fillStyle = "#A87400"; c.fillRect(x - w / 6, y + s * 0.25, w / 3, s * 0.8); c.globalAlpha = 1; }
};

// ---------------------------------------------------------------------------
// Chalk

const DUST = "rgba(246,244,234,";
const chalk = (c: Ctx, color: string, w: number) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; };
const xo = (c: Ctx, x: number, y: number, r: number, o: boolean, u: number) => { if (o) drawn(c, curve((q) => [x + Math.cos(q * TAU * 1.06 - 1.4) * r, y + Math.sin(q * TAU * 1.06 - 1.4) * r * 0.94], 18), u); else { drawn(c, [[x - r, y - r], [x + r, y + r]], u * 2); drawn(c, [[x + r, y - r], [x - r, y + r]], u * 2 - 1); } };
const chalkCover: Cover = (c, inn, out, t, k) => {
  const board = tint(k.p.ink, 0.06), rows = 6;
  // Broad strokes of the sponge lay the slate down, and take it away again.
  for (let i = 0; i < rows; i++) { const u = easeInOut(step(inn, i, rows, 0.42)), o = easeInOut(step(out, i, rows, 0.42)), h = k.h / rows, y = i * h; if (u <= 0 || o >= 1) continue; const from = i % 2 ? 1 - u : o, to = i % 2 ? 1 - o : u; c.fillStyle = board; c.beginPath(); c.moveTo(from * k.w - 34, y - 12); c.quadraticCurveTo(from * k.w + 26, y + h / 2, from * k.w - 22, y + h + 14); c.lineTo(to * k.w + 30, y + h + 14); c.quadraticCurveTo(to * k.w - 24, y + h / 2, to * k.w + 40, y - 12); c.fill(); c.fillStyle = `${DUST}.05)`; c.fillRect(from * k.w, y + h * 0.3, (to - from) * k.w, h * 0.22); }
  const u = clamp((inn - 0.55) / 0.45), left = 1 - clamp(out * 2.2);
  if (u > 0 && left > 0) {
    c.globalAlpha = left; chalk(c, `${DUST}.85)`, Math.max(4, k.h / 150));
    for (let i = 0; i < 11; i++) { const x = k.w * (0.16 + i * 0.068), r = k.h * 0.026; xo(c, x, k.h * 0.8, r, true, u * 2.4 - i * 0.1); if (i % 2 === 0) xo(c, x, k.h * 0.2, r, false, u * 2.4 - i * 0.1); }
    chalk(c, k.p.trim, Math.max(5, k.h / 110)); const run = clamp((t - 0.35) / 0.9); drawn(c, curve((q) => [k.w * (0.18 + 0.1 * Math.sin(q * 5)), k.h * (0.76 - q * 0.52)]), run); drawn(c, curve((q) => [k.w * (0.84 - 0.12 * q * q), k.h * (0.76 - q * 0.5)]), run);
    if (k.shape) for (let i = 0; i < 6; i++) put(c, k.w * (0.1 + i * 0.16), k.h * (i % 2 ? 0.1 : 0.92), k.r[i] - 0.5, u, () => mark(c, k, k.h * 0.1, k.p.trim, 2.4));
    c.globalAlpha = 1;
  }
};
const chalkBurst: Burst = (c, m, t, up, k) => {
  const w = Math.max(6, k.h / 90), a = clamp((2.6 - t) / 0.5);
  if (turnover.test(m.kind)) { c.globalAlpha = a; chalk(c, k.p.trim, w * 1.4); const d = m.dir; drawn(c, curve((q) => [k.w * (0.5 - d * (0.34 - q * 0.68)), k.h * (0.32 - Math.sin(q * Math.PI) * 0.16)]), t / 0.5); drawn(c, [[k.w * (0.5 + d * 0.27), k.h * 0.2], [k.w * (0.5 + d * 0.34), k.h * 0.32], [k.w * (0.5 + d * 0.25), k.h * 0.36]], (t - 0.5) / 0.2); chalk(c, `${DUST}.9)`, w); drawn(c, curve((q) => [k.w * (0.5 + d * (0.34 - q * 0.68)), k.h * (0.62 + Math.sin(q * Math.PI) * 0.14)]), (t - 0.3) / 0.5); drawn(c, [[k.w * (0.5 - d * 0.27), k.h * 0.74], [k.w * (0.5 - d * 0.34), k.h * 0.62], [k.w * (0.5 - d * 0.25), k.h * 0.57]], (t - 0.8) / 0.2); c.globalAlpha = 1; return; }
  if (m.kind === "sack") { c.globalAlpha = a; chalk(c, "#FF8B7B", w * 1.8); xo(c, k.w / 2, k.h * 0.42, k.h * 0.2, false, t / 0.4); chalk(c, `${DUST}.9)`, w); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; drawn(c, [[k.w / 2 + Math.cos(q) * k.h * 0.27, k.h * 0.42 + Math.sin(q) * k.h * 0.27], [k.w / 2 + Math.cos(q) * k.h * 0.36, k.h * 0.42 + Math.sin(q) * k.h * 0.36]], (t - 0.4) / 0.15); } c.globalAlpha = 1; return; }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", x = k.w / 2, y = k.h * 0.6, s = k.h * 0.24; c.globalAlpha = clamp((3.2 - t) / 0.5); chalk(c, `${DUST}.95)`, w * 1.5); drawn(c, [[x, k.h], [x, y]], t / 0.2); drawn(c, [[x - s, y - s * 1.6], [x - s, y], [x + s, y], [x + s, y - s * 1.6]], (t - 0.2) / 0.4); chalk(c, good ? "#A6F0B4" : "#FF8B7B", w * 1.3); c.setLineDash([w * 2, w * 2.4]); drawn(c, curve((q) => [x + (good ? 0 : m.dir * s * 1.7 * q * q) + (good ? k.w * 0.22 * (1 - q) : 0), k.h * (1 - q * 0.86)]), (t - 0.6) / 0.8); c.setLineDash([]); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { c.globalAlpha = clamp((1.9 - t) / 0.5); for (let i = 0; i < 5; i++) { chalk(c, i % 2 ? k.p.trim : `${DUST}.9)`, w); const y = k.h * (0.24 + i * 0.12), x0 = m.dir > 0 ? 0.04 : 0.96; drawn(c, curve((q) => [k.w * (x0 + m.dir * q * 0.9), y + Math.sin(q * 9 + i) * k.h * 0.018]), (t - i * 0.07) / 0.5); } c.globalAlpha = 1; return; }
  const v = m.take % 3;
  c.fillStyle = `rgba(18,34,28,${0.5 * up})`; c.fillRect(0, 0, k.w, k.h);
  c.globalAlpha = up;
  for (let i = 0; i < 17; i++) { const x = k.w * (0.05 + 0.9 * k.r[i + 11]), y = k.h * (0.07 + 0.66 * k.r[i + 41]), r = k.h * (0.035 + 0.05 * k.r[i + 71]), u = (t - 0.1 - i * 0.2) / 0.5; if (u <= 0) continue; chalk(c, [k.p.trim, "#F6F4EA", tint(k.p.a, 0.45)][i % 3], w * 0.8); if (v === 0 || (i % 2 && k.shape === null)) drawn(c, Array.from({ length: 6 }, (_, j) => { const q = (j * 2 * TAU) / 5 - TAU / 4; return [x + Math.cos(q) * r, y + Math.sin(q) * r] as [number, number]; }), u); else if (v === 1) { for (let j = 0; j < 9; j++) { const q = (j / 9) * TAU; drawn(c, [[x + Math.cos(q) * r * 0.4, y + Math.sin(q) * r * 0.4], [x + Math.cos(q) * r * 1.3, y + Math.sin(q) * r * 1.3]], u); } } else xo(c, x, y, r * 0.7, i % 2 === 0, u); if (k.shape && i % 3 === 0) put(c, x + r * 2, y + r, 0.2, back(u), () => mark(c, k, r * 1.6, k.p.trim, 2.6)); }
  chalk(c, k.p.trim, w * 1.5); drawn(c, curve((q) => [k.w * (0.5 + 0.44 * Math.cos(q * TAU * 1.08 - 2)), k.h * (0.5 + 0.43 * Math.sin(q * TAU * 1.08 - 2))], 60), (t - 0.2) / 1);
  for (let i = 0; i < 90; i++) { const u = (t * 0.25 + k.r[i + 200]) % 1; c.fillStyle = `${DUST}${0.5 * (1 - u)})`; c.beginPath(); c.arc(k.w * k.r[i + 100], k.h * u, 1.5 + 2.5 * k.r[i], 0, TAU); c.fill(); }
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// Varsity

/** A felt pennant pointing along +x, sewn round the edge. */
const pennant = (c: Ctx, k: Kit, w: number, h: number, color: string, wave: number) => { const n = 12; const y = (u: number, s: number) => s * (h / 2) * (1 - u) + Math.sin(u * 5 + wave) * h * 0.09 * u; const path = (g: number) => { c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(g + (w - g * 5) * (i / n), y(i / n, -1) + g * (1 - i / n)); for (let i = n; i >= 0; i--) c.lineTo(g + (w - g * 5) * (i / n), y(i / n, 1) - g * (1 - i / n)); c.closePath(); }; path(0); c.fillStyle = color; c.fill(); c.fillStyle = "#FFF9EA"; c.fillRect(-w * 0.03, -h * 0.52, w * 0.05, h * 1.04); path(h * 0.09); c.setLineDash([9, 7]); c.strokeStyle = "rgba(255,249,234,.8)"; c.lineWidth = Math.max(2, h * 0.016); c.stroke(); c.setLineDash([]); put(c, w * 0.24, Math.sin(1.2 + wave) * h * 0.02, 0, 1, () => { if (k.shape) mark(c, k, h * 0.42, "#FFF9EA"); else { star(c, h * 0.17); c.fillStyle = "#FFF9EA"; c.fill(); } }); };
const varsityCover: Cover = (c, inn, out, t, k) => {
  const rows = 5, h = k.h / (rows - 0.4);
  if (inn > 0.75 && out <= 0.2) { c.fillStyle = tint(k.p.ink, 0.05); c.globalAlpha = clamp((inn - 0.75) / 0.2) * (1 - out * 5); c.fillRect(0, 0, k.w, k.h); c.globalAlpha = 1; }
  // Two walls of flags slide into each other like teeth.
  for (let i = 0; i < rows * 2; i++) { const left = i % 2 === 0, j = Math.floor(i / 2), u = easeOut(step(inn, j, rows, 0.6)), o = easeIn(step(out, rows - 1 - j, rows, 0.6)), long = k.w * 1.32, x = -long * (1 - u) - long * o; const y = (j + (left ? 0.3 : 0.8)) * h - h * 0.05; put(c, left ? x : k.w - x, y, left ? 0 : Math.PI, 1, () => pennant(c, k, long, h * 1.34, [k.p.a, k.p.b, tint(k.p.a, -0.3), tint(k.p.b, -0.3)][(i + j) % 4], t * 3 + i)); }
};
const varsityBurst: Burst = (c, m, t, up, k) => {
  const a = clamp((2.6 - t) / 0.5);
  if (turnover.test(m.kind)) { c.globalAlpha = a; const u = easeInOut(clamp(t / 1.1)); for (const [col, s, y] of [[k.p.b, -1, 0.34], [k.p.a, 1, 0.56]] as const) { const d = s * m.dir; put(c, k.w * (0.5 - d * (0.95 - u * 1.05)), k.h * y, d > 0 ? 0 : Math.PI, 1, () => pennant(c, k, k.w * 0.5, k.h * 0.24, col, t * 5)); } c.globalAlpha = 1; return; }
  if (m.kind === "sack") { c.globalAlpha = a; for (let i = 0; i < 4; i++) { const u = (t - i * 0.13) / 0.2; if (u <= 0) continue; put(c, k.w * (0.36 + i * 0.1), k.h * (0.32 + (i % 2) * 0.2), i - 1, 1 + 1.6 * (1 - clamp(u)), () => { c.fillStyle = i % 2 ? k.p.a : k.p.trim; star(c, k.h * 0.13, 8, 0.72); c.fill(); c.setLineDash([8, 6]); c.strokeStyle = "#FFF9EA"; c.lineWidth = 3; star(c, k.h * 0.108, 8, 0.72); c.stroke(); c.setLineDash([]); }); } c.globalAlpha = 1; return; }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", x = k.w / 2, y = k.h * 0.62, s = k.h * 0.25, u = back(clamp(t / 0.45)); c.globalAlpha = clamp((3.2 - t) / 0.5); for (const [col, w] of [[k.p.ink, 32], ["#FFF9EA", 22], [k.p.trim, 14]] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(x, k.h * 1.1); c.lineTo(x, y + (1 - u) * k.h); c.moveTo(x - s, y - s * 1.6 + (1 - u) * k.h); c.lineTo(x - s, y + (1 - u) * k.h); c.lineTo(x + s, y + (1 - u) * k.h); c.lineTo(x + s, y - s * 1.6 + (1 - u) * k.h); c.stroke(); } const q = clamp((t - 0.6) / 1); if (q > 0) put(c, x + (good ? 0 : m.dir * s * 1.7 * q), k.h * (1.05 - q * 0.8), q * 9, 1.5 - q * 0.7, () => { c.beginPath(); c.ellipse(0, 0, k.h * 0.075, k.h * 0.045, 0, 0, TAU); c.fillStyle = "#8A4A22"; c.fill(); c.strokeStyle = "#FFF9EA"; c.lineWidth = 4; c.stroke(); }); c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { c.globalAlpha = clamp((1.9 - t) / 0.4); for (let i = 0; i < 4; i++) { const u = easeOut(clamp((t - i * 0.12) / 1)); put(c, k.w * (0.5 - m.dir * (0.9 - u * 1.3)), k.h * (0.24 + i * 0.15), m.dir > 0 ? 0 : Math.PI, 1, () => pennant(c, k, k.w * 0.34, k.h * 0.14, [k.p.a, k.p.trim][i % 2], t * 6 + i)); } c.globalAlpha = 1; return; }
  shade(c, k, 0.24 * up);
  const v = m.take % 3;
  // The whole stand waves its pennants, and patches rain down.
  c.globalAlpha = up;
  if (v !== 2) for (let i = 0; i < 16; i++) { const x = k.w * ((i + 0.5) / 16), rise = easeOut(clamp((t - k.r[i] * 0.6) / 0.6)), y = k.h * (1.08 - rise * (0.2 + 0.16 * k.r[i + 20])), sway = Math.sin(t * 4.5 + i * 0.8) * 0.42; put(c, x, y, sway - 0.25, 1, () => { c.fillStyle = "#B98A55"; c.fillRect(-4, 0, 8, k.h * 0.5); pennant(c, k, k.h * 0.27, k.h * 0.15, [k.p.a, k.p.trim, k.p.a, "#FFF9EA"][i % 4], t * 6 + i); }); }
  if (v !== 0) for (let y = 0; y < 2; y++) for (let i = 0; i < 18; i++) { const drop = back(clamp((t - i * 0.03 - y * 0.3) / 0.5)); const x = k.w * (i / 17), sag = Math.sin((i / 17) * Math.PI * 2 + 0.6) * 24; put(c, x, -k.h * 0.16 + drop * k.h * (0.2 + y * 0.13) + sag, Math.PI / 2 + Math.sin(t * 3 + i) * 0.1, 1, () => { c.beginPath(); c.moveTo(0, -k.w * 0.024); c.lineTo(k.h * 0.09, 0); c.lineTo(0, k.w * 0.024); c.fillStyle = [k.p.a, "#FFF9EA", k.p.trim][(i + y) % 3]; c.fill(); }); }
  for (let i = 0; i < 70; i++) { const u = t - k.r[i + 50] * 1.8; if (u <= 0) continue; put(c, k.w * k.r[i + 120], -40 + u * k.h * (0.24 + 0.2 * k.r[i]), u * (k.r[i + 9] - 0.5) * 5, 1, () => { const s = 9 + 15 * k.r[i + 190]; c.fillStyle = [k.p.a, k.p.trim, "#FFF9EA"][i % 3]; if (k.shape && i % 4 === 0) mark(c, k, s * 2.4, k.p.trim); else if (i % 2) { star(c, s); c.fill(); } else { c.beginPath(); c.arc(0, 0, s * 0.8, 0, TAU); c.fill(); c.setLineDash([4, 3]); c.strokeStyle = "rgba(0,0,0,.4)"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s * 0.56, 0, TAU); c.stroke(); c.setLineDash([]); } }); }
  c.globalAlpha = 1;
};

// ---------------------------------------------------------------------------
// Gala

const gold = (c: Ctx, k: Kit, x0: number, y0: number, x1: number, y1: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, tint(k.p.trim, -0.35)); g.addColorStop(0.45, k.p.trim); g.addColorStop(0.55, "#FFF3D0"); g.addColorStop(1, tint(k.p.trim, -0.35)); return g; };
const fan = (c: Ctx, k: Kit, x: number, y: number, r: number, u: number, n: number, width: number, up = -1) => { for (let i = 0; i < n; i++) { const a = Math.PI * (i / (n - 1)), far = easeInOut(clamp(u * 1.6 - Math.abs(i - (n - 1) / 2) / n)); if (far <= 0) continue; const [dx, dy] = [-Math.cos(a), up * Math.sin(a)]; c.strokeStyle = i % 2 ? k.p.trim : tint(k.p.trim, -0.25); c.lineWidth = i % 2 ? width : width * 0.5; c.beginPath(); c.moveTo(x + dx * r * 0.18, y + dy * r * 0.18); c.lineTo(x + dx * r * (0.18 + 0.82 * far), y + dy * r * (0.18 + 0.82 * far)); c.stroke(); } };
const galaCover: Cover = (c, inn, out, t, k) => {
  const u = easeInOut(clamp(inn * 1.35)), o = easeInOut(out), half = k.w / 2;
  // Two lacquered doors close, the fans open over them, and they part upward and downward.
  for (const s of [-1, 1]) {
    c.save();
    if (o > 0) { c.beginPath(); c.rect(0, 0, k.w, k.h / 2 * (1 - o)); c.rect(0, k.h - (k.h / 2) * (1 - o), k.w, (k.h / 2) * (1 - o)); c.clip(); }
    const x = s < 0 ? -half * (1 - u) : half + half * (1 - u);
    const g = c.createLinearGradient(x, 0, x + half, 0); const col = s < 0 ? k.p.b : k.p.a; g.addColorStop(s < 0 ? 0 : 1, tint(col, -0.1)); g.addColorStop(s < 0 ? 1 : 0, "#0B0908"); c.fillStyle = g; c.fillRect(x - 1, 0, half + 2, k.h);
    c.strokeStyle = k.p.trim; for (let i = 0; i < 3; i++) { c.lineWidth = i ? 1.5 : 5; const d = 18 + i * 13; c.strokeRect(x + d, d, half - d * 2, k.h - d * 2); }
    c.restore();
  }
  const f = clamp((inn - 0.6) / 0.4) * (1 - clamp(out * 3));
  if (f > 0) { fan(c, k, half, k.h, k.h * 0.92, f, 25, 5); fan(c, k, half, 0, k.h * 0.5, f, 17, 3, 1); if (k.shape) for (let i = 0; i < 6; i++) put(c, k.w * (0.12 + i * 0.152), k.h * (i % 2 ? 0.14 : 0.86), Math.sin(t + i) * 0.1, back(f), () => { c.beginPath(); c.arc(0, 0, k.h * 0.06, 0, TAU); c.fillStyle = gold(c, k, -40, -40, 40, 40); c.fill(); mark(c, k, k.h * 0.075, "#0B0908"); }); }
};
const flakes = (c: Ctx, k: Kit, t: number, up: number, n: number, rise: boolean) => { for (let i = 0; i < n; i++) { const u = (t * 0.17 * (0.6 + k.r[i]) + k.r[i + 60]) % 1, x = k.w * k.r[(i * 3 + 7) % 390] + Math.sin(t * 1.4 + i) * 22, y = k.h * (rise ? 1.05 - u * 1.15 : u * 1.15 - 0.05), s = 4 + 9 * k.r[(i + 130) % 390]; c.globalAlpha = up * Math.sin(u * Math.PI); if (rise) { c.strokeStyle = k.p.trim; c.lineWidth = 2; c.beginPath(); c.arc(x, y, s, 0, TAU); c.stroke(); } else if (k.shape && i % 6 === 0) put(c, x, y, t + i, 1, () => mark(c, k, s * 3.4, k.p.trim)); else put(c, x, y, Math.PI / 4, 1, () => { c.scale(Math.cos(t * 3 + i), 1); c.fillStyle = i % 3 ? k.p.trim : "#FFF3D0"; c.fillRect(-s / 2, -s / 2, s, s); }); } c.globalAlpha = 1; };
const galaBurst: Burst = (c, m, t, up, k) => {
  const a = clamp((2.7 - t) / 0.6), mid = k.h * 0.45;
  if (turnover.test(m.kind)) { c.globalAlpha = a; const n = 11, w = k.w / n; for (let i = 0; i < n; i++) { const u = easeInOut(clamp((t - (m.dir > 0 ? i : n - 1 - i) * 0.06) / 0.9)); c.save(); c.translate((i + 0.5) * w, 0); c.scale(Math.cos(u * Math.PI) || 0.01, 1); c.fillStyle = u < 0.5 ? k.p.b : k.p.a; c.globalAlpha = a * Math.sin(clamp(u * 1.02) * Math.PI) * 0.95; c.fillRect(-w / 2, k.h * 0.2, w, k.h * 0.5); c.strokeStyle = k.p.trim; c.lineWidth = 3; c.strokeRect(-w / 2 + 6, k.h * 0.2 + 6, w - 12, k.h * 0.5 - 12); c.restore(); } c.globalAlpha = 1; return; }
  if (m.kind === "sack") { c.globalAlpha = a; const u = easeInOut(clamp(t / 0.45)); for (const s of [-1, 1]) { c.fillStyle = gold(c, k, 0, 0, k.w * 0.3, 0); const x = k.w / 2 + s * k.w * 0.5 * (1 - u); c.beginPath(); c.moveTo(x, mid); c.lineTo(x + s * k.w * 0.2, mid - k.h * 0.2); c.lineTo(x + s * k.w * 0.2, mid + k.h * 0.2); c.fill(); } if (t > 0.45) fan(c, k, k.w / 2, mid, k.h * 0.4, (t - 0.45) / 0.6, 13, 4), fan(c, k, k.w / 2, mid, k.h * 0.4, (t - 0.45) / 0.6, 13, 4, 1); c.globalAlpha = 1; return; }
  if (/field-goal/.test(m.kind)) { const good = m.kind === "field-goal", x = k.w / 2, y = k.h * 0.62, s = k.h * 0.24, u = easeInOut(clamp(t / 0.8)); c.globalAlpha = clamp((3.2 - t) / 0.5); c.strokeStyle = gold(c, k, x - s, 0, x + s, 0); c.lineWidth = 9; c.lineCap = "butt"; c.beginPath(); c.moveTo(x, k.h); c.lineTo(x, k.h - (k.h - y) * u); c.moveTo(x - s * u, y); c.lineTo(x + s * u, y); for (const q of [-1, 1]) { c.moveTo(x + q * s, y); c.lineTo(x + q * s, y - s * 1.7 * clamp((t - 0.6) / 0.4)); } c.stroke(); if (good) fan(c, k, x, y, s * 1.7, (t - 1.1) / 0.8, 15, 3); const q = clamp((t - 0.8) / 0.9); if (q > 0) { c.fillStyle = "#FFF3D0"; c.beginPath(); c.arc(x + (good ? 0 : m.dir * s * 1.7 * q), k.h * (1 - q * 0.78), 11, 0, TAU); c.fill(); } c.globalAlpha = 1; return; }
  if (m.kind === "big-play") { c.globalAlpha = clamp((1.9 - t) / 0.5); for (let i = 0; i < 7; i++) { const u = easeInOut(clamp((t - i * 0.05) / 0.7)), y = k.h * (0.2 + i * 0.085), w = k.w * u; c.fillStyle = gold(c, k, 0, 0, k.w, 0); c.fillRect(m.dir > 0 ? 0 : k.w - w, y, w, i % 2 ? 3 : 9); } c.globalAlpha = 1; return; }
  shade(c, k, 0.42 * up);
  const v = m.take % 3;
  c.globalAlpha = up * 0.9;
  // Fans behind fans, champagne, and gold leaf coming down through the lights.
  if (v !== 2) { fan(c, k, k.w / 2, k.h, k.h * 0.95, t / 1.2, 31, 5); fan(c, k, k.w * 0.06, k.h, k.h * 0.5, (t - 0.4) / 1.2, 15, 3); fan(c, k, k.w * 0.94, k.h, k.h * 0.5, (t - 0.4) / 1.2, 15, 3); }
  if (v !== 0) for (let i = 0; i < 5; i++) { const x = k.w * (0.1 + i * 0.2), sway = Math.sin(t * 0.8 + i * 1.3) * 0.32, g = c.createLinearGradient(0, 0, 0, k.h); g.addColorStop(0, `rgba(255,240,205,${0.5 * up})`); g.addColorStop(1, "rgba(255,240,205,0)"); put(c, x, -20, sway, 1, () => { c.fillStyle = g; c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(k.w * 0.07, k.h * 1.1); c.lineTo(-k.w * 0.07, k.h * 1.1); c.fill(); }); }
  c.globalAlpha = 1;
  flakes(c, k, t, up, 110, false);
  if (v !== 1) flakes(c, k, t * 1.7, up, 46, true);
};

export const FRESH_COVER = { press: pressCover, arcade: arcadeCover, chalk: chalkCover, varsity: varsityCover, gala: galaCover };
export const FRESH_BURST = { press: pressBurst, arcade: arcadeBurst, chalk: chalkBurst, varsity: varsityBurst, gala: galaBurst };
