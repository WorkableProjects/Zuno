/**
 * What a holiday or a round of the playoffs brings to a station of NFL mode. Two halves: a scene behind everything (a moon and fog,
 * a string of lights, fireworks, brushed silver, spotlights on a trophy), and things that move through the picture the way that
 * station moves: round in rings, down on a slant, out of a fan, past at speed. Nine seasons on every station, no two alike.
 */
import type { Station } from "../networks/stations";
import type { ThemeId } from "../themes";
import { back, clamp, easeOut, type Ctx, type Kit } from "./covers";
import { lit, mark, put } from "./netfx";

const TAU = Math.PI * 2;
type Season = Exclude<ThemeId, "regular">;
/** Six colours a season paints with. A station that works in colours of its own takes these instead. */
export const SEASON_INK: Record<Season, readonly string[]> = {
  halloween: ["#F07A14", "#6B2FA0", "#1B1024", "#A7D129", "#C9470B", "#3B1A57"],
  thanksgiving: ["#C0561F", "#D9A441", "#7A2E17", "#E8C98A", "#8E4720", "#5F6B2B"],
  christmas: ["#C4202E", "#1F7A46", "#F3EBD3", "#E9C767", "#8E1420", "#0F4A2C"],
  stpatricks: ["#1E8A45", "#E8C25A", "#0B4B2A", "#7CC46B", "#137038", "#F4F8F0"],
  july4: ["#C4232F", "#F5F7FC", "#1F3FA0", "#E9505A", "#FFFFFF", "#101F4A"],
  wildcard: ["#D7DBD6", "#5C635F", "#F4F5F1", "#2A2F2C", "#9AA19C", "#B9BFBA"],
  divisional: ["#C9CFD6", "#33506E", "#EEF2F6", "#141A22", "#7F93A8", "#5B7FA6"],
  conference: ["#D8A07C", "#7A3F26", "#F3D9C6", "#2A1A13", "#B26B45", "#9CC0D3"],
  bowl: ["#F2D27C", "#FFFFFF", "#A98434", "#17120A", "#DfE4EA", "#C99B3A"],
};
export const inkOf = (k: Kit, own: readonly string[]): readonly string[] => (k.theme && k.theme !== "regular" ? (k.theme === "conference" ? [k.p.trim, k.p.trim2, "#FFFFFF", k.p.ink, k.p.flag, k.p.trim] : SEASON_INK[k.theme]) : own);

/** Where the `i`th of `n` things is after `t` seconds: x and y in the picture, its turn, its size, and how much of it can be seen. */
type Place = (i: number, n: number, t: number, k: Kit) => [number, number, number, number, number];
const loop = (x: number) => ((x % 1) + 1) % 1;
const PLACE: Record<Station, Place> = {
  // Up through the picture on a slant, like emotes; along two rails; and round and round over the fire.
  tw: (i, _n, t, k) => { const u = loop(k.r[i] + t * (0.18 + 0.2 * k.r[i + 40])); return [k.w * (k.r[i + 80] * 1.2 - 0.05) + u * k.w * 0.12, k.h * (1.1 - 1.25 * u), 0.2 * Math.sin(t * 3 + i), 0.75 + 0.6 * k.r[i + 40], 1]; },
  sc: (i, n, t, k) => { const row = i % 2, u = loop(i / n + t * 0.07 * (row ? -1 : 1)); return [u * k.w * 1.1 - k.w * 0.05, k.h * (row ? 0.9 : 0.1), 0, 0.85, 1]; },
  colossus: (i, n, t, k) => { const u = loop(k.r[i] + t * 0.12), a = (i / n) * TAU * 4 + t * 0.8, w = 0.16 + 0.42 * u; return [k.w / 2 + Math.cos(a) * w * k.w, k.h * (1.05 - 1.15 * u), a, 0.5 + u * 0.8, Math.min(1, u * 5, (1 - u) * 4)]; },
  cbs: (i, n, t, k) => { const lane = i % 3, a = (i / n) * TAU * 3 + t * (lane % 2 ? -0.5 : 0.42), r = k.h * (0.36 + lane * 0.17) * easeOut(t / 0.7); return [k.w / 2 + Math.cos(a) * r * 1.35, k.h / 2 + Math.sin(a) * r, a, 1, clamp(t / 0.3)]; },
  fox: (i, _n, t, k) => { const u = loop(k.r[i] + t * (0.32 + 0.3 * k.r[i + 40])); return [k.w * (k.r[i + 80] * 1.4 + 0.1) - u * k.w * 0.4, u * k.h * 1.25 - k.h * 0.12, t * 5 * (k.r[i] - 0.5), 1.15, 1]; },
  nbc: (i, n, t, k) => { const u = loop(k.r[i] + t * 0.2), a = -Math.PI / 2 + ((i % 9) / 8 - 0.5) * 2.5; return [k.w / 2 + Math.cos(a) * u * k.w * 0.62, k.h * 1.05 + Math.sin(a) * u * k.h * 1.1, a + Math.PI / 2 + n * 0, 0.5 + u, Math.min(1, u * 5, (1 - u) * 4)]; },
  // Out of the deep along the two walls, small in the middle and large as they pass.
  d3: (i, _n, t, k) => { const u = loop(k.r[i] + t * (0.16 + 0.14 * k.r[i + 40])), z = u * u, s = i % 2 ? 1 : -1; return [k.w / 2 + s * k.w * (0.07 + 0.6 * z), k.h * (0.5 + (k.r[i + 80] - 0.5) * (0.25 + 1.5 * z)), t * (k.r[i] - 0.5) * 2, 0.25 + 1.5 * z, Math.min(1, u * 5)]; },
  tnf: (i, _n, t, k) => { const u = loop(k.r[i] + t * (0.5 + 0.9 * k.r[i + 40])); return [u * k.w * 1.3 - k.w * 0.15, k.h * k.r[i + 80], 0.2, 0.7 + 0.5 * k.r[i + 40], 1]; },
  espn: (i, n, t, k) => { const row = i % 4, u = loop((i / n) * 1.0 + Math.floor(t * 10) / 10 * 0.12 * (row % 2 ? -1 : 1)); return [u * k.w * 1.1 - k.w * 0.05, k.h * [0.08, 0.2, 0.8, 0.92][row], 0, 0.8, Math.floor(t * 10 + i) % 9 ? 1 : 0.35]; },
  nfln: (i, n, t, k) => { const u = loop(i / n + t * 0.24), a = i * 2.4; return [k.w / 2 + Math.cos(a) * u * k.w * 0.66, k.h / 2 + Math.sin(a) * u * k.h * 0.75, a, 0.3 + u * 1.2, Math.min(1, u * 4)]; },
  netflix: (i, n, t, k) => { const x = (i + 0.5) / n, drop = easeOut((t - Math.abs(x - 0.5)) / 0.9); return [x * k.w, k.h * (0.06 + 0.24 * k.r[i]) * drop + (i % 2 ? k.h * 0.62 : 0), Math.sin(t * 1.1 + i) * 0.22, 0.95, drop]; },
  hs: (i, n, t, k) => { const across = 14, x = (i % across) + 0.5, y = Math.floor(i / across) + 0.5; return [(x / across) * k.w, (y / Math.ceil(n / across)) * k.h, 0, 0.8, (Math.floor(t * 6) + i) % 3 ? 0.25 : 1]; },
  college: (i, _n, t, k) => { const u = loop(k.r[i] + t * 0.22), lane = k.r[i + 80]; return [lane * k.w + Math.sin(t * 2 + i) * 30, u * k.h * 1.2 - k.h * 0.1, Math.sin(t * 3 + i) * 0.7, 0.95, 1]; },
  yt: (i, _n, t, k) => { const life = 1.7, s = t + k.r[i] * life, u = (s % life) / life, turn = Math.floor(s / life); return [k.w * k.r[(i + turn * 37) % 390], k.h * k.r[(i + turn * 53 + 90) % 390], (k.r[i] - 0.5) * 0.6, back(clamp(u * 5)) * (u > 0.85 ? (1 - u) / 0.15 : 1) * 1.05, 1]; },
};

const poly = (c: Ctx, pts: Array<[number, number]>) => { c.beginPath(); for (const [x, y] of pts) c.lineTo(x, y); c.closePath(); };
const glow = (c: Ctx, x: number, y: number, r: number, color: string, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "transparent"); const was = c.globalAlpha; c.globalAlpha = was * a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = was; };
const pumpkin = (c: Ctx, s: number, flick: number) => {
  c.fillStyle = "#4E6B2B"; c.fillRect(-s * 0.06, -s * 0.62, s * 0.13, s * 0.22);
  for (const [x, w, color] of [[-0.3, 0.3, "#C9560F"], [0.3, 0.3, "#C9560F"], [0, 0.36, "#F07A14"]] as const) { c.beginPath(); c.ellipse(x * s, 0, w * s, s * 0.44, 0, 0, TAU); c.fillStyle = color; c.fill(); }
  c.fillStyle = flick > 0.5 ? "#FFE07A" : "#FFC23C"; poly(c, [[-0.32 * s, -0.04 * s], [-0.1 * s, -0.04 * s], [-0.2 * s, -0.24 * s]]); c.fill(); poly(c, [[0.32 * s, -0.04 * s], [0.1 * s, -0.04 * s], [0.2 * s, -0.24 * s]]); c.fill();
  poly(c, [[-0.36 * s, 0.1 * s], [-0.12 * s, 0.16 * s], [0, 0.1 * s], [0.12 * s, 0.16 * s], [0.36 * s, 0.1 * s], [0.18 * s, 0.32 * s], [0, 0.24 * s], [-0.18 * s, 0.32 * s]]); c.fill();
};
const metal = (c: Ctx, s: number, a: string, b: string) => { const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, a); g.addColorStop(0.45, b); g.addColorStop(0.55, "#fff"); g.addColorStop(1, b); return g; };
const starAt = (c: Ctx, r: number) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - TAU / 4, q = i % 2 ? r * 0.42 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
const ball = (c: Ctx, s: number, skin: string | CanvasGradient, lace: string) => { c.beginPath(); c.moveTo(-s, 0); c.bezierCurveTo(-s * 0.5, -s * 0.8, s * 0.5, -s * 0.8, s, 0); c.bezierCurveTo(s * 0.5, s * 0.8, -s * 0.5, s * 0.8, -s, 0); c.closePath(); c.fillStyle = skin; c.fill(); c.fillStyle = lace; c.fillRect(-s * 0.36, -s * 0.05, s * 0.72, s * 0.1); for (let i = -1; i < 2; i++) c.fillRect(i * s * 0.22 - s * 0.03, -s * 0.17, s * 0.06, s * 0.34); };

/** One of the season's things, around 0, 0. */
const THING: Record<Season, (c: Ctx, k: Kit, s: number, i: number, t: number) => void> = {
  halloween: (c, k, s, i, t) => { if (i % 4 === 0) return pumpkin(c, s * 0.95, k.r[(i + Math.floor(t * 9)) % 390]); c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 11 + i))); mark(c, k, s * 1.5, i % 3 ? "#0B0610" : "#3B1A57"); },
  thanksgiving: (c, k, s, i, t) => { c.scale(0.35 + 0.65 * Math.abs(Math.cos(t * 2.4 + i)), 1); mark(c, k, s * 1.3, SEASON_INK.thanksgiving[i % 6]); },
  christmas: (c, k, s, i) => {
    if (i % 3) return mark(c, k, s * (i % 2 ? 1.1 : 0.7), i % 2 ? "#FFFFFF" : "#DCEAF2");
    c.fillStyle = "#E9C767"; c.fillRect(-s * 0.09, -s * 0.5, s * 0.18, s * 0.16); c.beginPath(); c.arc(0, 0, s * 0.38, 0, TAU); c.fillStyle = SEASON_INK.christmas[i % 2 ? 1 : 0]; c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(-s * 0.13, -s * 0.13, s * 0.09, 0, TAU); c.fill(); c.fillStyle = "#E9C767"; c.fillRect(-s * 0.36, -s * 0.05, s * 0.72, s * 0.09);
  },
  stpatricks: (c, k, s, i, t) => { if (i % 3 === 0) { c.scale(Math.cos(t * 4 + i), 1); c.beginPath(); c.arc(0, 0, s * 0.36, 0, TAU); c.fillStyle = "#C99B3A"; c.fill(); c.beginPath(); c.arc(0, 0, s * 0.28, 0, TAU); c.fillStyle = "#F2D06B"; c.fill(); mark(c, k, s * 0.36, "#A97B22"); } else mark(c, k, s * 1.3, SEASON_INK.stpatricks[i % 2 ? 0 : 3]); },
  july4: (c, _k, s, i) => { starAt(c, s * 0.5); c.fillStyle = SEASON_INK.july4[i % 3]; c.fill(); },
  wildcard: (c, _k, s, i) => { poly(c, [[-s * 0.7, s * 0.1], [s * 0.1, -s * 0.24], [s * 0.72, -s * 0.1], [-s * 0.1, s * 0.26]]); c.fillStyle = metal(c, s, "#5C635F", i % 2 ? "#D7DBD6" : "#8A918C"); c.fill(); },
  divisional: (c, _k, s, i) => { poly(c, [[0, -s * 0.62], [s * 0.3, 0], [0, s * 0.62], [-s * 0.3, 0]]); c.fillStyle = metal(c, s, "#33506E", i % 2 ? "#C9CFD6" : "#7F93A8"); c.fill(); },
  conference: (c, k, s) => { starAt(c, s * 0.56); c.fillStyle = metal(c, s, k.p.trim2, k.p.trim); c.fill(); starAt(c, s * 0.3); c.fillStyle = k.p.ink; c.fill(); },
  bowl: (c, _k, s, i, t) => { if (i % 5 === 0) return ball(c, s * 0.62, metal(c, s, "#8D97A1", "#E4E9EE"), "#5C6670"); c.scale(Math.cos(t * 6 + i * 2), 1); c.fillStyle = ["#F2D27C", "#FFFFFF", "#C9D0D8", "#C99B3A"][i % 4]; c.fillRect(-s * 0.13, -s * 0.28, s * 0.26, s * 0.56); },
};
const HOW_MANY: Record<Season, number> = { halloween: 20, thanksgiving: 34, christmas: 44, stpatricks: 32, july4: 26, wildcard: 26, divisional: 26, conference: 24, bowl: 64 };

/** The scene behind: light, weather and decoration. `side` turns it round for every other station. */
const SCENE: Record<Season, (c: Ctx, k: Kit, t: number, side: number) => void> = {
  halloween: (c, k, t, side) => {
    const x = k.w * (side > 0 ? 0.8 : 0.2), y = k.h * 0.24; glow(c, x, y, k.h * 0.6, "#F4C46A", 0.5); c.beginPath(); c.arc(x, y, k.h * 0.14, 0, TAU); c.fillStyle = "#F6DFA6"; c.fill(); c.fillStyle = "rgba(150,110,50,.25)"; for (const [a, b, r] of [[-0.04, -0.03, 0.03], [0.05, 0.02, 0.024], [-0.01, 0.06, 0.02]]) { c.beginPath(); c.arc(x + a * k.h, y + b * k.h, r * k.h, 0, TAU); c.fill(); }
    for (let i = 0; i < 9; i++) glow(c, loop(k.r[i] + side * t * 0.05) * k.w * 1.3 - k.w * 0.15, k.h * (0.84 + 0.16 * k.r[i + 9]), k.h * (0.24 + 0.16 * k.r[i + 18]), "#B79BD0", 0.42);
  },
  thanksgiving: (c, k, t, side) => { lit(c, () => { for (let i = 0; i < 6; i++) { c.save(); c.translate(side > 0 ? 0 : k.w, -k.h * 0.1); c.rotate(side * (0.16 + i * 0.17 + Math.sin(t * 0.6 + i) * 0.03)); c.fillStyle = "rgba(255,190,90,.17)"; c.fillRect(side > 0 ? 0 : -k.w * 1.5, 0, k.w * 1.5, k.h * (0.05 + 0.05 * k.r[i])); c.restore(); } }); glow(c, side > 0 ? 0 : k.w, 0, k.h * 0.8, "#FFC56B", 0.5); },
  christmas: (c, k, t, side) => {
    for (let r = 0; r < 2; r++) { const n = 15, y0 = k.h * (r ? 0.985 : 0.015), sag = k.h * (r ? -0.07 : 0.08); c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo((i / 60) * k.w, y0 + sag * Math.abs(Math.sin((i / 60) * Math.PI * 4))); c.strokeStyle = "#0F4A2C"; c.lineWidth = 9; c.stroke(); for (let i = 0; i <= n; i++) { const x = (i / n) * k.w, y = y0 + sag * Math.abs(Math.sin((i / n) * Math.PI * 4)), on = (Math.floor(t * 3) + i * side + 90) % 3 !== 0, color = ["#FF4B55", "#FFD25A", "#5AD18A", "#6FB6FF"][i % 4]; if (on) glow(c, x, y, k.h * 0.075, color, 0.85); c.beginPath(); c.ellipse(x, y + (r ? -9 : 9), 7, 12, 0, 0, TAU); c.fillStyle = on ? color : "#4A5650"; c.fill(); } }
  },
  stpatricks: (c, k, t, side) => { const x = k.w * (side > 0 ? 0.1 : 0.9), y = k.h * 1.12, u = easeOut(t / 1.1); ["#E4483B", "#F08A2C", "#F2D04A", "#3FA85B", "#3B78C9", "#7A4FB0"].forEach((color, i) => { c.beginPath(); c.arc(x + side * k.w * 0.42, y, k.h * (1.05 - i * 0.045), Math.PI + (side > 0 ? 0 : Math.PI * (1 - u)), Math.PI + (side > 0 ? Math.PI * u : Math.PI)); c.lineWidth = k.h * 0.046; c.strokeStyle = color; const was = c.globalAlpha; c.globalAlpha = was * 0.62; c.stroke(); c.globalAlpha = was; }); },
  july4: (c, k, t, side) => {
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#F5F7FC" : "#C4232F"; const h = k.h * 0.017; c.fillRect(0, i * h, k.w, h); c.fillRect(0, k.h - (i + 1) * h, k.w, h); }
    lit(c, () => { for (let i = 0; i < 7; i++) { const s = t + k.r[i] * 1.6, u = (s % 1.6) / 1.6, n = Math.floor(s / 1.6), x = k.w * (0.08 + 0.84 * k.r[(i * 7 + n * 11) % 390]), y = k.h * (0.16 + 0.34 * k.r[(i * 5 + n * 17) % 390]), color = ["#FF5A64", "#FFFFFF", "#6F93FF", "#FFD25A"][(i + n) % 4]; const was = c.globalAlpha; c.globalAlpha = was * (1 - u); c.strokeStyle = color; c.lineWidth = 4 * (1 - u) + 1; for (let j = 0; j < 22; j++) { const a = (j / 22) * TAU + side * 0.1, d = k.h * 0.24 * easeOut(u * 1.3); c.beginPath(); c.moveTo(x + Math.cos(a) * d * 0.55, y + Math.sin(a) * d * 0.55 + u * u * 34); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d + u * u * 46); c.stroke(); } c.globalAlpha = was; } });
  },
  wildcard: (c, k, t, side) => { rails(c, k, t, side, "#2A2F2C", "#D7DBD6", 0.05); },
  divisional: (c, k, t, side) => { rails(c, k, t, side, "#141A22", "#9FB4CA", 0.07); lit(c, () => { for (const s of [-1, 1]) { c.save(); c.translate(k.w / 2 + s * k.w * 0.5, k.h); c.rotate(s * (-0.5 + 0.12 * Math.sin(t * 1.2))); const g = c.createLinearGradient(0, 0, 0, -k.h * 1.4); g.addColorStop(0, "rgba(160,195,235,.6)"); g.addColorStop(1, "transparent"); c.fillStyle = g; poly(c, [[-10, 0], [10, 0], [k.w * 0.09, -k.h * 1.4], [-k.w * 0.09, -k.h * 1.4]]); c.fill(); c.restore(); } }); },
  conference: (c, k, t, side) => { rails(c, k, t, side, k.p.ink, k.p.trim, 0.09); glow(c, k.w / 2, k.h * 1.05, k.h * 0.8, k.p.trim, 0.5); for (let i = 0; i < 9; i++) put(c, k.w * ((i + 0.5) / 9), k.h * 0.045, 0, 1, () => { starAt(c, k.h * 0.022); c.fillStyle = k.p.ink; c.fill(); }); },
  bowl: (c, k, t, side) => {
    lit(c, () => { for (let i = 0; i < 9; i++) { c.save(); c.translate(k.w * (i / 8), k.h * 1.05); c.rotate(side * Math.sin(t * 0.9 + i * 1.3) * 0.42); const g = c.createLinearGradient(0, 0, 0, -k.h * 1.5); g.addColorStop(0, i % 2 ? "rgba(242,210,124,.55)" : "rgba(255,255,255,.5)"); g.addColorStop(1, "transparent"); c.fillStyle = g; poly(c, [[-8, 0], [8, 0], [k.w * 0.06, -k.h * 1.5], [-k.w * 0.06, -k.h * 1.5]]); c.fill(); c.restore(); } });
    rails(c, k, t, side, "#17120A", "#F2D27C", 0.06);
    // Glints, like a crowd full of cameras.
    lit(c, () => { for (let i = 0; i < 26; i++) { const s = loop(k.r[i + 200] + t * 0.8), a = Math.max(0, 1 - Math.abs(s - 0.5) * 7), x = k.w * k.r[(i + Math.floor(t * 0.8 + k.r[i + 200]) * 31) % 390], y = k.h * (0.08 + 0.5 * k.r[(i + 77) % 390]); if (!a) continue; const was = c.globalAlpha; c.globalAlpha = was * a; c.fillStyle = "#fff"; c.fillRect(x - 24 * a, y - 1.5, 48 * a, 3); c.fillRect(x - 1.5, y - 24 * a, 3, 48 * a); c.globalAlpha = was; } });
  },
};
/** Brushed metal along the top and the bottom, with a light running down it. */
function rails(c: Ctx, k: Kit, t: number, side: number, dark: string, bright: string, tall: number) {
  const h = k.h * tall, x = loop(t * 0.45) * k.w * 1.6 - k.w * 0.3;
  for (const y of [0, k.h - h]) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, bright); g.addColorStop(0.45, dark); g.addColorStop(1, bright); c.fillStyle = g; c.fillRect(0, y, k.w, h); const s = c.createLinearGradient(x - 160, 0, x + 160, 0); s.addColorStop(0, "transparent"); s.addColorStop(0.5, "rgba(255,255,255,.85)"); s.addColorStop(1, "transparent"); c.fillStyle = s; c.fillRect(x - 160, y, 320, h); }
  void side;
}
const SIDE: Record<Station, number> = { tw: -1, sc: 1, colossus: 1, d3: 1, cbs: 1, fox: -1, nbc: 1, tnf: -1, espn: 1, nfln: -1, netflix: 1, yt: -1, hs: 1, college: -1 };

/** The whole season at `a` strength. `front` leaves the scene out: only the things that move, over a picture people want to see. */
export function drawSeason(st: Station, c: Ctx, k: Kit, t: number, a: number, front = false) {
  const id = k.theme;
  if (!id || id === "regular" || a <= 0) return;
  c.save(); c.globalAlpha = a;
  if (!front) SCENE[id](c, k, Math.max(0, t), SIDE[st]);
  const n = Math.round(HOW_MANY[id] * (front ? 0.45 : 1) * (st === "netflix" ? 0.6 : 1)), size = k.h * 0.1;
  for (let i = 0; i < n; i++) { const [x, y, turn, s, see] = PLACE[st](i, n, Math.max(0.01, t), k); if (see <= 0 || s <= 0) continue; c.globalAlpha = a * see; put(c, x, y, turn, s * (0.7 + 0.6 * k.r[i + 150]), () => THING[id](c, k, size, i, t)); }
  c.restore();
}
