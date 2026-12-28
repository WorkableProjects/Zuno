/**
 * What makes a man of the model, from the inside out: skin that has pores, stubble, blood and sweat under the light; muscle that
 * swells when a joint bends; cloth that is woven and sewn; and what a game leaves on all of it. Worked out for every pixel from
 * where on him it is, only up close, so it costs no triangles, no pictures and nothing at all from across the field.
 */
import * as THREE from "three";

/** One man's own, changed from frame to frame by whoever draws him. */
export interface Layers {
  /** How far his left and right arm are bent, how deep the breath he is taking is, and how much he sweats: all 0 to 1, breath -1 to 1. */
  life: THREE.Vector4;
  /** Dirt and grass on him, 0 to 1 each, how much of a beard he has, and a number of his own. */
  marks: THREE.Vector4;
  /** Where somebody has hold of his shirt, on the model, and how hard. */
  grab: THREE.Vector4;
  /** Which way it is being pulled, metres on the model. */
  pull: THREE.Vector3;
  /** His eyes shut, his mouth open and his brow down, 0 to 1 each. */
  face: THREE.Vector3;
  /** His age (0 to 1), 1 for a coach, 1 when there are no pads under his shirt, and nothing yet. */
  own: THREE.Vector4;
  /** The color of his beard, and which one it is. */
  beard: THREE.Vector4;
  /** Gray in his beard, how long it is, how red his cheeks are (1 is as anybody's) and how tired he looks. */
  more: THREE.Vector4;
  /** Freckles, a mole, a scar or dimples (1 to 4), and how full his lips are. */
  mark: THREE.Vector4;
  /** The weather on him: soaked, snow, dust, and caked with what he lay in, 0 to 1 each (caught.ts). */
  air: THREE.Vector4;
}
export const layersOf = (m: THREE.Material): Layers => (m.userData.layers ??= { life: new THREE.Vector4(), marks: new THREE.Vector4(), grab: new THREE.Vector4(0, 0, 0, 0), pull: new THREE.Vector3(), face: new THREE.Vector3(), own: new THREE.Vector4(), beard: new THREE.Vector4(), more: new THREE.Vector4(0, 0.25, 1, 0), mark: new THREE.Vector4(0, 1, 0, 0), air: new THREE.Vector4(0, 0, 0, 0) });
export const layerUniforms = (m: THREE.Material) => { const l = layersOf(m); return { uLife: { value: l.life }, uMarks: { value: l.marks }, uGrab: { value: l.grab }, uPull: { value: l.pull }, uFace: { value: l.face }, uOwn: { value: l.own }, uBeard: { value: l.beard }, uMore: { value: l.more }, uMark: { value: l.mark }, uAir: { value: l.air } }; };

export const LAYER_VERTEX_HEAD = "uniform vec4 uLife;\nuniform vec4 uGrab;\nuniform vec3 uPull;\nuniform vec3 uFace;\n";
/** Muscle and breath push outward; a fist in the shirt takes the cloth around it along. */
export const LAYER_VERTEX = /* glsl */ `
if (zone > 1.5 && zone < 3.5) {
  float bent = rest.x > 0. ? uLife.x : uLife.y, along = (abs(rest.x) - .345) / .062, top = dot(normalize(vec2(rest.z, rest.y - 1.343) + 1e-4), vec2(.9, .43));
  transformed += normal * bent * exp(-along * along) * (.011 * smoothstep(-.1, .9, top) + .005 * smoothstep(.1, -.9, top));
} else if (zone > 20.5 && zone < 21.5) {
  transformed += normal * uLife.z * .0065 * smoothstep(1.02, 1.16, rest.y) * smoothstep(1.4, 1.26, rest.y) * smoothstep(-.06, .06, rest.z);
  if (uGrab.w > .001) { float far = length(rest - uGrab.xyz) / .21, near = exp(-far * far * 2.2) * uGrab.w; transformed += uPull * near; }
} else if (rest.y > 1.44 && rest.z > .02 && (zone < 1.5 || zone > 12.5) && zone < 19.) {
  // Lids meet and the eye goes in behind them; the brow comes down and together; the jaw drops.
  vec2 eye = vec2(abs(rest.x) - .0335, rest.y - 1.6035);
  float in1 = step(abs(eye.x), .0185) * step(abs(eye.y), .0145) * step(.082, rest.z);
  if (in1 > .5) { if (zone > .5) transformed.y -= eye.y * uFace.x * .82; else transformed.z -= .014 * uFace.x; }
  if (zone < .5 && rest.y > 1.6165 && rest.y < 1.64) transformed += vec3(-sign(rest.x) * .0022, -.0042 * smoothstep(.055, .012, abs(rest.x)) - .0015, .0032) * uFace.z;
  transformed.y -= uFace.y * .0085 * smoothstep(1.5205, 1.508, rest.y) * smoothstep(1.455, 1.485, rest.y) * smoothstep(.03, .075, rest.z);
}`;

/** A number is sewn to the shirt: whatever moves the cloth moves it as well. `centre` is where the model has the part it hangs on. */
export function sewn(m: THREE.Material, shirt: THREE.Material, centre: readonly [number, number, number]) {
  const l = layersOf(shirt), sway = (shirt.userData.sway ??= new THREE.Vector4(0, 0, 0, 0)) as THREE.Vector4, at = new THREE.Vector3(...centre);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGrab: { value: l.grab }, uPull: { value: l.pull }, uLife: { value: l.life }, uCentre: { value: at }, uSway: { value: sway } });
    s.vertexShader = LAYER_VERTEX_HEAD + "uniform vec3 uCentre;\nuniform vec4 uSway;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
{ vec3 rest = position + uCentre; float zone = 21., side = abs(rest.x);
// Whatever pushes the shirt pushes what is sewn to it.
transformed += uSway.xyz * (smoothstep(1.27, 1.13, rest.y) * smoothstep(.965, 1.04, rest.y) * step(side, .3) + .42 * smoothstep(1.33, 1.4, rest.y) * smoothstep(.06, .15, side) * smoothstep(.33, .26, side)); ${LAYER_VERTEX} }`);
  };
  m.customProgramCacheKey = () => "gridiron-number";
}

export const LAYER_FRAGMENT_HEAD = /* glsl */ `
uniform vec4 uLife;
uniform vec4 uMarks;
uniform vec4 uGrab;
uniform vec3 uFace;
uniform vec4 uOwn;
uniform vec4 uBeard;
uniform vec4 uMore;
uniform vec4 uMark;
/** How much of a man this close there is to see, from 1 at arm's length to 0. */
float closeUp() { return 1. - smoothstep(3.6, 7.5, length(vViewPosition)); }
/** 1 while a pattern this fine is wider than a pixel or two. */
float shows(vec2 uv) { vec2 w = fwidth(uv); return 1. - smoothstep(.22, .55, max(w.x, w.y)); }
float isArm() { return vZone > 1.5 && vZone < 7.5 ? 1. : 0.; }
bool isFace() { return (vZone > .5 && vZone < 1.5) || (vZone > 12.5 && vZone < 13.5); }
float gBare = 0.;
/** Lips: full in the middle, thin at the corners, with the line between them. */
vec2 lips(vec3 p) {
  float w = 1. - pow(abs(p.x) / .0275, 2.2), y = p.y - 1.5213, soft = max(fwidth(p.y), .0004);
  float inside = step(.068, p.z) * step(0., w) * smoothstep(-.0115 * uMark.y * w - soft, -.0115 * uMark.y * w + soft, y) * smoothstep(.0095 * uMark.y * w + soft, .0095 * uMark.y * w - soft, y);
  return vec2(inside, exp(-pow((y + .0012 - .0016 * cos(p.x * 190.)) / (.0011 + .0042 * uFace.y * max(w, 0.)), 2.)) * step(abs(p.x), .0265) * step(.066, p.z));
}
/** Where his beard grows: over the lip, round the mouth, or all along the jaw. */
float beardAt(vec3 p) {
  float x = abs(p.x), over = 1. - smoothstep(.0045, .0085, abs(p.y - 1.5385 + .16 * x)); over *= (1. - smoothstep(.028, .035, x)) * step(.06, p.z);
  if (uBeard.w < 1.5) return 0.;
  if (uBeard.w < 2.5) return over;
  if (uBeard.w < 3.5) return (1. - smoothstep(.0325, .0375, length(vec2(p.x, (p.y - 1.513) * .86)))) * step(.05, p.z);
  float top = p.y + .34 * max(0., .062 - x), k = uBeard.w;
  float jaw = (1. - smoothstep(1.546, 1.562, top)) * smoothstep(1.448, 1.466, p.y) * smoothstep(-.02, .0, p.z), ahead = step(.05, p.z);
  if (k > 5.5 && k < 6.5 || k > 7.5 && k < 8.5) return (1. - smoothstep(1.546, 1.562, top)) * smoothstep(1.448, 1.462, p.y) * smoothstep(-.02, .0, p.z) * (1. - smoothstep(1.488 + .5 * x * x, 1.498 + 1.6 * x * x, p.y) * (1. - smoothstep(.05, .062, x)));
  // Clipped along a line on the cheek and another on the neck.
  if (k > 6.5 && k < 7.5) return max(over, (1. - smoothstep(1.54, 1.5445, p.y + .5 * max(0., .062 - x))) * smoothstep(1.466, 1.4705, p.y) * smoothstep(-.02, .0, p.z));
  if (k > 8.5 && k < 9.5) return (1. - smoothstep(.007, .0095, x)) * smoothstep(1.49, 1.4945, p.y) * (1. - smoothstep(1.509, 1.512, p.y)) * ahead;
  if (k > 9.5 && k < 10.5) return max(over, (1. - smoothstep(.0145, .0185, x)) * smoothstep(1.458, 1.465, p.y) * (1. - smoothstep(1.508, 1.512, p.y)) * ahead);
  if (k > 10.5 && k < 11.5) return over;
  if (k > 11.5 && k < 12.5) return max(over, smoothstep(.024, .0275, x) * (1. - smoothstep(.0355, .039, x)) * smoothstep(1.474, 1.48, p.y) * (1. - smoothstep(1.536, 1.542, p.y)) * ahead);
  if (k > 12.5 && k < 13.5) return jaw * smoothstep(.034, .04, x);
  if (k > 13.5 && k < 14.5) return max(over, (1. - smoothstep(.026, .0305, x + .25 * max(0., p.y - 1.495))) * smoothstep(1.458, 1.465, p.y) * (1. - smoothstep(1.504, 1.508, p.y)) * ahead);
  if (k > 14.5) return 0.;
  return max(over, jaw);
}
/** Before the light: colour. */
void layerColour(inout vec3 c, vec3 skin) {
  float near = closeUp();
  vec3 p = vRest;
  if (near > 0. && (isFace() || gBare > .01)) {
    float bare = (isFace() ? 1. : gBare) * near;
    // Blood is nearer the surface in some places than in others, and no skin is one colour.
    float blotch = wetNoise(p * 26.) * .6 + wetNoise(p * 71.) * .4 - .5, dark = clamp(1. - dot(skin, vec3(.35, .5, .15)) * 1.25, 0., 1.);
    c *= 1. + blotch * .2 * bare;
    // Redder where he is warm and thin-skinned, a little yellow or olive elsewhere: elbows, knuckles and forearms are not the same colour.
    float warm = wetNoise(p * 11. + uMarks.w * 40.);
    c *= mix(vec3(1.045, .985, .95), vec3(.975, 1.005, .985), warm) * (isFace() ? 1. : mix(1., .94, smoothstep(.45, .62, abs(p.x))));
    if (isFace()) {
      float flush = exp(-pow(length(vec2(abs(p.x) - .043, p.y - 1.566)) / .02, 2.)) * step(.02, p.z) + .8 * exp(-pow(length(vec2(p.x, p.y - 1.558)) / .012, 2.)) * step(.07, p.z);
      c = mix(c, c * vec3(1.16, .82, .8), flush * mix(.55, .22, dark) * (.7 + .6 * uLife.w) * uMore.z);
      if (uMore.w > .01) { vec2 q = vec2(abs(p.x) - .032, p.y - 1.5885 + .1 * abs(abs(p.x) - .032)); c *= 1. - vec3(.3, .36, .3) * uMore.w * exp(-dot(q * vec2(1., 2.4), q * vec2(1., 2.4)) / .00016) * step(.05, p.z); }
      if (uMark.x > .5) {
        float m = uMark.x;
        if (m < 1.5) { float f = smoothstep(.66, .78, wetNoise(p * 330.)) * smoothstep(.055, .02, abs(p.y - 1.575)) * step(.045, p.z); c *= 1. - vec3(.22, .34, .4) * f * mix(1., .5, dark); }
        else if (m < 2.5) c = mix(c, c * vec3(.34, .24, .2), (1. - smoothstep(.0017, .0024, length(vec2(p.x - .036, p.y - 1.5455)))) * step(.05, p.z));
        else if (m < 3.5) { float d = abs((p.x + .044) + (p.y - 1.624) * .32); c = mix(c, c * vec3(1.2, 1.04, 1.02) + .05, (1. - smoothstep(.0007, .0017, d)) * band(1.608, 1.646, p.y) * step(.04, p.z)); }
        else c *= 1. - .3 * exp(-pow(length(vec2(abs(p.x) - .041, (p.y - 1.535) * .55)) / .0032, 2.)) * step(.05, p.z);
      }
      // Stubble: along the jaw, over the lip and down the neck a little.
      float jaw = smoothstep(1.553, 1.53, p.y + .16 * max(0., .055 - abs(p.x)) - .02 * smoothstep(.02, .08, p.z)) * smoothstep(1.445, 1.485, p.y) * smoothstep(-.04, .035, p.z);
      float over = exp(-pow((p.y - 1.5385) / .0065, 2.)) * smoothstep(.034, .022, abs(p.x)) * step(.06, p.z);
      vec2 lip = lips(p);
      float grain = mix(1., .75 + .5 * wetNoise(p * 1100.), near * shows(p.xy * 900.));
      c *= 1. - clamp(max(jaw, over) * (1. - lip.x) * uMarks.z * grain * mix(.42, .3, dark), 0., .75);
      if (uBeard.w > 1.5) {
        // Hair by hair.
        float strand = .62 + .6 * wetNoise(vec3(p.x * 520., p.y * 130., p.z * 520.));
        vec3 hair = mix(uBeard.rgb, vec3(.6, .585, .56), step(1. - uMore.x, wetNoise(vec3(p.x * 610. + 9., p.y * 90., p.z * 610.)) * .8 + .1));
        c = mix(c, hair * strand, beardAt(p) * (1. - lip.x) * .94);
      }
      c = mix(c, skin * vec3(.8, .5, .48) * (1.06 + .1 * sin(p.x * 900.) * near), lip.x * .92);
      c *= 1. - mix(.62, .93, uFace.y) * lip.y;
    }
  }
  if (gBare > .01) {
    if (uMarks.w > .5 && abs(p.x) > .27 && abs(p.x) < .66) {
      // A sleeve of ink on some of them: bands, blades and shading, never the same on two men.
      float v = atan(p.z, p.y - 1.343), id = uMarks.w * 97. + (p.x > 0. ? 0. : 41.);
      float only = uMarks.w > .86 ? 1. : step(0., p.x * (fract(uMarks.w * 31.) - .5));
      float a = abs(wetNoise(vec3(abs(p.x) * 17. + id, v * 1.5, id)) - .5), b = abs(wetNoise(vec3(abs(p.x) * 38., v * 3. + id, id * .7)) - .5);
      float ink = max(smoothstep(.075, .05, a), .75 * smoothstep(.06, .035, b)) * smoothstep(.27, .3, abs(p.x)) * smoothstep(.66, .62, abs(p.x));
      // Lines of writing round the forearm, and a solid piece on the shoulder of some.
      float row = abs(p.x) * 88. + id, letter = step(.42, wetNoise(vec3(v * 9. + id, floor(row) * 3.1, 1.))) * band(.2, .72, fract(row)) * step(.52, abs(p.x)) * step(.5, fract(uMarks.w * 53.));
      float piece = smoothstep(.56, .48, length(vec2((abs(p.x) - .36) * 6.5, v * .55 - .3)) + .3 * wetNoise(vec3(p.x * 40., v * 5., id))) * step(.4, fract(uMarks.w * 17.));
      ink = max(ink * step(.25, fract(uMarks.w * 71.)), max(letter * .8, piece * .8));
      // Under the skin, not on it: soft at the edges, blue in the light tones and nearly black in the dark ones.
      c = mix(c, c * mix(vec3(.34, .42, .47), vec3(.42, .4, .4), clamp(1. - dot(skin, vec3(.35, .5, .15)) * 1.6, 0., 1.)), ink * only * gBare * .8);
    }
  }
  // What other helmets leave on a helmet: short scrapes and rubbed paint on the crown and the sides, more of them as the day goes on.
  if (vZone > 19.5 && vZone < 20.5) {
    float close1 = 1. - smoothstep(5., 13., length(vViewPosition));
    if (close1 > .01) {
      float worn = .14 + .86 * clamp(uMarks.x + uMarks.y + uLife.w * .5, 0., 1.), id = uMarks.w * 71.;
      vec3 a = vec3(dot(p, vec3(.8, .5, .33)), dot(p, vec3(-.52, .84, .16)), p.z);
      float cut = smoothstep(.79, .83, wetNoise(vec3(a.x * 260., a.y * 17., a.z * 21.) + id)) * smoothstep(.52, .7, wetNoise(p * 22. + id * 3.)), rub = smoothstep(.62, .8, wetNoise(p * 31. + id)) * smoothstep(.55, .75, wetNoise(p * 150. + id));
      c = mix(c, mix(vec3(.55), c * .35, step(.35, dot(c, vec3(.33)))), clamp(cut * .75 + rub * .3, 0., .8) * worn * close1);
    }
  }
  // Dirt works its way into whatever touches the ground first.
  float zoneMark = 0., grass = 0.;
  if (vZone > 21.5) { float knee = exp(-pow((p.y - .5) / .07, 2.)) * smoothstep(-.05, .06, p.z), seat = exp(-pow((p.y - .84) / .07, 2.)) * smoothstep(.02, -.07, p.z), hip = exp(-pow((p.y - .84) / .08, 2.)) * smoothstep(.1, .17, abs(p.x)); zoneMark = max(knee * 1.2, max(seat, hip)); }
  else if (vZone > 20.5) zoneMark = .75 * smoothstep(1.16, 1.0, p.y) * (.4 + .6 * smoothstep(.0, .12, abs(p.z))) + .8 * smoothstep(.27, .33, abs(p.x)) + .35 * smoothstep(1.3, 1.36, p.y);
  else if (vZone > 1.5 && vZone < 5.5) zoneMark = exp(-pow((abs(p.x) - .47) / .05, 2.)) * smoothstep(.03, -.03, p.y - 1.343) + .45 * smoothstep(.5, .6, abs(p.x));
  else if (vZone > 7.5 && vZone < 8.5) zoneMark = .7;
  else if (vZone > 19.5 && vZone < 20.5) zoneMark = .28;
  if (zoneMark > .01 && uMarks.x + uMarks.y > .01) {
    float id = uMarks.w * 57., n = wetNoise(p * vec3(19., 13., 19.) + id) * .62 + wetNoise(p * 61. + id) * .38;
    float drag = wetNoise(vec3(p.x * 60. + p.z * 24. + id, p.y * 9., id));
    float dirt = smoothstep(.98 - .56 * uMarks.x * zoneMark, 1.3 - .5 * uMarks.x * zoneMark, n + .18), green = smoothstep(.96 - .46 * uMarks.y * zoneMark, 1.22 - .38 * uMarks.y * zoneMark, n * .55 + drag * .6);
    c = mix(c, vec3(.13, .085, .045) * (.8 + .5 * drag), dirt * .72);
    c = mix(c, vec3(.075, .15, .03) * (.7 + .7 * n), green * .66);
    grass = max(dirt, green);
  }
}
/** The same places again, for how they shine. */
void layerShine(inout float rough) {
  float near = closeUp();
  if (near > 0. && (isFace() || gBare > .01)) {
    vec3 p = vRest;
    float bare = (isFace() ? 1. : gBare) * near;
    // Forehead, nose and upper lip are oily to begin with; sweat comes out everywhere, in patches and then in drops.
    float oily = isFace() ? .16 * exp(-pow(length(vec2(p.x, (p.y - 1.6) * .55)) / .024, 2.)) : 0., film = uLife.w * smoothstep(.3, .75, wetNoise(p * 34.) + uLife.w * .35);
    rough = mix(rough, .3, bare * clamp(oily + film * .85, 0., 1.));
    if (near > 0. && uLife.w > .2) rough = mix(rough, .12, bare * near * uLife.w * smoothstep(.74, .8, wetNoise(p * 210.)));
  }
}
/** Fine relief: pores, the cords of a neck, thread and stitches. Height in metres; only close up. */
float grain(vec3 p) {
  float h = 0.;
  if (isFace()) {
    h -= .000035 * smoothstep(.45, .85, wetNoise(p * 760.)) + .00003 * wetNoise(p * 230.);
    vec2 lip = lips(p);
    if (uOwn.x > .2) {
      // Years: across the forehead, from the nose to the corners of the mouth, and at the corners of the eyes.
      float x = abs(p.x), old = (uOwn.x - .2) * 1.25;
      h -= old * .0011 * smoothstep(.055, .03, x) * band(1.632, 1.668, p.y) * smoothstep(.62, 1., sin(p.y * 720. + 1.6 * wetNoise(vec3(p.x * 60., 2., 1.))));
      h -= old * .0011 * exp(-pow((x - .0225 - (1.558 - p.y) * .42) / .003, 2.)) * smoothstep(1.512, 1.53, p.y) * (1. - smoothstep(1.545, 1.566, p.y)) * step(.05, p.z);
      h -= old * .0009 * band(.052, .07, x) * smoothstep(.5, 1., sin((p.y - 1.6 - (x - .05) * .5 * sign(p.y - 1.603)) * 900.)) * exp(-pow((p.y - 1.603) / .013, 2.));
    }
    if (uBeard.w > 1.5) h += beardAt(p) * (.0007 + .002 * uMore.y) * wetNoise(vec3(p.x * 420., p.y * 120., p.z * 420.));
    h += .0011 * lip.x - .0016 * lip.y;
    // Two cords from behind the ear to the notch of the collarbone, and what moves when he swallows.
    if (p.y < 1.48) { float low = smoothstep(1.48, 1.44, p.y), cord = abs(p.x) - mix(.018, .062, clamp((p.y - 1.40) / .085, 0., 1.)); h += .0026 * low * exp(-pow(cord / .009, 2.)) * smoothstep(-.02, .03, p.z) + .0016 * exp(-pow(length(vec2(p.x, p.y - 1.455)) / .011, 2.)) * step(.02, p.z); }
  } else if (gBare > .3) h -= .00003 * smoothstep(.45, .85, wetNoise(p * 620.));
  return h;
}
/** Thread: a mesh with holes in it for the shirt, a tight smooth weave for the trousers. Returned as a slope across and up. */
vec2 weave(vec3 p) {
  if (vZone > 20.5 && vZone < 21.5) {
    float side = abs(p.x) > .26 ? p.z : p.x;
    vec2 q = vec2(side, p.y) * 420.; q.x += .5 * mod(floor(q.y), 2.);
    vec2 f = fract(q) - .5;
    return f * smoothstep(.42, .2, length(f)) * 1.5 * shows(q);
  }
  if (vZone > 21.5) { float q = (p.x + p.z + p.y * .6) * 620.; return vec2(cos(q * 6.28318), 0.) * .22 * shows(vec2(q)); }
  return vec2(0.);
}
`;
/** Light that has been inside skin comes out red where shadow begins, and thin cloth lets a little through. */
export const LAYER_LIGHT = /* glsl */ `
if (isFace() || gBare > .3) {
  float into = clamp(dot(reflectedLight.directDiffuse, vec3(.33)) / max(.02, dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.33))), 0., 1.);
  outgoingLight += diffuseColor.rgb * reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.05)) * vec3(.34, .07, .03) * (1. - into) * into * 2.2;
}
`;
