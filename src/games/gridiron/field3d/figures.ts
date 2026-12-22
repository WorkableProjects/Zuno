/** People on the sidelines: one low-detail body per pose, drawn many times with different colours. */
import * as THREE from "three";
import { FIELD, readable, rng, type Quality, type StadiumTeam, type V3 } from "./look";
import { Mesher, type Rgb } from "./mesher";
import { YARD } from "../sim/physics/units";

/** Which colour a piece takes, written into the vertex colour as a number. */
const SLOT = { top: 0, legs: 1, head: 2, skin: 3, dark: 4, trim: 5 } as const;
const slot = (s: keyof typeof SLOT, shade = 1): Rgb => [SLOT[s] / 8, shade, 0];
type Pose = "stand" | "folded" | "kneel" | "coach" | "crew";

function body(pose: Pose): THREE.BufferGeometry {
  const m = new Mesher();
  const ball = (at: V3, size: V3, c: Rgb, w = 7, h = 5) => m.shape(new THREE.SphereGeometry(1, w, h).scale(...size).translate(...at), c);
  const player = pose === "stand" || pose === "folded" || pose === "kneel";
  const wide = player ? 1.18 : 1;
  const kneel = pose === "kneel";
  const y = kneel ? -0.42 : 0;
  // Legs.
  for (const s of [-1, 1]) {
    if (kneel && s < 0) {
      m.tube([[s * 0.11, 0.5, 0], [s * 0.12, 0.09, 0.03], [s * 0.12, 0.07, -0.4]], [0.105, 0.075, 0.05], slot("legs"), 6);
      m.box([s * 0.12, 0.05, -0.45], [0.09, 0.09, 0.14], slot("dark"));
    } else if (kneel) {
      m.tube([[s * 0.11, 0.5, 0], [s * 0.13, 0.5, 0.4], [s * 0.13, 0.08, 0.38]], [0.105, 0.08, 0.05], slot("legs"), 6);
      m.box([s * 0.13, 0.05, 0.44], [0.1, 0.1, 0.28], slot("dark"));
    } else {
      m.tube([[s * 0.1, 0.96, 0], [s * 0.13, 0.5, 0.03], [s * 0.15, 0.09, -0.01]], [0.115, 0.08, 0.055], slot("legs"), 6);
      if (player) m.tube([[s * 0.137, 0.36, 0.02], [s * 0.15, 0.1, -0.01]], [0.075, 0.06], slot("trim"), 6);
      m.box([s * 0.15, 0.045, 0.05], [0.1, 0.09, 0.28], slot("dark"));
    }
  }
  // Trunk, with pads on players.
  m.tube([[0, 0.9 + y, 0], [0, 1.08 + y, 0], [0, 1.32 + y, 0], [0, 1.46 + y, -0.01]], [0.155, 0.15, 0.2 * wide, 0.1], slot("top"), 8);
  if (player) for (const s of [-1, 1]) ball([s * 0.19, 1.4 + y, 0], [0.14, 0.095, 0.145], slot("top", 1.05));
  else for (const s of [-1, 1]) ball([s * 0.17, 1.38 + y, 0], [0.09, 0.08, 0.09], slot("top"));
  const sh = 0.24 * (player ? 1.1 : 0.9);
  const arm = (s: number, elbow: V3, hand: V3) => {
    m.tube([[s * sh, 1.37 + y, 0], elbow], [0.07, 0.055], slot("top", 0.95), 6);
    m.tube([elbow, hand], [0.05, 0.036], slot(pose === "crew" ? "top" : "skin"), 5);
    ball(hand, [0.045, 0.05, 0.045], slot("skin"), 5, 4);
  };
  if (pose === "folded" || pose === "coach") {
    arm(-1, [-0.31, 1.1, 0.06], [0.05, 1.14, 0.24]);
    if (pose === "coach") {
      arm(1, [0.3, 1.1, 0.06], [0.13, 1.2, 0.3]);
      // Play sheet.
      m.box([0.05, 1.21, 0.33], [0.22, 0.28, 0.015], slot("trim", 1.5));
    } else arm(1, [0.31, 1.1, 0.06], [-0.05, 1.1, 0.25]);
  } else if (kneel) {
    arm(-1, [-0.3, 0.72, 0.12], [-0.05, 0.62, 0.36]);
    arm(1, [0.3, 0.72, 0.16], [0.12, 0.6, 0.38]);
  } else {
    arm(-1, [-0.36, 1.1, -0.05], [-0.2, 0.95, 0.1]);
    arm(1, [0.36, 1.1, -0.05], [0.2, 0.95, 0.1]);
  }
  // Head: helmet and mask, or a cap and headset.
  if (player) {
    ball([0, 1.64 + y, 0], [0.135, 0.15, 0.155], slot("head"), 9, 7);
    ball([0, 1.605 + y, 0.075], [0.09, 0.085, 0.085], slot("skin", 0.55), 6, 5);
    m.box([0, 1.655 + y, 0.004], [0.03, 0.3, 0.31], slot("trim"));
    for (const h of [1.6, 1.545]) m.tube([[-0.11, h + y, 0.08], [0, h + y, 0.185], [0.11, h + y, 0.08]], 0.011, slot("dark", 2.5), 3);
  } else {
    ball([0, 1.61 + y, 0.01], [0.095, 0.125, 0.11], slot("skin"), 8, 6);
    ball([0, 1.665 + y, -0.005], [0.105, 0.085, 0.12], slot("head"), 8, 5);
    m.box([0, 1.665 + y, 0.13], [0.15, 0.015, 0.1], slot("head", 0.9));
    if (pose === "coach") m.tube([[-0.11, 1.6, 0], [-0.08, 1.72, 0], [0, 1.77, 0], [0.08, 1.72, 0], [0.11, 1.6, 0]], 0.014, slot("dark"), 4);
  }
  return m.geometry();
}

export interface Person {
  x: number;
  z: number;
  face: number;
  size: number;
  top: string;
  legs: string;
  head: string;
  trim: string;
  skin: string;
  pose: Pose;
}
const SKINS = ["#8D5A3C", "#6B4028", "#5A3423", "#C99572", "#E0B08E", "#7A4A30", "#A9714C"];

/** Who stands where. x and z in metres. Players crowd toward the ball side of their own bench area. */
export function sidelinePeople(home: StadiumTeam, away: StadiumTeam, seed: number): Person[] {
  const r = rng(seed * 53 + 3);
  const out: Person[] = [];
  const pants = (t: StadiumTeam) => readable(t.colors[0], "#D9DBD5");
  [home, away].forEach((t, n) => {
    const away1 = n === 1;
    const edge = away1 ? FIELD.wide : 0;
    const s = away1 ? 1 : -1;
    const look = away1
      ? { top: "#E6E8E3", legs: t.colors[0], head: t.colors[0], trim: t.colors[0] }
      : { top: t.colors[0], legs: pants(t), head: t.colors[0], trim: readable(t.colors[0], t.colors[1]) };
    for (let i = 0; i < 38; i++) {
      const group = Math.floor(i / 5);
      const x = (36 + group * 6.6 + r() * 5.2) * YARD;
      const deep = 4.6 + r() * 4 + (i % 5 === 0 ? 1.5 : 0);
      const pose: Pose = r() < 0.4 ? "folded" : r() < 0.82 ? "stand" : "kneel";
      const helmet = r() < 0.72;
      out.push({ x, z: edge + s * deep * YARD, face: (away1 ? Math.PI : 0) + (r() - 0.5) * 1.3, size: 1 + r() * 0.13, ...look, head: helmet ? look.head : "#1A1512", skin: SKINS[Math.floor(r() * SKINS.length)], pose });
    }
    for (let i = 0; i < 8; i++) {
      out.push({ x: (41 + i * 5.2 + r() * 3) * YARD, z: edge + s * (2.7 + r() * 1.2) * YARD, face: (away1 ? Math.PI : 0) + (r() - 0.5) * 0.9, size: 0.99 + r() * 0.08, top: i % 3 ? t.colors[0] : "#2A2D2C", legs: i % 2 ? "#A79878" : "#23272A", head: i % 3 ? t.colors[0] : t.colors[1], trim: "#E6E8E3", skin: SKINS[Math.floor(r() * SKINS.length)], pose: "coach" });
    }
  });
  // Photographers and ball staff in vests behind both end lines and along the far side.
  for (let i = 0; i < 14; i++) {
    const right = i % 2 ? 1 : 0;
    const z = (6 + r() * 41) * YARD;
    if (Math.abs(z - FIELD.midZ) < 5) continue;
    out.push({ x: right ? FIELD.long + (4.5 + r() * 3) * YARD : -(4.5 + r() * 3) * YARD, z, face: (right ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 1.6, size: 0.94 + r() * 0.1, top: i % 3 ? "#3B4A57" : "#C8562B", legs: "#22262A", head: "#22262A", trim: "#22262A", skin: SKINS[i % SKINS.length], pose: "crew" });
  }
  // Mixed up, so drawing fewer of them thins both teams evenly.
  return out.map((p) => ({ p, k: r() })).sort((a, b) => a.k - b.k).map((o) => o.p);
}

const PATCH_V = /* glsl */ `
attribute vec3 iTop, iLegs, iHead, iTrim, iSkin;
attribute vec2 iKind;
uniform float uTime, uCheer;
`;

/** All the extras on the sidelines. One draw call for each pose. */
export class Sidelines {
  readonly group = new THREE.Group();
  private meshes: Array<{ mesh: THREE.InstancedMesh; all: number }> = [];
  private crew: THREE.InstancedMesh | null = null;
  private poles: THREE.Mesh | null = null;
  private u = { uTime: { value: 0 }, uCheer: { value: 0 } };
  private mat: THREE.MeshStandardMaterial;
  private plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  constructor(home: StadiumTeam, away: StadiumTeam, seed: number) {
    this.group.name = "sidelines";
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${PATCH_V}`)
        .replace("#include <color_vertex>", `float w = floor(color.r * 8. + .5);
          vColor.rgb = (w < .5 ? iTop : w < 1.5 ? iLegs : w < 2.5 ? iHead : w < 3.5 ? iSkin : w < 4.5 ? vec3(.012) : iTrim) * color.g;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float sway = sin(uTime * (.6 + iKind.x * .7) + iKind.y * 40.);
          transformed.x += sway * .035 * position.y * position.y * .4;
          transformed.z += cos(uTime * .5 + iKind.y * 31.) * .02 * position.y;
          transformed.y += max(0., sin(uTime * (7. + iKind.x * 3.) + iKind.y * 40.)) * .28 * smoothstep(iKind.x * .7, iKind.x * .7 + .3, uCheer);`);
    };
    const people = sidelinePeople(home, away, seed);
    const chain: Person[] = [0, 1, 2].map((i) => ({ x: 0, z: 0, face: 0, size: 1, top: "#D9672A", legs: "#1B1E20", head: "#1B1E20", trim: "#E6E8E3", skin: SKINS[i + 1], pose: "crew" }));
    for (const pose of ["stand", "folded", "kneel", "coach", "crew"] as const) this.add(pose, people.filter((p) => p.pose === pose));
    this.crew = this.add("crew", chain);
    const m = new Mesher();
    const orange: Rgb = [0.85, 0.2, 0.03];
    const white: Rgb = [0.8, 0.8, 0.78];
    // The two chain poles and the down marker, side by side at the origin. setChains places each through its own index.
    for (let i = 0; i < 3; i++) {
      const g = new Mesher();
      g.tube([[0, 0, 0], [0, 2.1, 0]], 0.022, white, 5);
      for (let k = 0; k < 4; k++) g.tube([[0, 0.2 + k * 0.5, 0], [0, 0.42 + k * 0.5, 0]], 0.026, orange, 5);
      if (i < 2) g.shape(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14).rotateX(Math.PI / 2).translate(0, 2.2, 0), orange);
      else g.box([0, 2.25, 0], [0.42, 0.5, 0.05], orange, 0, false);
      const at = m.pos.length / 3;
      m.pos.push(...g.pos);
      m.nor.push(...g.nor);
      m.col.push(...g.col);
      m.uv.push(...g.uv);
      for (const v of g.idx) m.idx.push(v + at);
      this.ends.push(m.pos.length / 3);
    }
    this.poles = new THREE.Mesh(m.geometry(), this.plain);
    this.poles.name = "chains";
    this.poles.castShadow = true;
    this.poles.frustumCulled = false;
    this.rest = Float32Array.from(m.pos);
    this.group.add(this.poles);
    this.setChains(35 * YARD, 45 * YARD);
  }
  private ends: number[] = [];
  private rest = new Float32Array(0);

  private add(pose: Pose, people: Person[]): THREE.InstancedMesh | null {
    if (!people.length) return null;
    const geo = body(pose);
    const n = people.length;
    const c = new THREE.Color();
    const fill = (key: "top" | "legs" | "head" | "trim" | "skin", name: string) => {
      const a = new Float32Array(n * 3);
      people.forEach((p, i) => c.set(p[key]).toArray(a, i * 3));
      geo.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3));
    };
    fill("top", "iTop");
    fill("legs", "iLegs");
    fill("head", "iHead");
    fill("trim", "iTrim");
    fill("skin", "iSkin");
    const r = rng(n * 7 + 1);
    geo.setAttribute("iKind", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 2 }, r), 2));
    const mesh = new THREE.InstancedMesh(geo, this.mat, n);
    people.forEach((p, i) => mesh.setMatrixAt(i, place(p.x, p.z, p.face, p.size)));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.meshes.push({ mesh, all: n });
    return mesh;
  }

  /** Puts the chains on the far sideline. x in metres. */
  setChains(scrimmage: number, gain: number) {
    const spots = [scrimmage, gain, scrimmage];
    const z = -1.5 * YARD;
    const p = this.poles!.geometry.getAttribute("position") as THREE.BufferAttribute;
    let from = 0;
    spots.forEach((s, i) => {
      const x = Math.min(116 * YARD, Math.max(4 * YARD, s)) + (i === 2 ? -0.5 : 0);
      for (let v = from; v < this.ends[i]; v++) p.setXYZ(v, this.rest[v * 3] + x, this.rest[v * 3 + 1], this.rest[v * 3 + 2] + z - (i === 2 ? -0.7 : 0));
      from = this.ends[i];
      this.crew!.setMatrixAt(i, place(x - 0.28, z - (i === 2 ? -0.45 : 0.25), 0.2, 1));
    });
    p.needsUpdate = true;
    this.crew!.instanceMatrix.needsUpdate = true;
  }

  quality(q: Quality) {
    for (const { mesh, all } of this.meshes) {
      mesh.count = mesh === this.crew ? all : Math.ceil(all * { low: 0.6, medium: 0.85, high: 1 }[q]);
      mesh.castShadow = q !== "low";
    }
  }
  update(dt: number, cheer: number) {
    this.u.uTime.value = (this.u.uTime.value + dt) % 1000;
    this.u.uCheer.value = cheer;
  }
  dispose() {
    for (const { mesh } of this.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.poles?.geometry.dispose();
    this.mat.dispose();
    this.plain.dispose();
  }
}
const place = (x: number, z: number, face: number, size: number) => new THREE.Matrix4().makeRotationY(face).scale(new THREE.Vector3(size, size, size)).setPosition(x, 0, z);
