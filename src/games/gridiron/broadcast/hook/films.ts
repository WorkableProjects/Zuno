/**
 * What the giant screen shows after the opening: the two clubs with their numbers, a man's story, and who won the toss. Every NFL
 * station uncovers the picture its own way (`veil`), and covers it again the same way when there is a winner.
 */
import { drawCrest } from "../../field3d/paint";
import { clamp, easeOut } from "../fx/covers";
import type { Station } from "../networks/stations";
import { luma, shade, shapeAt, WALL, weave, word, type Screen } from "./wall";

type C = CanvasRenderingContext2D;
const { w: W, h: H } = WALL;
/** The cover of each station and the line along its edge. */
export const COVER: Partial<Record<Station, readonly [string, string]>> = {
  cbs: ["#0a1e4a", "#7fb2ff"], fox: ["#101722", "#ffc62f"], nbc: ["#17121f", "#f2c230"], tnf: ["#04202f", "#35c8ff"], espn: ["#140406", "#ff3b30"],
  nfln: ["#0b1b36", "#ffffff"], netflix: ["#3a0508", "#e50914"], yt: ["#121212", "#ff0033"], tw: ["#0e0e10", "#9146ff"], sc: ["#171a21", "#e31837"], colossus: ["#5a4938", "#ffa23a"], d3: ["#14171b", "#c9d2da"],
};
const smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
/** All of the screen except a hole of this shape in the middle, `k` times its size. */
function around(c: C, shape: Path2D, k: number, turn: number, ink: string, edge: string) {
  const all = new Path2D(); all.rect(0, 0, W, H);
  const hole = new Path2D(); hole.addPath(shape, new DOMMatrix().translate(W / 2, H / 2).rotate(turn).scale(Math.max(0.001, k)));
  all.addPath(hole); c.fillStyle = ink; c.fill(all, "evenodd");
  if (k > 0.02) { c.strokeStyle = edge; c.lineWidth = 12; c.stroke(hole); }
}
const path = (d: string) => new Path2D(d);
let shapes: Record<"star" | "shield" | "tube", Path2D> | null = null;
const shapesOf = () => (shapes ??= {
  star: path(`M${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6 - Math.PI / 2, r = i % 2 ? 50 : 122; return `${Math.cos(a) * r} ${Math.sin(a) * r}`; }).join("L")}z`),
  shield: path("M-88 -92L-44 -84L0 -112L44 -84L88 -92L84 38Q72 78 0 112Q-72 78 -84 38z"), tube: path("M-120 -48Q-120 -70 -98 -70H98Q120 -70 120 -48V48Q120 70 98 70H-98Q-120 70 -120 48z"),
});
/** The station's cover over the screen: at 0 it hides everything, at 1 it is gone. */
export function veil(c: C, tv: Station, open: number, ink = COVER[tv]?.[0] ?? "#101418", edge = COVER[tv]?.[1] ?? "#fff") {
  const u = clamp(open), e = smooth(u);
  if (u >= 1) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  if (tv === "cbs") {
    const ring = new Path2D(); ring.arc(0, 0, 100, 0, 7); around(c, ring, e * 8, 0, ink, edge);
    c.strokeStyle = edge; for (let r = 1; r < 5; r++) { c.globalAlpha = 1 - r * 0.2; c.lineWidth = 16 - r * 3; c.beginPath(); c.arc(W / 2, H / 2, e * 800 + r * 58, r + u * 5, r + u * 5 + 4.2); c.stroke(); }
  } else if (tv === "tw") { const n = 8, h = H / n; for (let i = 0; i < n; i++) { const o = smooth(u * 1.8 - i * 0.1), x = (i % 2 ? 1 : -1) * o * W * 1.1; c.fillStyle = i % 3 ? ink : edge; c.fillRect(x, i * h, W, h + 1); c.fillStyle = "#00f593"; c.fillRect(x + (i * 197) % (W - 200), i * h + h * 0.4, 140, h * 0.14); }
  } else if (tv === "sc") { const n = 6, w = W / n; for (let i = 0; i < n; i++) { const o = 1 - smooth(u * 1.9 - Math.abs(i - 2.5) * 0.2); if (o <= 0) continue; const g = c.createLinearGradient(0, H / 2 - (H * o) / 2, 0, H / 2 + (H * o) / 2); g.addColorStop(0, "#8d95a1"); g.addColorStop(0.5, ink); g.addColorStop(1, "#0d0f14"); c.fillStyle = g; c.fillRect(i * w, H / 2 - (H * o) / 2, w + 1, H * o); c.fillStyle = edge; c.fillRect(i * w, H / 2 - 5, w, 10 * o); }
  } else if (tv === "colossus") { for (const s of [-1, 1]) { const x = W / 2 + (s < 0 ? -W / 2 - e * W * 0.62 : e * W * 0.62); c.fillStyle = ink; c.fillRect(x, 0, W / 2, H); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#6b5844" : "#4b3c2e"; c.fillRect(x + (i % 3) * (W / 6) + 6, Math.floor(i / 3) * (H / 4) + 6, W / 6 - 12, H / 4 - 12); } c.fillStyle = edge; c.globalAlpha = 1 - u * 0.6; c.fillRect(s < 0 ? x + W / 2 - 9 : x, 0, 9, H); c.globalAlpha = 1; }
  } else if (tv === "nbc") around(c, shapesOf().star, e * 15.5, u * 70, ink, edge);
  else if (tv === "nfln") { around(c, shapesOf().shield, e * 11, 0, ink, edge); c.strokeStyle = "#d50a2b"; c.lineWidth = 9; c.save(); c.translate(W / 2, H / 2); c.scale(0.9 + e * 11, 0.9 + e * 11); c.lineWidth = 9 / (0.9 + e * 11); c.stroke(shapesOf().shield); c.restore(); }
  else if (tv === "yt") {
    around(c, shapesOf().tube, e * 10, 0, ink, edge);
    if (u < 0.3) { const k = 1 - u / 0.3; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(W / 2 - 46 * k, H / 2 - 62 * k); c.lineTo(W / 2 + 66 * k, H / 2); c.lineTo(W / 2 - 46 * k, H / 2 + 62 * k); c.fill(); }
    c.fillStyle = edge; c.fillRect(0, H - 16, W * u, 16);
  } else if (tv === "fox") for (let k = 0; k < 3; k++) {
    // Three slabs, one after the other, the middle one the other way.
    const v = smooth(u * 1.5 - k * 0.25), x = (k * W) / 3, y = (k === 1 ? 1 : -1) * v * (H + 60);
    c.fillStyle = shade(toHex(ink), k === 1 ? 0.07 : 0); c.beginPath(); c.moveTo(x + 46, y - 4); c.lineTo(x + W / 3 + 52, y - 4); c.lineTo(x + W / 3 - 40, y + H + 4); c.lineTo(x - 46, y + H + 4); if (k === 0) { c.lineTo(-10, y + H + 4); c.lineTo(-10, y - 4); } if (k === 2) { c.lineTo(W + 60, y + H + 4); c.lineTo(W + 60, y - 4); } c.fill();
    c.strokeStyle = edge; c.lineWidth = 10; c.beginPath(); c.moveTo(x + W / 3 + 46, y); c.lineTo(x + W / 3 - 46, y + H); c.stroke(); c.fillStyle = edge; c.fillRect(x - 40, k === 1 ? y : y + H - 12, W / 3 + 80, 12);
  }
  else if (tv === "tnf") for (let k = 0; k < 9; k++) {
    const v = smooth(u * 1.8 - ((k * 5) % 9) * 0.088), x = v * (W + 260), y = (k * H) / 9, h = H / 9 + 1;
    c.fillStyle = shade(toHex(ink), (k % 3) * 0.06); c.beginPath(); c.moveTo(x - 200 * v + 34, y); c.lineTo(W + 80, y); c.lineTo(W + 80, y + h); c.lineTo(x - 200 * v - (v ? 0 : 60), y + h); if (!v) c.lineTo(-10, y); c.fill();
    if (v > 0) { c.fillStyle = edge; c.fillRect(x - 200 * v - 300, y + h * 0.4, 330, 6); }
  }
  else if (tv === "espn") for (let k = 0; k < 6; k++) {
    const v = smooth(u * 1.6 - k * 0.12), dir = k % 2 ? 1 : -1, y = (k * H) / 6;
    c.fillStyle = k % 2 ? ink : shade(toHex(ink), 0.08); c.fillRect(dir * v * (W + 40), y, W, H / 6 + 1); c.fillStyle = edge; c.fillRect(dir * v * (W + 40) + (dir > 0 ? 0 : W - 90), y + H / 12 - 7, 90, 14);
  }
  else if (tv === "netflix") for (let k = 0; k < 18; k++) {
    // From the middle to the sides, like a curtain of light.
    const far = Math.abs(k - 8.5) / 8.5, v = smooth(u * 1.7 - far * 0.7), x = (k * W) / 18, w = (W / 18 + 1) * (1 - v), side = k < 9 ? 0 : 1;
    c.fillStyle = shade(toHex(k % 3 ? ink : edge), -0.12 * (k % 4)); c.fillRect(x + side * (W / 18) * v, 0, w, H);
  }
  else for (const side of [0, 1]) {
    // Two doors on their hinges.
    const wide = (W / 2) * Math.cos(e * Math.PI * 0.5), in1 = side ? W - wide : wide, out = side ? W : 0, dip = 90 * Math.sin(e * Math.PI * 0.5);
    const g = c.createLinearGradient(out, 0, in1, 0); g.addColorStop(0, ink); g.addColorStop(1, shade(toHex(ink), 0.16)); c.fillStyle = g; c.strokeStyle = edge; c.lineWidth = 14;
    c.beginPath(); c.moveTo(out, 0); c.lineTo(in1, -dip); c.lineTo(in1, H + dip); c.lineTo(out, H); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(out + (in1 - out) * 0.14, 60); c.lineTo(out + (in1 - out) * 0.86, 60 - dip * 0.8); c.lineTo(out + (in1 - out) * 0.86, H - 60 + dip * 0.8); c.lineTo(out + (in1 - out) * 0.14, H - 60); c.closePath(); c.stroke();
  }
  c.restore();
}
const toHex = (x: string) => (x.startsWith("#") && x.length === 7 ? x : "#14171b");
const inkOn = (hex: string) => (luma(hex) > 0.6 ? "#14171b" : "#f4f5f2");
const text = (c: C, s: Screen, t: string, x: number, y: number, size: number, ink: string, wide = 9999) => { c.save(); c.font = `900 ${size}px ${s.font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = ink; c.translate(x, y); const k = Math.min(1, wide / Math.max(1, c.measureText(t).width)); c.scale(k, k); c.fillText(t, 0, 0); c.restore(); };

export interface Rows { label: string; away: number; home: number }
/** How long each number has the screen, and when the first one comes. */
export const ROW = 1.55, ROWS_AT = 1.25;
/** Two clubs against each other: first the marks and the records, then one number after another, counted up. */
/** The numbers themselves, laid out by the station: bars, dials, posters, a grid. `n` is the line it has got to and `k` how far that one is, 0 to 1. */
type Board = (c: C, away: Screen, home: Screen, rows: readonly Rows[], n: number, k: number, beat: number) => void;
const share = (r: Rows) => { const t = r.away + r.home; return t > 0 ? r.away / t : 0.5; };
const BOARDS: Partial<Record<Station, Board>> = {
  // Two bars on one line, and a pen that rings the longer one.
  cbs: (c, a, b, rows, n, k) => { c.fillStyle = "#06102B"; c.fillRect(0, 0, W, H); rows.slice(0, n + 1).forEach((r, i) => { const y = 190 + i * 112, e = i < n ? 1 : k, m = share(r), up = r.away >= r.home; for (const [t, dir, v] of [[a, -1, r.away], [b, 1, r.home]] as const) { const long = 330 * (dir < 0 ? m : 1 - m) * 1.6 * e; c.fillStyle = t.ink[0]; c.fillRect(W / 2 + (dir < 0 ? -110 - long : 110), y - 40, long, 80); text(c, t, String(v), W / 2 + dir * 540, y + 4, 86, "#fff"); } text(c, a, r.label, W / 2, y, 42, "#9CC3FF", 200); if (e > 0.98) { c.strokeStyle = "#FFD23F"; c.lineWidth = 9; c.beginPath(); c.ellipse(W / 2 + (up ? -1 : 1) * 540, y, 78, 50, -0.1, 0.3, 6.1); c.stroke(); } }); },
  // A poll that fills while everybody votes.
  tw: (c, a, b, rows, n, k) => { const r = rows[n], m = share(r); c.fillStyle = "#18181B"; c.fillRect(0, 0, W, H); text(c, a, r.label, W / 2, 84, 70, "#fff"); for (const [t, y, v, part] of [[a, 170, r.away, m], [b, 400, r.home, 1 - m]] as const) { c.fillStyle = "#0E0E10"; c.fillRect(110, y + 16, W - 236, 170); c.fillStyle = "#2F2F38"; c.fillRect(126, y, W - 236, 170); c.fillStyle = t.ink[0]; c.fillRect(126, y, (W - 236) * part * easeOut(k * 1.2), 170); c.fillStyle = "#00F593"; c.fillRect(126, y + 158, (W - 236) * part * easeOut(k * 1.2), 12); drawCrest(c, t.team, 230, y + 80, 130); text(c, t, String(Math.round(v * Math.min(1, k * 1.3))), W - 250, y + 84, 110, "#fff"); } },
  // Two plates of steel on a rail, with the number stamped in them.
  sc: (c, a, b, rows, n, k) => { c.fillStyle = "#0D0F14"; c.fillRect(0, 0, W, H); rows.slice(0, n + 1).slice(-3).forEach((r, i, l) => { const y = 60 + i * 210, e = i === l.length - 1 ? easeOut(k * 1.5) : 1; const g = c.createLinearGradient(0, y, 0, y + 180); g.addColorStop(0, "#F2F4F6"); g.addColorStop(0.5, "#A5ADB8"); g.addColorStop(0.52, "#7D8592"); g.addColorStop(1, "#D4D8DF"); c.save(); c.translate(0, y + 90); c.scale(1, e); c.translate(0, -y - 90); c.fillStyle = g; c.fillRect(70, y, W - 140, 180); c.fillStyle = a.ink[0]; c.fillRect(70, y, 250, 180); c.fillStyle = b.ink[0]; c.fillRect(W - 320, y, 250, 180); text(c, a, String(r.away), 195, y + 94, 110, "#fff"); text(c, b, String(r.home), W - 195, y + 94, 110, "#fff"); text(c, a, r.label, W / 2, y + 94, 62, "#0D0F14", 560); c.restore(); }); c.fillStyle = "#E31837"; c.fillRect(0, H - 22, W, 22); },
  // The scales: a beam that tips to the heavier side.
  colossus: (c, a, b, rows, n, k) => { const r = rows[n], tip = (share(r) - 0.5) * -0.62 * easeOut(k * 1.1) * (1 + 0.25 * Math.sin(k * 14) * Math.max(0, 1 - k)); const g = c.createRadialGradient(W / 2, H, 60, W / 2, H, W * 0.8); g.addColorStop(0, "#E8721C"); g.addColorStop(0.5, "#5A2610"); g.addColorStop(1, "#160D07"); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = "#C9A15A"; c.fillRect(W / 2 - 16, 170, 32, H); const L = 430; c.strokeStyle = "#E8C27A"; c.lineWidth = 24; c.beginPath(); c.moveTo(W / 2 - Math.cos(tip) * L, 190 - Math.sin(tip) * L); c.lineTo(W / 2 + Math.cos(tip) * L, 190 + Math.sin(tip) * L); c.stroke(); for (const [t, s, v] of [[a, -1, r.away], [b, 1, r.home]] as const) { const x = W / 2 + s * Math.cos(tip) * L, y = 190 + s * Math.sin(tip) * L + 190; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 120, y); c.lineTo(x, y - 190); c.lineTo(x + 120, y); c.stroke(); c.fillStyle = "#A87A34"; c.beginPath(); c.ellipse(x, y, 150, 34, 0, 0, 7); c.fill(); c.fillStyle = t.ink[0]; c.beginPath(); c.arc(x, y - 74, 84, 0, 7); c.fill(); drawCrest(c, t.team, x, y - 74, 130); text(c, t, String(Math.round(v * Math.min(1, k * 1.3))), x, y + 96, 110, "#FFF3DC"); } text(c, a, r.label, W / 2, 76, 70, "#FFF3DC"); },
  // One above the other, as large as they go.
  fox: (c, a, b, rows, n, k) => { const r = rows[n]; for (const [t, y, v, up] of [[a, 0, r.away, r.away >= r.home], [b, H / 2, r.home, r.home >= r.away]] as const) { const x = (1 - easeOut(k * 1.6)) * W * (y ? 1 : -1); c.fillStyle = up ? "#FFC93C" : t.ink[0]; c.fillRect(x, y, W, H / 2); drawCrest(c, t.team, x + 180, y + H / 4, 210); text(c, t, String(v), x + 980, y + H / 4 + 12, 340, up ? "#081223" : "#fff"); text(c, t, y ? r.label.toUpperCase() : t.team.abbr, x + 520, y + H / 4 + 6, 92, up ? "#081223" : "#fff", 400); } },
  // A dial each, and the needles race.
  tnf: (c, a, b, rows, n, k) => { const r = rows[n], top = Math.max(1, r.away, r.home) * 1.08; c.fillStyle = "#07101F"; c.fillRect(0, 0, W, H); for (const [t, x, v] of [[a, W * 0.26, r.away], [b, W * 0.74, r.home]] as const) { c.lineWidth = 46; c.strokeStyle = "#14283F"; c.beginPath(); c.arc(x, H * 0.58, 190, Math.PI * 0.8, Math.PI * 2.2); c.stroke(); c.strokeStyle = v >= Math.max(r.away, r.home) ? "#37C7FF" : t.ink[0]; c.beginPath(); c.arc(x, H * 0.58, 190, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * (v / top) * k)); c.stroke(); text(c, t, String(Math.round(v * k)), x, H * 0.58, 130, "#fff"); text(c, t, t.team.abbr, x, H * 0.86, 56, "#EAF4FF"); } text(c, a, r.label.toUpperCase(), W / 2, 66, 58, "#37C7FF"); },
  // The whole table, line under line.
  espn: (c, a, b, rows, n, k) => { c.fillStyle = "#101011"; c.fillRect(0, 0, W, H); for (const [t, x] of [[a, 230], [b, W - 230]] as const) { c.fillStyle = t.ink[0]; c.fillRect(x - 230, 0, 460, 200); drawCrest(c, t.team, x, 100, 160); } text(c, a, "THE NUMBERS", W / 2, 104, 52, "#fff", 340); const from = Math.max(0, n - 1); rows.slice(from, n + 1).forEach((r, q) => { const i = q + from, y = 300 + q * 200, e = i < n ? 1 : easeOut(k * 2); c.save(); c.translate((1 - e) * -W, 0); c.fillStyle = i % 2 ? "#1B1B1D" : "#C8102E"; c.fillRect(0, y - 100, W, 200); text(c, a, String(r.away), 230, y + 4, r.away >= r.home ? 104 : 78, "#fff"); text(c, a, r.label.toUpperCase(), W / 2, y + 4, 60, "#fff", 460); text(c, b, String(r.home), W - 230, y + 4, r.home >= r.away ? 104 : 78, "#fff"); c.restore(); }); },
  // A box for everything, cut in on the beat.
  nfln: (c, a, b, rows, n, k) => { c.fillStyle = "#04070F"; c.fillRect(0, 0, W, H); const w = W / 3, h = H / 3; for (let i = 0; i < 9; i++) { const x = (i % 3) * w, y = Math.floor(i / 3) * h, q = Math.floor(i / 3), r = rows[q]; if (!r || q > n || (q === n && k < (i % 3) * 0.22)) continue; const t = i % 3 === 0 ? a : b, mid = i % 3 === 1, v = i % 3 === 0 ? r.away : r.home, up = v >= Math.max(r.away, r.home); c.fillStyle = mid ? "#EDF1F6" : t.ink[0]; c.fillRect(x + 5, y + 5, w - 10, h - 10); if (mid) text(c, a, r.label.toUpperCase(), x + w / 2, y + h / 2, 62, "#0B1B36", w - 50); else { text(c, t, String(v), x + w / 2, y + h / 2 + 6, 140, "#fff"); if (up) { c.strokeStyle = "#E0314B"; c.lineWidth = 12; c.strokeRect(x + 12, y + 12, w - 24, h - 24); } } } },
  // Two posters side by side.
  netflix: (c, a, b, rows, n, k, beat) => { const r = rows[n]; c.fillStyle = "#0A0506"; c.fillRect(0, 0, W, H); for (const [t, x, v, up] of [[a, 60, r.away, r.away >= r.home], [b, W - 520, r.home, r.home >= r.away]] as const) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, t.ink[0]); g.addColorStop(1, "#0A0506"); c.fillStyle = g; c.fillRect(x, 30, 460, H - 60); c.save(); c.globalAlpha = 0.35; drawCrest(c, t.team, x + 230, 210, 360 + 14 * Math.sin(beat * 0.4)); c.restore(); text(c, t, String(Math.round(v * k)), x + 230, 360, 250, "#fff"); text(c, t, t.team.name.toUpperCase(), x + 230, 520, 58, up ? "#FF3B46" : "#C9C2C3", 420); } text(c, a, r.label.toUpperCase(), W / 2, H / 2, 54, "#fff", 210); },
  // On white: two bars that load.
  yt: (c, a, b, rows, n, k) => { const r = rows[n], top = Math.max(1, r.away, r.home) * 1.04; c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); text(c, a, r.label, W / 2, 80, 74, "#0F0F0F"); for (const [t, y, v] of [[a, 250, r.away], [b, 450, r.home]] as const) { drawCrest(c, t.team, 270, y, 130); c.fillStyle = "#E9E9E9"; c.beginPath(); c.roundRect(360, y - 40, 500, 80, 40); c.fill(); c.fillStyle = v >= Math.max(r.away, r.home) ? "#FF0033" : "#0F0F0F"; c.beginPath(); c.roundRect(360, y - 40, Math.max(80, 500 * (v / top) * k), 80, 40); c.fill(); text(c, t, String(Math.round(v * k)), 975, y + 4, 116, "#0F0F0F"); } },
  // Cut from one piece of steel: what is ahead stands further out.
  d3: (c, a, b, rows, n, k) => { const r = rows[n], g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#F5F7F8"); g.addColorStop(0.5, "#98A3AD"); g.addColorStop(1, "#E4E9ED"); c.fillStyle = g; c.fillRect(0, 0, W, H); for (const [t, x, v] of [[a, W * 0.27, r.away], [b, W * 0.73, r.home]] as const) { const out = (v >= Math.max(r.away, r.home) ? 26 : 9) * k; for (let i = Math.round(out); i > 0; i--) text(c, t, String(v), x + i, 300 + i, 300, i === 1 ? "#2A3037" : "#4A535C"); text(c, t, String(v), x, 300, 300, t.ink[0]); text(c, t, t.team.name.toUpperCase(), x, 510, 62, "#14171b", 480); } text(c, a, r.label.toUpperCase(), W / 2, 70, 66, "#14171b"); },
};
export function filmStakes(c: C, tv: Station, away: Screen, home: Screen, records: readonly [string, string], rows: readonly Rows[], s: number, beat: number) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  const n = Math.floor((s - ROWS_AT) / ROW), row = s < ROWS_AT ? null : rows[Math.min(rows.length - 1, n)], u = row ? s - ROWS_AT - Math.min(rows.length - 1, n) * ROW : s, k = easeOut(u / 0.7), pulse = 1 + 0.05 * Math.max(0, 1 - (beat % 1) * 2.5);
  const board = row && BOARDS[tv];
  if (board) { board(c, away, home, rows, Math.min(rows.length - 1, n), k, beat); veil(c, tv, s / 0.9); return; }
  for (const [who, x, r] of [[away, 0, 1], [home, 1, 0]] as const) {
    const [a, b] = who.ink, mid = x ? W * 0.72 : W * 0.28, into = easeOut(clamp((s - 0.15) / 0.55)), ink = inkOn(a);
    c.save(); c.translate((x ? 1 : -1) * (1 - into) * W * 0.6, 0); c.beginPath(); c.moveTo(x ? W * 0.54 : -40, 0); c.lineTo(x ? W + 40 : W * 0.54, 0); c.lineTo(x ? W + 40 : W * 0.46, H); c.lineTo(x ? W * 0.46 : -40, H); c.closePath(); c.clip();
    c.fillStyle = a; c.fillRect(-W, 0, W * 3, H);
    c.save(); c.translate(mid - W / 2, 0); c.globalAlpha = 0.55; shapeAt(c, who, 4.4 * pulse, shade(a, -0.32)); shapeAt(c, who, 2.9 * pulse, shade(a, 0.1)); shapeAt(c, who, 3.6 * pulse, luma(b) > 0.08 ? b : ink, 5); c.restore();
    if (!row) { drawCrest(c, who.team, mid, H * 0.4, 300 * easeOut(s / 0.8)); text(c, who, records[r], mid, H * 0.8, 96, ink); }
    else {
      const mine = x ? row.home : row.away, other = x ? row.away : row.home, up = mine >= other;
      c.save(); c.globalAlpha = 0.2; drawCrest(c, who.team, mid, H * 0.5, 520); c.restore();
      if (up && u > 0.7) { c.save(); c.translate(mid - W / 2, 0); shapeAt(c, who, 1.5 + easeOut((u - 0.7) / 0.35) * 0.5, luma(b) > 0.08 ? b : shade(a, 0.3)); c.restore(); }
      const face = up && u > 0.7 && luma(b) > 0.6 ? "#14171b" : ink; c.globalAlpha = up || u < 0.7 ? 1 : 0.5; text(c, who, String(Math.round(mine * (0.4 + 0.6 * k))), mid, H * 0.55, up && u > 0.7 ? 270 : 230, face); c.globalAlpha = 1;
    }
    c.restore();
  }
  const [ink, edge] = COVER[tv] ?? ["#101418", "#fff"];
  if (row) { const wide = 330 * easeOut(u / 0.3); c.fillStyle = ink; c.fillRect(W / 2 - wide, 34, wide * 2, 92); c.fillStyle = edge; c.fillRect(W / 2 - wide, 120, wide * 2, 8); if (u > 0.12) text(c, home, row.label.toUpperCase(), W / 2, 80, 62, "#fff", 600); }
  veil(c, tv, s / 0.9);
}
/** One man's story: his number as big as the screen, the word for it across, and the station's texture running behind. `s` counts from his turn. */
export function filmStory(c: C, tv: Station, who: Screen, num: number, title: string, s: number, beat: number) {
  const [a, b] = who.ink, dark = shade(a, -0.5), ink = inkOn(a), trim = luma(b) > 0.86 || luma(b) < 0.06 ? shade(a, luma(a) > 0.5 ? -0.3 : 0.34) : b, z = 1 + 0.02 * s, pulse = 0.12 * Math.max(0, 1 - (beat % 1) * 2.5);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = a; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.2; weave(c, who.texture, 0, 0, W, H, beat * 0.5, 1, dark.startsWith("rgb") ? dark : a); c.globalAlpha = 1;
  shapeAt(c, who, (3.3 + pulse) * z, dark); shapeAt(c, who, (2.6 + pulse) * z, trim, 12); shapeAt(c, who, (2.2 + pulse) * z, shade(a, luma(a) > 0.5 ? -0.12 : 0.1));
  c.save(); c.globalAlpha = 0.95; c.font = `900 ${470 * z}px ${who.font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 9; c.strokeStyle = ink; c.strokeText(String(num), W / 2, H * 0.53); c.restore();
  // The word comes across the number, letter by letter, and then stands.
  const t = title.toUpperCase(), shown = Math.ceil(clamp((s - 0.75) / 0.6) * t.length);
  if (shown > 0) { c.fillStyle = trim; const h = 128 * easeOut((s - 0.7) / 0.3); c.fillRect(0, H / 2 - h / 2, W, h); word(c, who, t.slice(0, shown), W / 2, H / 2 + 6, 116, luma(b) > 0.6 && trim === b ? "#14171b" : "#f4f5f2"); }
  veil(c, tv, s / 0.95);
}
/** The toss: both clubs while the coin is in the air, and then the whole screen is the winner's. `lands` is when it does. */
export function filmToss(c: C, tv: Station, away: Screen, home: Screen, winner: 0 | 1, s: number, lands: number, beat: number) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  const who = winner ? away : home, [a, b] = who.ink, over = s - lands;
  if (over < 0.55) {
    for (const [t, x] of [[away, 0], [home, 1]] as const) {
      c.save(); c.beginPath(); c.moveTo(x ? W * 0.54 : 0, 0); c.lineTo(x ? W : W * 0.54, 0); c.lineTo(x ? W : W * 0.46, H); c.lineTo(x ? W * 0.46 : 0, H); c.closePath(); c.clip(); c.fillStyle = t.ink[0]; c.fillRect(0, 0, W, H);
      // The faster it turns, the harder the two of them flash.
      const hot = s > 1.1 && s < lands ? (Math.floor(s * 7) % 2 === x ? 0.4 : 0) : 0; c.globalAlpha = 0.35 + hot; c.translate((x ? 0.24 : -0.24) * W, 0); shapeAt(c, t, 3.6, shade(t.ink[0], 0.22)); shapeAt(c, t, 2.7, t.ink[0]); c.globalAlpha = 1; drawCrest(c, t.team, W / 2, H * 0.42, 290); c.restore();
    }
    if (over < 0) veil(c, tv, s / 0.9); else veil(c, tv, 1 - over / 0.5, a, luma(b) > 0.08 ? b : undefined);
    return;
  }
  const u = over - 0.55, k = easeOut(u / 0.6), pulse = 0.14 * Math.max(0, 1 - (beat % 1) * 2.5);
  c.fillStyle = a; c.fillRect(0, 0, W, H); c.globalAlpha = 0.3; weave(c, who.texture, 0, 0, W, H, beat * 0.5, k, shade(a, luma(a) > 0.5 ? -0.3 : 0.3)); c.globalAlpha = 1;
  shapeAt(c, who, k * (3.6 + pulse), luma(b) > 0.08 ? b : shade(a, 0.3)); shapeAt(c, who, k * (3 + pulse), shade(a, -0.3)); shapeAt(c, who, k * (2.5 + pulse), "#f4f5f2", 8);
  word(c, who, who.team.name.toUpperCase(), W / 2, H * 0.14, 150 * k, inkOn(a)); drawCrest(c, who.team, W / 2, H * 0.6, 330 * k);
}
