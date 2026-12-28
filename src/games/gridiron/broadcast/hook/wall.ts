/**
 * What runs on the giant screen behind a star: his club's name, a sheet of the package's own texture, its shape bursting out of the
 * middle, and the club's mark inside it. Drawn into a flat canvas in time with the music; the studio hangs it on a wall.
 */
import type { Team } from "../../gmTypes";
import { drawCrest } from "../../field3d/paint";
import { clamp, easeOut } from "../fx/covers";

type C = CanvasRenderingContext2D;
export const WALL = { w: 1280, h: 600 } as const;
export type Texture = "zigzag" | "bars" | "dots" | "slant" | "rings" | "blocks" | "ribbons" | "stitch" | "chalk" | "fans";
export interface Screen { team: Team; ink: [string, string]; shape: Path2D; texture: Texture; font: string; lean: number }

export const luma = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
export const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), f = (x: number) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
/** The package's texture over a box: `cover` of it is there, and it runs. */
export function weave(c: C, kind: Texture, x: number, y: number, w: number, h: number, t: number, cover: number, ink: string) {
  if (cover <= 0) return;
  c.save(); c.beginPath(); c.rect(x, y, w * clamp(cover), h); c.clip(); c.strokeStyle = c.fillStyle = ink; c.lineWidth = 6; c.lineJoin = "miter";
  if (kind === "zigzag" || kind === "chalk") for (let r = -1; r < h / 26 + 1; r++) { c.beginPath(); for (let i = 0; i <= w / 22 + 2; i++) c.lineTo(x + i * 22 - ((t * 60) % 44), y + r * 26 + (i % 2 ? 13 : 0)); c.lineWidth = kind === "chalk" ? 2.5 : 6; c.stroke(); }
  else if (kind === "bars") for (let r = 0; r < h / 24; r++) c.fillRect(x + ((r % 2 ? 1 : -1) * t * 120) % 60 - 60, y + r * 24, w + 120, 9);
  else if (kind === "dots") for (let r = 0; r < h / 24; r++) for (let i = 0; i < w / 24 + 1; i++) { const k = 3 + 6 * (0.5 + 0.5 * Math.sin(i * 0.5 + r * 0.4 - t * 6)); c.beginPath(); c.arc(x + i * 24 + (r % 2) * 12, y + r * 24 + 12, k, 0, 7); c.fill(); }
  else if (kind === "slant") for (let i = -20; i < w / 30 + 2; i++) { const a = x + i * 30 + ((t * 90) % 30); c.beginPath(); c.moveTo(a, y + h); c.lineTo(a + h * 0.5, y); c.lineTo(a + h * 0.5 + 11, y); c.lineTo(a + 11, y + h); c.fill(); }
  else if (kind === "rings") for (let r = 0; r < 26; r++) { c.beginPath(); c.arc(x + w / 2, y + h / 2, ((r * 32 + t * 70) % 830) + 4, 0, 7); c.stroke(); }
  else if (kind === "blocks") for (let r = 0; r < h / 30; r++) for (let i = 0; i < w / 30; i++) { if (((i * 7 + r * 13 + Math.floor(t * 9)) % 5) < 2) c.fillRect(x + i * 30, y + r * 30, 26, 26); }
  else if (kind === "ribbons") for (let i = 0; i < w / 16; i++) { c.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7 + t * 4)); c.fillRect(x + i * 16, y, 9, h); }
  else if (kind === "stitch") for (let r = 0; r < h / 30; r++) { c.setLineDash([20, 12]); c.lineDashOffset = -t * 70 * (r % 2 ? 1 : -1); c.beginPath(); c.moveTo(x, y + r * 30 + 12); c.lineTo(x + w, y + r * 30 + 12); c.stroke(); }
  else for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI - Math.PI + t * 0.12; c.beginPath(); c.moveTo(x + w / 2, y + h + 40); c.lineTo(x + w / 2 + Math.cos(a) * 1500, y + h + 40 + Math.sin(a) * 1500); c.lineTo(x + w / 2 + Math.cos(a + 0.03) * 1500, y + h + 40 + Math.sin(a + 0.03) * 1500); c.fill(); }
  c.restore();
}
export function word(c: C, s: Screen, text: string, x: number, y: number, size: number, ink: string, line = false) {
  c.save(); c.translate(x, y); c.transform(1, 0, Math.tan((s.lean * Math.PI) / 180), 1, 0, 0); c.font = `900 ${size}px ${s.font}`; c.textAlign = "center"; c.textBaseline = "middle";
  const wide = c.measureText(text).width, k = Math.min(1, (WALL.w * 0.86) / wide); c.scale(k, k);
  if (line) { c.lineWidth = 3; c.strokeStyle = ink; c.strokeText(text, 0, 0); } else { c.fillStyle = ink; c.fillText(text, 0, 0); }
  c.restore();
}
export const shapeAt = (c: C, s: Screen, k: number, ink: string, line = 0) => { if (k <= 0.01) return; c.save(); c.translate(WALL.w / 2, WALL.h / 2); c.scale(k, k); if (line) { c.lineWidth = line / k; c.strokeStyle = ink; c.stroke(s.shape); } else { c.fillStyle = ink; c.fill(s.shape); } c.restore(); };

/** One moment of the screen. `beat` counts quarter notes since it came on. Eight of them are one time round. */
export function drawWall(c: C, s: Screen, beat: number) {
  const { w, h } = WALL, [a, b] = s.ink, n = ((beat % 8) + 8) % 8, dark = shade(a, -0.62), pale = luma(a) > 0.72 ? "#14171b" : "#f4f5f2", name = s.team.name.toUpperCase(), city = s.team.city.toUpperCase(), t = beat * 0.5;
  const second = luma(b) > 0.86 || luma(b) < 0.06 ? shade(a, luma(a) > 0.5 ? -0.3 : 0.32) : b;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  if (n < 1.5 || (n >= 4 && n < 5)) {
    // The name, on his color, and its own outline above and below.
    const u = n < 1.5 ? n / 1.5 : n - 4, push = 1 + 0.16 * u;
    c.fillStyle = n < 1.5 ? a : second; c.fillRect(0, 0, w, h);
    const ink = n < 1.5 ? pale : luma(second) > 0.6 ? "#14171b" : "#f4f5f2";
    c.globalAlpha = 0.13; shapeAt(c, s, 3.4 + u, ink, 10); c.globalAlpha = 0.34; word(c, s, name, w / 2, h * 0.5 - 250 * push, 250 * push, ink, true); word(c, s, name, w / 2, h * 0.5 + 250 * push, 250 * push, ink, true); c.globalAlpha = 1;
    word(c, s, name, w / 2, h * 0.52, 250 * push * easeOut(0.35 + u * 3), ink);
    c.save(); c.font = `600 34px ${s.font}`; c.textAlign = "center"; c.fillStyle = ink; c.fillText(city.split("").join(" "), w / 2, h * 0.52 - 128 * push); c.restore();
    if (u > 0.72) weave(c, s.texture, 0, h * 0.26, w, h * 0.5, t, (u - 0.72) / 0.2, ink);
  } else if (n < 2 || (n >= 5 && n < 5.5)) {
    c.fillStyle = dark; c.fillRect(0, 0, w, h);
    const u = n < 2 ? (n - 1.5) * 2 : (n - 5) * 2; weave(c, s.texture, 0, 0, w, h, t, 1, shade(second, 0.25)); c.fillStyle = dark; c.fillRect(0, 0, w * easeOut(u * 1.1 - 0.3), h);
  } else if (n < 2.75 || (n >= 5.5 && n < 6.25)) {
    // The shape bursts out of the middle of the name.
    const u = n < 2.75 ? (n - 2) / 0.75 : (n - 5.5) / 0.75, g = easeOut(u);
    c.fillStyle = dark; c.fillRect(0, 0, w, h); word(c, s, name, w / 2, h / 2, 230, "#f4f5f2");
    for (const [k, ink] of [[4.8, second], [4.1, dark], [3.5, second], [2.3, dark], [1.3, a], [0.6, "#f4f5f2"]] as const) shapeAt(c, s, Math.max(0, g * k * (0.6 + u * 0.75)), ink);
  } else {
    // And the club's mark stands in it.
    const u = n < 4 ? (n - 2.75) / 1.25 : (n - 6.25) / 1.75, g = easeOut(u * 2.2), odd = n >= 6.25;
    c.fillStyle = odd ? a : dark; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = 0.22; c.translate(w / 2, h / 2); c.scale(3 + u * 0.3, 3 + u * 0.3); drawCrest(c, s.team, 0, 0, 420); c.restore();
    shapeAt(c, s, 6.2 - g * 1.6, second); shapeAt(c, s, 5.1 - g * 1.5, shade(second, luma(second) > 0.5 ? -0.24 : 0.3)); shapeAt(c, s, 4.3 - g * 1.35, odd ? shade(a, -0.2) : dark); shapeAt(c, s, 4.55 - g * 1.35, "#f4f5f2", 3);
    drawCrest(c, s.team, w / 2, h / 2, 380 * (0.55 + 0.45 * easeOut(u * 3)) * (1 + u * 0.05));
    if (u > 0.82) weave(c, s.texture, 0, 0, w, h, t, (u - 0.82) / 0.18, pale);
  }
}
/** Both clubs, each on its half, for the two of them together. */
export function drawBoth(c: C, away: Screen, home: Screen, beat: number) {
  const { w, h } = WALL;
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (const [s, x] of [[away, 0], [home, 1]] as const) {
    c.save(); c.beginPath(); c.moveTo(x ? w * 0.53 : 0, 0); c.lineTo(x ? w : w * 0.53, 0); c.lineTo(x ? w : w * 0.47, h); c.lineTo(x ? w * 0.47 : 0, h); c.closePath(); c.clip();
    c.fillStyle = s.ink[0]; c.fillRect(0, 0, w, h); const mid = x ? w * 0.76 : w * 0.24, dim = shade(s.ink[0], -0.35);
    c.save(); c.translate(mid - w / 2, 0); const z = 1 + 0.12 * Math.max(0, 1 - (beat % 1) * 2.5); shapeAt(c, s, 4.6 * z, dim); shapeAt(c, s, 3.4 * z, s.ink[0]); shapeAt(c, s, 3.5 * z, "#f4f5f2", 3); c.restore();
    drawCrest(c, s.team, mid, h * 0.42, 330); c.restore();
  }
  c.fillStyle = "#f4f5f2"; c.beginPath(); c.moveTo(w * 0.524, 0); c.lineTo(w * 0.536, 0); c.lineTo(w * 0.476, h); c.lineTo(w * 0.464, h); c.fill();
}
