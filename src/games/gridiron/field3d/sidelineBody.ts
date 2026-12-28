/** The bodies on the sidelines: two low-detail shapes with joints, bent in the vertex shader. */
import { BLOWN, SOAKED, WET_HEAD, wetBody } from "./wet";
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
export const GEAR = { helmet: 1, carry: 2, bottle: 4, parka: 8, cap: 16, set: 32, sheet: 64, stripes: 128, bag: 256, ball: 512, cape: 1024 } as const;

/** Which of the seven strokes of a block number each figure from 0 to 9 has: top, right up, right down, bottom, left down, left up, middle. */
const STROKES = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
function body(player: boolean): THREE.BufferGeometry {
  const m = new Mesher();
  /** Everything `draw` adds moves with `bone`, and shows only with `need` when that is given. `deep` squeezes it front to back: nobody is a barrel. */
  const part = (bone: keyof typeof BONE, draw: () => void, need?: keyof typeof GEAR | number, deep = 1) => {
    const from = m.col.length;
    draw();
    const code = BONE[bone] + (need === undefined ? 0 : 16 * (typeof need === "number" ? need : Math.log2(GEAR[need]) + 1));
    for (let k = from + 2; k < m.col.length; k += 3) { m.col[k] = code; if (deep !== 1) m.pos[k] *= deep; }
  };
  const ball = (at: V3, size: V3, c: Rgb, w = 6, h = 5) => m.shape(new THREE.SphereGeometry(1, w, h).scale(...size).translate(...at), c);
  for (const [s, thigh, shin, upper, fore] of [[-1, "thighL", "shinL", "armL", "foreL"], [1, "thighR", "shinR", "armR", "foreR"]] as const) {
    part(thigh, () => {
      m.tube([[s * 0.095, 0.98, 0], [s * 0.115, 0.82, 0.006], [s * 0.118, 0.66, 0.012], [s * 0.12, 0.5, 0.01]], player ? [0.112, 0.112, 0.09, 0.071] : [0.105, 0.104, 0.09, 0.076], slot("legs"), 8);
      if (player) ball([s * 0.122, 0.525, 0.052], [0.056, 0.075, 0.036], slot("legs", 0.95), 6, 4);
    });
    part(shin, () => {
      if (player) {
        m.tube([[s * 0.12, 0.5, 0.01], [s * 0.121, 0.42, -0.002]], [0.075, 0.07], slot("legs", 0.92), 8);
        m.tube([[s * 0.121, 0.43, -0.004], [s * 0.126, 0.33, -0.016], [s * 0.13, 0.1, 0]], [0.066, 0.07, 0.042], slot("trim"), 8);
      } else m.tube([[s * 0.12, 0.5, 0.01], [s * 0.125, 0.3, -0.004], [s * 0.13, 0.07, 0]], [0.078, 0.078, 0.07], slot("legs", 0.96), 8);
      ball([s * 0.132, 0.05, 0.055], [0.05, 0.05, 0.135], slot("dark", player ? 3 : 1.5), 8, 4);
      m.box([s * 0.132, 0.012, 0.055], [0.094, 0.024, 0.262], slot(player ? "trim" : "dark", player ? 1.1 : 5));
    });
    const sh = SHOULDER * s;
    const el = (SHOULDER + 0.04) * s;
    part(upper, () => {
      // A short sleeve that ends above the elbow, then the arm.
      m.tube([[sh * 0.96, 1.4, 0], [sh + s * 0.016, 1.27, 0], [sh + s * 0.024, 1.215, 0]], player ? [0.088, 0.08, 0.079] : [0.074, 0.07, 0.068], slot("top", 0.95), 8);
      if (player) m.tube([[sh + s * 0.0235, 1.232, 0], [sh + s * 0.0255, 1.212, 0]], 0.081, slot("trim"), 8);
      m.tube([[sh + s * 0.02, 1.235, 0], [sh + s * 0.03, 1.17, 0.002], [el, 1.1, 0]], [0.056, 0.056, 0.045], slot("skin", 0.96), 7);
    });
    part(fore, () => {
      m.tube([[el, 1.1, 0], [el + s * 0.004, 1.03, 0.003], [el + s * 0.01, 0.865, 0]], [0.045, 0.047, 0.027], slot("skin"), 7);
      ball([el + s * 0.011, 0.815, 0.004], [0.024, 0.052, 0.038], player ? slot("trim", 0.9) : slot("skin"), 7, 5);
      m.tube([[el - s * 0.004, 0.84, 0.03], [el - s * 0.012, 0.795, 0.05]], [0.013, 0.01], player ? slot("trim", 0.85) : slot("skin"), 4);
    });
    // Shoulder pads stand out and up under the jersey; without them a shoulder is just a shoulder.
    part("torso", () => (player ? ball([s * 0.186, 1.402, -0.002], [0.12, 0.066, 0.122], slot("top"), 12, 8) : ball([s * 0.185, 1.385, 0], [0.085, 0.07, 0.085], slot("top", 1.02), 7, 5)));
  }
  part("torso", () => m.tube([[0, 0.93, 0], [0, 1.02, 0], [0, 1.16, 0.004], [0, 1.31, 0.004], [0, 1.41, -0.002], [0, 1.475, -0.012]], player ? [0.158, 0.15, 0.182, 0.226, 0.232, 0.104] : [0.166, 0.17, 0.182, 0.2, 0.178, 0.076], slot("top"), 14), undefined, player ? 0.74 : 0.76);
  part("torso", () => m.tube([[0, 0.905, 0], [0, 0.945, 0]], 0.17, slot("dark", player ? 1 : 6), 12), undefined, 0.78);
  part("torso", () => m.tube([[0, 1.44, -0.012], [0, 1.54, 0.004]], [0.062, 0.054], slot("skin", 0.86), 8));
  if (!player) part("torso", () => { m.tube([[-0.05, 1.468, 0.05], [0, 1.44, 0.085], [0.05, 1.468, 0.05]], 0.013, slot("trim"), 4); m.tube([[0, 1.44, 0.108], [0, 1.27, 0.15]], 0.006, slot("trim", 0.9), 3); });
  part("head", () => {
    // Face: a jaw under a skull, nose, ears, eyes and a mouth.
    ball([0, 1.625, -0.006], [0.078, 0.092, 0.094], slot("skin"), 10, 7); ball([0, 1.575, 0.018], [0.063, 0.06, 0.068], slot("skin", 0.98), 9, 6);
    m.box([0, 1.598, 0.092], [0.021, 0.034, 0.022], slot("skin", 0.94));
    for (const s of [-1, 1]) { ball([s * 0.08, 1.603, -0.004], [0.011, 0.024, 0.016], slot("skin", 0.86), 5, 4); m.box([s * 0.03, 1.621, 0.084], [0.021, 0.01, 0.008], slot("dark")); m.box([s * 0.031, 1.636, 0.085], [0.028, 0.006, 0.008], slot("dark", 1.6)); }
    m.box([0, 1.561, 0.083], [0.036, 0.007, 0.008], slot("skin", 0.42));
  });
  part("head", () => ball([0, 1.655, -0.022], [0.0845, 0.074, 0.094], slot("dark", 2), 9, 6));
  part("torso", () => {
    m.tube([[0, 0.68, 0], [0, 1.0, 0], [0, 1.3, -0.01], [0, 1.44, -0.03], [0, 1.52, -0.05]], player ? [0.25, 0.235, 0.29, 0.25, 0.12] : [0.24, 0.215, 0.25, 0.2, 0.1], slot("top", 0.8), 12);
    ball([0, 1.52, -0.12], [0.13, 0.1, 0.12], slot("top", 0.8), 8, 5);
    m.tube([[0, 0.72, 0.252], [0, 1.0, 0.24], [0, 1.4, 0.262]], 0.012, slot("trim"), 3);
  }, "parka", 0.84);
  // A rain cape: one wide sheet to the knees, with the hood up.
  part("torso", () => { m.tube([[0, 0.56, 0], [0, 0.95, 0], [0, 1.28, 0], [0, 1.45, -0.01], [0, 1.52, -0.02]], [0.36, 0.32, 0.31, 0.2, 0.1], slot("trim", 0.55), 14); }, "cape", 0.8);
  part("head", () => ball([0, 1.65, -0.03], [0.112, 0.118, 0.116], slot("trim", 0.5), 10, 7), "cape");
  part("head", () => {
    ball([0, 1.664, -0.008], [0.092, 0.083, 0.104], slot("head"), 12, 6);
    ball([0, 1.664, 0.1], [0.066, 0.009, 0.066], slot("head", 0.82), 10, 4);
    m.box([0, 1.69, 0.092], [0.046, 0.032, 0.008], slot("trim"));
  }, "cap");
  part("foreR", () => { m.tube([[SHOULDER + 0.05, 0.75, 0.055], [SHOULDER + 0.05, 0.9, 0.055]], 0.034, slot("trim", 1.4), 8); m.tube([[SHOULDER + 0.05, 0.9, 0.055], [SHOULDER + 0.05, 0.94, 0.055]], [0.03, 0.01], slot("head"), 8); }, "bottle");
  if (player) {
    const shell = (cx: number, cy: number, cz: number, k = 1) => {
      ball([cx, cy, cz], [0.114 * k, 0.122 * k, 0.137 * k], slot("head"), 14, 9);
      m.tube(Array.from({ length: 8 }, (_, i): V3 => { const a = -1.9 + (i / 7) * 3.1; return [cx, cy + Math.cos(a) * 0.1185 * k, cz + Math.sin(a) * 0.1335 * k]; }), 0.0125 * k, slot("trim"), 5);
      for (const s of [-1, 1]) ball([cx + s * 0.108 * k, cy - 0.032 * k, cz - 0.012], [0.01, 0.019, 0.017], slot("dark", 1.5), 6, 4);
      for (const [h, out] of [[-0.045, 0.176], [-0.078, 0.18], [-0.108, 0.17]] as const) m.tube([[cx - 0.106 * k, cy + h * 0.72, cz + 0.06], [cx - 0.062, cy + h, cz + out * 0.9], [cx, cy + h, cz + out], [cx + 0.062, cy + h, cz + out * 0.9], [cx + 0.106 * k, cy + h * 0.72, cz + 0.06]], 0.0062, slot("trim", 0.8), 4);
      for (const s of [-1, 1]) m.tube([[cx + s * 0.022, cy - 0.04, cz + 0.175], [cx + s * 0.022, cy - 0.11, cz + 0.17]], 0.0055, slot("trim", 0.8), 4);
    };
    // The opening shows the face behind the bars.
    part("head", () => { shell(0, 1.655, -0.012); ball([0, 1.594, 0.055], [0.079, 0.068, 0.072], slot("skin", 0.62), 8, 5); }, "helmet");
    part("foreL", () => shell(-SHOULDER - 0.08, 0.7, 0.03, 0.96), "carry");
    // A towel at the waist.
    part("torso", () => m.box([0.1, 0.82, 0.128], [0.075, 0.2, 0.012], slot("trim", 1.1)));
    // His number, front and back, out of the seven strokes of a block figure.
    for (const back of [false, true]) for (const place of [0, 1]) {
      const [w, h, t] = back ? [0.082, 0.19, 0.024] : [0.066, 0.15, 0.02], y0 = back ? 1.24 : 1.225, cx = (place ? 1 : -1) * (w / 2 + 0.011);
      const at: Array<[number, number, number, number]> = [[0, h / 2, w, t], [w / 2, h / 4, t, h / 2], [w / 2, -h / 4, t, h / 2], [0, -h / 2, w, t], [-w / 2, -h / 4, t, h / 2], [-w / 2, h / 4, t, h / 2], [0, 0, w, t]];
      at.forEach(([x, y, a, b], k) => part("torso", () => {
        const X = cx + x, Y = y0 + y, r = 0.19 + Math.max(0, Math.min(1, (Y - 1.16) / 0.15)) * 0.048, z = (px: number) => Math.sqrt(Math.max(0, r * r - px * px)) * 0.74 + 0.0085, half = a / 2 + (a > b ? t * 0.5 : 0), side = back ? -1 : 1;
        const c = (px: number, py: number): V3 => [px * side, py, z(px) * side], e = b / 2 + (b > a ? t * 0.5 : 0);
        m.quad(c(X - half, Y - e), c(X + half, Y - e), c(X + half, Y + e), c(X - half, Y + e), slot("trim"));
      }, 16 + place * 7 + k));
    }
  } else {
    part("head", () => {
      m.tube([[-0.094, 1.615, 0], [-0.084, 1.71, 0], [0, 1.757, 0], [0.084, 1.71, 0], [0.094, 1.615, 0]], 0.011, slot("dark"), 5);
      for (const s of [-1, 1]) ball([s * 0.095, 1.605, 0], [0.021, 0.038, 0.034], slot("dark"), 8, 5);
      m.tube([[-0.097, 1.585, 0.012], [-0.075, 1.55, 0.08], [-0.028, 1.546, 0.112]], 0.006, slot("dark"), 4);
    }, "set");
    part("foreL", () => { m.box([-SHOULDER - 0.01, 0.8, 0.07], [0.24, 0.3, 0.012], slot("trim", 1.5)); for (let k = 0; k < 5; k++) m.box([-SHOULDER - 0.01, 0.9 - k * 0.05, 0.078], [0.2, 0.024, 0.003], slot(k % 2 ? "head" : "dark", k % 2 ? 1 : 8)); }, "sheet");
    part("torso", () => {
      for (const [x, z] of [[-0.12, 1], [-0.04, 1], [0.04, 1], [0.12, 1], [-0.12, -1], [-0.04, -1], [0.04, -1], [0.12, -1]] as const) m.tube([[x, 0.95, z * 0.166], [x, 1.16, z * 0.184], [x, 1.31, z * 0.2], [x, 1.41, z * 0.175]].map(([a, b, c]): V3 => [a, b, Math.sign(c) * Math.sqrt(Math.max(0, c * c - a * a))]), 0.02, slot("dark"), 3);
    }, "stripes", 0.78);
    part("foreR", () => {
      m.box([SHOULDER + 0.07, 0.68, 0], [0.16, 0.2, 0.3], slot("trim", 0.9)); m.box([SHOULDER + 0.152, 0.69, 0], [0.004, 0.09, 0.03], slot("skin", 2)); m.box([SHOULDER + 0.152, 0.69, 0], [0.004, 0.03, 0.09], slot("skin", 2));
    }, "bag");
    part("foreR", () => ball([SHOULDER + 0.04, 0.8, 0.09], [0.085, 0.085, 0.14], [SLOT.skin / 8, 0.35, 0], 10, 7), "ball");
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
attribute vec2 iNum;
vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
void bend(inout vec3 p, inout vec3 n, vec3 code) {
  float k = floor(code.b + .5);
  float bone = mod(k, 16.), need = floor(k / 16.);
  if (need > 15.5) { float k7 = need - 16.; if (mod(floor((k7 > 6.5 ? iNum.y : iNum.x) / exp2(mod(k7, 7.))), 2.) < .5) { p = vec3(0.); return; } }
  else if (need > .5 && mod(floor(iGear / exp2(need - 1.)), 2.) < .5) { p = vec3(0.); return; }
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
    s.uniforms.uBlown = BLOWN;
    s.fragmentShader = WET_HEAD + s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        // Folds across the shirt and behind the knees, and a little less light in them.
        float near = clamp(1.5 - length(vViewPosition) / 26., 0., 1.), wave = vStand.y * 41. + sin(vStand.x * 19. + vStand.z * 11.) * 2.4, fold = sin(wave) * smoothstep(.1, .3, vStand.y) * smoothstep(1.62, 1.38, vStand.y);
        normal = normalize(normal + (viewMatrix * vec4(sin(vStand.x * 27.) * .3, cos(wave), .2 * fold, 0.)).xyz * .17 * near * smoothstep(1.62, 1.38, vStand.y));
        diffuseColor.rgb *= 1. - .2 * near * (.5 - .5 * fold);
        // Shade where one thing sits on another: under the pads, in the armpits, below the belt and between the legs.
        float ax = abs(vStand.x), under_ = smoothstep(1.37, 1.3, vStand.y) * smoothstep(1.16, 1.28, vStand.y) * smoothstep(.13, .21, ax) + smoothstep(.9, .86, vStand.y) * smoothstep(.72, .84, vStand.y) * smoothstep(.07, .0, ax) + smoothstep(.905, .895, vStand.y) * smoothstep(.85, .89, vStand.y);
        diffuseColor.rgb *= 1. - .38 * clamp(under_, 0., 1.);
        // Seams: down the outside of the leg, round the knee pad, along the sleeve.
        float leg_ = step(.44, vStand.y) * step(vStand.y, .9), seam = leg_ * (1. - smoothstep(.004, .012, abs(vStand.z + .012))) * smoothstep(.16, .19, ax) + leg_ * smoothstep(.02, .0, abs(abs(vStand.y - .56) - .07)) * step(.03, vStand.z) * .5;
        diffuseColor.rgb *= 1. - .3 * near * clamp(seam, 0., 1.);
      }
      ${wetBody("0.", "0.")}`);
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

  constructor(player: boolean, people: Array<{ top: string; legs: string; head: string; trim: string; skin: string; num?: number }>, mats: ReturnType<typeof figureMaterials>) {
    const geo = body(player);
    const n = people.length;
    const c = new THREE.Color();
    const pack = (hex: string) => c.set(hex).getHex();
    geo.setAttribute("iCol", new THREE.InstancedBufferAttribute(Float32Array.from(people.flatMap((p) => [pack(p.top), pack(p.legs), pack(p.head)])), 3));
    geo.setAttribute("iCol2", new THREE.InstancedBufferAttribute(Float32Array.from(people.flatMap((p) => [pack(p.trim), pack(p.skin)])), 2));
    geo.setAttribute("iNum", new THREE.InstancedBufferAttribute(Float32Array.from(people.flatMap((p) => { const n = p.num ?? 0; return n > 9 ? [STROKES[Math.floor(n / 10) % 10], STROKES[n % 10]] : [0, STROKES[n % 10]]; })), 2));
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
