/**
 * Draws a simulated player with the Polyfork model. Every bone is placed straight from the physics body it belongs to, so
 * the picture can never disagree with the simulation. The small joints the physics does not have (waist, neck, collarbones,
 * wrists, fingers, toes and eyes) are worked out from the bodies around them.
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
import type { Wear } from "../gmGear";
import { addOns, paintMan, visorGeometry, visorMaterial, wearFor, Z, zoneOf } from "./gear3d";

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
  /** The club's own two colours, for gear. */
  colors?: [string, string];
  away?: boolean;
  /** Whose logo goes on the helmet. */
  crest?: StadiumTeam;
}

/** The model's own colours (linear), and which part of the uniform each one is. */
const SOURCE: Array<[Exclude<keyof TeamLook, "crest" | "colors" | "away">, number, number, number]> = [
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

/** The model has mittens. These are the bones of the fingers that replace them, after the skeleton's own. */
const FINGERS = ["LeftKnuckles", "LeftFingertips", "LeftThumb", "RightKnuckles", "RightFingertips", "RightThumb"] as const;
/** Rig positions of the joints that exist only on screen, for the left side. */
const WRIST = [0.687, 1.343, 0] as const;
const KNUCKLE = [0.768, 1.343, 0] as const;
const FINGERTIP = [0.808, 1.343, 0] as const;
const THUMB = [0.712, 1.332, 0.046] as const;

/** A hand with four fingers and a thumb, palm down, as loose triangles in the starting pose. */
function handOf(s: 1 | -1, hand: number, first: number, skin: THREE.Color): THREE.BufferGeometry {
  const pos: number[] = [];
  const bone: number[] = [];
  const quad = (b: number, ...v: number[][]) => {
    // Mirrored for the right hand, so its corners run the other way round.
    const [p, q, u, w] = s > 0 ? v : [v[3], v[2], v[1], v[0]];
    for (const c of [p, q, u, p, u, w]) {
      pos.push(c[0] * s, c[1], c[2]);
      bone.push(b, 0, 0, 0);
    }
  };
  /** A tapered box from one end to the other; each end is centre, half height and half width. */
  const block = (b: number, a: number[], z: number[]) => {
    const ring = ([x, y, d, h, w]: number[]) => [[x, y - h, d - w], [x, y - h, d + w], [x, y + h, d + w], [x, y + h, d - w]];
    const [m, n] = [ring(a), ring(z)];
    for (let i = 0; i < 4; i++) quad(b, m[i], n[i], n[(i + 1) % 4], m[(i + 1) % 4]);
    quad(b, m[0], m[1], m[2], m[3]);
    quad(b, n[3], n[2], n[1], n[0]);
  };
  const y = WRIST[1];
  block(hand, [0.68, y, 0, 0.034, 0.042], [0.772, y, 0, 0.026, 0.06]);
  for (let f = 0; f < 4; f++) {
    const d = 0.0445 - f * 0.0297;
    const long = [0.04, 0.047, 0.042, 0.03][f];
    block(first, [0.764, y, d, 0.017, 0.0135], [FINGERTIP[0] + 0.004, y, d, 0.0155, 0.013]);
    block(first + 1, [FINGERTIP[0], y, d, 0.0155, 0.013], [FINGERTIP[0] + long, y, d, 0.011, 0.01]);
  }
  block(first + 2, [0.705, y - 0.008, 0.045, 0.018, 0.02], [0.775, y - 0.016, 0.09, 0.012, 0.012]);
  const n = pos.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => skin.toArray()).flat(), 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bone, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  g.setAttribute("zone", new THREE.Float32BufferAttribute(new Float32Array(n).fill(s > 0 ? Z.handL : Z.handR), 1));
  return g;
}
/** The body without its mittens. Hands come back as a list to add. */
function withHands(g: THREE.BufferGeometry, names: string[]): THREE.BufferGeometry[] {
  const at = g.getAttribute("skinIndex");
  const weight = g.getAttribute("skinWeight");
  const ink = g.getAttribute("color");
  const mine = [names.indexOf("LeftHand"), names.indexOf("RightHand")];
  const skin = new THREE.Color();
  const isHand = (v: number) => {
    for (let k = 0; k < 4; k++) if (weight.getComponent(v, k) > 0.5) return mine.includes(at.getComponent(v, k));
    return false;
  };
  const keep: number[] = [];
  for (let v = 0; v < at.count; v += 3) {
    if (isHand(v) && isHand(v + 1) && isHand(v + 2)) skin.setRGB(ink.getX(v), ink.getY(v), ink.getZ(v));
    else keep.push(v, v + 1, v + 2);
  }
  if (keep.length === at.count) return [g];
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize;
    const data = new Float32Array(keep.length * n);
    keep.forEach((v, i) => { for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(v, k); });
    out.setAttribute(name, name === "skinIndex" ? new THREE.BufferAttribute(Uint16Array.from(data), n) : new THREE.BufferAttribute(data, n));
  }
  return [out, handOf(1, mine[0], names.length, skin), handOf(-1, mine[1], names.length + 3, skin)];
}

/** The model comes as body, helmet, shirt, trousers and shoes on one skeleton. One mesh draws five times faster. */
interface Dressed { geo: THREE.BufferGeometry; zones: Uint8Array }
const whole = new Map<string, Dressed>();
/** Marks every triangle with what it is, going by the model's own colours. */
function zoned(m: THREE.SkinnedMesh): Float32Array {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
  const [ink, at, weight] = [g.getAttribute("color"), g.getAttribute("skinIndex"), g.getAttribute("skinWeight")];
  const out = new Float32Array(ink.count);
  const c = new THREE.Vector3();
  for (let v = 0; v < ink.count; v++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (weight.getComponent(v, k) > weight.getComponent(v, best)) best = k;
    out[v] = v % 3 ? out[v - (v % 3)] : zoneOf(m.name, m.skeleton.bones[at.getComponent(v, best)].name, c.set(ink.getX(v), ink.getY(v), ink.getZ(v)));
  }
  return out;
}
/** Without the model's facemask: everyone brings his own. */
function maskless(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const zone = g.getAttribute("zone");
  const keep: number[] = [];
  for (let v = 0; v < zone.count; v++) if (zone.getX(v) !== Z.mask) keep.push(v);
  if (keep.length === zone.count) return g;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize;
    const data = name === "skinIndex" ? new Uint16Array(keep.length * n) : new Float32Array(keep.length * n);
    keep.forEach((v, i) => { for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(v, k); });
    out.setAttribute(name, new THREE.BufferAttribute(data, n));
  }
  return out;
}
function dressed(rig: THREE.Object3D, look: TeamLook, key: string): Dressed {
  const id = `${rig.uuid}-${key}`;
  const seen = whole.get(id);
  if (seen) return seen;
  const parts: THREE.BufferGeometry[] = [];
  rig.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const g = tint(m.geometry, look, key, m.name).clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "color", "skinIndex", "skinWeight"].includes(name)) g.deleteAttribute(name);
    const flat = g.index ? g.toNonIndexed() : g;
    flat.setAttribute("zone", new THREE.BufferAttribute(zoned(m), 1));
    const loose = maskless(flat);
    if (parts.length) parts.push(loose);
    else parts.push(...withHands(loose, m.skeleton.bones.map((b) => b.name)));
  });
  // Same storage everywhere, or they will not merge.
  for (const g of parts) for (const [name, a] of Object.entries(g.attributes)) {
    const data = name === "skinIndex" ? new Uint16Array(a.count * a.itemSize) : new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  const all = mergeGeometries(parts)!;
  const zone = all.getAttribute("zone");
  const zones = Uint8Array.from({ length: zone.count }, (_, i) => zone.getX(i));
  all.deleteAttribute("zone");
  const done = { geo: all, zones };
  whole.set(id, done);
  return done;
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

/** A joint the physics does not have: where it sits on the body it hangs from, and the bones it moves. */
interface Joint { part: number; at: THREE.Vector3; size: THREE.Vector3; bones: Array<{ bone: THREE.Object3D; bind: THREE.Matrix4 }> }
const ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);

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

  constructor(model: THREE.Object3D, info: PlayLogPlayer, look: TeamLook, key: string, wear: Wear = wearFor(info)) {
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
    const named = new Map<string, THREE.Object3D>();
    let first: THREE.SkinnedMesh | null = null;
    rig.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh) {
        if (first) extra.push(mesh);
        else {
          first = mesh;
          const suit = dressed(model, look, key);
          mesh.geometry = paintMan(suit.geo, suit.zones, wear, look);
          mesh.bindMode = "detached";
          mesh.castShadow = true;
          mesh.frustumCulled = false;
        }
      }
      if ((o as THREE.Bone).isBone) {
        named.set(o.name, o);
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
    const body = first as THREE.SkinnedMesh | null;
    if (body) {
      this.grow(body, named, k, g);
      const names = body.skeleton.bones.map((b) => b.name);
      const hang = (geo: THREE.BufferGeometry | null, mat: THREE.Material | THREE.Material[], shadow: boolean) => {
        if (!geo) return;
        const m = new THREE.SkinnedMesh(geo, mat);
        m.bindMode = "detached";
        m.bind(body.skeleton, body.bindMatrix);
        m.frustumCulled = false;
        m.castShadow = shadow;
        body.parent!.add(m);
      };
      this.own = addOns(wear, look, names);
      hang(this.own, body.material, false);
      if (wear.gear.visor !== "none") hang(visorGeometry(names), visorMaterial(wear.gear.visor, look), false);
    }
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

  /** Adds the joints that exist only on screen, and takes their bones off the physics bodies. */
  private grow(mesh: THREE.SkinnedMesh, named: Map<string, THREE.Object3D>, k: number, g: number) {
    const old = mesh.skeleton;
    const fingers = FINGERS.map((name) => {
      const b = new THREE.Bone();
      b.name = name;
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
      return b;
    });
    const hands = [old.bones.findIndex((b) => b.name === "LeftHand"), old.bones.findIndex((b) => b.name === "RightHand")];
    mesh.bind(new THREE.Skeleton([...old.bones, ...fingers], [...old.boneInverses, ...fingers.map((_, i) => old.boneInverses[hands[i < 3 ? 0 : 1]].clone())]), mesh.bindMatrix);
    const taken = new Set<THREE.Object3D>();
    const joint = (part: number, at: readonly number[], size: THREE.Vector3, ...names: string[]): Joint => ({
      part, size, at: new THREE.Vector3(at[0] - CENTRE[part][0], at[1] - CENTRE[part][1], at[2] - CENTRE[part][2]),
      bones: names.flatMap((n) => {
        const bone = named.get(n);
        if (!bone) return [];
        taken.add(bone);
        return [{ bone, bind: new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]).multiply(bone.matrixWorld) }];
      }),
    });
    const same = this.stretch[P.head];
    this.waist = joint(P.spine, [0, 1.05, 0], this.stretch[P.spine], "Spine");
    this.neck = joint(P.chest, [0, 1.42, 0], same, "Neck");
    this.eyes = joint(P.head, [0, 1.604, 0.02], same, "Face_EyeL", "Face_EyeR");
    const palm = new THREE.Vector3(k, (k + g) / 2, (k + g) / 2);
    for (const s of [1, -1] as const) {
      const side = s > 0 ? "Left" : "Right";
      const fore = s > 0 ? P.foreL : P.foreR;
      const flip = (p: readonly number[]) => [p[0] * s, p[1], p[2]];
      const hand = named.get(`${side}Hand`)!;
      const from = s > 0 ? 0 : 3;
      /** Finger bones share the hand's place in the starting pose. */
      const digit = (n: number, at: readonly number[]): Joint => ({
        part: fore, size: palm, at: new THREE.Vector3(at[0] * s, at[1], at[2]).sub(new THREE.Vector3(...WRIST).multiply(new THREE.Vector3(s, 1, 1))),
        bones: [{ bone: fingers[from + n], bind: new THREE.Matrix4().makeTranslation(-at[0] * s, -at[1], -at[2]).multiply(hand.matrixWorld) }],
      });
      const knuckles = digit(0, KNUCKLE);
      const tips = digit(1, FINGERTIP);
      tips.at.x -= knuckles.at.x;
      const thumb = digit(2, THUMB);
      this.limbs.push({
        s, arm: s > 0 ? P.armL : P.armR, fore, foot: s > 0 ? P.footL : P.footR,
        collar: joint(P.chest, [0.05 * s, 1.343, 0], this.stretch[P.chest], `${side}Shoulder`),
        wrist: joint(fore, flip(WRIST), palm, `${side}Hand`),
        knuckles, tips, thumb,
        toes: joint(s > 0 ? P.footL : P.footR, [0.104 * s, 0.075, 0.1], same, `${side}ToeBase`),
      });
    }
    this.bones = this.bones.filter((b) => !taken.has(b.bone));
  }
  private waist!: Joint;
  private neck!: Joint;
  private eyes!: Joint;
  private limbs: Array<{ s: 1 | -1; arm: number; fore: number; foot: number; collar: Joint; wrist: Joint; knuckles: Joint; tips: Joint; thumb: Joint; toes: Joint }> = [];

  /** Lets go of what only he has. The uniform, the visor and the team's logo are shared, and stay. */
  dispose() {
    this.own?.dispose();
    for (const p of this.plates) {
      p.geometry.dispose();
      (p.material as THREE.MeshStandardMaterial).map?.dispose();
      (p.material as THREE.Material).dispose();
    }
  }
  private own: THREE.BufferGeometry | null = null;

  /** Show the physics bodies instead of the uniform. */
  bodies(on: boolean) {
    this.shell.visible = on;
    this.skin.visible = !on;
  }

  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private r = new THREE.Quaternion();
  private one = new THREE.Vector3(1, 1, 1);
  private turns = Array.from({ length: PART_COUNT }, () => new THREE.Quaternion());
  private ball = new THREE.Vector3();
  private v = new THREE.Vector3();
  private w = new THREE.Vector3();
  private x = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private hand = new THREE.Quaternion();
  private palmAt = new THREE.Vector3();
  private tipAt = new THREE.Vector3();

  /** Put a joint's bones at a place in the world, turned this way. */
  private set(j: Joint, at: THREE.Vector3, turn: THREE.Quaternion) {
    this.m.compose(at, turn, j.size);
    for (const { bone, bind } of j.bones) bone.matrixWorld.multiplyMatrices(this.m, bind);
  }
  private spot(j: Joint, out: THREE.Vector3) {
    return out.copy(j.at).applyMatrix4(this.parts[j.part]);
  }

  /** The small joints, from the bodies on either side of them. `speed` is how fast he is moving, m/s. */
  private details(speed: number) {
    const { turns, q, r, v, w, x, ball } = this;
    this.set(this.waist, this.spot(this.waist, v), q.copy(turns[P.pelvis]).slerp(turns[P.spine], 0.6));
    this.set(this.neck, this.spot(this.neck, v), q.copy(turns[P.chest]).slerp(turns[P.head], 0.5));
    // Eyes find the ball when it is anywhere in front of him; the head is already on whatever he is watching.
    this.spot(this.eyes, v);
    w.copy(ball).sub(v).applyQuaternion(r.copy(turns[P.head]).invert()).normalize();
    const see = ease((w.z - 0.45) / 0.25);
    v.add(x.set(w.x * 0.013 * see, w.y * 0.009 * see, 0).applyQuaternion(turns[P.head]));
    this.set(this.eyes, v, turns[P.head]);

    for (const l of this.limbs) {
      const { s } = l;
      // Collarbone: lifts and comes forward with the arm.
      w.set(s, 0, 0).applyQuaternion(turns[l.arm]).applyQuaternion(r.copy(turns[P.chest]).invert());
      q.copy(turns[P.chest]).multiply(r.setFromAxisAngle(AZ, s * 0.18 * Math.max(-0.6, w.y))).multiply(r.setFromAxisAngle(AY, -s * 0.22 * w.z));
      this.set(l.collar, this.spot(l.collar, v), q);

      // Wrist. The palm turns to the ball as it arrives, and lies flat when he puts a hand on the grass.
      const hand = this.hand.copy(turns[l.fore]);
      this.spot(l.wrist, v);
      const palm = this.palmAt.set(s * 0.07, -0.02, 0).applyQuaternion(hand).add(v);
      const gap = palm.distanceTo(ball);
      const near = 1 - ease((gap - 0.16) / 0.3);
      const coming = (1 - ease((gap - 0.9) / 1.2)) * (1 - ease((0.3 - gap) / 0.14)) * ease((ball.y - 0.4) / 0.3);
      w.set(0, -1, 0).applyQuaternion(hand);
      if (near > 0) this.bend(hand, w, x.copy(ball).sub(palm).normalize(), 0.8 * near);
      const flat = (1 - ease((palm.y - 0.07) / 0.13)) * ease((0.25 - w.y) / 0.4) * (1 - near);
      if (flat > 0) this.bend(hand, w, x.set(0, -1, 0), 1.35 * flat);
      if (near + flat <= 0) hand.multiply(r.setFromAxisAngle(AZ, -s * 0.16));
      this.set(l.wrist, v, hand);

      // Fingers: loose at rest, a half fist when he runs, open for a catch, closed on the ball.
      const rest = 0.38 + 0.6 * ease((speed - 2) / 4);
      const curl = (rest * (1 - coming) + 0.1 * coming) * (1 - near) * (1 - flat) + 0.55 * near + 0.05 * flat;
      const at = this.palmAt.copy(l.knuckles.at).multiply(l.wrist.size).applyQuaternion(hand).add(v);
      q.copy(hand).multiply(r.setFromAxisAngle(AZ, -s * curl));
      this.set(l.knuckles, at, q);
      this.tipAt.copy(l.tips.at).multiply(l.wrist.size).applyQuaternion(q).add(at);
      this.set(l.tips, this.tipAt, q.multiply(r.setFromAxisAngle(AZ, -s * curl * 1.25)));
      at.copy(l.thumb.at).multiply(l.wrist.size).applyQuaternion(hand).add(v);
      this.set(l.thumb, at, q.copy(hand).multiply(r.setFromAxisAngle(AX, 0.15 + curl * 0.6)));

      // Toes stay on the grass while the heel comes up.
      this.spot(l.toes, v);
      w.set(0, 0, 1).applyQuaternion(turns[l.foot]);
      const lift = w.y < 0 ? Math.min(0.85, Math.asin(Math.min(1, -w.y))) * (1 - ease((v.y - 0.1) / 0.14)) : 0;
      this.set(l.toes, v, q.copy(turns[l.foot]).multiply(r.setFromAxisAngle(AX, -lift)));
    }
  }
  /** Turn `hand` so that `from` points toward `to`, but no further than `most` radians. */
  private bend(hand: THREE.Quaternion, from: THREE.Vector3, to: THREE.Vector3, most: number) {
    const angle = from.angleTo(to);
    if (angle < 1e-3) return;
    this.r.setFromUnitVectors(from, to);
    this.q.identity().slerp(this.r, Math.min(1, most / angle));
    hand.premultiply(this.q);
  }
  /** Pose from two neighbouring frames of the log. */
  pose(a: Float32Array, b: Float32Array, u: number, offset: number) {
    for (let i = 0; i < PART_COUNT; i++) {
      const o = offset + i * PART_FLOATS;
      this.p.set(a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + (b[o + 2] - a[o + 2]) * u);
      this.q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]).slerp(this.r.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]), u);
      this.turns[i].copy(this.q);
      if (i === P.pelvis) this.at.copy(this.p);
      this.capsules[i].matrix.compose(this.p, this.q, this.one);
      this.parts[i].compose(this.p, this.q, this.stretch[i]);
    }
    for (const { bone, part, bind } of this.bones) bone.matrixWorld.multiplyMatrices(this.parts[part], bind);
    // The ball is the last thing in every frame, and frames are 1/60 s apart.
    const o = a.length - PART_FLOATS;
    this.ball.set(a[o] + (b[o] - a[o]) * u, a[o + 1] + (b[o + 1] - a[o + 1]) * u, a[o + 2] + (b[o + 2] - a[o + 2]) * u);
    this.details(Math.hypot(b[offset] - a[offset], b[offset + 2] - a[offset + 2]) * 60);
    this.decal?.matrix.copy(this.parts[P.head]);
    for (const p of this.plates) p.matrix.multiplyMatrices(this.parts[P.chest], p.userData.local as THREE.Matrix4);
  }
}
