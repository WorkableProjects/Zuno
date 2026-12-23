/** What fills the picture when something big happens. Four versions for a touchdown and one for everything else that matters. */
import type { BugEventKind } from "../bugEvents";
import type { ThemeId } from "../themes";
import { clamp, easeIn, easeOut, tint, type Ctx, type Kit } from "./covers";

const TAU = Math.PI * 2;
export interface Moment { kind: BugEventKind; /** Which version of it. */ take: number; dir: 1 | -1; theme: ThemeId }

const beams = (c: Ctx, k: Kit, t: number, a: number, color: string) => {
  c.save(); c.translate(k.w / 2, k.h * 1.08); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) { c.save(); c.rotate(-1.25 + i * 0.31 + Math.sin(t * 1.1 + i) * 0.12); const g = c.createLinearGradient(0, 0, 0, -k.h * 1.5); g.addColorStop(0, color); g.addColorStop(1, "transparent"); c.globalAlpha = a * (i % 2 ? 0.5 : 0.28); c.fillStyle = g; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(k.w * 0.075, -k.h * 1.5); c.lineTo(-k.w * 0.075, -k.h * 1.5); c.fill(); c.restore(); }
  c.restore();
};
const rings = (c: Ctx, k: Kit, t: number, color: string) => { for (let i = 0; i < 3; i++) { const u = (t - i * 0.22) / 1.1; if (u <= 0 || u >= 1) continue; c.beginPath(); c.arc(k.w / 2, k.h * 0.42, easeOut(u) * k.w * 0.62, 0, TAU); c.lineWidth = (1 - u) * 46; c.strokeStyle = i % 2 ? "#fff" : color; c.globalAlpha = 1 - u; c.stroke(); } c.globalAlpha = 1; };
/** Leaning blades of club colour crossing the picture one after another. */
const blades = (c: Ctx, k: Kit, t: number, d: number, from = 0) => { for (let i = 0; i < 7; i++) { const u = (t - from - i * 0.075) / 0.85; if (u <= 0 || u >= 1) continue; const x = (d > 0 ? u * 1.9 - 0.5 : 1.4 - u * 1.9) * k.w, w = k.w * (i === 3 ? 0.17 : 0.05 + 0.05 * k.r[i]); c.beginPath(); c.moveTo(x + k.h * 0.3, 0); c.lineTo(x + w + k.h * 0.3, 0); c.lineTo(x + w - k.h * 0.3, k.h); c.lineTo(x - k.h * 0.3, k.h); c.closePath(); c.fillStyle = [k.p.a, k.p.b, "#fff", k.p.a, k.p.trim, k.p.b, k.p.a][i]; c.globalAlpha = i === 2 ? 0.85 : 0.94; c.fill(); } c.globalAlpha = 1; };

/** Two cannons in the lower corners. What comes out depends on the package. */
const cannons = (c: Ctx, k: Kit, t: number, theme: ThemeId, many: number) => {
  for (let i = 0; i < many; i++) {
    const s = i % 2 ? 1 : -1, late = k.r[i % 200] * 0.9 + Math.floor(i / (many / 3)) * 0.75, u = t - late; if (u <= 0 || u > 4) continue;
    const vx = (0.16 + 0.5 * k.r[(i + 31) % 200]) * k.w, vy = (1.25 + 0.95 * k.r[(i + 77) % 200]) * k.h, x = (s < 0 ? 0 : k.w) - s * vx * (1 - Math.exp(-u * 1.5)), y = k.h * 1.02 - vy * (1 - Math.exp(-u * 1.8)) * 0.62 + 0.13 * k.h * u * u;
    if (y > k.h + 30 && u > 1) continue;
    c.save(); c.translate(x + Math.sin(u * 3 + i) * 14, y); c.rotate(u * 5 + i);
    const col = [k.p.a, k.p.b, "#fff", k.p.trim][i % 4], q = 10 + 15 * k.r[(i + 13) % 200];
    if (k.shape && theme !== "regular" && i % 3 === 0) { const z = (q * 3.2) / 40; c.scale(z, z * Math.max(0.3, Math.abs(Math.cos(u * 4 + i)))); c.translate(-20, -20); c.fillStyle = theme === "christmas" ? "#fff" : theme === "stpatricks" ? "#3BC26C" : theme === "halloween" ? "#1A0B05" : theme === "thanksgiving" ? ["#C0561F", "#D9A441", "#8E3B1B"][i % 9 / 3 | 0] : k.p.trim; c.fill(k.shape); }
    else if (theme === "stpatricks" && i % 3 === 1) { c.scale(Math.cos(u * 7 + i), 1); c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fillStyle = "#FFD75A"; c.fill(); }
    else { c.scale(1, Math.cos(u * 9 + i)); c.fillStyle = col; c.fillRect(-q / 2, -q, q, q * 2); }
    c.restore();
  }
};
const fire = (c: Ctx, k: Kit, t: number, a: number) => {
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 210; i++) { const col = i % 7, u = (t * (1.3 + k.r[i % 200]) + k.r[(i + 50) % 200]) % 1, x = k.w * (0.07 + (col / 6) * 0.86) + (k.r[(i + 90) % 200] - 0.5) * k.w * 0.09 * (1 - u) + Math.sin(t * 6 + i) * 9 * u, y = k.h * (1.04 - u * (0.6 + 0.4 * k.r[(i + 20) % 200])), q = k.w * 0.062 * (1 - u * 0.85); const g = c.createRadialGradient(x, y, 0, x, y, q + 1); g.addColorStop(0, u < 0.3 ? "rgba(255,244,190,.95)" : u < 0.6 ? "rgba(255,150,40,.8)" : "rgba(210,50,16,.55)"); g.addColorStop(1, "transparent"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
  c.restore();
};
const rockets = (c: Ctx, k: Kit, t: number) => { for (let i = 0; i < 8; i++) { const u = (t - i * 0.38) / 1.5; if (u <= 0 || u >= 1) continue; const x = k.w * (0.1 + 0.8 * k.r[i + 4]), y = k.h * (0.12 + 0.34 * k.r[i + 40]); for (let n = 0; n < 40; n++) { const a = (n / 40) * TAU, q = easeOut(u) * k.h * (0.24 + 0.16 * k.r[n]); c.globalAlpha = (1 - u) ** 0.7; c.fillStyle = [k.p.a, "#fff", k.p.trim, k.p.b][(n + i) % 4]; c.beginPath(); c.arc(x + Math.cos(a) * q, y + Math.sin(a) * q + u * u * 70, 9 * (1 - u * 0.6), 0, TAU); c.fill(); } } c.globalAlpha = 1; };
/** The picture itself comes apart in slices for a moment. */
const slices = (c: Ctx, k: Kit, t: number, color: string) => { const a = clamp(1 - t / 0.9); if (a <= 0) return; for (let i = 0; i < 16; i++) { const j = Math.floor(t * 24) + i * 7; c.globalAlpha = a * 0.75; c.fillStyle = i % 3 ? color : "#fff"; c.fillRect((k.r[j % 200] - 0.3) * k.w, k.r[(j + 50) % 200] * k.h, k.w * (0.2 + 0.5 * k.r[(j + 9) % 200]), k.h * (0.008 + 0.03 * k.r[(j + 70) % 200])); } c.globalAlpha = 1; };
/** Uprights drawn in light, and the ball going through them, or not. */
const posts = (c: Ctx, k: Kit, t: number, good: boolean) => {
  const u = easeOut(t / 0.8), a = clamp((3.6 - t) / 0.8), x = k.w / 2, y = k.h * 0.62, s = k.h * 0.23;
  c.save(); c.globalAlpha = a; c.lineCap = "round"; c.lineWidth = 13; c.strokeStyle = "#FFD63A"; c.shadowColor = "#FFD63A"; c.shadowBlur = 28; c.beginPath(); c.moveTo(x, y + s * 0.8); c.lineTo(x, y + s * 0.8 * (1 - u)); c.moveTo(x - s * u, y); c.lineTo(x + s * u, y); if (t > 0.35) { const v = easeOut((t - 0.35) / 0.6); for (const q of [-1, 1]) { c.moveTo(x + q * s, y); c.lineTo(x + q * s, y - s * 1.9 * v); } } c.stroke();
  const b = clamp((t - 0.7) / 1); if (b > 0 && b < 1) { c.shadowColor = "#fff"; c.translate(x + (good ? (1 - b) * -k.w * 0.18 : s * 1.75 * b), k.h * 1.02 - b * k.h * 0.78 - Math.sin(b * 3.14) * k.h * 0.08); c.rotate(b * 14); const z = 1.7 - b; c.scale(z, z); c.beginPath(); c.ellipse(0, 0, 30, 17, 0, 0, TAU); c.fillStyle = "#8A4B2A"; c.fill(); c.fillStyle = "#fff"; c.fillRect(-13, -2, 26, 4); }
  c.restore(); if (good && t > 1.6) { const g = clamp((t - 1.6) / 0.8); c.save(); c.globalAlpha = (1 - g) * 0.8; c.beginPath(); c.arc(x, y - s, g * k.w * 0.4, 0, TAU); c.lineWidth = 20 * (1 - g); c.strokeStyle = k.p.a; c.stroke(); c.restore(); }
};
const speed = (c: Ctx, k: Kit, t: number, d: number) => { const a = clamp((1.8 - t) / 0.6); if (a <= 0) return; for (let i = 0; i < 60; i++) { const y = k.r[i] * k.h, u = (t * (1.6 + 2 * k.r[i + 60]) + k.r[i + 120]) % 1, x = (d > 0 ? u * 1.4 - 0.3 : 1.1 - u * 1.4) * k.w; c.globalAlpha = a * 0.7; c.fillStyle = i % 4 ? "#fff" : k.p.a; c.fillRect(x, y, k.w * (0.08 + 0.2 * k.r[i + 20]), 2 + 4 * k.r[i + 30]); } c.globalAlpha = 1; };
const dim = (c: Ctx, k: Kit, a: number) => { const g = c.createRadialGradient(k.w / 2, k.h * 0.45, k.h * 0.2, k.w / 2, k.h * 0.45, k.w * 0.72); g.addColorStop(0, "transparent"); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, k.w, k.h); };

export const BIG: ReadonlySet<BugEventKind> = new Set<BugEventKind>(["touchdown", "defensive-touchdown", "return-touchdown", "safety", "final", "interception", "fumble", "field-goal", "missed-field-goal", "downs", "big-play", "sack"]);
/** One frame, `t` seconds in, `end` seconds long. */
export function drawBurst(c: Ctx, m: Moment, t: number, end: number, k: Kit) {
  const fade = clamp((end - t) / 0.9), up = clamp(t / 0.3) * fade;
  switch (m.kind) {
    case "touchdown": case "return-touchdown": case "defensive-touchdown": {
      dim(c, k, 0.5 * up);
      const v = m.theme === "july4" ? 1 : m.take % 4;
      if (v === 0) { beams(c, k, t, up, tint(k.p.a, 0.35)); cannons(c, k, t - 0.35, m.theme, 345); }
      if (v === 1) { rockets(c, k, t - 0.3); rockets(c, k, t - 2.6); cannons(c, k, t - 0.6, m.theme, 180); }
      if (v === 2) { fire(c, k, t, up); cannons(c, k, t - 1, m.theme, 210); }
      if (v === 3) { beams(c, k, t, up * 0.8, "#fff"); blades(c, k, t, -m.dir, 1.5); cannons(c, k, t - 0.5, m.theme, 270); }
      blades(c, k, t, m.dir); rings(c, k, t - 0.45, k.p.a);
      break;
    }
    case "final": beams(c, k, t, up, k.p.trim); cannons(c, k, t - 0.3, m.theme, 390); rockets(c, k, t - 0.8); break;
    case "safety": dim(c, k, 0.55 * up); slices(c, k, t, "#C8283A"); rings(c, k, t - 0.2, "#C8283A"); break;
    case "interception": case "fumble": case "downs": dim(c, k, 0.4 * up); slices(c, k, t, k.p.a); blades(c, k, t, m.dir, 0.25); blades(c, k, t, -m.dir, 0.7); break;
    case "field-goal": posts(c, k, t, true); break;
    case "missed-field-goal": posts(c, k, t, false); break;
    case "big-play": speed(c, k, t, m.dir); blades(c, k, t, m.dir, 0.1); break;
    case "sack": { const u = easeIn(1 - t / 0.55); if (u > 0) { c.globalAlpha = u * 0.5; c.fillStyle = "#C8283A"; c.fillRect(0, 0, k.w, k.h); c.globalAlpha = 1; } rings(c, k, t, "#C8283A"); break; }
    default:
  }
}
