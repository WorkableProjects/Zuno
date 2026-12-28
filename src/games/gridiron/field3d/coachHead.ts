/** A coach's head: the skull under his hair, his ears, the hair itself, brows, a beard with some length to it, and hats. */
import * as THREE from "three";
import { beardInk, dyeInk, clothInk, hairInk, type CoachLook } from "../gmCoachLook";
import { hashSeed, mulberry32 } from "../gmRandom";
import { ownHair } from "./coachDetail";
import { ball, sheet, type Pen } from "./coachPen";
import { skinAt } from "./head";
import type { P3 } from "./tailor";

const smooth = (a: number, b: number, v: number) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, u: number) => a + (b - a) * u, bump = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
/** His skull, round from straight ahead and down from the crown, both in radians. */
export function skull(round: number, down: number, off = 0): P3 {
  const [s, c, q] = [Math.sin(round), Math.cos(round), Math.sin(down)], n = 2.2, k = Math.pow(Math.abs(s) ** n + Math.abs(c) ** n, -1 / n) * Math.pow(Math.abs(q) ** n + Math.abs(Math.cos(down)) ** n, -1 / n);
  return [s * k * q * (0.0862 + off), 1.606 + Math.cos(down) * Math.pow(Math.abs(q) ** n + Math.abs(Math.cos(down)) ** n, -1 / n) * (0.118 + off), c * k * q * ((c > 0 ? 0.0955 : 0.0985) + off) - 0.003];
}
/** The angle from the crown at which it reaches a height. */
const downTo = (y: number) => { const r = (y - 1.606) / 0.118; let [a, b] = [0.02, 2.6]; for (let i = 0; i < 18; i++) { const m = (a + b) / 2, q = Math.cos(m) * Math.pow(Math.abs(Math.sin(m)) ** 2.2 + Math.abs(Math.cos(m)) ** 2.2, -1 / 2.2); if (q > r) a = m; else b = m; } return (a + b) / 2; };

const COVER = new Set<CoachLook["hat"]>(["cap", "beanie", "bucket", "dad", "snapback", "trucker", "backwards", "knit", "straw", "fedora", "flatcap"]);
export const isCovered = (l: CoachLook) => COVER.has(l.hat) || (l.hood === "up" && (l.top === "hoodie" || l.top === "ziphoodie" || l.under === "hoodie"));

/** Where his hair ends, going round: over the brow, up at the temples, down in front of the ear, over it, and low at the back. */
function hairEnds(l: CoachLook, a: number): number {
  const x = Math.abs(a), back = l.hairline - 1, temple = 0.004 + 0.0085 * Math.max(0, back), front = 1.6705 + 0.0058 * back;
  const top = front + temple * bump(x, 0.62, 0.2) * 1.5 - 0.004 * bump(x, 0, 0.25) * (back > 0 ? 1 : 0), side = mix(1.624, [1.622, 1.606, 1.594, 1.58, 1.566][l.sideburns], bump(x, 1.36, 0.14)), nape = 1.527;
  let y = mix(top, side, smooth(0.84, 1.12, x));
  y = mix(y, 1.628, smooth(1.5, 1.62, x) * (1 - smooth(1.8, 2.05, x)));
  return mix(y, nape, smooth(1.86, 2.35, x));
}
/** How much hair there is on a place on his head, and what its surface does: height off the skull, and light or dark. */
type Style = (a: number, d: number, p: P3) => [number, number];
function styleOf(l: CoachLook, r: () => number): Style | null {
  const full = 0.55 + l.volume * 0.225, s = l.part === "left" ? 1 : -1, id = r() * 50, streak = (v: number, n: number) => 0.5 + 0.5 * Math.sin(v * n + id + 1.7 * Math.sin(v * n * 0.37 + id * 2)), wave = (v: number, n: number) => Math.sin(v * n + id);
  const top = (p: P3) => smooth(1.665, 1.705, p[1]);
  switch (l.hair) {
    case "short": return (a, d) => [0.0065 + 0.004 * full * smooth(1.5, 0.6, d) + 0.0012 * wave(a * 3 + d * 5, 7), 0.82 + 0.3 * streak(a * 6 + d * 8, 5)];
    case "crew": return (a, d, p) => [0.003 + 0.0075 * full * top(p), 0.9 + 0.22 * streak(a * 9 + d * 13, 6)];
    case "side": case "comb": {
      const thin = l.hair === "comb" ? 0.45 : 1;
      return (_a, _d, p) => {
        const x = p[0] * s, on = top(p), at = x - 0.041, across = smooth(0.045, -0.06, x), g = Math.exp(-((at / 0.0035) ** 2)) * on * smooth(-0.07, -0.03, p[2]);
        return [Math.max(0.0015, 0.0058 + (0.013 * full * thin * on * (x < 0.041 ? mix(1, 0.55, across) : 0.35)) + 0.0014 * wave(p[2], 230) * on - 0.012 * g), (0.76 + 0.42 * streak(p[2] + p[0] * 0.16 * s, 260)) * (1 - 0.45 * g)];
      };
    }
    case "swept": case "slick": case "ponytail": {
      const wet = l.hair !== "swept";
      return (_a, _d, p) => { const on = top(p), lift = wet ? 0.35 : smooth(-0.09, 0.06, p[2]) * 1.1 + 0.25; return [0.0052 + 0.0135 * full * on * lift + 0.0013 * wave(p[0], 300) * on, (wet ? 0.66 : 0.76) + (wet ? 0.55 : 0.42) * streak(p[0] + p[2] * 0.05, 330) ** (wet ? 2 : 1)]; };
    }
    case "middle": return (_a, d, p) => { const x = Math.abs(p[0]), g = Math.exp(-((p[0] / 0.003) ** 2)) * top(p); return [0.009 + 0.012 * full * smooth(0.004, 0.03, x) * smooth(1.7, 0.7, d) - 0.007 * g, (0.76 + 0.42 * streak(p[2] - x * 0.25, 240)) * (1 - 0.4 * g)]; };
    case "messy": return (a, d, p) => [0.008 + 0.0145 * full * top(p) * (0.6 + 0.4 * wave(a * 2.3 + d * 7, 3.1) * wave(a * 5 - d * 9, 1.9)) + 0.003 * wave(a * 7 + d * 11, 3), 0.7 + 0.5 * streak(a * 5 + Math.sin(d * 9) * 1.4, 9)];
    case "spiky": return (_a, _d, p) => [0.005 + 0.007 * full * top(p), 0.72 + 0.3 * streak(p[0] + p[2], 260)];
    case "horseshoe": return (a, d) => [0.0072 * full + 0.0012 * wave(a * 9 + d * 3, 6), 0.8 + 0.34 * streak(a * 8 + d * 5, 7)];
    case "mullet": return (_a, _d, p) => [0.0062 + 0.011 * full * top(p) + 0.006 * smooth(-0.02, -0.09, p[2]) + 0.0013 * wave(p[0], 280), 0.76 + 0.42 * streak(p[0] + p[2] * 0.12, 280)];
    case "long": return (_a, d, p) => { const g = Math.exp(-((p[0] / 0.003) ** 2)) * top(p); return [0.011 + 0.007 * full * smooth(1.6, 0.6, d) - 0.006 * g, (0.74 + 0.42 * streak(p[2] * 0.8 + Math.abs(p[0]) * 0.3, 210)) * (1 - 0.35 * g)]; };
    case "curly": return () => [0.009, 0.62];
    default: return null;
  }
}
/** Cut hair: one piece that starts at nothing along the hairline, with hairs along it. */
export function hairOf(l: CoachLook, pen: Pen, fine: boolean): void {
  const covered = isCovered(l), hex = hairInk(l), base = new THREE.Color(hex), r = mulberry32(hashSeed("hair", l.hair, l.hairColor, l.heightIn)), gray = new THREE.Color("#CFCCC6");
  const salt = Math.min(1, l.hairGray * 0.24 + (l.age >= 2 && !l.like && l.hairColor < 6 && !l.hairHex ? 0.05 * (l.age - 1) : 0));
  const own = l.like?.hair ?? (["buzz", "fade", "waves", "afro", "rows", "locs", "bun", "flat"].includes(l.hair) ? l.hair : null);
  if (own && ownHair(own, pen, salt ? `#${base.clone().lerp(gray, salt * 0.8).getHexString()}` : hex, covered)) return;
  const style = styleOf(l, r);
  if (!style) return;
  const cols = fine ? 132 : 60, rows = fine ? 22 : 11, crown = l.hair === "horseshoe" ? 1.672 : 0, flat = covered ? 0.0062 : 1;
  const place = (u: number, v: number): [P3, number] => {
    const a = (u - 0.5) * Math.PI * 2, low = downTo(hairEnds(l, a)), high = crown ? downTo(crown + 0.006 * Math.cos(a * 3)) : 0.012, d = mix(low, high, crown ? v : v ** 0.9), p = skull(a, d), [h, k] = style(a, d, p), rim = smooth(0, 0.13, v) * (crown ? smooth(1, 0.8, v) : 1);
    if (crown && Math.abs(a) < 1.05) return [skull(a, d, -0.006), k];
    return [skull(a, d, 0.0012 + Math.min(flat, h) * (0.12 + 0.88 * rim) - 0.0045 * (1 - smooth(0, 0.05, v))), k * mix(0.86, 1, rim)];
  };
  const c = new THREE.Color();
  pen.add(sheet(rows, cols, (u, v) => place(u, v)[0], (u, v) => { const [p, k] = place(u, v), n = Math.abs(Math.sin(u * 7919.3 + Math.floor(v * 6) * 3.1)) , side = smooth(1.69, 1.62, p[1]); return c.copy(base).multiplyScalar(k).lerp(gray, Math.min(0.9, salt * (0.35 + 0.9 * n) * (0.65 + 0.8 * side))); }), hex);
  const cone = (from: P3, to: P3, wide: number, k: number) => { const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), n = d.length(); pen.add(new THREE.ConeGeometry(wide, n, 4, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), base.clone().multiplyScalar(k).lerp(gray, r() < salt ? 0.6 : 0)); };
  const loose = (n: number, each: (p: P3, a: number, d: number) => P3 | null, wide: number) => { for (let i = 0; i < (fine ? n : n / 3); i++) { const a = r() * Math.PI * 2 - Math.PI, low = downTo(hairEnds(l, a) + 0.004), d = Math.acos(1 - r() * (1 - Math.cos(low))), p = skull(a, d, 0.003); if (covered && p[1] > 1.648) continue; const to = each(p, a, d); if (to) cone(p, to, wide, 0.78 + r() * 0.5); } };
  if (l.hair === "spiky" && !covered) loose(330, (p) => { const k = 0.02 + 0.007 * l.volume, up = smooth(1.64, 1.7, p[1]); return [p[0] + (p[0] * 2.2 + (r() - 0.5) * 0.3) * k * (0.35 + up), p[1] + k * (0.25 + up), p[2] + (p[2] * 2.2 + 0.35 + (r() - 0.5) * 0.3) * k * (0.35 + 0.65 * up)]; }, 0.0058);
  if (l.hair === "messy") loose(150, (p) => [p[0] * 1.16 + (r() - 0.5) * 0.022, p[1] + 0.012 + r() * 0.01 * l.volume * 0.6, p[2] * 1.12 + (r() - 0.5) * 0.022], 0.0036);
  if (l.hair === "short" || l.hair === "crew") loose(300, (p, _a, d) => { const k = l.hair === "crew" ? 0.7 : 1; return [p[0] * (1 + 0.1 * k), p[1] + (0.004 + 0.007 * Math.cos(d)) * k, p[2] * (1 + 0.09 * k) + (p[1] > 1.68 ? 0.005 : -0.003)]; }, 0.0026);
  if (l.hair === "curly") for (let i = 0; i < 260; i++) {
    const v = i / 260, a = i * 2.39996, d = Math.acos(1 - v * 1.32), at = ((a + Math.PI) % (Math.PI * 2)) - Math.PI, p = skull(at, d, 0.008 + 0.0035 * l.volume * smooth(1.63, 1.69, skull(at, d)[1]));
    if (p[1] < hairEnds(l, at) + 0.007 || (covered && p[1] > 1.642)) continue;
    pen.add(new THREE.TorusGeometry(0.0072 + 0.0018 * Math.sin(i * 7), 0.0042, 5, 9).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 1.7, i * 2.3, i * 0.9))).translate(...p), base.clone().multiplyScalar(0.72 + 0.5 * r()).lerp(gray, r() < salt ? 0.7 : salt * 0.3));
  }
  const lock = (pts: P3[], wide: number) => pen.tube(pts, wide, base.clone().multiplyScalar(0.72 + 0.45 * r()).lerp(gray, r() < salt ? 0.55 : salt * 0.3), fine ? 10 : 6, 5);
  if (l.hair === "long" || l.hair === "mullet" || l.hair === "middle") {
    // Down over the ears and on to the collar; a mullet only at the back, a middle part only to the jaw.
    const n = 46, end = l.hair === "long" ? 1.46 : l.hair === "mullet" ? 1.458 : 1.575, from = l.hair === "mullet" ? 1.95 : l.hair === "middle" ? 1.02 : 1.18;
    for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = s * mix(from, Math.PI, i / (n - 1)); if (l.hair === "middle" && Math.abs(a) > 1.95) continue; const p = skull(a, 1.15, 0.013), q = skull(a, 1.5, 0.017), w = 0.0068 + r() * 0.002, low = end + r() * 0.014 + (l.hair === "long" ? 0.012 * bump(Math.abs(a), from, 0.3) : 0); lock([p, q, [q[0] * 1.02, mix(q[1], low, 0.55), q[2] * 1.03 - 0.004], [q[0] * 0.95, low, q[2] * 1.0 - (Math.abs(a) > 2 ? 0.008 : 0)]], w); }
  }
  if (l.hair === "ponytail") { for (let i = 0; i < 16; i++) { const a = i * 2.4, k = 0.012 * Math.sqrt(i / 16), x = Math.cos(a) * k, y = Math.sin(a) * k; lock([[x * 0.5, 1.628 + y * 0.5, -0.104], [x, 1.622 + y, -0.134], [x * 1.5, 1.57 + y, -0.15], [x * 0.9, 1.5 + y * 0.4, -0.138]], 0.0062); } pen.add(new THREE.TorusGeometry(0.0125, 0.004, 7, 18).translate(0, 1.627, -0.109), "#15171A"); }
}

/** Ears that are ears: a rim, a hollow and a lobe. */
export function earsOf(l: CoachLook, add: (g: THREE.BufferGeometry, k: number) => void) {
  const big = 0.84 + l.ears * 0.08;
  for (const s of [1, -1]) {
    const at = (g: THREE.BufferGeometry, y: number, z: number, x = 0.0865) => g.scale(big, big, big).rotateY(s * -0.32).translate(s * x, y, z);
    add(at(new THREE.SphereGeometry(1, 14, 12).scale(0.0055, 0.0255, 0.0155), 1.6, -0.0095), 0.8);
    add(at(new THREE.TorusGeometry(0.0185, 0.0042, 8, 22, Math.PI * 1.35).rotateZ(-0.35).scale(0.78, 1.28, 1).rotateY(Math.PI / 2 * -s).scale(1, 1, 1), 1.603, -0.0095, 0.0905), 1);
    add(at(ball([0.0062, 0.0085, 0.0075], [0, 0, 0], 10, 8), 1.5755, -0.003, 0.0885), 1);
    add(at(ball([0.0052, 0.007, 0.004], [0, 0, 0], 8, 6), 1.597, 0.0035, 0.0885), 0.95);
  }
}
/** Brows, hair by hair. */
export function browsOf(l: CoachLook, pen: Pen, fine: boolean) {
  if (l.brows === "none") return;
  const hex = l.browHex || (!l.like && l.hairColor >= 6 && !l.hairHex ? "#8B8680" : `#${new THREE.Color(hairInk(l)).multiplyScalar(0.8).getHexString()}`), r = mulberry32(hashSeed("brow", l.brows)), thick = { natural: 1, thin: 0.55, thick: 1.5, bushy: 1.75, arched: 0.95, flat: 1.1 }[l.brows], arch = { natural: 1, thin: 1.15, thick: 0.9, bushy: 0.9, arched: 1.9, flat: 0.25 }[l.brows], n = fine ? 34 : 13, rows = thick > 1.2 ? 3 : 2;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const u = (i + j * 0.33) / n, x = 0.0125 + u * 0.0355, y = 1.6252 + Math.sin(Math.min(1, u * 1.15) * 2.35) * 0.0056 * arch - u * 0.0022 + (j - (rows - 1) / 2) * 0.0023 * thick * (1 - u * 0.55), wild = l.brows === "bushy" ? (r() - 0.4) * 0.9 : (r() - 0.5) * 0.3;
    pen.add(new THREE.ConeGeometry(0.0011 + 0.0006 * thick, (0.0072 - u * 0.0016) * (l.brows === "bushy" ? 1.3 : 1), 4).rotateZ(-s * (0.75 + u * 0.75 + wild)).rotateX(l.brows === "bushy" ? 0.35 : 0.1).translate(s * x, y, skinAt(x, y)[2] + 0.0009), new THREE.Color(hex).multiplyScalar(0.8 + 0.4 * r()));
  }
}
/** Where a beard grows, as the paint has it: see beardAt in layers.ts. */
export function grows(kind: CoachLook["beard"], x: number, y: number): boolean {
  const over = Math.abs(y - 1.5385 + 0.16 * x) < 0.0065 && x < 0.031, chin = Math.hypot(x, (y - 1.513) * 0.86) < 0.035, top = y + 0.34 * Math.max(0, 0.062 - x), jaw = top < 1.552 && y > 1.455, mouth = Math.hypot(x / 0.029, (y - 1.5215) / 0.0125) < 1;
  if (mouth) return false;
  switch (kind) {
    case "mustache": return over;
    case "goatee": return chin;
    case "full": case "long": return over || jaw;
    case "boxed": return over || (jaw && y > 1.468 && y + 0.5 * Math.max(0, 0.062 - x) < 1.546);
    case "chinstrap": return jaw && (x > 0.052 || y < 1.49);
    case "soul": return x < 0.0085 && y < 1.511 && y > 1.494;
    case "vandyke": return over || (x < 0.017 && y < 1.512 && y > 1.462);
    case "handlebar": return over || (x > 0.026 && x < 0.036 && y > 1.52 && y < 1.54);
    case "horseshoe": return over || (x > 0.0265 && x < 0.0365 && y > 1.478 && y < 1.54);
    case "chops": return jaw && x > 0.036;
    case "balbo": return over || (x < 0.028 && y < 1.507 && y > 1.462);
    default: return false;
  }
}
/** Hair that stands off his chin: how much, by how long he lets it get. */
export function beardOf(l: CoachLook, pen: Pen, fine: boolean) {
  const long = l.like ? 0 : l.beardLong, base = new THREE.Color(beardInk(l)), gray = new THREE.Color("#D0CDC7"), r = mulberry32(hashSeed("beard", l.beard, long)), ink = () => base.clone().multiplyScalar(0.75 + 0.5 * r()).lerp(gray, r() < l.beardGray * 0.24 ? 0.75 : 0);
  if (l.beard === "long") for (let i = -9; i <= 9; i++) for (const row of [0, 1]) { const x = i * 0.0047, z = skinAt(Math.min(0.055, Math.abs(x * 1.3)), 1.49)[2] - 0.004 - row * 0.012, n = 0.04 + 0.012 * long; pen.tube([[x * 1.3, 1.49 - row * 0.006, z], [x * 1.18, 1.49 - n * 0.55, 0.097 - x * x * 4 - row * 0.012], [x * 0.72, 1.49 - n - 0.012 + Math.abs(i) * 0.0021 + r() * 0.006, 0.09 - x * x * 3 - row * 0.012]], 0.0046, ink(), 7, 5); }
  if (l.beard === "handlebar") for (const s of [1, -1]) pen.tube([[s * 0.004, 1.539, skinAt(0.004, 1.539)[2] + 0.002], [s * 0.02, 1.5365, skinAt(0.02, 1.5365)[2] + 0.003], [s * 0.036, 1.533, skinAt(0.036, 1.533)[2] + 0.005], [s * 0.045, 1.541, skinAt(0.045, 1.541)[2] + 0.006], [s * 0.043, 1.548, skinAt(0.043, 1.548)[2] + 0.006]], 0.0031, base, 16);
  if (l.beard === "none" || l.beard === "stubble" || l.beard === "shadow" || long < 1) return;
  const n = (fine ? 900 : 260) * (0.6 + long * 0.2), size = 0.0035 + long * 0.0024;
  for (let i = 0; i < n; i++) {
    const x = r() * 0.079, y = 1.452 + r() * 0.105;
    if (!grows(l.beard, x, y)) continue;
    const s = r() < 0.5 ? 1 : -1, z = skinAt(x, y)[2];
    if (z < 0.022 || (y < 1.468 && z < 0.055)) continue;
    const e = 0.002, out = new THREE.Vector3((z - skinAt(x + e, y)[2]) / e, (z - skinAt(x, y + e)[2]) / e, 1).normalize(), k = size * (0.7 + 0.6 * r()) * (y > 1.531 ? 0.65 : 1), dir = new THREE.Vector3(s * (out.x * 0.75 + (r() - 0.5) * 0.3), out.y * 0.4 - 0.75, out.z * 0.7).normalize();
    pen.add(new THREE.ConeGeometry(0.00125 + 0.0002 * long, k, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)).translate(s * x + dir.x * k * 0.4, y + dir.y * k * 0.4, z + dir.z * k * 0.4), ink());
  }
}

/** A brim: how far out, how far round, and how much it is bent. It has an upper and a lower side. */
function brim(far: number, bend: number, up: number, back = false): THREE.BufferGeometry[] {
  const at = (low: number) => (u: number, v: number): P3 => {
    const a = (u - 0.5) * 2.62, inner: P3 = [Math.sin(a) * 0.0975, 0, Math.cos(a) * 0.112 - 0.004], w = Math.cos(a / 2.62 * Math.PI) ** 0.55, x = inner[0] * mix(1, 0.93, v), z = inner[2] + far * w * v, y = up - bend * 5.2 * x * x - (0.1 + bend * 0.12) * (z - inner[2]) - low;
    return back ? [-x, y, -z - 0.008] : [x, y, z];
  };
  const under = sheet(6, 26, at(0.0045)), top = sheet(6, 26, at(0)), rim = sheet(1, 26, (u, v) => at(v * 0.0045)(u, 1));
  return [top, under, rim];
}
/** What is on his head. `ink` is its color, `trim` the other one. */
export function hatOf(l: CoachLook, pen: Pen, hatInk: string, colors: readonly [string, string]) {
  if (l.hat === "none") return;
  const trim = dyeInk(l.brimColor, colors, l.hatColor === "second" ? colors[0] : colors[1]), edge = l.brimColor === "cut" ? hatInk : clothInk(l.brimColor, colors), up = (l.hatHigh - 2) * 0.0055, dark = (hex: string, k = 0.62) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`, bend = l.brim * 0.55, shut = new THREE.Color();
  /** A crown from its edge to the button: how tall, how full, and what the front of it does. */
  const crown = (tall: number, fullness: number, front: number, y: number, ink: (a: number, v: number) => string, wide = 1) => pen.add(sheet(16, 60, (u, v) => {
    const a = u * Math.PI * 2, t = (v * Math.PI) / 2, r = Math.cos(t) ** fullness, f = Math.max(0, Math.cos(a)), seam = 1 - 0.006 * bump(((a / (Math.PI * 2)) * 6 + 0.5) % 1, 0.5, 0.06) * (1 - v);
    return [Math.sin(a) * 0.0995 * wide * r * seam, y + Math.sin(t) * tall + front * f * f * Math.sin(t * 2) * 0.55, (Math.cos(a) * 0.1145 * wide + front * 0.5 * f * Math.sin(t * 2)) * r * seam - 0.004];
  }, (u, v) => shut.set(ink(u * Math.PI * 2, v)).multiplyScalar(0.94 + 0.06 * Math.cos(u * 12 * Math.PI)).clone()), hatInk);
  const seams = (tall: number, y: number, hex: string) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; pen.tube([0.02, 0.4, 0.8, 1.2, 1.5].map((t): P3 => [Math.sin(a) * Math.cos(t) * 0.0999, y + Math.sin(t) * tall + 0.0006, Math.cos(a) * Math.cos(t) * 0.1149 - 0.004]), 0.0009, hex, 12, 4); } };
  const button = (y: number) => pen.add(ball([0.0062, 0.0036, 0.0062], [0, y, -0.004], 10, 6), edge);
  const y0 = 1.652 + up;
  if (l.hat === "cap" || l.hat === "dad" || l.hat === "snapback" || l.hat === "trucker") {
    const kind = { cap: [0.104, 0.8, 0.008], dad: [0.094, 0.92, 0], snapback: [0.108, 0.62, 0.016], trucker: [0.111, 0.66, 0.02] }[l.hat], mesh = l.hat === "trucker";
    crown(kind[0], kind[1], kind[2], y0, (a, v) => (mesh && Math.cos(a) < 0.42 ? ((Math.floor(a * 26) + Math.floor(v * 24)) % 2 ? edge : dark(edge, 0.78)) : hatInk));
    if (!mesh) seams(kind[0], y0, dark(hatInk));
    button(y0 + kind[0] + 0.0005);
    for (const [i, g] of brim(l.hat === "dad" ? 0.07 : 0.077, l.hat === "snapback" ? bend * 0.35 : l.hat === "dad" ? bend * 1.25 : bend, y0 + 0.002).entries()) pen.add(g, i === 1 ? dark(edge, 0.75) : edge);
  }
  if (l.hat === "backwards") {
    crown(0.102, 0.82, 0, y0, () => hatInk); seams(0.102, y0, dark(hatInk)); button(y0 + 0.1025);
    for (const [i, g] of brim(0.075, bend, y0 + 0.002, true).entries()) pen.add(g, i === 1 ? dark(edge, 0.75) : edge);
    // The gap over his forehead, with the strap across it.
    const gap = (r: number) => (u: number, v: number): P3 => { const a = (u - 0.5) * 0.78, y = v * 0.026 * Math.cos((u - 0.5) * Math.PI) ** 0.5; return [Math.sin(a) * (0.1002 + r), y0 + 0.012 + y, Math.cos(a) * (0.1152 + r) - 0.004 - y * 0.12]; };
    pen.add(sheet(5, 14, gap(0)), dark(hatInk, 0.3)); pen.tube(Array.from({ length: 15 }, (_, i) => gap(0.0004)(i / 14, 1)), 0.0014, dark(hatInk), 20, 5);
  }
  if (l.hat === "visor") {
    pen.add(sheet(4, 48, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * (0.0985 - v * 0.0025), y0 - 0.002 + v * 0.037, Math.cos(a) * (0.1135 - v * 0.004) - 0.004]; }), hatInk);
    pen.add(sheet(2, 48, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * (0.096 - v * 0.004), y0 + 0.035 - v * 0.034, Math.cos(a) * (0.1095 - v * 0.002) - 0.004]; }), dark(hatInk, 0.7));
    for (const [i, g] of brim(0.078, bend, y0 + 0.002).entries()) pen.add(g, i === 1 ? dark(edge, 0.75) : edge);
  }
  if (l.hat === "beanie" || l.hat === "knit") {
    const y = 1.647 + up;
    pen.add(sheet(18, 90, (u, v) => { const a = u * Math.PI * 2, t = (v * Math.PI) / 2, r = Math.cos(t) ** 0.72 * (1 + 0.007 * Math.sin(a * 30)); return [Math.sin(a) * 0.0985 * r, y + Math.sin(t) * 0.128, Math.cos(a) * 0.113 * r - 0.006 - 0.012 * v]; }), hatInk);
    pen.add(sheet(8, 120, (u, v) => { const a = u * Math.PI * 2, b = Math.sin(v * Math.PI) ** 0.5, r = 0.004 + 0.0075 * b + 0.0016 * Math.sin(a * 40) * b; return [Math.sin(a) * (0.0975 + r), y - 0.012 + v * 0.05, Math.cos(a) * (0.112 + r) - 0.006]; }), l.hat === "beanie" || l.brimColor !== "cut" ? trim : dark(hatInk, 0.88));
    if (l.hat === "beanie") for (let i = 0; i < 90; i++) { const k = 1 - (2 * i) / 90, a = i * 2.4, s = Math.sqrt(1 - k * k); pen.add(new THREE.ConeGeometry(0.0032, 0.03, 4).translate(0, 0.012, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * s, k, Math.sin(a) * s))).translate(0, y + 0.148, -0.02), i % 3 ? trim : dark(trim, 0.85)); }
  }
  if (l.hat === "earband") pen.add(sheet(8, 100, (u, v) => { const a = u * Math.PI * 2, b = Math.sin(v * Math.PI) ** 0.5, x = Math.abs(Math.sin(a)); return [Math.sin(a) * (0.0905 + 0.008 * b), 1.6 + up - 0.012 * x + 0.03 * Math.max(0, Math.cos(a)) + v * mix(0.05, 0.062, x) , Math.cos(a) * (0.1035 + 0.008 * b) - 0.005]; }), hatInk);
  if (l.hat === "bucket") {
    pen.add(sheet(8, 48, (u, v) => { const a = u * Math.PI * 2, r = mix(1, 0.88, v ** 1.4); return [Math.sin(a) * 0.1 * r, 1.664 + up + v * 0.083, Math.cos(a) * 0.1135 * r - 0.004]; }), hatInk).add(sheet(3, 48, (u, v) => { const a = u * Math.PI * 2, r = 1 - v; return [Math.sin(a) * 0.088 * r, 1.747 + up + 0.004 * v, Math.cos(a) * 0.0999 * r - 0.004]; }), hatInk);
    for (const low of [0, 0.004]) pen.add(sheet(5, 60, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * (0.1 + 0.046 * v), 1.667 + up - low - 0.03 * v ** 1.3 + 0.003 * Math.sin(a * 5) * v, Math.cos(a) * (0.1135 + 0.046 * v) - 0.004]; }), low ? dark(edge, 0.75) : edge);
    pen.add(sheet(1, 48, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.1012, 1.669 + up + v * 0.013, Math.cos(a) * 0.1147 - 0.004]; }), trim);
  }
  if (l.hat === "straw" || l.hat === "fedora") {
    const straw = l.hat === "straw", far = straw ? 0.09 : 0.056, tall = straw ? 0.083 : 0.098, y = 1.662 + up;
    pen.add(sheet(12, 60, (u, v) => { const a = u * Math.PI * 2, f = Math.max(0, Math.cos(a)), r = v < 0.7 ? mix(1, straw ? 0.9 : 0.86, v / 0.7) : mix(straw ? 0.9 : 0.86, 0, ((v - 0.7) / 0.3) ** 1.5), pinch = straw ? 0 : 0.02 * f * smooth(0.35, 0.75, v) * (Math.abs(Math.sin(a)) + 0.4); return [Math.sin(a) * 0.101 * r * (1 - (straw ? 0 : 0.22 * f * smooth(0.35, 0.7, v))), y + tall * smooth(0, 0.78, v) - (straw ? 0.01 : 0.022) * smooth(0.8, 1, v) + pinch * 0.4, Math.cos(a) * 0.1145 * r - 0.004]; }, straw ? (u, v) => shut.set(hatInk).multiplyScalar(0.84 + 0.2 * ((Math.floor(u * 60) + Math.floor(v * 12)) % 2)).clone() : undefined), hatInk);
    for (const low of [0, 0.0035]) pen.add(sheet(6, 64, (u, v) => { const a = u * Math.PI * 2, x = Math.abs(Math.sin(a)); return [Math.sin(a) * (0.101 + far * v), y - low + (straw ? 0.016 : 0.012) * x * v * v - 0.012 * Math.max(0, Math.cos(a)) * v * v, Math.cos(a) * (0.1145 + far * v) - 0.004]; }, straw ? (u, v) => shut.set(hatInk).multiplyScalar(0.84 + 0.2 * ((Math.floor(u * 64) + Math.floor(v * 6)) % 2)).clone() : undefined), hatInk);
    pen.add(sheet(1, 48, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.1022 * (1 - 0.03 * v), y + 0.002 + v * (straw ? 0.018 : 0.024), Math.cos(a) * 0.1158 * (1 - 0.03 * v) - 0.004]; }), l.brimColor === "cut" ? (straw ? trim : dark(hatInk, 0.45)) : edge);
  }
  if (l.hat === "flatcap") {
    const y = 1.655 + up;
    pen.add(sheet(14, 60, (u, v) => { const a = u * Math.PI * 2, t = (v * Math.PI) / 2, f = Math.cos(a), r = Math.cos(t) ** 0.7; return [Math.sin(a) * 0.104 * r, y + Math.sin(t) * (0.064 - 0.016 * Math.max(0, f) * Math.cos(t)) , (f * (f > 0 ? 0.137 : 0.117)) * r - 0.004]; }, (u, v) => shut.set(hatInk).multiplyScalar(0.86 + 0.16 * ((Math.floor(u * 60) + Math.floor(v * 14)) % 2)).clone()), hatInk);
    for (const [i, g] of brim(0.043, 1.7, y + 0.001).entries()) pen.add(g, i === 1 ? dark(hatInk, 0.6) : edge);
  }
}
/** Something small he keeps up there. */
export function tucked(l: CoachLook, pen: Pen) {
  if (l.pen === "ear" || (l.pen === "hat" && !["cap", "dad", "snapback", "trucker", "visor", "beanie", "knit"].includes(l.hat))) pen.tube([[-0.0955, 1.632, -0.062], [-0.0985, 1.627, -0.01], [-0.0945, 1.622, 0.055]], 0.0036, "#1B4FB0", 8, 8).tube([[-0.0945, 1.622, 0.055], [-0.0925, 1.6205, 0.068]], 0.0026, "#D9DDE0", 2, 8);
  else if (l.pen === "hat") pen.tube([[-0.104, 1.7, -0.02], [-0.1045, 1.664, 0.012], [-0.101, 1.628, 0.04]], 0.0036, "#1B4FB0", 8, 8);
  if (l.mouth === "toothpick") pen.add(new THREE.CylinderGeometry(0.0011, 0.0008, 0.05, 6).rotateZ(1.25).rotateY(-0.9).translate(0.034, 1.518, 0.121), "#D9BE8C");
}
