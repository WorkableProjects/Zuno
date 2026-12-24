/** The bodies on the sidelines: two low-detail shapes with joints, bent in the vertex shader. */
import { SOAKED, WET_HEAD, wetBody } from "./wet";
import * as THREE from "three";
import { Mesher, type Rgb } from "./mesher";
import type { V3 } from "./look";

/** Which colour a piece takes. */
const SLOT = { top: 0, legs: 1, head: 2, skin: 3, dark: 4, trim: 5 } as const;
type Slot = keyof typeof SLOT;
const slot = (s: Slot, shade = 1): Rgb => [SLOT[s] / 8, shade, 0];
/** What a piece moves with. */
const BONE = { root: 0, torso: 1, head: 2, thighL: 3, shinL: 4, thighR: 5, shinR: 6, armL: 7, foreL: 8, armR: 9, foreR: 10 } as const;
/** Things a person can have or not. Each is one bit of `gear`. */
export const GEAR = { helmet: 1, carry: 2, bottle: 4, parka: 8, cap: 16, set: 32, sheet: 64, stripes: 128, bag: 256, ball: 512 } as const;

function body(player: boolean): THREE.BufferGeometry {
  const m = new Mesher();
  /** Everything `draw` adds moves with `bone`, and shows only with `need` when that is given. */
  const part = (bone: keyof typeof BONE, draw: () => void, need?: keyof typeof GEAR) => {
    const from = m.col.length;
    draw();
    const code = BONE[bone] + (need ? 16 * (Math.log2(GEAR[need]) + 1) : 0);
    for (let k = from + 2; k < m.col.length; k += 3) m.col[k] = code;
  };
  const ball = (at: V3, size: V3, c: Rgb, w = 6, h = 5) => m.shape(new THREE.SphereGeometry(1, w, h).scale(...size).translate(...at), c);
  const wide = player ? 1.18 : 1;
  for (const [s, thigh, shin, upper, fore] of [[-1, "thighL", "shinL", "armL", "foreL"], [1, "thighR", "shinR", "armR", "foreR"]] as const) {
    part(thigh, () => m.tube([[s * 0.1, 0.96, 0], [s * 0.12, 0.5, 0.01]], [0.115, 0.08], slot("legs"), 6));
    part(shin, () => {
      m.tube([[s * 0.12, 0.5, 0.01], [s * 0.13, 0.09, 0]], [0.08, 0.055], slot("legs"), 6);
      if (player) m.tube([[s * 0.127, 0.36, 0.005], [s * 0.13, 0.1, 0]], [0.072, 0.06], slot("trim"), 5);
      m.box([s * 0.13, 0.045, 0.06], [0.1, 0.09, 0.27], slot("dark"));
    });
    const sh = SHOULDER * s;
    const el = (SHOULDER + 0.04) * s;
    part(upper, () => m.tube([[sh, 1.38, 0], [el, 1.1, 0]], [0.072, 0.055], slot("top", 0.95), 6));
    part(fore, () => {
      m.tube([[el, 1.1, 0], [el + s * 0.01, 0.84, 0]], [0.05, 0.036], slot("skin"), 5);
      ball([el + s * 0.01, 0.81, 0], [0.042, 0.052, 0.042], slot("skin"), 5, 4);
    });
    part("torso", () => ball([s * (player ? 0.19 : 0.17), player ? 1.4 : 1.38, 0], player ? [0.14, 0.095, 0.145] : [0.09, 0.08, 0.09], slot("top", 1.05)));
  }
  part("torso", () => m.tube([[0, 0.9, 0], [0, 1.08, 0], [0, 1.32, 0], [0, 1.47, -0.01]], [0.155, 0.15, 0.2 * wide, 0.08], slot("top"), 8));
  part("head", () => ball([0, 1.61, 0.01], [0.095, 0.125, 0.11], slot("skin"), 7, 6));
  part("head", () => ball([0, 1.66, -0.015], [0.103, 0.09, 0.115], slot("dark", 2), 7, 5));
  part("torso", () => {
    m.tube([[0, 0.66, 0], [0, 1.0, 0], [0, 1.34, -0.02], [0, 1.52, -0.05]], [0.24, 0.205, 0.27 * wide, 0.13], slot("top", 0.8), 9);
    ball([0, 1.55, -0.1], [0.14, 0.13, 0.11], slot("top", 0.8));
    m.tube([[0, 0.9, 0.2], [0, 1.4, 0.22]], 0.014, slot("trim"), 3);
  }, "parka");
  part("head", () => {
    ball([0, 1.665, -0.005], [0.108, 0.088, 0.122], slot("head"), 8, 5);
    m.box([0, 1.675, 0.13], [0.15, 0.015, 0.1], slot("head", 0.9));
  }, "cap");
  part("foreR", () => m.tube([[SHOULDER + 0.05, 0.74, 0.05], [SHOULDER + 0.05, 0.93, 0.05]], [0.036, 0.022], slot("trim", 1.4), 5), "bottle");
  if (player) {
    part("head", () => {
      ball([0, 1.645, -0.002], [0.138, 0.15, 0.156], slot("head"), 9, 7);
      ball([0, 1.6, 0.084], [0.084, 0.082, 0.08], slot("skin", 0.55), 6, 5);
      m.tube([[0, 1.6, -0.154], [0, 1.72, -0.11], [0, 1.797, 0], [0, 1.74, 0.11], [0, 1.67, 0.152]], 0.014, slot("trim"), 4);
      for (const h of [1.6, 1.545]) m.tube([[-0.11, h, 0.08], [0, h, 0.185], [0.11, h, 0.08]], 0.011, slot("dark", 2.5), 3);
    }, "helmet");
    part("foreL", () => {
      ball([-SHOULDER - 0.09, 0.72, 0.02], [0.12, 0.13, 0.14], slot("head"), 8, 6);
      m.tube([[-SHOULDER - 0.19, 0.69, 0.09], [-SHOULDER - 0.09, 0.68, 0.17], [-SHOULDER + 0.01, 0.69, 0.09]], 0.011, slot("dark", 2.5), 3);
    }, "carry");
  } else {
    part("head", () => {
      m.tube([[-0.115, 1.6, 0], [-0.09, 1.72, 0], [0, 1.77, 0], [0.09, 1.72, 0], [0.115, 1.6, 0]], 0.016, slot("dark"), 4);
      for (const s of [-1, 1]) ball([s * 0.11, 1.61, 0], [0.025, 0.045, 0.04], slot("dark"), 5, 4);
      m.tube([[-0.115, 1.58, 0.01], [-0.07, 1.53, 0.11]], 0.008, slot("dark"), 3);
    }, "set");
    part("foreL", () => m.box([-SHOULDER - 0.01, 0.8, 0.07], [0.24, 0.3, 0.015], slot("trim", 1.5)), "sheet");
    part("torso", () => {
      for (const x of [-0.1, 0, 0.1]) m.tube([[x, 0.93, 0.155 - Math.abs(x) * 0.3], [x, 1.3, 0.202 - Math.abs(x) * 0.4], [x, 1.42, 0.13]], 0.022, slot("dark"), 3);
      for (const x of [-0.1, 0, 0.1]) m.tube([[x, 0.93, -0.155 + Math.abs(x) * 0.3], [x, 1.3, -0.202 + Math.abs(x) * 0.4], [x, 1.42, -0.13]], 0.022, slot("dark"), 3);
    }, "stripes");
    part("foreR", () => {
      m.box([SHOULDER + 0.07, 0.68, 0], [0.16, 0.2, 0.3], slot("trim", 0.9));
    }, "bag");
    part("foreR", () => ball([SHOULDER + 0.04, 0.8, 0.09], [0.09, 0.09, 0.14], [SLOT.skin / 8, 0.35, 0]), "ball");
  }
  const g = m.geometry();
  g.deleteAttribute("uv");
  return g;
}
const SHOULDER = 0.255;

/** Turns a corner about its joints. Shared by the drawing and the shadows. */
const BEND = /* glsl */ `
attribute vec4 iA, iB, iC, iD;
attribute float iGear;
vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
void bend(inout vec3 p, inout vec3 n, vec3 code) {
  float k = floor(code.b + .5);
  float bone = mod(k, 16.), need = floor(k / 16.);
  if (need > .5 && mod(floor(iGear / exp2(need - 1.)), 2.) < .5) { p = vec3(0.); return; }
  if (bone > 2.5 && bone < 6.5) {
    float s = bone < 4.5 ? -1. : 1.;
    vec2 a = bone < 4.5 ? iA.xy : iA.zw;
    vec3 hip = vec3(s * .1, .96, 0.), knee = vec3(s * .12, .5, .01);
    if (mod(bone, 2.) < .5) { p = knee + rx(p - knee, a.y); n = rx(n, a.y); }
    p = hip + rx(p - hip, -a.x); n = rx(n, -a.x);
  }
  if (bone > 6.5) {
    float s = bone < 8.5 ? -1. : 1.;
    vec3 a = bone < 8.5 ? iB.xyz : iC.xyz;
    vec3 sh = vec3(s * ${SHOULDER.toFixed(3)}, 1.38, 0.), el = vec3(s * ${(SHOULDER + 0.04).toFixed(3)}, 1.1, 0.);
    if (mod(bone, 2.) < .5) { p = el + rx(p - el, -a.z); n = rx(n, -a.z); }
    p = sh + rz(rx(p - sh, -a.x), s * a.y); n = rz(rx(n, -a.x), s * a.y);
  }
  if (bone > 1.5 && bone < 2.5) {
    vec3 neck = vec3(0., 1.5, 0.);
    p = neck + ry(rx(p - neck, iD.y), iD.x); n = ry(rx(n, iD.y), iD.x);
  }
  if (bone > .5 && (bone < 2.5 || bone > 6.5)) {
    vec3 waist = vec3(0., .95, 0.);
    p = waist + ry(rx(p - waist, iB.w), iC.w); n = ry(rx(n, iB.w), iC.w);
  }
  p.y += iD.w - iD.z;
}
`;

/** Lit and shadow materials that pose each person from their own numbers. */
export function figureMaterials(): { skin: THREE.MeshStandardMaterial; shadow: THREE.MeshDepthMaterial } {
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  skin.onBeforeCompile = (s) => {
    s.uniforms.uSoaked = SOAKED;
    s.fragmentShader = WET_HEAD + s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${wetBody("0.", "0.")}`);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec3 iCol;
        attribute vec2 iCol2;
        ${BEND}
        varying vec3 vStand;
        vec3 posed;`)
      .replace("#include <color_vertex>", `float w = floor(color.r * 8. + .5);
        float packed = w < .5 ? iCol.x : w < 1.5 ? iCol.y : w < 2.5 ? iCol.z : w < 3.5 ? iCol2.y : iCol2.x;
        vec3 rgb = mod(floor(packed / vec3(65536., 256., 1.)), 256.) / 255.;
        vColor.rgb = (w > 3.5 && w < 4.5 ? vec3(.012) : pow(rgb, vec3(2.2))) * color.g;`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        posed = position;
        bend(posed, objectNormal, color);`)
      .replace("#include <begin_vertex>", "vec3 transformed = posed; vStand = position + iCol2.xyx * .001;");
  };
  const shadow = new THREE.MeshDepthMaterial();
  shadow.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec3 color;\n${BEND}`)
      .replace("#include <begin_vertex>", `vec3 transformed = position;
        vec3 unused = vec3(0., 1., 0.);
        bend(transformed, unused, color);`);
  };
  return { skin, shadow };
}

/** Many people with one shape, each with their own colours, pose and place. */
export class Figures {
  readonly mesh: THREE.InstancedMesh;
  /** 16 numbers a person: the joints, in the order of `J`. */
  readonly pose: THREE.InstancedInterleavedBuffer;
  readonly gear: THREE.InstancedBufferAttribute;

  constructor(player: boolean, people: Array<{ top: string; legs: string; head: string; trim: string; skin: string }>, mats: ReturnType<typeof figureMaterials>) {
    const geo = body(player);
    const n = people.length;
    const c = new THREE.Color();
    const pack = (hex: string) => c.set(hex).getHex();
    geo.setAttribute("iCol", new THREE.InstancedBufferAttribute(Float32Array.from(people.flatMap((p) => [pack(p.top), pack(p.legs), pack(p.head)])), 3));
    geo.setAttribute("iCol2", new THREE.InstancedBufferAttribute(Float32Array.from(people.flatMap((p) => [pack(p.trim), pack(p.skin)])), 2));
    this.pose = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 16), 16);
    this.pose.setUsage(THREE.DynamicDrawUsage);
    ["iA", "iB", "iC", "iD"].forEach((name, i) => geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.pose, 4, i * 4)));
    this.gear = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.gear.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("iGear", this.gear);
    this.mesh = new THREE.InstancedMesh(geo, mats.skin, n);
    this.mesh.customDepthMaterial = mats.shadow;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
