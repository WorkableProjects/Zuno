/**
 * Draws a simulated player with the Polyfork model. Every bone is placed straight from the physics body it belongs to, so
 * the picture can never disagree with the simulation.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CENTRE, girthOf, P, PADS, PART_COUNT, partShapes, scaleOf } from "../sim/physics/body";
import { PART_FLOATS, type PlayLogPlayer } from "../sim/log/playlog";
import { LB } from "../sim/physics/units";
import { crestOf } from "../gmCrests";
import { canvas, drawCrest } from "./paint";
import type { StadiumTeam } from "./look";

const BONE_PART: Record<string, number> = {
  Hips: P.pelvis, Spine: P.spine, Spine1: P.spine, Spine2: P.chest, LeftShoulder: P.chest, RightShoulder: P.chest, Neck: P.head, Head: P.head,
  LeftArm: P.armL, LeftForeArm: P.foreL, LeftHand: P.foreL, RightArm: P.armR, RightForeArm: P.foreR, RightHand: P.foreR,
  LeftUpLeg: P.thighL, LeftLeg: P.shinL, LeftFoot: P.footL, LeftToeBase: P.footL,
  RightUpLeg: P.thighR, RightLeg: P.shinR, RightFoot: P.footR, RightToeBase: P.footR,
};

export interface TeamLook {
  jersey: string;
  pants: string;
  helmet: string;
  stripe: string;
  number: string;
  /** Whose logo goes on the helmet. */
  crest?: StadiumTeam;
}

/** The model's own colours (linear), and which part of the uniform each one is. */
const SOURCE: Array<[Exclude<keyof TeamLook, "crest">, number, number, number]> = [
  ["jersey", 0.061, 0.141, 0.323], ["pants", 0.072, 0.168, 0.386], ["stripe", 0.491, 0.034, 0.051],
];
/** On the helmet mesh, the grey is the shell. The same grey on the feet is just the sole. */
const HELMET: typeof SOURCE = [["helmet", 0.18, 0.17, 0.17]];

const tinted = new Map<string, THREE.BufferGeometry>();
function tint(geo: THREE.BufferGeometry, look: TeamLook, key: string, mesh: string): THREE.BufferGeometry {
  const helmet = mesh.includes("hat");
  // The model has a number printed on the shirt. Blend it in; every player gets his own.
  const paint: TeamLook = mesh.includes("top") ? { ...look, stripe: look.jersey } : look;
  const id = `${geo.uuid}-${key}`;
  const seen = tinted.get(id);
  if (seen) return seen;
  const out = geo.clone();
  const from = geo.getAttribute("color");
  const to = new Float32Array(from.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < from.count; i++) {
    const r = from.getX(i);
    const g = from.getY(i);
    const b = from.getZ(i);
    c.setRGB(r, g, b);
    for (const [part, x, y, z] of helmet ? [...SOURCE, ...HELMET] : SOURCE) {
      const size = Math.max(x, y, z);
      if (Math.abs(r - x) + Math.abs(g - y) + Math.abs(b - z) < 0.06 + size * 0.02) c.set(paint[part]);
    }
    to.set([c.r, c.g, c.b], i * 3);
  }
  out.setAttribute("color", new THREE.BufferAttribute(to, 3));
  tinted.set(id, out);
  return out;
}

/** The model comes as body, helmet, shirt, trousers and shoes on one skeleton. One mesh draws five times faster. */
const whole = new Map<string, THREE.BufferGeometry>();
function dressed(rig: THREE.Object3D, look: TeamLook, key: string): THREE.BufferGeometry {
  const id = `${rig.uuid}-${key}`;
  const seen = whole.get(id);
  if (seen) return seen;
  const parts: THREE.BufferGeometry[] = [];
  rig.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const g = tint(m.geometry, look, key, m.name).clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "color", "skinIndex", "skinWeight"].includes(name)) g.deleteAttribute(name);
    parts.push(g.index ? g.toNonIndexed() : g);
  });
  const all = mergeGeometries(parts)!;
  whole.set(id, all);
  return all;
}

/** The team logo on both sides of the helmet, wrapped to the shell. One geometry and one texture per team. */
const decals = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material }>();
function decalOf(rig: THREE.Object3D, look: TeamLook, key: string): THREE.Mesh | null {
  if (!look.crest) return null;
  const id = `${rig.uuid}-${key}`;
  let d = decals.get(id);
  if (!d) {
    // Measure the painted shell only: the face mask and chin strap stick out of it.
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    rig.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || !m.name.includes("hat")) return;
      const at = m.geometry.getAttribute("position");
      const ink = m.geometry.getAttribute("color");
      for (let i = 0; i < at.count; i++) if (Math.abs(ink.getX(i) - 0.18) + Math.abs(ink.getY(i) - 0.17) + Math.abs(ink.getZ(i) - 0.17) < 0.06) box.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld));
    });
    if (box.isEmpty()) return null;
    const mid = box.getCenter(new THREE.Vector3());
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const c = CENTRE[P.head];
    const size = Math.min(half.y, half.z) * 1.25;
    const lift = half.y * 0.13;
    const back = half.z * -0.1;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const N = 8;
    const drawn = !!crestOf(look.crest);
    for (const side of [1, -1]) {
      const start = pos.length / 3;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const z = (i / N - 0.5) * size + back;
        const y = (j / N - 0.5) * size + lift;
        const x = half.x * Math.max(0.05, 1 - Math.abs(z / half.z) ** 2.7 - Math.abs(y / half.y) ** 2.7) ** (1 / 2.7) * 1.05 + 0.01;
        pos.push(mid.x + side * x - c[0], mid.y + y - c[1], mid.z + z - c[2]);
        // Drawn marks look forward on both sides; a letter has to stay readable.
        uv.push(!drawn && side > 0 ? 1 - i / N : i / N, j / N);
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = start + j * (N + 1) + i;
        const [p, q, r, s] = side > 0 ? [a, a + N + 1, a + 1, a + N + 2] : [a, a + 1, a + N + 1, a + N + 2];
        idx.push(p, q, r, r, q, s);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const [art, g] = canvas(128, 128);
    drawCrest(g, look.crest, 64, 64, 118);
    const map = new THREE.CanvasTexture(art);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    d = { geo, mat: new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }) };
    decals.set(id, d);
  }
  const mesh = new THREE.Mesh(d.geo, d.mat);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

function numberPlate(num: number, colour: string): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = '700 118px "Arial Narrow", Arial, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = colour;
  g.fillText(String(num), 64, 70, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
}

export class PlayerView {
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  private bones: Array<{ bone: THREE.Object3D; part: number; bind: THREE.Matrix4 }> = [];
  private skin = new THREE.Group();
  private shell = new THREE.Group();
  private parts: THREE.Matrix4[] = [];
  private capsules: THREE.Object3D[] = [];
  private plates: THREE.Mesh[] = [];
  private stretch: THREE.Vector3[] = [];
  private decal: THREE.Mesh | null = null;

  constructor(model: THREE.Object3D, info: PlayLogPlayer, look: TeamLook, key: string) {
    const build = { heightIn: info.heightIn, weightLb: info.weightLb, speed: 0, strength: 0, agility: 0 };
    const k = scaleOf(build);
    // The model already wears pads, so only part of the extra bulk goes into the mesh.
    const g = k * (0.35 + 0.65 * girthOf(build, build.weightLb * LB + PADS));
    for (let i = 0; i < PART_COUNT; i++) {
      this.parts.push(new THREE.Matrix4());
      const arm = i >= P.armL && i <= P.foreR;
      this.stretch.push(i === P.head || i === P.footL || i === P.footR ? new THREE.Vector3(k, k, k) : arm ? new THREE.Vector3(k, g, g) : new THREE.Vector3(g, k, g));
    }
    const rig = clone(model);
    rig.updateMatrixWorld(true);
    const extra: THREE.Object3D[] = [];
    let first: THREE.SkinnedMesh | null = null;
    rig.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh) {
        if (first) extra.push(mesh);
        else {
          first = mesh;
          mesh.geometry = dressed(model, look, key);
          mesh.bindMode = "detached";
          mesh.castShadow = true;
          mesh.frustumCulled = false;
        }
      }
      if ((o as THREE.Bone).isBone) {
        o.matrixAutoUpdate = false;
        o.matrixWorldAutoUpdate = false;
        let up: THREE.Object3D | null = o;
        while (up && BONE_PART[up.name] === undefined) up = up.parent;
        const part = up ? BONE_PART[up.name] : P.pelvis;
        const c = CENTRE[part];
        this.bones.push({ bone: o, part, bind: new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2]).multiply(o.matrixWorld) });
      }
    });
    for (const o of extra) o.removeFromParent();
    this.skin.add(rig);
    for (const s of [1, -1]) {
      const plate = numberPlate(info.num, look.number);
      plate.matrixAutoUpdate = false;
      plate.userData.local = new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, s > 0 ? -0.06 : -0.1, s * 0.185);
      this.plates.push(plate);
      this.skin.add(plate);
    }
    model.updateMatrixWorld(true);
    this.decal = decalOf(model, look, key);
    if (this.decal) this.skin.add(this.decal);
    const mat = new THREE.MeshStandardMaterial({ color: look.jersey, roughness: 0.7 });
    partShapes(build).forEach((s) => {
      const holder = new THREE.Group();
      holder.matrixAutoUpdate = false;
      let geo: THREE.BufferGeometry;
      if (s.kind === "capsule") {
        geo = new THREE.CapsuleGeometry(s.radius, s.half * 2, 6, 12);
        if (s.along === "x") geo.rotateZ(Math.PI / 2);
      } else if (s.kind === "box") geo = new THREE.BoxGeometry(s.half[0] * 2, s.half[1] * 2, s.half[2] * 2);
      else geo = new THREE.SphereGeometry(s.kind === "sphere" ? s.radius : 0.1, 16, 12);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      holder.add(m);
      this.capsules.push(holder);
      this.shell.add(holder);
    });
    this.group.add(this.skin, this.shell);
    this.bodies(false);
  }

  /** Show the physics bodies instead of the uniform. */
  bodies(on: boolean) {
    this.shell.visible = on;
    this.skin.visible = !on;
  }

  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private r = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);
  /** Pose from two neighbouring frames of the log. */
  pose(a: Float32Array, b: Float32Array, u: number, offset: number) {
    for (let i = 0; i < PART_COUNT; i++) {
      const o = offset + i * PART_FLOATS;
      this.p.set(a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + (b[o + 2] - a[o + 2]) * u);
      this.q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]).slerp(this.r.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]), u);
      if (i === P.pelvis) this.at.copy(this.p);
      this.capsules[i].matrix.compose(this.p, this.q, this.one);
      this.parts[i].compose(this.p, this.q, this.stretch[i]);
    }
    for (const { bone, part, bind } of this.bones) bone.matrixWorld.multiplyMatrices(this.parts[part], bind);
    this.decal?.matrix.copy(this.parts[P.head]);
    for (const p of this.plates) p.matrix.multiplyMatrices(this.parts[P.chest], p.userData.local as THREE.Matrix4);
  }
}
