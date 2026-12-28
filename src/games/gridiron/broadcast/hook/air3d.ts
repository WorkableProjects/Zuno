/**
 * The three guests in 3D (Twitch, SportsCenter, Colossus). One small engine, three worlds: a canyon of living blocks, a studio of turning
 * steel and a hall on fire. `calm` stands behind a board, `score` is a touchdown over the whole picture, and `hit` throws things over the
 * picture for everything else. What is thrown, and how, is a line in `MOMENTS`: a new kind of play needs one line per channel and no code.
 * Everything moves in instanced batches and nothing is made while it runs. Fixed seeds, so the same moment looks the same twice.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fit } from "../../field3d/fit";
import { hashSeed } from "../../gmRandom";
import type { AirPack } from "../air/engine";
import type { BugEventKind } from "../bugEvents";
import { borrow, lights } from "./studio";

export type Mode = "calm" | "score" | "hit";
export interface Shot { pack: AirPack; mode: Mode; /** The scoring side's color, and the other one's. */ win: string; lose: string; kind?: BugEventKind; /** Which of three choreographies. */ take?: number; /** 0 to 1: how much has happened in this game already. */ power?: number }
const R = (k: number) => hashSeed("air3d", k) / 4294967296, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = (u: number) => 1 - (1 - clamp(u)) ** 3, inn = (u: number) => clamp(u) ** 3, smooth = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2;

/** Whatever is made is remembered, so that all of it can be given back. */
class Kit {
  readonly things = new THREE.Group();
  private readonly kept: Array<{ dispose: () => void }> = [];
  keep<T extends { dispose: () => void }>(x: T): T { this.kept.push(x); return x; }
  std(color: string, rough = 0.5, metal = 0, glow?: string, power = 1) { return this.keep(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(glow ? { emissive: glow, emissiveIntensity: power } : {}) })); }
  lit(color: string, opacity = 1) { return this.keep(new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending })); }
  mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, to: THREE.Object3D = this.things) { const o = new THREE.Mesh(this.keep(g), m); o.position.set(x, y, z); to.add(o); return o; }
  many(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], n: number, to: THREE.Object3D = this.things) { const o = new THREE.InstancedMesh(this.keep(g), m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); to.add(o); this.kept.push(o); return o; }
  end() { this.things.removeFromParent(); this.kept.forEach((x) => x.dispose()); }
}
const O = new THREE.Object3D(), TINT = new THREE.Color();
const set = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(s || 1e-4, sy || 1e-4, sz || 1e-4); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };

// ---------------------------------------------------------------------------
// What is thrown

/** A little picture in blocks, the way a stream draws its emotes. */
const PIXELS: Record<string, string> = {
  heart: ".##.##./#######/#######/.#####./..###../...#...", bolt: "...##/..##./.####/...##/..##./.##..", crown: "#..#..#/##.#.##/#######/#######/.#####.", bubble: ".######./########/########/.######./..##..../..#.....", star: "...#.../..###../#######/.#####./.##.##./#.....#", skull: ".#####./#######/#.###.#/#######/.##.##./.#.#.#.", up: "...#.../..###../.#####./#######/..###../..###../..###..", bomb: ".....#./..###../.#####./#######/#######/.#####./..###..", gem: ".#####./#######/.#####./..###../...#...", eye: "..###../.#####./###.###/.#####./..###..", clock: ".#####./###.###/###.###/###...#/#######/.#####.", stop: ".#####./#######/#.....#/#######/.#####.", flag: "#####../######./#####../#....../#....../#......", ball: "..####../.######./#######./.######./..####..", key: ".###..../##.#####/##.##.#./.###....", fire: "...#.../..##.../.####../.#####./###.###/.##.##.",
};
const pixels = (name: string) => { const rows = PIXELS[name].split("/"), w = Math.max(...rows.map((x) => x.length)), all: THREE.BufferGeometry[] = []; rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") all.push(new THREE.BoxGeometry(0.98, 0.98, 1.5).translate(x - (w - 1) / 2, (rows.length - 1) / 2 - y, 0)); })); return mergeGeometries(all)!.scale(1 / 7, 1 / 7, 1 / 7); };
const plate = (pts: Array<[number, number]>, deep = 0.12) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -deep / 2); };
const poly = (n: number, a: number, b = a, turn = Math.PI / 2): Array<[number, number]> => Array.from({ length: n }, (_, i) => { const q = turn + (i / n) * TAU, k = i % 2 ? b : a; return [Math.cos(q) * k, Math.sin(q) * k]; });
const join = (...g: THREE.BufferGeometry[]) => mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (!["position", "normal", "uv"].includes(k)) y.deleteAttribute(k); return y; }))!;
const cyl = (a: number, b: number, h: number, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
/** Cut and turned from steel, for the studio. */
const STEEL: Record<string, () => THREE.BufferGeometry> = {
  card: () => new THREE.BoxGeometry(1, 0.6, 0.07), star: () => plate(poly(10, 0.55, 0.23)), reel: () => join(cyl(0.5, 0.5, 0.07, 28).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.5, 0.05, 8, 28), ...[0, 1, 2].map((i) => cyl(0.11, 0.11, 0.12, 12).rotateX(Math.PI / 2).translate(Math.cos(i * 2.09) * 0.28, Math.sin(i * 2.09) * 0.28, 0))), arrow: () => plate([[-0.5, 0.14], [0.1, 0.14], [0.1, 0.36], [0.6, 0], [0.1, -0.36], [0.1, -0.14], [-0.5, -0.14]]), cup: () => join(cyl(0.36, 0.14, 0.5), cyl(0.05, 0.05, 0.24).translate(0, -0.34, 0), cyl(0.24, 0.28, 0.1).translate(0, -0.5, 0), new THREE.TorusGeometry(0.17, 0.035, 8, 18).translate(-0.37, 0.06, 0), new THREE.TorusGeometry(0.17, 0.035, 8, 18).translate(0.37, 0.06, 0)),
  shard: () => plate([[-0.5, -0.2], [0.1, 0.34], [0.52, 0.06], [0, -0.3]], 0.05), ring: () => new THREE.TorusGeometry(0.42, 0.08, 10, 30), post: () => join(cyl(0.04, 0.04, 0.5).translate(0, -0.4, 0), new THREE.BoxGeometry(0.9, 0.07, 0.07).translate(0, -0.15, 0), new THREE.BoxGeometry(0.07, 0.75, 0.07).translate(-0.42, 0.2, 0), new THREE.BoxGeometry(0.07, 0.75, 0.07).translate(0.42, 0.2, 0)), chevron: () => plate([[-0.4, 0.4], [0.05, 0.4], [0.45, 0], [0.05, -0.4], [-0.4, -0.4], [0, 0]]), lamp: () => join(cyl(0.3, 0.16, 0.4), cyl(0.33, 0.33, 0.06).translate(0, 0.2, 0)), bar: () => new THREE.BoxGeometry(0.16, 1, 0.16), hand: () => join(cyl(0.44, 0.44, 0.06, 32).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.05, 0.36, 0.05).translate(0, 0.14, 0.06), new THREE.BoxGeometry(0.26, 0.05, 0.05).translate(0.1, 0, 0.06)), cross: () => join(new THREE.BoxGeometry(1, 0.2, 0.12).rotateZ(0.785), new THREE.BoxGeometry(1, 0.2, 0.12).rotateZ(-0.785)), flag: () => join(new THREE.BoxGeometry(0.05, 1.1, 0.05).translate(-0.4, 0, 0), new THREE.BoxGeometry(0.8, 0.48, 0.04).translate(0.02, 0.3, 0)),
};
/** Hewn and forged, for the hall. */
const IRON: Record<string, () => THREE.BufferGeometry> = {
  rock: () => new THREE.DodecahedronGeometry(0.42).scale(1, 0.8, 0.9), block: () => new THREE.BoxGeometry(0.9, 0.5, 0.5), sword: () => join(plate([[-0.07, -0.35], [0.07, -0.35], [0.07, 0.6], [0, 0.78], [-0.07, 0.6]], 0.04), new THREE.BoxGeometry(0.46, 0.08, 0.09).translate(0, -0.38, 0), cyl(0.035, 0.035, 0.26).translate(0, -0.54, 0)), shield: () => join(plate([[0, 0.55], [0.44, 0.44], [0.44, -0.06], [0, -0.6], [-0.44, -0.06], [-0.44, 0.44]], 0.09), new THREE.SphereGeometry(0.14, 14, 10).translate(0, 0, 0.06)), hammer: () => join(new THREE.BoxGeometry(0.72, 0.36, 0.36).translate(0, 0.36, 0), cyl(0.05, 0.06, 1).translate(0, -0.2, 0)), axe: () => join(plate([[0, 0.1], [0.46, -0.14], [0.5, 0.56], [0, 0.34]], 0.06).translate(0.03, 0.2, 0), cyl(0.04, 0.045, 1.2)), spear: () => join(plate([[0, 0.9], [0.1, 0.56], [0, 0.46], [-0.1, 0.56]], 0.05), cyl(0.025, 0.03, 1.2)), helm: () => join(new THREE.SphereGeometry(0.4, 16, 12, 0, TAU, 0, 1.7), cyl(0.41, 0.36, 0.34, 16).translate(0, -0.16, 0), new THREE.BoxGeometry(0.06, 0.24, 0.7).translate(0, 0.36, 0)), link: () => new THREE.TorusGeometry(0.3, 0.09, 8, 18).scale(1, 1.5, 1), crown: () => join(cyl(0.4, 0.36, 0.2, 20), ...[0, 1, 2, 3, 4, 5].map((i) => new THREE.ConeGeometry(0.1, 0.3, 4).translate(Math.cos(i * 1.047) * 0.36, 0.24, Math.sin(i * 1.047) * 0.36))), rune: () => join(new THREE.BoxGeometry(0.5, 0.8, 0.12), new THREE.BoxGeometry(0.06, 0.56, 0.06).translate(-0.08, 0, 0.09), new THREE.BoxGeometry(0.3, 0.06, 0.06).rotateZ(0.7).translate(0.05, 0.12, 0.09)), brazier: () => join(cyl(0.4, 0.2, 0.26, 12), cyl(0.05, 0.05, 0.5).translate(0, -0.36, 0)), bell: () => join(cyl(0.16, 0.4, 0.6, 18), new THREE.SphereGeometry(0.1, 10, 8).translate(0, -0.34, 0), new THREE.TorusGeometry(0.1, 0.03, 6, 14).translate(0, 0.38, 0)), gate: () => join(...[-2, -1, 0, 1, 2].map((i) => cyl(0.04, 0.04, 1.1, 8).translate(i * 0.2, 0, 0)), new THREE.BoxGeometry(1, 0.07, 0.07).translate(0, 0.3, 0), new THREE.BoxGeometry(1, 0.07, 0.07).translate(0, -0.3, 0)),
};
type How = "fountain" | "rain" | "vortex" | "shatter" | "wave" | "ring" | "cage" | "clash" | "climb" | "orbit" | "sink" | "strike";
/** What a kind of play throws: the crowd of small things, the one large thing, how they move, how many, how hard the camera takes it, and seconds. */
type Moment = [small: string, hero: string, how: How, n: number, knock: number, secs: number];
export const MOMENTS: Record<AirPack, Partial<Record<BugEventKind, Moment>>> = {
  tw: {
    interception: ["eye", "skull", "clash", 60, 0.5, 2.6], fumble: ["ball", "bomb", "shatter", 56, 0.7, 2.5], sack: ["bolt", "bomb", "strike", 50, 1, 2.3], "big-play": ["fire", "up", "wave", 64, 0.35, 2.4], "field-goal": ["gem", "up", "fountain", 60, 0.3, 2.6], "missed-field-goal": ["skull", "stop", "sink", 40, 0.2, 2.2], downs: ["stop", "skull", "cage", 34, 0.6, 2.4], safety: ["bomb", "skull", "strike", 60, 1, 2.6], lead: ["crown", "crown", "vortex", 54, 0.3, 2.6], takeover: ["bolt", "bolt", "vortex", 60, 0.5, 2.6],
    "red-zone": ["fire", "", "climb", 26, 0, 1.7], "first-down": ["up", "", "climb", 16, 0, 1.2], flag: ["flag", "", "rain", 14, 0, 1.5], timeout: ["clock", "", "orbit", 12, 0, 1.6], ruling: ["bubble", "", "orbit", 14, 0, 1.6], point: ["star", "", "fountain", 18, 0, 1.4], "no-point": ["stop", "", "sink", 12, 0, 1.4], final: ["crown", "crown", "fountain", 90, 0.3, 4],
  },
  sc: {
    interception: ["arrow", "arrow", "clash", 48, 0.5, 2.5], fumble: ["shard", "ring", "shatter", 60, 0.8, 2.4], sack: ["shard", "cross", "strike", 54, 1, 2.3], "big-play": ["chevron", "star", "wave", 54, 0.3, 2.4], "field-goal": ["ring", "post", "fountain", 40, 0.3, 2.6], "missed-field-goal": ["bar", "cross", "sink", 34, 0.2, 2.2], downs: ["bar", "cross", "cage", 30, 0.6, 2.4], safety: ["card", "star", "strike", 50, 1, 2.6], lead: ["cup", "cup", "vortex", 36, 0.3, 2.6], takeover: ["star", "lamp", "vortex", 48, 0.4, 2.6],
    "red-zone": ["bar", "", "climb", 24, 0, 1.7], "first-down": ["chevron", "", "climb", 12, 0, 1.2], flag: ["flag", "", "rain", 12, 0, 1.5], timeout: ["hand", "", "orbit", 10, 0, 1.6], ruling: ["reel", "", "orbit", 10, 0, 1.6], point: ["ring", "", "fountain", 14, 0, 1.4], "no-point": ["cross", "", "sink", 10, 0, 1.4], final: ["cup", "cup", "fountain", 60, 0.3, 4],
  },
  colossus: {
    interception: ["sword", "sword", "clash", 46, 0.7, 2.7], fumble: ["helm", "axe", "shatter", 44, 0.9, 2.6], sack: ["rock", "hammer", "strike", 60, 1.3, 2.5], "big-play": ["spear", "spear", "wave", 48, 0.5, 2.5], "field-goal": ["spear", "shield", "fountain", 40, 0.4, 2.7], "missed-field-goal": ["rock", "shield", "sink", 40, 0.3, 2.3], downs: ["gate", "gate", "cage", 26, 0.9, 2.6], safety: ["link", "hammer", "strike", 60, 1.3, 2.8], lead: ["crown", "crown", "vortex", 34, 0.5, 2.8], takeover: ["rune", "helm", "vortex", 40, 0.6, 2.8],
    "red-zone": ["brazier", "", "climb", 18, 0, 1.8], "first-down": ["shield", "", "climb", 10, 0, 1.2], flag: ["rune", "", "rain", 12, 0, 1.6], timeout: ["bell", "", "orbit", 8, 0, 1.8], ruling: ["rune", "", "orbit", 10, 0, 1.7], point: ["shield", "", "fountain", 12, 0, 1.4], "no-point": ["block", "", "sink", 14, 0, 1.5], final: ["shield", "crown", "fountain", 60, 0.5, 4],
  },
};
/** Where the `i`th of `n` is `t` seconds in, `u` of the way through: position, turn and size. */
const WAYS: Record<How, (i: number, n: number, t: number, u: number) => [number, number, number, number, number, number, number]> = {
  fountain: (i, _n, t, u) => { const v = 6 + 5 * R(i), a = R(i + 99) * TAU, q = t - R(i + 7) * 0.35; return [Math.cos(a) * (0.6 + 2.6 * R(i + 50)) * q * 1.3, -4 + v * q - 4.6 * q * q, Math.sin(a) * 1.6 * q, q * 5 * R(i), q * 4, i, (q > 0 ? 1 : 0) * (1 - inn((u - 0.8) * 5))]; },
  rain: (i, _n, t, u) => { const q = t * (0.7 + R(i + 4) * 0.6); return [(R(i) - 0.5) * 14, 5.4 - q * 7, (R(i + 9) - 0.5) * 4, q * 3, q * 2 + i, 0, 1 - inn((u - 0.8) * 5)]; },
  vortex: (i, n, t, u) => { const a = (i / n) * TAU * 3 + t * 3.2, h = -3.6 + ((i / n) * 7.4 * out(u * 1.8)), q = (4.6 - 2.6 * smooth(u)) * (0.7 + 0.3 * R(i)); return [Math.cos(a) * q, h, Math.sin(a) * q, t * 2, a, 0, out(u * 4) * (1 - inn((u - 0.78) * 4.5))]; },
  shatter: (i, _n, t, u) => { const a = R(i) * TAU, b = (R(i + 30) - 0.5) * 2.4, q = out(t * 0.9) * (5 + 6 * R(i + 60)); return [Math.cos(a) * q, Math.sin(a) * q * 0.7 + b - 1.6 * t * t * 0.4, q * 0.7 * R(i + 77), t * 6 * R(i), t * 5, i, 1 - inn((u - 0.6) * 2.5)]; },
  wave: (i, n, t, u) => { const x = -9 + ((i / n) * 6) + t * 8.5; return [x, -2.6 + Math.sin(x * 0.9 + i) * 1.5 + 2 * R(i), (R(i + 5) - 0.5) * 3, t * 3, 0.4, -0.3, 1 - inn((u - 0.86) * 7)]; },
  ring: (i, n, t, u) => { const a = (i / n) * TAU, q = 0.6 + out(t) * 6.4; return [Math.cos(a) * q, -1.5 + Math.sin(a * 3 + t * 5) * 0.4, Math.sin(a) * q, t * 3, -a, 0, 1 - inn((u - 0.6) * 2.5)]; },
  cage: (i, n, t, u) => { const a = (i / n) * TAU, y = 7 * (1 - out((t - R(i) * 0.3) * 2.6)) - 0.6; return [Math.cos(a) * 3.3, y + (i % 3) * 1.1 - 1.1, Math.sin(a) * 3.3, 0, -a + Math.PI / 2, 0, 1 - inn((u - 0.78) * 4.5)]; },
  clash: (i, _n, t, u) => { const s = i % 2 ? 1 : -1, hit = 0.55, x = t < hit ? s * (9 - (8.6 * smooth(t / hit))) : s * (0.4 + (t - hit) * (2 + 6 * R(i))), y = (R(i + 3) - 0.5) * 3 + (t > hit ? (R(i + 8) - 0.2) * 5 * (t - hit) - 3 * (t - hit) ** 2 : 0); return [x, y, (R(i + 11) - 0.5) * 3, t > hit ? (t - hit) * 7 * R(i) : 0, 0, s * (t < hit ? 1.57 : 1.57 + (t - hit) * 5), 1 - inn((u - 0.75) * 4)]; },
  climb: (i, n, t, u) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), q = out(t * 2.2 - k * 0.07); return [s * (6.4 + (k % 3) * 0.7), -5 + (k / (n / 2)) * 7 * q, 0, 0, t * 1.6 * s, 0, q * (1 - inn((u - 0.75) * 4))]; },
  orbit: (i, n, t, u) => { const a = (i / n) * TAU + t * 0.9; return [Math.cos(a) * 7, 2.9 + Math.sin(a) * 0.7, Math.sin(a) * 2, 0, t * 2, 0, 0.9 * out(u * 5) * (1 - inn((u - 0.75) * 4))]; },
  sink: (i, _n, t, u) => { const a = R(i) * TAU, q = 1 - smooth(u * 0.9); return [Math.cos(a) * 6 * q * R(i + 2), 2.4 * R(i + 5) - 5.5 * inn(u * 1.1), Math.sin(a) * 3 * q, t, t * (0.5 + R(i)), 0, out(u * 5)]; },
  strike: (i, _n, t, u) => { const q = Math.max(0, t - 0.32), a = R(i) * TAU, v = 3 + 7 * R(i + 20); return [Math.cos(a) * v * q, -2.2 + (3 + 5 * R(i + 40)) * q - 6.5 * q * q, Math.sin(a) * v * q * 0.6 + q * 2, q * 8 * R(i), q * 6, i, (q > 0 ? 1 : 0) * (1 - inn((u - 0.7) * 3.4))]; },
};

// ---------------------------------------------------------------------------
// Fire, for real: a shader, not a picture

const FIRE_V = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const FIRE_F = `varying vec2 vUv; uniform float uT, uHeat, uWide, uSoft; uniform vec3 uTint;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main() {
  vec2 p = vec2(vUv.x * uWide, vUv.y * 2.4 - uT * 1.5);
  float w = fbm(p * 1.3 + vec2(0., -uT * .7)), q = fbm(p + vec2(w * 1.5, w * .8));
  float edge = uSoft > .5 ? smoothstep(0., .34, vUv.x) * smoothstep(1., .66, vUv.x) : 1.;
  float f = q * 1.75 * edge - vUv.y * (1.55 - uHeat) + uHeat * .32 * edge;
  float a = smoothstep(.18, .5, f);
  vec3 c = mix(vec3(.5, .05, .01), vec3(1., .36, .05), smoothstep(.2, .55, f)); c = mix(c, vec3(1., .7, .2), smoothstep(.6, 1., f)); c = mix(c, vec3(1., .94, .74), smoothstep(1.05, 1.5, f));
  c = mix(c, uTint * 1.5, .3 * smoothstep(.62, .2, f));
  gl_FragColor = vec4(c * (.62 + .38 * smoothstep(.3, .9, f)), a);
  #include <colorspace_fragment>
}`;
const fire = (k: Kit, w: number, h: number, wide: number, soft: boolean, tint: string) => { const m = k.keep(new THREE.ShaderMaterial({ vertexShader: FIRE_V, fragmentShader: FIRE_F, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { uT: { value: 0 }, uHeat: { value: 0.5 }, uWide: { value: wide }, uSoft: { value: soft ? 1 : 0 }, uTint: { value: new THREE.Color(tint) } } })); return { mesh: k.mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m), u: m.uniforms }; };
const sparks = (k: Kit, n: number, color: string, size: number) => { const at = new Float32Array(n * 3), g = k.keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); const p = new THREE.Points(g, k.keep(new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }))); p.frustumCulled = false; k.things.add(p); return (f: (i: number) => [number, number, number]) => { for (let i = 0; i < n; i++) { const [x, y, z] = f(i); at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z; } g.attributes.position.needsUpdate = true; }; };

// ---------------------------------------------------------------------------
// The worlds. Each gets the clock and moves itself and the camera

type World = (t: number, cam: THREE.PerspectiveCamera, beat: number) => void;
const NX = 26, NZ = 30;
/** Twitch: a canyon of blocks. It breathes with the show, neon gates stand in it, and a touchdown goes through it like an earthquake. */
function canyon(k: Kit, s: Shot): World {
  const m = k.std("#ffffff", 0.42, 0.25), city = k.many(new THREE.BoxGeometry(0.94, 1, 0.94).translate(0, 0.5, 0), m, NX * NZ), win = new THREE.Color(s.win), base = ["#1F1235", "#2D1758", "#4B22A0", "#6C2FE0", "#9146FF"].map((c) => new THREE.Color(c)), lime = new THREE.Color("#00F593"), pink = new THREE.Color("#FF2E88");
  const gates = [k.lit("#00F593"), k.lit("#FF2E88"), k.lit("#BF94FF")], frame = k.keep(join(new THREE.BoxGeometry(5.4, 0.12, 0.12).translate(0, 2.6, 0), new THREE.BoxGeometry(5.4, 0.12, 0.12).translate(0, -1, 0), new THREE.BoxGeometry(0.12, 3.7, 0.12).translate(-2.7, 0.8, 0), new THREE.BoxGeometry(0.12, 3.7, 0.12).translate(2.7, 0.8, 0))), rings = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Mesh(frame, gates[i % 3]); k.things.add(g); return g; });
  const emotes = ["heart", "crown", "bolt", "fire"].map((x, i) => k.many(pixels(x), k.std(["#FF2E88", "#FFC93C", "#00F593", "#FF7A1F"][i], 0.35, 0.1, ["#FF2E88", "#FFC93C", "#00F593", "#FF7A1F"][i], 0.45), 40));
  const big = s.mode === "score", take = s.take ?? 0, power = 1 + 0.6 * (s.power ?? 0);
  return (t, cam, beat) => {
    const go = big ? t * (take === 1 ? 5.5 : 7) : t * 0.7, boom = big ? Math.max(0, t - 1.5) : 0;
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const i = z * NX + x, far = Math.abs(x - (NX - 1) / 2), wz = ((z * 1.0 - go) % NZ + NZ) % NZ, id = Math.floor((z - Math.floor((z * 1.0 - go) / NZ) * NZ)) * 31 + x * 7, d = Math.hypot(x - (NX - 1) / 2, wz - 10), wave = boom ? Math.exp(-((d - boom * 13) ** 2) / 5) * 4 * power : 0;
      const tall = (far < 2.6 ? 0.12 : 0.5 + R(id) * (0.7 + far * 0.55)) * (1 + 0.16 * Math.sin(t * 2.4 + R(id + 5) * 6) + 0.25 * beat * R(id + 9)) + wave;
      set(city, i, x - (NX - 1) / 2, -2.4, 5 - wz, 0, 0, 0, 1, tall, 1);
      const hit = boom && d < boom * 13; TINT.copy(R(id + 2) > 0.965 ? lime : R(id + 3) > 0.975 ? pink : base[Math.floor(R(id + 1) * 5)]); if (hit) TINT.lerp(win, 0.55 + 0.4 * R(id)); if (wave > 0.6) TINT.lerp(lime, 0.5); city.setColorAt(i, TINT);
    }
    city.instanceMatrix.needsUpdate = true; if (city.instanceColor) city.instanceColor.needsUpdate = true;
    rings.forEach((g, i) => { const z = 5 - (((i * 4.4 - go) % 30.8) + 30.8) % 30.8; g.position.set(0, 0.1, z); g.rotation.z = Math.sin(t * 0.7 + i) * 0.12 + (big ? t * 0.5 : 0); g.scale.setScalar(1 + 0.05 * beat); });
    emotes.forEach((e, q) => { for (let i = 0; i < 40; i++) { const o = q * 40 + i, v = big ? boom * 1.7 - R(o) * 0.8 : -1; if (v <= 0 || i > 22 * power) { set(e, i, 0, -99, 0, 0, 0, 0, 0); continue; } const y = 7 - ((v * (2.4 + 2 * R(o + 9))) % 11); set(e, i, (R(o + 3) - 0.5) * 13, y, 3 - R(o + 6) * 9, v * 2 * R(o), v * 2.4, R(o) * 6, 0.62 + 0.4 * R(o + 1)); } e.instanceMatrix.needsUpdate = true; });
    const sway = Math.sin(t * 0.5) * (big ? 0.7 : 1.1), shake = boom ? Math.exp(-boom * 3) * 0.25 : 0;
    if (big && take === 2) cam.position.set(Math.sin(t * 0.55) * 5.2, 3.4 - 0.8 * out(t / 3), 7); else cam.position.set(sway + Math.sin(t * 61) * shake, (big && take === 1 ? 6 - 4.6 * smooth(t / 1.6) : 0.9) + Math.cos(t * 53) * shake, 6.4);
    cam.lookAt(sway * 0.4, big ? 0.7 : 1.1, -6); cam.rotateZ(Math.sin(t * 0.4) * 0.05 + (big && take === 0 ? 0.22 * (1 - out(t / 1.5)) : 0));
  };
}
/** SportsCenter: a curved wall of steel cards that turn, a chrome medallion, beams through the dust and film running through the room. */
function newsroom(k: Kit, s: Shot): World {
  const front = k.std("#AEB6C2", 0.24, 0.95), back = k.std(s.win, 0.3, 0.55, s.win, 0.22), rim = k.std("#E6E9EE", 0.16, 1), nx = 15, ny = 6, card = new THREE.BoxGeometry(1.14, 1.02, 0.07), wall = k.many(card, [rim, rim, rim, rim, front, back], nx * ny);
  const red = k.std("#D3122D", 0.24, 0.4, "#7A0A18", 0.7), chrome = k.std("#F5F7FA", 0.07, 1), dark = k.std("#0D0F14", 0.4, 0.5), coin = new THREE.Group(); k.things.add(coin); k.mesh(new THREE.TorusGeometry(1.5, 0.16, 18, 72), chrome, 0, 0, 0, coin); k.mesh(cyl(1.46, 1.46, 0.16, 60).rotateX(Math.PI / 2), red, 0, 0, 0, coin); k.mesh(new THREE.TorusGeometry(1.24, 0.03, 8, 60), chrome, 0, 0, 0.1, coin);
  const line = (p: Array<[number, number]>, z: number, thick: number, mat: THREE.Material) => k.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, z)), false, "catmullrom", 0.35), 60, thick, 10), mat, 0, 0, 0, coin), S: Array<[number, number]> = [[0.05, 0.52], [-0.75, 0.56], [-1.02, 0.28], [-0.72, 0.02], [-0.3, -0.02], [-0.04, -0.28], [-0.32, -0.56], [-1.12, -0.52]], C: Array<[number, number]> = [[1.14, 0.54], [0.5, 0.56], [0.2, 0.26], [0.2, -0.26], [0.5, -0.56], [1.14, -0.54]];
  for (const p of [S, C]) { line(p, 0.12, 0.19, dark); line(p, 0.22, 0.12, chrome); }
  const film = document.createElement("canvas"); film.width = 512; film.height = 96; const c = film.getContext("2d")!; c.fillStyle = "#0B0D12"; c.fillRect(0, 0, 512, 96); for (let i = 0; i < 4; i++) { const g = c.createLinearGradient(i * 128, 0, i * 128 + 128, 96); g.addColorStop(0, i % 2 ? s.win : "#3F7A48"); g.addColorStop(1, i % 2 ? "#10151F" : s.lose); c.fillStyle = g; c.fillRect(i * 128 + 8, 18, 112, 60); c.fillStyle = "#E6E9EE"; for (let j = 0; j < 6; j++) { c.fillRect(i * 128 + 6 + j * 21, 4, 11, 8); c.fillRect(i * 128 + 6 + j * 21, 84, 11, 8); } }
  const map = k.keep(new THREE.CanvasTexture(film)); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.repeat.x = 6; const strip = k.keep(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.2, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.35 })), tapes = [0, 1].map(() => { const g = new THREE.PlaneGeometry(30, 1.5, 90, 1), m = k.mesh(g, strip); m.frustumCulled = false; return g; });
  const ray = k.lit("#CFE0FF", 0.07), beams = Array.from({ length: 6 }, (_, i) => k.mesh(new THREE.ConeGeometry(1.5, 13, 20, 1, true).translate(0, -6.5, 0), ray, (i - 2.5) * 2.8, 7, -3)); k.mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), k.std("#0B0D12", 0.22, 0.9), 0, -3.1, 0); k.mesh(new THREE.BoxGeometry(40, 0.07, 0.05), k.lit("#E31837"), 0, -2.95, -5.4);
  const big = s.mode === "score", take = s.take ?? 0;
  return (t, cam, beat) => {
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, a = ((x - (nx - 1) / 2) / nx) * 2.1, d = take === 1 ? x * 0.09 : take === 2 ? (ny - y) * 0.16 + R(i) * 0.3 : Math.hypot(x - 7, (y - 2.5) * 1.6) * 0.13, turn = big ? smooth((t - 0.7 - d) / 0.55) * Math.PI + smooth((t - 3.4 - d) / 0.55) * TAU : (((t * 0.22 + R(i) * 7) % 7) < 0.7 ? smooth(((t * 0.22 + R(i) * 7) % 7) / 0.7) * TAU : 0);
      set(wall, i, Math.sin(a) * 9.4, (y - 2.5) * 1.08 + 0.7, -Math.cos(a) * 9.4 + 2.4, turn, -a, 0);
    }
    wall.instanceMatrix.needsUpdate = true;
    const q = big ? out((t - 1.5) / 1.1) : 1; coin.position.set(big ? 0 : 5.2, (big ? 1.1 : 1.9) + Math.sin(t) * 0.08, big ? 9 - 9.4 * q : -3); coin.rotation.set(0.1 * Math.sin(t * 0.8), big ? (1 - q) * 16 + Math.sin(t * 0.7) * 0.45 : Math.sin(t * 0.5) * 0.7, 0); coin.scale.setScalar((big ? (t < 1.5 ? 0 : 1.25) : 0.8) * (1 + 0.03 * beat) || 1e-4); if (big && t > 3.2) { const w = smooth((t - 3.2) / 0.8); coin.position.x = -5.4 * w; coin.position.y += 2.3 * w; coin.scale.multiplyScalar(1 - 0.5 * w); }
    tapes.forEach((g, n) => { const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const row = i >= 91 ? -1 : 1, x = -15 + ((i % 91) / 90) * 30; p.setXYZ(i, x, (n ? -1.9 : 3.6) + Math.sin(x * 0.42 + t * 1.3 + n * 2) * 0.7 + row * 0.6 * Math.cos(x * 0.25 + t + n), (n ? 0.4 : -2) + Math.cos(x * 0.35 + t * 0.9 + n) * 1.1 + row * 0.4 * Math.sin(x * 0.25 + t)); } p.needsUpdate = true; g.computeVertexNormals(); }); map.offset.x = t * 0.09;
    beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.6 + i * 1.7) * 0.45; b.rotation.x = 0.25 + 0.12 * Math.sin(t * 0.8 + i); });
    const z = big ? 9.4 - 1.6 * out(t / 4) : 9, side = big ? [Math.sin(t * 0.5) * 1.6, 4 - 5 * smooth(t / 3), -3 + 5 * smooth(t / 3)][take] : Math.sin(t * 0.2) * 1.8; cam.position.set(side, 0.7 + 0.3 * Math.sin(t * 0.3), z); cam.lookAt(side * 0.3, 0.6, -4);
  };
}
/** One of the two who hold the hall. */
function giant(k: Kit, color: string) {
  const stone = k.std("#A89478", 0.86, 0.02, "#FF5A12", 0), dark = k.std("#4C3E31", 0.9, 0.02, "#FF4A0A", 0), bronze = k.std("#C98B3E", 0.32, 0.9, "#FF7A1F", 0), field = k.std(color, 0.4, 0.4, color, 0.15), eyes = k.lit("#FFD27A"), all = new THREE.Group(), head = new THREE.Group(), arm = new THREE.Group(), blade = new THREE.Group(); stone.flatShading = dark.flatShading = true; k.things.add(all);
  const p = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = all) => k.mesh(g, m, x, y, z, to);
  for (const x of [-0.45, 0.45]) { p(cyl(0.3, 0.4, 1.5, 8), dark, x, 0.75, 0); p(new THREE.BoxGeometry(0.62, 0.3, 0.9), bronze, x, 0.15, 0.12); p(new THREE.BoxGeometry(0.5, 0.5, 0.2), bronze, x, 1.3, 0.34); }
  p(cyl(0.72, 0.95, 0.95, 9), field, 0, 1.75, 0); for (let i = -2; i < 3; i++) p(new THREE.BoxGeometry(0.26, 0.8, 0.08), i % 2 ? bronze : dark, i * 0.29, 1.6, 0.78 - Math.abs(i) * 0.09); p(cyl(1.12, 0.74, 1.7, 9), stone, 0, 3, 0); p(new THREE.BoxGeometry(1.1, 0.95, 0.2), bronze, 0, 3.2, 0.82); p(cyl(0.36, 0.36, 0.1, 20).rotateX(Math.PI / 2), field, 0, 3.25, 0.95); for (const x of [-1.2, 1.2]) { p(new THREE.SphereGeometry(0.56, 10, 8), stone, x, 3.65, 0); p(new THREE.ConeGeometry(0.17, 0.6, 5), bronze, x * 1.08, 4.2, 0); }
  p(new THREE.BoxGeometry(2, 3.4, 0.08), field, 0, 2.3, -0.86).rotation.x = 0.1; head.position.set(0, 4.35, 0); all.add(head); p(new THREE.DodecahedronGeometry(0.52), stone, 0, 0.1, 0, head); p(new THREE.BoxGeometry(0.74, 0.5, 0.5), bronze, 0, 0.12, 0.22, head); p(new THREE.BoxGeometry(0.5, 0.08, 0.08), eyes, 0, 0.16, 0.49, head); p(new THREE.BoxGeometry(0.12, 0.66, 1), field, 0, 0.62, -0.05, head);
  arm.position.set(1.32, 3.55, 0.1); all.add(arm); p(cyl(0.25, 0.3, 1.5, 7), stone, 0, -0.7, 0, arm); const shield = new THREE.Group(); shield.position.set(0.1, -1.1, 0.55); arm.add(shield); p(cyl(0.98, 0.98, 0.14, 30).rotateX(Math.PI / 2), field, 0, 0, 0, shield); p(new THREE.TorusGeometry(0.98, 0.12, 10, 34), bronze, 0, 0, 0.03, shield); p(new THREE.SphereGeometry(0.26, 14, 10), bronze, 0, 0, 0.1, shield);
  blade.position.set(-1.32, 3.55, 0.1); all.add(blade); p(cyl(0.25, 0.3, 1.5, 7), stone, 0, -0.7, 0, blade); p(IRON.sword().scale(2.6, 2.9, 2.6).rotateX(Math.PI), bronze, 0, -2.6, 0.45, blade);
  const mats = [stone, dark, bronze];
  /** 0 is cold stone; at 1 it glows from inside. `char` burns it black. */
  return { all, head, arm, blade, heat: (h: number, char = 0) => { mats.forEach((m, i) => { m.emissiveIntensity = h * [0.55, 0.75, 0.5][i]; }); stone.color.set("#A89478").lerp(TINT.set("#17100B"), char); dark.color.set("#4C3E31").lerp(TINT, char); bronze.color.set("#C98B3E").lerp(TINT, char * 0.8); field.color.set(color).lerp(TINT, char * 0.85); field.emissiveIntensity = 0.15 + h * 0.8; } };
}
const BX = 13, BY = 8;
/** Colossus: the hall on fire. A wall slams shut, heats until its joints shine, and bursts at the camera; behind it one giant glows and the other burns down. */
function inferno(k: Kit, s: Shot): World {
  const big = s.mode === "score", back = fire(k, 30, 15, 7, false, "#FF6A18"), low = fire(k, 26, 5.4, 9, false, s.win), winner = giant(k, s.win), loser = giant(k, s.lose), flames = [0, 1, 2].map(() => fire(k, 4.4, 7.4, 2.2, true, s.lose)), halo = [0, 1].map(() => fire(k, 5.4, 6.2, 2.6, true, s.win)), take = s.take ?? 0, power = s.power ?? 0;
  back.mesh.position.set(0, -4, -9); low.mesh.position.set(0, -3.3, 2.6); k.mesh(new THREE.PlaneGeometry(50, 30).rotateX(-Math.PI / 2), k.std("#1A110B", 0.55, 0.3), 0, -3, 0); const crack = k.lit("#FF7A1F"); for (let i = 0; i < 14; i++) { const c = k.mesh(new THREE.BoxGeometry(1.6 + R(i) * 2.4, 0.02, 0.07), crack, (R(i + 5) - 0.5) * 15, -2.98, -3 + R(i + 9) * 7); c.rotation.y = R(i + 2) * 3; }
  const pillars = k.std("#6E5C49", 0.9, 0, "#FF5A12", 0.1); for (const x of [-7.6, 7.6]) for (const z of [-7, -2.5]) { k.mesh(cyl(0.7, 0.85, 12, 10), pillars, x, 2, z); k.mesh(new THREE.BoxGeometry(2, 0.5, 2), pillars, x, -2.7, z); }
  const rock = k.std("#A08D74", 0.88, 0, "#FF5410", 0), wall = big ? k.many(new THREE.BoxGeometry(1.2, 0.92, 0.7), rock, BX * BY) : null, dust = sparks(k, big ? 520 : 170, "#FFB54A", big ? 0.09 : 0.06), warm = new THREE.PointLight("#FF7A26", 60, 26, 1.6); warm.position.set(0, 0, 2); k.things.add(warm);
  const side = take === 1 ? -1 : 1; winner.all.position.set(5 * side, -3, -1.2); winner.all.rotation.y = -0.4 * side; loser.all.position.set(-5 * side, -3, -1.2); loser.all.rotation.y = 0.4 * side;
  return (t, cam, beat) => {
    const boom = big ? t - 1.55 : 1, blown = Math.max(0, boom), T = big ? t : t * 0.8; for (const f of [back, low, ...flames, ...halo]) f.u.uT.value = T + (f === low ? 5 : 0);
    back.u.uHeat.value = big ? 0.3 + 0.24 * out(blown * 1.5) + 0.05 * beat : 0.32 + 0.08 * beat; low.u.uHeat.value = big ? 0.02 + 0.2 * out(blown) : 0;
    if (wall) { rock.emissiveIntensity = 1.9 * inn((t - 0.55) / 0.95) * (0.8 + 0.2 * Math.sin(t * 40)); for (let y = 0; y < BY; y++) for (let x = 0; x < BX; x++) { const i = y * BX + x, px = (x - (BX - 1) / 2) * 1.24 + (y % 2) * 0.62, py = -2.6 + y * 0.96, land = out((t - (y * 0.045 + R(i) * 0.08)) / 0.32), a = Math.atan2(py - 0.6, px), d = 1 / (0.6 + Math.hypot(px, py - 0.6) * 0.22), v = (6 + 9 * R(i + 3)) * d, b = boom - Math.hypot(px, py) * 0.018; if (b <= 0) set(wall, i, px + Math.sin(t * 70 + i) * 0.02 * inn(t / 1.5), py + (1 - land) * 9, 3.4, 0, 0, 0, 1.02 - 0.05 * inn(t / 1.5)); else set(wall, i, px + Math.cos(a) * v * b, py + Math.sin(a) * v * b * 0.8 + 2.5 * b - 6 * b * b, 3.4 + (5 + 9 * R(i + 8)) * b, b * 7 * (R(i) - 0.5), b * 6 * (R(i + 1) - 0.5), b * 5 * (R(i + 2) - 0.5), b > 1.6 ? 0 : 1); } wall.instanceMatrix.needsUpdate = true; }
    const rise = big ? out((t - 2.1) / 0.9) : 0.25 + 0.2 * Math.sin(t * 0.7), burn = big ? smooth((t - 1.9) / 1.1) : 0, fall = big ? inn((t - 3.2) / 1.5) : 0;
    winner.heat(big ? 0.25 + 0.75 * rise * (0.75 + 0.25 * beat) : 0.12 + 0.1 * beat); winner.arm.rotation.set(-2.5 * rise * (big ? 1 : 0.2), 0, 0.3 * rise); winner.blade.rotation.set(-2.8 * (take === 2 ? rise : 0), 0, 0); winner.head.rotation.x = -0.3 * rise; winner.all.scale.setScalar(1 + 0.12 * rise * (big ? 1 : 0)); loser.heat(big ? burn * (1 - 0.6 * fall) : 0.12 + 0.1 * beat, big ? burn * 0.9 : 0); loser.head.rotation.x = 0.6 * burn; loser.arm.rotation.z = 0.5 * burn; loser.all.rotation.set(0.9 * fall, 0.4 * side, 0.35 * fall * side); loser.all.position.y = -3 - 3.4 * fall;
    flames.forEach((f, i) => { f.mesh.visible = burn > 0; f.mesh.position.set(-5 * side + (i - 1) * 0.95, -3.1, -0.4 + (i % 2) * 0.9); f.u.uHeat.value = burn * (0.42 + 0.3 * fall); f.mesh.scale.set(1, burn * (1 - 0.25 * fall), 1); }); halo.forEach((f, i) => { f.mesh.visible = big; f.mesh.position.set(5 * side + (i - 0.5) * 0.8, -3.1, -2.6 - i * 0.4); f.u.uHeat.value = 0.3 * rise; f.mesh.scale.y = Math.max(0.01, rise); });
    const n = 1 + power; dust((i) => { const v = (R(i) + T * (0.1 + 0.16 * R(i + 700)) * n) % 1; return big && blown && blown < 1.3 && i % 2 ? [Math.cos(i) * blown * (4 + 9 * R(i + 9)), (R(i + 4) - 0.3) * 9 * blown - 2 * blown * blown, 3 + blown * 7 * R(i + 5)] : [(R(i + 300) - 0.5) * 17 + Math.sin(T + i) * 0.4, -3 + v * 10, -6 + R(i + 500) * 10]; }); warm.intensity = 46 + 14 * Math.sin(T * 11) + 60 * (big ? out(blown * 3) : 0) + 20 * beat;
    const shake = big ? (boom > 0 ? Math.exp(-boom * 2.4) * 0.5 : t < 0.5 ? 0.12 : 0.04 * inn(t / 1.5)) : 0, x = big ? [Math.sin(t * 0.35) * 0.9, 3 - 3.4 * smooth(t / 4), -3 + 3.4 * smooth(t / 4)][take] : Math.sin(t * 0.22) * 1.6; cam.position.set(x + Math.sin(t * 57) * shake, 0.2 + (take === 2 ? 1.6 * (1 - smooth(t / 3)) : 0) + Math.cos(t * 49) * shake, big ? 11.6 - 1.7 * out(blown / 3) : 10.4); cam.lookAt(x * 0.2, 0.6, -2);
  };
}
const WORLD: Record<AirPack, (k: Kit, s: Shot) => World> = { tw: canyon, sc: newsroom, colossus: inferno };
/** Everything that is not a touchdown: a crowd of small things and one large one, over the picture. */
function thrown(k: Kit, s: Shot): World {
  const [small, hero, how, n, knock, secs] = MOMENTS[s.pack][s.kind ?? "big-play"] ?? MOMENTS[s.pack]["big-play"]!, more = Math.round(n * (1 + 0.5 * (s.power ?? 0)));
  const shape = (x: string) => (s.pack === "tw" ? pixels(x) : s.pack === "sc" ? STEEL[x]() : IRON[x]()), skin = (c: string, glow: number) => (s.pack === "tw" ? k.std(c, 0.35, 0.1, c, 0.35 + glow) : s.pack === "sc" ? k.std(c, 0.16, 0.95, c, glow * 0.4) : k.std(c, 0.5, 0.55, "#FF5A12", 0.2 + glow));
  const inks = s.pack === "tw" ? [s.win, "#9146FF", "#00F593"] : s.pack === "sc" ? [s.win, "#E6E9EE", "#D3122D"] : [s.win, "#B79D78", "#C98B3E"], g = shape(small), crowds = inks.map((c, i) => k.many(i ? g.clone() : g, skin(c, i === 0 ? 0.2 : 0.05), Math.ceil(more / 3))), one = hero ? k.mesh(shape(hero), skin(s.pack === "colossus" ? "#D9A24A" : inks[2], 0.25)) : null, glow = s.pack === "colossus" && hero ? fire(k, 26, 5, 8, false, s.win) : null, ring = hero ? k.mesh(new THREE.TorusGeometry(1, 0.035, 8, 70), k.lit(s.pack === "tw" ? "#00F593" : s.pack === "sc" ? "#FFFFFF" : "#FFB54A", 0.85)) : null; if (glow) glow.mesh.position.set(0, -4.6, -1);
  return (t, cam) => {
    const u = clamp(t / secs), size = s.pack === "tw" ? 0.74 : 0.62;
    crowds.forEach((m, c) => { for (let i = 0; i < m.count; i++) { const o = i * 3 + c, [x, y, z, rx, ry, rz, q] = WAYS[how](o, more, t, u); set(m, i, x, y, z, rx, ry, rz, o < more ? size * (0.6 + 0.6 * R(o + 13)) * clamp(q) : 0); } m.instanceMatrix.needsUpdate = true; });
    if (one) { const land = 0.32, a = how === "strike" ? inn(t / land) : out(t / 0.5), gone = inn((u - 0.78) * 4.5), bump = Math.exp(-Math.max(0, t - land) * 5) * Math.sin(Math.max(0, t - land) * 26) * 0.18; one.position.set(0, how === "strike" ? 7 * (1 - a) + bump : how === "sink" ? 0.6 - 5 * inn(u) : 0.5 + 0.1 * Math.sin(t * 3), 2); one.rotation.set(how === "strike" ? (1 - a) * 2 : 0.12, how === "clash" ? t * 5 * (1 - u) : Math.sin(t * 1.8) * 0.6 + (1 - a) * 6, how === "sink" ? u * 1.5 : 0); one.scale.setScalar(Math.max(1e-4, 2.3 * a * (1 - gone) * (1 + bump * 0.6))); }
    if (ring) { const q = Math.max(0, t - 0.32); ring.position.set(0, how === "strike" ? -2 : 0.4, 1); ring.rotation.x = how === "strike" ? Math.PI / 2 : 0.2; ring.scale.setScalar(Math.max(1e-4, q * 9)); (ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - clamp(q * 1.3)); }
    if (glow) { glow.u.uT.value = t; glow.u.uHeat.value = 0.4 * Math.sin(Math.PI * u) - 0.25; }
    const jolt = knock * Math.exp(-Math.max(0, t - 0.32) * 5) * (t > 0.3 ? 0.22 : 0); cam.position.set(Math.sin(t * 67) * jolt, 0.3 + Math.cos(t * 59) * jolt, 11); cam.lookAt(0, 0, 0);
  };
}

/** Puts it into `host`. Null when this device cannot, or the pictures come too slowly: what the package draws in CSS is then all there is. */
export function show3(host: HTMLElement, s: Shot, born = performance.now(), ready?: () => void): (() => void) | null {
  const loan = borrow(host);
  if (!loan) return null;
  const { r } = loan, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 0.1, 80), k = new Kit(), rig = lights(scene, loan.room), tone = r.toneMappingExposure;
  scene.add(k.things); rig.left.color.set(s.win); rig.right.color.set(s.pack === "colossus" ? "#FF8A3A" : s.lose); const sun = new THREE.DirectionalLight("#ffffff", s.pack === "sc" ? 2.4 : 1.5); sun.position.set(-3, 6, 8); scene.add(sun);
  if (s.mode !== "hit") { const night = { tw: "#0E0E10", sc: "#0D0F14", colossus: "#120A06" }[s.pack]; scene.background = new THREE.Color(night); scene.fog = new THREE.Fog(night, 12, s.pack === "tw" ? 27 : 34); }
  const world = s.mode === "hit" ? thrown(k, s) : WORLD[s.pack](k, s); let over = false, slow = 0, last = 0, shown = false;
  /** On the dev page, to look at it on a machine without a graphics card. */
  const patient = import.meta.env.DEV && /[?&]patient/.test(location.search);
  const stop = () => { if (over) return; over = true; r.setAnimationLoop(null); r.toneMappingExposure = tone; k.end(); loan.back(); host.toggleAttribute("data-on", false); };
  r.setAnimationLoop((ms) => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || document.hidden) return;
    // A decoration is never worth a game that stutters.
    slow = last && ms - last > 170 ? slow + 1 : 0; last = ms; if (slow > 5 && !patient) { stop(); return; }
    const t = Math.max(0, (performance.now() - born) / 1000);
    try { fit(r, w, h); r.setClearColor(0, 0); cam.aspect = w / h; cam.fov = w / h < 1 ? 66 : 46; world(t, cam, Math.max(0, Math.sin(t * Math.PI * 1.9)) ** 5); cam.updateProjectionMatrix(); r.render(scene, cam); if (!shown) { shown = true; host.toggleAttribute("data-on", true); ready?.(); } } catch { stop(); }
  });
  return stop;
}
