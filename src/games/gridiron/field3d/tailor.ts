/**
 * Clothes for somebody who does not play. They are not painted on the player underneath but cut: a body of cloth is described by
 * how far any place is from it, and a skin is drawn round that. So a sleeve runs into a shoulder without a seam showing, a vest
 * has real armholes, a zip that is down opens on what is worn beneath, and every edge is clean.
 * Places are on the model as it stands, arms straight out; the weights tie each to the bones that move it.
 */
import * as THREE from "three";
import { inShorts, type CoachLook } from "../gmCoachLook";
import { morph, type Shape } from "./bodyShape";

export type P3 = [number, number, number];
export type Far = (x: number, y: number, z: number) => number;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (a: number, b: number, v: number) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const join = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
const bump = (v: number, at: number, wide: number) => { const u = (v - at) / wide; return Math.exp(-u * u); };
type Rows = ReadonlyArray<readonly number[]>;
const along = (keys: Rows, v: number, c: number) => { if (v <= keys[0][0]) return keys[0][c]; let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < v) i++; const a = keys[i], b = keys[i + 1]; return mix(a[c], b[c], smooth(a[0], b[0], v)); };

export const ARM_Y = 1.343;
/** Height, half his width, half his depth, and how far forward the middle is: from the hem up to the neck. */
const HANGS: Rows = [[0.78, 0.196, 0.156, -0.02], [0.88, 0.19, 0.152, -0.018], [0.98, 0.182, 0.143, -0.014], [1.08, 0.171, 0.131, -0.006], [1.2, 0.166, 0.122, 0], [1.31, 0.166, 0.117, -0.004], [1.385, 0.15, 0.098, -0.012], [1.425, 0.112, 0.082, -0.014], [1.455, 0.078, 0.07, -0.012], [1.5, 0.062, 0.062, -0.012]];
/** The same tucked in: a little full over the belt, and in under it. */
const TUCKED: Rows = [[0.9, 0.14, 0.1, -0.014], [0.965, 0.15, 0.108, -0.014], [0.99, 0.166, 0.124, -0.012], [1.04, 0.172, 0.133, -0.008], ...HANGS.slice(4)];
/** How thick a sleeve is along the arm. */
const SLEEVE: Rows = [[0.12, 0.076], [0.2, 0.071], [0.26, 0.0655], [0.34, 0.059], [0.44, 0.0525], [0.54, 0.0475], [0.62, 0.043], [0.66, 0.0405], [0.72, 0.039]];
const LEG: Rows = [[0.03, 0.064], [0.12, 0.062], [0.3, 0.065], [0.48, 0.071], [0.62, 0.081], [0.76, 0.093], [0.88, 0.099]];
const SEAT: Rows = [[0.8, 0.166, 0.108, -0.014], [0.86, 0.168, 0.114, -0.016], [0.92, 0.16, 0.114, -0.016], [0.985, 0.155, 0.111, -0.014]];
const N = 2.35;
/** How far a place is from an upright body with these half widths. */
const oval = (x: number, z: number, w: number, d: number) => (Math.pow(Math.pow(Math.abs(x) / w, N) + Math.pow(Math.abs(z) / d, N), 1 / N) - 1) * Math.min(w, d);

/** What he wears, in the numbers it is cut by. */
export interface Cutting {
  look: CoachLook;
  /** How far the cloth stands off, the height of its hem, and how far along the arm it goes. */
  off: number; hem: number; sleeve: number;
  /** How low the neck is open, and how fast it widens; 9 when it is not. */
  open: number; wide: number;
  ribbed: boolean; quilt: number;
  /** What is worn beneath, and how far along the arm that goes. */
  under: Exclude<CoachLook["under"], "cut">; underSleeve: number;
  hooded: 0 | 1 | 2; shorts: boolean; legEnd: number;
}
const EASE = [-0.006, -0.003, 0, 0.007, 0.015];
const THICK: Partial<Record<CoachLook["top"], number>> = { jacket: 0.007, puffer: 0.017, hoodie: 0.007, ziphoodie: 0.007, vest: 0.01, windbreaker: 0.007, crew: 0.004, sweater: 0.002, suit: 0.004, longtee: -0.003, quarterzip: 0.001 };
const RIBBED = new Set<CoachLook["top"]>(["hoodie", "ziphoodie", "crew", "sweater", "jacket", "quarterzip"]);
export const FULL_ZIP = new Set<CoachLook["top"]>(["jacket", "vest", "ziphoodie", "puffer", "buttonup"]);
export function cutting(l: CoachLook): Cutting {
  const short = l.top === "polo" || l.top === "tee", own = l.top === "vest" ? 0.222 : short ? 0.385 : 0.702;
  const sleeve = l.top === "vest" ? own : { cut: own, long: 0.702, pushed: 0.545, three: 0.575, rolled: 0.53, short: 0.385, none: 0.232 }[l.sleeve];
  const under = l.under !== "cut" ? l.under : l.top === "vest" ? "long" : l.top === "suit" || l.top === "sweater" ? "collar" : "tee";
  const full = FULL_ZIP.has(l.top), low = { high: 9, mid: 1.36, low: 1.275, open: 1.2 }[l.zip];
  const open = l.top === "suit" ? 1.095 : l.collar === "vee" || (l.collar === "cut" && l.top === "sweater") ? 1.345 : l.top === "polo" ? Math.min(1.4, Math.max(1.3, low)) : full ? (l.zip === "open" ? 0.6 : low) : l.top === "quarterzip" || l.top === "windbreaker" ? Math.max(1.235, low) : 9;
  return {
    look: l, off: (THICK[l.top] ?? 0) + EASE[l.fit], sleeve, open, wide: l.top === "suit" ? 0.3 : full && l.zip === "open" ? 0.11 : l.collar === "vee" || l.top === "sweater" ? 0.62 : l.top === "polo" ? 0.42 : 0.46,
    hem: l.top === "suit" ? 0.785 : [0.925, 0.9, 0.875, 0.845, 0.81][l.topLong], ribbed: RIBBED.has(l.top), quilt: l.top === "puffer" ? 0.011 : l.top === "vest" ? 0.0065 : 0,
    under, underSleeve: under === "long" || under === "mock" || under === "hoodie" || (under === "collar" && l.top !== "polo") ? 0.706 : under === "tee" || under === "collar" ? 0.36 : 0,
    hooded: l.top === "hoodie" || l.top === "ziphoodie" ? 1 : under === "hoodie" ? 2 : 0, shorts: inShorts(l), legEnd: inShorts(l) ? [0.6, 0.575, 0.55, 0.52, 0.49][l.pantsFit] : l.pants === "joggers" ? 0.095 : 0.05,
  };
}
const bellyOf = (l: CoachLook, y: number) => 1 + ([-0.06, -0.025, 0.015, 0.06, 0.11][l.build] + (l.belly - 2) * 0.055) * bump(y, 1.07, 0.15);
/** The trunk of what he wears without its sleeves, `off` metres away from where it usually is. */
function trunk(c: Cutting, off: number, tucked: boolean): Far {
  const l = c.look, rows = tucked ? TUCKED : HANGS, broad = (l.shoulders - 2) * 0.007;
  return (x, y, z) => {
    const w = along(rows, y, 1) + off + broad * bump(y, 1.36, 0.09), d = along(rows, y, 2) + off, u = z - along(rows, y, 3);
    return oval(x, u, w, u > 0 ? d * bellyOf(l, y) : d);
  };
}
const sleeveAt = (c: Cutting, s: number, off: number) => along(SLEEVE, s, 1) + off + (c.look.shoulders - 2) * 0.004 * bump(s, 0.2, 0.09);

/** The top he wears, as a distance. */
export function topOf(c: Cutting): Far {
  const l = c.look, tucked = l.tuck && l.top !== "suit", body = trunk(c, c.off, tucked), { sleeve, off, hem, quilt, ribbed } = c, pushed = l.sleeve === "pushed" && l.top !== "vest", rolled = l.sleeve === "rolled" && l.top !== "vest", bare = sleeve < 0.25;
  const short = sleeve < 0.42, end = tucked ? 0.95 : hem;
  return (x, y, z) => {
    const s = Math.abs(x), v = Math.atan2(z, y - ARM_Y), a = Math.atan2(x, z);
    // Cloth is not a pipe: it hangs in soft folds, more of them lower down and where an arm or a waist bends.
    let d = body(x, y, z) - 0.0035 * Math.sin(a * 9 + y * 17) * smooth(1.25, 1.02, y) * (ribbed || quilt ? 0.7 : 1) - 0.003 * Math.sin(y * 78 + a * 2) * bump(y, 1.02, 0.07);
    if (quilt) d -= quilt * (Math.sqrt(Math.abs(Math.sin((y - 0.9) * Math.PI / (quilt > 0.01 ? 0.062 : 0.05)))) - 0.4) * smooth(1.43, 1.38, y);
    if (tucked) d -= 0.004 * Math.sin(a * 13 + 1) * bump(y, 1.0, 0.03);
    if (ribbed && !tucked) d += 0.005 * smooth(end + 0.052, end + 0.036, y);
    if (!bare) {
      let r = sleeveAt(c, s, off * (s > 0.6 ? 0.75 : 1)) + 0.0028 * Math.sin(s * 88 + v * 1.7) * bump(s, 0.47, 0.075) + 0.002 * Math.sin(s * 120 - v * 2) * bump(s, 0.63, 0.04);
      if (short) r += 0.006 * smooth(0.26, 0.385, s);
      if (ribbed && !pushed && !rolled && sleeve > 0.6) r -= 0.0045 * smooth(sleeve - 0.04, sleeve - 0.03, s);
      if (pushed) r += 0.006 * bump(s, sleeve - 0.05, 0.06) + 0.0045 * Math.sin((sleeve - s) * 165 + v) * smooth(sleeve - 0.17, sleeve - 0.1, s) - 0.006 * smooth(sleeve - 0.02, sleeve, s);
      if (rolled) r += 0.0065 * smooth(sleeve - 0.05, sleeve - 0.043, s);
      if (quilt) r += quilt * 0.8 * (Math.sqrt(Math.abs(Math.sin((s - 0.2) * Math.PI / 0.062))) - 0.4) * smooth(0.2, 0.26, s) * smooth(0.7, 0.66, s);
      const arm = Math.max(Math.hypot(y - ARM_Y + 0.004 * smooth(0.2, 0.34, s), z * 1.02) - r, s - sleeve, 0.1 - s);
      d = join(d, arm, 0.035);
    } else d = Math.max(d, s - sleeve + 0.13 * Math.pow(Math.max(0, 1.36 - y) / 0.13, 2) * step(1.23, y) - (y > 1.36 ? (y - 1.36) * 0.4 : 0) );
    d = Math.max(d, end - y, y - 1.456 - 0.1 * Math.min(0, z));
    // The neck, and as far down as it is undone.
    if (c.open < 9 && z > -0.02) d = Math.max(d, -Math.max(s - Math.max(0, y - c.open) * c.wide - (c.open < 0.7 ? 0.008 : 0), (c.open - y) * 0.7, 0.03 - z));
    return d;
  };
}
const step = (a: number, v: number) => (v >= a ? 1 : 0);
/** What is under it. Only as much as can be seen: the front of the neck, a tail, and sleeves that are longer than the ones above. */
export function underOf(c: Cutting): Far | null {
  if (c.under === "none") return null;
  const l = c.look, body = trunk(c, Math.min(0.002, c.off) - 0.009, true), arms = c.underSleeve > c.sleeve + 0.01, high = c.under === "mock" ? 1.5 : 1.462, loose = c.under === "hoodie" ? 0.004 : c.under === "collar" ? -0.002 : -0.0065;
  return (x, y, z) => {
    const s = Math.abs(x);
    let d = body(x, y, z);
    if (arms) {
      const v = Math.atan2(z, y - ARM_Y), r = sleeveAt(c, s, loose) - (c.sleeve > 0.3 ? 0.006 * smooth(c.sleeve + 0.01, c.sleeve - 0.04, s) + 0.002 : 0) + 0.0025 * Math.sin(s * 88 + v * 1.7) * bump(s, 0.47, 0.075) - (c.under === "hoodie" ? 0.0045 * smooth(0.665, 0.675, s) : 0);
      d = join(d, Math.max(Math.hypot(y - ARM_Y, z * 1.02) - r, s - c.underSleeve, 0.1 - s), 0.03);
    }
    return Math.max(d, 0.955 - y, y - high - 0.1 * Math.min(0, z)) + (l.top === "suit" ? 0.002 : 0);
  };
}
/** His own chest, for a neck that is open with nothing under it. */
export const chestOf = (c: Cutting): Far => trunk(c, Math.min(0, c.off) - 0.016, true);
/** A hood lying on his back. */
export function hoodDown(c: Cutting): Far {
  const out = c.hooded === 2 ? 0.012 : 0.002;
  return (x, y, z) => {
    const a = Math.atan2(x, z + 0.012), f = Math.cos(a), at = 1.449 - 0.034 * smooth(0.2, 1, f) - 0.012 * smooth(-0.2, -1, f), rr = 0.083 + out + 0.012 * smooth(0, -1, f), ring = Math.hypot(Math.hypot(x, z + 0.012) - rr, (y - at) * 0.8) - 0.0195 - 0.006 * smooth(0.3, -0.8, f);
    const bag = (Math.hypot(x / 0.108, (y - 1.392) / 0.082, (z + 0.126 + out) / 0.05) - 1) * 0.05;
    return join(ring + (Math.abs(a) < 0.24 ? 0.03 * (0.24 - Math.abs(a)) / 0.24 : 0), bag, 0.03) - 0.0012 * Math.sin(x * 70 + y * 40);
  };
}
/** A hood that is up: open in front of his face, down to his shoulders behind. */
export function hoodUp(high: boolean): Far {
  const up = high ? 0.012 : 0;
  return (x, y, z) => {
    const shell = (Math.hypot(x / 0.118, (y - 1.62) / (0.142 + up), (z + 0.022) / 0.134) - 1) * 0.118, low = Math.max(Math.hypot(x / 1.06, z + 0.02) - 0.094 - 0.02 * smooth(1.5, 1.43, y), 1.425 - y, y - 1.6), d = join(shell, low, 0.03) + 0.0015 * Math.sin(x * 60 + y * 50);
    const mouth = Math.max((Math.hypot(x / 0.081, (y - 1.592) / (0.112 + up)) - 1) * 0.081, 0.012 - z);
    return Math.max(d, -(d + 0.011), -mouth);
  };
}
/** Trousers that hang, or stop above the knee. */
export function pantsOf(c: Cutting): Far {
  const l = c.look, k = l.pants, off = [-0.011, -0.006, 0, 0.007, 0.016][l.pantsFit] + (k === "cargo" ? 0.006 : k === "jeans" ? -0.002 : c.shorts ? 0.01 : 0), jog = k === "joggers", crease = k === "slacks" || l.top === "suit", end = c.legEnd;
  return (x, y, z) => {
    const s = Math.abs(x), lx = s - 0.104, lz = z + 0.013, v = Math.atan2(lx, lz);
    let r = along(LEG, y, 1) + off * smooth(0.95, 0.7, y) + 0.0013 * Math.sin(y * 60 + v * 1.4) * bump(y, 0.47, 0.06) + 0.0025 * Math.sin(y * 92 + v * 2) * bump(y, 0.13, 0.05);
    if (jog) r += -0.012 * smooth(0.3, 0.12, y) + (lz < 0 ? 0.008 : 0) * smooth(0.17, 0.12, y) + 0.006 * bump(y, 0.17, 0.04);
    else if (!c.shorts) r += (lz < 0 ? 0.015 : 0.006) * smooth(0.17, 0.09, y);
    if (c.shorts) r += 0.008 * smooth(0.72, 0.52, y);
    if (crease) r += 0.0035 * Math.exp(-Math.pow(v / 0.16, 2)) * smooth(0.95, 0.85, y);
    if (k === "cargo") r += 0.009 * smooth(0.055, 0.045, Math.abs(y - 0.63)) * smooth(0.75, 0.6, Math.abs(v - 1.57));
    let d = Math.max(Math.hypot(lx, lz) - r, end - y, y - 0.93);
    const w = along(SEAT, y, 1), e = along(SEAT, y, 2), u = z - along(SEAT, y, 3);
    d = join(d, Math.max(oval(x, u, w, u > 0 ? e * (1 + (bellyOf(l, 1.07) - 1) * 0.4) : e), 0.835 + 0.1 * Math.max(0, 0.1 - s) - y, y - 0.985), 0.03);
    return d;
  };
}

/** Draws a skin round a body of cloth: one corner in every cell its edge runs through, moved on to the edge. */
export function skinRound(far: Far, box: readonly [number, number, number, number, number, number], cell: number): { pos: number[]; index: number[] } {
  const [x0, x1, y0, y1, z0, z1] = box, n = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((y1 - y0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1], [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), B = 4, sy = nx, sz = nx * ny;
  // Whole blocks that are far from the edge are not looked at twice.
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const mid = far(x0 + (i + 1.5) * cell, y0 + (j + 1.5) * cell, z0 + (k + 1.5) * cell), all = Math.abs(mid) < cell * 7;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) val[a + b * sy + c * sz] = all ? far(x0 + a * cell, y0 + b * cell, z0 + c * cell) : mid;
  }
  const at = new Int32Array(val.length).fill(-1), pos: number[] = [], index: number[] = [], e = cell * 0.2;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz;
    let m = 0;
    for (let q = 0; q < 8; q++) if (val[o + (q & 1) + ((q >> 1) & 1) * sy + (q >> 2) * sz] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let [x, y, z, c] = [0, 0, 0, 0];
    for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
      if (q & bit) continue;
      const r = q | bit, vq = val[o + (q & 1) + ((q >> 1) & 1) * sy + (q >> 2) * sz], vr = val[o + (r & 1) + ((r >> 1) & 1) * sy + (r >> 2) * sz];
      if (vq < 0 === vr < 0) continue;
      const t = vq / (vq - vr);
      x += (q & 1) + (bit === 1 ? t : 0); y += ((q >> 1) & 1) + (bit === 2 ? t : 0); z += (q >> 2) + (bit === 4 ? t : 0); c++;
    }
    x = x0 + (i + x / c) * cell; y = y0 + (j + y / c) * cell; z = z0 + (k + z / c) * cell;
    for (let turn = 0; turn < 2; turn++) {
      const d = far(x, y, z), gx = (far(x + e, y, z) - d) / e, gy = (far(x, y + e, z) - d) / e, gz = (far(x, y, z + e) - d) / e, g = gx * gx + gy * gy + gz * gz;
      if (g < 0.04) break;
      const go = Math.max(-cell * 0.6, Math.min(cell * 0.6, d / Math.sqrt(g))) / Math.sqrt(g);
      x -= gx * go; y -= gy * go; z -= gz * go;
    }
    at[o] = pos.length / 3;
    pos.push(x, y, z);
    // A wall between this cell and the three behind it, wherever the edge crosses their common side.
    const quad = (a: number, b: number, cc: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; if (flip) index.push(a, cc, b, a, d, cc); else index.push(a, b, cc, a, cc, d); };
    const here = val[o] < 0;
    if (j && k && here !== val[o + 1] < 0) quad(at[o], at[o - sy], at[o - sy - sz], at[o - sz], !here);
    if (i && k && here !== val[o + sy] < 0) quad(at[o], at[o - sz], at[o - 1 - sz], at[o - 1], !here);
    if (i && j && here !== val[o + sz] < 0) quad(at[o], at[o - 1], at[o - 1 - sy], at[o - sy], !here);
  }
  return { pos, index };
}

/** Which bones carry a place, and how much each. */
export function weigh(names: readonly string[]) {
  const at = Object.fromEntries(["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", ...["Left", "Right"].flatMap((s) => ["Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot"].map((b) => s + b))].map((b) => [b, Math.max(0, names.indexOf(b))])) as Record<string, number>;
  return (p: readonly number[], kind: "top" | "legs" | "head"): Array<[number, number]> => {
    const [x, y] = p, s = Math.abs(x), side = x >= 0 ? "Left" : "Right", out: Array<[number, number]> = [];
    if (kind === "legs") {
      const leg = smooth(0.965, 0.84, y) * (1 - 0.5 * smooth(0.035, 0, s)), shin = smooth(0.52, 0.42, y);
      return [[at.Hips, 1 - leg], [at[`${side}UpLeg`], leg * (1 - shin)], [at[`${side}Leg`], leg * shin]].filter((w) => w[1] > 0.001) as Array<[number, number]>;
    }
    if (kind === "head") { const h = smooth(1.45, 1.535, y), n = smooth(1.42, 1.46, y) * (1 - h); return [[at.Spine2, 1 - h - n], [at.Neck, n], [at.Head, h]].filter((w) => w[1] > 0.001) as Array<[number, number]>; }
    const arm = smooth(0.14, 0.262, s + (y - ARM_Y) * 0.25) * smooth(1.19, 1.285, y), fore = smooth(0.415, 0.51, s), collar = (1 - arm) * smooth(0.05, 0.15, s) * smooth(1.25, 1.38, y) * 0.8, rest = 1 - arm - collar;
    const a = smooth(0.985, 1.035, y), b = smooth(1.055, 1.13, y), c = smooth(1.16, 1.29, y);
    for (const w of [[at.Hips, rest * (1 - a)], [at.Spine, rest * a * (1 - b)], [at.Spine1, rest * b * (1 - c)], [at.Spine2, rest * c], [at[`${side}Shoulder`], collar], [at[`${side}Arm`], arm * (1 - fore)], [at[`${side}ForeArm`], arm * fore]] as Array<[number, number]>) if (w[1] > 0.001) out.push(w);
    if (out.length > 4) { out.sort((p1, p2) => p2[1] - p1[1]); out.length = 4; }
    const all = out.reduce((n, w) => n + w[1], 0);
    return out.map(([i, w]) => [i, w / all]);
  };
}
/** The skeleton moves the head like a head and the rest like the rest: what weight does to him goes on before. */
export function fill(form: Shape, p: P3, kind: "top" | "legs" | "head"): P3 {
  if (kind === "head" && p[1] > 1.5) return p;
  const q: P3 = [p[0], p[1], p[2]];
  morph(form, "body", p[0], p[1], p[2], q);
  if (kind === "head") { const u = smooth(1.42, 1.5, p[1]); for (let i = 0; i < 3; i++) q[i] = mix(q[i], p[i], u); }
  return q;
}

/** A place on his trunk: round from straight ahead, at a height, so far off the cloth. */
export function onTrunk(far: Far, u: number, y: number, off = 0): P3 {
  const c = Math.sin(u), f = Math.cos(u), mid = -0.01;
  let [a, b] = [0.02, 0.34];
  // From the outside in, to the first cloth there is.
  for (let r = b; r > a; r -= 0.012) if (far(c * r, y, mid + f * r) < 0) { a = r; b = r + 0.012; break; }
  for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (far(c * m, y, mid + f * m) < 0) a = m; else b = m; }
  return [c * (a + off), y, mid + f * (a + off)];
}
/** A place on a sleeve: so far along the arm, and round from the top (forward is positive). */
export function onSleeve(far: Far, s: number, v: number, side: 1 | -1, off = 0): P3 {
  const c = Math.cos(v), f = Math.sin(v);
  let [a, b] = [0.005, 0.13];
  for (let r = b; r > a; r -= 0.008) if (far(s * side, ARM_Y + c * r, f * r) < 0) { a = r; b = r + 0.008; break; }
  for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (far(s * side, ARM_Y + c * m, f * m) < 0) a = m; else b = m; }
  return [s * side, ARM_Y + c * (a + off), f * (a + off)];
}
/** Where a line from inside him first comes out into the air, so far off the cloth. */
export function onRay(far: Far, from: P3, to: P3, off = 0): P3 {
  const n = Math.hypot(...to) || 1, d: P3 = [to[0] / n, to[1] / n, to[2] / n], at = (r: number) => far(from[0] + d[0] * r, from[1] + d[1] * r, from[2] + d[2] * r);
  let [a, b] = [0, 0.3];
  for (let r = b; r > 0; r -= 0.012) if (at(r) < 0) { a = r; b = r + 0.012; break; }
  for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (at(m) < 0) a = m; else b = m; }
  return [from[0] + d[0] * (a + off), from[1] + d[1] * (a + off), from[2] + d[2] * (a + off)];
}
/** Straight ahead of a place across and up on his front (or behind it). */
export const onFront = (far: Far, x: number, y: number, off = 0, back = false): P3 => onRay(far, [x, y, -0.02], [0, 0, back ? -1 : 1], off);
/** A finished piece of cloth: corners tied to bones, light across it, and what it is part of, for the paint. */
export function sew(parts: Array<{ pos: number[]; index: number[]; part: number; kind: "top" | "legs" | "head" }>, names: readonly string[], form: Shape): THREE.BufferGeometry {
  const at = weigh(names), pos: number[] = [], rest: number[] = [], part: number[] = [], si: number[] = [], sw: number[] = [], index: number[] = [];
  for (const g of parts) {
    const from = pos.length / 3;
    for (let i = 0; i < g.pos.length; i += 3) {
      const p: P3 = [g.pos[i], g.pos[i + 1], g.pos[i + 2]], w = at(p, g.kind);
      pos.push(...fill(form, p, g.kind)); rest.push(...p); part.push(g.part);
      for (let k = 0; k < 4; k++) { si.push(w[k]?.[0] ?? 0); sw.push(w[k]?.[1] ?? 0); }
    }
    for (const i of g.index) index.push(from + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("rest", new THREE.Float32BufferAttribute(rest, 3)); g.setAttribute("part", new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
