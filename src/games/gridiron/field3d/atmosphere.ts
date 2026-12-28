/**
 * Weather you can feel: sheets of rain and snow in the distance, splashes, drifting fog, blowing snow and litter, breath
 * in the cold, what boots throw up, and lightning. Everything is one of a few draw calls and moves in the shaders.
 */
import * as THREE from "three";
import { clamp, FIELD, rng, type Quality, type TimeOfDay, type V3 } from "./look";
import { gustNow, OUT } from "./caught";
import { Spray, type Ground } from "./spray";
import type { Weather } from "./weather";

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 9.) * .3 + noise(p * 4.3 + 3.) * .15; }`;

const quad = (g: THREE.InstancedBufferGeometry) => {
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const seeds = (g: THREE.InstancedBufferGeometry, n: number, seed: number) => {
  g.setAttribute("rnd", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, rng(seed)), 4));
  g.instanceCount = n;
  return g;
};
const PUFFS = 760;
const RIBBONS = 64, BENDS = 26;
type Puff = "breath" | "snow" | "water" | "dust" | "turf" | "crumb" | "sweat" | "powder";
const LOOKS: Record<Puff, { color: string; size: number; life: number; a: number }> = {
  breath: { color: "#E9EEF4", size: 0.2, life: 1.1, a: 0.34 }, snow: { color: "#F2F6FB", size: 0.2, life: 0.75, a: 0.8 }, powder: { color: "#EEF3FA", size: 0.4, life: 1.9, a: 0.3 },
  water: { color: "#D5E0E8", size: 0.13, life: 0.5, a: 0.85 }, dust: { color: "#B99A6A", size: 0.3, life: 1.3, a: 0.42 },
  turf: { color: "#4B6A34", size: 0.06, life: 0.75, a: 0.95 }, crumb: { color: "#17181A", size: 0.032, life: 0.6, a: 1 }, sweat: { color: "#EEF4F8", size: 0.045, life: 0.5, a: 0.8 },
};

export class Atmosphere {
  readonly group = new THREE.Group();
  /** Thunder follows the flash; the sound listens here. `after` is seconds. */
  onThunder: ((after: number) => void) | null = null;
  /** 0 to 1: how lit up everything is by lightning right now. */
  flash = 0;
  private u = {
    uTime: { value: 0 }, uWind: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color("#DDE6EE") }, uFall: { value: 0 }, uSnow: { value: 0 }, uFog: { value: 0 },
    uAim: { value: new THREE.Vector3() }, uBlow: { value: 0 }, uFlash: { value: 0 }, uDust: { value: new THREE.Color("#C8B48C") }, uLeaf: { value: 0 }, uDim: { value: 1 }, uLens: { value: 1 }, uGale: { value: 0 }, uGrit: { value: 0 },
  };
  private sheets: THREE.Mesh;
  private splash: THREE.Mesh;
  private banks: THREE.Mesh;
  private drift: THREE.Mesh;
  private litter: THREE.Mesh;
  readonly spray = new Spray();
  /** Something to be heard: a shoe or a body going into the ground. */
  onGround: ((what: "steps" | "dive", ground: Ground, power: number, x: number, z: number) => void) | null = null;
  private ribbons: THREE.Mesh;
  private bolt: THREE.LineSegments;
  private born = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4).fill(-99), 4);
  private go = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
  private next = 0;
  private was = new Map<number, { x: number; z: number; step: number; print: number; foot: number; breath: number; dug?: number; vx?: number; vz?: number }>();
  private w: Weather | null = null;
  private wait = 6;
  private strikes: number[] = [];
  private calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private rand = rng(77);

  constructor() {
    const mat = (vertexShader: string, fragmentShader: string, more: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...more });
    const END = "\n#include <colorspace_fragment>\n}";
    const own = (mesh: THREE.Mesh, order: number) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
      return mesh;
    };

    // Two curtains round the camera. Far drops are too many to draw one by one, but the eye only sees streaks.
    const tubes = [16, 42].map((r) => new THREE.CylinderGeometry(r, r, r * 1.5, 40, 1, true));
    const joined = new THREE.BufferGeometry();
    joined.setAttribute("position", new THREE.Float32BufferAttribute(tubes.flatMap((g) => [...g.toNonIndexed().getAttribute("position").array]), 3));
    joined.setAttribute("uv", new THREE.Float32BufferAttribute(tubes.flatMap((g) => [...g.toNonIndexed().getAttribute("uv").array]), 2));
    joined.setAttribute("ring", new THREE.Float32BufferAttribute(tubes.flatMap((g, i) => Array<number>(g.toNonIndexed().getAttribute("position").count).fill(i)), 1));
    for (const g of tubes) g.dispose();
    this.sheets = own(new THREE.Mesh(joined, mat(/* glsl */ `
attribute float ring; varying vec2 vUv; varying float vRing, vY;
void main() { vUv = uv; vRing = ring; vec3 p = position + vec3(cameraPosition.x, cameraPosition.y, cameraPosition.z); vY = p.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, /* glsl */ `
uniform float uTime, uFall, uSnow, uDim, uLens; uniform vec2 uWind; uniform vec3 uColor; varying vec2 vUv; varying float vRing, vY;${NOISE}
void main() {
  if (vY < 0.) discard;
  // As many streaks in the picture whatever the lens: a long one would make a curtain of each.
  float far = mix(1., 2.1, vRing) * uLens, a;
  if (uSnow > .5) {
    vec2 p = vec2(vUv.x * 74. * far + uTime * .25 * length(uWind), vUv.y * 17. * far + uTime * (1.5 - vRing * .5));
    p.x += sin(p.y * .7 + uTime) * .25;
    vec2 i = floor(p), f = fract(p) - .5; float h = hash(i + vRing * 31.);
    a = smoothstep(.17, .02, length(f - (vec2(hash(i + 3.), hash(i + 8.)) - .5) * .6)) * step(h, uFall * .55) * .62;
    a += .1 * uFall * fbm(vec2(vUv.x * 14. + uTime * .35, vUv.y * 3. + uTime * .5));
  } else {
    vec2 p = vec2(vUv.x * 560. * far + vUv.y * 9., vUv.y * 9. * far + uTime * (13. - vRing * 3.));
    vec2 i = floor(p); float h = hash(vec2(i.x, 1. + vRing)); p.y += h * 9.; float g = hash(vec2(i.x, floor(p.y)));
    vec2 f = fract(p);
    a = smoothstep(.5, .1, abs(f.x - .5)) * smoothstep(0., .5, f.y) * smoothstep(1., .85, f.y) * step(g, uFall * .7) * .2;
    // Gusts move whole walls of it across the field.
    float wall = fbm(vec2(vUv.x * 7. + vUv.y * 1.3 - uTime * .3, vUv.y * 1.6 + uTime * .5));
    a = a * (.6 + 1.2 * wall) + smoothstep(.3, .9, wall) * .07 * uFall;
  }
  a *= smoothstep(0., 5., vY) * smoothstep(0., .18, vUv.y) * smoothstep(1., .7, vUv.y);
  if (a < .004) discard;
  gl_FragColor = vec4(uColor * uDim, a);${END}`)), 9);

    // Drops bursting on the grass: a ring that opens and a crown that jumps.
    this.splash = own(new THREE.Mesh(seeds(quad(new THREE.InstancedBufferGeometry()), 900, 5), mat(/* glsl */ `
attribute vec4 rnd; uniform float uTime, uFall; uniform vec3 uAim; varying vec2 vQ; varying float vAge, vUp, vA;${NOISE}
void main() {
  float beat = uTime * (1.9 + rnd.z) + rnd.w * 40.; float n = floor(beat); vAge = fract(beat);
  vec2 box = vec2(46., 34.); vec2 at = vec2(hash(vec2(rnd.x * 91., n)), hash(vec2(rnd.y * 57., n + 4.))) * box;
  vec2 low = uAim.xz - box * .5; at = mod(at - low, box) + low;
  vUp = step(.5, rnd.z); vQ = position.xy; vA = step(rnd.w, uFall) * (1. - vAge);
  vec3 p = vec3(at.x, .03, at.y); float r = .03 + .12 * vAge;
  if (vUp > .5) { vec3 side = normalize(cross(vec3(0., 1., 0.), cameraPosition - p)); p += side * position.x * .05 + vec3(0., (position.y * .5 + .5) * .16 * sin(vAge * 3.14), 0.); }
  else p += vec3(position.x, 0., position.y) * r;
  gl_Position = vA < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}`, /* glsl */ `
uniform vec3 uColor; uniform float uDim; varying vec2 vQ; varying float vAge, vUp, vA;
void main() { float d = length(vQ); float a = vUp > .5 ? smoothstep(1., .2, d) * .55 : smoothstep(.62, .8, d) * smoothstep(1., .85, d) * .6; gl_FragColor = vec4(uColor * uDim, a * vA);${END}`)), 4);

    // Fog in banks that roll through at different speeds, thickest near the grass.
    this.banks = own(new THREE.Mesh(seeds(quad(new THREE.InstancedBufferGeometry()), 60, 11), mat(/* glsl */ `
attribute vec4 rnd; uniform float uTime, uFog, uGrit; uniform vec2 uWind; varying vec2 vQ; varying float vA, vSeed, vH;
void main() {
  vec2 box = vec2(170., 100.); vec2 c = vec2(${(FIELD.long / 2).toFixed(1)}, ${(FIELD.wide / 2).toFixed(1)});
  vec2 at = mod(rnd.xy * box + (uWind * .55 + vec2(.5, .15)) * uTime * (.6 + rnd.z), box) - box * .5 + c;
  float size = 13. + 13. * rnd.w; vec3 p = vec3(at.x, .4 + size * .2 * rnd.z, at.y); vec4 v = viewMatrix * vec4(p, 1.);
  v.xy += position.xy * vec2(size, size * .34); vH = p.y + position.y * size * .34 * viewMatrix[1][1]; vQ = position.xy; vSeed = rnd.x * 60.;
  vec2 edge = abs(at - c) / (box * .5); vA = uFog * smoothstep(1., .8, max(edge.x, edge.y)) * smoothstep(mix(6., 3., uGrit), mix(26., 13., uGrit), -v.z) * (1. - .45 * smoothstep(50., 110., -v.z));
  gl_Position = projectionMatrix * v;
}`, /* glsl */ `
uniform vec3 uColor; uniform float uTime, uFlash, uDim, uGrit; varying vec2 vQ; varying float vA, vSeed, vH;${NOISE}
void main() { float d = 1. - dot(vQ, vQ); 
  // Gone before it meets the grass, so no bank ends in a straight line across the field.
  float low = smoothstep(.1, 2.6, vH); if (d <= 0. || low <= 0. || vA < .01) discard;
  float n = fbm(vQ * vec2(2.2, 1.3) + vec2(vSeed + uTime * .06, vSeed)); gl_FragColor = vec4(uColor * (uDim * .92 + uFlash * .5), smoothstep(0., .7, d) * smoothstep(.3, .9, n) * vA * low * mix(.36, .62, uGrit));${END}`)), 8);

    // Snow snakes and dust: streaks hugging the ground, blown the way the wind goes.
    const flat = new THREE.PlaneGeometry(FIELD.long + 30, FIELD.wide + 26).rotateX(-Math.PI / 2).translate(FIELD.long / 2, 0.09, FIELD.wide / 2);
    this.drift = own(new THREE.Mesh(flat, mat(/* glsl */ `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, /* glsl */ `
uniform float uTime, uBlow, uSnow, uDim; uniform vec2 uWind; uniform vec3 uColor, uDust; varying vec3 vP;${NOISE}
void main() {
  float s = max(length(uWind), .5); vec2 d = uWind / s; vec2 q = vec2(dot(vP.xz, d), dot(vP.xz, vec2(-d.y, d.x)));
  q.y += (noise(q * .09 + uTime * .2) - .5) * 5.; q.x -= uTime * (s * 1.5 + 2.);
  float n = fbm(q * vec2(.09, .85)) * smoothstep(.35, .75, noise(q * vec2(.03, .11) + 4.));
  float a = smoothstep(.3, .72, n) * uBlow; if (a < .01) discard;
  gl_FragColor = vec4(mix(uDust, uColor, uSnow) * uDim, a * mix(.6, .7, uSnow));${END}`)), 3);

    // Leaves and torn paper on a windy day.
    this.litter = own(new THREE.Mesh(seeds(quad(new THREE.InstancedBufferGeometry()), 130, 23), mat(/* glsl */ `
attribute vec4 rnd; uniform float uTime, uLeaf; uniform vec2 uWind; uniform vec3 uAim; varying vec3 vC; varying vec2 vQ;
void main() {
  vec3 box = vec3(60., 7., 44.); float t = uTime * (.8 + .5 * rnd.w); vec3 low = uAim - vec3(30., 0., 22.); low.y = 0.;
  vec3 p = vec3(rnd.x, rnd.y * rnd.y, rnd.z) * box + vec3(uWind.x, 0., uWind.y) * t * 1.25;
  p.y += sin(t * 1.7 + rnd.x * 30.) * 1.1 + sin(t * .6 + rnd.z * 20.) * .8; p.z += sin(t * 1.1 + rnd.w * 20.) * 1.2;
  p.xz = mod(p.xz - low.xz, box.xz) + low.xz; p.y = max(.03, p.y);
  float a = t * 5. + rnd.x * 20., b = t * 3.4 + rnd.y * 20.; vec3 u = vec3(cos(a), sin(a) * sin(b), sin(a) * cos(b)), v = vec3(0., cos(b), -sin(b));
  vQ = position.xy; p += (u * position.x * .085 + v * position.y * .056) * (.7 + .8 * rnd.w);
  vC = rnd.w < .3 ? vec3(.8) : mix(vec3(.36, .17, .05), vec3(.62, .4, .08), rnd.y);
  gl_Position = rnd.x > uLeaf ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}`, /* glsl */ `uniform float uDim; varying vec3 vC; varying vec2 vQ; void main() { if (abs(vQ.x) * .7 + vQ.y * vQ.y > 1.) discard; gl_FragColor = vec4(vC * uDim, 1.);${END}`, { transparent: false, depthWrite: true })), 0);

    // The wind itself: long ribbons of air that swell, curl and run out, low over the grass and up to the top of the stands.
    const rg = new THREE.InstancedBufferGeometry(), strip: number[] = [], tri: number[] = [];
    for (let i = 0; i <= BENDS; i++) strip.push(i / BENDS, -1, 0, i / BENDS, 1, 0);
    for (let i = 0; i < BENDS; i++) tri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    rg.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
    rg.setIndex(tri);
    this.ribbons = own(new THREE.Mesh(seeds(rg, RIBBONS, 41), mat(/* glsl */ `
attribute vec4 rnd; uniform float uTime, uGale; uniform vec2 uWind; uniform vec3 uAim; varying float vS, vE, vA;${NOISE}
vec3 path(float s, float beat, vec3 from, vec2 d) {
  float x = s * (9. + 8. * rnd.y) + beat * (16. + 12. * rnd.z), k = x * .32 + rnd.w * 40.;
  vec3 p = from + vec3(d.x, 0., d.y) * x; vec2 n = vec2(-d.y, d.x);
  float curl = smoothstep(.55, 1., rnd.x) * 1.5; // Some of them roll over themselves.
  p.xz += n * (sin(k) * .9 + sin(k * 2.7) * .25 + sin(s * 9.) * curl * .5); p.y += cos(k * .8) * .22 + (1. - cos(s * 9.)) * curl * .3;
  p.y = max(.12, p.y); return p;
}
void main() {
  float every = uTime * (.24 + .2 * rnd.w) + rnd.x * 17., n = floor(every), beat = fract(every), s = position.x; vec2 d = normalize(uWind + 1e-4);
  vec3 from = vec3(uAim.x, .12 + 2.6 * pow(rnd.y, 2.4), uAim.z) + vec3(hash(vec2(rnd.z * 90., n)) - .5, 0., hash(vec2(rnd.w * 70., n + 3.)) - .5) * vec3(62., 0., 44.) - vec3(d.x, 0., d.y) * 16.;
  vec3 a = path(s, beat, from, d), b = path(s + .02, beat, from, d); vec3 side = normalize(cross(b - a, cameraPosition - a) + 1e-5);
  float far = distance(cameraPosition, a); vS = s; vE = position.y;
  a += side * position.y * (.16 + .5 * rnd.z) * (.35 + .65 * sin(3.1416 * s));
  vA = uGale * sin(3.1416 * beat) * (.45 + .55 * rnd.z) * smoothstep(2., 6., far); gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(a, 1.);
}`, /* glsl */ `uniform vec3 uColor; uniform float uDim, uTime, uGrit, uSnow; varying float vS, vE, vA;${NOISE} void main() { float n = fbm(vec2(vS * 9. - uTime * 1.6, vE * 1.3 + vA * 3.)); float a = vA * smoothstep(0., .3, vS) * smoothstep(1., .7, vS) * (1. - vE * vE) * smoothstep(.34, .8, n); a *= mix(.1, .5, max(uGrit, uSnow)); if (a < .004) discard; gl_FragColor = vec4(uColor * uDim, a);${END}`)), 7);

    const pg = quad(new THREE.InstancedBufferGeometry());
    pg.setAttribute("born", this.born);
    pg.setAttribute("go", this.go);
    pg.setAttribute("tint", this.tint);
    pg.instanceCount = PUFFS;
    for (const a of [this.born, this.go, this.tint]) a.setUsage(THREE.DynamicDrawUsage);
    own(new THREE.Mesh(pg, mat(/* glsl */ `
attribute vec4 born, go, tint; uniform float uTime; uniform vec2 uWind; varying vec2 vQ; varying vec4 vC;
void main() {
  float age = (uTime - born.w) / go.w; vQ = position.xy;
  float t = age * go.w; float heavy = tint.w > .5 ? 1. : 0.;
  vec3 p = born.xyz + go.xyz * t * (1. - .35 * age) + vec3(uWind.x, 0., uWind.y) * t * (heavy > .5 ? .12 : .45); p.y = max(.03, p.y - heavy * 4.2 * t * t);
  float size = fract(tint.w) * (.5 + 1.6 * age); vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * size;
  vC = vec4(tint.rgb, (1. - age) * smoothstep(0., .12, age));
  gl_Position = age < 0. || age > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`, /* glsl */ `uniform float uDim; varying vec2 vQ; varying vec4 vC; void main() { float a = smoothstep(1., .1, length(vQ)) * vC.a * .6; gl_FragColor = vec4(vC.rgb * uDim, a);${END}`)), 6);

    this.group.add(this.spray.mesh);
    this.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#EAF1FF", transparent: true, opacity: 0, fog: false }));
    this.bolt.frustumCulled = false;
    this.group.add(this.bolt);
  }

  quality(q: Quality) {
    const k = { low: 0.35, medium: 0.7, high: 1 }[q];
    this.spray.quality(q);
    (this.splash.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(900 * k);
    (this.banks.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(48 * { low: 0.3, medium: 0.8, high: 1 }[q]);
    (this.ribbons.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(RIBBONS * k);
    this.drift.userData.off = q === "low";
    this.sheets.userData.off = q === "low";
    if (this.w) this.set(this.w, this.time);
  }
  private time: TimeOfDay = "day";
  set(w: Weather, time: TimeOfDay) {
    this.w = w;
    this.time = time;
    const snow = w.sky === "snow";
    const speed = Math.hypot(w.wind[0], w.wind[2]);
    const windy = w.sky === "wind", dust = w.dust ?? 0;
    const u = this.u;
    u.uWind.value.set(w.wind[0], w.wind[2]);
    u.uFall.value = w.fall;
    u.uSnow.value = snow ? 1 : 0;
    // Powder lifts off the field in clouds when it snows and blows, and so does dust where there is any.
    u.uFog.value = Math.max(clamp((w.fog - 0.15) * 1.7, 0, 1), snow ? clamp(w.snow * 1.6, 0, 1) * clamp(0.3 + (w.gust ?? 0) + speed * 0.05, 0, 1) : 0, dust);
    u.uBlow.value = snow ? clamp(w.snow * 0.55 + (w.gust ?? 0) * 0.7 + speed * 0.05 - 0.15, 0, 1) : dust ? clamp(0.25 + dust * 0.75, 0, 1) : 0;
    u.uLeaf.value = windy && !dust ? clamp(0.45 + (w.gust ?? 0) * 0.55, 0, 1) : 0;
    u.uColor.value.set(snow ? "#F4F8FD" : dust ? "#CDB184" : "#D3DDE5");
    u.uGrit.value = dust ? 1 : 0;
    u.uDim.value = { day: 1, dusk: 0.72, night: 0.6 }[time];
    u.uGale.value = clamp(windy ? 0.4 + 0.6 * (w.gust ?? 0) : (w.gust ?? 0) * 1.1 + speed * 0.03 - 0.25, 0, 1) * (speed > 0.2 ? 1 : 0);
    this.ribbons.visible = u.uGale.value > 0.03;
    this.spray.look(w.wind, { day: 1, dusk: 0.78, night: 0.74 }[time]);
    this.sheets.visible = w.fall > 0.2 && !this.sheets.userData.off;
    this.splash.visible = w.sky === "rain" && w.fall > 0.05;
    this.banks.visible = u.uFog.value > 0.02;
    this.drift.visible = u.uBlow.value > 0.05 && !this.drift.userData.off;
    this.litter.visible = u.uLeaf.value > 0;
    if (!w.thunder) this.flash = 0;
  }

  /** What comes off somebody who runs. */
  shed = (kind: "powder" | "water" | "dust", x: number, y: number, z: number, vx: number, vz: number) => this.spray.off(kind === "powder" ? "snow" : kind, x, y, z, vx, vz);
  private puff(kind: Puff, at: V3, go: V3, size = 1) {
    const k = LOOKS[kind];
    const i = this.next;
    this.next = (i + 1) % PUFFS;
    const c = new THREE.Color(k.color);
    this.born.setXYZW(i, at[0], at[1], at[2], this.u.uTime.value);
    this.go.setXYZW(i, go[0], go[1], go[2], k.life * (0.8 + 0.4 * this.rand()));
    this.tint.setXYZW(i, c.r * k.a * 1.5, c.g * k.a * 1.5, c.b * k.a * 1.5, clamp(k.size * size, 0.01, 0.49) + (kind === "breath" || kind === "powder" ? 0 : 1));
    this.born.needsUpdate = this.go.needsUpdate = this.tint.needsUpdate = true;
  }

  /** One breath of somebody who stands or sits still, when it is cold enough to see. */
  exhale(x: number, y: number, z: number, fx: number, fz: number) { if (!this.calm && (this.w?.cold ?? 0) > 0.3) this.puff("breath", [x + fx * 0.16, y, z + fz * 0.16], [fx * 0.45, 0.14, fz * 0.45], 0.7 + 0.4 * this.rand()); }
  /** Where each man is, so his breath shows and his feet throw things up. `track` marks the snow he runs through. */
  people(where: (i: number) => { x: number; z: number; top?: number } | null, count: number, dt: number, track: ((x: number, z: number, force: number, way: number, long?: number, wide?: number) => void) | null) {
    const w = this.w;
    if (!w || dt <= 0) return;
    const snowy = w.snow > 0.12;
    const wet = w.sky === "rain" && w.wet > 0.4;
    const cold = (w.cold ?? 0) > 0.3;
    // On a dry clear day nothing hangs in the air, but a hard cut still tears something out of the ground.
    // Shoes sink into a soaked field as well: it is torn up where the game has been.
    for (let i = 0; i < count; i++) {
      const p = where(i);
      if (!p) continue;
      const o = this.was.get(i);
      if (!o || Math.hypot(p.x - o.x, p.z - o.z) > 3) { this.was.set(i, { x: p.x, z: p.z, step: 0, print: 0, foot: i % 2 ? 1 : -1, breath: this.rand() * 2.4 }); continue; }
      const [dx, dz] = [p.x - o.x, p.z - o.z];
      const gone = Math.hypot(dx, dz);
      const speed = gone / dt;
      const turned = o.vx === undefined ? 0 : Math.hypot(dx / dt - o.vx, dz / dt - (o.vz ?? 0)) / dt, dug = (o.dug = Math.max(0, (o.dug ?? 0) - dt));
      if (!snowy && !dug && turned > 13 && turned < 90 && speed > 2.6 && (p.top ?? 1.9) > 1.05) {
        o.dug = 0.34;
        const hard = clamp((turned - 10) / 22, 0.3, 1), bx = -(dx / dt) * 0.35, bz = -(dz / dt) * 0.35;
        for (let k = 0; k < 3 + 5 * hard; k++) this.puff(k % 3 ? "crumb" : "turf", [p.x + (this.rand() - 0.5) * 0.2, 0.05, p.z + (this.rand() - 0.5) * 0.2], [bx + (this.rand() - 0.5) * 1.6, 0.9 + 1.7 * hard * this.rand(), bz + (this.rand() - 0.5) * 1.6], 0.7 + 0.7 * this.rand());
      }
      o.vx = dx / dt; o.vz = dz / dt;
      o.x = p.x;
      o.z = p.z;
      o.step += gone;
      o.breath -= dt * (1 + speed * 0.12);
      if (cold && o.breath < 0) {
        o.breath = 1.6 + this.rand() * 1.1;
        const f = speed > 0.6 ? 1 / speed : 0;
        for (let k = 0; k < 2; k++) this.puff("breath", [p.x + (dx / dt) * f * 0.3, 1.66 + 0.05 * k, p.z + (dz / dt) * f * 0.3], [(dx / dt) * (0.5 + 0.35 * f), 0.18, (dz / dt) * (0.5 + 0.35 * f)], 0.8 + 0.4 * this.rand());
      }
      // Somebody down and still moving plows a furrow.
      const low = (p.top ?? 1.9) < 1.05;
      if (low && (snowy || wet) && speed > 0.4 && o.print > 0.22) { o.print = 0; track?.(p.x, p.z, snowy ? 1.6 : 0.8, Math.atan2(dz, dx), 0.42, 0.27); if (speed > 1.2) this.spray.dive(snowy ? "snow" : "water", p.x + dx * 2, p.z + dz * 2, dx / dt, dz / dt, clamp(speed / 6, 0.12, 0.42)); }
      // One foot and then the other, beside the line he walks on, pointing the way he goes. Everybody leaves them.
      o.print += gone;
      if (!low && (snowy || wet) && o.print > (speed > 3 ? 1.05 : 0.66) && speed > 0.25) {
        o.print = 0;
        o.foot = -o.foot;
        const l = gone || 1;
        track?.(p.x - (dz / l) * 0.13 * o.foot, p.z + (dx / l) * 0.13 * o.foot, clamp(0.45 + speed / 9, 0.45, 1) * (snowy ? 1 : 0.4), Math.atan2(dz, dx));
      }
      if (o.step > 0.85 && speed > 1.2) {
        o.step = 0;
        const ground = this.ground();
        if (ground && !low) this.onGround?.("steps", ground, clamp(speed / 8, 0.1, 1), p.x, p.z);
        if (ground && !low) this.spray.step(ground, p.x, p.z, dx / dt, dz / dt, ground === "snow" ? 0.7 + 0.5 * w.snow : ground === "dust" ? 0.6 + 0.6 * (w.dust ?? 0) : w.wet);
      }
    }
  }
  /** What there is on the ground to throw up. */
  private ground(): Ground | null { const w = this.w; return !w ? null : w.snow > 0.12 ? "snow" : w.wet > 0.4 && w.sky === "rain" ? "water" : (w.dust ?? 0) > 0 ? "dust" : null; }
  /** A body hitting the ground throws up everything that was lying there. */
  thud(x: number, z: number, force = 1) {
    const w = this.w;
    if (!w) return;
    const ground = this.ground();
    if (!ground) return;
    this.onGround?.("dive", ground, clamp(force, 0.3, 1), x, z);
    // Whoever is nearest is the one who went down: it goes the way he was going.
    let vx = 0, vz = 0, near = 1.2;
    for (const o of this.was.values()) { const d = Math.hypot(o.x - x, o.z - z); if (d < near) { near = d; vx = o.vx ?? 0; vz = o.vz ?? 0; } }
    this.spray.dive(ground, x, z, vx, vz, force * (ground === "water" ? 0.55 + 0.6 * w.wet : ground === "snow" ? 0.6 + 0.6 * w.snow : 0.5 + 0.6 * (w.dust ?? 0)));
  }

  /** Two men meeting at full speed: sweat off the helmets, and whatever their cleats tear out of the ground. */
  blast(x: number, z: number, power: number) {
    if (!this.w || this.calm) return;
    const wet = this.ground();
    const spray = (kind: Puff, n: number, high: number, out: number, up: number) => {
      for (let k = 0; k < n; k++) {
        const a = this.rand() * 6.283, v = out * (0.35 + 0.65 * this.rand());
        this.puff(kind, [x + Math.cos(a) * 0.2, high + 0.25 * this.rand(), z + Math.sin(a) * 0.2], [Math.cos(a) * v, up * (0.4 + 0.6 * this.rand()), Math.sin(a) * v], 0.7 + 0.8 * this.rand());
      }
    };
    spray("sweat", Math.round(16 * power), 1.45, 3.4, 1.8);
    if (wet) { this.spray.step(wet, x, z, 0, 0, 3.4 * power); if (wet !== "dust") for (let k = 0; k < 7 * power; k++) this.spray.off(wet, x + (this.rand() - 0.5) * 0.4, 1.2 + 0.4 * this.rand(), z + (this.rand() - 0.5) * 0.4, (this.rand() - 0.5) * 5, (this.rand() - 0.5) * 5); }
    else { spray("turf", Math.round(16 * power), 0.06, 2.6, 3.2); spray("crumb", Math.round(14 * power), 0.05, 2.9, 3.4); }
    if (!wet) spray("dust", Math.round(8 * power), 0.12, 1.5, 0.7);
  }

  private strike() {
    const a = this.rand() * 6.283;
    const far = 230 + 160 * this.rand();
    const base = new THREE.Vector3(FIELD.long / 2 + Math.cos(a) * far, 150, FIELD.wide / 2 + Math.sin(a) * far);
    const pts: number[] = [];
    const run = (from: THREE.Vector3, steps: number, wide: number, forks: number) => {
      let p = from.clone();
      for (let i = 0; i < steps && p.y > 8; i++) {
        const q = new THREE.Vector3(p.x + (this.rand() - 0.5) * wide, p.y - 6 - 8 * this.rand(), p.z + (this.rand() - 0.5) * wide);
        pts.push(p.x, p.y, p.z, q.x, q.y, q.z);
        if (forks > 0 && this.rand() < 0.2) run(q, 5, wide * 1.4, 0);
        p = q;
      }
    };
    run(base, 26, 13, 1);
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    // A flash and a weaker echo. Never a strobe.
    this.strikes = [0, 0.16];
    this.wait = 13 + 16 * this.rand();
    this.onThunder?.(far / 343 + 0.6);
  }

/** Degrees the camera sees from top to bottom. */
  lens = 40;
  update(dt: number, aim: THREE.Vector3, /** Metres a pixel covers at one metre. */ pixel = 0.001) {
    this.spray.update(dt, pixel, this.flash);
    this.u.uLens.value = 2 ** Math.max(0, Math.round(Math.log2(44 / this.lens)));
    if (!this.w) return;
    this.u.uTime.value = (this.u.uTime.value + dt) % 3600;
    this.u.uAim.value.copy(aim);
    // Gusts come and go while you watch.
    const t = this.u.uTime.value, gust = this.w.gust ?? 0, now = gustNow(t, gust);
    if (gust > 0.25 && now > 1.3 && this.gusted <= 1.3 && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gridiron:gust", { detail: clamp(gust, 0, 1) }));
    this.gusted = now;
    OUT.blow.set(this.w.wind[0], 0, this.w.wind[2]).multiplyScalar(now);
    if (this.ribbons.visible) this.ribbonsNow(gust, now);
    if (this.w.thunder && dt > 0) {
      this.wait -= dt;
      if (this.wait < 0) this.strike();
      this.strikes = this.strikes.map((t) => t - dt).filter((t) => t > -0.5);
      const lit = this.strikes.reduce((m, t, i) => Math.max(m, t > 0 ? 0 : (i ? 0.6 : 1) * Math.exp(t * 9)), 0);
      this.flash = this.calm ? lit * 0.18 : lit * 0.8;
    }
    this.u.uFlash.value = this.flash;
    (this.bolt.material as THREE.LineBasicMaterial).opacity = clamp(this.flash * 1.6, 0, 1);
    this.bolt.visible = this.flash > 0.02;
  }
  private gusted = 1;
  private ribbonsNow(gust: number, now: number) {
    const w = this.w!, speed = Math.hypot(w.wind[0], w.wind[2]);
    this.u.uGale.value = clamp(w.sky === "wind" ? 0.4 + 0.6 * gust : gust * 1.1 + speed * 0.03 - 0.25, 0, 1) * clamp(now, 0.25, 1.7);
  }
  dispose() {
    this.spray.dispose();
    for (const m of this.group.children as THREE.Mesh[]) {
      if (m === this.spray.mesh) continue;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
