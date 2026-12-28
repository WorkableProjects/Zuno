/** Transitions and celebrations of Twitch, SportsCenter and Colossus: a glitch that steps along a slant, metal placards that turn, and a wall of stone with fire behind it. */
import type { Moment } from "./bursts";
import { clamp, easeIn, easeInOut, easeOut, step, type Cover, type Ctx } from "./covers";
import type { Burst } from "./freshfx";

const TAU = Math.PI * 2, big = (m: Moment) => /touchdown|safety|final/.test(m.kind);
const slab = (c: Ctx, x: number, y: number, w: number, h: number, fill: string, deep = 0, side = "#0E0E10") => { for (let i = deep; i > 0; i -= 2) { c.fillStyle = side; c.fillRect(x - i, y + i, w, h); } c.fillStyle = fill; c.fillRect(x, y, w, h); };
/** Rows of blocks slide in along the slant, one step after another, and out the other end. */
export const twCover: Cover = (c, inn, out, _t, k) => {
  const n = 7, h = k.h / n;
  for (let i = 0; i < n; i++) {
    const u = easeOut(step(inn, i, n, 0.5)), o = easeIn(step(out, n - 1 - i, n, 0.5)), x = (1 - u) * -k.w * 1.2 + o * k.w * 1.2, y = i * h;
    if (u <= 0 || o >= 1) continue;
    c.fillStyle = "#0E0E10"; c.fillRect(x - 60, y, k.w + 120, h + 1);
    c.fillStyle = [k.p.a, "#9146FF", "#7A2FF0", k.p.b, "#9146FF", "#6320D6", k.p.a][i]; c.fillRect(x + (i % 2 ? 44 : 0), y, k.w - 44, h - h * 0.14);
    c.fillStyle = i % 3 ? "#00F593" : "#FF2E88"; c.fillRect(x + ((i * 311) % Math.max(1, k.w - 240)), y + h * 0.34, 90 + ((i * 53) % 120), h * 0.12);
  }
};
/** Two rows of placards turn over on their hinges, from the middle outward. */
export const scCover: Cover = (c, inn, out, _t, k) => {
  const nx = 6, ny = 4, w = k.w / nx, h = k.h / ny;
  for (let i = 0; i < nx * ny; i++) {
    const x = i % nx, y = Math.floor(i / nx), d = Math.abs(x - 2.5) + Math.abs(y - 1.5), u = easeInOut(clamp(inn * 1.9 - d * 0.22)), o = easeInOut(clamp(out * 1.9 - (4 - d) * 0.22)), tall = u * (1 - o);
    if (tall <= 0.01) continue;
    const g = c.createLinearGradient(0, (y + 0.5 - tall / 2) * h, 0, (y + 0.5 + tall / 2) * h), red = (x + y) % 5 === 0;
    g.addColorStop(0, red ? "#FF6A76" : "#8D95A1"); g.addColorStop(0.5, red ? "#E31837" : "#2B303A"); g.addColorStop(1, red ? "#7E0C1B" : "#0D0F14");
    c.fillStyle = g; c.fillRect(x * w - 0.5, (y + 0.5 - tall / 2) * h - 0.5, w + 1, h * tall + 1);
    if (tall < 0.98) { c.fillStyle = "#D4D8DF"; c.fillRect(x * w, (y + 0.5 - tall / 2) * h, w, 3); }
  }
};
/** Courses of stone fall into place with the fire in their joints, and burst apart. */
export const coCover: Cover = (c, inn, out, t, k) => {
  const ny = 5, h = k.h / ny, nx = 6, w = k.w / nx;
  if (inn > 0.55 && out < 0.5) { const g = c.createLinearGradient(0, 0, 0, k.h); g.addColorStop(0, "#A83A0C"); g.addColorStop(1, "#FFB84A"); c.fillStyle = g; c.fillRect(0, 0, k.w, k.h); }
  for (let y = 0; y < ny; y++) for (let x = -1; x <= nx; x++) {
    const i = y * 8 + x + 1, u = easeOut(clamp(inn * 1.8 - (ny - 1 - y) * 0.16 - k.r[i % 390] * 0.12)), o = easeIn(clamp(out * 1.25 - k.r[(i + 40) % 390] * 0.22)), from = (y % 2) * w * 0.5, cx = (x + 0.5) * w + from, cy = (y + 0.5) * h;
    if (u <= 0 || o >= 1) continue;
    const dx = cx - k.w / 2, dy = cy - k.h / 2, joint = 3 + 2 * Math.sin(t * 5 + i);
    c.save(); c.translate(cx + dx * o * 2.6, cy - (1 - u) * k.h * 1.1 + dy * o * 2.6); c.rotate(o * (k.r[(i + 80) % 390] - 0.5) * 3); c.scale(1 + o * 1.4, 1 + o * 1.4);
    const s = 118 + Math.floor(k.r[(i + 9) % 390] * 34); c.fillStyle = `rgb(${s} ${Math.round(s * 0.86)} ${Math.round(s * 0.7)})`; c.fillRect(-w / 2 + joint / 2, -h / 2 + joint / 2, w - joint, h - joint);
    c.fillStyle = "rgb(255 240 214 / .3)"; c.fillRect(-w / 2 + joint / 2, -h / 2 + joint / 2, w - joint, h * 0.07); c.fillStyle = "rgb(0 0 0 / .3)"; c.fillRect(-w / 2 + joint / 2, h / 2 - h * 0.1, w - joint, h * 0.1 - joint / 2);
    c.restore();
  }
};
/** Emotes and little blocks rise through the picture, more of them the bigger it was. */
export const twBurst: Burst = (c, m, t, up, k) => {
  const n = big(m) ? 46 : 18; c.globalAlpha = up;
  for (let i = 0; i < n; i++) {
    const u = (k.r[i] + t * (0.24 + 0.3 * k.r[i + 60])) % 1, x = k.w * k.r[i + 120] + Math.sin(t * 2 + i) * 24, y = k.h * (1.1 - 1.25 * u), s = k.h * (0.022 + 0.03 * k.r[i + 180]), ink = [k.p.a, "#9146FF", "#00F593", k.p.b, "#FF2E88"][i % 5];
    if (i % 3 === 0) { slab(c, x - s, y - s, s * 2, s * 1.5, ink, s * 0.4); c.fillStyle = ink; c.beginPath(); c.moveTo(x - s * 0.5, y + s * 0.4); c.lineTo(x + s * 0.2, y + s * 0.4); c.lineTo(x - s * 0.5, y + s); c.fill(); }
    else if (i % 3 === 1) { c.fillStyle = ink; c.beginPath(); c.arc(x - s * 0.45, y - s * 0.3, s * 0.55, 0, TAU); c.arc(x + s * 0.45, y - s * 0.3, s * 0.55, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - s, y - s * 0.1); c.lineTo(x + s, y - s * 0.1); c.lineTo(x, y + s); c.fill(); }
    else slab(c, x, y, s * 1.5, s * 0.5, ink, s * 0.3);
  }
  c.globalAlpha = 1;
};
/** Two lamps of the studio cross, and strips of film run past behind them. */
export const scBurst: Burst = (c, m, t, up, k) => {
  c.globalAlpha = up * 0.9;
  for (const s of [-1, 1]) { const y = s < 0 ? k.h * 0.06 : k.h * 0.76, h = k.h * 0.12, w = h * 1.5, from = ((t * k.w * 0.24 * s) % w + w) % w; c.fillStyle = "#0D0F14"; c.fillRect(0, y, k.w, h); for (let x = from - w; x < k.w; x += w) { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, s < 0 ? k.p.a : k.p.b); g.addColorStop(1, "#14171D"); c.fillStyle = g; c.fillRect(x + 4, y + h * 0.2, w - 8, h * 0.6); c.fillStyle = "#D4D8DF"; for (let i = 0; i < 4; i++) { c.fillRect(x + (i + 0.35) * w / 4, y + h * 0.05, w * 0.08, h * 0.09); c.fillRect(x + (i + 0.35) * w / 4, y + h * 0.86, w * 0.08, h * 0.09); } } }
  if (big(m)) for (const s of [-1, 1]) { c.save(); c.translate(k.w / 2 + s * k.w * 0.46, k.h * 1.04); c.rotate(-s * (0.45 + 0.24 * Math.sin(t * 1.3 + s))); const g = c.createLinearGradient(0, 0, 0, -k.h * 1.4); g.addColorStop(0, "rgb(255 255 255 / .55)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.lineTo(k.w * 0.09, -k.h * 1.4); c.lineTo(-k.w * 0.09, -k.h * 1.4); c.fill(); c.restore(); }
  c.globalAlpha = 1;
};
/** Fire stands up along the bottom, cracks run out from the middle, and embers fill the air. */
export const coBurst: Burst = (c, m, t, up, k) => {
  c.save(); c.globalAlpha = up;
  const tall = k.h * (big(m) ? 0.5 : 0.24), n = 26;
  for (let layer = 0; layer < 3; layer++) { const g = c.createLinearGradient(0, k.h, 0, k.h - tall); g.addColorStop(0, ["#8E2A08", "#F07A1E", "#FFD98A"][layer]); g.addColorStop(1, "transparent"); c.fillStyle = g; c.beginPath(); c.moveTo(0, k.h); for (let i = 0; i <= n; i++) { const y = k.h - tall * (1 - layer * 0.28) * (0.45 + 0.3 * Math.sin(i * 1.7 + t * (3.1 + layer)) + 0.25 * Math.sin(i * 0.7 - t * 4.3)); c.quadraticCurveTo(((i - 0.5) / n) * k.w, y - tall * 0.1, (i / n) * k.w, y); } c.lineTo(k.w, k.h); c.fill(); }
  if (/interception|fumble|sack|downs/.test(m.kind)) { c.strokeStyle = "#FFB54A"; c.lineWidth = 5; for (let i = 0; i < 9; i++) { let a = (i / 9) * TAU + k.r[i], x = k.w / 2, y = k.h * 0.45; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 7 * clamp(t * 2.4); j++) { a += (k.r[i * 7 + j] - 0.5) * 0.9; x += Math.cos(a) * k.w * 0.075; y += Math.sin(a) * k.w * 0.055; c.lineTo(x, y); } c.stroke(); } }
  for (let i = 0; i < (big(m) ? 90 : 36); i++) { const u = (k.r[i] + t * (0.2 + 0.4 * k.r[i + 90])) % 1; c.globalAlpha = up * (1 - u); c.fillStyle = i % 4 ? "#FFC25A" : k.p.a; const s = 2 + 5 * k.r[i + 180]; c.fillRect(k.w * k.r[(i + 200) % 390] + Math.sin(t * 3 + i) * 20, k.h * (1 - u), s, s); }
  c.restore();
};
