/**
 * Dresses one man in his own gear. The team's uniform is painted once and shared; this repaints the skin, gloves, sleeves,
 * socks and shoes for him, and adds the things the model does not have: facemask, visor, mouthpiece, towel, tape and pads.
 * All of it hangs on the same skeleton as his body, in two extra draws at most.
 */
import { soften } from "./suit";
import * as THREE from "three";
import { defaultGear, inkOf, INK, type Gear, type GearColor, type Wear } from "../gmGear";
import { DRENCHED, LYING } from "./look";
import type { VisorMade } from "../gmPieces";
import type { PlayLogPlayer } from "../sim/log/playlog";
import type { TeamLook } from "./playerView";
import { downTo, shellAt, skinAt } from "./head";
import { morph, pieceOf, type Shape } from "./bodyShape";
import { inkHex, ZONE } from "./uniforms";

/** What each triangle of the model is, for painting. */
export const Z = { keep: 0, skin: 1, armL: 2, armR: 3, foreL: 4, foreR: 5, handL: 6, handR: 7, sock: 8, shoe: 9, sole: 10, strap: 11, mask: 12, lip: 13 } as const;
const near = (c: THREE.Vector3, r: number, g: number, b: number) => Math.abs(c.x - r) + Math.abs(c.y - g) + Math.abs(c.z - b) < 0.09;
/** Reads a zone off the model's own colours and bones. `mesh` is the piece it came from, `bone` the one that moves it most. */
export function zoneOf(mesh: string, bone: string, c: THREE.Vector3): number {
  if (mesh.includes("hat")) return near(c, 0.58, 0.54, 0.49) ? Z.mask : near(c, 0.9, 0.92, 0.9) ? Z.strap : ZONE.shell;
  if (mesh.includes("feet")) return bone.endsWith("Leg") && c.x > 0.5 ? Z.sock : c.x > 0.12 ? Z.shoe : Z.sole;
  if (mesh.includes("bottom")) return ZONE.pants;
  // The dark lining under the pads stays dark.
  if (mesh.includes("top")) return c.x < 0.045 && c.y < 0.06 ? Z.keep : ZONE.jersey;
  if (bone.startsWith("Face_Mouth")) return Z.lip;
  if (!near(c, 0.69, 0.43, 0.26)) return Z.keep;
  if (bone === "LeftArm") return Z.armL;
  if (bone === "RightArm") return Z.armR;
  if (bone === "LeftForeArm") return Z.foreL;
  if (bone === "RightForeArm") return Z.foreR;
  if (bone === "LeftHand") return Z.handL;
  if (bone === "RightHand") return Z.handR;
  return Z.skin;
}

const on = (v: Gear["gloves"], s: 1 | -1) => v === "both" || v === (s > 0 ? "left" : "right");
export type Paints = Record<GearColor, THREE.Color>;
/** The club's two colours as the uniform really shows them: away, the jersey is white and the helmet carries the first. */
export function paintsOf(look: TeamLook): Paints {
  const team: [string, string] = look.colors ?? [look.helmet, look.stripe];
  const out = {} as Paints;
  for (const k of ["team", "second", ...Object.keys(INK)] as GearColor[]) out[k] = new THREE.Color(inkOf(k, team));
  // A color by its code is mixed when somebody first wears it.
  return new Proxy(out, { get: (o, k) => (typeof k === "string" && k[0] === "#" ? (o[k as GearColor] ??= new THREE.Color(k)) : o[k as GearColor]) });
}

type P3 = [number, number, number];
/** Loose triangles, each moved by one bone. Places are in the model's starting pose, arms straight out. */
class Kit {
  private pos: number[] = [];
  private ink: number[] = [];
  private bone: number[] = [];
  private group: number[] = [];
  private now = 0;
  /** The next piece: light runs smoothly within one, never from one to another. */
  next() { this.now = (this.now + 1) % 250; return this; }
  constructor(private bones: string[]) {}
  tri(b: string, c: THREE.Color, ...p: P3[]) {
    const k = Math.max(0, this.bones.indexOf(b));
    for (const q of p) {
      this.pos.push(...q);
      this.ink.push(c.r, c.g, c.b);
      this.bone.push(k, 0, 0, 0);
      this.group.push(this.now);
    }
  }
  quad(b: string, c: THREE.Color, p: P3, q: P3, r: P3, s: P3) {
    this.tri(b, c, p, q, r, p, r, s);
  }
  /** A sheet through a grid of points, both sides showing when `back` is given. */
  sheet(b: string, c: THREE.Color | ((i: number, j: number) => THREE.Color), rows: number, cols: number, at: (i: number, j: number) => P3) {
    this.next();
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) this.quad(b, typeof c === "function" ? c(i, j) : c, at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  }
  /** A soft band round a limb: a ring with rounded edges, as thick as it looks. */
  cuff(b: string, c: THREE.Color, at: (t: number) => P3, r: (t: number) => number, thick: number, sides = 18) {
    const n = 7;
    const t = Array.from({ length: n }, (_, i) => i / (n - 1));
    this.tube(b, c, t.map((u) => at(u)), t.map((u) => r(u) + thick * Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 3))), sides);
  }
  box(b: string, c: THREE.Color, [x, y, z]: P3, [a, h, d]: P3) {
    const v = (i: number, j: number, k: number): P3 => [x + a * i, y + h * j, z + d * k];
    this.quad(b, c, v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1));
    this.quad(b, c, v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1));
    this.quad(b, c, v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1));
    this.quad(b, c, v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1));
    this.quad(b, c, v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1));
    this.quad(b, c, v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1));
  }
  /** A tube through some points, `r` thick at each. Its ends are open or closed by the next thing. */
  tube(b: string, c: THREE.Color, pts: P3[], r: number | number[], sides = 6) {
    this.next();
    const dir = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    const rings = pts.map((p, i) => {
      const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      dir.set(n[0] - m[0], n[1] - m[1], n[2] - m[2]).normalize();
      u.set(0, 1, 0);
      if (Math.abs(dir.y) > 0.9) u.set(1, 0, 0);
      u.cross(dir).normalize();
      w.crossVectors(dir, u);
      const k = Array.isArray(r) ? r[i] : r;
      return Array.from({ length: sides }, (_, s): P3 => {
        const a = (s / sides) * Math.PI * 2;
        const [x, y] = [Math.cos(a) * k, Math.sin(a) * k];
        return [p[0] + u.x * x + w.x * y, p[1] + u.y * x + w.y * y, p[2] + u.z * x + w.z * y];
      });
    });
    for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) {
      const n = (s + 1) % sides;
      this.quad(b, c, rings[i - 1][s], rings[i - 1][n], rings[i][n], rings[i][s]);
    }
    for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) for (let s = 2; s < sides; s++) this.tri(b, c, ...(flip ? [ring[0], ring[s], ring[s - 1]] : [ring[0], ring[s - 1], ring[s]]) as P3[]);
  }
  /** `shape` fits all of it to the man: a wristband grows with the wrist. */
  build(shape?: Shape): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    if (shape) {
      const q: [number, number, number] = [0, 0, 0];
      for (let v = 0; v < this.pos.length / 3; v++) {
        morph(shape, pieceOf(this.bones[this.bone[v * 4]]), this.pos[v * 3], this.pos[v * 3 + 1], this.pos[v * 3 + 2], q);
        [this.pos[v * 3], this.pos[v * 3 + 1], this.pos[v * 3 + 2]] = q;
      }
    }
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    soften(g, Uint8Array.from(this.group), 0.3, (z) => z);
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.ink, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.bone, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    return g;
  }
}

/** Round the front of the helmet: 0 is straight ahead, `out` pushes it away from the face. */
const front = (deg: number, y: number, out = 0): P3 => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * (0.1325 + out), y, 0.05 + Math.cos(a) * (0.142 + out)]; };
/** A bar across the front, bolted to the shell at both ends. */
const bolt = (s: number, y: number): P3 => shellAt(downTo(y, 72), 73 * s, 0.0045);
const arc = (y: number, _wide: number, dip = 0): P3[] => {
  const n = 12;
  const [l, r] = [bolt(-1, y), bolt(1, y)];
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = -66 + (i * 132) / n;
    if (i === 0) return l;
    if (i === n) return r;
    return front(d, y - dip * Math.cos((d / 66) * Math.PI * 0.5));
  });
};
/** How thick the forearm is, by how far out along the arm. */
const FORE = [[0.44, 0.063], [0.48, 0.0625], [0.535, 0.071], [0.585, 0.0615], [0.635, 0.048], [0.675, 0.0405], [0.7, 0.039]] as const;
const fore = (x: number) => { let i = 0; while (i < FORE.length - 2 && FORE[i + 1][0] < x) i++; const [a, b] = [FORE[i], FORE[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); };

/** Everything he wears that the model does not have. */
export function addOns(wear: Wear, look: TeamLook, bones: string[], shape?: Shape, skin?: (x: number, y: number, back: boolean) => number): THREE.BufferGeometry | null {
  if (wear.civil) return null;
  const g = wear.gear;
  const ink = paintsOf(look);
  const kit = new Kit(bones);
  const black = ink.black;
  // A club has its own facemask color, and most men leave it alone.
  const bar = g.maskColor === "team" && look.uni ? new THREE.Color(inkHex(look.uni.mask, look.colors!)) : ink[g.maskColor];
  const built = g.made ?? {}, own = built.mask;
  const thick = 0.0052 * (own?.thick ?? 1), other = own ? ink[own.second] : bar;
  // The bumper over his brow, in the color that shows on his helmet.
  { const shellInk = look.uni ? new THREE.Color(inkHex(look.uni.shell[0], look.colors!)) : ink.white, pale = shellInk.r + shellInk.g + shellInk.b > 1.5, c = pale ? ink.team : ink.white;
    kit.sheet("Head", (i, j) => (i === 0 || i === 4 || j === 0 || j === 11 ? c.clone().multiplyScalar(0.82) : c), 5, 12, (i, j) => { const u = (j / 12 - 0.5) * 2, v = i / 5; return shellAt(downTo(1.668 + v * (0.026 - 0.006 * u * u), u * 21), u * (21 - 4 * v), 0.0015 + 0.005 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.5 * (1 - u ** 6)); }); }
  const bars: Record<Gear["mask"], number[]> = { kicker: [1.512], two: [1.492, 1.534], standard: [1.478, 1.52, 1.566], cage: [1.474, 1.508, 1.542, 1.576], bull: [1.474, 1.508, 1.542, 1.576] };
  const [foot, top] = own ? [1.47 + 0.035 * own.low, 1.534 + 0.054 * own.high] : [0, 0];
  const rows = own ? Array.from({ length: own.bars }, (_, i) => (own.bars < 2 ? 1.49 + 0.075 * own.high : foot + ((top - foot) * i) / (own.bars - 1))) : bars[g.mask];
  rows.forEach((y, i) => kit.tube("Head", own?.where === "every" && i % 2 ? other : bar, arc(y, i === rows.length - 1 ? 80 : 72, i === 0 ? 0.008 : 0), thick, 8));
  const up = (deg: number, a: number, b: number) => kit.tube("Head", own?.where === "uprights" ? other : bar, [front(deg, a), front(deg, (a + b) / 2, 0.003), front(deg, b)], thick, 8);
  // The side loops come up from the top bar and are bolted under the ear.
  if (own?.loops !== false) for (const s of [-1, 1]) { const y = rows[rows.length - 1]; kit.tube("Head", bar, [front(46 * s, y), front(52 * s, y + 0.03, 0.001), front(60 * s, y + 0.05, -0.002), shellAt(downTo(y + 0.058, 68), 68 * s, 0.004)], thick, 8); }
  if (own) {
    const last = rows[rows.length - 1];
    if (rows.length > 1) for (const d of { none: [], center: [0], pair: [-17, 17], three: [-27, 0, 27], sides: [-36, 36] }[own.uprights]) up(d, rows[0], last);
    for (const d of { none: [], center: [0], pair: [-13, 13] }[own.brow]) up(d, last, 1.652);
  }
  else if (g.mask === "two") for (const d of [-34, 34]) up(d, rows[0], rows[1]);
  else if (g.mask === "standard") up(0, rows[0], rows[2]);
  else if (g.mask === "cage" || g.mask === "bull") for (const d of [-17, 17]) up(d, rows[0], rows[3]);
  if (!own && g.mask === "bull") { up(0, rows[3], 1.652); for (const d of [-44, 44]) up(d, rows[1], rows[3]); }

  const bite = ink[g.mouthColor];
  const teeth = built.mouth?.teeth ? ink[built.mouth.second] : bite, tooth = (_i: number, j: number) => (j % 2 ? teeth : bite);
  if (g.mouth === "guard" || g.mouth === "fangs") kit.sheet("Head", tooth, 3, 8, (i, j) => { const x = (j / 8 - 0.5) * 0.05, y = 1.515 + (i / 3) * 0.013; return [x, y, skinAt(x, y)[2] + 0.003]; });
  if (g.mouth === "fangs") for (const s of [-1, 1]) { const z = skinAt(0.019, 1.514)[2] + 0.005; kit.tri("Head", bite, [s * 0.017 - 0.006, 1.516, z], [s * 0.017, 1.5, z], [s * 0.017 + 0.006, 1.516, z]); };
  if (g.mouth === "lip") { const pad = (i: number, j: number, k: number, off: number): P3 => { const u = (j / 10 - 0.5) * 2, v = (i / 5 - 0.5) * 2; const x = u * 0.036 * k, y = 1.52 + v * 0.0175 * k * Math.sqrt(1 - 0.5 * u * u); return [x, y, skinAt(x, 1.52)[2] + off * Math.sqrt(Math.max(0.06, 1 - u ** 4)) * Math.sqrt(Math.max(0.06, 1 - v ** 4))]; }; kit.sheet("Head", bite, 5, 10, (i, j) => pad(i, j, 1, 0.012)); kit.sheet("Head", built.mouth?.teeth ? tooth : black, 1, 6, (i, j) => { const x = (j / 6 - 0.5) * 0.04; return [x, 1.5175 + i * 0.005, skinAt(x, 1.52)[2] + 0.0128]; }); }
  if (g.mouth === "hanging") { kit.box("Head", bite, [0.045, 1.452, 0.187], [0.02, 0.0075, 0.013]); kit.tube("Head", bite, [[0.045, 1.458, 0.187], front(16, rows[0])], 0.0028, 4); }

  if (g.eyeBlack !== "none") for (const s of [-1, 1] as const) {
    const drop = g.eyeBlack === "bars" ? 0.013 : g.eyeBlack === "streaks" ? 0.044 : 0.026;
    const [a, b] = [s * 0.03, s * 0.069];
    const [l, r] = s > 0 ? [a, b] : [b, a];
    /** A smear of paint lying on the cheek. */
    const smear = (y0: number, y1: number, tilt = 0) => kit.sheet("Head", black, 5, 6, (i, j) => { const x = l + ((r - l) * j) / 6; const y = y0 + ((y1 - y0) * i) / 5 + tilt * (Math.abs(x) - 0.05); return [x, y, skinAt(x, y)[2] + 0.0011]; });
    smear(1.588 - drop, 1.588);
    if (g.eyeBlack === "cross") smear(1.546, 1.56, -0.2);
  }

  for (const s of [1, -1] as const) {
    const L = s > 0 ? "Left" : "Right";
    const arm = (x: number): P3 => [s * x, 1.343, 0];
    const band = (c: THREE.Color, a: number, b: number, thick: number) => kit.cuff(`${L}ForeArm`, c, (t) => arm(a + (b - a) * t), (t) => fore(a + (b - a) * t) - 0.001, thick);
    if (on(g.elbow, s)) {
      const c = ink[g.elbowColor];
      band(c, 0.482, 0.58, 0.007);
      // The cup over the point of the elbow.
      kit.sheet(`${L}ForeArm`, (i) => (i === 0 || i === 5 ? black : c), 6, 8, (i, j) => { const [u, v] = [i / 6 - 0.5, (j / 8 - 0.5) * 1.9]; const up = Math.cos(u * Math.PI) ** 0.6 * Math.cos(v * 1.5) ** 0.5; const r = fore(0.53) + 0.004 + 0.02 * (Number.isFinite(up) ? up : 0); return [s * (0.531 + u * 0.082), 1.343 + Math.sin(v) * r * s, -Math.cos(v) * r]; });
    }
    if (g.wrist === "band") band(ink[g.wristColor], 0.64, 0.688, 0.009);
    if (g.wrist === "thin") { band(ink[g.wristColor], 0.662, 0.678, 0.006); band(ink[g.wristColor], 0.636, 0.652, 0.006); }
    if (on(g.bicep, s)) kit.cuff(`${L}Arm`, ink[g.bicepColor], (t) => arm(0.35 + 0.024 * t), () => 0.0775, 0.004);
    if (g.playcard && s > 0) {
      band(black, 0.566, 0.652, 0.008);
      const flat = 1.343 + fore(0.6) + 0.0095;
      kit.sheet("LeftForeArm", ink.white, 1, 4, (i, j) => [0.576 + i * 0.066, flat - ((j / 4 - 0.5) * 2) ** 2 * 0.012, (j / 4 - 0.5) * 0.078]);
      for (let k = 0; k < 5; k++) kit.box("LeftForeArm", k % 2 ? ink.second : ink.team, [0.609, flat + 0.0012 - ((k - 2) / 2) ** 2 * 0.006, (k - 2) * 0.0125], [0.027, 0.0007, 0.0028]);
    }
    const x = s * 0.104;
    const ankle = (y: number): P3 => [x, y, -0.006];
    if (g.cleats !== "low") kit.cuff(`${L}Leg`, g.cleats === "taped" ? ink.white : ink[g.cleatColor], (t) => ankle(0.082 + 0.08 * t), (t) => 0.0505 + 0.003 * t, 0.006, 16);
    if (!built.socks && (g.socks === "low" || g.socks === "crew")) kit.cuff(`${L}Leg`, ink.white, (t) => ankle((g.socks === "low" ? 0.15 : 0.216) + 0.02 * t), () => (g.socks === "low" ? 0.0485 : 0.0565), 0.004, 16);
    if (on(g.knees, s)) {
      for (const d of [-1, 1]) { kit.box(`${L}Leg`, black, [x + d * 0.082, 0.4, -0.006], [0.007, 0.075, 0.019]); kit.box(`${L}UpLeg`, black, [x + d * 0.09, 0.56, 0], [0.007, 0.08, 0.02]); }
      kit.cuff(`${L}Leg`, black, (t) => [x, 0.325 + 0.03 * t, -0.012], () => 0.073, 0.006, 11);
      for (const d of [-1, 1]) kit.tube(`${L}Leg`, ink.white, [[x + d * 0.087, 0.478, -0.003], [x + d * 0.094, 0.478, -0.003]], 0.017, 8);
      kit.cuff(`${L}UpLeg`, black, (t) => [x, 0.6 + 0.03 * t, 0.002], () => 0.0925, 0.006, 11);
    }
  }

  const cloth = ink[g.towelColor];
  const fold = cloth.clone().multiplyScalar(0.8);
  if (g.towel !== "none") {
    // Tucked in the belt and hanging in three folds, a little wider at the bottom.
    const n = 12, cut = built.towel, long = cut ? 12 : 5, stripe = cut ? ink[cut.second] : cloth;
    const hang = (i: number, j: number, off: number): P3 => {
      const [u, v] = [j / n - 0.5, i / long];
      const wide = (0.062 + 0.034 * v) * (cut?.wide ?? 1), wave = Math.sin(u * 14 + 0.6) * 0.007 * (0.4 + v) + off;
      const y = 0.94 - v * 0.25 * (cut?.long ?? 1) + (off ? 0.014 : 0);
      const [a, d] = [u * wide * 1.55, 0.012 + wave];
      return g.towel === "side" ? [0.222 + d - v * 0.012, y, 0.02 - a] : g.towel === "front" ? [0.085 + a, y, 0.152 + d - v * 0.016] : [-a, y, -0.168 - d + v * 0.02];
    };
    /** Stripes across it, from the bottom up. */
    const dyed = (i: number) => { const k = long - 1 - i; return !!cut && k % 2 === 1 && k < cut.stripes * 2; };
    kit.sheet("Hips", (i, j) => (dyed(i) ? stripe : j % 4 === 1 ? fold : cloth), long, n, (i, j) => hang(i, j, 0));
    kit.sheet("Hips", (i) => (dyed(i) ? stripe : fold), long, n, (i, j) => hang(i, n - j, -0.004));
  }
  const surface = (x: number, y: number, back: boolean) => skin?.(x, y, back) ?? 0.15;
  if (g.backplate) {
    const c = ink[look.away ? "team" : "second"];
    // Rounded off at the bottom, following his back, with a dark edge.
    const place = (i: number, j: number, off: number): P3 => { const v = i / 6, u = (j / 10 - 0.5) * 2; const w = 0.118 * Math.sqrt(Math.max(0.02, 1 - (1 - v) ** 3.2)); const [px, py] = [-u * w, 0.955 + v * 0.135]; return [px, py, -(surface(px, py + 0.03, true) + off)]; };
    kit.sheet("Spine", (i, j) => (i === 0 || j === 0 || j === 9 ? black : c), 6, 10, (i, j) => place(i, j, 0.013));
    kit.sheet("Spine", black, 6, 10, (i, j) => place(i, 10 - j, 0.006));
  }
  if (g.collar) {
    const c = ink[look.away ? "team" : "black"];
    kit.tube("Neck", c, Array.from({ length: 11 }, (_, i): P3 => { const a = Math.PI * (0.08 + (i / 10) * 0.84); return [Math.cos(a) * 0.128, 1.448 - Math.sin(a) * 0.004, -Math.sin(a) * 0.118 - 0.012]; }), Array.from({ length: 11 }, (_, i) => 0.02 + 0.017 * Math.sin((i / 10) * Math.PI)), 12);
  }
  if (g.handwarmer) {
    const c = ink[g.warmerColor];
    const dark = c.clone().multiplyScalar(0.45);
    const n = 16;
    // A padded pouch that lies on his belly and thins out to a strap on each side.
    const pouch = (i: number, j: number): P3 => {
      const u = (j / n - 0.5) * 2, v = (i / 8) * Math.PI;
      const px = u * 0.148;
      const fat = 0.05 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 5)) + 0.004;
      const tall = 0.062 * Math.sqrt(Math.max(0.05, 1 - Math.abs(u) ** 6));
      const y = 1.005 - Math.cos(v) * tall;
      return [px, y, surface(px * 0.96, 1.005, false) - 0.004 + Math.sin(v) ** 0.7 * fat];
    };
    kit.sheet("Hips", (_i, j) => (j === 0 || j === n - 1 ? dark : c), 8, n, pouch);
    for (const d of [-1, 1]) kit.sheet("Hips", dark, 1, 6, (i, j) => { const u = j / 6; const px = d > 0 ? 0.14 + 0.06 * u : -0.2 + 0.06 * u; return [px, 0.992 + i * 0.026, surface(Math.min(0.19, Math.abs(px)), 1.005, false) + 0.006]; });
    // The seam across the middle.
    kit.tube("Hips", dark, Array.from({ length: 9 }, (_, i): P3 => { const p = pouch(4, 2 + i * 1.5); return [p[0], p[1], p[2] + 0.001]; }), 0.0016, 5);
  }
  return kit.build(shape);
}

// ---------------------------------------------------------------------------
// Visors

const GLASS: Record<Exclude<Gear["visor"], "none" | "team">, [color: string, opacity: number, shine: number]> = { clear: ["#DCEBF2", 0.16, 0.05], smoke: ["#1D2226", 0.62, 0.1], black: ["#060708", 0.97, 0.16], ice: ["#4FA6FF", 0.78, 0.4], gold: ["#E0A021", 0.86, 0.45], rose: ["#E0527E", 0.76, 0.35] };
const glass = new Map<string, THREE.Material>();
/** What was built on the bench goes with what it was built as. Only the last few are kept. */
const keepFew = <T extends { dispose: () => void }>(m: Map<string, T>, few: number) => { while (m.size > few) { const [k, x] = m.entries().next().value!; m.delete(k); x.dispose(); } };
const builtGlass = new Map<string, THREE.Material>(), builtShells = new Map<string, THREE.BufferGeometry>();
export function visorMaterial(kind: Exclude<Gear["visor"], "none">, look: TeamLook, made?: VisorMade): THREE.Material {
  if (made) {
    const id = `${made.dark}-${made.shine}`;
    let m = builtGlass.get(id);
    if (!m) { const see = 0.14 + 0.84 * made.dark; builtGlass.set(id, (m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: see, roughness: 0.34 - 0.24 * made.shine, metalness: 0.05 + 0.35 * made.shine, envMapIntensity: 0.25 + 0.9 * made.shine, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: see > 0.9 }))); keepFew(builtGlass, 48); }
    return m;
  }
  const [color, opacity, shine] = kind === "team" ? [(look.colors ?? [look.helmet])[0], 0.84, 0.3] : GLASS[kind];
  const id = `${color}-${opacity}`;
  let m = glass.get(id);
  if (!m) glass.set(id, (m = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.1, metalness: opacity < 0.3 ? 0 : 0.3, emissive: color, emissiveIntensity: opacity < 0.3 ? 0.25 : shine * 0.35, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: opacity > 0.9 })));
  if (!m!.userData.cut) {
    m!.userData.cut = true;
    // Fine scratches that only show close up, where they catch the light.
    m!.onBeforeCompile = (sh) => {
      sh.vertexShader = "varying vec3 vGlass;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlass = position;");
      sh.fragmentShader = "varying vec3 vGlass;\nfloat glassCut(vec2 p) { vec2 c = floor(p); vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5); if (h.x < .72) return 0.; vec2 q = fract(p) - .5; float a = h.y * 6.283; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); return smoothstep(.022, .004, abs(q.y + q.x * q.x * .3)) * smoothstep(.46, .2, abs(q.x)); }\n" + sh.fragmentShader.replace("#include <opaque_fragment>", "{ float close1 = 1. - smoothstep(2.5, 6., length(vViewPosition)); if (close1 > .01) { vec2 g = vec2(atan(vGlass.x, vGlass.z) * 9., vGlass.y * 90.); float s = max(glassCut(g), glassCut(g * 1.9 + 7.3) * .6) * close1; outgoingLight += s * .22; diffuseColor.a = min(1., diffuseColor.a + s * .3); } }\n#include <opaque_fragment>");
      // A thin film on the outside: gold at one angle, violet and blue at another. Drops run down it in the rain, and frost creeps in from its edge.
      sh.uniforms.uLying = LYING; sh.uniforms.uDrench = DRENCHED;
      sh.fragmentShader = "uniform float uLying, uDrench;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", `{
        float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), ph = nv * 7. + vGlass.y * 26.; vec3 film = .5 + .5 * cos(ph + vec3(0., 2.1, 4.2));
        outgoingLight += film * pow(1. - nv, 1.6) * .16 * diffuseColor.a;
        vec2 g = vGlass.xy * vec2(260., 190.), cell = floor(g); float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453), bead = smoothstep(.34, .1, length(fract(g) - .5)) * step(1. - .3 * uDrench, h); outgoingLight += bead * .35; diffuseColor.a = max(diffuseColor.a, bead * .5);
        float frost = smoothstep(.25, .9, uLying) * smoothstep(.5, .0, nv) * (.6 + .4 * h); outgoingLight = mix(outgoingLight, vec3(.7, .76, .82), frost * .6); diffuseColor.a = max(diffuseColor.a, frost * .5);
      }
      #include <opaque_fragment>`);
    };
    m!.customProgramCacheKey = () => "gridiron-visor";
  }
  return m;
}
const shells = new Map<string, THREE.BufferGeometry>();
export function visorGeometry(bones: string[], made?: VisorMade, look?: TeamLook): THREE.BufferGeometry {
  if (made && look) {
    const ink = paintsOf(look), deep = 1 - 0.5 * made.dark, low = ink[made.color].clone().multiplyScalar(deep), high = ink[made.second].clone().multiplyScalar(deep), id = `${bones.length}-${low.getHexString()}-${high.getHexString()}-${made.tall}`;
    let g = builtShells.get(id);
    if (!g) {
      const kit = new Kit(bones), top = 1.612 + 0.043 * made.tall, up = 18;
      kit.sheet("Head", (i) => low.clone().lerp(high, i / (up - 1)), up, 14, (i, j) => { const v = i / up, y = 1.583 + (top - 1.583) * v, u = (y - 1.583) / 0.072; return front(-66 + (j * 132) / 14, y, -0.004 - 0.008 * u); });
      builtShells.set(id, (g = kit.build()!)); keepFew(builtShells, 48);
    }
    return g;
  }
  const id = bones.join();
  let g = shells.get(id);
  if (!g) {
    const kit = new Kit(bones);
    const white = new THREE.Color(1, 1, 1);
    const N = 12;
    const at = (i: number, top: boolean) => front(-66 + (i * 132) / N, top ? 1.655 : 1.583, top ? -0.012 : -0.004);
    for (let i = 0; i < N; i++) kit.quad("Head", white, at(i, false), at(i + 1, false), at(i + 1, true), at(i, true));
    shells.set(id, (g = kit.build()!));
  }
  return g;
}

/** A stand-in for bodies nobody has a name for: test runs and older films. */
export function wearFor(info: PlayLogPlayer): Wear {
  const id = info.num * 977 + info.heightIn * 31 + info.weightLb + info.team * 5000;
  const pos = info.weightLb > 285 ? "OT" : info.weightLb > 232 ? "OLB" : info.num < 20 && info.weightLb > 205 ? "QB" : "WR";
  return { gear: defaultGear({ id, pos }), skin: ["#e3b48c", "#b57e53", "#784a2e", "#5d3822"][id % 4], hair: null, key: `x${id}` };
}
