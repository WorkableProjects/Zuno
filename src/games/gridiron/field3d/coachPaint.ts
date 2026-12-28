/** The paint for a coach's clothes: what each is woven of, its pattern, seams, zips, pockets and ribs, worked out for every pixel. */
import * as THREE from "three";
import { clothInk, dyeInk, legInk, type CoachLook } from "../gmCoachLook";
import { PICKS, TOPS } from "../gmCoachOptions";
import { BLOWN, SOAKED, WET_HEAD, wetBody } from "./wet";
import { FLAP, GUST } from "./suit";
import type { Cutting } from "./tailor";

const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
/** The colors of everything he wears, by name. */
export function dyes(l: CoachLook, c: Cutting, colors: readonly [string, string]) {
  const ink = (hex: string) => new THREE.Color(hex), main = ink(clothInk(l.topColor, colors)), other = ink(l.topColor === "second" ? colors[0] : colors[1]);
  const trim = l.trimColor !== "cut" ? ink(clothInk(l.trimColor, colors)) : Math.abs(lum(main) - lum(other)) < 0.06 ? ink(lum(main) > 0.3 ? "#17191C" : "#ECEDE8") : other;
  const under = ink(dyeInk(l.underColor, colors, l.top === "vest" ? (lum(main) > 0.3 ? "#2A2D31" : "#D9DBD8") : l.top === "suit" || l.top === "sweater" || c.under === "tee" ? "#ECEDE8" : lum(main) > 0.3 ? "#22262A" : "#8E959B"));
  return { main, trim, pattern: ink(dyeInk(l.patternColor, colors, `#${trim.getHexString()}`)), under, pants: ink(legInk(l, colors)), stripe: ink(dyeInk(l.stripeColor, colors, l.legs === "first" ? colors[1] : colors[0])), tie: ink(dyeInk(l.tieColor, colors, colors[1])), tieTwo: ink(l.tieColor === "cut" ? colors[0] : `#${trim.getHexString()}`) };
}
export type Dyes = ReturnType<typeof dyes>;

const HEAD = /* glsl */ `
varying vec3 vRest;
varying float vPart;
uniform vec3 uDye[8]; // main, trim, pattern, under, pants, stripe, tie, its second
uniform vec4 uWay[4]; // top, pattern, sleeve end, opening; hem, tucked, widening, under; pants, stripe, their end, ribbed; pushed or rolled, collar, fit, -
float edge(float a, float x) { float w = max(fwidth(x), 1e-5); return smoothstep(a - w, a + w, x); }
float band(float lo, float hi, float x) { return edge(lo, x) * (1. - edge(hi, x)); }
float line(float d, float w) { return 1. - edge(w, abs(d)); }
/** A groove or a ridge that fades out when it gets too small to see. */
float groove(float d, float w) { float f = fwidth(d); return exp(-d * d / (w * w + f * f)) * clamp(w * 2.4 / (f + 1e-6), 0., 1.); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float lnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
/** Rounded on top: a sharp one shows as a line. */
float ridge(float n) { float a = 2. * n - 1.; return 1. - a * a; }
bool is(float v, float k) { return abs(v - k) < .5; }
float rough0 = .86;
/** A pattern over cloth: q runs across and up, a is how far round, arm is 1 on a sleeve. */
vec3 pattern(vec3 c, vec3 p, float arm, float v, vec3 b) {
  float k = uWay[0].y, x = abs(p.x), y = p.y, up = mix(y, 1.5 - x * .9, arm);
  if (is(k, 2.)) return mix(c, b, max((1. - arm) * edge(1.352, y + .1 * x), arm * max(1. - edge(.255 , x), band(-.17, .17, v))));
  if (is(k, 3.)) return mix(c, b, max((1. - arm) * band(-.032, .032, abs(atan(p.x, p.z + .01)) * .15 - .235), arm * (1. - edge(.55, abs(abs(v) - 3.14159)))));
  if (is(k, 4.)) return mix(c, b, (1. - arm) * band(1.205, 1.262, y) + arm * band(.305, .355, x));
  if (is(k, 5.)) return mix(c, b, step(.5, fract(up * 9.5)));
  if (is(k, 6.)) return mix(c, b, band(.3, .42, fract(up * 26.)));
  if (is(k, 7.)) return mix(c, b, band(.42, .5, fract(mix(p.x, v * .06, arm) * 46.)) * .8);
  if (is(k, 8.)) return mix(c, b, (1. - arm) * band(-.045, .045, p.x * .8 + (y - 1.2)));
  if (is(k, 9.)) return mix(c, b, edge(0., p.x));
  if (is(k, 10.)) return mix(c, b, arm);
  if (is(k, 11.)) return mix(c, b, smoothstep(1.22, .92, mix(y, 1.4 - (x - .2) * 1.05, arm)));
  if (is(k, 12.)) { vec2 q = mix(vec2(atan(p.x, p.z) * 2.6, y * 15.), vec2(x * 15., v * 1.2), arm); float n = lnoise(q) * .62 + lnoise(q * 2.3 + 7.) * .38; c = mix(c, b, edge(.52, n)); return mix(c, c * .4, edge(.6, lnoise(q * 1.2 + 31.))); }
  if (is(k, 13.)) return mix(c, mix(c, b, .55), clamp(lnoise(vec2(mix(atan(p.x, p.z) * 90., v * 30., arm), up * 420.)) * 1.3 - .35, 0., 1.) * .75);
  if (is(k, 14.)) { float a = band(.0, .22, fract(mix(p.x, v * .06, arm) * 20.)), d = band(.0, .22, fract(up * 20.)); return mix(c, b, (a + d) * .42); }
  if (is(k, 15.)) return mix(c, b, max(arm, edge(1.33 , y - (.115 - x) * 1.05) * step(y, 1.5)));
  return c;
}
/** Color, and height in metres for the light. Both for one place on him. */
vec3 clothAt(vec3 p, out float h, out float dark) {
  float x = abs(p.x), y = p.y, v = atan(p.z, y - 1.343), front = step(0., p.z);
  h = 0.; dark = 1.;
  if (vPart > 1.5 && vPart < 2.5) { // trousers
    vec3 c = uDye[4];
    float k = uWay[2].x, lx = x - .104, a = atan(lx, p.z + .013), out1 = step(0., lx), end = uWay[2].z;
    rough0 = k > 3.5 && k < 4.5 ? .55 : .88;
    // Fly, side seams, pockets cut on a slant, and two behind.
    float seat = step(.8, y);
    h -= .0011 * groove(a - 1.571, .02) + .0011 * groove(a + 1.571, .02) * (1. - seat);
    h -= .0016 * groove((x - .125) + (.965 - y) * .32 - .012, .0018) * band(.845, .955, y) * front;
    h -= .0014 * groove(p.x, .0016) * seat * step(.83, y);
    float back = max(abs(x - .078) - .036, abs(y - .885) - .004);
    dark *= 1. - .45 * (1. - edge(0., back)) * (1. - front) * (k < 2.5 || k > 6.5 ? 1. : 0.);
    if (is(k, 5.)) { // jeans
      float t = hash2(floor(vec2((p.x + p.z + y) * 900., 1.))) * .16; c *= .9 + t; c = mix(c, c * 1.45, .35 * smoothstep(.9, .2, abs(a)) * smoothstep(.85, .7, y) * smoothstep(.42, .55, y));
      float pocket = max(abs(x - .078) - .052 + .25 * max(0., .84 - y), abs(y - .865) - .062); c = mix(c, vec3(.62, .4, .16), line(pocket, .0012) * (1. - front) * .8 + line(abs(a - 1.571) - .03, .008) * .5 * step(.05, y)); rough0 = .92;
    }
    if (is(k, 6.)) { float pocket = max(abs(a - 1.571) * .085 - .055, abs(y - .63) - .062); h -= .0016 * groove(pocket, .002); h += .0006 * step(pocket, 0.); h -= .0016 * groove(y - .672, .002) * step(pocket, 0.); }
    if (k > 1.5 && k < 2.5) h += .0022 * groove(a, .035) * smoothstep(.93, .8, y);
    if (is(k, 3.) || uWay[2].w > 1.5) { float rib = smoothstep(end + .045, end + .04, y); h += rib * .0009 * sin(a * 46.); dark *= 1. - .12 * rib; }
    float s = uWay[2].y, out2 = abs(a - 1.571);
    if (s > .5 && s < 1.5) c = mix(c, uDye[5], (1. - edge(.2, out2)) * step(y, .97));
    if (s > 1.5) c = mix(c, uDye[5], (1. - edge(.075, abs(mod(out2 + .15, .3) - .15))) * (1. - edge(.42, out2)));
    // Where cloth breaks: behind the knee, at the hip and over the shoe.
    h += pow(ridge(lnoise(vec2(a * 1.6, y * 34.))), 3.) * (.0022 * exp(-pow((y - .48) / .07, 2.)) + .004 * exp(-pow((y - .11) / .06, 2.)) + .003 * exp(-pow((y - .86) / .05, 2.)));
    h += pow(ridge(lnoise(vec2(a * 2.4 + 9., y * 7.))), 4.) * .0022;
    h -= .0012 * groove(y - end - .018, .0014) * step(uWay[2].w, 1.5);
    dark *= 1. - .4 * smoothstep(.06, .0, x) * smoothstep(.93, .8, y) * smoothstep(.5, .75, y);
    return c;
  }
  bool below = vPart > .5 && vPart < 1.5;
  vec3 a = below ? uDye[3] : uDye[0], b = uDye[1], c = a, metal = vec3(.62, .64, .66);
  float k = uWay[0].x, arm = edge(.206, x - max(0., 1.3 - y) * .25) * step(1.2, y), end = uWay[0].z, open = uWay[0].w, hem = uWay[1].x, tooth = .55 + .45 * step(.5, fract(y * 190.));
  if (below) {
    float u = uWay[1].w;
    end = .706;
    if (u > 5.5) { h += .0008 * sin(v * 40.) * step(.67, x); rough0 = .92; } // a hoodie's cuffs
    if (is(u, 5.)) { h -= .001 * groove(p.x - .012, .0012) * front; c = mix(c, vec3(.86), (1. - edge(.0036, length(vec2(p.x, mod(y, .075) - .037)))) * front * step(y, 1.41)); h -= .001 * groove(x - .665, .0015); }
    if (is(u, 4.) || is(u, 3.)) rough0 = .7;
  } else if (vPart < .5) {
    float full = is(k, 4.) || is(k, 5.) || is(k, 10.) || is(k, 12.) || is(k, 14.) ? 1. : 0., zipAt = full > .5 ? -1. : 1.24;
    c = pattern(c, p, arm, v, uDye[2]);
    bool plain = uWay[0].y > .5;
    if (is(k, 1.)) { // polo
      if (!plain) c = mix(c, b, arm * band(end - .016, end - .004, x));
      h -= .0012 * (groove(p.x - .0155, .0012) + groove(p.x + .0155, .0012)) * front * step(1.275, y) + .0012 * groove(y - 1.275, .0012) * step(x, .0155) * front;
      h -= .0009 * groove(x - end + .02, .0012) * arm;
    } else if (is(k, 2.)) { // quarter-zip
      if (!plain) c = mix(c, b, band(1.352, 1.36, y + .28 * x) * (1. - arm));
      h -= .001 * groove(y + .28 * x - 1.35, .0014) * (1. - arm); rough0 = .78;
    } else if (is(k, 3.) || is(k, 10.)) { // hoodies
      float pocket = max(x - .125 + .5 * max(0., y - (hem + .13)), abs(y - (hem + .12)) - .066);
      h += .0016 * smoothstep(.0015, -.0015, pocket) * front; dark *= 1. - .32 * line(pocket, .0014) * front; rough0 = .93;
    } else if (is(k, 4.)) { // jacket
      if (!plain) c = mix(c, b, max(edge(1.352, y + .1 * x) * (1. - arm), arm * max(1. - edge(.255, x), band(-.17, .17, v))));
      rough0 = .6;
    } else if (is(k, 5.) || is(k, 12.)) { float q = is(k, 12.) ? .062 : .05, f = abs(fract((mix(y - .9, x - .2, arm)) / q + .5) - .5) * q; h -= .0035 * groove(f, .004); dark *= 1. - .22 * groove(f, .006); rough0 = .46; } // quilted
    else if (is(k, 6.)) { // suit
      float gap = max(0., (y - 1.095) * .3), lapel = gap + .03 + .055 * smoothstep(1.095, 1.34, y) - .5 * max(0., y - 1.365), on = band(gap - .01, lapel, x) * front * step(1.095, y) * step(y, 1.47);
      float notch = line((y - 1.352) - (x - .11) * .55, .0016) * step(.075, x) * step(x, .15) * front;
      h += .0022 * on; h -= .0025 * groove(x - lapel, .0016) * front * step(1.095, y); dark *= 1. - .35 * max(line(x - lapel, .0009) * front * step(1.1, y) * step(y, 1.4), notch);
      c = mix(c, a * .93, on);
      float flap = max(abs(x - .102) - .042, abs(y - .955 - (x - .1) * .08) - .009); h += .0018 * smoothstep(.001, -.001, flap) * front; dark *= 1. - .4 * line(flap, .0009) * front;
      float slot = max(abs(p.x - .1) - .028, abs(y - 1.278 - (p.x - .1) * .12) - .0045); h += .001 * smoothstep(.001, -.001, slot) * front; dark *= 1. - .3 * line(slot, .0008) * front;
      h -= .0024 * groove(p.x + .012, .0016) * front * (1. - edge(1.095, y)); h -= .002 * groove(p.x, .002) * (1. - front) * (1. - edge(.95, y)); rough0 = .74;
    } else if (is(k, 9.)) { float vee = line((y - 1.345) + x * .7 , .0014) * step(y, 1.35) * front * (1. - arm); h -= .001 * vee; rough0 = .94; }
    else if (is(k, 11.)) { // windbreaker
      h -= .0014 * groove(y + .1 * x - 1.32, .0016) * (1. - arm); float pouch = max(x - .12, abs(y - (hem + .15)) - .055); dark *= 1. - .35 * line(y - (hem + .205), .0014) * step(x, .12) * front; h -= .0012 * groove(pouch, .0014) * front; rough0 = .42;
      h += pow(ridge(lnoise(vec2(atan(p.x, p.z) * 5. + x * 9., y * 21.))), 3.) * .0035;
    } else if (is(k, 13.)) { rough0 = .96; float q = fract(y * 150. + abs(fract((arm > .5 ? v * .055 : atan(p.x, p.z) * .16) * 150.) - .5)); h += .0011 * q * (1. - smoothstep(.2, .5, fwidth(y * 150.))); }
    else if (is(k, 14.)) { h -= .0011 * (groove(p.x - .016, .0012) + groove(p.x + .016, .0012)) * front; float q = max(abs(p.x - .082) - .037, abs(y - 1.245) - .042); h -= .0012 * groove(q, .0014) * front; h -= .0012 * groove(x - .66, .0014) * arm; }
    if (full > .5 && !is(k, 14.)) { h -= .0016 * (groove(p.x - .011, .0016) + groove(p.x + .011, .0016)) * front; c = mix(c, a * .66, line(p.x, .0085) * front * (open < .8 ? 0. : 1.)); }
    if (full < .5 && (is(k, 2.) || is(k, 11.))) { h -= .0014 * (groove(p.x - .01, .0014) + groove(p.x + .01, .0014)) * front * step(1.24, y); c = mix(c, a * .66, line(p.x, .008) * front * step(1.24, y)); }
    if (full > .5 && !is(k, 14.)) { float q = groove((x - .1) - (y - hem - .13) * .3, .002) * band(hem + .07, hem + .2, y) * front; h -= .0024 * q; dark *= 1. - .4 * q; }
    // A set-in sleeve, or one that runs up to the neck.
    if (is(uWay[0].y, 15.)) h -= .0012 * groove((y - (.115 - x) * 1.05 - 1.33) * .69, .0016) * step(x, .25);
    else if (end > .25) h -= .0014 * groove(x - max(0., 1.3 - y) * .25 - .206, .0018) * step(1.2, y);
    // Ribs at the cuffs and the hem.
    if (uWay[2].w > .5 && uWay[2].w < 2.) {}
    float ribs = uWay[3].z;
    if (ribs > .5) { float w = arm > .5 ? smoothstep(end - .037, end - .032, x) * step(.6, end) : smoothstep(hem + .041, hem + .036, y) * (1. - uWay[1].y); h += w * .001 * sin((arm > .5 ? v * 42. : atan(p.x, p.z) * 96.)) * (1. - smoothstep(.25, .6, fwidth(atan(p.x, p.z) * 15.))); dark *= 1. - .1 * w; }
    else { h -= .001 * groove(arm > .5 ? x - end + .02 : y - hem - .02, .0013) * (1. - arm * uWay[3].x); }
    // The turned up side of a rolled sleeve.
    if (uWay[3].x > 1.5) dark *= 1. - .3 * line(x - end + .047, .0012) * arm;
  } else rough0 = is(k, 5.) || is(k, 11.) || is(k, 12.) ? .5 : .84;
  float side = arm > .5 ? v * .3 : atan(p.x, p.z);
  // Folds that come from hanging: long ones down his sides, short ones where an arm bends.
  h += (pow(ridge(lnoise(vec2(side * 3.4 + 5., y * 5. + side))), 4.) * .0022 * smoothstep(1.3, 1.05, y) + pow(ridge(lnoise(vec2(x * 30., v * 1.5 + 3.))), 3.) * .0032 * arm * (exp(-pow((x - .47) / .07, 2.)) + .6 * exp(-pow((x - .64) / .05, 2.)))) * (below ? .6 : 1.) * (is(k, 13.) || is(k, 6.) ? .55 : 1.);
  // Little light gets under an arm.
  dark *= 1. - .34 * exp(-pow(length(vec2((x - .19), (y - 1.25) * .8)) / .045, 2.));
  return c;
}
`;
const PAINT = /* glsl */ `
float clothH, clothDark;
diffuseColor.rgb = clothAt(vRest, clothH, clothDark);
diffuseColor.rgb *= clothDark;
`;
const LIGHT = /* glsl */ `
{
  float near = clamp(1.7 - length(vViewPosition) / 16., 0., 1.);
  if (near > 0.) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), rx = dFdx(vRest), ry = dFdy(vRest);
    float h1, h2, d1, d2; clothAt(vRest + rx, h1, d1); clothAt(vRest + ry, h2, d2);
    vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection;
    vec3 slope = sign(det) * (clamp(h1 - clothH, -.0046, .0046) * r1 + clamp(h2 - clothH, -.0046, .0046) * r2);
    normal = normalize(abs(det) * normal - slope * 2.1 * near);
    // Thread, from arm's length.
    float fine = 1. - smoothstep(1.4, 3.4, length(vViewPosition));
    if (fine > 0. && rough0 > .65) { vec2 q = vec2(vRest.x + vRest.z, vRest.y + vRest.z * .4) * 640.; vec2 w = fwidth(q); normal = normalize(normal + (normalize(px) * cos(q.x * 6.28) + normalize(py) * cos(q.y * 6.28)) * .05 * fine * (1. - smoothstep(.2, .5, max(w.x, w.y)))); }
  }
}
`;
const made = new Map<string, THREE.MeshStandardMaterial>();
/** One material a set of clothes. All of them share one program. */
export function coachCloth(l: CoachLook, c: Cutting, d: Dyes): THREE.MeshStandardMaterial {
  const way = [
    [1 + TOPS.indexOf(l.top), PICKS.pattern.indexOf(l.pattern), c.sleeve, c.open], [l.tuck && l.top !== "suit" ? 0.95 : c.hem, l.tuck ? 1 : 0, c.wide, PICKS.under.indexOf(c.under)],
    [l.pants === "cut" ? (l.top === "suit" ? 2 : 1) : PICKS.pants.indexOf(l.pants), PICKS.pantsStripe.indexOf(l.pantsStripe), c.legEnd, l.pants === "joggers" ? 2 : 0], [l.top === "vest" ? 0 : l.sleeve === "pushed" ? 1 : l.sleeve === "rolled" ? 2 : 0, 0, c.ribbed ? 1 : 0, 0],
  ], ink = [d.main, d.trim, d.pattern, d.under, d.pants, d.stripe, d.tie, d.tieTwo], key = JSON.stringify([way, ink.map((x) => x.getHex())]), had = made.get(key);
  if (had) return had;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), own = { uDye: { value: ink }, uWay: { value: way.map((w) => new THREE.Vector4(...w)) }, uSoaked: SOAKED, uBlown: BLOWN, uGust: GUST, uFlap: FLAP };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = "attribute vec3 rest;\nattribute float part;\nvarying vec3 vRest;\nvarying float vPart;\nvarying vec3 vStand;\nuniform vec2 uGust;\nuniform float uFlap;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
vRest = rest; vStand = rest; vPart = part;
{ float loose = part < .5 ? smoothstep(1.2, .95, rest.y) * step(abs(rest.x), .3) + .5 * smoothstep(.3, .5, abs(rest.x)) : part > 1.5 && part < 2.5 ? smoothstep(.75, .2, rest.y) : 0.;
  transformed += normal * length(uGust) * loose * .0008 * (sin(uFlap * 11. + rest.y * 27. + rest.x * 13.) + .6 * sin(uFlap * 19. + rest.x * 31. + rest.z * 17.)); }`);
    s.fragmentShader = HEAD + WET_HEAD + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${PAINT}`).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = rough0;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${LIGHT}\n${wetBody("0.", "0.")}`)
      .replace("#include <opaque_fragment>", "{ float rim = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.); outgoingLight += diffuseColor.rgb * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.06))) * pow(rim, 2.5) * .32 * step(.6, rough0); }\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "gridiron-coach-cloth";
  if (made.size > 160) { const old = made.keys().next().value!; made.get(old)!.dispose(); made.delete(old); }
  made.set(key, m);
  return m;
}
