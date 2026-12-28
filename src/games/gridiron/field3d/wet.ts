/** What the weather leaves on people: soaked cloth goes dark and shines, water beads on helmets and skin, snow settles flake by flake on whatever faces up, dust sticks to the side the wind blows on, and mud stays where they fell. */
import * as THREE from "three";

/** x soaked, y snow lying, z rain falling now, w seconds. Those along the sideline all read the same numbers; the men on the field have their own. */
export const SOAKED = { value: new THREE.Vector4() };
/** Which way the wind goes (x, z), dust in it, and what is on the ground: 0 mud, 1 snow, 2 dust. */
export const BLOWN = { value: new THREE.Vector4() };
export const WET_HEAD = /* glsl */ `
uniform vec4 uSoaked, uBlown;
varying vec3 vStand;
float wetHash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wetNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(wetHash(i), wetHash(i + vec3(1, 0, 0)), f.x), mix(wetHash(i + vec3(0, 1, 0)), wetHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(wetHash(i + vec3(0, 0, 1)), wetHash(i + vec3(1, 0, 1)), f.x), mix(wetHash(i + vec3(0, 1, 1)), wetHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
/**
 * `still` is how well snow stays where it lands: hardly at all on hands and feet. Goes after the normal is known and before the
 * light is worked out. `hard` is 1 on shells, `bare` 1 on skin. `own` is one man's soaked, snow, dust and caked.
 */
export const wetBody = (hard: string, bare: string, still = "1.", own = "vec4(uSoaked.xy, uBlown.z * .7, 0.)") => /* glsl */ `
{ vec4 air = ${own};
if (air.x + air.y + air.z + air.w > .001) {
  float hard = ${hard}, bare = ${bare}, up = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
  float near = 1. - smoothstep(9., 22., length(vViewPosition));
  // Shoulders and chest soak first, in patches.
  float soak = air.x * smoothstep(.15, .6, wetNoise(vStand * 7.) * .6 + air.x * .5 + up * .2);
  // It runs down from the shoulders, thread by thread, and there is an edge to it: dark above, still dry below.
  float edge_ = mix(1.52, .25, smoothstep(0., .85, air.x)) + (wetNoise(vec3(vStand.x * 23., vStand.y * 5., vStand.z * 23.)) - .5) * .26;
  soak = max(soak * .55, min(1., .35 + air.x) * smoothstep(edge_ - .02, edge_ + .05, vStand.y) * step(.002, air.x));
  diffuseColor.rgb *= mix(1., mix(.36, .74, bare), soak * (1. - hard));
  roughnessFactor = mix(roughnessFactor, mix(mix(.3, .2, bare), roughnessFactor * .4, hard), soak);
  // Water running down him in threads, over cloth and shell alike.
  if (uSoaked.z > .01 && near > 0. && up < .85) {
    float lane = floor((vStand.x + vStand.z * .7) * 46.), h = wetHash(vec3(lane, 3., 7.)), run = fract(vStand.y * 1.6 + uSoaked.w * (.35 + .5 * h) + h * 9.);
    float across = abs(fract((vStand.x + vStand.z * .7) * 46. + .22 * sin(vStand.y * 60. + h * 30.)) - .5);
    float thread_ = step(h, .5 * uSoaked.z + .12) * (1. - smoothstep(.1, .3, across)) * smoothstep(0., .5, run) * smoothstep(1., .9, run) * soak * near;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + vec3(.1, .12, .14), thread_ * .8);
    roughnessFactor = mix(roughnessFactor, .06, thread_);
  }
  // Running through it throws it up his legs.
  { float shin = smoothstep(.78, .12, vStand.y) * max(air.x * step(uBlown.w, .5), uBlown.w > .5 && uBlown.w < 1.5 ? .75 : 0.);
    // Shoes and socks are packed with it.
    shin = max(shin, uBlown.w > .5 && uBlown.w < 1.5 ? smoothstep(.3, .08, vStand.y) * 1.1 : 0.);
    float spot = max(smoothstep(.62, .72, wetNoise(vStand * 34.)), smoothstep(.95, .35, wetNoise(vStand * 9.) + vStand.y * 1.6)) * shin;
    if (uBlown.w < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, uBlown.w > .5 ? vec3(.84, .88, .94) : vec3(.1, .062, .034), spot * .85); }
  // Beads on a helmet and on skin, running down while it rains.
  if (near > 0. && hard + bare > .5) {
    float bead = smoothstep(.72, .8, wetNoise(vec3(vStand.x, vStand.y + uSoaked.w * .02 * uSoaked.z, vStand.z) * 120.)) * soak * near;
    normal = normalize(normal + vec3(dFdx(bead), dFdy(bead), 0.) * .55);
    roughnessFactor = mix(roughnessFactor, .08, bead);
  }
  // Every drop that lands on him: a small ring that opens and is gone.
  if (uSoaked.z > .01 && near > 0. && up > -.1) {
    vec3 g = vStand * 26., c = floor(g); float h = wetHash(c), beat = uSoaked.w * (2.2 + 2. * h) + h * 37., age = fract(beat), d = length(fract(g) - .5);
    float hit = step(wetHash(c + floor(beat) * .37), uSoaked.z * .3) * smoothstep(-.1, .45, up) * (1. - age) * near;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .87, .93), hit * (1. - smoothstep(.05, .13, abs(d - age * .4))) * .85);
  }
  // Dust, thickest where the wind meets him.
  if (air.z > .001) {
    float windward = dot(normal, normalize((viewMatrix * vec4(-uBlown.x, .3, -uBlown.y, 0.)).xyz + 1e-5));
    float grit = air.z * (.35 + .65 * smoothstep(-.3, .7, windward)) * (.55 + .6 * wetNoise(vStand * 11.));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .29, .16), clamp(grit * 1.05, 0., .88));
    roughnessFactor = mix(roughnessFactor, .97, clamp(grit, 0., 1.));
  }
  // Snow, a flake at a time, then patches of it, then a cap on his shoulders.
  if (air.y > .001) {
    float side_ = dot(normal, normalize((viewMatrix * vec4(-uBlown.x, .2, -uBlown.y, 0.)).xyz + 1e-5));
    float cover = air.y * mix(.7, 1.3, smoothstep(-.5, .6, side_)) * smoothstep(-.05, .75, up + wetNoise(vStand * 22.) * .4 - .1);
    vec3 g = vStand * 74.; float flake = step(wetHash(floor(g)), cover * .8) * (1. - smoothstep(.3, .52, length(fract(g) - .5)));
    float crumb_ = wetNoise(vStand * 58.) * .5 + wetNoise(vStand * 131.) * .5, patch_ = smoothstep(.56, .7, wetNoise(vStand * 12.) * .42 + cover * .62 + (crumb_ - .5) * .42);
    float lie = clamp(max(patch_, mix(cover * .7, flake, near)), 0., 1.) * mix(.96, .5, bare) * ${still};
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9) * (.82 + .3 * crumb_), lie);
    normal = normalize(normal + vec3(dFdx(crumb_), dFdy(crumb_), 0.) * lie * near * .9);
    roughnessFactor = mix(roughnessFactor, .85, lie);
  }
  // What he lay in.
  if (air.w > .001) {
    float where_ = wetNoise(vStand * 5.5 + 3.) * .62 + wetNoise(vStand * 19.) * .38 + .1 * smoothstep(.75, .3, vStand.y);
    float cake = smoothstep(.98 - .62 * air.w, 1.12 - .56 * air.w, where_ + .12) * mix(1., .7, hard);
    vec3 of = uBlown.w > 1.5 ? vec3(.4, .27, .15) : uBlown.w > .5 ? vec3(.86, .9, .95) : vec3(.085, .05, .026) * (.7 + .7 * wetNoise(vStand * 40.));
    diffuseColor.rgb = mix(diffuseColor.rgb, of, cake * .9);
    roughnessFactor = mix(roughnessFactor, uBlown.w > .5 ? .92 : .42, cake);
  }
} }
`;
