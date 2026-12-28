/** The people in the rows near the field: bodies with arms and legs, who sit, stand up, clap, jump and wave. All one draw, moved on the graphics chip. */
import * as THREE from "three";
import { Mesher, type Rgb } from "./mesher";

const SLOT = { top: 0, legs: 1, hat: 2, skin: 3, dark: 4, one: 5, two: 6, shoe: 7 } as const;
const BONE = { body: 0, head: 1, thighL: 2, shinL: 3, thighR: 4, shinR: 5, armL: 6, foreL: 7, armR: 8, foreR: 9 } as const;
/** What a fan can have on him, a bit each. */
export const FAN = { cap: 1, long: 2, finger: 4, scarf: 8, cup: 16, beanie: 32, short: 64, coat: 128, umbrella: 256, poncho: 512 } as const;
type V3 = [number, number, number];

/** `fine` 1 is the whole body. Below that it has fewer sides, and what is smaller than a pixel from there is left off. */
function fan(fine = 1): THREE.BufferGeometry {
  const m = new Mesher(), sides = (n: number, least: number) => Math.max(least, Math.round(n * fine)), whole = fine === 1;
  const tube = m.tube.bind(m);
  m.tube = (points, radius, col, n = 6) => tube(points, radius, col, sides(n, 3));
  const s = (k: keyof typeof SLOT, shade = 1): Rgb => [SLOT[k] / 8, shade, 0];
  const part = (bone: keyof typeof BONE, draw: () => void, need?: keyof typeof FAN) => { const from = m.col.length; draw(); const code = BONE[bone] + (need ? 16 * (Math.log2(FAN[need]) + 1) : 0); for (let k = from + 2; k < m.col.length; k += 3) m.col[k] = code; };
  /** Nobody is a barrel: a chest is wider than it is deep. */
  const squeeze = (k: number, draw: () => void) => { const from = m.pos.length; draw(); for (let i = from + 2; i < m.pos.length; i += 3) { m.pos[i] *= k; } };
  const ball = (at: V3, r: V3, c: Rgb, w = 6, h = 4) => m.shape(new THREE.SphereGeometry(1, sides(w, 4), sides(h, 3)).scale(...r).translate(...at), c);
  part("body", () => { squeeze(0.76, () => m.tube([[0, 0.84, 0], [0, 0.93, 0.004], [0, 1.08, 0.012], [0, 1.22, 0.01], [0, 1.33, 0.002], [0, 1.405, -0.006], [0, 1.45, -0.012]], [0.168, 0.17, 0.166, 0.182, 0.186, 0.146, 0.064], s("top"), 12)); m.tube([[0, 1.42, -0.006], [0, 1.53, 0.004]], [0.056, 0.05], s("skin", 0.8), 7); m.tube([[-0.05, 1.45, 0.012], [0, 1.432, 0.05], [0.05, 1.45, 0.012], [0, 1.466, -0.055], [-0.05, 1.45, 0.012]], 0.013, s("top", 0.72), 4); for (const k of [-1, 1]) ball([k * 0.158, 1.372, -0.002], [0.072, 0.062, 0.073], s("top"), 7, 5); });
  part("body", () => squeeze(0.82, () => m.tube([[0, 0.72, 0], [0, 0.95, 0.006], [0, 1.15, 0.01], [0, 1.34, 0]], [0.21, 0.196, 0.202, 0.204], s("top", 0.8), 12)), "coat");
  part("body", () => { m.tube([[-0.09, 1.43, 0.03], [0, 1.4, 0.11], [0.09, 1.43, 0.03], [0, 1.46, -0.08], [-0.09, 1.43, 0.03]], 0.034, s("one"), 4); m.tube([[0.05, 1.4, 0.11], [0.06, 1.16, 0.185]], 0.036, s("two"), 4); }, "scarf");
  part("head", () => { ball([0, 1.632, -0.004], [0.077, 0.092, 0.092], s("skin"), 11, 8); ball([0, 1.578, 0.02], [0.06, 0.058, 0.064], s("skin"), 9, 6); if (whole) ball([0, 1.6, 0.093], [0.012, 0.02, 0.016], s("skin", 0.98), 5, 4); if (whole) for (const k of [-1, 1]) ball([k * 0.078, 1.605, -0.004], [0.01, 0.022, 0.015], s("skin", 0.86), 5, 4); });
  part("head", () => ball([0, 1.662, -0.02], [0.084, 0.074, 0.093], s("dark", 1), 10, 6), "short");
  part("head", () => { ball([0, 1.662, -0.02], [0.087, 0.077, 0.095], s("dark", 1), 10, 6); m.tube([[0, 1.67, -0.05], [0, 1.57, -0.062], [0, 1.45, -0.07], [0, 1.33, -0.088]], [0.074, 0.09, 0.086, 0.034], s("dark", 0.92), 9); }, "long");
  part("head", () => { ball([0, 1.672, -0.012], [0.089, 0.075, 0.099], s("hat"), 11, 6); ball([0, 1.668, 0.092], [0.063, 0.009, 0.066], s("hat", 0.8), 9, 4); ball([0, 1.7, 0.078], [0.022, 0.018, 0.008], s("two"), 6, 4); }, "cap");
  part("head", () => { ball([0, 1.672, -0.012], [0.09, 0.092, 0.101], s("hat"), 11, 7); ball([0, 1.775, -0.01], [0.03, 0.03, 0.03], s("two"), 5, 3); }, "beanie");
  for (const [k, thigh, shin, arm, fore] of [[-1, "thighL", "shinL", "armL", "foreL"], [1, "thighR", "shinR", "armR", "foreR"]] as const) {
    part(thigh, () => m.tube([[k * 0.082, 0.93, 0], [k * 0.092, 0.72, 0.008], [k * 0.095, 0.48, 0.01]], [0.098, 0.088, 0.066], s("legs"), 8));
    part(shin, () => { m.tube([[k * 0.095, 0.5, 0.01], [k * 0.098, 0.34, -0.006], [k * 0.1, 0.07, 0]], [0.067, 0.064, 0.056], s("legs", 0.96), 8); ball([k * 0.095, 0.49, 0.008], [0.068, 0.07, 0.069], s("legs", 0.98), 8, 6); ball([k * 0.102, 0.045, 0.05], [0.047, 0.046, 0.128], s("shoe"), 7, 5); });
    part(arm, () => m.tube([[k * 0.192, 1.375, 0], [k * 0.216, 1.25, 0], [k * 0.236, 1.09, 0]], [0.058, 0.055, 0.046], s("top", 0.97), 8));
    part(fore, () => { m.tube([[k * 0.235, 1.105, 0], [k * 0.238, 1.02, 0.002], [k * 0.24, 0.875, 0]], [0.043, 0.042, 0.027], s("skin"), 7); ball([k * 0.24, 0.828, 0.004], [0.022, 0.05, 0.036], s("skin"), 6, 4); if (whole) m.tube([[k * 0.234, 0.85, 0.028], [k * 0.228, 0.805, 0.05]], [0.012, 0.009], s("skin"), 4); });
  }
  part("foreR", () => { ball([0.245, 0.75, 0], [0.095, 0.11, 0.045], s("one"), 6, 4); m.tube([[0.225, 0.68, 0], [0.225, 0.47, 0]], [0.036, 0.024], s("one"), 5); }, "finger");
  // Only when it rains: held up in one hand, or pulled on over everything.
  part("body", () => { m.shape(new THREE.SphereGeometry(0.56, 12, 5, 0, Math.PI * 2, 0, 1.05).scale(1, 0.62, 1).translate(0.1, 1.72, 0.04), s("one")); m.tube([[0.1, 1.1, 0.16], [0.1, 2.06, 0.04]], 0.009, s("dark"), 4); }, "umbrella");
  part("body", () => { squeeze(0.84, () => m.tube([[0, 0.62, 0], [0, 0.95, 0.006], [0, 1.25, 0.01], [0, 1.42, 0]], [0.27, 0.24, 0.226, 0.15], s("two", 0.95), 12)); ball([0, 1.64, -0.03], [0.1, 0.12, 0.108], s("two", 0.95), 9, 6); }, "poncho");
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
uniform float uTime, uCheer, uFill, uDrench;
varying vec3 vC, vN, vRest; varying vec4 vHow; varying float vSlot;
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
  if (need > 8.5 && uDrench < .15) gone = true;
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
  vec3 c = w > 6.5 ? (f2 < .35 ? vec3(.5, .49, .46) : f2 < .75 ? vec3(.02) : vec3(.16, .1, .06)) : w > 5.5 ? two : w > 4.5 ? one : w > 3.5 ? ink(iHas.y) : k < -1.5 ? two * .85 : k < -.5 ? one : ink(k);
  c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, .86) * color.g;
  float side = uStand.y - max(0., (uStand.x - at.z) / uSunDir.z) * uSunDir.y, end_ = uStand.w - max(0., (uStand.z - at.x) / uSunDir.x) * uSunDir.y;
  float sun = uSunDir.y > .06 ? smoothstep(-.8, .8, at.y - max(side, end_)) * (.35 + .65 * max(0., dot(n, normalize(uSunDir)))) : 0.;
  vC = c * iWho.y; vN = n; vRest = position; vSlot = w; vHow = vec4(seed, sun, wild, bone);
  vec4 mvPosition = viewMatrix * vec4(at, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
varying vec3 vC, vN, vRest; varying vec4 vHow; varying float vSlot;
uniform vec3 uLight, uSunC, uA, uB; uniform float uLying, uWhite;
#include <fog_pars_fragment>
float ha(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = vC, n = normalize(vN), p = vRest;
  // As much as the eye could see from here, and no more.
  float px = length(fwidth(p)), near = clamp(1.4 - px * 60., 0., 1.), s1 = fract(vHow.x * 17.3), s2 = fract(vHow.x * 71.9);
  if (near > 0.) {
    if (vSlot < 1.5) {
      // Cloth: folds that hang from the shoulders and bunch at the waist and the knees.
      float w = p.y * 46. + sin(p.x * 22. + vHow.x * 40.) * 2.2 + sin(p.z * 31.) * 1.3, f = sin(w) * (.4 + .6 * sin(p.x * 13. + p.y * 9. + vHow.x * 9.));
      n = normalize(n + vec3(.12 * sin(p.x * 34. + w * .3), .3 * cos(w) * (.3 + .7 * f), .08 * f) * .55 * near);
      c *= 1. - .2 * near * (.5 - .5 * f);
      if (vSlot < .5 && vHow.w < .5) {
        // What is on the front of it: a zip, a pocket, the two colors of a jersey, or a word across the chest.
        float front = step(.05, p.z), line = 1. - smoothstep(.003, .006 + px, abs(p.x));
        if (s1 < .28) c = mix(c, c * .45, line * front * near);
        else if (s1 < .5) { float word = step(abs(p.x), .085) * step(abs(p.y - 1.29), .02) * step(.35, ha(floor(vec2(p.x * 80. + vHow.x * 90., 1.)))); c = mix(c, vec3(.75), word * front * near * .8); }
        else if (s1 < .7) { vec2 q = vec2(abs(abs(p.x) - .036), p.y - 1.24); float d = max(abs(q.x) - .024, abs(q.y) - .052), num = step(d, 0.) * (1. - step(max(abs(q.x) - .011, abs(abs(q.y) - .024) - .013), 0.)); c = mix(c, vec3(.8), num * near); }
        else if (s1 < .8) c = mix(c, c * .5 + .28, step(.5, fract(p.y * 15.)) * near);
      }
    } else if (vSlot > 2.5 && vSlot < 3.5 && vHow.w > .5 && vHow.w < 1.5 && p.z > .02) {
      // A face, and the mouth open when he is shouting.
      vec2 q = vec2(abs(p.x), p.y); float shout = vHow.z * step(.3, s2);
      float eye = length((q - vec2(.03, 1.622)) * vec2(1., 1.75)), brow = max(abs(q.x - .031) - .015, abs(q.y - 1.6385 - .05 * q.x) - .0028);
      c *= 1. - .22 * exp(-eye * eye / .0006);
      c = mix(c, vec3(.62, .6, .57), (1. - smoothstep(.0095, .0125, eye)) * near); c = mix(c, vec3(.03, .02, .015), (1. - smoothstep(.0045, .0065, eye)) * near);
      c = mix(c, c * .22, (1. - smoothstep(-.001, .002, brow)) * near);
      vec2 m = (vec2(p.x, p.y) - vec2(0., 1.56)) / vec2(.021, .0035 + .017 * shout); float mo = 1. - smoothstep(.75, 1.1, length(m)); c = mix(c, mix(c * vec3(.62, .36, .34), vec3(.09, .02, .02), shout), mo * near);
      if (s1 > .62) c = mix(c, c * .42, near * smoothstep(1.578, 1.556, p.y + .25 * max(0., .05 - q.x) * step(q.x, .024)) * (1. - mo) * .8);
      c *= 1. + .1 * exp(-pow(length(q - vec2(.043, 1.59)) / .016, 2.)) * vec3(1.4, -.4, -.5);
    } else if (vSlot > 3.5 && vSlot < 4.5) { c *= vec3(.66, .6, .5); float st = sin(p.x * 420. + sin(p.y * 60.) * 3.) * near; c *= 1. + .28 * st; }
  }
  c = mix(c, vec3(.72, .76, .82), smoothstep(.1, .7, uLying) * smoothstep(.35, .8, n.y) * .7);
  // Lamps from all round and above; less of it gets in under a chin, an arm or a coat.
  float under = .74 + .26 * smoothstep(.55, 1.1, p.y);
  vec3 lit = c * (uLight * (.66 + .42 * n.y + .12 * n.x + .1 * abs(n.z)) * under + uSunC * vHow.y);
  // A blizzard takes the colour out of whoever is far away, and lifts the dark.
  float pale_ = uWhite * smoothstep(12., 70., 1. / max(gl_FragCoord.w, 1e-4)); lit = mix(lit, vec3(dot(lit, vec3(.3, .55, .15))) * 1.12 + .03, pale_ * .75);
  gl_FragColor = vec4(lit, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export interface Seat3 { x: number; y: number; z: number; face: number; shade: number; away: boolean }
const PLAIN = ["#BFC1BE", "#41454A", "#2A3646", "#6E5A48", "#8E9297", "#D9D6CC", "#5B2B2B", "#35473A"], LEGS = ["#2C3A52", "#22262C", "#3C4A63", "#8B7A5E", "#4A4E54"], SKIN = ["#E9BE9B", "#D9A57C", "#B9825A", "#8D5A3C", "#6B4028", "#5A3423", "#F0C8A6"], HAIR = ["#17110D", "#2A1D14", "#4A3220", "#8A5A2E", "#C9A66B", "#8E8A85", "#15110E"];
/** How much of a body is drawn, and down to how many pixels tall it is used. */
const FINE: Array<[fine: number, tall: number]> = [[1, 64], [0.62, 26], [0.4, 0]];
/** Seats are drawn in blocks this many metres across: a block nobody is looking at costs nothing. */
const BLOCK = 13;
interface Block { mesh: THREE.Mesh; geos: THREE.InstancedBufferGeometry[]; all: number; x: number; y: number; z: number; r: number }
export class Fans3D {
  readonly mesh = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly bodies = FINE.map(([f]) => fan(f));
  private readonly blocks: Block[] = [];
  readonly all: number;
  /** `shared`: the uniforms of the crowd behind them, so that all of it cheers and is lit as one. */
  constructor(seats: Seat3[], shared: Record<string, THREE.IUniform>, r: () => number) {
    const c = new THREE.Color(), hex = (x: string) => c.set(x).getHex(), pick = (l: string[]) => hex(l[Math.floor(r() * l.length)]);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: true, vertexColors: true, uniforms: shared });
    // Mixed, so that drawing fewer leaves gaps everywhere and not one empty end.
    const mixed = seats.map((s) => ({ s, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.s);
    const parts = new Map<string, { at: number[]; who: number[]; inks: number[]; has: number[] }>();
    for (const s of mixed) {
      const key = `${Math.floor(s.x / BLOCK)},${Math.floor(s.z / BLOCK)}`;
      let p = parts.get(key);
      if (!p) parts.set(key, (p = { at: [], who: [], inks: [], has: [] }));
      const { at, who, inks, has } = p;
      const a = r(), b = r(), top = r();
      at.push(s.x, s.y, s.z, s.face + (r() - 0.5) * 0.35);
      who.push(r(), s.shade * (0.86 + 0.28 * r()), 0.05 + r() * 0.95, s.away ? 1 : 0);
      inks.push(top < 0.44 ? -1 : top < 0.56 ? -2 : pick(PLAIN), pick(LEGS), r() < 0.55 ? -1 : r() < 0.4 ? -2 : hex("#22262A"), pick(SKIN));
      has.push((a < 0.4 ? FAN.cap : a < 0.5 ? FAN.beanie : a < 0.72 ? FAN.long : a < 0.95 ? FAN.short : 0) | (b < 0.05 ? FAN.finger : b < 0.17 ? FAN.scarf : b < 0.3 ? FAN.cup : 0) | (r() < 0.22 ? FAN.coat : 0) | (b > 0.52 && b < 0.64 ? FAN.umbrella : b > 0.64 && b < 0.9 ? FAN.poncho : 0), pick(HAIR));
    }
    this.all = mixed.length;
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const { at, who, inks, has } of parts.values()) {
      const own = [["iAt", at, 4], ["iWho", who, 4], ["iInk", inks, 4], ["iHas", has, 2]] as const;
      const sets = own.map(([name, data, size]) => [name, new THREE.InstancedBufferAttribute(Float32Array.from(data), size)] as const);
      box.makeEmpty();
      for (let i = 0; i < at.length; i += 4) box.expandByPoint(v.set(at[i], at[i + 1], at[i + 2]));
      // Room for whoever jumps, waves or holds something up.
      box.min.addScalar(-1.2); box.max.add(v.set(1.2, 3, 1.2));
      const round = box.getBoundingSphere(new THREE.Sphere());
      const geos = this.bodies.map((from) => {
        const g = new THREE.InstancedBufferGeometry();
        for (const k of ["position", "normal", "color"]) g.setAttribute(k, from.getAttribute(k));
        g.setIndex(from.index);
        for (const [name, a] of sets) g.setAttribute(name, a);
        g.instanceCount = at.length / 4;
        g.boundingSphere = round;
        return g;
      });
      const mesh = new THREE.Mesh(geos[0], this.mat);
      mesh.name = "fans up close";
      this.mesh.add(mesh);
      this.blocks.push({ mesh, geos, all: at.length / 4, x: round.center.x, y: round.center.y, z: round.center.z, r: round.radius });
    }
  }
  /** Every one of them, some, or none: then the flat ones take the seats back. */
  share(k: number) { for (const b of this.blocks) for (const g of b.geos) g.instanceCount = Math.ceil(b.all * k); this.mesh.visible = k > 0; }
  /** Picks the body for each block. `scale`: how many pixels tall something one metre high is, one metre away. The nearest fan in a block decides for all of it. */
  look(eye: { x: number; y: number; z: number }, scale: number) {
    for (const b of this.blocks) {
      const tall = (1.75 * scale) / Math.max(0.5, Math.hypot(eye.x - b.x, eye.y - b.y, eye.z - b.z) - b.r);
      let k = 0;
      while (tall < FINE[k][1]) k++;
      if (b.mesh.geometry !== b.geos[k]) b.mesh.geometry = b.geos[k];
    }
  }
  dispose() { for (const b of this.blocks) for (const g of b.geos) g.dispose(); for (const g of this.bodies) g.dispose(); this.mat.dispose(); }
}
