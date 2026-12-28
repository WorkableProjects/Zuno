/**
 * What each club wears. Thirty-two uniforms designed one at a time: the shell and what is painted on it, the jersey's cut,
 * sleeves, numbers and trousers, at home and on the road. Colours are named by role, so a club that changes its colours keeps
 * its design; a club this game has never heard of gets a design of its own from its letters.
 */
import { hashSeed, mulberry32 } from "../gmRandom";
import { setsOf } from "../nfl/uniforms";

/** a, b: the club's two colours. d, l: the first one darker and lighter. */
export type Role = "a" | "b" | "d" | "l" | "w" | "k" | "s" | "g" | "c";
/** A role, or any colour at all written like #1d4ed8. */
export type Ink = Role | `#${string}`;
export const ROLE_NAMES: ReadonlyArray<readonly [Role, string]> = [["a", "Main"], ["b", "Second"], ["d", "Main, darker"], ["l", "Main, lighter"], ["w", "White"], ["k", "Black"], ["s", "Silver"], ["g", "Gold"], ["c", "Cream"]];
export const SHELLS = ["plain", "stripe", "triple", "wide", "tapered", "wing", "fade", "halves", "slashes", "crown", "band", "scales", "flames", "bolt", "snow", "horns", "tiger", "ramhorn", "vikhorn", "checker", "mohawk", "brow", "camo", "swoosh", "rays"] as const;
export const BODIES = ["plain", "yoke", "sides", "pinstripe", "chest", "loops", "slant", "hem", "fade", "waves", "sash", "split", "chevron", "camo", "bars", "quarters", "speckle", "rays", "sunset"] as const;
export const SLEEVES = ["plain", "two", "three", "wide", "cuff", "zigzag", "checks", "raglan", "five", "ucla", "tiger", "bolt", "horn", "peak", "single", "camo", "arrow", "split", "fade", "stars"] as const;
export const PANTS = ["plain", "one", "two", "three", "tapered", "bolt", "checks", "block", "tiger", "piping", "camo", "fade", "calf", "chevron"] as const;
export const COLLARS = ["vee", "wide", "round", "plain"] as const;
export const WHENS = ["night", "rivals", "playoffs", "home", "never"] as const;
export const DIGITS = ["block", "round", "slant", "stencil", "slab", "sharp"] as const;
type Three = [Ink, Ink, Ink];
export interface Kit { jersey: Three; number: Ink; edge: Ink; pants: Three; socks: Ink }
/** Another uniform in the closet, and when it comes out by itself. */
export interface Alternate { name: string; when: (typeof WHENS)[number]; kit: Kit; shell: Three; paint: (typeof SHELLS)[number] }
export interface Uniform {
  /** Left out, the collar is a V in the second color, the belt a darker stripe color, and the back carries the player's name. */
  collar?: (typeof COLLARS)[number]; collarInk?: Ink; belt?: Ink; back?: "name" | "club" | "none"; /** How heavy the outline of the numbers is, 0 to 2. */ outline?: number;
  alts?: Alternate[];
  shell: Three; paint: (typeof SHELLS)[number]; finish: "matte" | "gloss" | "metal"; mask: Ink;
  body: (typeof BODIES)[number]; sleeve: (typeof SLEEVES)[number]; leg: (typeof PANTS)[number]; digits: (typeof DIGITS)[number];
  home: Kit; away: Kit;
}
type Row = [shell: string, paint: Uniform["paint"], finish: Uniform["finish"], mask: Ink, body: Uniform["body"], sleeve: Uniform["sleeve"], leg: Uniform["leg"], digits: Uniform["digits"], home: string, away: string];
/** jersey(3) number edge pants(3) socks, one letter each. */
const kit = (s: string): Kit => { const c = s.replace(/ /g, "").split("") as Ink[]; return { jersey: [c[0], c[1], c[2]], number: c[3], edge: c[4], pants: [c[5], c[6], c[7]], socks: c[8] }; };

const ROWS: Record<string, Row> = {
  BUF: ["wab", "snow", "matte", "a", "yoke", "two", "two", "block", "a b w  w d  w a b  a", "w a b  a b  a b w  a"],
  MIA: ["wab", "wing", "gloss", "a", "waves", "wide", "tapered", "slant", "a l b  w b  w a b  a", "w l b  a b  a b w  b"],
  NE: ["sad", "triple", "metal", "a", "plain", "three", "three", "slab", "a w s  w s  s a w  a", "w a s  a s  a w s  w"],
  NYE: ["abw", "plain", "matte", "w", "sides", "cuff", "one", "sharp", "a k b  w k  k a b  k", "w a k  a k  a w k  a"],
  BAL: ["kab", "crown", "matte", "b", "yoke", "three", "two", "slab", "a k b  b k  k b a  k", "w a b  a b  a b k  a"],
  CIN: ["akb", "scales", "gloss", "k", "slant", "zigzag", "tapered", "sharp", "a k d  w k  k a w  k", "w a k  k a  w a k  a"],
  CLE: ["bad", "wide", "gloss", "w", "plain", "two", "one", "block", "a b w  w b  w b a  a", "c a b  a b  a b w  b"],
  PIT: ["kbs", "stripe", "gloss", "k", "plain", "three", "two", "stencil", "k b w  b w  b k w  k", "w k b  k b  b k w  b"],
  HOU: ["awb", "horns", "gloss", "b", "loops", "plain", "three", "slab", "b a w  w a  w a b  a", "w a b  a b  b a w  b"],
  IND: ["aws", "slashes", "metal", "s", "sides", "checks", "checks", "slant", "a w l  w l  w a l  a", "w a l  a l  a w l  w"],
  JAX: ["kab", "fade", "metal", "k", "fade", "plain", "tapered", "sharp", "k a b  a b  k a b  a", "w a k  a k  a k b  k"],
  TEN: ["abw", "stripe", "matte", "b", "chest", "wide", "one", "stencil", "a b w  w b  a b w  b", "w b a  a b  w b a  a"],
  DEN: ["bab", "bolt", "matte", "a", "yoke", "zigzag", "bolt", "sharp", "a b w  w b  b a w  b", "w a b  b a  a b w  a"],
  KC: ["bak", "crown", "metal", "a", "plain", "two", "two", "slab", "a b w  b w  w a b  a", "w a b  a b  a b w  b"],
  LV: ["kgs", "wide", "metal", "g", "pinstripe", "cuff", "one", "round", "k g d  g w  k g w  k", "w g k  k g  g k w  k"],
  LAS: ["aba", "wing", "metal", "b", "sash", "plain", "tapered", "round", "a b l  w d  b a w  a", "w a b  a b  a b w  b"],
  DAL: ["sab", "triple", "metal", "s", "plain", "three", "two", "block", "w a s  a s  s a b  a", "a s w  w s  s a w  a"],
  NYK: ["sab", "band", "metal", "b", "chest", "checks", "checks", "slab", "a b s  w b  s a b  b", "w a b  a b  a b s  a"],
  PHI: ["abw", "wing", "matte", "b", "slant", "wide", "one", "round", "a b w  b k  w a b  a", "c a b  a b  a b w  b"],
  WAS: ["aba", "stripe", "gloss", "b", "hem", "three", "three", "block", "a b w  b w  b a w  a", "w a b  a b  a b w  a"],
  CHI: ["dbw", "slashes", "gloss", "b", "waves", "two", "two", "round", "d b w  w b  w d b  b", "w d b  d b  d b w  d"],
  DET: ["sba", "tapered", "metal", "b", "sides", "cuff", "block", "stencil", "a b s  w b  s b a  b", "b a w  w a  s a b  a"],
  GB: ["cab", "stripe", "gloss", "a", "yoke", "checks", "three", "slab", "a c d  c d  c a d  a", "c a d  a d  a c d  c"],
  MIN: ["abd", "fade", "matte", "b", "waves", "zigzag", "bolt", "sharp", "a b l  w b  a b w  a", "w a b  a b  w a b  b"],
  ATL: ["kab", "flames", "matte", "k", "fade", "plain", "tapered", "slant", "a k d  w k  k a w  k", "w a k  a k  k a w  a"],
  CAR: ["abk", "scales", "metal", "k", "sash", "cuff", "tapered", "sharp", "k a b  a w  a k w  k", "w a k  a k  k a w  a"],
  NO: ["bag", "halves", "metal", "a", "loops", "three", "one", "round", "a b w  b w  b a w  a", "w b a  a b  a b w  b"],
  TB: ["dbs", "bolt", "metal", "s", "slant", "wide", "bolt", "stencil", "d s a  w s  s d a  d", "w a s  d a  d s w  a"],
  ARI: ["cab", "horns", "matte", "a", "yoke", "zigzag", "one", "slab", "a c k  c k  c a k  a", "c a k  a k  a c k  k"],
  LAT: ["abk", "bolt", "gloss", "b", "chest", "zigzag", "two", "slant", "a b k  w b  k a b  b", "w b a  a b  a b w  a"],
  SF: ["gak", "triple", "metal", "k", "plain", "three", "three", "slab", "k g w  g w  g k w  k", "w g k  k g  g k w  g"],
  SEA: ["dsa", "tapered", "matte", "s", "hem", "raglan", "block", "stencil", "a s d  w d  s a d  d", "w a s  a s  a s w  s"],
};
const shellOf = (s: string): Three => s.split("") as Three;
const build = (r: Row): Uniform => ({ shell: shellOf(r[0]), paint: r[1], finish: r[2], mask: r[3], body: r[4], sleeve: r[5], leg: r[6], digits: r[7], home: kit(r[8]), away: kit(r[9]) });
export const UNIFORMS: Record<string, Uniform> = Object.fromEntries(Object.entries(ROWS).map(([k, r]) => [k, build(r)]));

/** A design for a club that is not one of the 32, always the same one for the same letters. */
function invent(key: string): Uniform {
  const r = mulberry32(hashSeed("uniform", key));
  const one = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  return build([one(["abw", "wab", "kab", "sab", "bab"]), one(SHELLS), one(["matte", "gloss", "metal"] as const), one(["a", "b", "k", "w"] as const), one(BODIES), one(SLEEVES), one(PANTS), one(DIGITS), one(["a b w  w b  w a b  a", "a k b  w k  k a b  k", "a b d  b w  b a w  a"]), one(["w a b  a b  a b w  a", "w b a  a b  w a b  b"])]);
}
export const uniformOf = (team: { abbr?: string; name?: string; uniform?: Uniform; nfl?: boolean; level?: string }): Uniform => team.uniform ?? (team.level ? invent(`${team.level}${team.abbr}${team.name}`) : undefined) ?? (team.nfl ? { ...setsOf(team.abbr ?? "")[0], away: setsOf(team.abbr ?? "")[1].away } : undefined) ?? UNIFORMS[team.abbr ?? ""] ?? invent(`${team.abbr}${team.name}`);

export const MOST_ALTS = 6;
const inkOk = (v: unknown): v is Ink => typeof v === "string" && (/^[abdlwksgc]$/.test(v) || /^#[0-9a-f]{6}$/i.test(v));
/** Reads a uniform from a save or a file. Null unless every part of it is there and makes sense. */
export function readUniform(v: unknown): Uniform | null {
  const u = v as Uniform | null;
  if (!u || typeof u !== "object") return null;
  const three = (t: unknown) => Array.isArray(t) && t.length === 3 && t.every(inkOk);
  const kitOk = (k: Kit | undefined) => !!k && typeof k === "object" && three(k.jersey) && three(k.pants) && inkOk(k.number) && inkOk(k.edge) && inkOk(k.socks);
  if (!three(u.shell) || !SHELLS.includes(u.paint) || !["matte", "gloss", "metal"].includes(u.finish) || !inkOk(u.mask) || !BODIES.includes(u.body) || !SLEEVES.includes(u.sleeve) || !PANTS.includes(u.leg) || !DIGITS.includes(u.digits) || !kitOk(u.home) || !kitOk(u.away)) return null;
  const k = (x: Kit): Kit => ({ jersey: [...x.jersey], number: x.number, edge: x.edge, pants: [...x.pants], socks: x.socks });
  const more: Partial<Uniform> = {};
  if (COLLARS.includes(u.collar!)) more.collar = u.collar;
  if (inkOk(u.collarInk)) more.collarInk = u.collarInk;
  if (inkOk(u.belt)) more.belt = u.belt;
  if (u.back === "club" || u.back === "none") more.back = u.back;
  if (typeof u.outline === "number" && u.outline >= 0 && u.outline <= 2) more.outline = u.outline;
  if (Array.isArray(u.alts)) { const ok = u.alts.filter((a) => a && typeof a === "object" && typeof a.name === "string" && WHENS.includes(a.when) && kitOk(a.kit) && three(a.shell) && SHELLS.includes(a.paint)).slice(0, MOST_ALTS); if (ok.length) more.alts = ok.map((a) => ({ name: a.name.slice(0, 20), when: a.when, kit: k(a.kit), shell: [...a.shell], paint: a.paint })); }
  return { ...more, shell: [...u.shell], paint: u.paint, finish: u.finish, mask: u.mask, body: u.body, sleeve: u.sleeve, leg: u.leg, digits: u.digits, home: k(u.home), away: k(u.away) };
}

// ---------------------------------------------------------------------------
// Colours

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex: string, to: string, t: number) => { const [p, q] = [rgb(hex), rgb(to)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
export function inkHex(i: Ink, colors: readonly [string, string]): string {
  if (i[0] === "#") return i;
  switch (i) {
    case "a": return colors[0];
    case "b": return colors[1];
    case "d": return mix(colors[0], "#05070a", 0.5);
    case "l": return mix(colors[0], "#ffffff", 0.32);
    case "w": return "#EDEEE9";
    case "k": return "#15171A";
    case "s": return "#A9B0B6";
    case "g": return "#C9A13B";
    default: return "#EFE6CF";
  }
}

// ---------------------------------------------------------------------------
// The paint, worked out for every pixel from where on the uniform it is. No textures, so an edge is sharp at any distance.

export const ZONE = { shell: 20, jersey: 21, pants: 22 } as const;
export const PAINT_VERTEX_HEAD = "attribute vec3 rest;\nattribute float zone;\nvarying vec3 vRest;\nvarying float vZone;\n";
export const PAINT_FRAGMENT_HEAD = /* glsl */ `
varying vec3 vRest;
varying float vZone;
uniform vec3 uShell[3];
uniform vec3 uJersey[3];
uniform vec3 uPants[3];
uniform ivec4 uCut; // shell, body, sleeve, leg
uniform float uGloss;
uniform int uCollar;
uniform vec3 uCollarInk;
uniform vec3 uBelt;
float edge(float a, float x) { float w = max(fwidth(x), 1e-5); return smoothstep(a - w, a + w, x); }
float band(float lo, float hi, float x) { return edge(lo, x) * (1.0 - edge(hi, x)); }
float camo(vec2 q) { float n = sin(q.x + 1.7 * sin(q.y * 0.8 + 1.0)) + sin(q.y * 1.3 + 1.4 * sin(q.x * 0.9)); return n; }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
vec3 shellPaint(vec3 p) {
  vec3 c = uShell[0];
  float x = abs(p.x), y = p.y - 1.61, z = p.z;
  int k = uCut.x;
  if (k == 1) c = mix(c, uShell[1], band(-1.0, 0.019, x));
  else if (k == 2) { c = mix(c, uShell[1], band(-1.0, 0.012, x)); c = mix(c, uShell[2], band(0.02, 0.031, x)); }
  else if (k == 3) { c = mix(c, uShell[2], band(-1.0, 0.037, x)); c = mix(c, uShell[1], band(-1.0, 0.026, x)); }
  else if (k == 4) { float w = mix(0.006, 0.04, clamp((z + 0.16) / 0.32, 0.0, 1.0)); c = mix(c, uShell[2], band(-1.0, w + 0.008, x)); c = mix(c, uShell[1], band(-1.0, w, x)); }
  else if (k == 5) { float t = clamp((0.1 - z) / 0.25, 0.0, 1.0); float mid = 0.045 + 0.075 * t; float feather = 0.05 * t * (0.55 + 0.45 * step(0.5, fract(t * 5.0))); c = mix(c, uShell[1], step(0.045, x) * band(mid - feather, mid + 0.012, y)); }
  else if (k == 6) { c = mix(uShell[1], uShell[0], smoothstep(-0.13, 0.07, z + 0.3 * y)); c = mix(c, uShell[2], band(-1.0, 0.009, x)); }
  else if (k == 7) { c = mix(uShell[1], uShell[0], edge(0.0, p.x)); c = mix(c, uShell[2], band(-1.0, 0.012, x)); }
  else if (k == 8) { float s = z + 0.55 * y; c = mix(c, uShell[1], edge(-0.03, -z - 0.02) * step(0.5, fract(s * 17.0)) * edge(0.03, x)); }
  else if (k == 9) { c = mix(c, uShell[1], edge(0.075, y + 0.12 * z)); c = mix(c, uShell[2], band(0.062, 0.075, y + 0.12 * z)); }
  else if (k == 10) { c = mix(c, uShell[1], 1.0 - edge(-0.045, y)); c = mix(c, uShell[2], band(-0.045, -0.032, y)); c = mix(c, uShell[2], band(-1.0, 0.014, x) * edge(-0.032, y)); }
  else if (k == 11) { vec2 g = vec2(atan(p.x, z) * 6.5, y * 42.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - 0.5; c = mix(c, uShell[1], 0.42 * edge(0.36, length(f + vec2(0.0, 0.12)))); c = mix(c, uShell[1], band(-1.0, 0.014, x)); }
  else if (k == 12) { float a = atan(x, z); float lick = 0.62 + 0.5 * (0.5 + 0.5 * sin(y * 58.0)) + 0.25 * sin(y * 23.0 + 1.0); c = mix(uShell[2], c, edge(lick + 0.18, a)); c = mix(uShell[1], c, edge(lick, a)); }
  else if (k == 13) { float s = y - 0.35 * z - 0.035 * sign(fract(z * 9.0) - 0.5); c = mix(c, uShell[2], band(-0.022, 0.034, s) * edge(0.05, x)); c = mix(c, uShell[1], band(-0.012, 0.024, s) * edge(0.05, x)); }
  else if (k == 14) { vec2 g = vec2(atan(p.x, z) * 9.0, y * 60.0); float r = hash2(floor(g)); float low = smoothstep(0.06, -0.14, y); c = mix(c, uShell[1], step(1.0 - 0.75 * low, r) * (1.0 - edge(0.34, length(fract(g) - 0.5)))); c = mix(c, uShell[1], 1.0 - edge(-0.09, y)); c = mix(c, uShell[2], band(-1.0, 0.012, x)); }
  else if (k == 15) { vec2 q = vec2(z - 0.0, y - 0.03); float r = length(q * vec2(1.0, 1.25)); float curl = r - 0.052 - 0.03 * (atan(q.y, q.x) + 3.14159) / 6.28318; c = mix(c, uShell[2], band(-0.022, 0.022, curl) * edge(0.07, x)); c = mix(c, uShell[1], band(-0.014, 0.014, curl) * edge(0.07, x)); }
  else if (k == 16) { float down = atan(x, max(y + 0.05, 0.002)); float t = fract(z * 15.0 + 0.55 * down + 0.2); float w = 0.62 - 0.3 * down; c = mix(c, uShell[1], step(0.03, w) * band(0.0, max(w, 0.0), t) * edge(0.012 + 0.05 * step(0.5, fract(z * 7.5 + 0.1)), x)); }
  else if (k == 17) { vec2 q = vec2(z + 0.012, y - 0.004); float a = atan(q.y, q.x); float turn = (a < -0.35 ? a + 6.28318 : a) - 0.62; float u = clamp(turn / 5.1, 0.0, 1.0); float r = length(q); float mid = mix(0.083, 0.047, u), half1 = mix(0.03, 0.007, u); float on = step(0.0, turn) * step(turn, 5.1) * edge(0.012, x); c = mix(c, uShell[1], on * band(mid - half1, mid + half1, r)); }
  else if (k == 18) { float u = clamp((0.085 - z) / 0.17, 0.0, 1.0); float mid = 0.002 + 0.02 * u + 0.055 * u * u; float half1 = mix(0.031, 0.002, u * u); float on = step(z, 0.085) * step(-0.085, z) * edge(0.03, x); c = mix(c, uShell[2], on * (1.0 - edge(0.06, u)) * band(mid - 0.036, mid + 0.036, y)); c = mix(c, uShell[1], on * step(0.05, u) * band(mid - half1, mid + half1, y)); }
  else if (k == 19) { float on = step(0.5, fract(floor(z * 34.0) * 0.5 + floor(y * 34.0) * 0.5)); c = mix(c, uShell[1], on * (1.0 - smoothstep(-0.05, 0.02, z))); }
  else if (k == 20) { float w = 0.012 + 0.03 * abs(fract(z * 12.0) - 0.5) * 2.0; c = mix(c, uShell[2], band(-1.0, w + 0.007, x)); c = mix(c, uShell[1], band(-1.0, w, x)); }
  else if (k == 21) { float s = z + 0.35 * y; c = mix(c, uShell[2], edge(0.058, s) * edge(-0.02, y)); c = mix(c, uShell[1], edge(0.07, s) * edge(-0.012, y)); }
  else if (k == 22) { float n = camo(vec2(atan(p.x, z) * 5.0, y * 46.0)); c = mix(c, uShell[1], edge(0.35, n)); c = mix(c, uShell[2], 1.0 - edge(-0.85, n)); }
  else if (k == 23) { float u = clamp((0.09 - z) / 0.2, 0.0, 1.0); float mid = -0.03 + 0.13 * u * u, half1 = mix(0.004, 0.026, u); float on = step(z, 0.09) * edge(0.045, x); c = mix(c, uShell[2], on * band(mid - half1 - 0.007, mid + half1 + 0.007, y)); c = mix(c, uShell[1], on * band(mid - half1, mid + half1, y)); }
  else if (k == 24) { float a = atan(y + 0.05, z + 0.02); c = mix(c, uShell[1], step(0.5, fract(a * 2.4)) * edge(0.05, x) * edge(-0.05, y)); }
  return c;
}
vec3 jerseyPaint(vec3 p) {
  vec3 c = uJersey[0], one = uJersey[1], two = uJersey[2];
  float x = abs(p.x), y = p.y, z = p.z;
  int k = uCut.y;
  float sleeve = edge(0.255, x) * step(1.16, y);
  if (k == 1) { float line = 1.355 - 0.22 * max(0.0, 0.16 - x); c = mix(c, two, edge(line - 0.012, y)); c = mix(c, one, edge(line, y)); }
  else if (k == 2) { float side = edge(0.0, x - 0.15 - 0.9 * abs(z)) * (1.0 - step(1.27, y)); float trim = edge(0.0, x - 0.133 - 0.9 * abs(z)) * (1.0 - step(1.27, y)); c = mix(c, two, trim); c = mix(c, one, side); }
  else if (k == 3) c = mix(c, one, 0.8 * band(0.44, 0.56, fract(p.x * 26.0)) * (1.0 - sleeve));
  else if (k == 4) { c = mix(c, two, band(1.352, 1.392, y) * (1.0 - sleeve)); c = mix(c, one, band(1.359, 1.385, y) * (1.0 - sleeve)); }
  else if (k == 5) { float r = length(vec2((x - 0.255) * 1.25, y - 1.27)); float up = step(1.2, y); c = mix(c, one, band(0.105, 0.125, r) * up); c = mix(c, two, band(0.135, 0.15, r) * up); }
  else if (k == 6) c = mix(c, two, 0.3 * step(0.5, fract((p.x * sign(z + 0.001) + y) * 11.0)) * smoothstep(1.35, 0.95, y));
  else if (k == 7) { c = mix(c, one, 1.0 - edge(0.985, y)); c = mix(c, two, band(0.995, 1.012, y)); }
  else if (k == 8) c = mix(one, c, smoothstep(0.95, 1.24, y));
  else if (k == 9) { float s = y + 0.02 * sin(p.x * 26.0 + z * 9.0); c = mix(c, one, 0.75 * step(0.55, fract(s * 17.0)) * (1.0 - edge(1.07, s))); }
  else if (k == 10) { float s = (y - 1.2) - 0.75 * p.x * sign(z + 0.001); c = mix(c, two, band(-0.055, 0.055, s) * (1.0 - sleeve)); c = mix(c, one, band(-0.04, 0.04, s) * (1.0 - sleeve)); }
  else if (k == 11) c = mix(c, one, edge(0.0, p.x));
  else if (k == 12) { float s = y - 1.12 - 0.5 * x; c = mix(c, one, (band(0.0, 0.035, s) + band(0.105, 0.14, s)) * (1.0 - sleeve)); c = mix(c, two, band(0.052, 0.088, s) * (1.0 - sleeve)); }
  else if (k == 13) { float n = camo(vec2(p.x * 17.0 + sign(z + 0.001) * 3.0, y * 19.0)); c = mix(c, one, edge(0.45, n)); c = mix(c, two, 1.0 - edge(-0.95, n)); }
  else if (k == 14) { float up = edge(1.3, y) * (1.0 - step(0.25, x)); c = mix(c, one, up * (band(0.12, 0.142, x) + band(0.186, 0.208, x))); c = mix(c, two, up * band(0.153, 0.175, x)); }
  else if (k == 15) c = mix(c, one, abs(edge(0.0, p.x) - edge(1.2, y)));
  else if (k == 16) { vec2 g = vec2(p.x * 42.0, y * 42.0); float r = hash2(floor(g) + step(0.0, z) * 7.0); c = mix(c, r > 0.5 ? one : two, step(0.62 + 0.36 * smoothstep(0.95, 1.4, y), r) * (1.0 - edge(0.3, length(fract(g) - 0.5)))); }
  else if (k == 17) { float a = atan(y - 0.92, p.x); c = mix(c, one, 0.85 * step(0.5, fract(a * 3.2)) * (1.0 - sleeve) * (1.0 - edge(1.36, y))); }
  else if (k == 18) { c = mix(c, two, smoothstep(1.28, 1.08, y)); c = mix(c, one, smoothstep(1.12, 0.94, y)); }
  else if (k == 99) c = mix(c, two, step(0.5, fract((x > 0.21 ? x * 1.02 : p.x) * 13.5 + 0.25)));
  int s = uCut.z;
  // u runs out along the sleeve: 0.30 where the cap of the pad begins, 0.39 on the hem.
  float u = 0.30 + (x - 0.255) * 0.78;
  if (s == 1) c = mix(c, one, sleeve * (band(0.318, 0.333, u) + band(0.35, 0.365, u)));
  else if (s == 2) { c = mix(c, two, sleeve * band(0.334, 0.352, u)); c = mix(c, one, sleeve * (band(0.316, 0.33, u) + band(0.356, 0.37, u))); }
  else if (s == 3) { c = mix(c, two, sleeve * band(0.316, 0.374, u)); c = mix(c, one, sleeve * band(0.326, 0.364, u)); }
  else if (s == 4) { c = mix(c, one, sleeve * edge(0.362, u)); c = mix(c, two, sleeve * band(0.35, 0.362, u)); }
  else if (s == 5) { float t = u + 0.014 * (abs(fract(z * 11.0 + 0.25) - 0.5) * 4.0 - 1.0); c = mix(c, one, sleeve * band(0.33, 0.356, t)); }
  else if (s == 6) { float on = step(0.5, fract(floor((u - 0.3) * 52.0) * 0.5 + floor(z * 26.0) * 0.5)); c = mix(c, on > 0.5 ? one : two, sleeve * band(0.3265, 0.3848, u)); }
  else if (s == 7) { float r = x - 0.13 - 0.5 * max(0.0, 1.43 - y); c = mix(c, two, step(1.12, y) * edge(-0.014, r)); c = mix(c, one, step(1.12, y) * edge(0.0, r)); }
  else if (s == 8) { float st = (u - 0.312) / 0.0128; c = mix(c, mod(floor(st), 2.0) < 0.5 ? one : two, sleeve * band(0.0, 5.0, st)); }
  else if (s == 9) { float up = step(1.25, y); c = mix(c, one, up * band(0.198, 0.219, x) * (1.0 - step(0.28, x))); c = mix(c, two, up * band(0.222, 0.231, x)); c = mix(c, one, up * band(0.234, 0.255, x)); }
  else if (s == 10) { float t = fract(y * 17.0 + 3.0 * z * z * 20.0 + 0.1); float w = 0.2 + 3.2 * abs(z + 0.02); c = mix(c, one, edge(0.225, x) * step(1.18, y) * step(x, 0.377) * band(0.0, min(w, 0.62), t)); c = mix(c, one, sleeve * step(0.377, x) * band(0.0, 0.4, fract(z * 16.0))); }
  else if (s == 11) { float t = x - 0.24 + 0.02 * sign(fract(z * 8.0 + 0.25) - 0.5) + 0.12 * z; float up = step(1.24, y); c = mix(c, two, up * band(-0.027, 0.027, t)); c = mix(c, one, up * band(-0.019, 0.019, t)); }
  else if (s == 12) { float big = length(vec2(z + 0.005, y - 1.325)), cut = length(vec2(z - 0.032, y - 1.362)); float on = (1.0 - edge(0.108, big)) * edge(0.075, cut); c = mix(c, two, sleeve * (1.0 - edge(0.116, big)) * edge(0.067, cut)); c = mix(c, one, sleeve * on); }
  else if (s == 13) { float t = u - 0.33 + 0.24 * abs(z); c = mix(c, two, sleeve * edge(0.0, t)); c = mix(c, one, sleeve * edge(0.017, t)); }
  else if (s == 14) c = mix(c, one, sleeve * band(0.326, 0.356, u));
  else if (s == 15) { float n = camo(vec2(z * 30.0, u * 95.0)); c = mix(c, one, sleeve * edge(0.3, n)); c = mix(c, two, sleeve * (1.0 - edge(-0.9, n))); }
  else if (s == 16) { float t = u - 0.31 - 0.3 * abs(z); c = mix(c, one, sleeve * band(0.0, 0.014, t)); c = mix(c, two, sleeve * band(0.022, 0.036, t)); c = mix(c, one, sleeve * band(0.044, 0.058, t)); }
  else if (s == 17) c = mix(c, one, sleeve * edge(0.0, z));
  else if (s == 18) c = mix(c, one, sleeve * smoothstep(0.302, 0.385, u));
  else if (s == 19) { vec2 g = vec2(fract(z * 17.0 + 0.5) - 0.5, (u - 0.345) * 36.0); float a = atan(g.x, g.y); float r = length(g) * (0.72 + 0.28 * cos(a * 5.0)); c = mix(c, one, sleeve * band(0.318, 0.372, u)); c = mix(c, two, sleeve * (1.0 - edge(0.24, r))); }
  // Collar.
  float neck = length(vec2(p.x, z * 0.95));
  float vee = z > 0.0 ? (uCollar == 1 ? 0.115 : uCollar == 0 ? 0.088 : 0.0) * max(0.0, 1.0 - x / (uCollar == 1 ? 0.095 : 0.075)) * smoothstep(0.015, 0.075, z) : 0.0;
  if (uCollar != 3) c = mix(c, uCollarInk, edge(1.444, y + vee) * (1.0 - step(0.15, neck)));
  // Seams: down from the V over the pads, and round the shoulder.
  float seam = band(-0.0011, 0.0011, y - 1.335 + 0.36 * x) * step(0.0, z) * step(x, 0.2) + band(-0.0011, 0.0011, x - 0.232) * step(1.2, y);
  c *= 1.0 - 0.28 * clamp(seam, 0.0, 1.0);
  return c;
}
vec3 pantsPaint(vec3 p) {
  vec3 c = uPants[0];
  float x = abs(p.x), y = p.y;
  float a = atan(p.z, max(0.001, x - (y > 0.86 ? 0.04 : 0.104)));
  float out1 = step(x > 0.12 ? 0.0 : 1.0, 0.5);
  float s = abs(a);
  int k = uCut.w;
  if (k == 1) c = mix(c, uPants[1], out1 * (1.0 - edge(0.2, s)));
  else if (k == 2) c = mix(c, uPants[1], out1 * band(0.09, 0.27, s));
  else if (k == 3) { c = mix(c, uPants[1], out1 * (1.0 - edge(0.36, s))); c = mix(c, uPants[2], out1 * (1.0 - edge(0.13, s))); }
  else if (k == 4) { float w = mix(0.05, 0.62, clamp((y - 0.36) / 0.6, 0.0, 1.0)); c = mix(c, uPants[2], out1 * (1.0 - edge(w + 0.1, s))); c = mix(c, uPants[1], out1 * (1.0 - edge(w, s))); }
  else if (k == 5) { float t = a + 0.2 * sign(fract(y * 6.5) - 0.5); c = mix(c, uPants[2], out1 * (1.0 - edge(0.27, abs(t)))); c = mix(c, uPants[1], out1 * (1.0 - edge(0.18, abs(t)))); }
  else if (k == 6) { float on = step(0.5, fract(floor(y * 26.0) * 0.5 + floor(a * 6.0) * 0.5)); c = mix(c, on > 0.5 ? uPants[1] : uPants[2], out1 * (1.0 - edge(0.33, s))); }
  else if (k == 7) { c = mix(c, uPants[1], out1 * (1.0 - edge(0.72, s))); }
  else if (k == 8) { float t = fract(y * 9.0 + 0.35 * s); c = mix(c, uPants[1], out1 * (1.0 - edge(0.75 * (1.0 - t), s)) * step(0.3, y)); }
  else if (k == 9) c = mix(c, uPants[1], out1 * (band(-0.03, 0.03, a) + band(0.3, 0.35, s)));
  else if (k == 10) { float n = camo(vec2(a * 5.0 + p.x * 9.0, y * 17.0)); c = mix(c, uPants[1], edge(0.45, n)); c = mix(c, uPants[2], 1.0 - edge(-0.95, n)); }
  else if (k == 11) c = mix(c, uPants[1], smoothstep(0.78, 0.44, y));
  else if (k == 12) { c = mix(c, uPants[1], 1.0 - edge(0.6, y)); c = mix(c, uPants[2], band(0.6, 0.62, y)); }
  else if (k == 13) { float t = fract(y * 7.0 + 0.55 * s); c = mix(c, uPants[1], out1 * band(0.0, 0.3, t) * (1.0 - edge(0.42, s))); c = mix(c, uPants[2], out1 * band(0.42, 0.62, t) * (1.0 - edge(0.42, s))); }
  // Belt.
  c = mix(c, uBelt, band(0.968, 0.996, y));
  return c;
}
`;
/** After the material has read its colour. The colour carried by the corners is then only the shading in the folds. */
export const PAINT_FRAGMENT = /* glsl */ `
if (vZone > 19.5) {
  vec3 paint = vZone < 20.5 ? shellPaint(vRest) : vZone < 21.5 ? jerseyPaint(vRest) : pantsPaint(vRest);
  diffuseColor.rgb = paint * vColor.rgb;
}
`;
export const PAINT_ROUGHNESS = "if (vZone > 19.5 && vZone < 20.5) roughnessFactor = uGloss; else if (vZone > 20.5) roughnessFactor = 0.88;\n";

/** What hangs in every club's closet that has made nothing of its own: only worn when somebody picks it. */
export function closetOf(t: Parameters<typeof uniformOf>[0]): Alternate[] {
  const own = uniformOf(t);
  if (own.alts?.length) return own.alts;
  const { home, away, shell, paint } = own, alt = (name: string, kit: Kit, s: Uniform["shell"] = shell): Alternate => ({ name, when: "never", kit, shell: s, paint });
  const main = home.jersey[0], trim = home.jersey[1];
  return [
    alt("All one color", { ...home, pants: [main, trim, home.jersey[2]], socks: main }),
    alt("All white", { ...away, pants: ["w", away.jersey[1], away.jersey[2]], socks: "w" }),
    alt("Second color", { jersey: [trim === "w" ? "b" : trim, main, "w"], number: "w", edge: main, pants: [main, "w", trim], socks: main }),
    alt("Blackout", { jersey: ["k", main, trim], number: main, edge: "w", pants: ["k", main, trim], socks: "k" }, ["k", main, trim]),
  ];
}
