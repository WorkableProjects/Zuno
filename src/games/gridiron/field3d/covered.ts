import type * as THREE from "three";
import { DRENCHED, LYING } from "./look";

/** Snow lies on whatever faces up, more on the side the wind comes from; rain makes it dark and smooth. `up` and `at` are the world's. */
const COVERED_HEAD = "uniform float uLying, uDrench;\nvarying vec3 vTopN, vTopP;\n";
const coveredBody = (dry: string) => `{ float top = smoothstep(.35, .85, normalize(vTopN).y), lump = fract(sin(dot(floor(vTopP.xz * 3.), vec2(12.9898, 78.233))) * 43758.5453), lies = smoothstep(.02, .3, uLying) * smoothstep(.55 - uLying * .5, .8 - uLying * .4, top * (.8 + .2 * lump + .1 * normalize(vTopN).x));
  diffuseColor.rgb *= 1. - .34 * uDrench * (1. - lies); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .82, .87), lies * ${dry}); }`;
export function covered(m: THREE.Material, much = ".95") {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.();
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r);
    s.uniforms.uLying = LYING; s.uniforms.uDrench = DRENCHED;
    s.vertexShader = "varying vec3 vTopN, vTopP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvTopN = mat3(modelMatrix) * normal; vTopP = (modelMatrix * vec4(position, 1.)).xyz;");
    s.fragmentShader = COVERED_HEAD + s.fragmentShader.replace("#include <roughnessmap_fragment>", `${coveredBody(much)}\n#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .26, uDrench * .8);`).replace("#include <specularmap_fragment>", `${coveredBody(much)}\n#include <specularmap_fragment>`);
  };
  m.customProgramCacheKey = () => `covered-${much}-${key ?? ""}`;
  return m;
}
