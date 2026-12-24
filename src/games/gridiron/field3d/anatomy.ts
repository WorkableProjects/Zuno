/**
 * A football player's body from the neck down, modelled in code: hips, thighs, knees, calves, arms, hands and cleats with real
 * anatomy in them. It stands in the skeleton's own starting pose, arms straight out, so the paint, the gear and the bones all
 * keep working. `bodyShape` then makes a corner or a nose tackle out of it.
 */
import * as THREE from "three";
import { Z } from "./gear3d";
import { ZONE } from "./uniforms";

type P3 = [number, number, number];
/** One ring of a limb: where its middle is and how far out it goes in four directions, with rounder or squarer corners. */
interface Ring { at: P3; r: [number, number, number, number]; box?: number; zone: number; bones: Array<[string, number]> }
const TAU = Math.PI * 2;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** A soft hill on a limb: angle, place along it, their widths, and how high. */
type Hill = [angle: number, along: number, wide: number, long: number, high: number];
const hills = (list: readonly Hill[], a: number, t: number): number => {
  let h = 0;
  for (const [a0, t0, w, l, k] of list) { let d = a - a0; d -= Math.round(d / TAU) * TAU; const u = d / w, v = (t - t0) / l, e = u * u + v * v; if (e < 9) h += k * Math.exp(-e); }
  return h;
};

/** Triangles with everything the skinned model needs. */
class Clay {
  pos: number[] = []; idx: number[] = []; wgt: number[] = []; zone: number[] = []; swell: number[] = [];
  constructor(private bones: string[]) {}
  vert(p: P3, zone: number, bones: Array<[string, number]>, swell = 0) {
    this.pos.push(...p); this.zone.push(zone); this.swell.push(swell);
    const list = bones.filter(([, w]) => w > 0.001).slice(0, 4), total = list.reduce((n, [, w]) => n + w, 0) || 1;
    for (let k = 0; k < 4; k++) { this.idx.push(list[k] ? Math.max(0, this.bones.indexOf(list[k][0])) : 0); this.wgt.push(list[k] ? list[k][1] / total : 0); }
  }
  /** Three corners made before, by number, copied out so that zones never blend. */
  tris: number[] = [];
  geometry(): THREE.BufferGeometry {
    const n = this.tris.length, g = new THREE.BufferGeometry();
    const pull = (from: number[], size: number) => { const out = new Float32Array(n * size); this.tris.forEach((v, i) => { for (let k = 0; k < size; k++) out[i * size + k] = from[v * size + k]; }); return out; };
    const zone = new Float32Array(n), swell = pull(this.swell, 1);
    // A triangle is one thing: whatever its first corner is.
    for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) zone[i + k] = this.zone[this.tris[i]];
    g.setAttribute("position", new THREE.BufferAttribute(pull(this.pos, 3), 3));
    g.computeVertexNormals();
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(Uint16Array.from(pull(this.idx, 4)), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(pull(this.wgt, 4), 4));
    g.setAttribute("zone", new THREE.BufferAttribute(zone, 1));
    g.setAttribute("swell", new THREE.BufferAttribute(swell, 1));
    return g;
  }
  /** Skin over a row of rings. `u` and `v` are the ring's two axes; `flip` turns the skin the other way out: which way that is depends on the axes and on the side. */
  loft(rings: Ring[], sides: number, u: P3, v: P3, flip: boolean, bump: (angle: number, ring: Ring) => [number, number] = () => [0, 0], caps: [boolean, boolean] = [false, false]) {
    const first = this.zone.length;
    rings.forEach((ring) => {
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU, [c, s] = [Math.cos(a), Math.sin(a)];
        const [ru, rv] = [c >= 0 ? ring.r[0] : ring.r[2], s >= 0 ? ring.r[1] : ring.r[3]];
        const e = ring.box ?? 1;
        const [x, y] = [Math.sign(c) * Math.abs(c) ** e * ru, Math.sign(s) * Math.abs(s) ** e * rv];
        const [h, w] = bump(a, ring), l = Math.hypot(x, y) || 1, k = 1 + h / l;
        this.vert([0, 1, 2].map((q) => ring.at[q] + u[q] * x * k + v[q] * y * k) as P3, ring.zone, ring.bones, w);
      }
    });
    const tri = (a: number, b: number, c: number) => (flip ? this.tris.push(a, c, b) : this.tris.push(a, b, c));
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
      const [a, b] = [first + r * sides + i, first + r * sides + ((i + 1) % sides)], [c, d] = [a + sides, b + sides];
      tri(a, b, d); tri(a, d, c);
    }
    for (const end of [0, 1]) if (caps[end]) {
      const ring = rings[end ? rings.length - 1 : 0], base = first + (end ? rings.length - 1 : 0) * sides, mid = this.zone.length;
      this.vert(ring.at, ring.zone, ring.bones);
      for (let i = 0; i < sides; i++) { const [a, b] = [base + i, base + ((i + 1) % sides)]; if (end) tri(a, b, mid); else tri(b, a, mid); }
    }
  }
}
/** Rows of numbers filled in smoothly between the ones that are given. The first of each is the place along the limb. */
function rows(table: number[][], n: number, keep: number[] = []): number[][] {
  const [lo, hi] = [table[0][0], table[table.length - 1][0]], out: number[][] = [];
  const places = [...Array.from({ length: n + 1 }, (_, i) => mix(lo, hi, i / n)), ...keep].sort((a, b) => (hi > lo ? a - b : b - a));
  for (const t of places) {
    let i = 0;
    while (i < table.length - 2 && (hi > lo ? table[i + 1][0] < t : table[i + 1][0] > t)) i++;
    const [p, a, b, q] = [table[Math.max(0, i - 1)], table[i], table[i + 1], table[Math.min(table.length - 1, i + 2)]], u = (t - a[0]) / (b[0] - a[0]);
    out.push(a.map((_, k) => (k ? 0.5 * (2 * a[k] + (b[k] - p[k]) * u + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * u * u + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * u * u * u) : t)));
  }
  return out;
}

const LEG = 0.104, ARM = 1.343;
// Height, how far the middle is out and forward, then front, outside, back and inside.
const THIGH = [
  [0.97, 0.004, -0.004, 0.107, 0.1156, 0.1263, 0.0963], [0.9, 0.003, -0.004, 0.1134, 0.1198, 0.1305, 0.1027], [0.82, 0.002, 0, 0.1166, 0.1166, 0.1156, 0.1049], [0.74, 0, 0.002, 0.1145, 0.1102, 0.1049, 0.0974],
  [0.66, -0.001, 0.003, 0.107, 0.1006, 0.0963, 0.0888], [0.59, -0.002, 0.003, 0.0938, 0.0875, 0.0854, 0.0802], [0.53, -0.002, 0.002, 0.0842, 0.0781, 0.072, 0.074], [0.485, -0.002, 0.002, 0.083, 0.074, 0.066, 0.071], [0.44, -0.001, -0.002, 0.075, 0.074, 0.078, 0.071], [0.4, 0, -0.005, 0.072, 0.077, 0.09, 0.073],
];
const CALF = [
  [0.41, 0, -0.005, 0.05, 0.056, 0.06, 0.053], [0.38, 0.001, -0.007, 0.055, 0.065, 0.078, 0.062], [0.335, 0.002, -0.008, 0.054, 0.068, 0.083, 0.064], [0.28, 0.001, -0.007, 0.051, 0.06, 0.071, 0.057],
  [0.22, 0, -0.005, 0.047, 0.05, 0.057, 0.048], [0.16, 0, -0.004, 0.043, 0.043, 0.048, 0.042], [0.115, 0, -0.004, 0.044, 0.044, 0.05, 0.043], [0.07, 0, -0.002, 0.046, 0.04, 0.05, 0.04],
];
/** Quads in front with the teardrop above the knee, hamstrings behind, the kneecap, and the two heads of the calf. */
const LEG_HILLS: Hill[] = [[0.5, 0.71, 0.5, 0.12, 0.008], [-0.55, 0.6, 0.42, 0.055, 0.011], [0.62, 0.59, 0.42, 0.06, 0.007], [Math.PI - 0.55, 0.68, 0.45, 0.12, 0.007], [Math.PI + 0.55, 0.68, 0.45, 0.12, 0.007], [0, 0.487, 0.42, 0.03, 0.008], [Math.PI, 0.9, 0.9, 0.07, 0.008]];
const CALF_HILLS: Hill[] = [[Math.PI - 0.6, 0.345, 0.5, 0.05, 0.008], [Math.PI + 0.6, 0.33, 0.5, 0.055, 0.01], [Math.PI, 0.2, 0.35, 0.08, 0.004], [0.15, 0.3, 0.3, 0.1, 0.003], [Math.PI / 2, 0.108, 0.35, 0.016, 0.006], [-Math.PI / 2, 0.112, 0.35, 0.016, 0.006]];
// Out along the arm, how far the middle is up and forward, then top, front, underneath and back.
const ARMS = [
  [0.165, 0, 0, 0.088, 0.084, 0.082, 0.086], [0.225, 0.003, 0, 0.087, 0.084, 0.074, 0.084], [0.275, 0.002, 0, 0.079, 0.076, 0.068, 0.078], [0.325, 0, 0.001, 0.068, 0.07, 0.067, 0.072], [0.375, 0, 0.002, 0.061, 0.069, 0.066, 0.069],
  [0.425, 0, 0, 0.055, 0.06, 0.057, 0.06], [0.462, 0, -0.002, 0.051, 0.052, 0.05, 0.055], [0.495, 0, 0.001, 0.054, 0.059, 0.052, 0.055], [0.535, 0, 0.002, 0.056, 0.064, 0.054, 0.056], [0.585, 0, 0.001, 0.05, 0.056, 0.048, 0.05], [0.635, 0, 0, 0.041, 0.047, 0.039, 0.043], [0.675, 0, 0, 0.034, 0.042, 0.032, 0.039], [0.7, 0, 0, 0.031, 0.04, 0.03, 0.038],
];
/** Deltoid cap, biceps, the horseshoe of the triceps, and the muscles that turn the wrist. */
const ARM_HILLS: Hill[] = [[0.1, 0.245, 0.75, 0.045, 0.01], [Math.PI / 2 + 0.1, 0.372, 0.55, 0.045, 0.012], [-Math.PI / 2 - 0.35, 0.345, 0.4, 0.055, 0.009], [-Math.PI / 2 + 0.45, 0.36, 0.35, 0.05, 0.008], [0.55, 0.52, 0.45, 0.045, 0.009], [Math.PI - 0.4, 0.53, 0.5, 0.05, 0.006], [-Math.PI / 2, 0.46, 0.3, 0.018, 0.005]];

// Up the trunk: height, how far the middle is forward, then front, side and back. Loose cloth to the ribs, the rim of the pads
// standing out over it, the plates of the chest, and in to the collar.
const TRUNK = [
  [0.945, 0, 0.11, 0.196, 0.116], [0.985, 0, 0.126, 0.205, 0.128], [1.02, 0, 0.139, 0.211, 0.141], [1.06, 0, 0.138, 0.21, 0.139], [1.11, 0, 0.138, 0.214, 0.137], [1.16, 0, 0.146, 0.223, 0.143], [1.2, 0, 0.158, 0.231, 0.153], [1.222, 0, 0.169, 0.236, 0.163],
  [1.26, 0, 0.176, 0.239, 0.171], [1.31, 0, 0.176, 0.238, 0.176], [1.355, 0, 0.167, 0.232, 0.176], [1.395, -0.002, 0.149, 0.216, 0.168], [1.424, -0.005, 0.126, 0.186, 0.151], [1.446, -0.008, 0.106, 0.144, 0.13], [1.46, -0.01, 0.094, 0.112, 0.112], [1.466, -0.01, 0.088, 0.102, 0.104], [1.455, -0.01, 0.083, 0.095, 0.097], [1.42, -0.01, 0.078, 0.088, 0.092],
];
// Out along the sleeve: how far the middle is up and forward, then top, front, underneath and back. The hard cap of the pad, then
// a short sleeve that grips the arm.
const SLEEVE = [
  [0.12, 0, 0, 0.09, 0.1, 0.06, 0.1], [0.17, 0, 0, 0.101, 0.122, 0.078, 0.122], [0.22, 0, 0, 0.106, 0.13, 0.092, 0.13], [0.265, 0, 0, 0.104, 0.126, 0.098, 0.126], [0.3, 0, 0, 0.097, 0.114, 0.097, 0.114],
  [0.33, 0, 0, 0.087, 0.099, 0.092, 0.099], [0.355, 0, 0, 0.079, 0.088, 0.085, 0.088], [0.37, 0, 0, 0.076, 0.083, 0.081, 0.083],
];
/** How far the neck of the shirt is cut down in front, by how far across: a V. The paint asks the same question. */
export const VEE = { deep: 0.088, wide: 0.075 } as const;
/** The jersey, pulled over the pads. */
function shirt(clay: Clay, fine: boolean) {
  const up = (y: number): Array<[string, number]> => {
    const a = smooth(1, 1.09, y), b = smooth(1.1, 1.2, y), c = smooth(1.19, 1.29, y);
    return [["Hips", 1 - a], ["Spine", a * (1 - b)], ["Spine1", b * (1 - c)], ["Spine2", c]];
  };
  const last = TRUNK.length - 3, body = rows(TRUNK.slice(0, last), fine ? 30 : 15).concat(TRUNK.slice(last));
  const first = clay.zone.length;
  clay.loft(body.map(([y, z, f, w, b]) => ({ at: [0, y, z], r: [f, w, b, w], box: 0.86, zone: ZONE.jersey, bones: up(y) }) as Ring), fine ? 48 : 26, [0, 0, 1], [1, 0, 0], false, (a, ring) => {
    const y = ring.at[1], front = Math.max(0, Math.cos(a)), back = Math.max(0, -Math.cos(a)), side = Math.sin(a);
    // Two plates in front with a channel between, two over the shoulder blades, and the cloth hanging in behind the belt.
    const plate = smooth(1.2, 1.25, y) * smooth(1.45, 1.38, y);
    return [plate * (0.007 * front * Math.exp(-(((Math.abs(side) - 0.42) / 0.26) ** 2)) - 0.006 * front * Math.exp(-((side / 0.1) ** 2)) + 0.008 * back * Math.exp(-(((Math.abs(side) - 0.45) / 0.26) ** 2)) - 0.005 * back * Math.exp(-((side / 0.12) ** 2))) + 0.006 * Math.exp(-(((y - 1.03) / 0.03) ** 2)) * (0.5 + 0.5 * Math.cos(a * 5 + 1)), 0];
  });
  // A V in front.
  for (let v = first; v < clay.zone.length; v++) {
    const [x, y, z] = [clay.pos[v * 3], clay.pos[v * 3 + 1], clay.pos[v * 3 + 2]];
    if (y > 1.36 && z > 0) clay.pos[v * 3 + 1] = y - smooth(1.36, 1.462, y) * smooth(0.015, 0.075, z) * (0.012 + VEE.deep * Math.max(0, 1 - Math.abs(x) / VEE.wide));
  }
  // The undershirt in the V, and the base of the neck coming out of it.
  const under = ([[1.33, 0.004, 0.15, 0.13, 0.12], [1.385, 0, 0.12, 0.112, 0.104], [1.415, -0.006, 0.088, 0.088, 0.09], [1.43, -0.01, 0.073, 0.079, 0.082], [1.428, -0.01, 0.064, 0.07, 0.072]] as const).map(([y, z, f, w, b]) => ({ at: [0, y, z], r: [f, w, b, w], zone: Z.keep, bones: [["Spine2", 1]] }) as Ring);
  clay.loft(under, fine ? 32 : 16, [0, 0, 1], [1, 0, 0], false);
  const throat = ([[1.37, 0, 0.1, 0.1, 0.09, 0.7], [1.43, -0.012, 0.07, 0.08, 0.078, 0.6], [1.47, -0.016, 0.058, 0.066, 0.066, 0.3], [1.52, -0.014, 0.056, 0.062, 0.064, 0]] as const).map(([y, z, f, w, b, low]) => ({ at: [0, y, z], r: [f, w, b, w], zone: Z.skin, bones: [["Spine2", low], ["Neck", 1 - low]] }) as Ring);
  clay.loft(rows(throat.map((q) => [q.at[1], q.at[2], ...q.r]), fine ? 10 : 5).map(([y, z, f, w, b]) => { const low = 0.7 * smooth(1.5, 1.38, y); return { at: [0, y, z], r: [f, w, b, w], zone: Z.skin, bones: [["Spine2", low], ["Neck", 1 - low]] } as Ring; }), fine ? 32 : 16, [0, 0, 1], [1, 0, 0], false, (a) => [0.006 * Math.exp(-(((Math.abs(Math.sin(a)) - 0.55) / 0.22) ** 2)) * Math.max(0, Math.cos(a)), 0]);
  for (const s of [1, -1]) {
    const side = s > 0 ? "Left" : "Right";
    // The hem turns under and closes on the arm.
    const cap = rows(SLEEVE, fine ? 16 : 8).concat([[0.369, 0, 0, 0.072, 0.079, 0.077, 0.079], [0.355, 0, 0, 0.062, 0.066, 0.064, 0.066], [0.33, 0, 0, 0.05, 0.05, 0.05, 0.05]]);
    clay.loft(cap.map(([x, cy, cz, t, f, u, k]) => {
      const arm = 0.94 * smooth(0.19, 0.325, x), root = smooth(0.25, 0.15, x);
      return { at: [s * x, ARM + cy, cz], r: [t, f, u, k], box: 0.92, zone: ZONE.jersey, bones: [[`${side}Arm`, arm], [`${side}Shoulder`, (1 - arm) * (1 - root * 0.6)], ["Spine2", (1 - arm) * root * 0.6]] } as Ring;
    }), fine ? 34 : 18, [0, 1, 0], [0, 0, 1], s < 0, (a, ring) => {
      const x = Math.abs(ring.at[0]);
      // Cloth gathers under the arm and flares a little at the hem.
      return [0.004 * Math.max(0, -Math.cos(a)) * Math.sin(a * 7 + x * 40) * smooth(0.2, 0.3, x) - 0.0035 * Math.exp(-(((x - 0.352) / 0.007) ** 2)) + 0.002 * smooth(0.352, 0.37, x) * Math.sin(a * 9 + 1), 0];
    });
  }
}

export function anatomyOf(names: string[], fine: boolean): THREE.BufferGeometry {
  const clay = new Clay(names);
  const [legN, legS, armN, armS, handS] = fine ? [40, 36, 40, 30, 10] : [20, 18, 20, 14, 6];
  shirt(clay, fine);
  // Hips and seat, one piece under the shirt.
  const HIPS = [[0.99, 0, 0.108, 0.176, 0.112], [1.003, 0, 0.135, 0.199, 0.139], [0.998, 0, 0.139, 0.203, 0.143], [0.965, 0, 0.135, 0.206, 0.144], [0.915, 0, 0.12, 0.214, 0.149], [0.87, 0, 0.104, 0.196, 0.128], [0.838, 0, 0.074, 0.13, 0.08], [0.822, 0, 0.03, 0.05, 0.03]];
  clay.loft(HIPS.slice(0, 2).concat(rows(HIPS.slice(2), fine ? 18 : 10)).map(([y, z, f, w, b]) => ({ at: [0, y, z], r: [f, w, b, w], zone: ZONE.pants, bones: [["Hips", 1]] })), fine ? 40 : 24, [0, 0, 1], [1, 0, 0], true, (a, ring) => {
    // Two halves behind, and a hollow between them.
    const back = Math.cos(a) < 0 ? -Math.cos(a) : 0, split = Math.exp(-((Math.sin(a) / 0.13) ** 2)) * back;
    return [-0.02 * split * smooth(1.01, 0.93, ring.at[1]) + 0.006 * back * (1 - split) * Math.exp(-(((ring.at[1] - 0.93) / 0.05) ** 2)), 0];
  });
  for (const s of [1, -1]) {
    const side = s > 0 ? "Left" : "Right", flip = s < 0;
    const leg = (table: number[][], n: number, sides: number, zone: number, map: readonly Hill[], top: string, low: string, joint: number, soft: number, keep: number[] = []) => clay.loft(rows(table, n, keep).map(([y, cx, cz, f, o, b, i]) => {
      const w = 1 - smooth(joint - soft, joint + soft, y), hip = top.endsWith("UpLeg") ? 0.55 * smooth(0.86, 0.97, y) : 0;
      return { at: [s * (LEG + cx), y, cz], r: [f, o, b, i], zone, bones: [[top, (1 - w) * (1 - hip)], [low, w], ["Hips", hip]] } as Ring;
    }), sides, [0, 0, 1], [s, 0, 0], !flip, (a, ring) => { const h = hills(map, a, ring.at[1]); return [h * 0.55, h]; });
    // Trousers down to just under the knee, with a hem that grips.
    leg(THIGH, legN, legS, ZONE.pants, LEG_HILLS, `${side}UpLeg`, `${side}Leg`, 0.478, 0.045);
    clay.loft([[0.404, 0.073, 0.077, 0.09, 0.073], [0.398, 0.077, 0.081, 0.094, 0.077], [0.386, 0.077, 0.081, 0.095, 0.077], [0.374, 0.075, 0.079, 0.093, 0.075], [0.37, 0.058, 0.064, 0.074, 0.06]].map(([y, f, o, b, i]) => ({ at: [s * LEG, y, -0.005], r: [f, o, b, i], zone: ZONE.pants, bones: [[`${side}Leg`, 1]] }) as Ring), legS, [0, 0, 1], [s, 0, 0], !flip);
    leg(CALF, Math.round(legN * 0.8), legS, Z.sock, CALF_HILLS, `${side}Leg`, `${side}Foot`, 0.085, 0.03);

    // ---------- Arm ----------
    const [upper, fore] = s > 0 ? [Z.armL, Z.foreL] : [Z.armR, Z.foreR];
    clay.loft(rows(ARMS, armN).map(([x, cy, cz, t, f, u, k]) => {
      const w = smooth(0.427, 0.497, x), root = 1 - smooth(0.17, 0.235, x);
      return { at: [s * x, ARM + cy, cz], r: [t, f, u, k], zone: x < 0.462 ? upper : fore, bones: [[`${side}Arm`, (1 - w) * (1 - root)], [`${side}ForeArm`, w], [`${side}Shoulder`, root * 0.8]] } as Ring;
    }), armS, [0, 1, 0], [0, 0, 1], flip, (a, ring) => { const h = hills(ARM_HILLS, a, Math.abs(ring.at[0])); return [h * 0.5, h]; });

    // ---------- Hand ----------
    const zone = s > 0 ? Z.handL : Z.handR;
    const [hand, knuckles, tips, thumb] = [`${side}Hand`, `${side}Knuckles`, `${side}Fingertips`, `${side}Thumb`];
    const palm = [[0.688, 0.029, 0.037, 0.028, 0.036], [0.705, 0.025, 0.04, 0.026, 0.037], [0.725, 0.022, 0.047, 0.026, 0.044], [0.745, 0.021, 0.05, 0.024, 0.049], [0.762, 0.02, 0.05, 0.019, 0.049], [0.774, 0.016, 0.046, 0.013, 0.045]];
    clay.loft(rows(palm, fine ? 10 : 5).map(([x, t, f, u, k]) => ({ at: [s * x, ARM, 0], r: [t, f, u, k], box: 0.72, zone, bones: [[`${side}ForeArm`, 1 - smooth(0.68, 0.7, x)], [hand, 1]] }) as Ring), armS, [0, 1, 0], [0, 0, 1], flip, (a, ring) => {
      // The ball of the thumb, and a ridge of knuckles across the back.
      const x = Math.abs(ring.at[0]);
      return [hills([[2.35, 0.722, 0.5, 0.02, 0.011], [-2.4, 0.73, 0.5, 0.025, 0.006], [0, 0.762, 1.2, 0.008, 0.003]], a, x), 0];
    }, [false, true]);
    for (let f = 0; f < 4; f++) {
      const z = 0.0375 - f * 0.0248, tip = [0.858, 0.868, 0.861, 0.843][f], r = [0.0118, 0.0122, 0.0118, 0.0104][f], half = mix(0.772, tip, 0.44);
      const rings: Array<[number, number]> = [[0.762, 1], [0.779, 1.08], [half - 0.008, 0.95], [half, 1.05], [half + 0.008, 0.95], [mix(half, tip, 0.62), 0.92], [tip - 0.007, 0.78], [tip - 0.001, 0.4]];
      clay.loft(rings.map(([x, k]) => ({ at: [s * x, ARM - 0.002, z + (z > 0 ? 1 : -1) * 0.05 * Math.max(0, x - 0.77) * Math.abs(z) * 10], r: [r * k * 1.02, r * k, r * k, r * k], zone, bones: x < half ? [[knuckles, x < 0.77 ? 0.5 : 1], [hand, x < 0.77 ? 0.5 : 0]] : [[tips, x < half + 0.004 ? 0.5 : 1], [knuckles, x < half + 0.004 ? 0.5 : 0]] }) as Ring), handS, [0, 1, 0], [0, 0, 1], flip, undefined, [false, true]);
    }
    const [from, to]: [P3, P3] = [[0.7, ARM - 0.012, 0.032], [0.782, ARM - 0.022, 0.09]];
    clay.loft(([[0, 0.0165], [0.25, 0.0165], [0.5, 0.0135], [0.62, 0.0145], [0.82, 0.013], [0.95, 0.009], [1, 0.004]] as Array<[number, number]>).map(([u, r]) => ({ at: [s * mix(from[0], to[0], u), mix(from[1], to[1], u), mix(from[2], to[2], u)], r: [r * 0.92, r, r * 0.92, r], zone, bones: [[thumb, u < 0.12 ? 0.6 : 1], [hand, u < 0.12 ? 0.4 : 0]] }) as Ring), handS, [0, 1, 0], [s * -0.577, 0, 0.816], flip, undefined, [false, true]);

    // ---------- Cleat ----------
    const foot = (z: number): Array<[string, number]> => { const w = smooth(0.075, 0.125, z); return [[`${side}Foot`, 1 - w], [`${side}ToeBase`, w]]; };
    // From heel to toe: height of the top, half the width outside and inside.
    const LAST = [[-0.083, 0.07, 0.016, 0.016], [-0.076, 0.094, 0.028, 0.027], [-0.055, 0.106, 0.037, 0.035], [-0.02, 0.108, 0.039, 0.036], [0.015, 0.106, 0.04, 0.036], [0.045, 0.098, 0.043, 0.038], [0.08, 0.08, 0.048, 0.042], [0.115, 0.064, 0.051, 0.045], [0.145, 0.053, 0.049, 0.044], [0.17, 0.043, 0.04, 0.037], [0.186, 0.034, 0.026, 0.026], [0.193, 0.026, 0.01, 0.011]];
    const last = rows(LAST, fine ? 30 : 15);
    clay.loft(last.map(([z, top, o, i]) => { const mid = 0.027; return { at: [s * LEG, mid, z], r: [top - mid, o, 0.008, i], box: mix(0.86, 0.7, smooth(0.02, 0.1, z)), zone: Z.shoe, bones: foot(z) } as Ring; }), fine ? 26 : 16, [0, 1, 0], [s, 0, 0], !flip, (a, ring) => {
      // Tongue and laces stand up a little; the toe box has a crease behind it.
      const z = ring.at[2], up = Math.max(0, Math.cos(a));
      return [0.004 * up ** 6 * smooth(-0.005, 0.02, z) * (1 - smooth(0.075, 0.095, z)) - 0.003 * up ** 2 * Math.exp(-(((z - 0.108) / 0.008) ** 2)), 0];
    }, [true, true]);
    // A padded collar round the ankle.
    clay.loft(Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI; return { at: [s * LEG, 0.1 + Math.sin(a) * 0.012, -0.012], r: [0.055 + Math.cos(a) * 0.007, 0.041 + Math.cos(a) * 0.006, 0.058 + Math.cos(a) * 0.007, 0.039 + Math.cos(a) * 0.006], zone: Z.shoe, bones: [[`${side}Foot`, 1]] } as Ring; }), fine ? 24 : 14, [0, 0, 1], [s, 0, 0], flip);
    // The plate, narrower under the arch, and the studs in it.
    const plate = last.map(([z, , o, i]) => { const arch = 1 - 0.16 * Math.exp(-(((z - 0.015) / 0.035) ** 2)); return [z, (o + 0.004) * arch, (i + 0.004) * arch]; });
    clay.loft(plate.map(([z, o, i]) => ({ at: [s * LEG, 0.021, z], r: [0.0085, o, 0.0075, i], box: 0.45, zone: Z.sole, bones: foot(z) }) as Ring), 10, [0, 1, 0], [s, 0, 0], !flip, undefined, [true, true]);
    for (const [x, z] of [[0.028, -0.055], [-0.026, -0.055], [0.033, 0.075], [-0.028, 0.078], [0.036, 0.115], [-0.03, 0.118], [0.018, 0.155], [-0.014, 0.158]]) clay.loft([[0.016, 0.0085], [0.003, 0.0055], [0.0015, 0.004]].map(([y, r]) => ({ at: [s * (LEG + x), y, z], r: [r, r, r, r], zone: Z.sole, bones: foot(z) }) as Ring), 6, [0, 0, 1], [s, 0, 0], !flip, undefined, [false, true]);
  }
  return clay.geometry();
}
