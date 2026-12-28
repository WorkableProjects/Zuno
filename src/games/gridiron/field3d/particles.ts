/** Smoke, sparks, flame and confetti: one shader, one draw call a batch, everything a function of time. */
import * as THREE from "three";
import type { V3 } from "./look";

export interface Bit {
  at: V3;
  v: V3;
  /** Seconds in. */
  born: number;
  life: number;
  size: number;
  color: THREE.Color;
}
export interface Batch {
  look: "smoke" | "spark" | "confetti";
  /** Pull on every bit, and how quickly the air stops it. */
  fall: number;
  drag: number;
  /** How many times bigger it gets. */
  grow?: number;
  /** Starts over after this many seconds. 0 plays once. */
  loop?: number;
  strength?: number;
  bits: Bit[];
}

const VERT = /* glsl */ `
attribute vec3 at, v, tint;
attribute vec4 how; // born, life, size, chance
uniform float uT, uLoop, uFall, uDrag, uGrow;
uniform int uLook;
varying vec2 vQ;
varying vec4 vC;
varying float vR;
void main() {
  float age = uLoop > 0. ? mod(uT - how.x, uLoop) : uT - how.x;
  if (uT < how.x || age > how.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float u = age / how.y;
  float slow = (1. - exp(-uDrag * age)) / uDrag;
  vec3 end = vec3(0., -uFall / uDrag, 0.);
  vec3 p = at + end * age + (v - end) * slow;
  if (uLook == 2) p.xz += vec2(sin(age * 2.1 + how.w * 40.), cos(age * 1.7 + how.w * 31.)) * .35;
  bool down = p.y < .03;
  if (uLook == 2) p.y = max(p.y, .03 + how.w * .02);
  vec4 m = viewMatrix * vec4(p, 1.);
  float r = how.z * mix(1., uGrow, uLook == 0 ? sqrt(u) : u);
  vec2 q = position.xy;
  float turn = how.w * 6.28 + age * (uLook == 0 ? .3 : 0.);
  float c = cos(turn), s = sin(turn);
  float lit = 1.;
  if (uLook == 2) {
    float flip = down ? .9 : cos(age * (5. + how.w * 6.) + how.w * 50.);
    lit = .55 + .45 * abs(flip);
    m.xy += mat2(c, s, -s, c) * (q * vec2(1., 1.6 * flip) * r);
  } else if (uLook == 1) {
    vec3 now = (viewMatrix * vec4(end + (v - end) * exp(-uDrag * age), 0.)).xyz;
    vec2 dir = normalize(now.xy + 1e-4);
    m.xy += dir * q.y * r * (1. + length(now.xy) * .22) + vec2(-dir.y, dir.x) * q.x * r;
  } else m.xy += mat2(c, s, -s, c) * q * r;
  vQ = q;
  vR = how.w;
  float a = uLook == 0 ? smoothstep(0., .12, u) * (1. - smoothstep(.35, 1., u)) * smoothstep(3.5, 9., -m.z) : uLook == 1 ? 1. - u * u : 1. - smoothstep(.85, 1., u);
  vC = vec4(tint * lit, a);
  gl_Position = projectionMatrix * m;
}`;
const FRAG = /* glsl */ `
uniform int uLook;
uniform float uK;
varying vec2 vQ;
varying vec4 vC;
varying float vR;
void main() {
  float a = 1.;
  float d = length(vQ);
  if (uLook == 0) {
    float n = sin(vQ.x * 5. + vR * 30.) * sin(vQ.y * 6. + vR * 17.) * .5 + sin((vQ.x + vQ.y) * 9. + vR * 9.) * .25;
    a = smoothstep(1., .1, d + n * .22) * .36;
  } else if (uLook == 1) a = smoothstep(1., 0., d);
  a *= vC.a * uK;
  if (a < .004) discard;
  gl_FragColor = vec4(vC.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Particles {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private mat: THREE.ShaderMaterial;
  constructor(b: Batch) {
    const n = b.bits.length;
    this.geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.instanceCount = n;
    const put = (name: string, size: number, of: (x: Bit, i: number) => number[]) => this.geo.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(b.bits.flatMap(of)), size));
    put("at", 3, (x) => x.at);
    put("v", 3, (x) => x.v);
    put("tint", 3, (x) => [x.color.r, x.color.g, x.color.b]);
    put("how", 4, (x, i) => [x.born, x.life, x.size, (i * 0.618034) % 1]);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: b.look === "confetti", side: THREE.DoubleSide, forceSinglePass: true,
      blending: b.look === "spark" ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uT: { value: 0 }, uLoop: { value: b.loop ?? 0 }, uFall: { value: b.fall }, uDrag: { value: b.drag }, uGrow: { value: b.grow ?? 1 }, uLook: { value: { smoke: 0, spark: 1, confetti: 2 }[b.look] }, uK: { value: b.strength ?? 1 } },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = b.look === "smoke" ? 11 : 12;
  }
  set t(v: number) {
    this.mat.uniforms.uT.value = v;
  }
}

const BEAM_V = /* glsl */ `
varying float vS;
varying vec3 vN, vE;
void main() {
  vS = uv.y;
  vec4 m = modelViewMatrix * vec4(position, 1.);
  vN = normalize(normalMatrix * normal);
  vE = normalize(-m.xyz);
  gl_Position = projectionMatrix * m;
}`;
const BEAM_F = /* glsl */ `
uniform vec3 uC;
uniform float uK;
varying float vS;
varying vec3 vN, vE;
void main() {
  float edge = abs(dot(normalize(vN), normalize(vE)));
  gl_FragColor = vec4(uC, pow(clamp(edge, 1e-4, 1.), 2.4) * pow(clamp(vS, 1e-4, 1.), 1.7) * uK);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** A shaft of light from a lamp to a spot, with the pool it makes on the grass. */
export class Beam {
  readonly group = new THREE.Group();
  private cone: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private pool: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private to = new THREE.Vector3();
  constructor(private from: THREE.Vector3, color: THREE.Color, private wide = 2.6, strength = 1) {
    const mat = (v: string, f: string, k: number) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { uC: { value: color }, uK: { value: k * strength } } });
    // Lamp at the origin, light going down +z.
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), mat(BEAM_V, BEAM_F, 0.26));
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), mat(
      `varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      `uniform vec3 uC; uniform float uK; varying vec2 vQ; void main() { gl_FragColor = vec4(uC, smoothstep(1., .25, length(vQ)) * uK);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, 0.4));
    for (const m of [this.cone, this.pool]) m.frustumCulled = false;
    this.cone.renderOrder = 13;
    this.group.add(this.cone, this.pool);
  }
  aim(x: number, y: number, z: number) {
    this.to.set(x, y, z);
    const d = this.from.distanceTo(this.to);
    this.cone.position.copy(this.from);
    this.cone.lookAt(this.to);
    this.cone.scale.set(this.wide, this.wide, d * 1.04);
    this.pool.visible = y < 1;
    this.pool.position.set(x, 0.05, z);
    const out = Math.hypot(x - this.from.x, z - this.from.z) / Math.max(1, this.from.y);
    this.pool.scale.set(this.wide * 1.1, 1, this.wide * 1.1 * Math.min(2.2, Math.sqrt(1 + out * out)));
    this.pool.rotation.y = Math.atan2(x - this.from.x, z - this.from.z);
  }
}
