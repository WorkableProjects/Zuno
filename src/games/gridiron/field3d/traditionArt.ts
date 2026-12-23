/** Builds what stands by the tunnel, and sets off what goes with it. Simple solid shapes in the club's colours. */
import * as THREE from "three";
import type { V3 } from "./look";
import { Particles, type Bit } from "./particles";
import type { Fx, Prop } from "./traditions";

export type Holiday = "none" | "halloween" | "thanksgiving" | "christmas" | "stpatricks" | "july4";
/** Something in a prop that moves: `t` runs all game, `hit` is 0 to 1 while the tradition is on. */
export type Moving = (t: number, hit: number) => void;
export interface Built { group: THREE.Group; moving: Moving[]; /** Where the camera looks when it is the star: middle, and how far back. */ look: { at: V3; back: number } }

const ink = "#15171A";
class Kit {
  readonly group = new THREE.Group();
  readonly moving: Moving[] = [];
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  mat(color: string, o: { metal?: number; rough?: number; glow?: number } = {}) {
    const key = `${color}|${o.metal ?? 0}|${o.rough ?? 0.7}|${o.glow ?? 0}`;
    let m = this.mats.get(key);
    if (!m) this.mats.set(key, (m = new THREE.MeshStandardMaterial({ color, metalness: o.metal ?? 0, roughness: o.rough ?? 0.7, emissive: o.glow ? color : "#000000", emissiveIntensity: o.glow ?? 0 })));
    return m;
  }
  put(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn: [number, number, number] = [0, 0, 0], into: THREE.Object3D = this.group) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.rotation.set(...turn);
    o.castShadow = true;
    into.add(o);
    return o;
  }
  box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, turn?: [number, number, number], into?: THREE.Object3D) { return this.put(new THREE.BoxGeometry(w, h, d), m, x, y, z, turn, into); }
  rod(r: number, h: number, m: THREE.Material, x: number, y: number, z: number, turn?: [number, number, number], top = r, into?: THREE.Object3D) { return this.put(new THREE.CylinderGeometry(top, r, h, 14), m, x, y, z, turn, into); }
  cone(r: number, h: number, m: THREE.Material, x: number, y: number, z: number, turn?: [number, number, number], sides = 10, into?: THREE.Object3D) { return this.put(new THREE.ConeGeometry(r, h, sides), m, x, y, z, turn, into); }
  ball(r: number, m: THREE.Material, x: number, y: number, z: number, into?: THREE.Object3D) { return this.put(new THREE.SphereGeometry(r, 18, 12), m, x, y, z, undefined, into); }
  hoop(r: number, tube: number, m: THREE.Material, x: number, y: number, z: number, turn?: [number, number, number], arc = Math.PI * 2, into?: THREE.Object3D) { return this.put(new THREE.TorusGeometry(r, tube, 10, 40, arc), m, x, y, z, turn, into); }
  /** A curved tube through points. */
  tube(pts: V3[], r: number, m: THREE.Material, into?: THREE.Object3D) { return this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 36, r, 9), m, 0, 0, 0, undefined, into); }
  both(make: (s: 1 | -1) => void) { make(-1); make(1); }
}
/** An arch faces down the field: a half hoop standing across the tunnel. */
const ACROSS: [number, number, number] = [0, Math.PI / 2, 0];

/** Local places: x down the field from the tunnel, z across it. The way out is kept clear for 2.9 m either side. */
export function buildProp(kind: Prop, a: string, b: string): Built {
  const k = new Kit();
  const A = k.mat(a), B = k.mat(b), dark = k.mat(ink), steel = k.mat("#9BA3A8", { metal: 0.85, rough: 0.35 }), gold = k.mat("#D9B14A", { metal: 0.9, rough: 0.3 }), white = k.mat("#F2F4F1"), wood = k.mat("#6B4526"), stone = k.mat("#8D8F8C", { rough: 0.95 });
  const glowA = k.mat(a, { glow: 0.9 }), glowB = k.mat(b, { glow: 0.9 }), hot = k.mat("#FF9A3C", { glow: 2.2 });
  let look: Built["look"] = { at: [0.9, 2.4, 0], back: 11 };
  const side = (z: number, y = 1.6, back = 7.5): Built["look"] => ({ at: [1.6, y, z], back });
  const swing = (o: THREE.Object3D, far: number, axis: "x" | "z" = "x") => k.moving.push((t, hit) => { o.rotation[axis] = Math.sin(t * 3.4) * far * hit; });
  switch (kind) {
    case "drifts":
      k.both((s) => {
        for (let i = 0; i < 5; i++) k.ball(1.1 - i * 0.14, white, 0.4 + i * 0.7, 0.1, s * (3.9 + (i % 2) * 0.5));
        const g = k.rod(0.42, 1.3, A, 1.6, 1.5, s * 3.7, [0.5 * s, 0, -0.9], 0.55);
        k.hoop(0.5, 0.06, B, 2.1, 1.95, s * 3.5, [0, 1.1, 0]);
        k.moving.push((t, hit) => { g.rotation.x = 0.5 * s + Math.sin(t * 1.5) * 0.25 * hit; });
        k.box(0.8, 0.7, 0.8, dark, 1.6, 0.35, s * 3.7);
      });
      break;
    case "wave":
      for (let i = 0; i < 3; i++) k.hoop(3.5 + i * 0.32, 0.2, i === 1 ? B : A, 0.4 + i * 0.5, 0, 0, ACROSS, Math.PI);
      for (let i = 0; i < 9; i++) { const u = (i / 8) * Math.PI; k.cone(0.3, 0.9, white, 0.9, Math.sin(u) * 4.4, Math.cos(u) * 4.4, [Math.PI / 2 - u, 0, 0]); }
      break;
    case "bell": {
      const z = -5.2;
      k.box(0.35, 3.6, 0.35, wood, 1.6, 1.8, z - 1.3); k.box(0.35, 3.6, 0.35, wood, 1.6, 1.8, z + 1.3); k.box(0.5, 0.4, 3.4, wood, 1.6, 3.6, z); k.box(1.6, 0.2, 3.6, A, 1.6, 0.1, z);
      const bell = new THREE.Group();
      bell.position.set(1.6, 3.35, z);
      k.group.add(bell);
      k.put(new THREE.LatheGeometry([[0.02, 0], [0.3, -0.05], [0.42, -0.4], [0.55, -0.95], [0.86, -1.5], [0.92, -1.62], [0.84, -1.62]].map(([x, y]) => new THREE.Vector2(x, y)), 28), k.mat("#B07A35", { metal: 0.9, rough: 0.35 }), 0, 0, 0, undefined, bell);
      k.rod(0.05, 1.1, dark, 0, -1.2, 0, undefined, 0.05, bell); k.ball(0.15, dark, 0, -1.8, 0, bell);
      k.hoop(0.6, 0.03, glowB, 0, -1.2, 0, [Math.PI / 2, 0, 0], undefined, bell);
      swing(bell, 0.42);
      look = side(z, 2.1);
      break;
    }
    case "towers":
      k.both((s) => [5.4, 3.9, 4.7].forEach((h, i) => {
        const x = 0.4 + i * 1.05, z = s * (4 + (i % 2) * 0.7);
        k.box(0.9, h, 0.9, i === 1 ? A : dark, x, h / 2, z);
        if (i === 0) k.cone(0.45, 1.4, steel, x, h + 0.7, z, undefined, 4);
        const lights = Array.from({ length: Math.floor(h / 0.55) }, (_, n) => k.box(0.94, 0.16, 0.6, k.mat(b, { glow: 1.2 }).clone(), x, 0.5 + n * 0.55, z));
        k.moving.push((t, hit) => lights.forEach((l, n) => { (l.material as THREE.MeshStandardMaterial).emissiveIntensity = hit > 0 ? (hit * lights.length * 1.4 > n ? 1.9 : 0.05) : 0.7 + 0.2 * Math.sin(t + n); }));
      }));
      look = { at: [0.9, 2.8, 0], back: 13 };
      break;
    case "cannons":
      k.both((s) => {
        const g = new THREE.Group();
        g.position.set(1.8, 0.9, s * 4.2);
        k.group.add(g);
        k.rod(0.36, 2.6, k.mat("#2E3236", { metal: 0.8, rough: 0.4 }), 0.6, 0.15, 0, [0, 0, -1.35], 0.26, g);
        k.hoop(0.3, 0.06, gold, 1.8, 0.42, 0, [0, Math.PI / 2, 0], undefined, g);
        for (const w of [-0.55, 0.55]) k.hoop(0.55, 0.1, A, 0, -0.3, w, undefined, undefined, g);
        k.box(1.6, 0.25, 0.8, wood, -0.4, -0.25, 0, undefined, g);
        k.moving.push((t, hit) => { g.position.x = 1.8 - (hit > 0 ? Math.max(0, 1 - ((t * 0.9 + (s > 0 ? 0.5 : 0)) % 1) * 3) * 0.6 : 0); });
      });
      break;
    case "steamboat":
      k.both((s) => {
        k.rod(0.4, 5.2, dark, 0.8, 2.6, s * 3.9); k.hoop(0.5, 0.12, gold, 0.8, 5.1, s * 3.9, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 6; i++) k.cone(0.12, 0.35, gold, 0.8 + Math.cos(i) * 0.45, 5.4, s * 3.9 + Math.sin(i) * 0.45, undefined, 5);
      });
      k.box(0.3, 1, 8.2, white, 0.7, 4, 0); k.box(0.34, 0.2, 8.4, A, 0.7, 4.55, 0);
      { const w = new THREE.Group(); w.position.set(1.6, 1.7, -5.9); k.group.add(w); k.hoop(1.6, 0.1, A, 0, 0, 0, undefined, undefined, w); for (let i = 0; i < 8; i++) { const u = (i / 8) * Math.PI * 2; k.box(0.75, 0.14, 0.9, B, Math.cos(u) * 1.25, Math.sin(u) * 1.25, 0, [0, 0, u], w); } k.moving.push((t, hit) => { w.rotation.z = -t * (0.25 + 2 * hit); }); }
      break;
    case "doghouse":
      k.both((s) => { k.box(3, 3.4, 0.4, A, 0.6, 1.7, s * 3.5); k.box(3.4, 0.35, 4.4, B, 0.6, 4.7, s * 1.75, [s * 0.62, 0, 0]); });
      k.box(0.3, 0.7, 3.4, white, 2.2, 4, 0);
      { const bone = new THREE.Group(); bone.position.set(2.42, 4, 0); k.group.add(bone); k.rod(0.09, 1.5, A, 0, 0, 0, [Math.PI / 2, 0, 0], 0.09, bone); for (const z of [-0.8, 0.8]) for (const y of [-0.12, 0.12]) k.ball(0.17, A, 0, y, z, bone); swing(bone, 0.2); }
      break;
    case "anvil": {
      const z = -5;
      k.rod(0.75, 0.9, wood, 1.8, 0.45, z); k.box(1.5, 0.35, 0.7, dark, 1.8, 1.35, z); k.box(0.7, 0.4, 0.45, dark, 1.8, 1.05, z); k.cone(0.28, 0.9, dark, 2.95, 1.38, z, [0, 0, -Math.PI / 2], 12);
      const hammer = new THREE.Group();
      hammer.position.set(1.2, 1.6, z + 1.5);
      k.group.add(hammer);
      k.rod(0.06, 1.8, wood, 0, 0.2, -0.75, [Math.PI / 2, 0, 0], 0.06, hammer); k.box(0.42, 0.7, 0.42, steel, 0, 0.2, -1.6, undefined, hammer);
      k.moving.push((t, hit) => { hammer.rotation.x = hit > 0 ? 0.95 * Math.abs(Math.sin(t * 2.4)) : 0.05; });
      k.rod(0.9, 1.7, steel, 1.2, 3.4, z - 2.4, [0.75, 0, 0], 1.15); k.rod(0.8, 0.12, hot, 1.2, 4.0, z - 1.85, [0.75, 0, 0]);
      k.box(0.3, 4.4, 0.3, dark, 1.2, 2.2, z - 3.5);
      look = side(z, 1.7);
      break;
    }
    case "derrick": {
      const z = -5.4;
      for (const [x, w] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.tube([[1.8 + x, 0, z + w], [1.8 + x * 0.2, 7.4, z + w * 0.2]], 0.09, steel);
      for (let i = 1; i < 6; i++) { const r = 1 - i * 0.135; k.box(r * 2, 0.08, 0.08, A, 1.8, i * 1.22, z - r); k.box(r * 2, 0.08, 0.08, A, 1.8, i * 1.22, z + r); k.box(0.08, 0.08, r * 2, A, 1.8 - r, i * 1.22, z); k.box(0.08, 0.08, r * 2, A, 1.8 + r, i * 1.22, z); }
      k.box(0.7, 0.4, 0.7, B, 1.8, 7.5, z);
      look = side(z, 3.6, 12);
      break;
    }
    case "checkers":
      k.both((s) => k.box(0.4, 5, 0.4, dark, 0.9, 2.5, s * 3.5));
      for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) k.box(0.2, 0.5, 0.5, (i + j) % 2 ? white : dark, 0.95, 4.1 + j * 0.5, -3.25 + i * 0.5);
      k.both((s) => [glowA, hot, k.mat("#3DDC6B", { glow: 1.6 })].forEach((m, i) => k.ball(0.24, m, 1.2, 3.4 - i * 0.6, s * 3.5)));
      break;
    case "jaws":
      k.hoop(3.9, 0.75, A, 0.6, 0.3, 0, ACROSS, Math.PI); k.hoop(3.35, 0.22, k.mat("#C94B5A"), 1.0, 0.3, 0, ACROSS, Math.PI);
      for (let i = 1; i < 14; i++) { const u = (i / 14) * Math.PI; k.cone(0.24, 0.75, white, 1.25, 0.3 + Math.sin(u) * 3.05, Math.cos(u) * 3.05, [-Math.PI / 2 - u, 0, 0], 5); }
      k.both((s) => { k.ball(0.42, white, 0.95, 4.2, s * 2.5); k.ball(0.22, dark, 1.27, 4.2, s * 2.55); });
      k.cone(0.9, 2, A, -0.4, 5.4, 0, [0, 0, 0.4], 4);
      break;
    case "wagon":
      k.both((s) => {
        const w = new THREE.Group(); w.position.set(1, 1.3, s * 4.2); w.rotation.y = 0.35 * s; k.group.add(w);
        k.hoop(1.2, 0.11, wood, 0, 0, 0, undefined, undefined, w); k.rod(0.2, 0.3, dark, 0, 0, 0, [Math.PI / 2, 0, 0], 0.2, w);
        for (let i = 0; i < 6; i++) k.rod(0.045, 2.3, B, 0, 0, 0, [0, 0, (i / 6) * Math.PI], 0.045, w);
        k.box(0.3, 4.4, 0.3, wood, 0.3, 2.2, s * 3.3); const lamp = k.box(0.34, 0.5, 0.34, hot, 0.7, 3.5, s * 3.3); k.moving.push((t, hit) => { lamp.rotation.x = Math.sin(t * 2 + s) * (0.08 + 0.4 * hit); });
      });
      k.box(0.3, 0.9, 7.4, wood, 0.3, 4.5, 0); k.box(0.1, 0.5, 5.6, A, 0.5, 4.5, 0);
      break;
    case "peaks":
      k.both((s) => [[3.4, 5.8, 4.6], [2.4, 4.2, 6.6], [1.8, 3, 3.9]].forEach(([r, h, z], i) => { const x = i === 1 ? 1.4 : i === 2 ? 2.2 : -0.6; k.cone(r * 0.62, h, i === 2 ? A : stone, x, h / 2, s * z, [0, i, 0], 6); k.cone(r * 0.25, h * 0.4, white, x, h * 0.81, s * z, [0, i, 0], 6); }));
      k.tube([[2.6, 1.3, -5.4], [3.2, 0.7, -4.9], [4.4, 0.25, -4.2], [5, 0.7, -3.9]], 0.13, wood);
      break;
    case "throne": {
      const z = -5.2;
      k.box(2.4, 0.35, 2.8, A, 1.5, 0.18, z); k.box(1.4, 0.7, 1.5, gold, 1.6, 0.7, z); k.box(0.3, 3.2, 1.7, gold, 0.9, 1.9, z); k.box(0.14, 2.3, 1.2, A, 1.1, 1.9, z); k.both((s) => { k.box(1.3, 0.2, 0.25, gold, 1.6, 1.5, z + s * 0.75); k.ball(0.22, gold, 0.9, 3.65, z + s * 0.75); });
      const crown = new THREE.Group(); crown.position.set(1.2, 4.2, z); k.group.add(crown);
      k.put(new THREE.CylinderGeometry(0.62, 0.52, 0.35, 20, 1, true), k.mat("#E8C25A", { metal: 0.9, rough: 0.25, glow: 0.25 }), 0, 0, 0, undefined, crown);
      for (let i = 0; i < 7; i++) { const u = (i / 7) * Math.PI * 2; k.cone(0.14, 0.55, gold, Math.cos(u) * 0.6, 0.4, Math.sin(u) * 0.6, undefined, 6, crown); k.ball(0.07, glowB, Math.cos(u) * 0.6, 0.7, Math.sin(u) * 0.6, crown); }
      k.moving.push((t, hit) => { crown.position.y = 4.2 + hit * 0.7 + Math.sin(t * 1.3) * 0.05; crown.rotation.y = t * (0.2 + hit); });
      look = side(z, 2.5, 8.5);
      break;
    }
    case "dice":
      k.both((s) => {
        const d = new THREE.Group(); d.position.set(1.6, 1.35, s * 4.8); d.rotation.set(0.3 * s, 0.6, 0.35); k.group.add(d);
        k.box(1.8, 1.8, 1.8, s > 0 ? A : white, 0, 0, 0, undefined, d);
        const pip = s > 0 ? white : k.mat("#B3202E");
        for (const [y, z] of [[0.45, 0.45], [-0.45, -0.45], [0, 0], [0.45, -0.45], [-0.45, 0.45]]) k.rod(0.17, 0.05, pip, 0.91, y, z, [0, 0, Math.PI / 2], 0.17, d);
        for (const [x, z] of [[0.45, 0.45], [-0.45, -0.45]]) k.rod(0.17, 0.05, pip, x, 0.91, z, undefined, 0.17, d);
        k.moving.push((t, hit) => { d.position.y = 1.35 + Math.abs(Math.sin(t * 3)) * 1.6 * hit; d.rotation.y = 0.6 + hit * t * 3; });
      });
      k.both((s) => k.box(0.3, 4.4, 0.3, dark, 0.6, 2.2, s * 3.4));
      for (let i = 0; i < 16; i++) { const l = k.ball(0.14, k.mat(i % 2 ? b : "#F2F4F1", { glow: 1.6 }).clone(), 0.75, 4.5, -3.3 + i * 0.44); k.moving.push((t) => { (l.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.floor(t * 5 + i) % 3 ? 0.4 : 2.4; }); }
      break;
    case "stars":
      k.box(9, 0.04, 2.6, k.mat("#A3141F", { rough: 1 }), 4.4, 0.02, 1.1, [0, -0.35, 0]);
      { const pts = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.62 : 1.5, u = (i / 10) * Math.PI * 2 + Math.PI / 2; return new THREE.Vector2(Math.cos(u) * r, Math.sin(u) * r); }); const star = k.put(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.3, bevelEnabled: false }), k.mat(b, { metal: 0.5, rough: 0.3, glow: 0.7 }), 0.8, 5, 0, ACROSS); k.moving.push((t, hit) => { star.rotation.y = Math.PI / 2 + Math.sin(t * 0.8) * 0.25 + hit * t * 2; }); }
      k.both((s) => { k.box(0.35, 4, 0.35, A, 0.8, 2, s * 3.4); k.rod(0.5, 0.9, dark, 2.6, 0.9, s * 5, [0, 0, -0.5], 0.65); k.rod(0.6, 0.06, k.mat("#FFF6DA", { glow: 2.4 }), 2.85, 1.32, s * 5, [0, 0, -0.5]); });
      break;
    case "horns":
      k.both((s) => k.tube([[0.8, 3.5, s * 0.5], [0.8, 3.9, s * 2.6], [1, 4.2, s * 4.2], [1.2, 5.6, s * 5.3], [1.4, 6.6, s * 5]], 0.3, white));
      k.box(0.7, 1.5, 1.5, A, 0.7, 4, 0); k.box(0.5, 1, 0.9, B, 0.95, 3.5, 0); k.both((s) => { k.ball(0.16, hot, 1.1, 4.2, s * 0.5); k.box(0.35, 3.8, 0.35, wood, 0.7, 1.9, s * 3.3); });
      break;
    case "castle":
      k.both((s) => {
        k.box(2, 4.8, 1.8, stone, 0.4, 2.4, s * 4); for (const x of [-0.4, 0.4, 1.2]) for (const z of [-0.6, 0.6]) k.box(0.45, 0.5, 0.45, stone, x, 5.05, s * 4 + z);
        k.box(0.06, 2.6, 1, s > 0 ? A : B, 1.45, 2.9, s * 4); k.rod(0.07, 1.1, wood, 1.9, 2.1, s * 2.95, [0, 0, -0.4]); const f = k.cone(0.22, 0.7, hot, 2.15, 2.95, s * 2.95); k.moving.push((t, hit) => f.scale.set(1, 1 + 0.25 * Math.sin(t * 13 + s) + hit, 1));
      });
      { const gate = new THREE.Group(); gate.position.set(0.4, 0, 0); k.group.add(gate); for (let i = -5; i <= 5; i++) k.rod(0.06, 3, steel, 0, 5, i * 0.52, undefined, 0.06, gate); for (const y of [3.9, 4.8, 5.7]) k.box(0.1, 0.1, 5.8, steel, 0, y, 0, undefined, gate); k.moving.push((_t, hit) => { gate.position.y = -hit * 1.2; }); }
      k.box(1.6, 1, 6.4, stone, 0.4, 5.6, 0);
      break;
    case "columns":
      k.both((s) => [0, 1.8].forEach((x) => { k.rod(0.42, 4.2, white, 0.4 + x, 2.3, s * 3.7, undefined, 0.35); k.box(1.1, 0.25, 1.1, white, 0.4 + x, 0.12, s * 3.7); k.box(1.1, 0.25, 1.1, gold, 0.4 + x, 4.5, s * 3.7); }));
      k.box(3.4, 0.6, 8.8, white, 1.3, 4.95, 0); k.put(new THREE.CylinderGeometry(4.5, 4.5, 3, 3, 1), A, 1.3, 5.9, 0, [0, 0, Math.PI / 2]).scale.set(0.34, 1, 1);
      break;
    case "fans":
      k.both((s) => {
        const z = s * 4.7;
        k.hoop(1.75, 0.16, dark, 1.2, 2.1, z, [0, Math.PI / 2 - s * 0.35, 0]); k.box(1, 0.5, 2.4, A, 1.2, 0.25, z); k.rod(0.12, 2, steel, 0.9, 1.1, z);
        const f = new THREE.Group(); f.position.set(1.2, 2.1, z); f.rotation.y = Math.PI / 2 - s * 0.35; k.group.add(f); const spin = new THREE.Group(); f.add(spin);
        for (let i = 0; i < 4; i++) k.box(0.42, 1.55, 0.06, i % 2 ? B : A, Math.sin((i / 4) * Math.PI * 2) * 0.8, Math.cos((i / 4) * Math.PI * 2) * 0.8, 0, [0.35, 0, -(i / 4) * Math.PI * 2], spin);
        k.ball(0.24, steel, 0, 0, 0.05, spin); let turn = 0, was = 0; k.moving.push((t, hit) => { turn += Math.min(0.1, Math.max(0, t - was)) * (2 + 24 * hit); was = t; spin.rotation.z = turn; });
      });
      look = side(-4.7, 2, 9);
      break;
    case "engine": {
      const z = -5.4;
      k.box(3.2, 1.3, 1.5, dark, 1.8, 0.95, z); k.both((s) => { k.box(3, 0.5, 0.6, A, 1.8, 1.8, z + s * 0.55, [s * 0.5, 0, 0]); for (let i = 0; i < 4; i++) k.tube([[0.75 + i * 0.7, 1.5, z + s * 0.85], [0.75 + i * 0.7, 1.4, z + s * 1.25], [0.7 + i * 0.7, 2.3, z + s * 1.45], [0.55 + i * 0.7, 3, z + s * 1.5]], 0.11, steel); });
      const fan = k.hoop(0.55, 0.09, B, 3.5, 1.1, z, ACROSS); k.box(0.7, 0.5, 0.7, steel, 1.8, 2.3, z); k.moving.push((t, hit) => { fan.rotation.x = t * (1 + 20 * hit); k.group.position.y = hit * 0.02 * Math.sin(t * 60); });
      look = side(z, 1.6);
      break;
    }
    case "logs": {
      const z = -5.4;
      for (const [y, w] of [[0.5, -1], [0.5, 0], [0.5, 1], [1.35, -0.5], [1.35, 0.5]]) { k.rod(0.5, 3.4, wood, 1.2, y, z + w, [0, 0, Math.PI / 2]); k.rod(0.44, 0.04, k.mat("#D9B07A"), 2.92, y, z + w, [0, 0, Math.PI / 2]); }
      k.rod(0.6, 1, wood, 3.9, 0.5, z + 1.6); k.rod(0.05, 1.7, k.mat("#C79A5B"), 3.9, 1.65, z + 1.35, [0.35, 0, 0]); k.box(0.12, 0.42, 0.75, steel, 3.9, 1, z + 1.75, [0.35, 0, 0]);
      const cut = k.rod(0.62, 0.22, k.mat("#D9B07A"), 3.6, 2.6, z - 1.4, [0, 0, Math.PI / 2]); k.box(0.2, 2.3, 0.2, A, 3.5, 1.1, z - 1.4); k.moving.push((t, hit) => { cut.position.y = 2.6 + hit * 0.7; cut.rotation.x = hit * t; });
      look = side(z, 1.5);
      break;
    }
    case "beacon":
      k.both((s) => k.tube([[0.8, 0, s * 3.5], [0.8, 3, s * 3.3], [0.8, 5.2, 0]], 0.17, A));
      { const st = new THREE.Group(); st.position.set(0.9, 5.6, 0); st.rotation.y = Math.PI / 2; k.group.add(st); const m = k.mat("#F4F8FF", { glow: 1.6 }); for (let i = 0; i < 4; i++) k.cone(0.24, i % 2 ? 1.1 : 1.9, m, Math.sin((i / 4) * Math.PI * 2) * (i % 2 ? 0.55 : 0.95), Math.cos((i / 4) * Math.PI * 2) * (i % 2 ? 0.55 : 0.95), 0, [0, 0, -(i / 4) * Math.PI * 2], 4, st); k.ball(0.3, glowB, 0, 0, 0, st); k.moving.push((t, hit) => { m.emissiveIntensity = 0.9 + 0.3 * Math.sin(t * 2) + hit * 2.4; st.rotation.z = hit * t * 0.8; }); }
      break;
    case "wings":
      k.both((s) => { const w = new THREE.Group(); w.position.set(0.8, 2.6, s * 3.1); k.group.add(w); for (let i = 0; i < 7; i++) k.box(0.12, 0.5, 2.4 - i * 0.2, i % 2 ? hot : A, 0, 1.7 - i * 0.42, s * (1.2 - i * 0.08), [-s * (0.75 - i * 0.16), 0, 0], w); k.moving.push((t, hit) => { w.rotation.x = -s * (0.05 + hit * 0.35 * (0.6 + 0.4 * Math.sin(t * 5))); }); k.box(0.4, 3.4, 0.4, dark, 0.8, 1.7, s * 3.1); });
      k.cone(0.35, 1, gold, 1, 5, 0, [0, 0, -1.2], 5); k.ball(0.55, A, 0.6, 5, 0);
      break;
    case "coil": {
      const z = -5.2, copper = k.mat("#B8692F", { metal: 0.75, rough: 0.35 });
      k.hoop(1.5, 0.42, copper, 1.8, 0.42, z, [Math.PI / 2, 0, 0]); k.hoop(1.1, 0.38, A, 1.8, 1.1, z, [Math.PI / 2, 0, 0]);
      const head = new THREE.Group(); head.position.set(1.8, 1.4, z); k.group.add(head);
      k.tube([[0, 0, 0], [-0.4, 1, 0], [0, 2, 0.1], [0.7, 2.5, 0.2]], 0.32, copper, head); k.box(1.2, 0.4, 0.9, copper, 1.2, 2.65, 0.2, undefined, head); k.box(1, 0.16, 0.75, A, 1.3, 2.3, 0.2, [0, 0, -0.35], head); k.both((s) => { k.cone(0.07, 0.5, white, 1.65, 2.3, 0.2 + s * 0.25, [Math.PI, 0, 0], 6, head); k.ball(0.1, hot, 1.5, 2.9, 0.2 + s * 0.35, head); });
      k.moving.push((t, hit) => { head.rotation.y = Math.sin(t * 0.9) * 0.3; head.rotation.z = -hit * 0.45 * Math.max(0, Math.sin(t * 2.6)); });
      look = side(z, 2.3, 8.5);
      break;
    }
    case "masks":
      k.both((s) => {
        const m = new THREE.Group(); m.position.set(1.4, 2.6, s * 4.4); m.rotation.y = Math.PI / 2 - s * 0.3; k.group.add(m);
        k.ball(1.05, s > 0 ? A : gold, 0, 0, -0.35, m).scale.set(1, 1.25, 0.5); for (const e of [-0.38, 0.38]) k.ball(0.2, dark, e, 0.25, 0.14, m); k.hoop(0.42, 0.09, dark, 0, s > 0 ? -0.2 : -0.75, 0.16, [0, 0, s > 0 ? Math.PI : 0], Math.PI, m);
        for (let i = 0; i < 7; i++) k.cone(0.16, 1.3, [A, gold, k.mat("#1E8A45")][i % 3], (i - 3) * 0.32, 1.6 - Math.abs(i - 3) * 0.12, -0.4, [0, 0, -(i - 3) * 0.24], 5, m);
        k.moving.push((t, hit) => { m.rotation.z = Math.sin(t * 2.4 + s) * (0.05 + 0.2 * hit); m.position.y = 2.6 + Math.abs(Math.sin(t * 4)) * 0.4 * hit; }); k.rod(0.09, 1.8, gold, 1.3, 0.9, s * 4.4);
      });
      look = side(-4.4, 2.6, 8);
      break;
    case "mast":
      k.both((s) => { k.rod(0.15, 7.2, white, 1, 3.6, s * 3.9, undefined, 0.08); for (let i = 0; i < 2; i++) { const f = k.box(0.05, 1.1, 1.5, k.mat("#B3202E"), 1, 6.4 - i * 1.3, s * 3.9 - s * 0.85); k.box(0.07, 0.45, 0.6, dark, 0, 0, 0, undefined, f); k.moving.push((t, hit) => { f.rotation.y = Math.sin(t * (4 + 5 * hit) + i) * (0.12 + 0.3 * hit); }); } });
      k.tube([[1, 5.2, -3.9], [1, 4.5, 0], [1, 5.2, 3.9]], 0.05, dark); for (let i = 0; i < 5; i++) k.box(0.1, 0.5, 0.7, i % 2 ? A : B, 1, 4.35 + Math.abs(i - 2) * 0.12, -2.4 + i * 1.2);
      break;
    case "claws":
      k.both((s) => { const c = new THREE.Group(); c.position.set(0.8, 0, s * 3.7); k.group.add(c); k.tube([[0, 0, 0], [0, 2.4, s * 0.8], [0, 4.2, 0]], 0.42, A, c); k.tube([[0, 4.1, 0], [0, 5.4, -s * 0.1], [0, 6, -s * 1.3]], 0.3, B, c); k.tube([[0, 4.1, 0], [0, 4.7, -s * 1.1], [0, 5.4, -s * 1.7]], 0.2, A, c); k.moving.push((t, hit) => { c.rotation.x = s * hit * 0.16 * (1 + Math.sin(t * 6)); }); });
      break;
    case "fault":
      k.both((s) => { for (let i = 0; i < 5; i++) k.put(new THREE.DodecahedronGeometry(0.9 - i * 0.1), i % 2 ? stone : k.mat("#5B5148", { rough: 1 }), 0.2 + i * 0.9, 0.45 + (i === 1 ? 0.8 : 0), s * (3.9 + (i % 3) * 0.6), [i, i * 2, 0]); k.box(4.6, 0.05, 0.22, glowB, 2.4, 0.04, s * 3.15, [0, s * 0.12, 0]); });
      { const pen = k.box(0.1, 1, 0.08, k.mat("#D6303F", { glow: 0.8 }), 1, 4.6, 0); k.both((s) => k.box(0.3, 4, 0.3, dark, 0.8, 2, s * 3.4)); k.box(0.2, 1.4, 7, white, 0.85, 4.6, 0); k.moving.push((t, hit) => { pen.position.z = Math.sin(t * (1.5 + 14 * hit)) * (0.3 + 2.6 * hit); }); }
      break;
    case "bridge":
      k.both((s) => { const m = k.mat("#B8472A"); for (const x of [0.2, 1.6]) k.box(0.45, 6.4, 0.45, m, x, 3.2, s * 3.6); for (const y of [2.8, 4.4, 6]) k.box(1.6, 0.35, 0.5, m, 0.9, y, s * 3.6); });
      for (const x of [0.2, 1.6]) k.tube([[x, 6.3, -3.6], [x, 4.4, 0], [x, 6.3, 3.6]], 0.07, k.mat("#B8472A")); k.box(0.12, 0.8, 4, gold, 1.8, 3.9, 0);
      break;
    case "pines":
      k.both((s) => [[-0.4, 3.9, 5.6], [1.6, 4.6, 4.6], [3.1, 6.2, 5.2], [0.9, 6.4, 6.2]].forEach(([x, z, h], i) => { k.rod(0.18, h * 0.3, wood, x, h * 0.15, s * z); for (let j = 0; j < 3; j++) { const c = k.cone(1.15 - j * 0.28, h * 0.36, k.mat(j % 2 ? "#1F5A3A" : "#184A30", { rough: 1 }), x, h * (0.34 + j * 0.23), s * z, undefined, 8); k.moving.push((t, hit) => { c.rotation.x = Math.sin(t * 7 + i) * 0.07 * hit; }); } }));
      k.both((s) => { const e = k.ball(0.07, k.mat("#FFD45A", { glow: 0.1 }).clone(), 0.6, 2.3, -4.9 + s * 0.17); k.moving.push((t, hit) => { (e.material as THREE.MeshStandardMaterial).emissiveIntensity = hit > 0.15 && t % 2.7 > 0.15 ? 3 : 0; }); });
      break;
  }
  k.group.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
  return { group: k.group, moving: k.moving, look };
}

/** What a holiday adds by the tunnel, on top of the club's own. */
export function buildHoliday(day: Holiday): THREE.Group | null {
  if (day === "none") return null;
  const k = new Kit();
  if (day === "halloween") k.both((s) => [[2.6, 0.62, 6.6], [3.9, 0.42, 6], [1.4, 0.48, 7.3]].forEach(([x, r, z]) => {
    const p = k.mat("#D9661B", { rough: 0.6 }), lit = k.mat("#FFC24A", { glow: 2.4 });
    for (let i = 0; i < 5; i++) k.ball(r * 0.72, p, x + Math.cos((i / 5) * 6.28) * r * 0.36, r * 0.75, s * z + Math.sin((i / 5) * 6.28) * r * 0.36);
    k.rod(0.07, 0.3, k.mat("#3F5A2A"), x, r * 1.6, s * z); for (const e of [-1, 1]) k.cone(r * 0.16, r * 0.26, lit, x + r * 1.02, r * 0.95, s * z + e * r * 0.33, undefined, 3); k.box(0.06, r * 0.15, r * 0.8, lit, x + r * 1.04, r * 0.5, s * z);
  }));
  else if (day === "christmas") k.both((s) => {
    const x = 2.4, z = s * 7;
    for (let j = 0; j < 4; j++) k.cone(1.6 - j * 0.34, 1.7, k.mat("#14502F", { rough: 1 }), x, 1.1 + j * 0.95, z, undefined, 12);
    for (let i = 0; i < 34; i++) { const y = 0.6 + i * 0.12, r = 1.55 * (1 - (y - 0.4) / 5) + 0.02, u = i * 2.4; k.ball(0.075, k.mat(["#FF4B4B", "#FFD75A", "#5FD0FF", "#FFFFFF"][i % 4], { glow: 1.9 }), x + Math.cos(u) * r, y, z + Math.sin(u) * r); }
    k.ball(0.2, k.mat("#FFE08A", { glow: 2.4 }), x, 5, z); for (const [dx, dz, c] of [[1.7, 0.5, "#A5202B"], [1.9, -0.7, "#1E6B3E"], [1.2, 1.4, "#D9B14A"]] as const) { k.box(0.7, 0.6, 0.7, k.mat(c), x + dx, 0.3, z + dz); k.box(0.74, 0.62, 0.14, k.mat("#F2F4F1"), x + dx, 0.31, z + dz); }
  });
  else if (day === "thanksgiving") k.both((s) => {
    for (const [x, y, z] of [[2, 0.4, 6.4], [3.4, 0.4, 6.5], [2.7, 1.2, 6.5]]) k.box(1.3, 0.78, 0.8, k.mat("#C99A45", { rough: 1 }), x, y, s * z);
    for (let i = 0; i < 6; i++) k.ball(0.26 + (i % 3) * 0.07, k.mat(["#D9661B", "#B4622D", "#E0A93A"][i % 3]), 1.8 + (i % 3) * 0.75, 0.26, s * (5.6 + Math.floor(i / 3) * 0.1)); for (let i = 0; i < 5; i++) k.rod(0.035, 2.4, k.mat("#B98B3E"), 1 + i * 0.12, 1.2, s * 7.1, [0.12 * (i - 2), 0, 0.1 * (i - 2)]);
  });
  else if (day === "stpatricks") k.both((s) => {
    k.put(new THREE.SphereGeometry(0.95, 22, 14, 0, 6.29, 0.75, 2.4), k.mat("#17191B", { metal: 0.5, rough: 0.4 }), 2.8, 0.85, s * 6.6); k.hoop(0.7, 0.1, k.mat("#17191B", { metal: 0.5 }), 2.8, 1.52, s * 6.6, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 22; i++) k.rod(0.17, 0.05, k.mat("#E8C25A", { metal: 0.9, rough: 0.25, glow: 0.2 }), 2.8 + Math.cos(i * 2.4) * 0.12 * Math.sqrt(i), 1.5 + (22 - i) * 0.012, s * 6.6 + Math.sin(i * 2.4) * 0.12 * Math.sqrt(i), [0.3 * Math.sin(i), 0, 0.3 * Math.cos(i)]);
    ["#D6303F", "#E2761F", "#F0C63A", "#2FA35A", "#2B6FD6", "#7A3FB3"].forEach((c, i) => k.hoop(3.6 - i * 0.16, 0.085, k.mat(c, { glow: 0.35 }), 0.4, 0, s * 9.4, ACROSS, Math.PI));
  });
  else k.both((s) => {
    for (let i = 0; i < 5; i++) { k.rod(0.04, 3.4, k.mat("#E6E7E3"), 1 + i * 1.5, 1.7, s * (6 + i * 0.35)); for (let j = 0; j < 4; j++) k.box(0.95, 0.17, 0.04, k.mat(j % 2 ? "#F4F5F1" : "#B3202E"), 1.5 + i * 1.5, 3.2 - j * 0.17, s * (6 + i * 0.35)); k.box(0.42, 0.36, 0.05, k.mat("#1F3F8F"), 1.24 + i * 1.5, 3.12, s * (6 + i * 0.35)); }
    for (let i = 0; i < 3; i++) { k.rod(0.16, 1.2, k.mat(["#B3202E", "#F4F5F1", "#1F3F8F"][i]), 4.4 + i * 0.5, 0.8, s * 5.2); k.cone(0.2, 0.4, k.mat("#D9B14A"), 4.4 + i * 0.5, 1.6, s * 5.2); }
  });
  return k.group;
}

type Rand = () => number;
/** One thing going off by the tunnel, from `from` to `to` seconds. `m` is the tunnel mouth, `share` how much a slow machine draws. */
export function effect(kind: Fx, m: V3, a: THREE.Color, b: THREE.Color, from: number, to: number, r: Rand, share: number): Particles {
  const white = new THREE.Color("#F4F6F8");
  const c = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  const many = (n: number, make: (i: number) => Omit<Bit, "born"> & { born?: number }): Bit[] => Array.from({ length: Math.max(8, Math.round(n * share)) }, (_, i) => ({ born: from + (to - from) * r(), ...make(i) }));
  const s = (i: number) => (i % 2 ? 1 : -1);
  const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)];
  const puff = (n: number, tint: () => THREE.Color, o: { push?: V3; size?: number; high?: number; fall?: number; life?: number; strength?: number } = {}) => new Particles({ look: "smoke", fall: o.fall ?? -0.12, drag: 0.9, grow: 4, strength: o.strength ?? 0.9, bits: many(n, (i) => ({
    at: [m[0] + 0.6, o.high ?? 0.2, m[2] + s(i) * (2.6 + r())], v: [(o.push?.[0] ?? 2) * (0.4 + r()), (o.push?.[1] ?? 0.8) * (0.4 + r()), (o.push?.[2] ?? 0.9) * (r() - 0.5) * 2], life: (o.life ?? 2.6) + r() * 1.6, size: (o.size ?? 0.7) * (0.7 + r() * 0.6), color: tint(),
  })) });
  switch (kind) {
    case "snow": return new Particles({ look: "confetti", fall: 1.4, drag: 1.5, bits: many(520, (i) => ({ at: [m[0] + 1, 2, m[2] + s(i) * 3.6], v: [6 + r() * 9, 5 + r() * 7, -s(i) * r() * 5], life: 4 + r() * 2, size: 0.03 + r() * 0.03, color: white })) });
    case "steam": return puff(90, () => white.clone().multiplyScalar(0.95), { push: [0.8, 3.2, 0.8], high: 5.2, size: 0.55, life: 2 });
    case "fog": return puff(80, () => white.clone().multiplyScalar(0.6), { push: [2.6, 0.2, 2.4], size: 1, fall: 0.02, life: 3.4, strength: 0.7 });
    case "smoke": return puff(90, () => white.clone().multiplyScalar(0.8).lerp(a, 0.35 + r() * 0.5));
    case "smoke2": return puff(90, () => white.clone().multiplyScalar(0.8).lerp(b, 0.35 + r() * 0.5));
    case "dust": return puff(90, () => c("#B0926A").lerp(white, r() * 0.25), { push: [3.4, 0.5, 1.8], size: 0.8, fall: 0.05 });
    case "water": return new Particles({ look: "spark", fall: 9, drag: 0.4, strength: 0.8, bits: many(620, (i) => ({ at: [m[0] + 1.4 + (i % 3) * 1.1, 0.2, m[2] + s(i) * 3.9], v: [(r() - 0.5) * 0.7, 9 + r() * 1.2, -s(i) * (3.6 + r() * 0.8)], life: 1.7, size: 0.03 + r() * 0.03, color: c("#BFE6F5", 1.2) })) });
    case "rain": return new Particles({ look: "spark", fall: 12, drag: 0.3, strength: 0.6, bits: many(700, () => ({ at: [m[0] + r() * 13, 10 + r() * 3, m[2] + (r() - 0.5) * 16], v: [-2, -9, 1.5], life: 1, size: 0.022, color: c("#C9D8E6", 1.1) })) });
    case "sparks": return new Particles({ look: "spark", fall: 9, drag: 0.6, bits: many(560, () => ({ at: [m[0] + 1.8, 1.6 + r() * 2, m[2] - 5 - r() * 1.8], v: [(r() - 0.3) * 6, 2 + r() * 5, (r() - 0.3) * 6], life: 0.9 + r() * 0.8, size: 0.035, color: pick([c("#FFB04A", 5), c("#FF7A22", 4), c("#FFE4A0", 5)]) })) });
    case "embers": return new Particles({ look: "spark", fall: -0.9, drag: 1.2, bits: many(320, (i) => ({ at: [m[0] + r() * 4, 0.3, m[2] + s(i) * (3.3 + r() * 2)], v: [(r() - 0.5) * 2, 1.5 + r() * 3, (r() - 0.5) * 2], life: 2 + r() * 1.6, size: 0.03 + r() * 0.02, color: pick([c("#FF8A30", 4), c("#FFC060", 4)]) })) });
    case "flame": return new Particles({ look: "spark", fall: -1, drag: 1.7, grow: 0.25, strength: 0.6, bits: Array.from({ length: 4 }, (_, j) => from + ((to - from) * j) / 4).flatMap((at) => many(170, (i) => ({ at: [m[0] + 1.8, 0.2, m[2] + s(i) * 4.4], v: [(r() - 0.5) * 1.4, 6 + r() * 6, (r() - 0.5) * 1.4], born: at + r() * 0.6, life: 0.4 + r() * 0.5, size: 0.4 + r() * 0.3, color: pick([new THREE.Color(5, 2.3, 0.5), new THREE.Color(4, 1.1, 0.16), new THREE.Color(6, 4, 1.6)]) }))) });
    case "gold": return new Particles({ look: "spark", fall: 7, drag: 0.6, bits: many(520, (i) => ({ at: [m[0] + 1, 4.6, m[2] + s(i) * 3.2], v: [(r() - 0.3) * 3, 3 + r() * 4, (r() - 0.5) * 3], life: 1.3 + r() * 0.8, size: 0.035, color: pick([c("#F2C55A", 3.6), c("#FFE9B0", 3.6)]) })) });
    case "beads": return new Particles({ look: "confetti", fall: 6, drag: 1.4, bits: many(560, (i) => ({ at: [m[0] + 1.2, 3.4, m[2] + s(i) * 4.4], v: [2 + r() * 9, 5 + r() * 5, -s(i) * (r() * 6 - 1)], life: 5, size: 0.05, color: pick([c("#7A3FB3"), c("#1E9A4A"), c("#F0C63A")]) })) });
    case "leaves": return new Particles({ look: "confetti", fall: 1.6, drag: 1.7, bits: many(420, (i) => ({ at: [m[0] + 1 + r() * 3, 3.5 + r() * 2, m[2] + s(i) * 4.6], v: [2 + r() * 6, 1 + r() * 3, -s(i) * r() * 4], life: 5 + r() * 2, size: 0.06 + r() * 0.03, color: pick([c("#C0561F"), c("#D9A441"), c("#8E3B1B"), c("#5D7A2E")]) })) });
    case "streamers": return new Particles({ look: "confetti", fall: 3.6, drag: 2, bits: many(560, (i) => ({ at: [m[0] + 1.2, 1, m[2] + s(i) * 3.9], v: [4 + r() * 12, 12 + r() * 9, -s(i) * r() * 7], life: 6, size: 0.05 + r() * 0.03, color: pick([a, b, white]) })) });
    case "shells": return new Particles({ look: "spark", fall: 3, drag: 1.3, bits: Array.from({ length: 7 }, (_, j) => {
      const o: V3 = [m[0] + 12 + r() * 34, 15 + r() * 8, m[2] + (r() - 0.5) * 34], col = [a, b, white][j % 3].clone().multiplyScalar(5), at = from + ((to - from) * j) / 7;
      return many(120, () => { const u = r() * 6.283, y = r() * 2 - 1, f = Math.sqrt(1 - y * y), v = 10 + r() * 3; return { at: o, v: [Math.cos(u) * f * v, y * v, Math.sin(u) * f * v], born: at, life: 1.1 + r() * 0.8, size: 0.16, color: col }; });
    }).flat() });
  }
}
/** The effects a holiday throws in with every entrance and home touchdown, with its own colours. */
export const HOLIDAY_FX: Record<Holiday, { fx: Fx[]; colors: [string, string] }> = {
  none: { fx: [], colors: ["#ffffff", "#ffffff"] }, halloween: { fx: ["smoke", "embers"], colors: ["#E2600F", "#5B2A8A"] }, thanksgiving: { fx: ["leaves"], colors: ["#B4622D", "#D9A441"] },
  christmas: { fx: ["snow", "streamers"], colors: ["#C4232F", "#1E7A45"] }, stpatricks: { fx: ["smoke", "gold"], colors: ["#1E9A4A", "#E8C25A"] }, july4: { fx: ["shells", "streamers"], colors: ["#D6303F", "#2B55C8"] },
};
