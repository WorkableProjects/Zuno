/** Weather: the numbers the physics uses, and what you see of them. */
import * as THREE from "three";
import type { Day } from "../gmSky";
import { clamp, mix, rng, type Quality, type TimeOfDay, type V3 } from "./look";

/** Shared with the physics. Wind is the direction the air moves, in metres a second. */
export interface Conditions {
  wind: V3;
  wet: number;
  snow: number;
}
export type Sky = "clear" | "cloudy" | "rain" | "snow" | "fog" | "wind";
export interface Weather extends Conditions {
  sky: Sky;
  /** Falling right now, 0 to 1. */
  fall: number;
  /** 0 is a clear view, 1 hides the far stand. */
  fog: number;
  /** Cloud cover, 0 to 1. Left out, it goes by the sky. */
  cloud?: number;
  gust?: number;
  cold?: number;
  heat?: number;
  thunder?: boolean;
  /** How much of the ground is in the air, 0 to 1. Only where it is dry enough. */
  dust?: number;
}

/** A believable set of numbers for each kind of day. The seed varies strength and wind direction. */
export function weatherFor(sky: Sky, seed = 1, dome = false): Weather {
  if (dome) return { sky: "clear", wind: [0, 0, 0], wet: 0, snow: 0, fall: 0, fog: 0 };
  const r = rng(seed * 131 + 7);
  const turn = r() * Math.PI * 2;
  const k = r();
  const speed = { clear: 0.4 + k, cloudy: 0.5 + 1.5 * k, rain: 0.8 + 1.4 * k, snow: 0.8 + 1.4 * k, fog: 0.3 + 0.4 * k, wind: 2.7 + 1.7 * k }[sky];
  const amount = 0.55 + 0.45 * r();
  return {
    sky,
    wind: [Math.cos(turn) * speed, 0, Math.sin(turn) * speed],
    wet: sky === "rain" ? 0.6 + 0.4 * amount : sky === "snow" ? 0.35 : sky === "fog" ? 0.25 : 0,
    snow: sky === "snow" ? amount : 0,
    fall: sky === "rain" || sky === "snow" ? amount : 0,
    fog: sky === "fog" ? 0.75 : sky === "rain" ? 0.22 : sky === "snow" ? 0.3 : sky === "cloudy" ? 0.06 : 0,
  };
}

/** The picture for a real game day: the kind of day it is, and the numbers the physics uses. */
export function weatherOn(day: Day, air: Conditions, dusty = false): Weather {
  const sky: Sky = day.fall > 0.03 && (day.kind === "sunny" || day.kind === "cloudy") ? "rain" : ({ sunny: "clear", heat: "clear", cold: "clear", dome: "clear", cloudy: "cloudy", fog: "fog", breezy: "wind", gale: "wind", drizzle: "rain", rain: "rain", downpour: "rain", storm: "rain", flurries: "snow", snow: "snow", blizzard: "snow" } as const)[day.kind];
  return { ...air, sky, fall: day.fall, fog: day.fog, cloud: day.cloud, gust: day.gust, cold: day.cold, heat: day.heat, thunder: day.thunder, ...(dusty && sky === "wind" ? { dust: clamp(day.gust * 1.1, 0.12, 1) } : {}) };
}

/** Snow that falls also settles: about four minutes from bare to white at full strength. */
export function settle(w: Weather, seconds: number): Weather {
  if (w.sky === "snow") return { ...w, snow: clamp(w.snow + (w.fall * seconds) / 240, 0, 1) };
  if (w.sky === "rain") return { ...w, wet: clamp(w.wet + (w.fall * seconds) / 180, 0, 1) };
  return w;
}

const MAX = { low: 6000, medium: 14000, high: 24000 } as const;
/** Everybody the rain can land on. */
const MEN = 32;
const VERT = /* glsl */ `
attribute vec3 at;
attribute vec2 kind;
uniform vec3 uMove, uMoveBy, uSize, uFallDir, uMid;
uniform vec4 uMen[${MEN}];
uniform float uTime, uShare, uMode, uPixel, uMany;
varying vec2 vQ;
varying float vA, vLand, vAge, vTurn;
void main() {
  // One box of it, from the lens to a little past the play. What leaves on one side comes back on the other.
  bool snow = uMode > .5 && uMode < 1.5, dust = uMode > 1.5;
  float under = snow ? 5. : 3., rate = snow ? .7 + .6 * kind.y : .85 + .3 * kind.x, lain = 0.;
  vec3 low = uMid - uSize * .5, drop = at * uSize + uMove * rate;
  drop.xz = mod(drop.xz - low.xz, uSize.xz) + low.xz;
  vec2 slant = dust ? vec2(0.) : uFallDir.xz / uFallDir.y;
  vLand = 0.; vAge = 0.; vTurn = kind.x * 40. + uTime * (kind.y - .5) * 5.;
  if (dust) {
    // Grains keep low, and rise and dip on their way across.
    drop.y = .05 + at.y * sqrt(at.y) * uSize.y + sin(uTime * (1.3 + kind.x * 2.) + kind.y * 40.) * .35 * at.y + .1;
    drop.z += sin(uTime * (.7 + kind.y) + kind.x * 30.) * .5;
    // Nobody can see through a man, and no grain goes through him: behind him there is a lee.
    for (int i = 0; i < ${MEN}; i++) { if (float(i) >= uMany) break; vec2 to = drop.xz - uMen[i].xy; float past = dot(to, uFallDir.xz), side = abs(dot(to, vec2(-uFallDir.z, uFallDir.x))); if (drop.y < uMen[i].z && side < .3 && past > -.2 && past < 1.3) lain = 9.; if (drop.y < uMen[i].z && side < .34 && past > -.42 && past <= -.2) vLand = 2.; }
  } else {
    drop.y = mod(at.y * (uSize.y + under) + uMove.y * rate, uSize.y + under) - under;
    if (drop.y < 2.5) {
      // Whoever stands in the way gets it: on the helmet, or on the shoulders round it.
      for (int i = 0; i < ${MEN}; i++) {
        if (float(i) >= uMany) break;
        float top = uMen[i].z, h = top; vec2 back = drop.xz + slant * (h - drop.y); float far = distance(back, uMen[i].xy);
        if (far > .13) { h = max(.12, top - .34); back = drop.xz + slant * (h - drop.y); far = distance(back, uMen[i].xy); if (far > .33) continue; }
        if (drop.y < h) { lain = h - drop.y; drop = vec3(back.x, h + .02, back.y); vLand = 2.; break; }
      }
      if (vLand < .5 && drop.y < 0.) { lain = -drop.y; drop = vec3(drop.x + slant.x * lain, .03, drop.z + slant.y * lain); vLand = 1.; }
    }
    vAge = clamp(lain / (snow ? 3.4 : 2.6), 0., 1.);
    if (snow && vLand < .5) drop.xz += vec2(sin(uTime * (1. + kind.x) + kind.y * 40.), cos(uTime * (.8 + kind.y) + kind.x * 40.)) * (.18 + .3 * kind.x) * smoothstep(0., 1.2, drop.y);
  }
  vec4 v = viewMatrix * vec4(drop, 1.);
  float d = -v.z, dot_ = d * uPixel;
  vec2 q = position.xy;
  vec3 along = (viewMatrix * vec4(uFallDir, 0.)).xyz;
  vec2 side = normalize(vec2(-along.y, along.x) + 1e-5);
  float wide;
  if (snow) {
    // Big soft ones and small ones. Never less than a pixel and a bit, or they would only flicker.
    // While the shutter is open it moves: in a wind every flake is a short stroke, all of them the same way.
    float own = .007 + .015 * kind.y * kind.y, r = max(own, dot_ * (.75 + .45 * kind.y)), quick = length(uMoveBy) * .017 * step(vLand, .5);
    vec2 l = normalize(along.xy + 1e-5);
    v.xy += l * q.y * (r + quick * length(along.xy)) + vec2(-l.y, l.x) * q.x * r; wide = .01 / dot_;
    vA = clamp(own / dot_ * 1.3, .42, .9) * (1. - smoothstep(.55, 1., vAge));
    // Right in front of the lens it is out of focus: large, soft and thin.
    if (d < 3.2 && vLand < .5) { v.xy += q * .02 * (3.2 - d); vA *= .3 + .16 * d; }
  } else if (dust) {
    float own = .0025 + .0085 * kind.y * kind.y;
    v.xyz += along * q.y * (.04 + .2 * kind.x); v.xy += side * q.x * max(own, dot_ * .5);
    if (vLand > 1.5) v.xy += q * .05;
    vA = clamp(own / dot_ * 1.4, .2, .62) * step(lain, 1.); wide = .02 / dot_;
  } else if (vLand < .5) {
    v.xyz += along * q.y * (.13 + .12 * kind.y); v.xy += side * q.x * max(.0026, dot_ * .55);
    vA = .42 * min(1., .012 / dot_ + .4) * smoothstep(1.2, 5., d); wide = .005 / dot_;
  } else if (vLand < 1.5) {
    // Where it hits the grass: a ring that opens, and drops that jump out of it.
    if (kind.y < .62) v = viewMatrix * vec4(drop + vec3(q.x, 0., q.y) * (.012 + .06 * vAge), 1.);
    else { vLand = 3.; v.xy += vec2(q.x * max(.0045, dot_ * .5) + (kind.x - .5) * .09 * vAge, q.y * (.008 + .016 * kind.x) + (.04 + .1 * kind.x) * sin(vAge * 3.14)); }
    vA = .42 * (1. - vAge) * smoothstep(.02, .16, .1 / dot_ * .1); wide = 1.;
  } else { v.xy += q * (.03 + .1 * vAge); v.z += .12; vA = (1. - vAge); wide = 1.; }
  // Under a long lens a drop close by would hang across the picture like a curtain. A real camera does not see it either.
  vA *= snow ? 1. - smoothstep(9., 22., wide) : dust ? 1. - smoothstep(4., 9., wide) : 1. - smoothstep(2.4, 4.6, wide);
  vA *= smoothstep(.6, 1.8, d) * (1. - smoothstep(.4, .5, max(abs(drop.x - uMid.x), abs(drop.z - uMid.z)) / uSize.x)) * step(kind.x, uShare);
  vQ = q;
  gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uMode, uPixel;
varying vec2 vQ;
varying float vA, vLand, vAge, vTurn;
void main() {
  float a, r = length(vQ); vec3 c = uColor;
  if (uMode > 1.5) a = (1. - abs(vQ.x)) * smoothstep(1., .1, abs(vQ.y));
  else if (uMode > .5) {
    a = smoothstep(1., .25, r); c *= .92 + .1 * vQ.y;
  }
  else if (vLand < .5) a = (1. - abs(vQ.x)) * smoothstep(1., .2, abs(vQ.y));
  else if (vLand < 1.5) a = smoothstep(.55, .8, r) * smoothstep(1., .85, r);
  else if (vLand > 2.5) a = smoothstep(1., .3, r);
  else { float o = vLand > 2.5 ? 0. : vTurn; vec2 k = mat2(cos(o), sin(o), -sin(o), cos(o)) * vQ; if (vLand > 2.5) k.x = abs(k.x); float arm = min(length(k - vec2(.62, .35)), min(length(k - vec2(.3, .72)), length(k - vec2(.85, -.15)))); a = smoothstep(.26, .08, arm) + (vLand > 2.5 ? 0. : .35 * smoothstep(.5, .0, r) * (1. - vAge)); }
  if (a * vA < .004) discard;
  gl_FragColor = vec4(c, a * vA);
  #include <colorspace_fragment>
}`;

/** What happens where it hits somebody: drops jump off helmets and shoulders, flakes puff and tumble down him, and grit streams round him and trails off behind. */
const EACH = 34;
const HIT_VERT = /* glsl */ `
attribute vec4 rnd; attribute float who;
uniform vec4 uMen[${MEN}]; uniform vec3 uFallDir; uniform float uTime, uShare, uMode, uPixel, uMany;
varying vec2 vQ; varying float vA, vTurn;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vQ = position.xy; vA = 0.; vTurn = rnd.w * 6.28; gl_Position = vec4(2., 2., 2., 1.);
  if (who >= uMany || rnd.w > uShare) return;
  vec4 man = uMen[int(who)];
  bool snow = uMode > .5 && uMode < 1.5, dust = uMode > 1.5;
  float beat = uTime * (dust ? 1.5 + rnd.z : snow ? .9 + .5 * rnd.z : 2.6 + 1.8 * rnd.z) + rnd.x * 53., n = floor(beat), age = fract(beat);
  float a = hash(n * 7.13 + rnd.x * 91.) * 6.283, k = hash(n * 3.7 + rnd.y * 57.), top = man.z;
  vec3 p; float size; vec2 way = normalize(uFallDir.xz + 1e-5);
  if (dust) {
    // Round one side of him or the other, close at first and then loose.
    float s = age * 2.6 - .5, side = (rnd.y - .5) * 2.; vec2 n2 = vec2(-way.y, way.x);
    float out_ = side * (.2 + .22 * exp(-pow((s - .05) / .3, 2.)) + .16 * max(0., s));
    p = vec3(man.x, .15 + (top - .1) * k, man.y); p.xz += way * s + n2 * out_; p.y += .1 * sin(s * 7. + rnd.x * 9.) + .08 * max(s, 0.);
    size = .03 + .1 * age; vA = .5 * sin(3.1416 * age);
  } else {
    float hat = step(k, .34), r = hat > .5 ? .1 * sqrt(rnd.y) : .1 + .2 * sqrt(rnd.y), from = hat > .5 ? top - .01 : max(.14, top - .3 - .5 * max(0., k - .8));
    p = vec3(man.x + cos(a) * r, from, man.y + sin(a) * r); vec2 out2 = vec2(cos(a), sin(a));
    if (snow) { p.xz += out2 * .12 * age + way * .1 * age; p.y += .05 * sin(age * 3.14) - .3 * age * age; size = .014 + .02 * rnd.z; vA = .95 * (1. - age * age); }
    else { float t = age * .34; p.xz += out2 * (.5 + 1.1 * rnd.z) * t; p.y += (1.1 + 1.3 * rnd.y) * t - 4.9 * t * t; size = .008 + .012 * rnd.z; vA = 1. - age * .7; }
  }
  vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; size = max(size, d * uPixel * (dust ? 1.5 : .85));
  v.xy += position.xy * vec2(size, !dust && !snow ? size * 1.7 : size); vA *= smoothstep(.3, .9, d) * (1. - smoothstep(26., 46., d));
  if (vA > .004) gl_Position = projectionMatrix * v;
}`;
const HIT_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uMode; varying vec2 vQ; varying float vA, vTurn;
void main() { float r = length(vQ), a = uMode > 1.5 ? smoothstep(1., 0., r) * .55 : smoothstep(1., .25, r); if (a * vA < .004) discard; gl_FragColor = vec4(uColor, a * vA);
  #include <colorspace_fragment>
}`;

/** The rain, snow or grit in the air, down to where each bit of it lands. One draw call. */
export class Falling {
  readonly mesh: THREE.InstancedMesh | THREE.Mesh;
  private hits: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private mat: THREE.ShaderMaterial;
  private geo = new THREE.InstancedBufferGeometry();
  private move = new THREE.Vector3();
  private speed = new THREE.Vector3();
  private men = Array.from({ length: MEN }, () => new THREE.Vector4());

  constructor() {
    const r = rng(3);
    const n = MAX.high;
    this.geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute("at", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, r), 3));
    this.geo.setAttribute("kind", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 2 }, r), 2));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: {
        uMove: { value: this.move }, uMoveBy: { value: this.speed }, uSize: { value: new THREE.Vector3(34, 20, 34) }, uFallDir: { value: new THREE.Vector3(0, -1, 0) }, uTime: { value: 0 }, uShare: { value: 1 }, uMen: { value: this.men }, uMany: { value: 0 },
        uMid: { value: new THREE.Vector3() }, uMode: { value: 0 }, uPixel: { value: 0.001 }, uColor: { value: new THREE.Color("#DDE6EE") },
      },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    this.mesh.name = "falling";
    const g = new THREE.InstancedBufferGeometry(), many = MEN * EACH;
    g.setAttribute("position", this.geo.getAttribute("position"));
    g.setIndex(this.geo.getIndex());
    g.setAttribute("rnd", new THREE.InstancedBufferAttribute(Float32Array.from({ length: many * 4 }, r), 4));
    g.setAttribute("who", new THREE.InstancedBufferAttribute(Float32Array.from({ length: many }, (_, i) => i % MEN), 1));
    this.hits = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: HIT_VERT, fragmentShader: HIT_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: this.mat.uniforms }));
    this.hits.frustumCulled = false;
    this.hits.renderOrder = 11;
    this.mesh.add(this.hits);
    this.quality("high");
  }
  quality(q: Quality) {
    this.hits.geometry.instanceCount = MEN * Math.round(EACH * { low: 0.35, medium: 0.7, high: 1 }[q]);
    this.geo.instanceCount = MAX[q];
  }
  /** Where everybody is, so that it lands on them. */
  on(where: (i: number) => { x: number; z: number; top?: number } | null, count: number) {
    let n = 0;
    if (this.mesh.visible) for (let i = 0; i < count && n < MEN; i++) { const p = where(i); if (p) this.men[n++].set(p.x, p.z, p.top ?? 1.9, 0); }
    this.mat.uniforms.uMany.value = n;
  }
  set(w: Weather, time: TimeOfDay) {
    const snow = w.sky === "snow", blow = Math.hypot(w.wind[0], w.wind[2]), grit = w.fall <= 0.01 && w.sky === "wind", dust = w.dust ?? 0, u = this.mat.uniforms;
    this.mesh.visible = w.fall > 0.01 || grit;
    // Grit flies as fast as the wind and a gust more; it never just hangs there.
    if (grit) { const k = Math.max(6, blow * 1.9) / Math.max(0.1, blow); this.speed.set(w.wind[0] * k, 0, w.wind[2] * k); if (blow < 0.1) this.speed.set(6, 0, 0); }
    else { const k = snow ? 1.05 + 0.5 * (w.gust ?? 0) : 0.75; this.speed.set(w.wind[0] * k, snow ? -1.5 - 0.6 * w.fall : -11, w.wind[2] * k); }
    (u.uFallDir.value as THREE.Vector3).copy(this.speed).normalize();
    u.uMode.value = grit ? 2 : snow ? 1 : 0;
    u.uShare.value = grit ? (dust ? clamp(0.35 + dust * 0.65, 0, 1) : 0.1 + 0.1 * (w.gust ?? 0)) : clamp(0.15 + w.fall * 0.85, 0, 1);
    (u.uColor.value as THREE.Color).set(grit ? (dust ? { day: "#D9B57E", dusk: "#B98A5C", night: "#8C7250" }[time] : "#C9C6A4") : time === "night" ? (snow ? "#EEF3FA" : "#D3DEEA") : snow ? "#FFFFFF" : "#DCE4EA");
  }
  update(dt: number, camera: THREE.PerspectiveCamera, height: number, /** What the camera looks at, and how far off it is. */ aim?: THREE.Vector3) {
    if (!this.mesh.visible) return;
    const u = this.mat.uniforms, box = u.uSize.value as THREE.Vector3, mid = u.uMid.value as THREE.Vector3, dust = u.uMode.value > 1.5;
    // From the lens to a little past the play: a box as long as that, in steps so that nothing jumps while the picture zooms.
    const far = aim ? Math.hypot(camera.position.x - aim.x, camera.position.z - aim.z) : 20, wide = Math.min(dust ? 56 : 112, Math.max(28, Math.ceil((far * 1.5) / 14) * 14));
    box.set(wide, dust ? 7 : Math.min(24, Math.max(9, camera.position.y * 0.7 + 5)), wide);
    mid.copy(camera.position);
    if (aim) mid.lerp(aim, 0.62);
    mid.y = box.y / 2;
    this.move.addScaledVector(this.speed, dt);
    this.move.set(this.move.x % (box.x * 1000), this.move.y % ((box.y + 3) * 1000), this.move.z % (box.z * 1000));
    u.uTime.value += dt;
    u.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, height);
  }
  dispose() {
    this.hits.geometry.dispose();
    this.hits.material.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}

export interface Air {
  top: string;
  low: string;
  glow: string;
  fog: THREE.Color;
  near: number;
  far: number;
}
/** Sky and haze for a time of day and weather. */
const ONE: Record<TimeOfDay, readonly [number, number, number]> = { day: [1, 0, 0], dusk: [0, 1, 0], night: [0, 0, 1] };
/** How grey the light is: 0 with the sun out, near 1 under a solid lid of cloud. */
export const softOf = (w: Weather): number => { const c = clamp(((w.cloud ?? { clear: 0.2, wind: 0.35, cloudy: 0.8, fog: 0.9, rain: 1, snow: 1 }[w.sky]) - 0.42) / 0.45, 0, 1) * 0.85; return w.sky === "rain" || w.sky === "snow" ? Math.max(c, 0.55 + 0.3 * w.fall) : c; };
/** Between day, dusk and night: the light changes little by little while a game goes on. */
export function airFor(time: TimeOfDay, w: Weather, dome: boolean, blend: readonly [number, number, number] = ONE[time]): Air {
  const parts = (["day", "dusk", "night"] as const).map((t, i) => [airAt(t, w, dome), blend[i]] as const).filter(([, k]) => k > 0.004);
  if (parts.length === 1) return parts[0][0];
  const total = parts.reduce((n, [, k]) => n + k, 0);
  const col = (f: (a: Air) => THREE.Color) => { const c = new THREE.Color(0, 0, 0); for (const [a, k] of parts) { const x = f(a); c.r += (x.r * k) / total; c.g += (x.g * k) / total; c.b += (x.b * k) / total; } return c; };
  const hex = (f: (a: Air) => string) => `#${col((a) => new THREE.Color(f(a))).getHexString()}`;
  const num = (f: (a: Air) => number) => parts.reduce((n, [a, k]) => n + (f(a) * k) / total, 0);
  return { top: hex((a) => a.top), low: hex((a) => a.low), glow: hex((a) => a.glow), fog: col((a) => a.fog), near: num((a) => a.near), far: num((a) => a.far) };
}
function airAt(time: TimeOfDay, w: Weather, dome: boolean): Air {
  if (dome) return { top: "#0B0D10", low: "#14181C", glow: "#1B2026", fog: new THREE.Color("#1A1F24"), near: 120, far: 900 };
  const grey = w.sky === "fog" ? 1 : clamp(softOf(w) * 1.12, 0, 1);
  const base = {
    day: ["#2F6FB5", "#A9C9E2", "#E8EEF0", "#7C8791", "#B4BCC1", "#C9CED1"],
    dusk: ["#1E2F55", "#8A6A78", "#F0A065", "#2F3643", "#6A6A72", "#8D837E"],
    night: ["#050914", "#101A2C", "#2A3345", "#0B0E14", "#1B212A", "#2C323B"],
  }[time];
  const c = (i: number) => new THREE.Color(base[i]).lerp(new THREE.Color(base[i + 3]), grey);
  // Heat washes the sky out and yellows the haze; a hard frost makes it deep and clean.
  const heat = w.heat ?? 0;
  if (heat && time !== "night") base[1] = `#${new THREE.Color(base[1]).lerp(new THREE.Color("#E3D3AC"), heat * 0.6).getHexString()}`;
  // A thunderhead is darker than any other cloud.
  if (w.thunder) for (const i of [3, 4, 5]) base[i] = `#${new THREE.Color(base[i]).multiplyScalar(time === "night" ? 0.8 : 0.5).getHexString()}`;
  const fog = c(1).lerp(c(2), 0.35);
  // Driving snow swallows the far stands in its own pale blue; blowing dust turns everything tan.
  const thick = w.sky === "snow" ? clamp(w.fall * 0.62 + (w.gust ?? 0) * 0.3 * clamp(w.snow * 2, 0, 1), 0, 0.9) : 0, dust = w.dust ?? 0;
  if (thick) { const pale = new THREE.Color({ day: "#B9C3D2", dusk: "#8C90A6", night: "#4E5868" }[time]); fog.lerp(pale, thick); for (const i of [3, 4, 5]) base[i] = `#${new THREE.Color(base[i]).lerp(pale, thick * 0.8).getHexString()}`; }
  if (dust) { const tan = new THREE.Color({ day: "#C2A476", dusk: "#A27B55", night: "#4A3D2E" }[time]); fog.lerp(tan, dust * 0.85); for (let i = 0; i < 6; i++) base[i] = `#${new THREE.Color(base[i]).lerp(tan, dust * (i % 3 ? 0.85 : 0.65)).getHexString()}`; }
  const haze = Math.max(w.fog, thick, dust * 0.9);
  if (time === "night") fog.lerp(new THREE.Color("#5B6673"), 0.3 * w.fog + 0.08);
  return { top: `#${c(0).getHexString()}`, low: `#${c(1).getHexString()}`, glow: `#${c(2).getHexString()}`, fog, near: mix(240, 6, haze ** 0.4), far: 1 / mix(1 / 2400, w.sky === "fog" ? 1 / 82 : 1 / mix(125, 88, Math.max(thick, dust)), haze) };
}
