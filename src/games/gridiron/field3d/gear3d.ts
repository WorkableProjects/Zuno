/**
 * Dresses one man in his own gear. The team's uniform is painted once and shared; this repaints the skin, gloves, sleeves,
 * socks and shoes for him, and adds the things the model does not have: facemask, visor, mouthpiece, towel, tape and pads.
 * All of it hangs on the same skeleton as his body, in two extra draws at most.
 */
import * as THREE from "three";
import { defaultGear, inkOf, INK, type Gear, type GearColor, type Wear } from "../gmGear";
import type { PlayLogPlayer } from "../sim/log/playlog";
import type { TeamLook } from "./playerView";

/** What each triangle of the model is, for painting. */
export const Z = { keep: 0, skin: 1, armL: 2, armR: 3, foreL: 4, foreR: 5, handL: 6, handR: 7, sock: 8, shoe: 9, sole: 10, strap: 11, mask: 12, lip: 13 } as const;
const near = (c: THREE.Vector3, r: number, g: number, b: number) => Math.abs(c.x - r) + Math.abs(c.y - g) + Math.abs(c.z - b) < 0.09;
/** Reads a zone off the model's own colours and bones. `mesh` is the piece it came from, `bone` the one that moves it most. */
export function zoneOf(mesh: string, bone: string, c: THREE.Vector3): number {
  if (mesh.includes("hat")) return near(c, 0.58, 0.54, 0.49) ? Z.mask : near(c, 0.9, 0.92, 0.9) ? Z.strap : Z.keep;
  if (mesh.includes("feet")) return bone.endsWith("Leg") && c.x > 0.5 ? Z.sock : c.x > 0.12 ? Z.shoe : Z.sole;
  if (mesh.includes("top") || mesh.includes("bottom")) return Z.keep;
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
type Paints = Record<GearColor, THREE.Color>;
/** The club's two colours as the uniform really shows them: away, the jersey is white and the helmet carries the first. */
function paints(look: TeamLook): Paints {
  const team: [string, string] = look.colors ?? [look.helmet, look.stripe];
  const out = {} as Paints;
  for (const k of ["team", "second", ...Object.keys(INK)] as GearColor[]) out[k] = new THREE.Color(inkOf(k, team));
  return out;
}

/** His own copy of the colours, laid over the shared geometry. */
export function paintMan(shared: THREE.BufferGeometry, zones: Uint8Array, wear: Wear, look: TeamLook): THREE.BufferGeometry {
  const g = wear.gear;
  const ink = paints(look);
  const skin = new THREE.Color(wear.skin);
  const lip = skin.clone().multiplyScalar(0.42);
  const from = shared.getAttribute("color");
  const to = new Uint16Array(from.count * 3);
  const c = new THREE.Color();
  for (let v = 0; v < from.count; v += 3) {
    const zone = zones[v];
    let own: THREE.Color | null = null;
    switch (zone) {
      case Z.skin: own = skin; break;
      case Z.lip: own = lip; break;
      case Z.armL: case Z.foreL: own = on(g.sleeves, 1) ? ink[g.sleeveColor] : skin; break;
      case Z.armR: case Z.foreR: own = on(g.sleeves, -1) ? ink[g.sleeveColor] : skin; break;
      case Z.handL: own = on(g.gloves, 1) ? ink[g.gloveColor] : skin; break;
      case Z.handR: own = on(g.gloves, -1) ? ink[g.gloveColor] : skin; break;
      case Z.strap: own = ink[g.strapColor]; break;
      case Z.shoe: own = g.cleats === "taped" ? ink.white : ink[g.cleatColor]; break;
      case Z.sole: own = ink[g.accent]; break;
      case Z.sock: own = g.socks === "low" ? skin : g.socks === "stripes" ? ink.white : ink[g.socks]; break;
      default: break;
    }
    for (let k = v; k < v + 3; k++) {
      if (own) c.copy(own); else c.setRGB(from.getX(k), from.getY(k), from.getZ(k));
      // Sixteen bits: eight are not enough for dark colours in linear light.
      to[k * 3] = c.r * 65535;
      to[k * 3 + 1] = c.g * 65535;
      to[k * 3 + 2] = c.b * 65535;
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shared.attributes)) if (name !== "color") out.setAttribute(name, a);
  out.setAttribute("color", new THREE.BufferAttribute(to, 3, true));
  return out;
}

type P3 = [number, number, number];
/** Loose triangles, each moved by one bone. Places are in the model's starting pose, arms straight out. */
class Kit {
  private pos: number[] = [];
  private ink: number[] = [];
  private bone: number[] = [];
  constructor(private bones: string[]) {}
  tri(b: string, c: THREE.Color, ...p: P3[]) {
    const k = Math.max(0, this.bones.indexOf(b));
    for (const q of p) {
      this.pos.push(...q);
      this.ink.push(c.r, c.g, c.b);
      this.bone.push(k, 0, 0, 0);
    }
  }
  quad(b: string, c: THREE.Color, p: P3, q: P3, r: P3, s: P3) {
    this.tri(b, c, p, q, r, p, r, s);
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
  build(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.ink, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.bone, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
    return g;
  }
}

/** Round the front of the helmet: 0 is straight ahead, `out` pushes it away from the face. */
const front = (deg: number, y: number, out = 0): P3 => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * (0.134 + out), y, 0.045 + Math.cos(a) * (0.135 + out)]; };
const arc = (y: number, wide: number, dip = 0): P3[] => Array.from({ length: 9 }, (_, i) => { const d = -wide + (i * wide) / 4; return front(d, y - dip * Math.cos((d / wide) * Math.PI * 0.5)); });
/** How thick the forearm is, by how far out along the arm. */
const fore = (x: number) => 0.079 - Math.max(0, x - 0.52) * 0.17;

/** Everything he wears that the model does not have. */
export function addOns(wear: Wear, look: TeamLook, bones: string[]): THREE.BufferGeometry | null {
  const g = wear.gear;
  const ink = paints(look);
  const kit = new Kit(bones);
  const black = ink.black;
  const bar = ink[g.maskColor];
  const thick = 0.0062;
  const bars: Record<Gear["mask"], number[]> = { kicker: [1.512], two: [1.492, 1.534], standard: [1.478, 1.519, 1.56], cage: [1.474, 1.508, 1.542, 1.576], bull: [1.474, 1.508, 1.542, 1.576] };
  const rows = bars[g.mask];
  rows.forEach((y, i) => kit.tube("Head", bar, arc(y, i === rows.length - 1 ? 80 : 72, i === 0 ? 0.008 : 0), thick, 5));
  const up = (deg: number, a: number, b: number) => kit.tube("Head", bar, [front(deg, a), front(deg, (a + b) / 2, 0.003), front(deg, b)], thick, 5);
  if (g.mask === "two") for (const d of [-34, 34]) up(d, rows[0], rows[1]);
  if (g.mask === "standard") up(0, rows[0], rows[2]);
  if (g.mask === "cage" || g.mask === "bull") for (const d of [-17, 17]) up(d, rows[0], rows[3]);
  if (g.mask === "bull") { up(0, rows[3], 1.652); for (const d of [-44, 44]) up(d, rows[1], rows[3]); }

  const bite = ink[g.mouthColor];
  if (g.mouth === "guard" || g.mouth === "fangs") kit.box("Face_Jaw", bite, [0, 1.519, 0.106], [0.027, 0.0065, 0.009]);
  if (g.mouth === "fangs") for (const s of [-1, 1]) kit.tri("Face_Jaw", bite, [s * 0.019 - 0.006, 1.514, 0.117], [s * 0.019, 1.498, 0.117], [s * 0.019 + 0.006, 1.514, 0.117]);
  if (g.mouth === "lip") { kit.box("Face_Jaw", bite, [0, 1.519, 0.113], [0.034, 0.017, 0.01]); kit.box("Face_Jaw", black, [0, 1.519, 0.1245], [0.022, 0.0028, 0.001]); }
  if (g.mouth === "hanging") { kit.box("Head", bite, [0.045, 1.452, 0.187], [0.02, 0.0075, 0.013]); kit.tube("Head", bite, [[0.045, 1.458, 0.187], front(16, rows[0])], 0.0028, 4); }

  if (g.eyeBlack !== "none") for (const s of [-1, 1] as const) {
    const drop = g.eyeBlack === "bars" ? 0.013 : g.eyeBlack === "streaks" ? 0.044 : 0.026;
    const [a, b] = [s * 0.03, s * 0.069];
    const [l, r] = s > 0 ? [a, b] : [b, a];
    kit.quad("Head", black, [l, 1.585 - drop, 0.1085], [r, 1.585 - drop, 0.1015], [r, 1.585, 0.1015], [l, 1.585, 0.1085]);
    if (g.eyeBlack === "cross") kit.quad("Head", black, [l, 1.548, 0.108], [r, 1.538, 0.1], [r, 1.553, 0.1], [l, 1.563, 0.108]);
  }
  if (wear.hair) {
    const h = new THREE.Color(wear.hair);
    for (let i = -4; i <= 4; i++) { const x = i * 0.021; const long = 0.15 + (Math.abs(i * 7) % 4) * 0.012; kit.tube("Neck", h, [[x, 1.5, -0.105], [x * 1.12, 1.5 - long * 0.55, -0.135], [x * 1.2, 1.5 - long, -0.128]], [0.0125, 0.0125, 0.007], 5); }
  }

  for (const s of [1, -1] as const) {
    const L = s > 0 ? "Left" : "Right";
    const round = (c: THREE.Color, a: number, b: number, more = 0.004) => kit.tube(`${L}ForeArm`, c, [[s * a, 1.343, 0], [s * b, 1.343, 0]], [fore(a) + more, fore(b) + more], 10);
    if (on(g.elbow, s)) { round(ink[g.elbowColor], 0.488, 0.572, 0.009); kit.box(`${L}ForeArm`, ink[g.elbowColor], [s * 0.512, 1.343, -0.079], [0.032, 0.04, 0.014]); }
    if (g.wrist === "band") round(ink[g.wristColor], 0.642, 0.686, 0.008);
    if (g.wrist === "tape") round(ink[g.wristColor], 0.652, 0.697);
    if (g.wrist === "long") round(ink[g.wristColor], 0.585, 0.697);
    // The strap over the back of the glove, in the shoes' trim.
    if (on(g.gloves, s)) kit.tube(`${L}Hand`, ink[g.accent], [[s * 0.7, 1.343, 0], [s * 0.717, 1.343, 0]], 0.0475, 8);
    if (g.playcard && s > 0) {
      round(black, 0.572, 0.652, 0.007);
      kit.box("LeftForeArm", ink.white, [0.612, 1.343 + fore(0.6) + 0.011, 0], [0.034, 0.003, 0.03]);
      for (const z of [-0.016, 0, 0.016]) kit.box("LeftForeArm", ink.team, [0.612, 1.343 + fore(0.6) + 0.0145, z], [0.028, 0.0008, 0.0035]);
    }
    const x = s * 0.104;
    // Stripes and cuffs are rings of their own: the model's sock is too coarse to paint a clean line on.
    const cuff = (c: THREE.Color, a: number, b: number) => kit.tube(`${L}Leg`, c, [[x, a, 0], [x, b, 0]], [0.0775 + a * 0.05, 0.0775 + b * 0.05], 12);
    if (g.socks === "stripes") { cuff(ink.team, 0.2, 0.232); cuff(ink.second, 0.248, 0.268); cuff(ink.team, 0.284, 0.316); }
    if (g.socks === "low") cuff(ink.white, 0.09, 0.168);
    if (g.socks === "team") cuff(ink.white, 0.09, 0.15);
    if (g.cleats !== "low") kit.tube(`${L}Leg`, g.cleats === "taped" ? ink.white : ink[g.cleatColor], [[x, 0.085, -0.008], [x, 0.158, -0.004]], [0.08, 0.077], 10);
    kit.box(`${L}Foot`, ink[g.accent], [x + s * 0.083, 0.062, 0.025], [0.003, 0.013, 0.036]);
    if (on(g.knees, s)) {
      for (const d of [-1, 1]) { kit.box(`${L}Leg`, black, [x + d * 0.107, 0.4, 0], [0.009, 0.085, 0.022]); kit.box(`${L}UpLeg`, black, [x + d * 0.112, 0.56, 0], [0.009, 0.085, 0.022]); }
      kit.tube(`${L}Leg`, black, [[x, 0.33, 0], [x, 0.352, 0]], 0.103, 10);
      kit.tube(`${L}UpLeg`, black, [[x, 0.6, 0], [x, 0.625, 0]], 0.115, 10);
    }
  }

  const cloth = ink[g.towelColor];
  const fold = cloth.clone().multiplyScalar(0.82);
  if (g.towel === "front" || g.towel === "back") {
    const z = g.towel === "front" ? 1 : -1;
    const x0 = z > 0 ? 0.075 : 0;
    kit.box("Hips", cloth, [x0, 0.822, z * 0.157], [0.046, 0.125, 0.005]);
    kit.box("Hips", fold, [x0 + 0.013, 0.838, z * 0.165], [0.027, 0.108, 0.004]);
  } else if (g.towel === "side") {
    kit.box("Hips", cloth, [0.243, 0.822, 0.015], [0.005, 0.125, 0.046]);
    kit.box("Hips", fold, [0.251, 0.838, 0.028], [0.004, 0.108, 0.027]);
  }
  if (g.backplate) {
    const c = ink[look.away ? "team" : "second"];
    kit.quad("Spine", c, [0.085, 0.965, -0.186], [-0.085, 0.965, -0.186], [-0.115, 1.085, -0.178], [0.115, 1.085, -0.178]);
    kit.quad("Spine", black, [0.085, 0.965, -0.186], [0.115, 1.085, -0.178], [0.115, 1.085, -0.15], [0.085, 0.965, -0.16]);
    kit.quad("Spine", black, [-0.115, 1.085, -0.178], [-0.085, 0.965, -0.186], [-0.085, 0.965, -0.16], [-0.115, 1.085, -0.15]);
    kit.quad("Spine", black, [-0.085, 0.965, -0.186], [0.085, 0.965, -0.186], [0.085, 0.965, -0.16], [-0.085, 0.965, -0.16]);
  }
  if (g.handwarmer) kit.tube("Hips", black, [[-0.125, 0.985, 0.17], [-0.09, 0.985, 0.2], [0.09, 0.985, 0.2], [0.125, 0.985, 0.17]], [0.045, 0.058, 0.058, 0.045], 8);
  return kit.build();
}

// ---------------------------------------------------------------------------
// Visors

const GLASS: Record<Exclude<Gear["visor"], "none" | "team">, [color: string, opacity: number, shine: number]> = { clear: ["#DCEBF2", 0.16, 0.05], smoke: ["#1D2226", 0.62, 0.1], black: ["#060708", 0.97, 0.16], ice: ["#4FA6FF", 0.78, 0.4], gold: ["#E0A021", 0.86, 0.45], rose: ["#E0527E", 0.76, 0.35] };
const glass = new Map<string, THREE.Material>();
export function visorMaterial(kind: Exclude<Gear["visor"], "none">, look: TeamLook): THREE.Material {
  const [color, opacity, shine] = kind === "team" ? [(look.colors ?? [look.helmet])[0], 0.84, 0.3] : GLASS[kind];
  const id = `${color}-${opacity}`;
  let m = glass.get(id);
  if (!m) glass.set(id, (m = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.1, metalness: opacity < 0.3 ? 0 : 0.3, emissive: color, emissiveIntensity: opacity < 0.3 ? 0.25 : shine * 0.35, side: THREE.DoubleSide, depthWrite: opacity > 0.9 })));
  return m;
}
const shells = new Map<string, THREE.BufferGeometry>();
export function visorGeometry(bones: string[]): THREE.BufferGeometry {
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
