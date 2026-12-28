/** The crowd: strips of seats drawn many times, each seat with its own person. Tens of thousands of fans in one draw call. */
import { stadiumOf, wornBy } from "../gmStadium";
import type { Rite } from "../nfl/rituals";
import * as THREE from "three";
import { decksAt, outward, rowAt, type BowlPlan, type Deck, type Post } from "./bowl";
import { rng, type Quality, type StadiumTeam, DRENCHED, LYING, WHITEOUT } from "./look";
import { canvas } from "./paint";

import { Fans3D, type Seat3 } from "./fans3d";
const KINDS = 16;
const CELL_W = 64;
const CELL_H = 192;
/** Metres. A strip starts this far above the step and is this tall, so there is room to stand with arms up. */
const FROM = 0.3;
const TALL = 1.75;
export const SEAT = 0.56;
/** So many rows from the rail are people with arms and legs. */
const REAL_ROWS = 9;

/** Sixteen people sitting (top row) and the same sixteen on their feet (bottom row). Red is clothes, green skin, blue hair or hat. */
function people(): THREE.DataTexture {
  const [c, g] = canvas(KINDS * CELL_W, CELL_H * 2);
  const r = rng(21);
  const top = (k: number, s = 1) => `rgb(${Math.round(255 * k * s)},0,0)`;
  const skin = (s = 1) => `rgb(0,${Math.round(255 * s)},0)`;
  const hat = (s = 1) => `rgb(0,0,${Math.round(255 * s)})`;
  const m = CELL_H / TALL;
  for (let i = 0; i < KINDS; i++) {
    const wide = 0.92 + r() * 0.22;
    const tall = (r() - 0.5) * 0.12;
    const cap = r() < 0.45;
    const long = r() < 0.3;
    const lean = (r() - 0.5) * 3;
    const kind = Math.floor(r() * 5);
    for (const up of [0, 1]) {
      const head = up ? 1.6 + tall : 1.18 + tall;
      g.save();
      g.beginPath();
      g.rect(i * CELL_W, up * CELL_H, CELL_W, CELL_H);
      g.clip();
      g.translate(i * CELL_W + CELL_W / 2 + lean, (up + 1) * CELL_H + FROM * m);
      g.scale(m, -m);
      const line = (pts: Array<[number, number]>, w: number, s: string) => {
        g.strokeStyle = s;
        g.lineWidth = w;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      };
      const s = 0.19 * wide;
      const neck = head - 0.17;
      const hip = up ? 0.85 : 0.42;
      if (up) line([[-0.07, 0.1], [-0.07, hip], [0.07, hip], [0.07, 0.1]], 0.14, top(0.28));
      // Trunk, darker at the sides.
      g.fillStyle = top(0.78);
      g.beginPath();
      g.moveTo(-s * 0.85, hip - 0.1);
      g.quadraticCurveTo(-s * 1.05, neck - 0.2, -s, neck - 0.09);
      g.quadraticCurveTo(0, neck + 0.05, s, neck - 0.09);
      g.quadraticCurveTo(s * 1.05, neck - 0.2, s * 0.85, hip - 0.1);
      g.fill();
      g.fillStyle = top(1);
      g.fillRect(-s * 0.5, hip - 0.05, s, neck - hip - 0.03);
      const sh: Array<[number, number]> = [[-s * 0.95, neck - 0.12], [s * 0.95, neck - 0.12]];
      const armsUp = up && kind < 3;
      if (armsUp) {
        const reach = 0.38 + r() * 0.06;
        const leftWrist = -0.17 - r() * 0.05;
        const rightWrist = 0.17 + r() * 0.05;
        line([sh[0], [-0.235, neck + 0.12], [leftWrist, neck + reach]], 0.075, top(0.88));
        line([[leftWrist - 0.01, neck + reach - 0.01], [leftWrist - 0.01, neck + reach + 0.045]], 0.082, skin(0.95));
        line([sh[1], [0.235, neck + 0.12], [rightWrist, neck + reach]], 0.075, top(0.88));
        line([[rightWrist + 0.01, neck + reach - 0.01], [rightWrist + 0.01, neck + reach + 0.045]], 0.082, skin(0.95));
      } else {
        line([sh[0], [-0.23, neck - 0.36], [-0.06, neck - 0.42]], 0.08, top(0.62));
        line([sh[1], [0.23, neck - 0.36], [0.06, neck - 0.4]], 0.08, top(0.62));
        line([[-0.03, neck - 0.42], [0.03, neck - 0.4]], 0.08, skin(0.85));
      }
      // Head.
      line([[0, neck - 0.03], [0, neck + 0.05]], 0.09, skin(0.7));
      if (long) {
        g.fillStyle = hat(0.6);
        g.beginPath();
        g.ellipse(0, head - 0.03, 0.115, 0.16, 0, 0, 7);
        g.fill();
      }
      g.fillStyle = skin();
      g.beginPath();
      g.ellipse(0, head, 0.085, 0.115, 0, 0, 7);
      g.fill();
      g.fillStyle = hat(cap ? 1 : 0.45);
      g.beginPath();
      g.ellipse(0, head + 0.035, 0.095, 0.095, 0, 0, Math.PI);
      g.fill();
      if (cap) line([[-0.08, head + 0.035], [0.08, head + 0.035]], 0.03, hat(0.7));
      g.restore();
    }
  }
  const px = g.getImageData(0, 0, c.width, c.height).data;
  const data = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255;
    for (let k = 0; k < 3; k++) data[i + k] = px[i + k] * a;
    data[i + 3] = px[i + 3];
  }
  const t = new THREE.DataTexture(data, c.width, c.height);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */ `
attribute vec4 iPlace; // centre and height of the step
attribute vec4 iRun;   // along x, along z, length, seats
attribute vec4 iMore;  // seed, shade, aisle, section (0 home, 1 visitors)
varying vec2 vSeat;
flat varying vec4 vMore;
varying float vH;
varying float vSun;
uniform vec3 uSunDir;
uniform vec4 uStand; // where the shading stand is and how high: side, then end
uniform float uReal; // the rows by the field are bodies, not pictures
#include <fog_pars_vertex>
void main() {
  if (iPlace.w > 1.5 && uReal > .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 along = vec3(iRun.x, 0., iRun.y);
  vec3 back = vec3(iRun.y, 0., -iRun.x);
  vec3 at = iPlace.xyz + along * (position.x * iRun.z) + vec3(0., ${FROM.toFixed(2)} + position.y * ${TALL.toFixed(2)}, 0.);
  // Strips lean away from a camera above them, so people keep some height when seen from the top row.
  vec3 toCam = normalize(cameraPosition - iPlace.xyz);
  at -= back * clamp(dot(toCam, back) * 40. + .5, -1., 1.) * clamp(toCam.y * 1.3, 0., 1.) * (position.y - .3) * 1.3;
  vSeat = vec2((position.x + .5) * iRun.w, position.y);
  vMore = iMore;
  vH = position.y;
  // The sun reaches a seat when it clears the stand opposite, and never one with its own stand between.
  vec3 s = iPlace.xyz + vec3(0., 1., 0.);
  float side = uStand.y - max(0., (uStand.x - s.z) / uSunDir.z) * uSunDir.y, end_ = uStand.w - max(0., (uStand.z - s.x) / uSunDir.x) * uSunDir.y;
  vSun = uSunDir.y > .06 ? smoothstep(-.8, .8, s.y - max(side, end_)) : 0.;
  vec4 mvPosition = viewMatrix * vec4(at, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
uniform sampler2D uPeople;
uniform vec3 uA, uB, uC, uD, uLight, uSunC;
uniform float uTime, uCheer, uFill, uFlash, uHome, uDrench, uLying, uWhite;
uniform vec4 uRite; // what the home stands are doing together, how many of them, and the beat
uniform vec3 uCloth;
varying vec2 vSeat;
flat varying vec4 vMore;
varying float vH;
varying float vSun;
#include <fog_pars_fragment>
vec4 h4(float n) { return fract(sin(vec4(n, n + 17.31, n + 41.7, n + 73.9) * vec4(12.9898, 78.233, 37.719, 4.581)) * 43758.5453); }
void main() {
  float id = floor(vSeat.x);
  vec2 dx = vec2(dFdx(vSeat.x) / ${KINDS}., dFdx(vSeat.y) * .5), dy = vec2(dFdy(vSeat.x) / ${KINDS}., dFdy(vSeat.y) * .5);
  float n = mod(vMore.x * 37. + id * 1.37, 971.);
  vec4 a = h4(n), b = h4(n + 211.);
  if (a.x > uFill - fract(vMore.z)) discard;
  // Stairs between blocks of seats.
  if (vMore.z > .5 && id < 2.) discard;
  float level = clamp(uCheer * 1.15 - .1 + .12 * (b.x - .5), 0., 1.);
  float up = step(a.y, level * 1.05 + .03);
  // Together: hands meeting on the beat, arms up and swaying, or everybody off the ground at once.
  float joins = vMore.w > .5 ? 0. : step(b.w * 1.02, uRite.y), beat = fract(uTime * uRite.z), on = joins * step(.5, uRite.x);
  if (on > .5) up = uRite.x < 1.5 ? 1. : uRite.x < 2.5 ? step(beat, .42) : 1.;
  float jump = on * step(3.5, uRite.x) * step(uRite.x, 4.5) * .13 * abs(sin(beat * 3.1416)) + up * uCheer * .09 * max(0., sin(uTime * (6.5 + 2.5 * a.z) + b.y * 6.28));
  float who = floor(a.w * ${KINDS}.);
  vec2 q = vec2(fract(vSeat.x), vSeat.y - jump);
  if (on > .5 && uRite.x > 2.5 && uRite.x < 3.5) q.x += (q.y - .3) * .3 * sin(beat * 6.2832);
  if (b.z > .5) q.x = 1. - q.x;
  vec4 t = q.y < 0. ? vec4(0.) : textureGrad(uPeople, vec2((who + clamp(q.x, .02, .98)) / ${KINDS}., (up + 1. - q.y) * .5), dx, dy);
  // Crisp outlines close up, soft ones when a person is only a few pixels.
  float al = clamp((t.a - .42) / clamp(fwidth(t.a), .02, .6) + .5, 0., 1.);
  // A towel over the head, going round.
  float cloth = 0.;
  if (on > .5 && uRite.x < 1.5 && b.w < .8) { float w = uTime * (11. + 4. * a.z) + b.y * 6.28; vec2 h = vec2(fract(vSeat.x) - .5 - .2 * cos(w), vSeat.y - .9 - .045 * sin(w)); h.x += h.y * 1.4 * sin(w); cloth = step(abs(h.x), .19) * step(abs(h.y), .075); al = max(al, cloth); }
  if (al < .2) discard;
  float k = b.x;
  float mostly = vMore.w > .5 ? 1. - uHome : uHome;
  vec3 one = vMore.w > .5 ? uC : uA, two = vMore.w > .5 ? uD : uB;
  // What people really have on: gray hoods, black jackets, denim, tan, olive, a white shirt, now and then something loud.
  vec3 plain = k < .2 ? vec3(.36, .37, .38) : k < .4 ? vec3(.045, .05, .058) : k < .55 ? vec3(.09, .13, .21) : k < .67 ? vec3(.3, .23, .16) : k < .78 ? vec3(.62, .61, .58) : k < .87 ? vec3(.12, .14, .09) : k < .94 ? vec3(.2, .06, .05) : vec3(.42, .3, .1);
  vec3 shirt = a.z < mostly * .5 ? one : a.z < mostly * .66 ? two * .8 : plain;
  shirt = mix(vec3(dot(shirt, vec3(.3, .5, .2))), shirt, .74) * (.5 + .62 * b.w);
  vec3 skin = mix(vec3(.62, .37, .24), vec3(.16, .075, .04), b.y * b.y);
  vec3 hat = b.w < .3 ? one : b.w < .45 ? two : vec3(.035, .025, .02);
  vec3 c = (t.r * shirt + t.g * skin + t.b * hat) / max(t.a, .01);
  // Far away each person is a few pixels: pull colours together so the stand does not sparkle.
  float far = smoothstep(.08, .7, fwidth(vSeat.x));
  vec3 mean = mix(mix(vec3(.14, .135, .13), two, .15), one, .4) * .78;
  mean = mix(vec3(dot(mean, vec3(.3, .5, .2))), mean, .8) * (.8 + .4 * b.w);
  c = mix(c, mean, far * .74);
  // A striped shirt here, a scarf there, a number on the chest: small things that make a face in the crowd.
  if (far < .7 && t.r > .5) { if (b.z < .16) c *= .72 + .56 * step(.5, fract(q.y * 13.)); else if (b.z < .3 && q.y > .46 + up * .24 && q.y < .53 + up * .24) c = two * .8; else if (b.z < .52 && abs(q.x - .5) < .1 && abs(q.y - (.36 + up * .24)) < .06) c = mix(c, two, .75 * (1. - far)); }
  // Ponchos come out in the rain, and here and there an umbrella; snow settles on hats and shoulders.
  if (uDrench > .15 && b.y > .62) c = mix(c, b.y > .9 ? vec3(.62, .64, .67) : b.y > .76 ? one * .9 : vec3(.1, .2, .42), .8);
  c = mix(c, vec3(.7, .74, .8), smoothstep(.1, .7, uLying) * smoothstep(.3, .62, q.y) * .5);
  c *= (uLight + uSunC * vSun) * vMore.y * mix(.5, 1.08, smoothstep(.05, .62, vH));
  c = mix(c, uCloth * (uLight + uSunC * vSun) * (.72 + .28 * sin(uTime * 13. + n)), cloth);
  if (on > .5 && uRite.x > 4.5 && b.z < .7) c += vec3(1.5, 1.55, 1.7) * smoothstep(.09, .0, length((vec2(fract(vSeat.x), vSeat.y) - vec2(.5 + .1 * sin(uTime * 2. + n), .84)) * vec2(.56, 1.)));
  float slot = floor(uTime * 9.);
  float pop = step(.9996 - .0016 * uCheer, fract(sin(dot(vec2(n, slot), vec2(12.9898, 4.1414))) * 43758.5453)) * uFlash;
  c += vec3(2.2, 2.4, 2.8) * pop * smoothstep(.3, .0, length((q - vec2(.5, .55)) * vec2(.56, 1.75)));
  // A blizzard takes the colour out of whoever is far away, and lifts the dark.
  float pale_ = uWhite * smoothstep(12., 70., 1. / max(gl_FragCoord.w, 1e-4)); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * 1.12 + .03, pale_ * .75);
  gl_FragColor = vec4(c, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Crowd {
  readonly mesh: THREE.Mesh;
  readonly seats: number;
  private mat: THREE.ShaderMaterial;
  private geo = new THREE.InstancedBufferGeometry();
  private all: number;
  private readonly close: Fans3D;

  constructor(plan: BowlPlan, posts: Post[], home: StadiumTeam, away: StadiumTeam, seed: number) {
    const put: number[][] = [];
    const run: number[][] = [];
    const more: number[][] = [];
    const r = rng(seed * 17 + 9);
    let seats = 0;
    const bodies: Seat3[] = [];
    const n = posts.length;
    const strips: Array<{ k: number; go: () => void }> = [];
    for (let i = 0; i < n; i++) {
      const p = posts[i];
      const q = posts[(i + 1) % n];
      const dp = decksAt(plan, p);
      const dq = decksAt(plan, q);
      (["lower", "club", "upper"] as const).forEach((name, level) => {
        const a: Deck | null = dp[name];
        const b: Deck | null = dq[name] ?? a;
        if (!a || !b) return;
        const rows = Math.min(a.rows, b.rows);
        const first = a.first;
        for (let row = first; row < rows; row++) {
          const [o, h] = rowAt(a, row + 0.45);
          const x = outward(p, o, h);
          const y = outward(q, o, h);
          const long = Math.hypot(y[0] - x[0], y[2] - x[2]);
          const count = Math.max(1, Math.round(long / SEAT));
          // Seats tucked under the deck above get less light, and so does the back of the house.
          const under = name === "lower" ? smooth(plan.lower - 9, plan.lower, row) * 0.5 : name === "club" ? smooth(0, plan.club, row) * 0.45 : 0;
          // Every deck is brightest at the rail and falls away toward its back wall; sections differ a little.
          const shade = (1 - under) * (1.12 - 0.34 * ((row - first) / Math.max(1, rows - first))) * (0.93 + 0.14 * (((i * 7919) % 13) / 13)) * (1 - level * 0.07) * (0.94 + 0.12 * r());
          const visitors = name === "upper" ? false : p.nx > 0.35 && p.nz > 0.35 && p.nx < 0.95;
          const near = name === "lower" && row - first < REAL_ROWS;
          // Two seats at every third stair are the stair.
          if (near) { const [, stand] = rowAt(a, row); for (let j = i % 3 === 0 ? 2 : 0; j < count; j++) { const u = (j + 0.5) / count; bodies.push({ x: x[0] + (y[0] - x[0]) * u, y: Math.min(h, stand), z: x[2] + (y[2] - x[2]) * u, face: Math.atan2(-(p.nx + (q.nx - p.nx) * u), -(p.nz + (q.nz - p.nz) * u)), shade, away: visitors }); } }
          strips.push({ k: r(), go: () => {
            put.push([(x[0] + y[0]) / 2, h, (x[2] + y[2]) / 2, near ? 2 : 1]);
            run.push([(y[0] - x[0]) / long, (y[2] - x[2]) / long, long, count]);
            // The last rows of the top deck fill up late and empty first, more in some sections than in others.
            const thin = name === "upper" ? 0.3 * (((i * 5347) % 11) / 11) * Math.max(0, (row - first) / Math.max(1, rows - first) - 0.35) : 0;
            more.push([Math.floor(r() * 9973), shade, (i % 3 === 0 ? 1 : 0) + thin, visitors ? 1 : 0]);
          } });
          seats += count;
        }
      });
    }
    // Shuffled, so drawing fewer strips thins the crowd evenly instead of emptying one side.
    strips.sort((a, b) => a.k - b.k).forEach((s) => s.go());
    this.all = strips.length;
    this.seats = seats;
    this.geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute("iPlace", new THREE.InstancedBufferAttribute(Float32Array.from(put.flat()), 4));
    this.geo.setAttribute("iRun", new THREE.InstancedBufferAttribute(Float32Array.from(run.flat()), 4));
    this.geo.setAttribute("iMore", new THREE.InstancedBufferAttribute(Float32Array.from(more.flat()), 4));
    this.geo.instanceCount = this.all;
    const c = (hex: string) => ({ value: new THREE.Color(hex) }), asked = wornBy(stadiumOf(home), home.colors);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, alphaToCoverage: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uPeople: { value: people() }, uA: c(asked ?? home.colors[0]), uB: c(asked ?? home.colors[1]), uC: c(away.colors[0]), uD: c(away.colors[1]), uLight: { value: new THREE.Color(1, 1, 1) },
        uDrench: DRENCHED, uLying: LYING, uWhite: WHITEOUT, uSunC: { value: new THREE.Color(0, 0, 0) }, uSunDir: { value: new THREE.Vector3(0, 0, 0) }, uStand: { value: new THREE.Vector4() }, uRite: { value: new THREE.Vector4(0, 0, 1, 0) }, uReal: { value: 1 }, uCloth: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uCheer: { value: 0 }, uFill: { value: plan.fill }, uFlash: { value: 0 }, uHome: { value: 0.72 },
      },
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.name = "crowd";
    this.close = new Fans3D(bodies, this.mat.uniforms, r);
    this.mesh.add(this.close.mesh);
  }
  light(c: THREE.Color, flashes: number) {
    (this.mat.uniforms.uLight.value as THREE.Color).copy(c);
    this.mat.uniforms.uFlash.value = flashes;
  }
  /** Sunshine on the seats that have it. */
  sun(dir: readonly number[], stand: readonly number[], c: THREE.Color) {
    const u = this.mat.uniforms;
    (u.uSunDir.value as THREE.Vector3).set(dir[0], dir[1], dir[2]);
    (u.uStand.value as THREE.Vector4).set(stand[0], stand[1], stand[2], stand[3]);
    (u.uSunC.value as THREE.Color).copy(c);
  }
  quality(q: Quality) {
    this.geo.instanceCount = Math.ceil(this.all * { low: 0.8, medium: 1, high: 1 }[q]);
    this.close.share({ low: 0, medium: 0.8, high: 1 }[q]);
    this.mat.uniforms.uReal.value = q === "low" ? 0 : 1;
  }
  /** The home stands do something together for `secs`, `share` of them, `pace` times a second. */
  rite(kind: Rite, secs: number, share: number, pace: number, cloth?: string) {
    const u = this.mat.uniforms;
    this.left = secs; this.share = share;
    (u.uRite.value as THREE.Vector4).set({ towels: 1, claps: 2, arms: 3, bounce: 4, lights: 5 }[kind], 0, pace, 0);
    if (cloth) (u.uCloth.value as THREE.Color).set(cloth);
  }
  private left = 0;
  private share = 0;
  update(dt: number, cheer: number) {
    const rite = this.mat.uniforms.uRite.value as THREE.Vector4;
    this.left = Math.max(0, this.left - dt);
    rite.y += ((this.left > 0 ? this.share : 0) - rite.y) * Math.min(1, dt * 1.6);
    if (rite.y < 0.01 && !this.left) rite.x = 0;
    this.mat.uniforms.uTime.value = (this.mat.uniforms.uTime.value + dt) % 600;
    this.mat.uniforms.uCheer.value = cheer;
  }
  /** Picks how much of a body the fans up close get from here. */
  look(eye: { x: number; y: number; z: number }, scale: number) { this.close.look(eye, scale); }
  dispose() {
    this.close.dispose();
    (this.mat.uniforms.uPeople.value as THREE.Texture).dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
