/**
 * The transitions. Every package covers the whole picture in its own way, holds for a beat with its mark in the middle, and
 * uncovers what comes next. Drawn on a canvas from fixed seeds, so the same package always moves the same way.
 */
import type { ThemeId, WipeKind } from "../themes";

export type Ctx = CanvasRenderingContext2D;
export interface Paint {
  /** The two clubs. */
  a: string;
  b: string;
  trim: string;
  trim2: string;
  flag: string;
  ink: string;
  paper: string;
}
export interface Kit { w: number; h: number; p: Paint; r: readonly number[]; shape: Path2D | null; /** The season on air. */ theme?: ThemeId }
/** `inn` covers and `out` uncovers, each 0 to 1 in turn. `t` is seconds since it began. */
export type Cover = (c: Ctx, inn: number, out: number, t: number, k: Kit) => void;

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 4;
export const easeIn = (x: number) => clamp(x) ** 3;
export const easeInOut = (x: number) => (clamp(x) < 0.5 ? 4 * clamp(x) ** 3 : 1 - (-2 * clamp(x) + 2) ** 3 / 2);
export const back = (x: number) => { const u = clamp(x) - 1; return 1 + 2.7 * u ** 3 + 1.7 * u ** 2; };
/** Its own share of a move that starts one after another: `i` of `n`, each taking `long` of the whole. */
export const step = (x: number, i: number, n: number, long = 0.5) => clamp((x - (i / Math.max(1, n - 1)) * (1 - long)) / long);
export const seeds = (n: number, s: number): number[] => { let a = s >>> 0; return Array.from({ length: n }, () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296); };
/** Darker below zero, lighter above. */
export function tint(hex: string, by: number): string {
  const v = parseInt(hex.slice(1, 7), 16);
  const f = (x: number) => Math.round(by < 0 ? x * (1 + by) : x + (255 - x) * by);
  return `rgb(${f((v >> 16) & 255)},${f((v >> 8) & 255)},${f(v & 255)})`;
}
const TAU = Math.PI * 2;
const at = (c: Ctx, x: number, y: number, turn: number, sx: number, sy: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(sx, sy); f(); c.restore(); };
const slab = (c: Ctx, x: number, y: number, w: number, h: number, lean: number) => { c.beginPath(); c.moveTo(x + lean, y); c.lineTo(x + w + lean, y); c.lineTo(x + w - lean, y + h); c.lineTo(x - lean, y + h); c.closePath(); };
export const star = (c: Ctx, r: number, points = 5, inner = 0.42) => { c.beginPath(); for (let i = 0; i < points * 2; i++) { const a = (i / points) * Math.PI - Math.PI / 2; const q = i % 2 ? r * inner : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
/** A soft bright streak crossing the picture. */
const sweep = (c: Ctx, k: Kit, u: number, alpha: number) => { if (u <= 0 || u >= 1) return; const x = (u * 1.6 - 0.3) * k.w; const g = c.createLinearGradient(x - k.w * 0.16, 0, x + k.w * 0.16, k.h * 0.3); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(255,255,255,${alpha})`); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, k.w, k.h); };
const glow = (c: Ctx, x: number, y: number, r: number, color: string, alpha: number) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "transparent"); c.globalAlpha = clamp(alpha); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
/** Everything drawn so far is opened up by `f`'s shape. */
const cut = (c: Ctx, f: () => void) => { c.save(); c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; f(); c.restore(); };
/** The package's own ornament, filled. The drawing is 40 units across. */
const ornament = (c: Ctx, k: Kit, size: number, color: string) => { if (!k.shape) return; c.scale(size / 40, size / 40); c.translate(-20, -20); c.fillStyle = color; c.fill(k.shape); };

/** Regular season: ten leaning yards slam in, home and away by turns, and the chains drag them off. */
const yards: Cover = (c, inn, out, t, k) => {
  const n = 10, w = k.w / n;
  for (let i = -1; i <= n; i++) {
    const down = i % 2 ? 1 : -1;
    const u = back(step(inn, i + 1, n + 2, 0.55));
    const o = easeIn(step(out, down > 0 ? i + 1 : n - i, n + 2, 0.55));
    const y = down * (u - 1) * k.h * 1.15 + down * o * k.h * 1.15;
    slab(c, i * w - 1, y - 4, w + 2, k.h + 8, w * 0.35);
    const base = i % 2 ? k.p.a : k.p.b;
    const g = c.createLinearGradient(0, y, 0, y + k.h);
    g.addColorStop(0, tint(base, 0.12)); g.addColorStop(1, tint(base, -0.45));
    c.fillStyle = g;
    c.fill();
    c.save(); c.clip();
    c.fillStyle = "rgba(255,255,255,.85)";
    c.fillRect(i * w - w, y + k.h * 0.12, w * 3, 5);
    c.fillRect(i * w - w, y + k.h * 0.88, w * 3, 5);
    for (let j = 0; j < 5; j++) { c.fillRect(i * w + (j * w) / 5, y + k.h * 0.32, 3, k.h * 0.04); c.fillRect(i * w + (j * w) / 5, y + k.h * 0.64, 3, k.h * 0.04); }
    c.font = `800 ${k.h * 0.13}px "Saira Variable", sans-serif`; c.textAlign = "center"; c.fillStyle = "rgba(255,255,255,.2)";
    c.fillText(String(10 * (5 - Math.abs(5 - Math.max(0, i)))), i * w + w / 2, y + k.h * 0.27);
    c.restore();
  }
  sweep(c, k, (t - 0.75) / 0.9, 0.35);
};

/** Christmas: the picture is wrapped like a present, tied with a gold ribbon and a bow, and torn open in a burst of snow. */
const frost: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k;
  const roll = easeInOut(inn / 0.55);
  const rip = easeInOut(out * 0.92) * 1.15;
  const edge = Array.from({ length: 15 }, (_, i) => (r[i] - 0.5) * w * 0.07);
  const paper = () => {
    c.fillStyle = "#A5202B"; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-0.42);
    for (let i = -14; i < 14; i++) { c.fillStyle = i % 2 ? "#B92A36" : "#8E1823"; c.fillRect(i * w * 0.075, -h * 1.4, w * 0.075, h * 2.8); c.fillStyle = "rgba(233,217,166,.55)"; c.fillRect(i * w * 0.075, -h * 1.4, 2.5, h * 2.8); }
    c.restore();
    for (let i = 0; i < 26; i++) at(c, r[i] * w, r[i + 30] * h, r[i + 60] * 6, 1, 1, () => ornament(c, k, 34 + 46 * r[i + 90], i % 3 ? "rgba(255,255,255,.34)" : "rgba(233,217,166,.6)"));
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(0.5, "transparent"); g.addColorStop(1, "rgba(0,0,0,.4)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  };
  const ribbon = () => {
    const v = easeOut((inn - 0.42) / 0.3), z = easeOut((inn - 0.58) / 0.3), rb = h * 0.13;
    const gold = (x0: number, y0: number, x1: number, y1: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#9C7A25"); g.addColorStop(0.3, "#FFF0B8"); g.addColorStop(0.55, "#E2B84A"); g.addColorStop(1, "#8A6717"); return g; };
    c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 18;
    c.fillStyle = gold(w / 2 - rb / 2, 0, w / 2 + rb / 2, 0); c.fillRect(w / 2 - rb / 2, 0, rb, h * v);
    c.fillStyle = gold(0, h / 2 - rb / 2, 0, h / 2 + rb / 2); c.fillRect(0, h / 2 - rb / 2, w * z, rb);
    const b = back((inn - 0.74) / 0.26) * h * 0.24;
    if (b > 1) at(c, w / 2, h / 2, Math.sin(t * 7) * 0.05, 1, 1, () => {
      for (const s of [-1, 1]) for (const tilt of [0.12, 0.75]) at(c, 0, 0, s * tilt, s, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(b * 0.5, -b * 1.05, b * 1.75, -b * 0.9, b * 1.5, 0); c.bezierCurveTo(b * 1.3, b * 0.5, b * 0.5, b * 0.35, 0, 0); c.fillStyle = gold(0, -b, b, b * 0.5); c.fill(); });
    });
    c.shadowBlur = 0;
  };
  for (const s of [-1, 1]) {
    c.save();
    // Torn halves fall away to their own sides, turning as they go.
    if (out > 0) { c.translate(s * rip * w * 0.62, easeIn(out) * h * 0.75); c.translate(w / 2, h); c.rotate(s * rip * 0.42); c.translate(-w / 2, -h); }
    c.beginPath();
    c.moveTo(s < 0 ? -9 : w + 9, -9);
    for (let i = 0; i <= 14; i++) c.lineTo(w / 2 + (out > 0 ? edge[i] : 0) + (out > 0 ? 0 : s * -1), (i / 14) * (h + 18) - 9);
    c.lineTo(s < 0 ? -9 : w + 9, h + 9); c.closePath(); c.clip();
    c.save(); c.beginPath(); c.rect(0, 0, w * roll, h); c.clip(); paper(); c.restore();
    ribbon();
    if (out > 0) { c.beginPath(); for (let i = 0; i <= 14; i++) c.lineTo(w / 2 + edge[i], (i / 14) * (h + 18) - 9); c.lineWidth = 16; c.strokeStyle = "#FBF4EC"; c.stroke(); }
    c.restore();
  }
  if (inn < 0.55) { const x = w * roll, g = c.createLinearGradient(x - w * 0.05, 0, x + w * 0.035, 0); g.addColorStop(0, "#5E0F17"); g.addColorStop(0.45, "#FFF"); g.addColorStop(1, "#7A1620"); c.fillStyle = g; c.fillRect(x - w * 0.05, 0, w * 0.085, h); }
  // Snow and gold go up when it tears.
  if (out > 0) for (let i = 0; i < 150; i++) {
    const a = r[i] * TAU, v = 0.25 + r[i + 150] * 0.9, u = out;
    at(c, w / 2 + Math.cos(a) * v * w * 0.72 * easeOut(u), h / 2 + Math.sin(a) * v * h * 0.8 * easeOut(u) + u * u * h * 0.3, a + u * 6, 1, 1, () => { c.globalAlpha = 1 - u ** 3; if (i % 4) { c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 2 + 5 * r[i + 40], 0, TAU); c.fill(); } else ornament(c, k, 18 + 42 * r[i + 60], i % 8 ? "#fff" : "#FFE28A"); });
    c.globalAlpha = 1;
  }
};

/** Halloween: a swarm of bats blacks out the picture, a pumpkin lights up in the dark, and its mouth swallows the frame. */
const fog: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k;
  const dark = easeInOut((inn - 0.3) / 0.5);
  c.fillStyle = `rgba(12,6,4,${dark})`; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) glow(c, ((r[i] + t * 0.05 * (i % 2 ? 1 : -1) + 1) % 1) * w, h * (0.75 + 0.3 * r[i + 9]), w * 0.32, "#B4480C", 0.3 * dark);
  const lit = clamp((inn - 0.72) / 0.28) * (0.86 + 0.14 * Math.sin(t * 23) * Math.sin(t * 7.3));
  const grow = 1 + easeIn(out) * 9;
  const face = (open: number) => {
    const s = h * 0.3;
    c.beginPath();
    for (const q of [-1, 1]) { c.moveTo(q * s * 0.95, -s * 0.62); c.lineTo(q * s * 0.26, -s * 0.28); c.lineTo(q * s * 0.86, -s * 0.12); c.closePath(); }
    c.moveTo(0, -s * 0.12); c.lineTo(-s * 0.13, s * 0.14); c.lineTo(s * 0.13, s * 0.14); c.closePath();
    const teeth = [[-1.15, 0.22], [-0.72, 0.42], [-0.6, 0.24], [-0.42, 0.5], [0, 0.54], [0.12, 0.34], [0.32, 0.52], [0.72, 0.42], [0.8, 0.26], [1.15, 0.22], [0.85, 0.72], [0.5, 0.92], [0.4, 0.74], [0.2, 0.97], [-0.2, 0.97], [-0.5, 0.9], [-0.62, 0.72], [-0.88, 0.7]];
    teeth.forEach(([x, y], i) => (i ? c.lineTo(x * s, (y + (i > 9 ? open : 0)) * s) : c.moveTo(x * s, y * s))); c.closePath();
  };
  if (lit > 0 && out < 0.45) { glow(c, w / 2, h / 2, h * 0.85, "#F07A14", lit * 0.5 * (1 - out * 2)); at(c, w / 2, h / 2, 0, grow, grow, () => { face(0.1 * Math.sin(t * 5)); c.shadowColor = "#FF8A1E"; c.shadowBlur = 50; const g = c.createLinearGradient(0, -h * 0.2, 0, h * 0.28); g.addColorStop(0, "#FFB52E"); g.addColorStop(1, "#FFF3A6"); c.fillStyle = g; c.globalAlpha = lit * (1 - out * 2); c.fill(); }); c.globalAlpha = 1; }
  if (out > 0) cut(c, () => at(c, w / 2, h / 2 - easeIn(out) * h * 2.1, 0, grow, grow, () => { face(out * 0.6); c.globalAlpha = 1; c.fill(); }));
  if (out > 0.75) cut(c, () => { c.globalAlpha = (out - 0.75) * 4; c.fillRect(0, 0, w, h); });
  for (let i = 0; i < 120; i++) {
    const u = clamp((inn * 1.35 - r[i] * 0.55) / 0.8), v = out > 0 ? easeIn(out) : 0;
    if (u <= 0) continue;
    const x = w * (1.15 - u * (0.5 + 0.9 * r[i + 120])) - v * w * 1.4, y = h * (r[i + 40] * 1.1 - 0.05) + Math.sin(t * 5 + i) * 26 - v * h * 0.3;
    at(c, x, y, Math.sin(t * 3 + i) * 0.25, 1, 0.45 + 0.55 * Math.abs(Math.sin(t * 13 + i * 2)), () => ornament(c, k, (40 + 190 * r[i + 80] ** 2) * (1 + inn * 0.4), i % 7 ? "#0B0504" : "#3A1405"));
  }
};

/** Thanksgiving: a whirl of leaves winds shut over the picture and is blown open from the middle. */
const leaves: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k, far = Math.hypot(w, h) * 0.62;
  const cols = ["#8E3B1B", "#C0561F", "#D9A441", "#6B3F20", "#A84A1C", "#E3B65A"];
  c.save(); c.beginPath(); c.rect(0, 0, w, h);
  const hole = out > 0 ? easeInOut(out) * far * 1.15 : (1 - easeInOut(inn / 0.8)) * far * 1.1;
  if (hole > 0.5) c.arc(w / 2, h / 2, hole, 0, TAU, true);
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, far); g.addColorStop(0, "#B4622D"); g.addColorStop(1, "#3A1C0C"); c.fillStyle = g; c.fill(); c.restore();
  for (let i = 0; i < 230; i++) {
    const ring = r[i] ** 0.6, spin = r[i + 60] * TAU + t * (1.1 + 0.9 * (1 - ring));
    const d = out > 0 ? hole + ring * far * 0.35 + easeIn(out) * far * 0.5 * r[i + 20] : Math.max(hole, ring * far * 1.05) + (1 - easeOut(step(inn, i % 40, 40, 0.6))) * far;
    at(c, w / 2 + Math.cos(spin) * d, h / 2 + Math.sin(spin) * d * 0.85, spin * 2 + r[i + 9] * 6, 1, 0.5 + 0.5 * Math.abs(Math.sin(t * 4 + i)), () => ornament(c, k, 36 + 78 * r[i + 90], cols[i % 6]));
  }
};

/** St. Patrick's: a rainbow is painted across the frame, gold rains out of it, and a clover opens on what comes next. */
const clover: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k, bands = ["#D6303F", "#E2761F", "#F0C63A", "#2FA35A", "#2B6FD6", "#5B3FB3"];
  const deep = easeInOut((inn - 0.5) / 0.4);
  c.fillStyle = `rgba(11,59,34,${deep})`; c.fillRect(0, 0, w, h);
  bands.forEach((col, i) => { const u = easeInOut(step(inn, i, 6, 0.6)); if (!u) return; c.beginPath(); c.arc(w / 2, h * 1.25, h * (1.42 - i * 0.12), Math.PI, Math.PI * (1 + u)); c.lineWidth = h * 0.125; c.strokeStyle = col; c.stroke(); });
  c.beginPath(); c.arc(w / 2, h * 1.25, h * 0.76, Math.PI, TAU); c.fillStyle = `rgba(11,59,34,${deep})`; c.fill();
  for (let i = 0; i < 90; i++) {
    const u = (inn + out * 0.8 - 0.35 - r[i] * 0.4) / 0.6; if (u <= 0) continue;
    at(c, r[i + 30] * w, -60 + u * u * h * 1.25, 0, Math.cos(t * 8 + i), 1, () => { const q = 13 + 16 * r[i + 60]; c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fillStyle = "#B0832A"; c.fill(); c.beginPath(); c.arc(0, 0, q * 0.8, 0, TAU); c.fillStyle = "#FFDF7A"; c.fill(); c.save(); ornament(c, k, q * 1.2, "#B0832A"); c.restore(); });
  }
  if (out > 0) cut(c, () => at(c, w / 2, h / 2, easeInOut(out) * 1.6, 1, 1, () => { const q = easeIn(out) * w * 3.4; ornament(c, k, q, "#000"); if (out > 0.86) c.fillRect(-9999, -9999, 19998, 19998); }));
};

/** The Fourth: the flag comes in on the wind, rockets go up in front of it, and a star bursts it open. */
const fireworks: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k;
  for (let i = 0; i < 7; i++) {
    const u = easeOut(step(inn, i, 7, 0.6)), y = (i * h) / 7;
    c.beginPath(); const x1 = w * u * 1.06;
    for (let x = 0; x <= x1; x += w / 40) c.lineTo(x, y + Math.sin(x / w * 9 - t * 6) * h * 0.012 - 2);
    for (let x = x1; x >= 0; x -= w / 40) c.lineTo(x, y + h / 7 + Math.sin(x / w * 9 - t * 6) * h * 0.012 + 2);
    c.closePath(); const g = c.createLinearGradient(0, 0, w, 0); for (let s = 0; s <= 6; s++) g.addColorStop(s / 6, tint(i % 2 ? "#F4F5F1" : "#C4232F", s % 2 ? -0.22 : 0)); c.fillStyle = g; c.fill();
  }
  const cu = easeOut((inn - 0.35) / 0.4);
  c.fillStyle = "#16296B"; c.fillRect(0, 0, w * 0.44 * cu, (h * 4) / 7);
  for (let i = 0; i < 24; i++) { const u = back((inn - 0.5 - i * 0.012) / 0.2); if (u > 0) at(c, w * (0.045 + (i % 6) * 0.07), h * (0.085 + Math.floor(i / 6) * 0.135), 0, u, u, () => { star(c, h * 0.036); c.fillStyle = "#fff"; c.fill(); }); }
  for (let i = 0; i < 7; i++) {
    const u = (inn + out - 0.45 - i * 0.12) / 0.42, x = w * (0.12 + 0.76 * r[i]), y = h * (0.18 + 0.4 * r[i + 9]); if (u <= 0 || u >= 1.7) continue;
    if (u < 0.4) { c.strokeStyle = "#FFE9A8"; c.lineWidth = 5; c.beginPath(); c.moveTo(x, h * 1.05 - (h * 1.05 - y) * (u / 0.4) + 60); c.lineTo(x, h * 1.05 - (h * 1.05 - y) * (u / 0.4)); c.stroke(); }
    else for (let n = 0; n < 34; n++) { const a = (n / 34) * TAU, q = easeOut((u - 0.4) / 0.9) * h * (0.2 + 0.09 * r[(n + i) % 60]); c.strokeStyle = ["#fff", "#FFD75A", "#7FA4FF", "#FF5A63"][(n + i) % 4]; c.globalAlpha = clamp(1.7 - u); c.lineWidth = 4; c.beginPath(); c.moveTo(x + Math.cos(a) * q * 0.7, y + Math.sin(a) * q * 0.7 + (u - 0.4) ** 2 * 60); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q + (u - 0.4) ** 2 * 80); c.stroke(); c.globalAlpha = 1; }
  }
  if (out > 0) { const q = easeIn(out) * w * 2.7; cut(c, () => at(c, w / 2, h / 2, out * 1.2, 1, 1, () => { star(c, q); c.fill(); })); at(c, w / 2, h / 2, out * 1.2, 1, 1, () => { star(c, q); c.lineWidth = 26; c.strokeStyle = "#fff"; c.stroke(); }); }
};

/** Playoffs: panes of glass fly together into one sheet. It holds. Then it breaks. */
const shards: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k, nx = 8, ny = 5, j = (i: number, y: number, s: number) => (i <= 0 || i >= (s ? ny : nx) ? 0 : (r[(i * 7 + y * 13 + s * 31) % 180] - 0.5) * 0.7);
  const P = (i: number, y: number): [number, number] => [((i + j(i, y, 0)) / nx) * w, ((y + j(y, i, 1)) / ny) * h];
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (const half of [0, 1]) {
    const pts = half ? [P(x, y), P(x + 1, y + 1), P(x, y + 1)] : [P(x, y), P(x + 1, y), P(x + 1, y + 1)];
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, n = (y * nx + x) * 2 + half, d = Math.hypot(cx - w / 2, cy - h / 2) / Math.hypot(w / 2, h / 2);
    const u = easeOut(clamp((inn * 1.5 - (1 - d) * 0.45) / 0.9)), o = easeIn(clamp((out * 1.35 - d * 0.3) / 1));
    const push = (1 - u) * 1.5 + o * 1.3;
    c.save(); c.globalAlpha = clamp(u * 1.6) * (1 - o ** 4);
    c.translate(cx + (cx - w / 2) * push * 1.5, cy + (cy - h / 2) * push * 1.5 + o * o * h * 0.7); c.rotate((r[n % 180] - 0.5) * push * 5); c.scale(1 + push * 0.5, 1 + push * 0.5);
    c.beginPath(); for (const [a, b] of pts) c.lineTo(a - cx, b - cy); c.closePath();
    const tone = r[(n * 3) % 180]; const g = c.createLinearGradient(-60, -60, 90, 90); const base = tone < 0.2 ? k.p.a : tone < 0.4 ? k.p.b : k.p.ink; g.addColorStop(0, tint(base, 0.28 * tone)); g.addColorStop(1, tint(base, -0.35)); c.fillStyle = g; c.fill();
    c.strokeStyle = `rgba(255,255,255,${0.14 + 0.5 * push})`; c.lineWidth = 1.5; c.stroke(); c.restore();
  }
  c.globalAlpha = 1; if (out <= 0) sweep(c, k, (t - 0.9) / 0.8, 0.4);
};

/** Conference championship: two steel doors meet in the middle, throw sparks, and lift. */
const metal: Cover = (c, inn, out, _t, k) => {
  const { w, h, r } = k, shut = inn < 0.62 ? easeIn(inn / 0.62) : 1 - Math.sin(clamp((inn - 0.62) / 0.3) * Math.PI) * 0.025, o = easeInOut(out);
  for (const s of [-1, 1]) {
    c.save(); c.beginPath(); c.rect(s < 0 ? 0 : w / 2, -h, w / 2, h * 3); c.translate(s * (1 - shut) * w * 0.55, 0); c.translate(0, (s < 0 ? -1 : 1) * o * h * 1.1);
    const x = s < 0 ? 0 : w / 2, base = k.p.trim2, g = c.createLinearGradient(x, 0, x + w / 2, h); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, tint(base, i % 2 ? 0.16 : -0.42)); c.fillStyle = g; c.fillRect(x, 0, w / 2, h);
    c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1; for (let i = 0; i < 60; i++) { c.beginPath(); c.moveTo(x, r[i] * h); c.lineTo(x + w / 2, r[i] * h + 3); c.stroke(); }
    for (const y of [0.08, 0.5, 0.92]) { c.fillStyle = tint(base, -0.55); c.fillRect(x, y * h - h * 0.045, w / 2, h * 0.09); for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(x + ((i + 0.5) / 12) * (w / 2), y * h, h * 0.013, 0, TAU); c.fillStyle = k.p.trim; c.fill(); } }
    c.fillStyle = k.p.trim; c.fillRect(s < 0 ? w / 2 - 12 : w / 2, 0, 12, h); c.restore();
  }
  const z = (inn - 0.6) / 0.4 + out;
  if (z > 0 && out < 0.5) { glow(c, w / 2, h / 2, h * 0.7, "#FFD9A0", (1 - z) * 0.9); for (let i = 0; i < 110; i++) { const a = r[i] * TAU, v = (0.15 + r[i + 50]) * z; c.strokeStyle = i % 3 ? "#FFC46A" : "#fff"; c.globalAlpha = clamp(1.2 - z); c.lineWidth = 2.5; const x = w / 2 + Math.cos(a) * v * w * 0.45, y = h * r[i + 60] + Math.sin(a) * v * h * 0.25 + v * v * h * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * 24, y - 14); c.stroke(); } c.globalAlpha = 1; }
};

/** The Zuno Bowl: a gold curtain turns over strip by strip under moving lights. */
const foil: Cover = (c, inn, out, t, k) => {
  const { w, h, r } = k, n = 28, s = w / n;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(i - (n - 1) / 2) / (n / 2), u = easeInOut(clamp((inn * 1.6 - d * 0.6) / 1)), o = easeInOut(clamp((out * 1.6 - (1 - d) * 0.6) / 1));
    const wide = Math.sin((u * Math.PI) / 2) * Math.cos((o * Math.PI) / 2); if (wide <= 0.01) continue;
    const x = i * s + s / 2, g = c.createLinearGradient(x - (s / 2) * wide, 0, x + (s / 2) * wide, 0), shine = 0.5 + 0.5 * Math.sin(i * 1.3 + t * 2.2);
    g.addColorStop(0, "#6B4E12"); g.addColorStop(0.35, shine > 0.6 ? "#FFF3C4" : "#E9C767"); g.addColorStop(0.7, "#C2922F"); g.addColorStop(1, "#4E380B"); c.fillStyle = g; c.fillRect(x - (s / 2) * wide - 0.7, 0, s * wide + 1.4, h);
  }
  c.save(); c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(10,6,0,.55)"); g.addColorStop(0.45, "rgba(10,6,0,.05)"); g.addColorStop(1, "rgba(10,6,0,.72)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (const q of [0.15, 0.5, 0.85]) at(c, q * w, -h * 0.1, Math.sin(t * 1.3 + q * 9) * 0.4, 1, 1, () => { const b = c.createLinearGradient(0, 0, 0, h * 1.4); b.addColorStop(0, "rgba(255,248,214,.55)"); b.addColorStop(1, "transparent"); c.fillStyle = b; c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.lineTo(w * 0.13, h * 1.4); c.lineTo(-w * 0.13, h * 1.4); c.fill(); });
  c.restore();
  if (inn > 0.4) for (let i = 0; i < 70; i++) { const z = (t * 0.8 + r[i]) % 1; at(c, r[i + 20] * w, r[i + 70] * h, z * 2, 1, 1, () => { star(c, 15 * Math.sin(z * Math.PI) * (1 - out), 4, 0.16); c.fillStyle = "#FFFBE8"; c.fill(); }); }
};

export const COVERS: Record<WipeKind, Cover> = { yards, frost, fog, leaves, clover, fireworks, shards, metal, foil };
/** How long the whole thing takes, and the moment in it when nothing of the old picture is left. */
export const COVER_MS = 3200;
export const COVERED = 0.4;
/** One frame, `p` from 0 to 1. */
export function drawCover(c: Ctx, kind: WipeKind, p: number, k: Kit, /** Another network's own way of doing it. */ own?: Cover) {
  (own ?? COVERS[kind])(c, clamp(p / COVERED), clamp((p - 0.6) / 0.4), (p * COVER_MS) / 1000, k);
}
