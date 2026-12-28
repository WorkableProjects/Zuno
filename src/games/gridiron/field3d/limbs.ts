/**
 * The paint for everything a man wears on his arms and legs: sleeves, gloves, tape, bands, socks and shoes. Like the uniform it
 * is worked out for every pixel from where on the body it is, so cuffs are clean lines and patterns are sharp up close.
 */
import * as THREE from "three";
import { GLOVE_STYLES, CLEAT_STYLES, SLEEVE_STYLES, SOCK, type Gear, type Wear } from "../gmGear";
import type { Paints } from "./gear3d";

export const LIMB_HEAD = /* glsl */ `
uniform vec3 uInk[20]; // skin, glove, its trim, sleeve, its trim, wrist, sock, second sock, shoe, its trim, biceps band, white, palm, fingertips, knuckles, laces, sole, mark, toe cap, hem
uniform vec4 uMade[4]; // glove pattern size, fingertips, knuckles, -; sleeve pattern size, hem, -, -; sock stripes, width, height, -; shoe pattern size, mark, toe cap, -
uniform vec4 uOn[4]; // gloves L R style cuff; sleeves L R style length; wrist, finger tape, biceps L R; sock, shoe style, taped, -
float lnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
/** One of the patterns. u runs along the limb in metres, v round it from -3.14 to 3.14 (0 on top), t is 0 to 1 along the piece. */
vec3 weave(float kind, float u, float v, float t, vec3 a, vec3 b) {
  if (kind < .5) return a;
  if (kind < 1.5) return mix(a, b, band(-.42, .42, v));
  if (kind < 2.5) return mix(a, b, band(.3, .7, fract(u * 26.)));
  if (kind < 3.5) { vec2 p = vec2(u * 34., v * 2.1); float n = lnoise(p) * .65 + lnoise(p * 2.3 + 7.) * .35; vec3 c = mix(a, b, edge(.54, n)); return mix(c, a * .42, edge(.62, lnoise(p * 1.1 + 31.))); }
  if (kind < 4.5) { vec2 p = floor(vec2(u * 95., v * 5.5)); float n = lnoise(p * .33) * .7 + hash2(p) * .3; return mix(mix(a, b, step(.5, n)), a * .5, step(.68, n)); }
  if (kind < 5.5) return mix(a, b, smoothstep(.15, .9, t));
  if (kind < 6.5) { vec2 p = vec2(u * 62., v * 3.2); p.x += .5 * mod(floor(p.y), 2.); vec2 f = fract(p) - .5; return mix(b, a, edge(.32, length(vec2(f.x, f.y * .8 - .1)))); }
  if (kind < 7.5) { float w = .5 + .28 * sin(v * 4.) + .14 * sin(v * 9. + 1.); return mix(b, a, edge(w, t)); }
  if (kind < 8.5) { float r = lnoise(vec2(u * 85., v * 6.)); return mix(a, b, edge(.7, r)); }
  if (kind < 9.5) return mix(a, b, band(.28, .72, fract(u * 30. - abs(v) * .55)));
  if (kind < 10.5) { vec2 p = floor(vec2(u * 60., v * 2.546)); return mix(a, b, mod(p.x + p.y, 2.)); }
  if (kind < 11.5) { float z = u * 26. + 2., w = abs(fract(z) - .5) * 1.5 - .37 + .35 * step(.5, fract(z)); float d = abs(abs(v) - .9 - w); return mix(a, b, 1. - edge(.2, d)); }
  vec2 q = fract(vec2(u * 52., v * 2.865)) - .5; return mix(b, a, edge(.27, length(q)));
}
vec3 armPaint(vec3 p) {
  bool left = p.x > 0.;
  float x = abs(p.x), y = p.y - 1.343, v = atan(p.z, y);
  vec3 c = uInk[0];
  vec4 G = uOn[0], S = uOn[1], W = uOn[2];
  if ((left ? S.x : S.y) > .5) {
    float lo = S.w > 1.5 ? .43 : .2, hi = S.w > .5 && S.w < 1.5 ? .585 : .7;
    vec3 s = weave(S.z, x * uMade[1].x, v, clamp((x - .26) / .44, 0., 1.), uInk[3], uInk[4]);
    // A hem at the end, and a seam underneath.
    vec3 hem = uMade[1].y > .5 ? uInk[19] : S.z > .5 ? uInk[4] : uInk[3] * .72;
    s = mix(s, hem, band(hi - .012, hi, x));
    if (S.w > 1.5) s = mix(s, hem, band(lo, lo + .012, x));
    s *= 1. - .16 * band(3.02, 3.2, abs(v));
    c = mix(c, s, band(lo, hi, x));
  }
  if ((left ? W.z : W.w) > .5) c = mix(c, uInk[10], band(.352, .372, x));
  if (W.x > .5) {
    float lo = W.x < 1.5 ? .642 : W.x < 2.5 ? .652 : W.x < 3.5 ? .585 : .664, hi = W.x > 3.5 ? .676 : W.x < 1.5 ? .686 : .7;
    vec3 t = uInk[5];
    // Tape goes on in turns, each over the edge of the last.
    if (W.x > 1.5 && W.x < 3.5) t *= 1. - .2 * smoothstep(.72, 1., fract(x * 62. + v * .3));
    else t *= 1. - .1 * abs(sin(x * 900.));
    c = mix(c, t, band(lo, hi, x));
    if (W.x > 3.5) c = mix(c, t, band(.638, .65, x));
  }
  if ((left ? G.x : G.y) > .5) {
    float cuff = G.w > 1.5 ? .69 : G.w > .5 ? .636 : .706;
    float t = clamp((x - .7) / .19, 0., 1.);
    vec3 g = weave(G.z < 1.5 ? 0. : G.z, x * uMade[0].x, v, t, uInk[1], uInk[2]);
    // The palm is another material: tacky, plain, in the trim colour when the glove has two.
    float palm = 1. - edge(-.006, y);
    g = mix(g, uInk[12], palm * edge(cuff + .02, x));
    // Fingers are stitched on, with a panel over the knuckles.
    g *= 1. - .22 * band(.792, .798, x) * (1. - palm);
    g = mix(g, uInk[14], band(uMade[0].z > 1.5 ? .722 : .758, .784, x) * (1. - palm) * step(.5, uMade[0].z) * band(uMade[0].z > 1.5 ? -1.3 : -.9, uMade[0].z > 1.5 ? 1.3 : .9, v));
    g = mix(g, uInk[13], edge(.858, x) * step(.5, uMade[0].y));
    g = mix(g, uInk[2], band(cuff, cuff + (G.w > .5 && G.w < 1.5 ? .014 : .009), x));
    if (G.w > 1.5) g = mix(g, uInk[2], band(.704, .724, x) * band(-1.2, 1.2, v));
    c = mix(c, g, edge(cuff, x));
  }
  if (W.y > .5 && x > .8) {
    float two = W.y < 1.5 ? band(-.02, .02, p.z) : 1.;
    c = mix(c, uInk[11] * (1. - .12 * fract(x * 160.)), two * max(band(.812, .824, x), band(.838, .85, x)));
  }
  return c;
}
vec3 sockPaint(vec3 p) {
  float k = uOn[3].x, y = p.y;
  vec3 a = uInk[6], b = uInk[7], w = uInk[11];
  vec3 c = a;
  float rib = 1. - .07 * (.5 + .5 * sin(atan(p.z, abs(p.x) - .104) * 40.));
  if (k < .5) { c = mix(a, w, 1. - edge(.15, y)); }
  else if (k < 2.5) c = a;
  else if (k < 3.5) { c = w; c = mix(c, a, band(.2, .232, y)); c = mix(c, b, band(.248, .268, y)); c = mix(c, a, band(.284, .316, y)); }
  else if (k < 4.5) { c = mix(w, uInk[0], edge(.168, y)); rib = mix(rib, 1., edge(.168, y)); }
  else if (k < 5.5) { c = mix(w, uInk[0], edge(.235, y)); c = mix(c, a, band(.196, .206, y)); c = mix(c, a, band(.214, .224, y)); rib = mix(rib, 1., edge(.235, y)); }
  else if (k < 6.5) { c = mix(w, a, edge(.17 + .06 * abs(p.z) * 10., y)); }
  else if (k > 7.5) {
    // Built on the bench: how high, how many stripes under the top, how wide.
    float h = mix(.17, .5, uMade[2].z), w = mix(.006, .026, uMade[2].y), d = h - .02 - y;
    c = mix(a, b, step(0., d) * step(d, uMade[2].x * 2. * w) * band(0., .5, fract(d / (2. * w))));
    c = mix(c, uInk[0], edge(h, y)); rib = mix(rib, 1., edge(h, y));
  }
  else { c = mix(a, b, band(.18, .31, y)); c = mix(c, w, band(.2, .21, y) + band(.28, .29, y)); }
  return c * rib;
}
vec3 shoePaint(vec3 p, bool sole) {
  vec4 K = uOn[3];
  vec3 a = uInk[8], b = uInk[9];
  if (sole) return uInk[16];
  float z = p.z, y = p.y;
  if (K.z > .5) return uInk[11] * (1. - .18 * smoothstep(.7, 1., fract(z * 34. + y * 22.)));
  float t = clamp((z + .09) / .27, 0., 1.);
  vec3 c = weave(K.y > 1.5 ? K.y + 1. : 0., z * uMade[3].x, y * 40., t, a, b);
  if (K.y > .5 && K.y < 1.5) c = mix(a, b, edge(.1, z));
  // Laces over the tongue and a flash down each side.
  float in_ = 1. - edge(.024, abs(abs(p.x) - .104));
  c = mix(c, uInk[18], edge(.1, z) * uMade[3].z);
  c = mix(c, uInk[15] * .92, in_ * edge(.075, y) * step(.0, z) * band(.25, .75, fract(z * 60.)));
  float mark = uMade[3].y < .5 ? 0. : uMade[3].y < 1.5 ? band(.0, .02, y - .052 - (z - .02) * .45) * band(-.05, .085, z)
    : uMade[3].y < 2.5 ? band(.0, .5, fract((z - y * .5) * 42.)) * band(-.045, .045, z - y * .5) * band(.034, .078, y)
    : band(.0, .017, y - .04 - (z + .045) * (z + .045) * 6.) * band(-.05, .075, z);
  c = mix(c, uInk[17], (1. - in_) * mark);
  return c;
}
`;
export const LIMB_FRAGMENT = /* glsl */ `
if (vZone > 1.5 && vZone < 7.5) diffuseColor.rgb = armPaint(vRest) * vColor.rgb;
else if (vZone > 7.5 && vZone < 8.5) diffuseColor.rgb = sockPaint(vRest) * vColor.rgb;
else if (vZone > 8.5 && vZone < 10.5) diffuseColor.rgb = shoePaint(vRest, vZone > 9.5) * vColor.rgb;
`;

const at = (list: readonly string[], v: string) => Math.max(0, list.indexOf(v));
const sides = (v: Gear["gloves"]): [number, number] => [v === "both" || v === "left" ? 1 : 0, v === "both" || v === "right" ? 1 : 0];
export function limbUniforms(wear: Wear, ink: Paints, sock: THREE.Color): { uInk: { value: THREE.Color[] }; uOn: { value: THREE.Vector4[] }; uMade: { value: THREE.Vector4[] } } {
  const g = wear.gear, m = g.made ?? {};
  const sockInk = m.socks ? ink[m.socks.color] : g.socks === "white" ? ink.white : g.socks === "black" ? ink.black : sock;
  return {
    uInk: { value: [new THREE.Color(wear.skin), ink[g.gloveColor], ink[g.gloveTrim], ink[g.sleeveColor], ink[g.sleeveTrim], ink[g.wristColor], sockInk, m.socks ? ink[m.socks.second] : ink.second, ink[g.cleatColor], ink[g.accent], ink[g.bicepColor], ink.white,
      m.gloves ? ink[m.gloves.palm] : g.gloveStyle === "solid" ? ink[g.gloveColor].clone().multiplyScalar(0.8) : ink[g.gloveTrim], ink[m.gloves?.tipColor ?? g.gloveTrim], ink[m.gloves?.panelColor ?? g.gloveTrim],
      ink[m.cleats?.laces ?? "white"], ink[m.cleats?.sole ?? g.accent], ink[m.cleats?.markColor ?? g.accent], ink[m.cleats?.toeColor ?? g.accent], ink[m.sleeves?.hem ?? g.sleeveTrim]] },
    uOn: { value: [
      new THREE.Vector4(...sides(g.gloves), at(GLOVE_STYLES, g.gloveStyle), at(["short", "long", "strap"], g.gloveCuff)),
      new THREE.Vector4(...sides(g.sleeves), at(SLEEVE_STYLES, g.sleeveStyle), at(["full", "elbow", "forearm"], g.sleeveLength)),
      new THREE.Vector4(at(["none", "band", "tape", "long", "thin"], g.wrist), at(["none", "two", "all"], g.fingers), ...sides(g.bicep)),
      new THREE.Vector4(m.socks ? SOCK.length : at(SOCK, g.socks), at(CLEAT_STYLES, g.cleatStyle), g.cleats === "taped" ? 1 : 0, 0),
    ] },
    uMade: { value: [
      new THREE.Vector4(m.gloves?.scale ?? 1, m.gloves?.tips ? 1 : 0, m.gloves ? at(["none", "bar", "full"], m.gloves.panel) : g.gloveStyle === "solid" ? 0 : 1, 0),
      new THREE.Vector4(m.sleeves?.scale ?? 1, m.sleeves ? 1 : 0, 0, 0),
      new THREE.Vector4(m.socks?.bands ?? 0, m.socks?.width ?? 0, m.socks?.tall ?? 1, 0),
      new THREE.Vector4(m.cleats?.scale ?? 1, m.cleats ? at(["none", "flash", "bars", "wing"], m.cleats.mark) : 1, m.cleats?.toe ? 1 : 0, 0),
    ] },
  };
}
