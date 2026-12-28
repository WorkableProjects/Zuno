/**
 * The field. Grass, lines, numbers and logos are worked out per pixel instead of being one big picture, so they are sharp
 * from two metres up and calm (no shimmer) from the top row.
 */
import { drawPicture, logoPicture } from "../gmLogoImage";
import { inkOf, MOWS, stadiumOf } from "../gmStadium";
import * as THREE from "three";
import { YARD } from "../sim/physics/units";
import { clamp, mix, readable, rng, smoothstep, type StadiumTeam } from "./look";
import { crestColors, crestOf } from "../gmCrests";
import { canvas, crestLayers, distances, fitText, loadFonts, pack } from "./paint";

const WIDTH = 160 / 3;
/** Room around the field for benches and the walk to the wall, in yards. */
const APRON = 15;
const WEAR_W = 240;
const WEAR_H = 108;
/** Fine enough for a shoe: a texel is about nine centimetres. */
const TRACK_W = 2048;
const TRACK_H = 1138;

export interface TurfOptions {
  home: StadiumTeam;
  /** Whose name is in the far end zone. Leave out to paint the home team at both ends. */
  away?: StadiumTeam;
  seed?: number;
  anisotropy?: number;
}
export interface Situation {
  /** Line of scrimmage and line to gain, as x in metres. No line to gain on goal-to-go. */
  losX: number;
  firstX: number | null;
  /** Way the offense goes: 1 toward the right end zone. */
  dir: 1 | -1;
  /** Where the ball is spotted across the field, z in metres. */
  ballZ: number;
  down: number;
  /** Yards, or "goal". */
  dist: number | "goal";
  playClock?: number | null;
  /** Panel colour, normally the offense's. */
  color: string;
}
export type MarkPlace = "twenties" | "midfield";

/** How worn each spot is late in a season, 0 to 1: the middle between the numbers, and the front of the goal lines. x, z in yards. */
export function wearAt(x: number, z: number): number {
  const across = 1 - smoothstep(4, 15, Math.abs(z - WIDTH / 2));
  const middle = 1 - smoothstep(16, 46, Math.abs(x - 60));
  const goal = Math.max(1 - Math.abs(x - 13) / 7, 1 - Math.abs(x - 107) / 7, 0) * 0.55;
  const bench = Math.max(1 - Math.abs(z + 4) / 2.5, 1 - Math.abs(z - WIDTH - 4) / 2.5, 0) * (1 - smoothstep(18, 28, Math.abs(x - 60))) * 0.6;
  return clamp(across * (0.25 + 0.75 * middle) * (x > 10 && x < 110 ? 1 : 0.3) + across * goal + bench, 0, 1);
}

/** A tile of grass: lightness, height, and which way each blade leans. */
let grass: Uint8Array<ArrayBuffer> | null = null;
function grassTile(anisotropy: number): THREE.DataTexture {
  const n = 512;
  if (grass) return tile(grass, n, anisotropy);
  const r = rng(11);
  const lum = new Float32Array(n * n).fill(0.32);
  const high = new Float32Array(n * n);
  const nx = new Float32Array(n * n);
  const ny = new Float32Array(n * n);
  for (let b = 0; b < 15000; b++) {
    const long = 12 + r() * 26;
    const turn = (r() - 0.5) * 2.4 + (r() < 0.5 ? 0 : Math.PI);
    const bend = (r() - 0.5) * 0.05;
    const light = 0.36 + r() * 0.4;
    const top = 0.35 + (b / 15000) * 0.65;
    let x = r() * n;
    let y = r() * n;
    let a = turn;
    for (let s = 0; s < long; s++) {
      const u = s / long;
      const half = 1.7 * (1 - u * 0.75);
      for (let w = -Math.ceil(half); w <= Math.ceil(half); w++) {
        if (Math.abs(w) > half) continue;
        const px = ((Math.round(x - Math.sin(a) * w) % n) + n) % n;
        const py = ((Math.round(y + Math.cos(a) * w) % n) + n) % n;
        const i = py * n + px;
        lum[i] = light * (0.62 + 0.5 * u) * (w === 0 ? 1.08 : 0.94);
        high[i] = top * (0.4 + 0.6 * u);
        nx[i] = Math.cos(a) * 0.5 - Math.sin(a) * (w / 3);
        ny[i] = Math.sin(a) * 0.5 + Math.cos(a) * (w / 3);
      }
      x += Math.cos(a);
      y += Math.sin(a);
      a += bend;
    }
  }
  let mean = 0;
  for (const v of lum) mean += v / (n * n);
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = clamp((lum[i] / mean) * 128, 0, 255);
    data[i * 4 + 1] = high[i] * 255;
    data[i * 4 + 2] = 128 + nx[i] * 120;
    data[i * 4 + 3] = 128 + ny[i] * 120;
  }
  grass = data;
  return tile(data, n, anisotropy);
}
/** Soft cloudy noise in four different grains, for patches, puddles and drifts. */
let patches: Uint8Array<ArrayBuffer> | null = null;
function patchTile(anisotropy: number): THREE.DataTexture {
  const n = 256;
  if (patches) return tile(patches, n, anisotropy);
  const data = new Uint8Array(n * n * 4);
  for (let c = 0; c < 4; c++) {
    const out = new Float32Array(n * n);
    let total = 0;
    for (let o = 0; o < 5; o++) {
      const cells = 4 << (o + (c === 3 ? 1 : 0));
      const amp = 0.55 ** o;
      total += amp;
      const r = rng(97 + c * 31 + o);
      const grid = Float32Array.from({ length: cells * cells }, r);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const gx = (x / n) * cells;
        const gy = (y / n) * cells;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = smoothstep(0, 1, gx - ix);
        const fy = smoothstep(0, 1, gy - iy);
        const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)];
        out[y * n + x] += amp * mix(mix(at(ix, iy), at(ix + 1, iy), fx), mix(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
      }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + c] = clamp(((out[i] / total - 0.5) * 1.9 + 0.5) * 255, 0, 255);
  }
  patches = data;
  return tile(data, n, anisotropy);
}
function tile(data: Uint8Array<ArrayBuffer>, n: number, anisotropy: number) {
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Block numerals 0 to 5 as strokes, corners cut the way field stencils are. Edges of the middle of the stroke at -1 and 1. */
const NUMERALS: Array<Array<Array<[number, number]>>> = [
  [[[-0.5, 1], [0.5, 1], [1, 0.68], [1, -0.68], [0.5, -1], [-0.5, -1], [-1, -0.68], [-1, 0.68]]],
  [[[-0.62, 0.72], [0.05, 1], [0.05, -1.05]], [[-0.75, -1], [0.85, -1]]],
  [[[-1, 0.42], [-1, 0.68], [-0.5, 1], [0.5, 1], [1, 0.68], [1, 0.3], [-1, -0.62], [-1, -1], [1.3, -1]]],
  [[[-1, 0.5], [-1, 0.68], [-0.5, 1], [0.5, 1], [1, 0.72], [1, 0.32], [0.6, 0.05], [-0.25, 0.05]], [[0.45, 0.05], [1, -0.25], [1, -0.7], [0.5, -1], [-0.5, -1], [-1, -0.68], [-1, -0.48]]],
  [[[0.42, -1.2], [0.42, 1], [-1, -0.42], [1.35, -0.42]]],
  [[[1.1, 1], [-0.9, 1], [-0.9, 0.18], [0.5, 0.18], [1, -0.12], [1, -0.68], [0.5, -1], [-0.5, -1], [-1, -0.7], [-1, -0.5]]],
];

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
};

const HEAD = /* glsl */ `
varying vec3 vField;
uniform sampler2D uGrass, uPatch, uDigits, uNames, uCrest, uMark, uWear, uTrack;
uniform vec3 uGreen, uPaint, uHome, uHome2, uAway, uAway2, uNumEdge, uMain, uTwo, uCrestTwo, uCrestOne, uCrestDark, uLineA, uLineB;
uniform float uGrit;
uniform vec4 uState; // wet, snow, mow style, rain
uniform vec4 uLook; // mowing, size of the crest, colour of the end zones on (1) or grass (0)
uniform vec3 uZone, uZone2;
uniform vec3 uMarkOn; // twenties, midfield, end zone style
uniform sampler2D uSit;
uniform vec4 uSitAt; // line of scrimmage, middle of the panel, way the offense goes, shown
uniform vec2 uMarks; // line of scrimmage, line to gain, yards from the left end line (-99 = off)
uniform float uTime;
uniform vec3 uBreeze; // the wind over the grass, and how much of it shows
uniform vec3 uSun; // the way to it, or nothing when the stands throw no shade
uniform vec4 uStand; // near wall: how far across and how high, right wall: how far along and how high; metres
uniform float uLamps; // how much of the light is the floodlights
uniform vec3 uShade; // strength, and which way the clouds go
float g_rough, g_wear, g_snow, g_puddle, g_shine;
vec3 g_normal;
// Share of a pixel (size f, at x) covered by a stripe from a to b. Exact at any distance, so nothing shimmers.
float band(float x, float a, float b, float f) { return clamp((min(x + f * .5, b) - max(x - f * .5, a)) / f, 0., 1.); }
float sweep(float x, float p, float w) { return floor(x / p) * w + clamp(mod(x, p), 0., w); }
float ticks(float x, float p, float w, float f) { x += w * .5; return (sweep(x + f * .5, p, w) - sweep(x - f * .5, p, w)) / f; }
// How far inside a painted shape. Nothing is painted where the drawing is empty, however blurred it gets far away.
float edge(float d, float at, float soft) { return clamp((d - at) / soft + .5, 0., 1.) * clamp(d * 14. - .3, 0., 1.); }
float blur(float d, float least) { return clamp(fwidth(d) * 1.1, least, 1.4); }
vec4 cell(sampler2D t, vec2 uv, vec2 dx, vec2 dy) {
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
  return textureGrad(t, uv, dx, dy);
}
/**
 * How deep the snow lies, about 0 to 1.3. Drifts a few yards long, lumps, crumbs; less where men have run; and
 * the lines dug free with shovels, so the edges wander and what came off lies in a low bank on both sides.
 */
float snowAt(vec2 p, float big, float mid, float dug, out float trod) {
  float fine = texture2D(uPatch, p * .43 + .17).b, crumb = texture2D(uPatch, p * 1.7).g;
  float d = uState.y * 1.02 + (big - .5) * .62 + (mid - .5) * .42 + (fine - .5) * .2 + (crumb - .5) * .1;
  trod = texture2D(uTrack, vec2((p.x + 15.) / 150., (p.y + 15.) / 83.3333)).r;
  // A single step only presses it down. Where many have been, it is gone.
  d -= trod * (.42 + .34 * fine) * (1.3 - uState.y * .5);
  // The crew's shovels: two feet or so round every line, never the same twice.
  float off = abs(mod(p.x + 2.5, 5.) - 2.5) - (mid - .5) * .34 - (fine - .5) * .3, wide = .16 + .2 * big, in_ = step(-.6, p.y) * step(p.y, 53.9) * step(-1., p.x) * step(p.x, 121.);
  float line = (1. - smoothstep(wide - .1, wide + .3, off)) * in_, side = min(abs(p.y + .4), abs(p.y - 53.73)) - (fine - .5) * .5;
  line = max(line, 1. - smoothstep(.35, .75, side));
  line = max(line, smoothstep(.4, .72, dug + (fine - .5) * .55 + (crumb - .5) * .2));
  float bank = smoothstep(wide + .05, wide + .32, off) * (1. - smoothstep(wide + .4, wide + .95, off)) * in_;
  // They never get all of it.
  line *= mix(1., .8, smoothstep(.72, 1., uState.y));
  return d + bank * (.04 + .16 * mid) - line * (.62 + .66 * mid + .3 * (.5 - crumb)) ;
}
void fieldPaint(inout vec3 col, vec2 p, vec3 view) {
  vec2 dx = dFdx(p), dy = dFdy(p);
  vec2 f = max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), vec2(1e-4));
  float px = max(f.x, f.y);
  const float W = 53.3333;

  // Grass: two scales of blades turned against each other, then patches a few yards wide.
  vec4 g1 = texture2D(uGrass, p * 1.05);
  vec4 g2 = texture2D(uGrass, mat2(.8, -.6, .6, .8) * p * .31);
  vec4 n1 = texture2D(uPatch, p * .021);
  vec4 n2 = texture2D(uPatch, mat2(.6, .8, -.8, .6) * p * .13);
  float blades = (g1.r * .72 + g2.r * .28) * 2.;
  float high = g1.g * .7 + g2.g * .3;
  float inside = band(p.x, 0., 120., f.x) * band(p.y, 0., W, f.y);
  float mow = clamp(sin(p.x * .6283185) / (f.x * .7 + .035), -1., 1.) * clamp(2.2 - f.x * .8, 0., 1.);
  // The groundskeeper's own pattern.
  float mowSoft = max(f.x, f.y) * .7 + .035, mowFar = clamp(2.2 - f.x * .8, 0., 1.);
  vec2 mid = p - vec2(60., W * .5);
  if (uLook.x > 7.5) mow = clamp(sin((p.x + p.y) * .444) / mowSoft, -1., 1.) * clamp(sin((p.x - p.y) * .444) / mowSoft, -1., 1.) * mowFar;
  else if (uLook.x > 6.5) mow = clamp(sin(atan(mid.y, mid.x) * 12.) * length(mid) * .35 / mowSoft, -1., 1.) * mowFar;
  else if (uLook.x > 5.5) mow = clamp(sin(length(mid) * .5236) / mowSoft, -1., 1.) * mowFar;
  else if (uLook.x > 4.5) mow = 0.;
  else if (uLook.x > 3.5) mow = clamp(sin(p.x * .6283185 + sin(p.y * .24) * 1.5) / mowSoft, -1., 1.) * mowFar;
  else if (uLook.x > 2.5) mow = clamp(sin((p.x + p.y) * .444) / mowSoft, -1., 1.) * mowFar;
  else if (uLook.x > 1.5) mow *= clamp(sin(p.y * 3.14159 / 5.3333) / (f.y * .7 + .035), -1., 1.);
  else if (uLook.x > .5) mow = clamp(sin(p.x * .31415927) / (f.x * .7 + .035), -1., 1.) * mowFar;
  // Mown grass looks lighter when it leans away from you, so the stripes swap as the camera goes round.
  mow *= .17 + .09 * abs(view.x);
  vec3 grass = uGreen * (.42 + .58 * blades) * (1. + mow * inside) * (.88 + .24 * n1.r) * (.94 + .12 * n2.g);
  grass = mix(grass, grass * vec3(1.16, 1.04, .82), .35 * n1.g);
  grass *= mix(.86, 1., inside);
  // Across the whole field: thirsty and olive where the sun gets to it, deep green where it does not. A camera high up sees this and nothing smaller.
  float sunned = texture2D(uPatch, p * .0083 + .31).r * .62 + texture2D(uPatch, p * .021 + .7).g * .38;
  // Only a hint of colour, and never lighter or darker: brightness that wanders over the grass looks like the shadow of something.
  vec3 hue = mix(vec3(.97, 1.01, 1.01), vec3(1.05, .995, .92), smoothstep(.2, .8, sunned)); grass *= hue / dot(hue, vec3(.3, .6, .1));
  // Blades that lean away show their silver side, the others all their green, and the flatter one looks the more of it.
  float flat_ = 1. - clamp(abs(view.y), 0., 1.); grass = mix(grass, vec3(dot(grass, vec3(.3, .6, .1))) * vec3(1.02, 1.12, 1.08), clamp(mow * 1.1, 0., .16) * (.3 + .7 * flat_)); grass *= 1. + .1 * clamp(-mow, 0., .3) * vec3(-.6, .9, -.8);
  // Cut stems and dry tips among the green, and a tone that changes over a few yards.
  grass = mix(grass, vec3(.34, .31, .17) * (.4 + .8 * blades), .2 * smoothstep(.52, .86, g2.g * .6 + n2.b * .5));

  g_wear = texture2D(uWear, vec2((p.x + 15.) / 150., (p.y + 15.) / 83.3333)).r;
  float bare = smoothstep(.25, 1.05, g_wear * (.72 + .5 * n2.r) + (.5 - high) * .45);
  vec3 dry = mix(vec3(.17, .145, .07), vec3(.13, .092, .052), n2.b) * (.55 + .5 * blades);
  grass = mix(grass, grass * vec3(1.22, 1.06, .72), g_wear * .5);
  col = mix(grass, dry, bare * .72);

  vec3 ground = col;

  // Everything painted white.
  float lines = ticks(p.x - 10., 5., .111, f.x) * band(p.x, 9.8, 110.2, f.x);
  lines = max(lines, max(band(p.x, 9.89, 10.11, f.x), band(p.x, 109.89, 110.11, f.x)));
  float hash = uLook.w > 1.5 ? 17.777 : uLook.w > .5 ? 20. : 23.58;
  float ys = band(p.y, .4, 1.07, f.y) + band(p.y, W - 1.07, W - .4, f.y) + band(p.y, hash - .67, hash, f.y) + band(p.y, W - hash, W - hash + .67, f.y);
  lines = max(lines, ticks(p.x - 10., 1., .111, f.x) * band(p.x, 10.5, 109.5, f.x) * ys);
  float cross5 = ticks(p.x - 10., 5., .67, f.x) * band(p.x, 14.5, 105.5, f.x) * (band(p.y, hash - .055, hash + .055, f.y) + band(p.y, W - hash - .055, W - hash + .055, f.y));
  lines = max(lines, cross5);
  lines = max(lines, band(p.x, 11.95, 12.06, f.x) * band(p.y, W * .5 - .5, W * .5 + .5, f.y));
  lines = max(lines, band(p.x, 107.94, 108.05, f.x) * band(p.y, W * .5 - .5, W * .5 + .5, f.y));
  lines *= band(p.y, -.2, W + .2, f.y);

  // End zones.
  float zoneA = band(p.x, .0, 9.89, f.x) * band(p.y, 0., W, f.y), zoneB = band(p.x, 110.11, 120., f.x) * band(p.y, 0., W, f.y);
  if (zoneA + zoneB > 0.) {
    bool far = p.x > 60.;
    vec2 at = far ? vec2(p.y / W, (120. - p.x) / 10.) : vec2(1. - p.y / W, p.x / 10.);
    vec2 s = far ? vec2(1. / W, -.1) : vec2(-1. / W, .1);
    vec4 n = cell(uNames, at, dx.yx * s, dy.yx * s);
    float d = far ? n.g : n.r;
    float soft = blur(d, .05);
    vec3 a = far ? uAway : uZone, b = far ? uAway2 : uZone2;
    vec2 q = vec2(p.y, far ? p.x - 110. : p.x);
    vec3 c = a;
    if (uMarkOn.z > 6.5) c = mix(a, b, step(W * .5, q.x));
    else if (uMarkOn.z > 5.5) c = mix(a, mix(a, b, .45), abs(ticks(q.x + q.y, 5., 2.5, f.x + f.y) - ticks(q.x - q.y + 60., 5., 2.5, f.x + f.y)));
    else if (uMarkOn.z > 4.5) c = mix(a, mix(a, b, .4), ticks(q.y, 3.333, 1.667, f.x));
    else if (uMarkOn.z > 3.5) c = mix(a, b, smoothstep(0., 1., q.y / 10. + sin(q.x * .6) * .05) * .7);
    else if (uMarkOn.z > 2.5) c = mix(a, mix(a, b, .5), abs(ticks(q.x, 5., 2.5, f.y) - ticks(q.y, 5., 2.5, f.x)));
    else if (uMarkOn.z > 1.5) c = mix(a, mix(a, b, .16), ticks(q.x + q.y, 4., 2., f.x + f.y));
    else if (uMarkOn.z > .5) {
      float in1 = band(q.x, .9, W - .9, f.y) * band(q.y, .9, 9.1, f.x), in2 = band(q.x, 1.25, W - 1.25, f.y) * band(q.y, 1.25, 8.75, f.x);
      c = mix(a, b, in1 - in2);
    }
    c = mix(c, uPaint, edge(d, .27, soft));
    c = mix(c, a * .45, edge(d, .37, soft));
    c = mix(c, b, edge(d, .5, soft));
    if (uLook.z < .5) c = mix(col / (.62 + .38 * blades), uPaint, edge(d, .27, soft));
    float cover = (zoneA + zoneB) * mix(.95, .62, bare) * (.86 + .2 * high);
    col = mix(col, c * (.62 + .38 * blades), clamp(cover, 0., 1.));
  }

  // Numbers and the arrows toward the nearer goal line.
  float number = 0., rim = 0., plot = 0., loose = 0.;
  float ten = floor(p.x / 10. + .5);
  if (ten > 1.5 && ten < 10.5) {
    bool top = p.y < W * .5;
    vec2 q = vec2(p.x - ten * 10., (W - 13.) - p.y);
    vec2 dir = vec2(1., -1.);
    if (top) { q = vec2(-q.x, p.y - 13.); dir = -dir; }
    if (abs(q.y) < 1.4 && abs(q.x) < 3.6) {
      plot = smoothstep(1.4, 1.1, abs(q.y)) * smoothstep(2.3, 2., abs(q.x));
      loose = clamp(1.55 - length(max(abs(q) - vec2(1.35, .55), 0.)) * 1.35, 0., 1.);
      float n = ten < 6.5 ? ten - 1. : 11. - ten;
      float side = q.x < 0. ? -1. : 1.;
      vec2 uv = vec2((q.x - side * 1.12) / 1.7 + .5, .5 - q.y / 2.5);
      float which = side < 0. ? n : 0.;
      vec2 k = vec2(dir.x / 1.7 / 6., -dir.y / 2.5);
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
        float d = textureGrad(uDigits, vec2((uv.x + which) / 6., uv.y), dx * k, dy * k).r;
        float soft = blur(d, .06);
        number = edge(d, .5, soft);
        rim = edge(d, .32, soft);
      }
      if (abs(ten - 6.) > .5) {
        float toGoal = (ten < 6. ? -1. : 1.) * (top ? -1. : 1.);
        vec2 r = vec2(q.x * toGoal - 2.15, q.y - .45);
        float w = .3 * (1. - r.x / 1.);
        number = max(number, clamp((w - abs(r.y)) / px + .5, 0., 1.) * band(r.x, 0., 1., px));
      }
    }
  }

  // Border, coaches' box and bench area outside the lines.
  vec2 o = max(vec2(-p.x, -p.y), p - vec2(120., W));
  float out1 = max(o.x, o.y);
  float border = band(out1, 0., 2., px);
  float bench = smoothstep(32.5, 32.5 + px, p.x) * (1. - smoothstep(87.5 - px, 87.5, p.x));
  float box = bench * band(o.y, 4., 4.11, f.y) + band(o.y, 4., 9., f.y) * (band(p.x, 32.4, 32.6, f.x) + band(p.x, 87.4, 87.6, f.x));
  float restrain = band(out1, 3.9, 4.02, px) * ticks(p.x + p.y, 1., .5, f.x + f.y);
  col = mix(col, mix(col, uHome * (.55 + .45 * blades), .8), bench * band(o.y, 4.11, 9., f.y));

  float white = max(max(lines, number), max(border, box));
  float hold = mix(1., .5, bare) * (.8 + .3 * high);
  col = mix(col, uNumEdge * (.6 + .4 * blades), clamp(rim * (1. - number) * hold * .9, 0., 1.) * step(0., uNumEdge.r));
  col = mix(col, vec3(.8, .6, .05), restrain * (1. - bench * .999) * .7);
  // Paint has soft edges where the spray went over the stencil, lies thicker in the middle of a line, and crumbs from below come up through it.
  float crumbs = 0., nigh = clamp(1.5 - px * 9., 0., 1.);
  if (nigh > 0. && white + g_wear > .12) crumbs = smoothstep(.8, .93, textureLod(uPatch, p * 5.3, 0.).g * .6 + textureLod(uPatch, p * 11.7, 0.).r * .4) * nigh;
  float mist_ = clamp(white, 0., 1.) * (1. - clamp(white, 0., 1.)) * 1.4 * clamp(1.4 - px * 3., 0., 1.);
  col = mix(col, uPaint * (.72 + .28 * blades) * (1. + .06 * (n2.r - .5)), clamp(white * hold + mist_ * .25 * n1.g, 0., 1.));
  col *= 1. - .62 * crumbs * (.35 + .65 * clamp(white + g_wear, 0., 1.));
  // Round the edge of it, against the wall, it is dark and damp, with a grate every few yards to take the water away.
  float rimmed = smoothstep(9.2, 13.5, out1), grate = band(out1, 10.3, 10.75, px) * step(.5, fract((p.x + p.y) * 2.4)) * step(.62, fract((p.x + p.y) / 9.)) * clamp(1.6 - px * 4., 0., 1.);
  col *= (1. - .42 * rimmed) * (1. - .75 * grate);

  // A high school field lies inside a running track: worn red, six lanes, round the corners.
  if (uLook.w > 1.5) {
    vec2 c = abs(p - vec2(60., W * .5)) - vec2(60. - 14., W * .5 - 14.);
    float ring = length(max(c, 0.)) + min(max(c.x, c.y), 0.) - 14., lane = ring - 9.6, on = band(lane, 0., 5.2, px);
    vec3 red = vec3(.33, .1, .07) * (.8 + .3 * n1.r + .16 * n2.g) * (.94 + .1 * blades);
    red = mix(red, vec3(.62, .58, .54), max(ticks(lane, .8667, .07, px) * band(lane, -.05, 5.25, px), band(lane, -.06, .06, px)) * .8);
    col = mix(col, red, on);
  }

  // Midfield crest, or a holiday or title mark in its place.
  vec2 m = (p - vec2(60., W * .5)) / 20. / (uMarkOn.y > .5 ? 1. : uLook.y);
  if (max(abs(m.x), abs(m.y)) < .5) {
    if (uMarkOn.y > .5) {
      vec4 k = cell(uMark, m + .5, dx / (20. * uLook.y), dy / (20. * uLook.y));
      col = mix(col, mix(ground, k.rgb * (.66 + .34 * blades), hold), k.a);
    } else {
      vec4 k = cell(uCrest, m + .5, dx / 20., dy / 20.);
      if (uCrestDark.r < -1.5) {
        // A picture: its own colours, worked into the grass.
        col = mix(col, mix(ground, k.rgb * (.7 + .4 * blades), hold), k.a);
      } else {
      float soft = blur(k.r, .04);
      vec3 c;
      if (uCrestDark.r < 0.) {
        c = mix(uPaint, uTwo, edge(k.r, .32, soft));
        c = mix(c, uCrestOne, edge(k.r, .72, soft));
        c = mix(c, uTwo, edge(k.g, .5, blur(k.g, .04)));
      } else {
        c = mix(uCrestOne, uCrestTwo, edge(k.g, .5, blur(k.g, .04)));
        c = mix(c, uPaint, edge(k.b, .5, blur(k.b, .04)));
        c = mix(c, uCrestDark, edge(k.a, .5, blur(k.a, .04)));
        c = mix(uPaint, c, edge(k.r, .5, soft));
      }
      col = mix(col, mix(ground, c * (.66 + .34 * blades), hold), edge(k.r, .16, soft));
      }
    }
  }
  if (uMarkOn.x > .5) {
    vec2 k = (vec2(abs(p.x - 60.) - 25., p.y - W * .5)) / 7.;
    if (max(abs(k.x), abs(k.y)) < .5) {
      vec4 t = cell(uMark, vec2((p.x - 60. - sign(p.x - 60.) * 25.) / 7., k.y) + .5, dx / 7., dy / 7.);
      col = mix(col, t.rgb * (.66 + .34 * blades), t.a * hold);
    }
  }

  // Wet: darker and shinier, with water standing in the low spots.
  float wet = uState.x;
  // Where they have run in the wet it is mud, and the water stands in their tracks.
  float mud = 0.;
  if (wet > .25 && uState.y < .05) {
    float ran = texture2D(uTrack, vec2((p.x + 15.) / 150., (p.y + 15.) / 83.3333)).r;
    mud = smoothstep(.12, .85, ran + (n1.a - .5) * .3) * smoothstep(.25, .7, wet);
    col = mix(col, vec3(.075, .047, .026) * (.75 + .6 * n2.r), mud * .72);
  }
  g_puddle = wet * smoothstep(.62 - wet * .27 - mud * .1, .74 - wet * .2 - mud * .1, n1.b * .7 + n2.a * .3) * (1. - high * .35);
  col *= mix(1., .54, wet) * mix(1., .72, g_puddle);
  g_rough = mix(.92, .4, wet);
  g_rough = mix(g_rough, .17, g_puddle);

  // Blown dust lies on it in streaks, and thickest where nobody has run.
  if (uGrit > .01) {
    vec2 to = normalize(uBreeze.xy + 1e-4); vec2 q = vec2(dot(p, to) * .02, dot(p, vec2(-to.y, to.x)) * .11);
    float film = uGrit * smoothstep(.12, .8, texture2D(uPatch, q * vec2(3., 4.)).r * .3 + texture2D(uPatch, q * 11.).g * .25 + n1.g * .2 + n2.b * .25 + uGrit * .14) * (1. - high * .5);
    col = mix(col, vec3(.4, .27, .145) * (.8 + .4 * n2.g), film * .74); g_rough = mix(g_rough, .98, film);
  }

  // Snow fills from the ground up. The crew keeps the lines and numbers swept, so the field can always be read.
  g_snow = 0.;
  vec3 fresh = vec3(.7), snowUp = vec3(0., 1., 0.);
  if (uState.y > .001) {
    float trod, deep = snowAt(p, n1.a, n2.r, max(loose, border * .5), trod);
    // Which way it slopes, from the pixels next to this one: nothing has to be looked up twice.
    float across = dFdx(deep), down = dFdy(deep), area = dx.x * dy.y - dx.y * dy.x;
    vec2 rise = abs(area) > 1e-9 ? vec2(across * dy.y - down * dx.y, down * dx.x - across * dy.x) / area : vec2(0.);
    rise *= min(1., 2.5 / max(length(rise), .01));
    snowUp = normalize(vec3(-rise.x * .36, 1., -rise.y * .36));
    // Tips of grass come through where it is thin.
    // A little of it dusts the tips of the grass everywhere, long before it lies closed.
    float tips = high * clamp(1.4 - px * 4., .25, 1.), thin = 1. - smoothstep(.25, .6, uState.y);
    g_snow = smoothstep(.2 - thin * .3, .46 + thin * .3, deep - tips * .3);
    g_snow = max(g_snow, clamp(uState.y * 2.4, 0., 1.) * (.16 + .34 * smoothstep(.35, .75, high + (n2.b - .5) * .5)) * smoothstep(-.35, .15, deep));
    // Under a white sky the light is everywhere, so the shape shows in color: blue in the hollows and behind the drifts, warm on top.
    float lit = clamp(.56 + dot(rise, vec2(-.24, -.17)) * clamp(1.3 - px * 2.5, .3, 1.) * mix(.34, .7, smoothstep(.01, .05, px)) + (deep - .8) * .34 + (n1.r - .5) * .3, 0., 1.);
    fresh = mix(vec3(.44, .51, .61), vec3(.8, .83, .86), lit) * (.95 + .07 * blades);
    // A shoe leaves a hole, and a hole is full of shadow.
    // Its near wall is dark and its far wall catches the light; snow pushed out of it lies in a rim and in crumbs round it.
    float torn = trod + (texture2D(uPatch, p * 2.3).b - .5) * .3 * smoothstep(.03, .2, trod) * (1. - smoothstep(.75, 1., trod)), hole = smoothstep(.2, .46, torn), rim = smoothstep(.04, .16, torn) * (1. - hole);
    float over = texture2D(uTrack, vec2((p.x + 15.075) / 150., (p.y + 15.055) / 83.3333)).r - texture2D(uTrack, vec2((p.x + 14.925) / 150., (p.y + 14.945) / 83.3333)).r;
    float side_ = clamp(over * 1.5, -1., 1.) * clamp(1.4 - px * 4., 0., 1.);
    fresh *= mix(vec3(1.), vec3(.66, .72, .82), hole * .8) * (1. + side_ * .42);
    fresh = min(fresh + rim * .07, vec3(.92, .94, .97));
    // Thin snow is wet and lets the ground through.
    fresh = mix(fresh * vec3(.8, .86, .84), fresh, smoothstep(.3, .75, deep));
  }
  // Crystals catch the light one after another as you go past.
  if (g_snow > .3 && px < .03) { vec2 k = floor(p * 38.); float h = fract(sin(dot(k, vec2(12.9898, 78.233))) * 43758.5453); fresh += vec3(.9, .95, 1.) * smoothstep(.93, 1., fract(h * 9. + dot(cameraPosition.xz, vec2(.31, .47)) + dot(p, vec2(.13, .21)))) * step(.8, h) * smoothstep(.34, .1, length(fract(p * 38.) - .5)) * (1. - px / .03); }
  col = mix(col, fresh, g_snow * .97);
  g_rough = mix(g_rough, .8, g_snow);
  // Standing water between the blades catches the sky in a thousand small mirrors that go out and light up again.
  if (wet > .2 && g_snow < .5 && px < .12) {
    vec2 q = p * vec2(26., 40.); vec2 k = floor(q); float h = fract(sin(dot(k, vec2(12.9898, 78.233))) * 43758.5453), t = fract(h * 7. + uTime * (.5 + h) + dot(cameraPosition.xz, vec2(.23, .41)));
    float spot = smoothstep(.42, .1, length(fract(q) - .5)) * step(.62, h) * smoothstep(.0, .12, t) * smoothstep(.45, .2, t), low = 1. - clamp(normalize(cameraPosition - vec3(p.x * .9144, 0., p.y * .9144)).y, 0., 1.);
    col += vec3(.62, .66, .66) * spot * wet * (.25 + .75 * low * low) * smoothstep(.36, .62, n2.r * .5 + n1.b * .5) * clamp(1. - px * 9., 0., 1.);
  }
  g_shine = mix(mix(mix(.12, .7, wet), 1.1, g_puddle), .5, g_snow);

  // Clouds passing in front of the sun.
  if (uShade.x > 0.) {
    vec2 q = p * .011 - uShade.yz * uTime;
    float c = texture2D(uPatch, q).r * .65 + texture2D(uPatch, q * 2.3 + .37).b * .35;
    col *= 1. - uShade.x * .4 * smoothstep(.42, .62, c);
  }

  // Television lines: drawn on the grass, under the players.
  float on = band(p.y, 0., W, f.y);
  col = mix(col, uLineA * (.75 + .25 * blades), band(p.x, uMarks.x - .11, uMarks.x + .11, f.x) * on * .92);
  col = mix(col, uLineB * (.75 + .25 * blades), band(p.x, uMarks.y - .13, uMarks.y + .13, f.x) * on * .95);

  // Down, distance and play clock, lying on the grass beside the ball.
  if (uSitAt.w > .5) {
    vec2 q = vec2((p.y - uSitAt.y) * uSitAt.z, (p.x - uSitAt.x) * uSitAt.z);
    q.x -= (q.y + 1.3) * .28;
    vec2 g = vec2(uSitAt.z / 6.4, -uSitAt.z / 2.1);
    vec2 shear = vec2(-.28 * uSitAt.z / 6.4, 0.);
    vec4 t = cell(uSit, vec2(q.x / 6.4 + .5, -(q.y + .25) / 2.1), dx.yx * g + dx.x * shear, dy.yx * g + dy.x * shear);
    col = mix(col, t.rgb * (.86 + .14 * blades), t.a * .94);
    g_snow *= 1. - t.a;
    g_puddle *= 1. - t.a;
    g_shine *= 1. - t.a * .85;
  }

  vec2 lean = (g1.ba - .5) * 1.1 + (g2.ba - .5) * .35;
  // Wind runs over the grass in waves: it lies down as they pass, and the light runs with it.
  if (uBreeze.z > .05) {
    float wave = texture2D(uPatch, p * .022 - uBreeze.xy * uTime * .02).r * .65 + texture2D(uPatch, p * .061 - uBreeze.xy * uTime * .034 + .4).g * .35, gust = smoothstep(.45, .75, wave) * uBreeze.z * (1. - g_snow) * (1. - g_puddle);
    lean += normalize(uBreeze.xy + 1e-4) * gust * .55;
    col *= 1. + gust * .17;
  }
  lean *= (1. - g_puddle * .95) * (1. - wet * .55) * (1. - g_snow * .9);
  lean += snowUp.xz / snowUp.y * g_snow;
  if (uState.w > 0. && px < .17) {
    // Clear rings where water stands; on wet paint, turf and the concrete round it only a shiver.
    float film = max(g_puddle, .3 * uState.x);
    // Rain rings on standing water.
    vec2 c = floor(p * 2.2), l = fract(p * 2.2) - .5;
    float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), age = fract(uTime * 1.3 + h);
    float ring = sin((length(l) - age * .5) * 40.) * exp(-18. * abs(length(l) - age * .45)) * (1. - age);
    lean += normalize(l + 1e-4) * ring * .5 * uState.w * film * clamp(1. - px * 6., 0., 1.);
  }
  g_normal = normalize(vec3(lean.x, 1., lean.y));
}
`;

/** The side of the square of ground that is sown, in metres, and how many tufts stand on it. */
const GRASS = 13, TUFTS = 42_000;
export class Turf {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private u: Record<string, THREE.IUniform>;
  private wear = new Uint8Array(WEAR_W * WEAR_H);
  private tracks = new Uint8Array(TRACK_W * TRACK_H);
  private fresh = 0;
  private refill = 0;
  private trod = false;
  private opts: TurfOptions;
  private gone = false;
  private turn = 0;
  /** Settles when the paint is on the field. */
  ready: Promise<void> = Promise.resolve();

  constructor(opts: TurfOptions) {
    this.opts = opts;
    const an = opts.anisotropy ?? 8;
    const wear = new THREE.DataTexture(this.wear, WEAR_W, WEAR_H, THREE.RedFormat);
    wear.magFilter = wear.minFilter = THREE.LinearFilter;
    const track = new THREE.DataTexture(this.tracks, TRACK_W, TRACK_H, THREE.RedFormat);
    track.magFilter = track.minFilter = THREE.LinearFilter;
    this.u = {
      uGrass: { value: grassTile(an) }, uPatch: { value: patchTile(an) }, uDigits: { value: blank() }, uNames: { value: blank() }, uCrest: { value: blank() },
      uMark: { value: blank() }, uSit: { value: blank() }, uSitAt: { value: new THREE.Vector4() }, uWear: { value: wear }, uTrack: { value: track }, uShade: { value: new THREE.Vector3() }, uBreeze: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uStand: { value: new THREE.Vector4() },
      uGreen: { value: new THREE.Color("#456F42") }, uPaint: { value: new THREE.Color("#DDE0D8") },
      uHome: { value: new THREE.Color() }, uHome2: { value: new THREE.Color() }, uAway: { value: new THREE.Color() }, uAway2: { value: new THREE.Color() },
      uMain: { value: new THREE.Color() }, uCrestTwo: { value: new THREE.Color() }, uCrestOne: { value: new THREE.Color() }, uCrestDark: { value: new THREE.Color() }, uTwo: { value: new THREE.Color() }, uNumEdge: { value: new THREE.Color() },
      uLineA: { value: new THREE.Color("#2F6BFF") }, uLineB: { value: new THREE.Color("#FAD63C") },
      uLamps: { value: 0 }, uGrit: { value: 0 }, uState: { value: new THREE.Vector4(0, 0, 0, 0) }, uMarkOn: { value: new THREE.Vector3(0, 0, 0) }, uLook: { value: new THREE.Vector4(0, 1, 1, 0) }, uZone: { value: new THREE.Color() }, uZone2: { value: new THREE.Color() }, uMarks: { value: new THREE.Vector2(-99, -99) }, uTime: { value: 0 },
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.55 });
    /** The paint, the shine and the light are the same for the ground and for every blade standing on it, so nobody can see where one ends. */
    const paintIt = (s: THREE.WebGLProgramParametersWithUniforms) => {
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\n${HEAD}`)
        .replace("#include <map_fragment>", `fieldPaint(diffuseColor.rgb, vField.xz / ${YARD}, normalize(vField - cameraPosition));`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = g_rough;")
        // Dry grass has no shine of its own.
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          if (uSun.y > 0.) {
            // The shadow picture only reaches a little way round the play. Past its edge the grass works the same shade out by itself.
            float near = 0.;
            #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
              vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
              near = step(0., sc.x) * step(sc.x, 1.) * step(0., sc.y) * step(sc.y, 1.);
            #endif
            float wall = uStand.y - max(0., (uStand.x - vField.z) / uSun.z) * uSun.y, side = uStand.w - max(0., (uStand.z - vField.x) / uSun.x) * uSun.y;
            float lost = max(smoothstep(-.12, .12, wall), smoothstep(-.12, .12, side)) * (1. - near);
            reflectedLight.directDiffuse *= 1. - .8 * lost;
          }
          reflectedLight.directSpecular *= g_shine; reflectedLight.indirectSpecular *= g_shine;
          if (uLamps > .01) {
            // Six banks, three to a side. Each lays a pool of light on the grass, and lies in it again as a shine on the side away from you: a soft sheen when dry, long streaks in the wet.
            vec2 at_ = vField.xz / ${YARD}; vec3 eye_ = normalize(cameraPosition - vField); float pool = 0., glint = 0., tight = mix(14., 260., clamp(1. - g_rough, 0., 1.));
            for (int i = 0; i < 6; i++) {
              float fx = i < 3 ? float(i) : float(i) - 3., sz = i < 3 ? -1. : 1.;
              vec2 to = vec2(17. + fx * 43., 26.67 + sz * 11.) - at_; pool += exp(-dot(to, to) / 330.);
              vec3 lamp = vec3((8. + fx * 52.) * ${YARD}, 34., (26.67 + sz * 62.) * ${YARD}) - vField;
              glint += pow(max(dot(g_normal, normalize(normalize(lamp) + eye_)), 0.), tight);
            }
            float lay = mix(1., .6 + .74 * min(pool, 1.3), uLamps);
            reflectedLight.directDiffuse *= lay; reflectedLight.indirectDiffuse *= mix(1., lay, .5);
            reflectedLight.directSpecular += vec3(.95, .98, 1.) * glint * uLamps * (.12 + .34 * pow(clamp(1. - g_rough, 0., 1.), 2.)) * g_shine;
          }`)
        .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(g_normal, 0.)).xyz);");
    };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vField;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvField = position;");
      paintIt(s);
    };
    const geo = new THREE.PlaneGeometry((120 + APRON * 2) * YARD, (WIDTH + APRON * 2) * YARD);
    geo.rotateX(-Math.PI / 2).translate(60 * YARD, 0, (WIDTH / 2) * YARD);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = "turf";
    // After everything that stands on it: the ground costs the most of all to paint, and whatever is hidden need not be painted.
    this.mesh.renderOrder = 2;
    this.blades = this.sow(paintIt);
    this.mesh.add(this.blades);
    this.setWear(0.25);
    this.setTeams(opts.home, opts.away);
  }

  /**
   * Real grass, close to the camera: tufts that stand on the same few metres of ground, wrapped round as it moves, so the field is
   * covered wherever you look and there are never more of them. One thing to draw. From the stands there is nothing to see of it, and it is off.
   */
  readonly blades: THREE.Mesh;
  private many = 0;
  private lying = 0;
  private readonly blade = { uAt: { value: new THREE.Vector4(0, 0, GRASS, 0) }, uTall: { value: 0 }, uGo: { value: 0 } };
  private sow(paintIt: (s: THREE.WebGLProgramParametersWithUniforms) => void): THREE.Mesh {
    const r = rng(4711), pos: number[] = [], up: number[] = [], base = new Float32Array(TUFTS * 3);
    // Four leaves to a tuft, each a thin triangle leaning its own way.
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + 0.4, x = Math.cos(a), z = Math.sin(a), far = k ? 0.013 + 0.007 * k : 0, wide = 0.0034, tall = [1, 0.8, 0.9, 0.66][k], lean = 0.012 + 0.006 * k;
      pos.push(x * far - z * wide, 0, z * far + x * wide, x * far + z * wide, 0, z * far - x * wide, x * (far + lean), tall, z * (far + lean));
      for (let v = 0; v < 3; v++) up.push(0, 1, 0);
    }
    for (let i = 0; i < TUFTS; i++) base.set([r() * GRASS, r() * GRASS, r()], i * 3);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(up, 3));
    g.setAttribute("aTuft", new THREE.InstancedBufferAttribute(base, 3));
    g.instanceCount = 0;
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, this.blade);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vField; varying float vTip;\nattribute vec3 aTuft; uniform vec4 uAt; uniform float uTall, uGo;").replace("#include <begin_vertex>", `
        vec2 rel = mod(aTuft.xy - uAt.xy, uAt.z) - uAt.z * .5, spot = uAt.xy + rel, yard = spot / ${YARD};
        float in_ = step(-4., yard.x) * step(yard.x, 124.) * step(-1.9, yard.y) * step(yard.y, 55.2), tall = uTall * in_ * (1. - smoothstep(uAt.z * .3, uAt.z * .5, length(rel))) * (.62 + .7 * aTuft.z) * smoothstep(.55, 1.5, distance(vec3(spot.x, .03, spot.y), cameraPosition));
        float turn = aTuft.z * 91.; vec2 c = vec2(cos(turn), sin(turn)), leaf = vec2(position.x * c.x - position.z * c.y, position.x * c.y + position.z * c.x);
        float wave = sin(uGo * 2.3 + spot.x * 1.7 + spot.y * 1.1) + .5 * sin(uGo * 5.1 + aTuft.z * 40.);
        vec3 transformed = vec3(spot.x + leaf.x + position.y * wave * .004, position.y * tall, spot.y + leaf.y + position.y * wave * .003);
        // Out at the rim, and right under the lens, a tuft has no height left: it is not drawn at all.
        if (tall < .0004) transformed = vec3(0., -1e4, 0.);
        vTip = position.y; vField = vec3(spot.x, 0., spot.y);`);
      paintIt(s);
      // Dark where it comes out of the ground, light at the tips where the lamps get to it. Half of what is behind a leaf comes through.
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTip;").replace("float roughnessFactor = g_rough;", "diffuseColor.rgb *= mix(.64, 1.26, vTip); float roughnessFactor = max(.42, g_rough - .2 * vTip);");
    };
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 1;
    mesh.name = "blades";
    return mesh;
  }
  /** How many of them this device may draw. */
  setGrass(q: "high" | "medium" | "low") { this.many = q === "high" ? TUFTS : q === "medium" ? Math.round(TUFTS * 0.45) : 0; }
  /** Where the camera is and where it looks, once a picture. */
  near(eye: THREE.Vector3, aim: THREE.Vector3, fov: number, dt: number) {
    // As seen through this lens: a long one brings the ground closer than it is.
    const dx = aim.x - eye.x, dz = aim.z - eye.z, d = Math.hypot(dx, dz) || 1, seen = Math.hypot(eye.y, Math.min(d, 9)) * Math.tan((fov * Math.PI) / 360), on = this.many > 0 && this.lying < 0.35 && eye.y < 7 && seen < 5;
    this.blades.visible = on;
    if (!on) return;
    const ahead = Math.min(d, GRASS * 0.42);
    this.blade.uAt.value.set(eye.x + (dx / d) * ahead, eye.z + (dz / d) * ahead, GRASS, 0);
    this.blade.uTall.value = 0.046 * (1 - this.lying * 2) * Math.min(1, (5 - seen) / 1.5);
    this.blade.uGo.value = (this.blade.uGo.value + dt) % 600;
    (this.blades.geometry as THREE.InstancedBufferGeometry).instanceCount = this.many;
  }

  /** 0 in the sun, 1 when all there is are the floodlights. */
  setLamps(k: number) { this.u.uLamps.value = k; }

  setTeams(home: StadiumTeam, away?: StadiumTeam) {
    this.opts = { ...this.opts, home, away };
    const far = away ?? home;
    const r = rng((this.opts.seed ?? 1) + 5);
    const look = stadiumOf(home);
    (this.u.uLook.value as THREE.Vector4).set(MOWS.indexOf(look.mow), { crest: 1, huge: 1.5, small: 0.66, none: 0.001 }[look.mid], look.zones === "bare" ? 0 : 1, home.level === "hs" ? 2 : home.level === "college" ? 1 : 0);
    (this.u.uMarkOn.value as THREE.Vector3).z = Math.max(0, ["plain", "frame", "slashes", "checks", "fade", "stripes", "diamonds", "split"].indexOf(look.zones));
    const set = (name: string, c: string) => (this.u[name].value as THREE.Color).set(c);
    const zone = inkOf(look.zoneInk, home.colors), other = zone.toLowerCase() === home.colors[0].toLowerCase() ? home.colors[1] : home.colors[0];
    set("uZone", zone);
    set("uZone2", readable(zone, other));
    set("uGreen", { natural: "#48683E", deep: "#37593A", bright: "#587F42", dry: "#6F7A45", club: "#456F42", own: "#456F42" }[look.grass]);
    if (look.grass === "own") set("uGreen", inkOf(look.turfInk ?? "a", home.colors));
    set("uPaint", look.lineInk ? inkOf(look.lineInk, home.colors) : "#DDE0D8");
    if (look.grass === "club") (this.u.uGreen.value as THREE.Color).set(home.colors[0]).lerp(new THREE.Color("#456F42"), 0.22);
    set("uHome", home.colors[0]);
    set("uHome2", readable(home.colors[0], home.colors[1]));
    set("uAway", far.colors[0]);
    set("uAway2", readable(far.colors[0], far.colors[1]));
    set("uMain", home.colors[0]);
    set("uTwo", readable(home.colors[0], home.colors[1]));
    set("uCrestTwo", crestColors(home.colors, home.logo).secondary);
    set("uCrestOne", crestColors(home.colors, home.logo).primary);
    if (logoPicture(home.logo.image)) (this.u.uCrestDark.value as THREE.Color).setRGB(-2, 0, 0);
    else if (crestOf(home)) set("uCrestDark", crestColors(home.colors, home.logo).dark);
    else (this.u.uCrestDark.value as THREE.Color).setRGB(-1, 0, 0);
    if (r() < 0.5) set("uNumEdge", home.colors[0]);
    else (this.u.uNumEdge.value as THREE.Color).setRGB(-1, 0, 0);
    this.ready = this.letter();
  }

  /** Draws the numbers, names and crest, as soon as the lettering has loaded. */
  private async letter() {
    const turn = ++this.turn;
    await loadFonts();
    if (this.gone || turn !== this.turn) return;
    const an = this.opts.anisotropy ?? 8;
    const { home } = this.opts;
    const away = this.opts.away ?? home;
    const swap = (name: string, t: THREE.Texture) => {
      (this.u[name].value as THREE.Texture).dispose();
      this.u[name].value = t;
    };
    const [dc, dg] = canvas(6 * 136, 200);
    NUMERALS.forEach((strokes, n) => {
      dg.save();
      // 80 pixels a yard: 4 ft wide, 6 ft tall.
      dg.translate(n * 136 + 68, 100);
      dg.lineWidth = 27;
      dg.lineJoin = "miter";
      dg.miterLimit = 3;
      for (const path of strokes) {
        dg.beginPath();
        path.forEach(([x, y], i) => (i ? dg.lineTo(x * 40, -y * 66.5) : dg.moveTo(x * 40, -y * 66.5)));
        if (n === 0) dg.closePath();
        dg.stroke();
      }
      dg.restore();
    });
    swap("uDigits", pack([distances(dc, 10)], dc.width, dc.height, an));
    const font = (["tall", "slab", "block"] as const)[Math.floor(rng((this.opts.seed ?? 1) + 9)() * 3)];
    const words = stadiumOf(home);
    const layers = [home, away].map((t, i) => {
      const [c, g] = canvas(2048, 384);
      const text = (i ? words.wordB : words.wordA) || t.name.toUpperCase();
      fitText(g, text, 1024, 192, Math.min(1760, 600 + text.length * 160), 244, font, 0.06);
      return distances(c, 14);
    });
    swap("uNames", pack(layers, 2048, 384, an));
    const picture = logoPicture(home.logo.image);
    if (picture) {
      const [pc, pg] = canvas(512, 512);
      drawPicture(pg, picture, 256, 256, 460);
      const t = new THREE.CanvasTexture(pc);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = an;
      swap("uCrest", t);
    } else swap("uCrest", pack(crestLayers(home, 512, 14), 512, 512, an));
    this.said = "";
  }

  /** Paints a holiday or championship mark. `midfield` replaces the crest, `twenties` adds one at each 35-yard line. */
  setMark(art: HTMLCanvasElement | null, place: MarkPlace = "twenties") {
    const on = this.u.uMarkOn.value as THREE.Vector3;
    on.x = art && place === "twenties" ? 1 : 0;
    on.y = art && place === "midfield" ? 1 : 0;
    (this.u.uMark.value as THREE.Texture).dispose();
    if (!art) {
      this.u.uMark.value = blank();
      return;
    }
    const t = new THREE.CanvasTexture(art);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.opts.anisotropy ?? 8;
    this.u.uMark.value = t;
  }

  /** Line of scrimmage (blue) and line to gain (yellow), as x in metres. Null hides one. */
  setLines(scrimmage: number | null, gain: number | null) {
    (this.u.uMarks.value as THREE.Vector2).set(scrimmage === null ? -99 : scrimmage / YARD, gain === null ? -99 : gain / YARD);
  }

  /** Both lines and the down-and-distance panel, painted on the grass. Null hides all of it. */
  setSituation(s: Situation | null) {
    const at = this.u.uSitAt.value as THREE.Vector4;
    if (!s) {
      at.w = 0;
      this.said = "";
      this.setLines(null, null);
      return;
    }
    this.setLines(s.losX, s.firstX);
    // On the offense's left. When the ball is too near that sideline it goes on the right instead.
    const ball = s.ballZ / YARD;
    // On a phone held upright the sides are out of view, so it moves in beside the quarterback.
    const off = this.narrow ? 5.4 : 9.2;
    const left = ball - s.dir * off;
    at.set(s.losX / YARD - (this.narrow ? s.dir * 2.6 : 0), left > 4 && left < WIDTH - 4 ? left : ball + s.dir * off, s.dir, 1);
    const words = `${["1ST", "2ND", "3RD", "4TH"][clamp(s.down, 1, 4) - 1]} & ${s.dist === "goal" ? "GOAL" : s.dist < 1 ? "INCHES" : Math.round(s.dist)}`;
    const said = `${words}|${s.playClock}|${s.color}`;
    if (said === this.said) return;
    this.said = said;
    if (!this.panel) {
      this.panel = canvas(640, 210);
      const t = new THREE.CanvasTexture(this.panel[0]);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.opts.anisotropy ?? 8;
      (this.u.uSit.value as THREE.Texture).dispose();
      this.u.uSit.value = t;
    }
    const [, g] = this.panel;
    g.clearRect(0, 0, 640, 210);
    const clock = s.playClock !== null && s.playClock !== undefined;
    g.fillStyle = s.color;
    g.fillRect(4, 4, clock ? 470 : 632, 202);
    g.fillStyle = "rgba(12,15,13,0.28)";
    g.fillRect(4, 172, clock ? 470 : 632, 34);
    g.fillStyle = readable(s.color, "#F2F3EF");
    fitText(g, words, clock ? 239 : 320, 94, clock ? 420 : 560, 112, "tall", 0.02);
    if (clock) {
      const late = s.playClock! <= 5;
      g.fillStyle = late ? "#D6303F" : "#0C0F0D";
      g.fillRect(474, 4, 162, 202);
      g.fillStyle = late ? "#F2F3EF" : "#FAD63C";
      fitText(g, String(Math.max(0, Math.ceil(s.playClock!))).padStart(2, "0"), 555, 104, 118, 118, "tall");
    }
    (this.u.uSit.value as THREE.Texture).needsUpdate = true;
  }
  /** Set by the stage when the picture is taller than wide. */
  narrow = false;
  private said = "";
  private panel: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;

  setWeather(wet: number, snow: number, rain: number, dust = 0, snowing = 0) {
    this.lying = snow;
    this.snowing = snowing;
    this.u.uGrit.value = dust;
    const s = this.u.uState.value as THREE.Vector4;
    s.x = clamp(wet, 0, 1);
    s.y = clamp(snow, 0, 1);
    s.w = clamp(rain, 0, 1);
    if (snow > 0.12) this.morning();
  }

  /** Cloud shadows: how strong, and the wind that moves them. */
  /** The stands that shade the field, the same ones the sun's own shadow knows. Null for none. */
  setStands(sun: readonly number[] | null, wide = 0, high = 0, long = 0, tall = 0) {
    (this.u.uSun.value as THREE.Vector3).set(sun?.[0] ?? 0, sun?.[1] ?? 0, sun?.[2] ?? 0);
    (this.u.uStand.value as THREE.Vector4).set(wide, high, long, tall);
  }
  setSky(shade: number, wind: readonly number[]) {
    (this.u.uBreeze.value as THREE.Vector3).set(wind[0], wind[2], clamp((Math.hypot(wind[0], wind[2]) - 1.2) / 3.4, 0, 1));
    (this.u.uShade.value as THREE.Vector3).set(shade, wind[0] * 0.0022 + 0.0016, wind[2] * 0.0022);
  }
  /** A footprint in the snow. x, z in metres, `way` the direction it points. */
  track(x: number, z: number, force: number, way = 0) { this.press(x, z, 0.17, 0.075, way, 190 * force); this.press(x - Math.cos(way) * 0.15, z - Math.sin(way) * 0.15, 0.075, 0.06, way, 150 * force); }
  /** Something pressed into the snow: a shoe, or a man who has gone down in it. */
  press(x: number, z: number, long: number, wide: number, way: number, deep: number) {
    const per = TRACK_W / 150 / YARD, cx = (x / YARD + APRON) / 150 * TRACK_W, cy = ((z / YARD + APRON) / (WIDTH + 2 * APRON)) * TRACK_H, r = long * per + 1.5, [c, s] = [Math.cos(way), Math.sin(way)];
    for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) {
      if (i < 0 || j < 0 || i >= TRACK_W || j >= TRACK_H) continue;
      const dx = i + 0.5 - cx, dy = j + 0.5 - cy, d = Math.hypot((dx * c + dy * s) / (long * per), (dy * c - dx * s) / Math.max(0.9, wide * per));
      if (d < 1.25) this.tracks[j * TRACK_W + i] = Math.min(255, this.tracks[j * TRACK_W + i] + deep * Math.min(1, (1.25 - d) * 2));
    }
    this.trod = true;
  }
  /** People have been out here for two hours before anybody kicks off: along the benches, and warming up. */
  private morning() {
    if (this.walked) return;
    this.walked = true;
    const r = rng((this.opts.seed ?? 1) + 61), go = (x: number, z: number, steps: number) => {
      let way = r() * 6.283;
      for (let i = 0; i < steps; i++) { way += (r() - 0.5) * 0.7; x += Math.cos(way) * 0.68; z += Math.sin(way) * 0.68; const f = i % 2 ? 0.13 : -0.13; this.track(x - Math.sin(way) * f, z + Math.cos(way) * f, 0.6 + 0.4 * r(), way); }
    };
    for (let i = 0; i < 200; i++) go((24 + r() * 72) * YARD, i % 2 ? -1.6 - r() * 6 : (WIDTH * YARD) + 1.6 + r() * 6, 14 + Math.floor(r() * 16));
    for (let i = 0; i < 46; i++) go((12 + r() * 96) * YARD, (3 + r() * 47) * YARD, 16 + Math.floor(r() * 22));
  }
  private walked = false;
  private snowing = 0;
  private since = 0;
  /** Football that was played while nobody watched leaves its tracks as well: `minutes` of the game so far. */
  played(minutes: number) {
    const gone = minutes - this.since;
    this.since = minutes;
    if (gone < 1.5 || !((this.u.uState.value as THREE.Vector4).y > 0.1 || (this.u.uState.value as THREE.Vector4).x > 0.3)) return;
    const r = rng(Math.round(minutes * 61) + (this.opts.seed ?? 1));
    for (let i = 0; i < Math.min(700, gone * 13); i++) {
      // Most of it is between the hash marks and runs up and down the field.
      let x = (14 + r() * 92) * YARD, z = (26.7 + (r() + r() + r() - 1.5) * 26) * YARD, way = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.3;
      for (let k = 0, n = 6 + Math.floor(r() * 16); k < n; k++) { way += (r() - 0.5) * 0.35; x += Math.cos(way) * 0.95; z += Math.sin(way) * 0.95; const f = k % 2 ? 0.13 : -0.13; this.track(x - Math.sin(way) * f, z + Math.cos(way) * f, 0.7, way); }
      if (r() < 0.35) this.press(x, z, 0.85, 0.36, r() * 6.283, 150);
    }
  }

  /** 0 is a new field, 1 is a muddy December one. */
  setWear(amount: number) {
    for (let j = 0; j < WEAR_H; j++) for (let i = 0; i < WEAR_W; i++) {
      this.wear[j * WEAR_W + i] = 255 * clamp(amount, 0, 1) * wearAt(((i + 0.5) / WEAR_W) * 150 - APRON, ((j + 0.5) / WEAR_H) * (WIDTH + 2 * APRON) - APRON);
    }
    (this.u.uWear.value as THREE.Texture).needsUpdate = true;
  }

  /** Chews up the ground where something happened. x, z in metres. */
  scuff(x: number, z: number, radius = 1.5, amount = 0.08) {
    const cx = ((x / YARD + APRON) / 150) * WEAR_W;
    const cy = ((z / YARD + APRON) / (WIDTH + 2 * APRON)) * WEAR_H;
    const rx = ((radius / YARD) / 150) * WEAR_W;
    for (let j = Math.floor(cy - rx); j <= cy + rx; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
      if (i < 0 || j < 0 || i >= WEAR_W || j >= WEAR_H) continue;
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / rx;
      if (d < 1) this.wear[j * WEAR_W + i] = Math.min(255, this.wear[j * WEAR_W + i] + 255 * amount * (1 - d));
    }
    (this.u.uWear.value as THREE.Texture).needsUpdate = true;
  }

  update(dt: number) {
    this.fresh += dt;
    if (this.fresh > 0.25) {
      // New snow slowly covers the old tracks.
      const state = this.u.uState.value as THREE.Vector4;
      this.refill += this.fresh * (this.snowing * 0.32 + (state.y > 0.05 ? 0.02 : 0));
      this.fresh = 0;
      if (this.refill > 1) {
        this.refill = 0;
        for (let i = 0; i < this.tracks.length; i++) if (this.tracks[i]) { this.tracks[i]--; this.trod = true; }
      }
      if (this.trod) (this.u.uTrack.value as THREE.Texture).needsUpdate = true;
      this.trod = false;
    }
    this.u.uTime.value = ((this.u.uTime.value as number) + dt) % 1000;
  }

  dispose() {
    this.blades.geometry.dispose();
    (this.blades.material as THREE.Material).dispose();
    this.gone = true;
    for (const u of Object.values(this.u)) if (u.value instanceof THREE.Texture) u.value.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
