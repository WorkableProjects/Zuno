/**
 * Draws a simulated player with the Polyfork model. Every bone is placed straight from the physics body it belongs to, so
 * the picture can never disagree with the simulation. The small joints the physics does not have (waist, neck, collarbones,
 * wrists, fingers, toes and eyes) are worked out from the bodies around them.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CENTRE, P, PART_COUNT, partShapes, scaleOf } from "../sim/physics/body";
import { PART_FLOATS, type PlayLogPlayer } from "../sim/log/playlog";
import { crestOf } from "../gmCrests";
import { canvas, drawCrest } from "./paint";
import { morph, shapeOf, type Shape } from "./bodyShape";
import { chestPicture, platePicture, plateTexture } from "./numbers";
import { coachParts } from "./coachBody";
import { firstOf, land, OUT } from "./caught";
import { layersOf, sewn, type Layers } from "./layers";
import { clothOf, dress, plainly, suitOf, swayOf, zoned, type Suit } from "./suit";
import { inkHex, ZONE, type Ink, type Kit, type Uniform } from "./uniforms";
import { rigid } from "./rigid";
import type { StadiumTeam } from "./look";
import type { Wear } from "../gmGear";
import { anatomyOf } from "./anatomy";
import { decalGeometry, headOf } from "./head";
import { helmetOf, maskOf, Tumble } from "./loose";
import { addOns, visorGeometry, visorMaterial, wearFor, Z } from "./gear3d";

const BONE_PART: Record<string, number> = {
  Hips: P.pelvis, Spine: P.spineLow, Spine1: P.spine, Spine2: P.chest, LeftShoulder: P.collarL, RightShoulder: P.collarR, Neck: P.neck, Head: P.head,
  LeftArm: P.armL, LeftForeArm: P.foreL, LeftHand: P.handL, RightArm: P.armR, RightForeArm: P.foreR, RightHand: P.handR,
  LeftUpLeg: P.thighL, LeftLeg: P.shinL, LeftFoot: P.footL, LeftToeBase: P.toeL,
  RightUpLeg: P.thighR, RightLeg: P.shinR, RightFoot: P.footR, RightToeBase: P.toeR,
};

export interface TeamLook {
  jersey: string;
  pants: string;
  helmet: string;
  stripe: string;
  number: string;
  /** What it is called, for backs that carry the club and not the man. */
  club?: string;
  /** The club's own two colours, for gear. */
  colors?: [string, string];
  away?: boolean;
  /** The club's design, and the kit it is wearing today. */
  uni?: Uniform;
  kit?: Kit;
  /** Whose logo goes on the helmet. */
  crest?: StadiumTeam;
}

/** How big the head and helmet are drawn, next to the size they are modelled at. */
const HEAD = 0.88;
/** The model has mittens. These are the bones of the fingers that replace them, after the skeleton's own. */
const FINGERS = ["LeftKnuckles", "LeftFingertips", "LeftThumb", "RightKnuckles", "RightFingertips", "RightThumb"] as const;
/** Rig positions of the joints that exist only on screen, for the left side. */
const WRIST = [0.687, 1.343, 0] as const;
const KNUCKLE = [0.768, 1.343, 0] as const;
const FINGERTIP = [0.808, 1.343, 0] as const;
const THUMB = [0.712, 1.332, 0.046] as const;

/** The model comes as body, helmet, shirt, trousers and shoes on one skeleton. One mesh draws five times faster. */
const whole = new Map<string, Suit>();
/** Without the head the model came with: helmet, mask, strap and face are all made in head.ts. */
function headless(g: THREE.BufferGeometry, mesh: string, names: string[]): THREE.BufferGeometry | null {
  const zone = g.getAttribute("zone");
  const keep: number[] = [];
  const [at, weight] = [g.getAttribute("skinIndex"), g.getAttribute("skinWeight")];
  const mine = (v: number) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (weight.getComponent(v, k) > weight.getComponent(v, best)) best = k;
    return /^(Head|Face_)/.test(names[at.getComponent(v, best)] ?? "");
  };
  if (!mesh.includes("hat")) for (let v = 0; v < zone.count; v += 3) if (!mine(v) || !mine(v + 1) || !mine(v + 2)) keep.push(v, v + 1, v + 2);
  if (keep.length === zone.count) return g;
  if (!keep.length) return null;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize;
    const data = name === "skinIndex" ? new Uint16Array(keep.length * n) : new Float32Array(keep.length * n);
    keep.forEach((v, i) => { for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(v, k); });
    out.setAttribute(name, new THREE.BufferAttribute(data, n));
  }
  return out;
}
/** What stays of the old model: the neck, and the new head. */
function onlyShirt(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const [zone, p] = [g.getAttribute("zone"), g.getAttribute("position")];
  const old = (v: number) => { const z = zone.getX(v); return (z >= Z.armL && z <= Z.sole) || z === ZONE.pants || z === ZONE.jersey || (z === Z.keep && p.getY(v) < 1.46) || (z === Z.skin && p.getY(v) < 1.38); };
  const keep: number[] = [];
  for (let v = 0; v < zone.count; v += 3) if (!(old(v) && old(v + 1) && old(v + 2))) keep.push(v, v + 1, v + 2);
  if (keep.length === zone.count) return g;
  if (!keep.length) return null;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize, data = name === "skinIndex" ? new Uint16Array(keep.length * n) : new Float32Array(keep.length * n);
    keep.forEach((v, i) => { for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(v, k); });
    out.setAttribute(name, new THREE.BufferAttribute(data, n));
  }
  return out;
}
function dressed(rig: THREE.Object3D, fine = false): Suit {
  const id = `${rig.uuid}${fine}`;
  const seen = whole.get(id);
  if (seen) return seen;
  const parts: THREE.BufferGeometry[] = [];
  let bones: string[] = [];
  rig.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const g = m.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "color", "skinIndex", "skinWeight"].includes(name)) g.deleteAttribute(name);
    const flat = g.index ? g.toNonIndexed() : g;
    flat.setAttribute("zone", new THREE.BufferAttribute(zoned(m), 1));
    const loose = headless(flat, m.name, m.skeleton.bones.map((b) => b.name));
    if (!loose) return;
    if (parts.length) parts.push(loose);
    else {
      bones = m.skeleton.bones.map((b) => b.name);
      parts.push(loose, headOf(bones, fine));
    }
  });
  // The model gave him its shirt. Arms, hands, legs and shoes are made in anatomy.ts.
  const kept = parts.map((g) => onlyShirt(g)).filter((g): g is THREE.BufferGeometry => !!g);
  parts.splice(0, parts.length, ...kept, anatomyOf([...bones, ...FINGERS], fine));
  for (const g of parts) if (!g.getAttribute("swell")) g.setAttribute("swell", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  // Same storage everywhere, or they will not merge.
  for (const g of parts) for (const [name, a] of Object.entries(g.attributes)) {
    const data = name === "skinIndex" ? new Uint16Array(a.count * a.itemSize) : new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  const done = suitOf(mergeGeometries(parts)!, [...bones, ...FINGERS]);
  whole.set(id, done);
  return done;
}

/** The shared body, for anyone who wants to look at it on its own. */
export const suitFor = (rig: THREE.Object3D, fine = false): Suit => dressed(rig, fine);

/** The team logo on both sides of the helmet, wrapped to the shell. One geometry and one texture per team. */
/** Logos with letters in them: the same way round on both sides. */
const READS = new Set(["GB", "NYG", "NYJ", "SF", "KC", "PIT", "LV", "TEN", "WAS", "CHI", "HOU", "BAL"]);
const decals = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material }>();
function decalOf(rig: THREE.Object3D, look: TeamLook, key: string): THREE.Mesh | null {
  if (!look.crest) return null;
  // A real club's set may carry another picture on the helmet, or none at all.
  const mark = (look.uni as { crest?: string | null } | undefined)?.crest;
  if (mark === null) return null;
  const crest = mark ? { ...look.crest, logo: { ...look.crest.logo, image: { data: `nfl/${mark}.webp` } } } : look.crest;
  const id = `${rig.uuid}-${key}`;
  let d = decals.get(id);
  if (!d) {
    // Drawn marks look forward on both sides; a letter has to stay readable.
    const geo = decalGeometry(CENTRE[P.head], !crestOf(crest) || (!!crest.nfl && READS.has(crest.abbr)));
    const [art, g] = canvas(256, 256);
    drawCrest(g, crest, 128, 128, 240);
    const map = new THREE.CanvasTexture(art);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    d = { geo, mat: new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.45, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2 }) };
    decals.set(id, d);
  }
  const mesh = new THREE.Mesh(d.geo, d.mat);
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** What is on the head of somebody without a helmet. It turns with the head, like a decal. */
function hatOf(kind: "cap" | "hair", hair: string, look: TeamLook, skin: string, cut?: string): THREE.Mesh {
  const bits: THREE.BufferGeometry[] = [];
  const c = CENTRE[P.head];
  const ink = (g: THREE.BufferGeometry, hex: string) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    const k = new THREE.Color(hex);
    flat.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: flat.getAttribute("position").count }, () => k.toArray()).flat(), 3));
    bits.push(flat.translate(-c[0], -c[1], -c[2]));
  };
  // The back of the head, the ears, then hair, and the cap over it.
  ink(new THREE.SphereGeometry(1, 18, 14).scale(0.082, 0.108, 0.094).translate(0, 1.622, -0.012), skin);
  for (const s of [1, -1]) ink(new THREE.SphereGeometry(1, 8, 6).scale(0.012, 0.026, 0.018).translate(s * 0.086, 1.605, -0.005), skin);
  if (kind === "hair" && cut) for (const g of haircut(cut)) ink(g, hair);
  else ink(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(-0.42).scale(0.088, 0.112, 0.1).translate(0, 1.626, -0.014), hair);
  if (kind === "cap") {
    ink(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.08).scale(0.097, 0.098, 0.112).translate(0, 1.652, -0.004), look.helmet);
    ink(new THREE.CylinderGeometry(0.098, 0.098, 0.012, 20, 1, false, -Math.PI / 2, Math.PI).scale(0.86, 1, 0.92).rotateX(0.14).translate(0, 1.655, 0.088), look.helmet);
  }
  const mesh = new THREE.Mesh(mergeGeometries(bits)!, rigid(trim));
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Skin under stadium light. The palette was drawn for flat portraits: lit by the sun its lightest tones go to chalk and the ones in the middle to
 * orange. Here they are a little darker, less yellow and less strong, the way skin is in a photograph.
 */
const HSL = { h: 0, s: 0, l: 0 };
export function flesh(hex: string): string {
  new THREE.Color(hex).getHSL(HSL, THREE.SRGBColorSpace);
  const light = Math.max(0, HSL.l - 0.5), mid = 1 - Math.min(1, Math.abs(HSL.l - 0.52) / 0.3);
  return `#${new THREE.Color().setHSL((HSL.h - 0.012 + 1) % 1, HSL.s * (0.8 - 0.14 * mid), HSL.l - light * 0.34 - 0.02 * mid, THREE.SRGBColorSpace).getHexString()}`;
}
/** Beards by the number the shader knows them by. */
const BEARDS: Record<string, number> = { moustache: 2, goatee: 3, full: 4, heavy: 4, strap: 6, boxed: 7 };
/** What grows on his head, cut the way his portrait has it. */
function haircut(cut: string): THREE.BufferGeometry[] {
  const cap = (sx: number, sy: number, sz: number, down: number, rough: number, fine: number, y = 1.626, z = -0.014) => {
    const g = new THREE.SphereGeometry(1, 40, 22, 0, Math.PI * 2, 0, Math.PI * down).rotateX(-0.42).scale(sx, sy, sz), p = g.getAttribute("position");
    if (rough) for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i) * fine, p.getY(i) * fine, p.getZ(i) * fine], k = 1 + rough * (Math.sin(a + 1.7 * b) * Math.sin(b * 1.3 - c) + 0.6 * Math.sin(c * 1.9 + a * 0.7));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g.translate(0, y, z);
  };
  switch (cut) {
    case "bald": return [];
    case "buzz": return [cap(0.0845, 0.1105, 0.0965, 0.54, 0, 0)];
    case "fade": return [cap(0.0835, 0.1095, 0.0955, 0.56, 0, 0), cap(0.086, 0.121, 0.098, 0.36, 0.012, 190)];
    case "waves": return [cap(0.0855, 0.1125, 0.0975, 0.54, 0.008, 150)];
    case "afro": return [cap(0.116, 0.146, 0.126, 0.6, 0.03, 120, 1.634)];
    case "curls": return [cap(0.098, 0.13, 0.11, 0.55, 0.055, 105)];
    case "swept": return [cap(0.088, 0.113, 0.1, 0.55, 0, 0), cap(0.09, 0.128, 0.1, 0.34, 0.02, 60, 1.63, -0.006)];
    case "flat": return [cap(0.086, 0.112, 0.098, 0.55, 0, 0), new THREE.CylinderGeometry(0.08, 0.084, 0.05, 28, 1).translate(0, 1.735, -0.018)];
    case "bun": return [cap(0.087, 0.112, 0.099, 0.56, 0, 0), new THREE.SphereGeometry(0.036, 16, 12).translate(0, 1.712, -0.085)];
    case "rows": case "locs": return [cap(0.085, 0.111, 0.097, 0.56, 0, 0), ...[-3, -2, -1, 0, 1, 2, 3].map((n) => new THREE.TorusGeometry(0.104, 0.006, 6, 26, Math.PI * 1.02).rotateY(Math.PI / 2).rotateX(-0.25).scale(1, 1.07, 0.95).translate(n * 0.0215, 1.626 - Math.abs(n) * Math.abs(n) * 0.0032, -0.014))];
    case "long": return [cap(0.093, 0.118, 0.106, 0.62, 0.012, 70)];
    default: return [cap(0.088, 0.116, 0.1, 0.55, 0.014, 130)];
  }
}
const HANG = new THREE.Matrix4(), BENT = new THREE.Euler();
/** Braids or long hair out of the back of the helmet. They hang from the nape and swing by themselves: see `braid`. */
const NAPE = new THREE.Vector3(0, 1.5 - CENTRE[P.head][1], -0.105 - CENTRE[P.head][2]);
const braids = new Map<string, THREE.BufferGeometry>();
function braidsOf(hair: string): THREE.Mesh {
  let g = braids.get(hair);
  if (!g) {
    const bits: THREE.BufferGeometry[] = [], k = new THREE.Color(hair);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.021, long = 0.2 + (Math.abs(i * 7) % 4) * 0.016;
      const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.012, 0.012), new THREE.Vector3(x * 1.05, -0.03, -0.014), new THREE.Vector3(x * 1.12, -long * 0.55, -0.052), new THREE.Vector3(x * 1.2, -long, -0.07)]), 7, 0.0115, 5).toNonIndexed();
      t.deleteAttribute("uv");
      const at = t.getAttribute("position"), ink: number[] = [];
      // Twisted, so light and dark take turns down the length of it.
      for (let v = 0; v < at.count; v++) { const l = 0.72 + 0.34 * Math.sin(at.getY(v) * 240 + i); ink.push(k.r * l, k.g * l, k.b * l); }
      t.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
      bits.push(t);
    }
    braids.set(hair, (g = mergeGeometries(bits)!));
  }
  const m = new THREE.Mesh(g, rigid(trim));
  m.matrixAutoUpdate = false;
  return m;
}

/** A number on the chest or the back, wrapped round him. */
function numberPlate(num: number, look: TeamLook, back: boolean, name: string | undefined, shape: Shape, suit: Suit, captain = false): THREE.Mesh {
  const kit = look.kit;
  const ink = (i: Ink) => inkHex(i, look.colors!);
  const front = !back && !!kit && !!look.crest && look.uni?.body !== ("referee" as string);
  const digits = platePicture(num, look.uni?.digits ?? "block", kit ? ink(kit.number) : look.number, kit ? ink(kit.edge) : look.stripe, back ? (look.uni?.back === "none" ? undefined : look.uni?.back === "club" ? look.club ?? name : name) : undefined, kit ? ink(kit.number) : look.number, look.uni?.outline);
  const map = plateTexture(front ? chestPicture(digits, { club: look.club ?? "", ink: ink(kit!.number), edge: ink(kit!.edge), jersey: ink(kit!.jersey[0]), league: !!look.crest!.nfl, captain }) : digits);
  // The front carries more than a number: the shield under the collar, the club's word, and a C on the men who wear it.
  const [wide, high] = back ? [0.29, 0.29] : front ? [0.3, 0.35] : [0.262, 0.262];
  const y0 = back ? 1.262 : front ? 1.234 : 1.222;
  const geo = new THREE.PlaneGeometry(wide, high, 14, 16);
  const at = geo.getAttribute("position");
  const q: [number, number, number] = [0, 0, 0];
  const c = CENTRE[P.chest];
  for (let v = 0; v < at.count; v++) {
    const [x, y] = [at.getX(v), y0 + at.getY(v)];
    const deep = suit.cloth(back ? -x : x, y, back) + 0.0095;
    morph(shape, "body", back ? -x : x, y, back ? -deep : deep, q);
    at.setXYZ(v, q[0] - c[0], q[1] - c[1], q[2] - c[2]);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.4, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
}

/** A joint the physics does not have: where it sits on the body it hangs from, and the bones it moves. */
/** Everything he wears that is not the uniform. */
const trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
interface Joint { part: number; at: THREE.Vector3; size: THREE.Vector3; bones: Array<{ bone: THREE.Object3D; bind: THREE.Matrix4 }> }
const ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const AX = new THREE.Vector3(1, 0, 0);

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
  private readonly make: { suit: Suit; wear: Wear; look: TeamLook; shape: Shape };
  /** How far his shirt hangs behind him, in the frame of his chest, and how it ripples. */
  private readonly sway: THREE.Vector4;
  private readonly drift = new THREE.Vector3();
  private readonly was = new THREE.Vector3();
  private swayed = 0;
  /** How hard he has been working, 0 to 1, and where he is in a breath. Both outlast the play. */
  private heat = 0;
  private breath = 0;
  private lived = 0;
  private readonly layers: Layers;
  private readonly seed: number;

  constructor(model: THREE.Object3D, info: PlayLogPlayer, look: TeamLook, key: string, wear: Wear = wearFor(info), /** For close-ups: a face with every line in it. */ fine = false) {
    wear = { ...wear, skin: flesh(wear.skin) };
    const build = { heightIn: info.heightIn, weightLb: info.weightLb, speed: 0, strength: 0, agility: 0 };
    const k = scaleOf(build);
    // Height is one scale for everything. What he weighs for his height goes into the shape of every part.
    const shape = shapeOf(info.heightIn, info.weightLb);
    const g = k;
    this.make = { suit: dressed(model, fine), wear, look, shape };
    for (let i = 0; i < PART_COUNT; i++) {
      this.parts.push(new THREE.Matrix4());
      this.stretch.push(new THREE.Vector3(k, k, k));
    }
    // A helmet is a head and an inch of padding: next to his shoulders it is smaller than one thinks.
    this.stretch[P.head].multiplyScalar(HEAD);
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
          mesh.geometry = dress(dressed(model, fine), wear, look, shape);
          mesh.material = clothOf(look, key, wear, shape.cut);
          mesh.bindMode = "detached";
          mesh.castShadow = true;
          // A shadow is only his outline.
          const { outline, far } = this.make.suit;
          // From across the field nobody can see the padding inside his helmet or the lines round his eyes.
          if (!fine) {
            mesh.onBeforeRender = (_r, _s, cam, geo) => { if (cam.position.distanceToSquared(this.at) > 26 * 26) geo.setDrawRange(0, far); };
            mesh.onAfterRender = (_r, _s, _c, geo) => geo.setDrawRange(0, Infinity);
          }
          mesh.onBeforeShadow = (_r, _o, _c, _s, geo) => geo.setDrawRange(0, outline);
          mesh.onAfterShadow = (_r, _o, _c, _s, geo) => geo.setDrawRange(0, Infinity);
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
    this.sway = first ? swayOf((first as THREE.SkinnedMesh).material as THREE.Material) : new THREE.Vector4(0, 0, 0, 0);
    this.layers = layersOf(first ? ((first as THREE.SkinnedMesh).material as THREE.Material) : new THREE.Material());
    this.seed = ((info.num * 73 + info.heightIn * 151 + info.weightLb * 37 + info.team * 409) % 997) / 997;
    const l = this.layers;
    l.life.set(0, 0, 0, 0.08);
    l.marks.set(0, 0, wear.coach ? (wear.coach.beard === "stubble" ? 1 : wear.coach.beard === "shadow" ? 0.5 : 0.12) : wear.civil ? 0.25 : [0, 0.35, 0.7, 1][Math.floor(this.seed * 40) % 4], wear.civil ? 0 : wear.ink ? { none: 0, both: 0.9, left: 0.7419, right: 0.7549 }[wear.ink] : (this.seed * 13.7) % 1);
    if (wear.head && !wear.coach && !wear.civil) {
      const b = BEARDS[wear.head.beard] ?? 0, k = new THREE.Color(wear.head.hex);
      l.beard.set(k.r, k.g, k.b, b);
      l.marks.z = b ? 0.45 : wear.head.beard === "stubble" ? 1 : 0.22;
    }
    l.grab.w = 0;
    l.face.set(0, 0, 0);
    const body = first as THREE.SkinnedMesh | null;
    if (body) {
      this.grow(body, named, k, g);
      const names = body.skeleton.bones.map((b) => b.name);
      const hang = (geo: THREE.BufferGeometry | null, mat: THREE.Material | THREE.Material[], shadow: boolean) => {
        if (!geo) return null;
        const m = new THREE.SkinnedMesh(geo, mat);
        m.bindMode = "detached";
        m.bind(body.skeleton, body.bindMatrix);
        m.frustumCulled = false;
        m.castShadow = shadow;
        body.parent!.add(m);
        return m;
      };
      if (wear.hair && !wear.civil && !wear.coach) { this.locks = braidsOf(wear.hair); this.skin.add(this.locks); }
      if (wear.coach) {
        const parts = coachParts(wear.coach, look, wear.skin, plainly(shape), names, fine);
        for (const x of parts.pieces) { this.pieces.push(x); this.skin.add(x.mesh); }
        for (const x of parts.tied) { hang(x.geo, x.mat === "own" ? (body.material as THREE.Material) : x.mat, x.shadow); if (!x.kept) this.tied.push(x.geo); }
      }
      this.own = addOns(wear, look, names, shape, dressed(model, fine).cloth);
      this.body = body;
      this.gear = hang(this.own, trim, false);
      if (wear.gear.visor !== "none") this.glass = hang(visorGeometry(names, wear.gear.made?.visor, look), visorMaterial(wear.gear.visor, look, wear.gear.made?.visor), false);
    }
    this.skin.add(rig);
    if (!wear.civil || wear.badge) for (const s of wear.badge ? [-1] : [1, -1]) {
      const plate = wear.badge ? numberPlate(wear.badge.num, look, true, wear.badge.letter, shape, dressed(model, fine)) : numberPlate(info.num, look, s < 0, wear.name, shape, dressed(model, fine), wear.captain);
      if (first) sewn(plate.material as THREE.Material, (first as THREE.SkinnedMesh).material as THREE.Material, CENTRE[P.chest] as [number, number, number]);
      plate.matrixAutoUpdate = false;
      this.plates.push(plate);
      this.skin.add(plate);
    }
    model.updateMatrixWorld(true);
    this.decal = wear.coach ? null : wear.civil ? hatOf(wear.civil, wear.hair ?? "#2A1D14", look, wear.skin) : decalOf(model, look, key);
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
    const same = this.stretch[P.chest], skull = this.stretch[P.head];
    this.waist = joint(P.spine, [0, 1.05, 0], this.stretch[P.spine], "Spine");
    this.neck = joint(P.chest, [0, 1.42, 0], same, "Neck");
    this.eyes = joint(P.head, [0, 1.604, 0.02], skull, "Face_EyeL", "Face_EyeR");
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
    for (const x of this.pieces) x.mesh.geometry.dispose();
    for (const g of this.tied) g.dispose();
    this.own?.dispose();
    if (this.hat) { this.hat.bare.dispose(); this.hat.gearBare?.dispose(); for (const m of this.hat.group.children) (m as THREE.Mesh).geometry.dispose(); this.hat.hair.geometry.dispose(); }
    for (const p of this.plates) {
      p.geometry.dispose();
      (p.material as THREE.MeshStandardMaterial).map?.dispose();
      (p.material as THREE.Material).dispose();
    }
  }
  /** What hangs on a coach, and where. */
  private pieces: Array<{ part: number; mesh: THREE.Mesh }> = [];
  /** Cloth and thread of his own, which go when he goes. */
  private tied: THREE.BufferGeometry[] = [];
  private own: THREE.BufferGeometry | null = null;
  private body: THREE.SkinnedMesh | null = null;
  private gear: THREE.SkinnedMesh | null = null;
  private glass: THREE.SkinnedMesh | null = null;
  /** His helmet once it has been off, and the two sets of him, with and without. */
  private hat: { group: THREE.Group; bare: THREE.BufferGeometry; with: THREE.BufferGeometry; gearBare: THREE.BufferGeometry | null; hair: THREE.Mesh; path: Tumble | null; from: number } | null = null;
  /** `since` seconds after a blow took his helmet off, moving at `vel` when it did; null while he still has it on. */
  helmet(since: number | null, vel: THREE.Vector3, seed = 1) {
    if (since === null || since < 0) {
      if (this.hat?.group.visible) this.wearIt(true);
      return;
    }
    const { body, make } = this;
    if (!body) return;
    if (!this.hat) {
      const bones = body.skeleton.bones.map((b) => b.name), split = this.own ? maskOf(this.own, bones.indexOf("Head")) : null, group = new THREE.Group();
      group.matrixAutoUpdate = false;
      const shell = new THREE.Mesh(helmetOf(make.suit), body.material);
      shell.castShadow = true;
      group.add(shell);
      if (split) group.add(new THREE.Mesh(split.mask, rigid(trim)));
      const hair = hatOf("hair", make.wear.head?.hex ?? make.wear.hair ?? "#1B1410", make.look, make.wear.skin, make.wear.head?.cut);
      this.hat = { group, bare: dress(make.suit, { ...make.wear, civil: "hair" }, make.look, make.shape), with: body.geometry, gearBare: split?.rest ?? null, hair, path: null, from: -1 };
      this.skin.add(group, hair);
      group.visible = hair.visible = false;
    }
    const h = this.hat, size = this.stretch[P.head].x;
    if (!h.group.visible) {
      this.wearIt(false);
      if (!h.path) { const at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); this.parts[P.head].decompose(at, q, s); at.y += 0.05; h.path = new Tumble(at, q, vel, 0.135 * size, seed); }
    }
    h.path!.read(since, this.v, this.q);
    h.group.matrix.compose(this.v, this.q, this.stretch[P.head]);
    h.hair.matrix.copy(this.parts[P.head]);
    this.decal?.matrix.copy(h.group.matrix);
  }
  private wearIt(on: boolean) {
    const h = this.hat!;
    this.body!.geometry = on ? h.with : h.bare;
    if (this.gear && h.gearBare) this.gear.geometry = on ? this.own! : h.gearBare;
    if (this.glass) this.glass.visible = on;
    h.group.visible = h.hair.visible = !on;
    if (on) h.path = null;
  }

  private readonly round = new THREE.Sphere();
  /** Leaves him out of the picture when neither he nor his shadow can be in it. */
  /** All of him, whatever was left out of the last picture. */
  full() { this.skin.visible = !this.shell.visible; }
  cull(view: THREE.Frustum) {
    this.round.center.copy(this.at);
    this.round.radius = 4.5;
    this.skin.visible = !this.shell.visible && (view.intersectsSphere(this.round) || !!this.hat?.group.visible);
  }
  /** Show the physics bodies instead of the uniform. */
  bodies(on: boolean) {
    this.shell.visible = on;
    this.skin.visible = !on;
  }

  private drawn = new Float32Array(PART_COUNT * PART_FLOATS);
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
    this.set(this.waist, this.spot(this.waist, v), turns[P.spineLow]);
    this.set(this.neck, this.spot(this.neck, v), turns[P.neck]);
    // Eyes find the ball when it is anywhere in front of him; the head is already on whatever he is watching.
    this.spot(this.eyes, v);
    w.copy(ball).sub(v).applyQuaternion(r.copy(turns[P.head]).invert()).normalize();
    const see = ease((w.z - 0.45) / 0.25);
    v.add(x.set(w.x * 0.013 * see, w.y * 0.009 * see, 0).applyQuaternion(turns[P.head]));
    this.set(this.eyes, v, turns[P.head]);

    for (const l of this.limbs) {
      const { s } = l;
      // Collarbone: lifts and comes forward with the arm.
      this.set(l.collar, this.spot(l.collar, v), turns[s > 0 ? P.collarL : P.collarR]);

      // Wrist. The palm turns to the ball as it arrives, and lies flat when he puts a hand on the grass.
      const hand = this.hand.copy(turns[s > 0 ? P.handL : P.handR]);
      this.spot(l.wrist, v);
      const palm = this.palmAt.set(s * 0.07, -0.02, 0).applyQuaternion(hand).add(v);
      const gap = palm.distanceTo(ball);
      const near = 1 - ease((gap - 0.16) / 0.3);
      const coming = (1 - ease((gap - 0.9) / 1.2)) * (1 - ease((0.3 - gap) / 0.14)) * ease((ball.y - 0.4) / 0.3);
      w.set(0, -1, 0).applyQuaternion(hand);
      if (near > 0) this.bend(hand, w, x.copy(ball).sub(palm).normalize(), 0.8 * near);
      const flat = (1 - ease((palm.y - 0.07) / 0.13)) * ease((0.25 - w.y) / 0.4) * (1 - near);
      if (flat > 0) this.bend(hand, w, x.set(0, -1, 0), 1.35 * flat);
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

      this.set(l.toes, this.spot(l.toes, v), turns[s > 0 ? P.toeL : P.toeR]);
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
  /**
   * The shirt is not part of him. It hangs from the pads and the belt: when he speeds up it stays behind, when he stops it goes
   * on, and at a run it ripples. Told to the material as one push and one amount; the cloth in between gives the most.
   */
  private shirt() {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.swayed), { v, w, sway, drift } = this;
    v.setFromMatrixPosition(this.parts[P.spine]);
    if (dt <= 0 || this.swayed === 0 || v.distanceToSquared(this.was) > 4) { this.was.copy(v); this.swayed = now; return; }
    w.copy(v).sub(this.was).divideScalar(Math.max(dt, 1 / 120));
    this.was.copy(v);
    this.swayed = now;
    const speed = Math.min(10, w.length()), e = 1 - Math.exp(-dt * 7);
    // `drift` follows his speed a moment late. The difference is what pulls at the cloth.
    drift.lerp(w, e);
    // The wind gets under it: it pushes the cloth its own way and lets it snap back between gusts. Soaked cloth clings and hangs.
    const cling = 1 - 0.65 * this.layers.air.x, blow = this.outdoors ? OUT.wind * cling : 0;
    w.sub(drift).multiplyScalar(-0.012).addScaledVector(drift, -0.0011).multiplyScalar(cling);
    if (blow > 0.2) w.addScaledVector(OUT.blow, 0.0052 * cling * (1 + 0.28 * Math.sin(now * 7.3 + this.seed * 40)));
    w.clampLength(0, 0.055).applyQuaternion(this.r.copy(this.turns[P.spine]).invert());
    const s = 1 - Math.exp(-dt * 14);
    sway.set(sway.x + (w.x - sway.x) * s, sway.y + (w.y - sway.y) * s, sway.z + (w.z - sway.z) * s, sway.w + (0.0007 * speed * cling + 0.0011 * Math.min(7, blow) - sway.w) * s);
  }
  private locks: THREE.Mesh | null = null;
  private readonly swing = { x: 0, z: 0, vx: 0, vz: 0, at: 0 };
  /** Hair on a hook: it lags behind his head, trails when he runs and slaps back when he stops. */
  private braid() {
    if (!this.locks) return;
    const { swing: s, sway } = this, now = performance.now() / 1000, dt = Math.min(0.05, now - s.at);
    s.at = now;
    if (dt > 0) {
      const to = { x: Math.min(0.9, Math.max(-0.35, -sway.z * 26 + sway.w * 34)), z: Math.min(0.7, Math.max(-0.7, sway.x * 26)) };
      s.vx += ((to.x - s.x) * 130 - s.vx * 9) * dt; s.vz += ((to.z - s.z) * 130 - s.vz * 9) * dt;
      s.x += s.vx * dt; s.z += s.vz * dt;
    }
    this.locks.matrix.copy(this.parts[P.head]).multiply(HANG.makeRotationFromEuler(BENT.set(s.x, 0, s.z)).setPosition(NAPE));
  }
  /** What the layers of him need to know: how bent his arms are, how he breathes, sweats and blinks, and what the grass has left on him. */
  private living() {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.lived), { life, marks, face } = this.layers, { turns, drift } = this;
    this.lived = now;
    const bent = (a: number, b: number) => ease((turns[a].angleTo(turns[b]) - 0.25) / 1.7);
    life.x = bent(P.armL, P.foreL);
    life.y = bent(P.armR, P.foreR);
    if (dt <= 0) return;
    const speed = Math.min(9, drift.length()), work = (speed / 9) ** 2;
    this.heat += (work > this.heat ? (work - this.heat) * dt * 0.35 : -this.heat * dt * 0.03);
    this.breath += dt * (1.6 + 5.2 * this.heat);
    const air = Math.sin(this.breath + this.seed * 6);
    life.z = air * (0.35 + 0.65 * this.heat);
    life.w = Math.min(1, Math.max(0.08, life.w + dt * (this.heat * 0.02 - 0.0012)));
    // Down on the grass: earth where he lies, green where he slides.
    const low = this.parts[P.pelvis].elements[13];
    if (low < 0.5) { marks.x = Math.min(1, marks.x + dt * 0.05 * (1 + speed)); marks.y = Math.min(1, marks.y + dt * 0.09 * speed); }
    this.weathered(dt, speed, low < 0.5);
    // Blinks come every few seconds, now and then two at once. Mouth open for air, brow down when he strains.
    const u = (now * 0.27 + this.seed * 17) % 1, twice = Math.floor(now * 0.27 + this.seed * 17) % 5 === 0;
    const shut = (at: number) => Math.max(0, 1 - Math.abs(u - at) / 0.022);
    face.x = Math.min(1, 1.5 * Math.max(shut(0.5), twice ? shut(0.57) : 0));
    const k = 1 - Math.exp(-dt * 8);
    face.y += (Math.max(0, this.heat * (0.55 + 0.35 * air) - 0.12) - face.y) * k;
    // Somebody who is talking: the mouth opens and shuts with the syllables, a little differently every time.
    if (this.speaking) face.y = Math.max(0, 0.2 + 0.42 * Math.sin(now * 17 + 2.2 * Math.sin(now * 5.3)) + 0.18 * Math.sin(now * 31));
    else if (this.make.wear.coach?.mouth === "gum") face.y = Math.max(0, 0.1 + 0.13 * Math.sin(now * 7.4 + Math.sin(now * 0.9) * 3));
    face.z += (Math.max(work, 0.8 * Math.max(life.x, life.y) * this.heat) - face.z) * k;
  }
  /** Out on the field, where the weather is. In a studio or a dressing room there is none. */
  outdoors = false;
  private been = -1;
  private weathered(dt: number, speed: number, down: boolean) {
    const { air } = this.layers;
    if (!this.outdoors) { air.set(0, 0, 0, 0); return; }
    if (this.been !== OUT.day) { this.been = OUT.day; firstOf(air, (this.seed * 7.3) % 1); }
    land(air, dt, speed, down, this.heat);
    if (!OUT.shed || down) return;
    const head = this.parts[P.head].elements, { drift } = this, off = (kind: "powder" | "water" | "dust", much: number) => { if (Math.random() < dt * much) OUT.shed!(kind, this.at.x + (Math.random() - 0.5) * 0.4, head[13] - 0.25 * Math.random(), this.at.z + (Math.random() - 0.5) * 0.4, drift.x, drift.z); };
    if (speed > 3.2 && air.y > 0.15) off("powder", 7 * air.y);
    if (OUT.rain > 0.1 && air.x > 0.3) off("water", 3 * air.x + speed);
    if (speed > 4 && air.z > 0.2) off("dust", 3 * air.z);
  }
  /** He has the word. */
  speaking = false;
  /** Somebody's hand on his shirt: the cloth goes where the hand goes. `hard` 0 lets it go. */
  tug(hand: THREE.Vector3 | null, hard: number) {
    const { grab, pull } = this.layers;
    if (!hand || hard <= 0) { grab.w *= 0.8; if (grab.w < 0.01) grab.w = 0; return; }
    const { v, w } = this, body = hand.y > this.parts[P.spine].elements[13] ? P.chest : P.spine;
    v.copy(hand).applyMatrix4(this.inv.copy(this.parts[body]).invert());
    const c = CENTRE[body], flat = Math.hypot(v.x, v.z);
    if (flat > 0.55 || flat < 0.02 || Math.abs(v.y) > 0.4) { grab.w *= 0.8; return; }
    // Where the cloth is nearest to the hand, and from there out to it.
    const r = 0.15 / flat;
    w.set(v.x * r + c[0], v.y + c[1], v.z * r + c[2]);
    grab.set(w.x, w.y, w.z, grab.w + (hard - grab.w) * 0.3);
    pull.set(v.x / flat, -0.25, v.z / flat).multiplyScalar(Math.min(0.055, 0.02 + 0.12 * Math.max(0, flat - 0.15)));
  }
  private readonly inv = new THREE.Matrix4();
  /** Where one of his palms is. */
  palm(left: boolean, out: THREE.Vector3) { return out.setFromMatrixPosition(this.parts[left ? P.handL : P.handR]); }
  /** Where he is standing, and how high his helmet is. */
  /** Every part of him in the world, in the order of `P`. */
  get joints(): readonly THREE.Matrix4[] { return this.parts; }
  place() {
    const head = this.parts[P.head].elements;
    return { x: this.at.x, y: this.at.y, z: this.at.z, top: head[13] + 0.16 };
  }
  /** Pose from two neighbouring frames of the log. */
  pose(a: Float32Array, b: Float32Array, u: number, offset: number, /** Changes the parts before they are drawn. */ touch?: (parts: Float32Array) => void) {
    const d = this.drawn;
    for (let i = 0; i < PART_COUNT; i++) {
      const o = offset + i * PART_FLOATS;
      const to = i * PART_FLOATS;
      for (let c = 0; c < 3; c++) d[to + c] = a[o + c] + (b[o + c] - a[o + c]) * u;
      this.q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]).slerp(this.r.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]), u);
      d[to + 3] = this.q.x; d[to + 4] = this.q.y; d[to + 5] = this.q.z; d[to + 6] = this.q.w;
    }
    touch?.(d);
    for (let i = 0; i < PART_COUNT; i++) {
      const o = i * PART_FLOATS;
      this.p.set(d[o], d[o + 1], d[o + 2]);
      this.q.set(d[o + 3], d[o + 4], d[o + 5], d[o + 6]);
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
    // With his helmet off the logo lies where the helmet does, and his hair goes with his head.
    if (this.hat?.group.visible) this.hat.hair.matrix.copy(this.parts[P.head]);
    else this.decal?.matrix.copy(this.parts[P.head]);
    this.shirt();
    this.braid();
    this.living();
    for (const x of this.pieces) x.mesh.matrix.copy(this.parts[x.part]);
    for (const p of this.plates) p.matrix.copy(this.parts[P.chest]);
  }
}
