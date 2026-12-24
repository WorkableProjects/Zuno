/** What the weather leaves on people: soaked cloth goes dark and shines, water beads on helmets and skin, snow settles on whatever faces up. */
import * as THREE from "three";

/** x soaked, y snow lying, z rain falling now, w seconds. Every man on the field and along it reads the same numbers. */
export const SOAKED = { value: new THREE.Vector4() };
export const WET_HEAD = /* glsl */ `
uniform vec4 uSoaked;
varying vec3 vStand;
float wetHash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wetNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(wetHash(i), wetHash(i + vec3(1, 0, 0)), f.x), mix(wetHash(i + vec3(0, 1, 0)), wetHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(wetHash(i + vec3(0, 0, 1)), wetHash(i + vec3(1, 0, 1)), f.x), mix(wetHash(i + vec3(0, 1, 1)), wetHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
/** `still` is how well snow stays where it lands: hardly at all on hands and feet. Goes after the normal is known and before the light is worked out. `hard` is 1 on shells, `bare` 1 on skin. */
export const wetBody = (hard: string, bare: string, still = "1.") => /* glsl */ `
if (uSoaked.x + uSoaked.y > .001) {
  float hard = ${hard}, bare = ${bare}, up = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
  // Shoulders and chest soak first, in patches.
  float soak = uSoaked.x * smoothstep(.15, .6, wetNoise(vStand * 7.) * .6 + uSoaked.x * .5 + up * .2);
  diffuseColor.rgb *= mix(1., mix(.58, .84, bare), soak * (1. - hard));
  roughnessFactor = mix(roughnessFactor, mix(mix(.46, .3, bare), roughnessFactor * .6, hard), soak);
  // Beads on a helmet and on skin, running down while it rains.
  float near = 1. - smoothstep(9., 22., length(vViewPosition));
  if (near > 0. && hard + bare > .5) {
    float bead = smoothstep(.72, .8, wetNoise(vec3(vStand.x, vStand.y + uSoaked.w * .02 * uSoaked.z, vStand.z) * 120.)) * soak * near;
    normal = normalize(normal + vec3(dFdx(bead), dFdy(bead), 0.) * .55);
    roughnessFactor = mix(roughnessFactor, .08, bead);
  }
  float lie = uSoaked.y * smoothstep(.35, 1., up + wetNoise(vStand * 22.) * .3 - .15) * mix(.85, .4, bare) * ${still};
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .95), lie);
  roughnessFactor = mix(roughnessFactor, .8, lie);
}
`;
