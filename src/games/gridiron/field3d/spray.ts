/**
 * What is thrown up when a man hits soaked grass, snow or dust: thousands of drops on their own paths, torn sheets of water between
 * them, clumps, and the cloud that hangs there afterwards. Each one is sent off once and worked out by the graphics card from then on.
 */
import * as THREE from "three";
import { clamp, rng, type Quality } from "./look";

const MANY = 7000;
/** What one of them is. */
const DROP = 0, CLUMP = 1, SHEET = 2, POWDER = 3, DUST = 4, MUD = 5, MIST = 6;
export type Ground = "water" | "snow" | "dust";

const VERT = /* glsl */ `
attribute vec4 from, go; attribute vec3 is;
uniform float uTime, uPixel; uniform vec2 uWind;
varying vec2 vQ; varying float vA, vKind, vAge, vSeed;
void main() {
  float t = uTime - from.w, age = t / go.w, kind = is.y; vQ = position.xy; vKind = kind; vAge = age; vSeed = is.z; vA = 0.;
  gl_Position = vec4(2., 2., 2., 1.);
  if (t < 0. || age > 1.) return;
  bool cloud = (kind > 2.5 && kind < 4.5) || kind > 5.5, sheet = kind > 1.5 && kind < 2.5;
  // Air slows small things down: a cloud at once, drops hardly.
  float drag = cloud ? 2.6 : sheet ? 1.9 : kind > .5 && kind < 1.5 ? 1.5 : .8, slow = (1. - exp(-drag * t)) / drag, pull = cloud ? .12 : sheet ? 7. : 9.8;
  vec3 p = from.xyz + go.xyz * slow + vec3(uWind.x, 0., uWind.y) * (cloud ? t - slow : (t - slow) * .3);
  p.y -= .5 * pull * t * t * (1. - .25 * drag * min(t, 1.));
  vec3 v = go.xyz * exp(-drag * t) - vec3(0., pull * t, 0.);
  if (p.y < .015 && !cloud) { if (kind > .5) p.y = .015; else return; }
  vec4 at = viewMatrix * vec4(p, 1.); float d = -at.z, own = is.x, least = d * uPixel;
  if (cloud) { own *= .7 + 2.1 * sqrt(age); at.xy += position.xy * vec2(own * 1.25, own * .85); at.y += own * .25; vA = smoothstep(0., .1, age) * (1. - age) * (1. - age) * smoothstep(.4, 2., d); }
  else if (sheet) { own *= .55 + 1.7 * age; vec3 w = (viewMatrix * vec4(v, 0.)).xyz; vec2 l = normalize(w.xy + 1e-4); at.xy += l * position.y * own * 1.15 + vec2(-l.y, l.x) * position.x * own * .8; vA = 1. - age; }
  else {
    // As long as the way it goes while the shutter is open.
    vec3 w = (viewMatrix * vec4(v, 0.)).xyz; float quick = length(w.xy); vec2 l = quick > .01 ? w.xy / quick : vec2(0., 1.);
    float r = max(own, least * .62), blur = kind > .5 && kind < 1.5 ? quick * .004 : quick * .0055;
    at.xy += l * position.y * (r * 1.1 + blur) + vec2(-l.y, l.x) * position.x * r; vA = min(1., own / (least * .62) + .25) * (1. - age * age);
  }
  if (vA > .004) gl_Position = projectionMatrix * at;
}`;
const FRAG = /* glsl */ `
uniform float uDim, uLit; uniform vec3 uMud;
varying vec2 vQ; varying float vA, vKind, vAge, vSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vQ), a; vec3 c;
  if (vKind < .5) { a = smoothstep(1., .35, r); c = mix(vec3(.5, .57, .58), vec3(1.), smoothstep(.55, .0, length(vQ - vec2(-.2, .3))) * (.5 + .5 * fract(vSeed * 7.))); a *= .92; }
  else if (vKind < 1.5) { a = smoothstep(1., .7, r + .35 * (noise(vQ * 2.6 + vSeed * 40.) - .5)); c = vec3(.86, .9, .96) * (.8 + .22 * vQ.y); }
  else if (vKind < 2.5) {
    // A sheet of water tears into holes and threads as it flies.
    float n = noise(vQ * vec2(3.4, 1.7) + vSeed * 70.) * .62 + noise(vQ * vec2(9., 3.6) + vSeed * 31.) * .38, tear = .3 + .5 * vAge + .3 * r * r;
    a = smoothstep(tear, tear + .09, n) * smoothstep(1., .55, r) * (.8 - .5 * vAge); c = mix(vec3(.5, .58, .56), vec3(.98), smoothstep(tear + .22, tear + .02, n));
  }
  else if (vKind > 4.5 && vKind < 5.5) { a = smoothstep(1., .6, r); c = uMud; }
  else {
    float n = noise(vQ * 1.9 + vSeed * 50. + vAge * .7) * .6 + noise(vQ * 4.7 + vSeed * 23.) * .4;
    a = smoothstep(1., .1, r) * smoothstep(.22, .85, n + .3 * (1. - r));
    if (vKind < 3.5) { c = vec3(.88, .91, .96) * (.88 + .14 * vQ.y); a *= .5; } else if (vKind < 4.5) { c = vec3(.68, .5, .31) * (.86 + .2 * vQ.y); a *= .46; } else { c = vec3(.84, .88, .9); a *= .2; }
  }
  a *= vA; if (a < .004) discard;
  gl_FragColor = vec4(c * uDim * (1. + uLit), a);
  #include <colorspace_fragment>
}`;

export class Spray {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private from = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4).fill(-99), 4);
  private go = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4).fill(0.1), 4);
  private is = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3);
  private next = 0;
  private share = 1;
  private rand = rng(91);

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, a] of [["from", this.from], ["go", this.go], ["is", this.is]] as const) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    g.instanceCount = MANY;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { uTime: { value: 0 }, uPixel: { value: 0.001 }, uWind: { value: new THREE.Vector2() }, uDim: { value: 1 }, uLit: { value: 0 }, uMud: { value: new THREE.Color("#4A3522") } } }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }
  quality(q: Quality) { this.share = { low: 0.3, medium: 0.65, high: 1 }[q]; }
  /** Sends one off. */
  private one(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) {
    const i = this.next;
    this.next = (i + 1) % MANY;
    this.from.setXYZW(i, x, y, z, this.mesh.material.uniforms.uTime.value);
    this.go.setXYZW(i, vx, vy, vz, life);
    this.is.setXYZ(i, size, kind, this.rand());
    this.from.needsUpdate = this.go.needsUpdate = this.is.needsUpdate = true;
  }
  private many(n: number, each: () => void) { for (let k = 0, m = Math.round(n * this.share); k < m; k++) each(); }

  /** A body goes into it. `vx`, `vz` is how he was moving: most of it goes the same way, low and wide, and some straight up. */
  dive(ground: Ground, x: number, z: number, vx: number, vz: number, power = 1) {
    const r = this.rand, speed = Math.hypot(vx, vz), way = speed > 0.3 ? Math.atan2(vz, vx) : r() * 6.283, drive = Math.min(6, speed);
    const fan = (wide: number) => way + (r() + r() - 1) * wide, spot = (a: number, far = 0.45) => [x + Math.cos(a) * far * r(), z + Math.sin(a) * far * r()] as const;
    if (ground === "water") {
      this.many(520 * power, () => { const a = fan(2.3), v = (0.6 + 3.4 * r() * r() + drive * 0.75 * r()) * (0.6 + 0.4 * power), [px, pz] = spot(a); this.one(DROP, px, 0.04 + 0.12 * r(), pz, Math.cos(a) * v, 1.3 + 4.6 * r() ** 1.5 * power, Math.sin(a) * v, 0.0045 + 0.014 * r() ** 2.6, 0.75 + 0.6 * r()); });
      this.many(44 * power, () => { const a = fan(1.7), v = 1 + 2.2 * r() + drive * 0.45, [px, pz] = spot(a, 0.6); this.one(SHEET, px, 0.08, pz, Math.cos(a) * v, 1.8 + 2.4 * r(), Math.sin(a) * v, 0.18 + 0.26 * r(), 0.5 + 0.34 * r()); });
      this.many(4 * power, () => { const a = fan(2), v = 1 + 1.6 * r() + drive * 0.3, [px, pz] = spot(a, 0.6); this.one(MIST, px, 0.2, pz, Math.cos(a) * v, 0.9 + 0.9 * r(), Math.sin(a) * v, 0.24 + 0.2 * r(), 0.8 + 0.5 * r()); });
      this.many(26 * power, () => { const a = fan(2.6), v = 0.8 + 2.4 * r(), [px, pz] = spot(a); this.one(MUD, px, 0.04, pz, Math.cos(a) * v, 1 + 2.4 * r(), Math.sin(a) * v, 0.007 + 0.014 * r(), 0.8); });
    } else if (ground === "snow") {
      this.many(170 * power, () => { const a = fan(2.6), v = 0.4 + 2.6 * r() + drive * 0.5 * r(), [px, pz] = spot(a); this.one(CLUMP, px, 0.08 + 0.15 * r(), pz, Math.cos(a) * v, 0.7 + 2.9 * r() * r() + 0.5 * r(), Math.sin(a) * v, 0.007 + 0.026 * r() ** 3, 0.7 + 0.5 * r()); });
      this.many(25 * power, () => { const a = fan(2.8), v = 0.7 + 2.4 * r() + drive * 0.35, [px, pz] = spot(a, 0.7); this.one(POWDER, px, 0.15 + 0.25 * r(), pz, Math.cos(a) * v, 0.5 + 1.3 * r(), Math.sin(a) * v, 0.3 + 0.36 * r(), 1.6 + 1.6 * r()); });
    } else {
      this.many(29 * power, () => { const a = fan(2.8), v = 0.6 + 2.2 * r() + drive * 0.35, [px, pz] = spot(a, 0.6); this.one(DUST, px, 0.12 + 0.2 * r(), pz, Math.cos(a) * v, 0.4 + 1.1 * r(), Math.sin(a) * v, 0.26 + 0.36 * r(), 1.5 + 1.7 * r()); });
      this.many(50 * power, () => { const a = fan(2.6), v = 0.6 + 2.8 * r(), [px, pz] = spot(a); this.one(MUD, px, 0.05, pz, Math.cos(a) * v, 0.8 + 2.2 * r(), Math.sin(a) * v, 0.005 + 0.01 * r(), 0.6); });
    }
  }
  /** One shoe: it comes off behind him and to the sides. */
  step(ground: Ground, x: number, z: number, vx: number, vz: number, deep = 1) {
    const r = this.rand, speed = Math.hypot(vx, vz), k = clamp(speed / 7, 0.15, 1.2) * deep, back = Math.atan2(-vz, -vx), fan = () => back + (r() + r() - 1) * 2.6, sx = vx * 0.28, sz = vz * 0.28;
    if (ground === "water") {
      this.many(30 * k, () => { const a = fan(), v = 0.4 + 2 * r() * r() * (0.6 + k); this.one(DROP, x, 0.03, z, Math.cos(a) * v + sx, 0.6 + 2.3 * r() * r() * (0.5 + k), Math.sin(a) * v + sz, 0.0035 + 0.007 * r() * r(), 0.4 + 0.35 * r()); });
      if (k > 0.5) this.many(2.4 * k, () => { const a = fan(), v = 0.5 + r(); this.one(SHEET, x, 0.05, z, Math.cos(a) * v + sx, 0.9 + 1.1 * r(), Math.sin(a) * v + sz, 0.08 + 0.1 * r(), 0.24 + 0.14 * r()); });
      this.many(4 * k, () => { const a = fan(), v = 0.5 + 1.6 * r(); this.one(MUD, x, 0.03, z, Math.cos(a) * v + sx, 0.9 + 1.7 * r(), Math.sin(a) * v + sz, 0.005 + 0.009 * r(), 0.7); });
    } else if (ground === "snow") {
      this.many(20 * k, () => { const a = fan(), v = 0.3 + 1.5 * r(); this.one(CLUMP, x, 0.05 + 0.08 * r(), z, Math.cos(a) * v + sx, 0.5 + 1.8 * r() * r() * (0.6 + k), Math.sin(a) * v + sz, 0.005 + 0.016 * r() ** 3, 0.5 + 0.4 * r()); });
      this.many(2.6 * k, () => { const a = fan(), v = 0.3 + 0.8 * r(); this.one(POWDER, x, 0.12, z, Math.cos(a) * v + sx, 0.25 + 0.5 * r(), Math.sin(a) * v + sz, 0.2 + 0.24 * r(), 1.2 + 1.4 * r()); });
    } else {
      this.many(3.2 * k, () => { const a = fan(), v = 0.3 + 0.7 * r(); this.one(DUST, x, 0.08, z, Math.cos(a) * v + sx, 0.2 + 0.5 * r(), Math.sin(a) * v + sz, 0.16 + 0.2 * r(), 1.1 + 1.3 * r()); });
      this.many(7 * k, () => { const a = fan(), v = 0.5 + 1.3 * r(); this.one(MUD, x, 0.03, z, Math.cos(a) * v, 0.7 + 1.2 * r(), Math.sin(a) * v, 0.004 + 0.007 * r(), 0.5); });
    }
  }
  /** Something comes off a man on the move, at any height. */
  off(ground: Ground, x: number, y: number, z: number, vx: number, vz: number) {
    const r = this.rand;
    if (ground === "water") this.many(3, () => this.one(DROP, x, y, z, vx * 0.55 + (r() - 0.5) * 0.8, 0.3 * r(), vz * 0.55 + (r() - 0.5) * 0.8, 0.0035 + 0.005 * r(), 0.7));
    else this.one(ground === "snow" ? POWDER : DUST, x, y, z, vx * 0.3, 0.1, vz * 0.3, 0.1 + 0.1 * r(), 1 + r());
    if (ground === "snow") this.many(4, () => this.one(CLUMP, x, y, z, vx * 0.45 + (r() - 0.5) * 0.7, 0.3 * r(), vz * 0.45 + (r() - 0.5) * 0.7, 0.004 + 0.009 * r(), 0.8));
  }
  look(wind: readonly number[], dim: number) { const u = this.mesh.material.uniforms; (u.uWind.value as THREE.Vector2).set(wind[0], wind[2]); u.uDim.value = dim; }
  update(dt: number, pixel: number, lit: number) { const u = this.mesh.material.uniforms; u.uTime.value += dt; u.uPixel.value = pixel; u.uLit.value = lit; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
