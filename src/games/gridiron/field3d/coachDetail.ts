/** The small things on a coach that make him somebody: his club's mark, cut hair, brows, ribbing, seams, a pack on his belt, and laces. */
import * as THREE from "three";
import { hairInk, type CoachLook } from "../gmCoachLook";
import { hashSeed, mulberry32 } from "../gmRandom";
import { P } from "../sim/physics/body";
import { skinAt } from "./head";
import type { StadiumTeam } from "./look";
import { canvas, drawCrest } from "./paint";
import { trunkAt } from "./tailor";

type P3 = [number, number, number];
export interface Pen { add(g: THREE.BufferGeometry, hex: string | THREE.Color): Pen; tube(pts: P3[], r: number, hex: string, n?: number): Pen }
const marks = new Map<string, THREE.MeshStandardMaterial>();
/** The club's mark, sewn on: one texture a club. */
export function markOf(team: StadiumTeam): THREE.MeshStandardMaterial {
  const key = JSON.stringify([team.id, team.colors, team.logo.design ?? null, team.logo.image ? hashSeed(String((team.logo.image as { data?: string }).data ?? "x")) : 0, team.name]), had = marks.get(key);
  if (had) return had;
  const [c, g] = canvas(256, 256);
  drawCrest(g, team, 128, 128, 232);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // A picture that is still on its way is drawn once more when it is here.
  if (team.logo.image) for (const wait of [400, 1500, 4000]) setTimeout(() => { g.clearRect(0, 0, 256, 256); drawCrest(g, team, 128, 128, 232); map.needsUpdate = true; }, wait);
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.25, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  marks.set(key, m);
  return m;
}
/** A patch that lies on a surface: `at(u, v)` says where, from the lower left to the upper right. */
function patch(at: (u: number, v: number) => P3, n = 9): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos.push(...at(i / n, j / n)); uv.push(i / n, j / n); if (i < n && j < n) { const a = j * (n + 1) + i, b = a + n + 1; index.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** His club on his chest, over the heart, and on the front of his cap. */
export function clubMarks(l: CoachLook, team: StadiumTeam | undefined, shape: (p: P3) => void, face: (p: P3) => void): Array<{ part: number; geo: THREE.BufferGeometry; mat: THREE.Material }> {
  if (!team?.logo) return [];
  const out: Array<{ part: number; geo: THREE.BufferGeometry; mat: THREE.Material }> = [], mat = markOf(team);
  if (l.top !== "suit") out.push({ part: P.chest, mat, geo: patch((u, v) => { const p = trunkAt(l, 0.62 - (0.5 - u) * 0.4, 1.262 + v * 0.062, 0.006); shape(p); return p; }) });
  if (l.hat === "cap" || l.hat === "visor" || l.hat === "beanie") {
    const half = l.hat === "visor" ? 0.17 : 0.31, low = l.hat === "visor" ? 1.652 : l.hat === "beanie" ? 1.69 : 1.672, high = l.hat === "visor" ? 0.034 : 0.056;
    out.push({ part: P.head, mat, geo: patch((u, v) => { const a = (u - 0.5) * 2 * half, y = low + v * high, r = l.hat === "visor" ? 1 : Math.sqrt(Math.max(0.05, 1 - ((y - 1.651) / (l.hat === "beanie" ? 0.127 : 0.105)) ** 2)), p: P3 = [Math.sin(a) * 0.1 * r, y, Math.cos(a) * (0.1145 * r) - 0.001]; face(p); return p; }) });
  }
  return out;
}

const scalp = (n: number, low: number, each: (x: number, y: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) { const y = 1 - (i / n) * (1 - low), a = i * 2.39996, s = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * s, z = Math.sin(a) * s; if ((z > 0.55 && y < 0.55) || (z > 0.15 && y < 0.12 && Math.abs(x) > 0.5)) continue; each(x, y, z, i); } };
/** The cuts players wear, each as itself. False for one that a coach can have too, which is drawn with his. */
export function ownHair(cut: string, pen: Pen, hex: string, covered: boolean): boolean {
  const base = new THREE.Color(hex), tone = (k: number) => base.clone().multiplyScalar(k), cap = (r: number, y0: number, down: number, tilt: number) => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * down).rotateX(tilt).scale(0.0835 + r, 0.101 + r, 0.0975 + r).translate(0, y0, -0.012);
  const lump = (x: number, y: number, z: number, out: number, r: number, k: number) => pen.add(new THREE.IcosahedronGeometry(r, 1).translate(x * (0.083 + out), 1.634 + y * (0.1 + out), z * (0.096 + out) - 0.011), tone(k));
  if (cut === "buzz") { pen.add(cap(0.0032, 1.632, 0.58, -0.4), tone(1.15)); return true; }
  if (cut === "fade" || cut === "flat") {
    // Down to the skin at the sides, and longer above.
    pen.add(cap(0.0028, 1.632, 0.56, -0.42), tone(1.5));
    if (!covered) { pen.add(cap(0.008, 1.638, 0.36, -0.1), hex); if (cut === "flat") pen.add(new THREE.CylinderGeometry(0.079, 0.084, 0.044, 28).scale(1, 1, 1.12).translate(0, 1.722, -0.01), hex); else scalp(210, 0.42, (x, y, z, i) => lump(x, y, z, 0.007, 0.0062, 0.8 + (i % 5) * 0.09)); }
    return true;
  }
  if (cut === "waves") {
    pen.add(cap(0.0046, 1.632, 0.57, -0.4), hex);
    if (!covered) for (let k = 0; k < 6; k++) { const a = 0.28 + k * 0.17; pen.tube(Array.from({ length: 25 }, (_, i): P3 => { const u = (i / 24) * Math.PI * 2; return [Math.sin(a) * Math.sin(u) * 0.0888, 1.632 + Math.cos(a) * 0.1062 + Math.sin(u * 9) * 0.0012, Math.sin(a) * Math.cos(u) * 0.1028 - 0.012]; }), 0.0024, `#${tone(k % 2 ? 0.7 : 1.35).getHexString()}`, 48); }
    return true;
  }
  if (cut === "afro" || cut === "curls") {
    const big = cut === "afro" ? 0.034 : 0.012;
    pen.add(cap(covered ? 0.006 : big * 0.8, 1.636, 0.62, -0.42), hex);
    scalp(cut === "afro" ? 420 : 230, -0.32, (x, y, z, i) => { if (covered && y > 0.1) return; lump(x, y, z, covered ? 0.012 : big, cut === "afro" ? 0.0115 : 0.0135, 0.72 + ((i * 7) % 9) * 0.07); });
    return true;
  }
  if (cut === "rows") {
    pen.add(cap(0.002, 1.632, 0.57, -0.4), tone(1.7));
    for (let i = -5; i <= 5; i++) { const u = i / 5.6, x = Math.sin(u * 1.45), r = Math.sqrt(Math.max(0.02, 1 - x * x)); if (!covered) pen.tube(Array.from({ length: 15 }, (_, k): P3 => { const a = -0.72 + (k / 14) * 2.55; return [x * 0.087, 1.632 + Math.cos(a) * 0.105 * r, -Math.sin(a) * 0.1 * r - 0.012]; }), 0.0058, hex, 20); pen.tube([[x * 0.085, 1.61, -0.103 * r - 0.006], [x * 0.08, 1.555, -0.108], [x * 0.076, 1.5, -0.1]], 0.0052, hex, 8); }
    return true;
  }
  if (cut === "locs") {
    pen.add(cap(0.007, 1.633, 0.58, -0.42), hex);
    for (let i = 0; i < 34; i++) {
      const a = 0.62 + (i / 33) * (Math.PI * 2 - 1.24), s = Math.sin(a), c = Math.cos(a), far = 0.09 + (i % 3) * 0.006, long = 0.105 + ((i * 5) % 7) * 0.008 + (c < 0 ? 0.03 : 0), ink = `#${tone(0.75 + ((i * 3) % 5) * 0.14).getHexString()}`;
      pen.tube([[s * 0.03, 1.738, c * 0.034 - 0.012], [s * 0.074, 1.71, c * 0.082 - 0.012], [s * far * 1.04, 1.64, c * far * 1.16 - 0.01], [s * far * 1.1, 1.64 - long * 0.55, c * far * 1.2 - 0.008], [s * far * 1.06, 1.64 - long, c * far * 1.12 - 0.006]].slice(covered ? 2 : 0) as P3[], 0.0078, ink, 14);
    }
    return true;
  }
  if (cut === "bun") {
    pen.add(cap(0.0055, 1.632, 0.58, -0.4), hex);
    if (!covered) for (let i = -7; i <= 7; i++) { const x = (i / 7) * 0.078, d = x * x; pen.tube([[x, 1.692 - d * 5, 0.074 - d * 6], [x * 0.95, 1.737 - d * 6.4, 0.01], [x * 0.7, 1.728 - d * 5, -0.062], [x * 0.2, 1.706, -0.104]], 0.0052, `#${tone(i % 2 ? 0.8 : 1.15).getHexString()}`, 12); }
    pen.add(new THREE.SphereGeometry(0.031, 18, 14).translate(0, 1.71, -0.126), hex); pen.add(new THREE.TorusGeometry(0.018, 0.0045, 8, 20).rotateX(0.5).translate(0, 1.706, -0.102), "#15171A");
    return true;
  }
  return cut === "bald";
}

/** Cut hair is hairs: short ones lying the way they grow, over the shape underneath. */
export function hairOf(l: CoachLook, pen: Pen, covered: boolean, done = false) {
  const base = new THREE.Color(hairInk(l)), r = mulberry32(hashSeed("hair", l.hair, l.hairColor, l.heightIn)), gray = l.age >= 2 ? 0.12 * (l.age - 1) : 0;
  const strand = (a: P3, b: P3, wide: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = d.length(), c = base.clone().multiplyScalar(0.78 + r() * 0.5);
    if (r() < gray) c.lerp(new THREE.Color("#C9C7C2"), 0.6);
    const g = new THREE.ConeGeometry(wide, long, 4, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    pen.add(g, c);
  };
  if (!done && l.hair !== "bald" && l.hair !== "curly") {
    const n = l.hair === "short" ? 520 : 320;
    for (let i = 0; i < n; i++) {
      // Spread evenly over the scalp, from the brow round to the nape.
      const u = i / n, y = 1 - u * 1.18, a = i * 2.39996, s = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * s, z = Math.sin(a) * s;
      if ((z > 0.5 && y < 0.5) || (z > 0.1 && y < 0.02 && Math.abs(x) > 0.5) || (covered && y > 0.18)) continue;
      const p: P3 = [x * 0.0885, 1.632 + y * 0.105, z * 0.1025 - 0.009], k = l.hair === "short" ? 1 : 1.5, back = l.hair === "side" ? [0.8, 0.1, -0.25] : [x * 0.35, 0.18, -0.75];
      strand([p[0] * 0.985, p[1] - 0.001, p[2] * 0.985], [p[0] + (x * 0.55 + back[0] * 0.5) * 0.011 * k, p[1] + (y * 0.6 + back[1] - (y < 0.3 ? 0.7 : 0)) * 0.011 * k, p[2] + (z * 0.5 + back[2] * 0.6) * 0.011 * k], 0.0034 + r() * 0.0014);
    }
  }
  // Brows.
  const brow = !l.like && l.hairColor >= 6 ? new THREE.Color("#8B8680") : base.clone().multiplyScalar(0.8);
  for (const s of [1, -1]) for (let i = 0; i < 13; i++) { const u = i / 12, x = 0.0135 + u * 0.033, y = 1.6275 + Math.sin(u * 2.4) * 0.0042 - u * 0.0015, z = skinAt(x, y)[2] + 0.0004; const g = new THREE.ConeGeometry(0.0023, 0.0095 - u * 0.002, 4).rotateZ(-s * (1.15 + u * 0.5)).translate(s * x, y, z); pen.add(g, brow); }
}

/** Ribs, seams, pulls and pockets. `chest` and `hips` are pens for those parts, `fore` for each forearm, `foot` for each shoe. */
export function sewing(l: CoachLook, main: string, trim: string, pens: { chest: Pen; hips: Pen; hard: Pen; pack: Pen; foreL: Pen; foreR: Pen; footL: Pen; footR: Pen }) {
  const dark = `#${new THREE.Color(main).multiplyScalar(0.62).getHexString()}`, light = `#${new THREE.Color(main).lerp(new THREE.Color("#ffffff"), 0.18).getHexString()}`, line = (from: number, to: number, y: (u: number) => number, off = 0.0015, n = 16): P3[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return trunkAt(l, from + (to - from) * u, y(u), off); });
  const rib = l.top === "hoodie" || l.top === "quarterzip" || l.top === "jacket", end = 0.875;
  if (rib) {
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; pens.hips.tube([trunkAt(l, a, end + 0.042, -0.0006), trunkAt(l, a, end + 0.009, -0.0045)], 0.0014, i % 2 ? main : dark, 1); }
    for (const [pen, s] of [[pens.foreL, 1], [pens.foreR, -1]] as const) for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); pen.tube([[s * 0.662, 1.343 + c * 0.0418, d * 0.0418], [s * 0.694, 1.343 + c * 0.0405, d * 0.0405]], 0.0014, i % 2 ? main : dark, 1); }
  }
  // Side seams, and a pocket you could put a hand in.
  for (const s of [1, -1]) pens.hips.tube(line(s * 1.571, s * 1.571, (u) => 1.08 - u * 0.19, 0.0006), 0.0009, dark, 6);
  if (l.top === "jacket" || l.top === "vest") for (const s of [1, -1]) pens.hips.tube(line(s * 0.75, s * 1.05, (u) => 1.06 - u * 0.12, 0.001), 0.0024, dark, 8);
  if (l.top === "hoodie") { pens.hips.tube(line(-0.72, 0.72, () => 1.072, 0.0012, 20), 0.0014, dark, 20); for (const s of [1, -1]) pens.hips.tube(line(s * 0.72, s * 0.98, (u) => 1.072 - u * 0.12, 0.0012), 0.0022, dark, 8); }
  if (l.top === "quarterzip") { pens.chest.tube(line(0, 0, (u) => 1.42 - u * 0.17, 0.002), 0.0022, "#9DA3A8", 10); pens.hard.add(new THREE.BoxGeometry(0.005, 0.02, 0.0025).translate(...trunkAt(l, 0, 1.372, 0.006)), "#C9CED3"); }
  if (l.top === "jacket" || l.top === "vest") pens.hard.add(new THREE.BoxGeometry(0.006, 0.022, 0.003).translate(...trunkAt(l, 0, 1.398, 0.006)), "#C9CED3");
  if (l.top === "polo") { pens.chest.tube(line(-0.075, -0.075, (u) => 1.41 - u * 0.15, 0.0012), 0.0008, light, 8).tube(line(0.075, 0.075, (u) => 1.41 - u * 0.15, 0.0012), 0.0008, light, 8); }
  // A stripe of the second color down the side of a jacket.
  if (l.top === "jacket") for (const s of [1, -1]) pens.hips.tube(line(s * 1.5, s * 1.5, (u) => 1.08 - u * 0.15, 0.0012), 0.0036, trim, 6);
  if (l.headset) {
    // The pack for the headset on the back of his belt, and its wire.
    const at = trunkAt(l, 2.72, 0.94, 0.017);
    pens.pack.add(new THREE.BoxGeometry(0.062, 0.088, 0.026, 1, 1, 1).rotateY(2.72).translate(...at), "#15171A").add(new THREE.BoxGeometry(0.036, 0.016, 0.002).rotateY(2.72).translate(at[0] + Math.sin(2.72) * 0.0135, at[1] + 0.022, at[2] + Math.cos(2.72) * 0.0135), "#2F6B4A").add(new THREE.CylinderGeometry(0.0028, 0.0022, 0.05, 8).translate(at[0] + 0.02, at[1] + 0.066, at[2]), "#0B0C0E");
    pens.pack.tube([[at[0], at[1] + 0.045, at[2]], trunkAt(l, 2.9, 1.03, 0.012), trunkAt(l, 3, 1.09, 0.008)], 0.0024, "#0E0F11", 12);
  }
  // Laces, crossed, and a bow; not on boots or dress shoes with a plain front.
  if (l.shoes === "trainers" || l.shoes === "white") for (const [pen, s] of [[pens.footL, 1], [pens.footR, -1]] as const) {
    const ink = l.shoes === "white" ? "#C9CED3" : "#F2F3F0", y = (z: number) => 0.112 - (z - 0.03) * 0.42;
    for (let i = 0; i < 5; i++) { const z = 0.035 + i * 0.0135; pen.tube([[s * 0.104 - 0.017, y(z), z], [s * 0.104, y(z) + 0.0035, z + 0.004], [s * 0.104 + 0.017, y(z + 0.012), z + 0.012]], 0.0019, ink, 6).tube([[s * 0.104 + 0.017, y(z), z], [s * 0.104, y(z) + 0.0045, z + 0.004], [s * 0.104 - 0.017, y(z + 0.012), z + 0.012]], 0.0019, ink, 6); }
    for (const k of [1, -1]) pen.tube([[s * 0.104, y(0.03) + 0.004, 0.03], [s * 0.104 + k * 0.016, y(0.03) + 0.009, 0.028], [s * 0.104 + k * 0.022, y(0.03) + 0.001, 0.033], [s * 0.104, y(0.03) + 0.003, 0.031]], 0.0017, ink, 10);
  }
}
