/** The people in the rows near the field: bodies with arms and legs, who sit, stand up, clap, jump and wave. All one draw, moved on the graphics chip. */
import * as THREE from "three";
import { Mesher, type Rgb } from "./mesher";

const SLOT = { top: 0, legs: 1, hat: 2, skin: 3, dark: 4, one: 5, two: 6 } as const;
const BONE = { body: 0, head: 1, thighL: 2, shinL: 3, thighR: 4, shinR: 5, armL: 6, foreL: 7, armR: 8, foreR: 9 } as const;
/** What a fan can have on him, a bit each. */
export const FAN = { cap: 1, long: 2, finger: 4, scarf: 8, cup: 16, beanie: 32, short: 64, coat: 128 } as const;
type V3 = [number, number, number];

function fan(): THREE.BufferGeometry {
  const m = new Mesher();
  const s = (k: keyof typeof SLOT, shade = 1): Rgb => [SLOT[k] / 8, shade, 0];
  const part = (bone: keyof typeof BONE, draw: () => void, need?: keyof typeof FAN) => { const from = m.col.length; draw(); const code = BONE[bone] + (need ? 16 * (Math.log2(FAN[need]) + 1) : 0); for (let k = from + 2; k < m.col.length; k += 3) m.col[k] = code; };
  const ball = (at: V3, r: V3, c: Rgb, w = 6, h = 4) => m.shape(new THREE.SphereGeometry(1, w, h).scale(...r).translate(...at), c);
  part("body", () => { m.tube([[0, 0.86, 0], [0, 1.08, 0.01], [0, 1.3, 0], [0, 1.44, -0.01]], [0.155, 0.158, 0.185, 0.07], s("top"), 7); m.tube([[0, 1.42, 0], [0, 1.52, 0.005]], 0.05, s("skin", 0.82), 5); for (const k of [-1, 1]) ball([k * 0.17, 1.375, 0], [0.075, 0.07, 0.08], s("top", 1.04), 5, 3); });
  part("body", () => m.tube([[0, 0.7, 0], [0, 1.05, 0.01], [0, 1.32, 0]], [0.2, 0.18, 0.2], s("top", 0.86), 7), "coat");
  part("body", () => { m.tube([[-0.09, 1.43, 0.03], [0, 1.4, 0.11], [0.09, 1.43, 0.03], [0, 1.46, -0.08], [-0.09, 1.43, 0.03]], 0.034, s("one"), 4); m.tube([[0.05, 1.4, 0.11], [0.06, 1.16, 0.185]], 0.036, s("two"), 4); }, "scarf");
  part("head", () => { ball([0, 1.61, 0.008], [0.082, 0.112, 0.096], s("skin"), 7, 5); m.box([0, 1.6, 0.105], [0.022, 0.034, 0.022], s("skin", 0.92)); for (const k of [-1, 1]) m.box([k * 0.032, 1.63, 0.0945], [0.018, 0.011, 0.008], s("dark")); m.box([0, 1.562, 0.093], [0.042, 0.009, 0.008], s("skin", 0.45)); });
  part("head", () => ball([0, 1.652, -0.018], [0.092, 0.08, 0.1], s("dark", 1), 7, 4), "short");
  part("head", () => { ball([0, 1.652, -0.018], [0.094, 0.082, 0.1], s("dark", 1.5), 7, 4); m.tube([[0, 1.66, -0.06], [0, 1.52, -0.085], [0, 1.36, -0.09]], [0.075, 0.085, 0.04], s("dark", 1.3), 6); }, "long");
  part("head", () => { ball([0, 1.663, -0.006], [0.095, 0.078, 0.106], s("hat"), 7, 4); m.box([0, 1.668, 0.122], [0.12, 0.012, 0.085], s("hat", 0.8)); }, "cap");
  part("head", () => { ball([0, 1.665, -0.008], [0.097, 0.098, 0.108], s("hat"), 7, 4); ball([0, 1.775, -0.01], [0.03, 0.03, 0.03], s("two"), 5, 3); }, "beanie");
  for (const [k, thigh, shin, arm, fore] of [[-1, "thighL", "shinL", "armL", "foreL"], [1, "thighR", "shinR", "armR", "foreR"]] as const) {
    part(thigh, () => m.tube([[k * 0.085, 0.92, 0], [k * 0.095, 0.49, 0.01]], [0.092, 0.066], s("legs"), 5));
    part(shin, () => { m.tube([[k * 0.095, 0.49, 0.01], [k * 0.1, 0.08, 0]], [0.066, 0.05], s("legs", 0.94), 5); m.box([k * 0.1, 0.04, 0.05], [0.085, 0.08, 0.24], s("dark", 1.6)); });
    part(arm, () => m.tube([[k * 0.2, 1.37, 0], [k * 0.235, 1.1, 0]], [0.06, 0.047], s("top", 0.95), 5));
    part(fore, () => { m.tube([[k * 0.235, 1.1, 0], [k * 0.24, 0.88, 0]], [0.042, 0.03], s("skin"), 5); ball([k * 0.24, 0.835, 0], [0.034, 0.05, 0.036], s("skin"), 5, 3); });
  }
  part("foreR", () => { ball([0.245, 0.75, 0], [0.095, 0.11, 0.045], s("one"), 6, 4); m.tube([[0.225, 0.68, 0], [0.225, 0.47, 0]], [0.036, 0.024], s("one"), 5); }, "finger");
  part("foreL", () => m.tube([[-0.24, 0.8, 0.06], [-0.24, 0.92, 0.06]], [0.03, 0.04], s("two"), 6), "cup");
  const g = m.geometry();
  g.deleteAttribute("uv");
  return g;
}

const VERT = /* glsl */ `
attribute vec4 iAt;   // his seat, and which way he looks
attribute vec4 iWho;  // seed, shade, how easily he stands up, section
attribute vec4 iInk;  // shirt, trousers, hat, skin
attribute vec2 iHas;  // what he has with him, hair
uniform vec3 uA, uB, uC, uD, uSunDir, uLight, uSunC;
uniform vec4 uStand, uRite;
uniform float uTime, uCheer, uFill;
varying vec3 vC;
#include <fog_pars_vertex>
vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
vec3 ink(float n) { return pow(mod(floor(n / vec3(65536., 256., 1.)), 256.) / 255., vec3(2.2)); }
void main() {
  float code = floor(color.b + .5), bone = mod(code, 16.), need = floor(code / 16.), seed = iWho.x;
  vec3 p = position, n = normal;
  float f1 = fract(seed * 7.13), f2 = fract(seed * 31.7), f3 = fract(seed * 113.9), t = uTime + seed * 40.;
  bool gone = need > .5 && mod(floor(iHas.x / exp2(need - 1.)), 2.) < .5;
  if (gone || f3 > uFill) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float level = clamp(uCheer * 1.15 - .1, 0., 1.);
  float joins = iWho.w > .5 ? 0. : step(fract(seed * 57.3) * 1.02, uRite.y) * step(.5, uRite.x), beat = fract(uTime * uRite.z);
  // Out of his seat and back into it, each in his own time.
  float up = max(smoothstep(iWho.z - .07, iWho.z + .07, level * 1.05 + .03), joins);
  float sit = 1. - up, wild = up * smoothstep(.25, .75, uCheer);
  // Arms: shoulder, out to the side, elbow.
  vec3 L = mix(vec3(.12 + .05 * sin(t * .7), .1, .25), vec3(.42, -.16, 1.25), sit), R = L;
  float clap = .5 + .5 * sin(t * (9. + 4. * f1));
  vec3 claps = vec3(1.05, -.34 + .26 * clap, 1.3);
  vec3 both = vec3(2.75 + .16 * sin(t * 6.), .22 + .1 * f2, .25), pump = vec3(2.2 + .5 * sin(t * (7. + 3. * f1)), .1, .9 + .5 * sin(t * (7. + 3. * f1)));
  if (f1 < .38) { L = mix(L, both, wild); R = mix(R, both, wild); }
  else if (f1 < .62) { R = mix(R, pump, wild); }
  else { float w = max(wild, step(.93, f2) * step(.3, uCheer)); L = mix(L, claps, w); R = mix(R, claps, w); }
  float hop = wild * uCheer * .1 * max(0., sin(t * (6.5 + 2.5 * f1))), sway = .02 * sin(t * (.6 + .5 * f1));
  if (joins > .5) {
    if (uRite.x < 1.5) { float w = uTime * (11. + 4. * f1) + seed * 6.; R = vec3(2.9 + .22 * sin(w), .1 + .25 * cos(w), .2); }
    else if (uRite.x < 2.5) { float c = smoothstep(.42, .0, beat); L = R = vec3(2.35, .12 - .55 * c, .75); }
    else if (uRite.x < 3.5) { L = R = vec3(2.95, .14, .1); sway = .26 * sin(beat * 6.2832); }
    else if (uRite.x < 4.5) hop = .13 * abs(sin(beat * 3.1416));
    else R = vec3(2.85, .05, .15);
  }
  if (bone > 1.5 && bone < 5.5) {
    float s = bone < 3.5 ? -1. : 1.;
    vec3 hip = vec3(s * .085, .92, 0.), knee = vec3(s * .095, .49, .01);
    if (mod(bone, 2.) > .5) { p = knee + rx(p - knee, 1.42 * sit); n = rx(n, 1.42 * sit); }
    p = hip + rx(p - hip, -1.45 * sit); n = rx(n, -1.45 * sit);
  }
  if (bone > 5.5) {
    float s = bone < 7.5 ? -1. : 1.; vec3 a = bone < 7.5 ? L : R, sh = vec3(s * .2, 1.37, 0.), el = vec3(s * .235, 1.1, 0.);
    if (mod(bone, 2.) > .5) { p = el + rx(p - el, -a.z); n = rx(n, -a.z); }
    p = sh + rz(rx(p - sh, -a.x), s * a.y); n = rz(rx(n, -a.x), s * a.y);
  }
  if (bone > .5 && bone < 1.5) { vec3 k = vec3(0., 1.5, 0.); float a = .4 * sin(t * .23 + f2 * 9.) * (1. - .6 * uCheer), b = .1 * sit + .07 * sin(t * .5); p = k + ry(rx(p - k, b), a); n = ry(rx(n, b), a); }
  if (bone < 1.5 || bone > 5.5) { vec3 w = vec3(0., .9, 0.); p = w + rz(rx(p - w, .1 * sit + .05 * wild), sway); }
  p.y += hop - .46 * sit; p.z -= .1 * sit;
  float size = .93 + .13 * f2;
  p *= size; p = ry(p, iAt.w); n = ry(n, iAt.w);
  vec3 at = iAt.xyz + p;
  float w = floor(color.r * 8. + .5);
  vec3 one = iWho.w > .5 ? uC : uA, two = iWho.w > .5 ? uD : uB;
  // Three inks can be the club's: they are named rather than mixed, so a new uniform changes the stands too.
  float k = w < .5 ? iInk.x : w < 1.5 ? iInk.y : w < 2.5 ? iInk.z : iInk.w;
  vec3 c = w > 5.5 ? two : w > 4.5 ? one : w > 3.5 ? ink(iHas.y) : k < -1.5 ? two * .85 : k < -.5 ? one : ink(k);
  c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, .86) * color.g;
  float side = uStand.y - max(0., (uStand.x - at.z) / uSunDir.z) * uSunDir.y, end_ = uStand.w - max(0., (uStand.z - at.x) / uSunDir.x) * uSunDir.y;
  float sun = uSunDir.y > .06 ? smoothstep(-.8, .8, at.y - max(side, end_)) * (.35 + .65 * max(0., dot(n, normalize(uSunDir)))) : 0.;
  vC = c * (uLight * (.74 + .34 * n.y + .1 * n.x) + uSunC * sun) * iWho.y;
  vec4 mvPosition = viewMatrix * vec4(at, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
varying vec3 vC;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vC, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export interface Seat3 { x: number; y: number; z: number; face: number; shade: number; away: boolean }
const PLAIN = ["#BFC1BE", "#41454A", "#2A3646", "#6E5A48", "#8E9297", "#D9D6CC", "#5B2B2B", "#35473A"], LEGS = ["#2C3A52", "#22262C", "#3C4A63", "#8B7A5E", "#4A4E54"], SKIN = ["#E9BE9B", "#D9A57C", "#B9825A", "#8D5A3C", "#6B4028", "#5A3423", "#F0C8A6"], HAIR = ["#17110D", "#2A1D14", "#4A3220", "#8A5A2E", "#C9A66B", "#8E8A85", "#15110E"];
export class Fans3D {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly mat: THREE.ShaderMaterial;
  readonly all: number;
  /** `shared`: the uniforms of the crowd behind them, so that all of it cheers and is lit as one. */
  constructor(seats: Seat3[], shared: Record<string, THREE.IUniform>, r: () => number) {
    const at: number[] = [], who: number[] = [], inks: number[] = [], has: number[] = [], c = new THREE.Color(), hex = (x: string) => c.set(x).getHex(), pick = (l: string[]) => hex(l[Math.floor(r() * l.length)]);
    // Mixed, so that drawing fewer leaves gaps everywhere and not one empty end.
    const mixed = seats.map((s) => ({ s, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.s);
    for (const s of mixed) {
      const a = r(), b = r(), top = r();
      at.push(s.x, s.y, s.z, s.face + (r() - 0.5) * 0.35);
      who.push(r(), s.shade * (0.86 + 0.28 * r()), 0.05 + r() * 0.95, s.away ? 1 : 0);
      inks.push(top < 0.6 ? -1 : top < 0.74 ? -2 : pick(PLAIN), pick(LEGS), r() < 0.7 ? -1 : r() < 0.6 ? -2 : hex("#22262A"), pick(SKIN));
      has.push((a < 0.4 ? FAN.cap : a < 0.5 ? FAN.beanie : a < 0.72 ? FAN.long : a < 0.95 ? FAN.short : 0) | (b < 0.05 ? FAN.finger : b < 0.17 ? FAN.scarf : b < 0.3 ? FAN.cup : 0) | (r() < 0.22 ? FAN.coat : 0), pick(HAIR));
    }
    this.all = mixed.length;
    const from = fan();
    this.geo = new THREE.InstancedBufferGeometry();
    for (const k of ["position", "normal", "color"]) this.geo.setAttribute(k, from.getAttribute(k));
    this.geo.setIndex(from.index);
    this.geo.setAttribute("iAt", new THREE.InstancedBufferAttribute(Float32Array.from(at), 4));
    this.geo.setAttribute("iWho", new THREE.InstancedBufferAttribute(Float32Array.from(who), 4));
    this.geo.setAttribute("iInk", new THREE.InstancedBufferAttribute(Float32Array.from(inks), 4));
    this.geo.setAttribute("iHas", new THREE.InstancedBufferAttribute(Float32Array.from(has), 2));
    this.geo.instanceCount = this.all;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: true, vertexColors: true, uniforms: shared });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.name = "fans up close";
  }
  /** Every one of them, some, or none: then the flat ones take the seats back. */
  share(k: number) { this.geo.instanceCount = Math.ceil(this.all * k); this.mesh.visible = k > 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
