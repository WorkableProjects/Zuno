/**
 * A coach, on the same skeleton and in the same layers as the players: the shape of his face, his hair, what is on his head, the
 * cut of his clothes and the things he carries. All of it comes from his look (gmCoachLook.ts), one layer at a time.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { defaultGear, type Wear } from "../gmGear";
import { clothInk, hairInk, LEG_INK, SKIN_TONES, TOPS, BEARDS, weightOfLook, type CoachLook } from "../gmCoachLook";
import { hashSeed } from "../gmRandom";
import { CENTRE, P } from "../sim/physics/body";
import { skinAt } from "./head";
import { skirt } from "./tailor";
import { morph, type Shape } from "./bodyShape";
import { clubMarks, hairOf, ownHair, sewing } from "./coachDetail";
import type { StadiumTeam } from "./look";
import type { TeamLook } from "./playerView";
import type { Uniform } from "./uniforms";

const step = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** His face against the one every man starts with. Glasses and hair go through it as well, so they sit where the face is. */
export function faceMorph(l: CoachLook, p: [number, number, number]) {
  const [x, y, z] = p, in1 = step(1.44, 1.48, y);
  const wide = 1 + (l.face - 2) * 0.032, low = step(1.57, 1.49, y), jaw = 1 + (l.jaw - 2) * 0.05 * low + (l.build - 2) * 0.022 * low;
  p[0] = x * (1 + (wide * jaw - 1) * in1);
  const nose = step(1.545, 1.56, y) * step(1.605, 1.58, y) * step(0.022, 0.008, Math.abs(x)) * step(0.09, 0.1, z);
  p[2] = z + (l.nose - 2) * 0.0042 * nose;
}

/** What the material is told: which cut his top is, how old he is, his beard and its color. */
export interface Cut { top: number; age: number; beard: number; hair: THREE.Color; main: THREE.Color; trim: THREE.Color; under: THREE.Color; shoe: THREE.Color; sole: THREE.Color; sleeve: THREE.Color | null; shorts: boolean }
const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
export function cutOf(l: CoachLook, colors: readonly [string, string]): Cut {
  const main = new THREE.Color(clothInk(l.topColor, colors)), second = new THREE.Color(l.topColor === "second" ? colors[0] : colors[1]);
  const trim = Math.abs(lum(main) - lum(second)) < 0.06 ? new THREE.Color(lum(main) > 0.3 ? "#17191C" : "#ECEDE8") : second;
  const under = new THREE.Color(l.top === "vest" ? (lum(main) > 0.3 ? "#2A2D31" : "#D9DBD8") : "#ECEDE8");
  const shoe = { trainers: "#25282C", white: "#E8E8E3", dress: "#1C120C", boots: "#5B4128" }[l.shoes], sole = { trainers: "#D8D8D2", white: "#D8D8D2", dress: "#0C0A09", boots: "#241A12" }[l.shoes];
  return { top: 1 + TOPS.indexOf(l.top), age: l.age / 4, beard: l.like?.beard === "strap" ? 6 : BEARDS.indexOf(l.beard), hair: new THREE.Color(hairInk(l)), main, trim, under, shoe: new THREE.Color(shoe), sole: new THREE.Color(sole), sleeve: l.top === "polo" ? null : l.top === "vest" ? under : main, shorts: l.legs === "shorts" };
}

/** Everything PlayerView needs to draw him. */
export function coachWear(l: CoachLook, team: Pick<StadiumTeam, "colors"> & Partial<StadiumTeam>, name = ""): { heightIn: number; weightLb: number; wear: Wear; look: TeamLook; key: string } {
  const main = clothInk(l.topColor, team.colors), legs = LEG_INK[l.legs], sleeves = l.top === "polo" ? "none" : "both";
  const kit = { jersey: [main, main, "#121416"], number: "#121416", edge: "#121416", pants: [legs, l.legs === "khaki" || l.legs === "shorts" ? "#3A2618" : "#121416", "#121416"], socks: "#22262A" };
  const uni = { shell: ["#121416", "#121416", "#121416"], paint: "plain", finish: "matte", mask: "k", body: "plain", sleeve: "plain", leg: "plain", digits: "block", home: kit, away: kit } as unknown as Uniform;
  const look = { uni, kit: kit as never, colors: team.colors as [string, string], jersey: main, pants: legs, stripe: "#121416", number: "#121416", helmet: clothInk(l.hatColor, team.colors), ...(team.logo ? { crest: team as StadiumTeam } : {}) } as TeamLook;
  const gear = { ...defaultGear({ id: 41, pos: "K" }), sleeves, sleeveStyle: "solid", sleeveLength: "full", gloves: "none", elbow: "none", wrist: "none", bicep: "none", fingers: "none", socks: l.legs === "shorts" ? "low" : "black", cleats: "low", cleatColor: "black", cleatStyle: "solid", accent: "black", towel: "none", handwarmer: false } as unknown as Wear["gear"];
  const key = `coach${hashSeed(JSON.stringify(l), team.colors.join(), name).toString(36)}`;
  return { heightIn: l.heightIn, weightLb: weightOfLook(l), look, key, wear: { gear, skin: SKIN_TONES[l.skin], hair: hairInk(l), civil: l.hat === "cap" ? "cap" : "hair", key, name, coach: l } };
}

/** Hangs loose pieces on one part of him; places are where they are on the model. */
class Pile {
  private bits: THREE.BufferGeometry[] = [];
  constructor(private part: number, private shape?: (p: [number, number, number]) => void) {}
  add(g: THREE.BufferGeometry, hex: string | THREE.Color, rough = 1) {
    void rough;
    const flat = g.index ? g.toNonIndexed() : g, k = new THREE.Color(hex), at = flat.getAttribute("position") as THREE.BufferAttribute;
    flat.deleteAttribute("uv");
    if (this.shape) { const p: [number, number, number] = [0, 0, 0]; for (let i = 0; i < at.count; i++) { p[0] = at.getX(i); p[1] = at.getY(i); p[2] = at.getZ(i); this.shape(p); at.setXYZ(i, ...p); } }
    flat.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, () => k.toArray()).flat(), 3));
    const c = CENTRE[this.part];
    this.bits.push(flat.translate(-c[0], -c[1], -c[2]));
    return this;
  }
  tube(pts: Array<[number, number, number]>, r: number, hex: string, n = 14) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 6), hex); }
  mesh(m: THREE.Material): THREE.Mesh | null {
    if (!this.bits.length) return null;
    const out = new THREE.Mesh(mergeGeometries(this.bits)!, m);
    out.matrixAutoUpdate = false;
    out.castShadow = true;
    return out;
  }
}
const ball = (r: [number, number, number], at: [number, number, number], w = 18, h = 12) => new THREE.SphereGeometry(1, w, h).scale(...r).translate(...at);
const box = (s: [number, number, number], at: [number, number, number]) => new THREE.BoxGeometry(...s).translate(...at);
const dome = (r: [number, number, number], at: [number, number, number], down: number, tilt: number) => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * down).rotateX(tilt).scale(...r).translate(...at);

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
const hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15 });
const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.85 });
const lens = new THREE.MeshPhysicalMaterial({ color: "#DCE8F0", transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, clearcoat: 1, side: THREE.DoubleSide });
const shade = new THREE.MeshPhysicalMaterial({ color: "#0C0E12", transparent: true, opacity: 0.88, roughness: 0.06, metalness: 0.3, clearcoat: 1, side: THREE.DoubleSide });

/** Bends round a wrist: how thick it is where a cuff ends, and where on the arm that is. */
const WRIST = { x: 0.693, y: 1.343, ry: 0.0262, rz: 0.0335 } as const;
const round = (r: number, tube: number, x: number, side: 1 | -1, flat = 1) => new THREE.TorusGeometry(WRIST.rz + r, tube, 10, 44).scale(1, (WRIST.ry + r) / (WRIST.rz + r), 1).rotateY(Math.PI / 2).scale(flat, 1, 1).translate(side * x, WRIST.y, 0);
/** What he wears round his wrists: a watch that is one, with a case, a dial, hands and lugs, and whatever is on the other arm. */
function onWrists(l: CoachLook, look: TeamLook): Array<{ part: number; mesh: THREE.Mesh | null }> {
  const L = new Pile(P.foreL), R = new Pile(P.foreR), metal = new Pile(P.foreL), top = WRIST.y + WRIST.ry, w = WRIST.x - (l.top === "polo" ? 0.012 : -0.006), ink = look.colors ?? ["#1B3A6B", "#D8D8D8"];
  const strap = (hex: string, wide: number, thick = 0.0022) => { for (const d of [-0.36, -0.12, 0.12, 0.36]) L.add(round(thick, wide * 0.14, w + d * wide, 1), hex); };
  const disc = (r: number, h: number, y: number, hex: string, into: Pile, n = 36) => into.add(new THREE.CylinderGeometry(r, r, h, n).translate(w, y, 0), hex);
  const hands = (y: number, r: number, hex: string) => { for (const [a, long, wide] of [[0.9, 0.62, 0.0016], [2.6, 0.82, 0.0011]] as const) metal.add(box([wide, 0.0006, r * long], [0, 0, (r * long) / 2]).rotateY(a).translate(w, y, 0), hex); for (let i = 0; i < 12; i++) metal.add(box([0.0011, 0.0006, i % 3 ? 0.0018 : 0.0034], [0, 0, r * 0.84]).rotateY((i / 12) * Math.PI * 2).translate(w, y, 0), hex); };
  if (l.watch) {
    const kind = l.watchKind;
    if (kind === "smart") { strap("#1B1D20", 0.021); L.add(new THREE.BoxGeometry(0.032, 0.0085, 0.038, 1, 1, 1).translate(w, top + 0.0062, 0), "#23262A"); L.add(box([0.0275, 0.0006, 0.0335], [w, top + 0.0107, 0]), "#07090B").add(box([0.012, 0.0004, 0.002], [w, top + 0.0112, 0.007]), "#4BE08A").add(box([0.017, 0.0004, 0.0035], [w, top + 0.0112, -0.002]), "#F2F4F1"); }
    else {
      const gold = kind === "gold", steel = gold ? "#D9AE4A" : "#C4CACF", sport = kind === "sport", leather = kind === "classic";
      strap(leather ? "#5A3620" : sport ? "#17191C" : steel, leather ? 0.016 : 0.019, leather ? 0.0014 : 0.0024);
      if (!leather && !sport) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; if (Math.cos(a) > 0.72) continue; metal.add(box([0.019, 0.0016, 0.0052], [0, 0, 0]).rotateX(a).translate(w, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0052), Math.sin(a) * (WRIST.rz + 0.0052)), i % 2 ? steel : gold ? "#B98E30" : "#9AA1A7"); }
      // Case, bezel, dial, crystal rim, crown and the four lugs that hold the strap.
      disc(0.0198, 0.0082, top + 0.0056, steel, metal); disc(0.0205, 0.0022, top + 0.0088, sport ? "#101214" : steel, metal); disc(0.0165, 0.0008, top + 0.0102, sport ? "#0B0D0F" : gold ? "#F4EBD0" : leather ? "#F1EFE8" : "#12284A", metal);
      hands(top + 0.011, 0.0165, sport || kind === "steel" ? "#F4F6F4" : "#1B1D1F");
      metal.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.005, 12).rotateZ(Math.PI / 2).translate(w + 0.0222, top + 0.0056, 0), steel);
      for (const a of [1, -1]) for (const b of [1, -1]) metal.add(box([0.0042, 0.0052, 0.009], [w + a * 0.0085, top + 0.0036, b * 0.0195]), steel);
      if (sport) for (const b of [1, -1]) metal.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.005, 10).rotateZ(Math.PI / 2).rotateY(b * 0.55).translate(w + 0.0188, top + 0.0056, b * 0.0105), "#C4CACF");
    }
  }
  const e = l.wristR, r = WRIST.x - (l.top === "polo" ? 0.012 : -0.006);
  if (e === "bracelet") for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2; R.add(new THREE.TorusGeometry(0.0034, 0.0011, 6, 10).rotateY(i % 2 ? 0 : Math.PI / 2).rotateX(a).translate(-r, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0034), Math.sin(a) * (WRIST.rz + 0.0034)), "#D3D8DC"); }
  if (e === "beads") for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; R.add(new THREE.SphereGeometry(0.0047, 10, 8).translate(-r, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0046), Math.sin(a) * (WRIST.rz + 0.0046)), i % 8 === 0 ? "#C9A24A" : i % 2 ? "#3B2417" : "#24160E"); }
  if (e === "rubber") { R.add(round(0.0022, 0.0028, r, -1, 1.7), ink[0]).add(round(0.0022, 0.0028, r - 0.012, -1, 1.7), ink[1]); }
  if (e === "sweatband") for (let i = 0; i < 6; i++) R.add(round(0.0042, 0.0052, r - 0.022 + i * 0.0078, -1), i === 2 || i === 3 ? ink[1] : ink[0]);
  if (e === "sheet") { for (const d of [-0.028, 0.02]) R.add(round(0.002, 0.0034, r - 0.03 + d, -1, 2), "#15171A"); R.add(box([0.078, 0.0035, 0.052], [-(r - 0.034), WRIST.y + WRIST.ry + 0.006, 0]), "#15171A").add(box([0.071, 0.0008, 0.045], [-(r - 0.034), WRIST.y + WRIST.ry + 0.0081, 0]), "#F2F3EE"); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) R.add(box([0.0105, 0.0006, 0.0115], [-(r - 0.034) - 0.0265 + i * 0.0133, WRIST.y + WRIST.ry + 0.0087, -0.0145 + k * 0.0145]), ["#D8392B", "#2C67C9", "#E7B52C", "#2E9B57", "#9AA1A7"][(i + k * 2) % 5]); }
  return [{ part: P.foreL, mesh: L.mesh(cloth) }, { part: P.foreL, mesh: metal.mesh(shiny) }, { part: P.foreR, mesh: R.mesh(e === "bracelet" ? shiny : cloth) }];
}

/** Each piece with the part of the body it moves with. */
export function coachPieces(l: CoachLook, look: TeamLook, skin: string, form?: Shape): Array<{ part: number; mesh: THREE.Mesh }> {
  const out: Array<{ part: number; mesh: THREE.Mesh }> = [], put = (part: number, m: THREE.Mesh | null) => { if (m) out.push({ part, mesh: m }); };
  const face = (p: [number, number, number]) => faceMorph(l, p), hair = hairInk(l), hatInk = look.helmet, trim = (look.colors ?? ["#fff", "#fff"])[l.hatColor === "second" ? 0 : 1];
  // What lies on his clothes is as wide as he is.
  const body = (p: [number, number, number]) => { if (form) morph(form, "body", p[0], p[1], p[2], p); };
  const head = new Pile(P.head, face), kit = new Pile(P.head, face);
  // The back of the head and the ears; then the hair, on top of that the hat.
  head.add(ball([0.083, 0.106, 0.095], [0, 1.619, -0.012]), skin);
  for (const s of [1, -1]) { head.add(ball([0.011, 0.027, 0.018], [s * 0.087, 1.597, -0.006], 10, 8), skin); head.add(ball([0.008, 0.008, 0.009], [s * 0.088, 1.573, 0.001], 8, 6), skin); }
  const covered = l.hat === "cap" || l.hat === "beanie" || l.hat === "bucket";
  const own = l.like && ownHair(l.like.hair, head, hair, covered);
  if (l.hair !== "bald" && !own) {
    // Sides and back show under a hat; the top only without one.
    const long = l.hair === "long" ? 0.045 : 0;
    head.add(dome([0.0885, 0.1, 0.1], [0, 1.633 - long * 0.2, -0.018], 0.6 + long * 1.6, -0.52), hair);
    for (const s of [1, -1]) head.add(ball([0.007, 0.024, 0.013], [s * 0.0855, 1.612, 0.017], 8, 6), hair);
    if (long) for (let i = -4; i <= 4; i++) head.tube([[i * 0.019, 1.6, -0.098], [i * 0.022, 1.52, -0.112], [i * 0.023, 1.462 + Math.abs(i) * 0.006, -0.1]], 0.0135, hair, 6);
    if (!covered) {
      if (l.hair === "short") head.add(dome([0.0885, 0.106, 0.103], [0, 1.632, -0.009], 0.5, -0.12), hair);
      if (l.hair === "side" || l.hair === "swept") {
        const n = 13, back = l.hair === "swept";
        head.add(dome([0.088, 0.098, 0.102], [0, 1.632, -0.01], 0.5, -0.14), hair);
        // Locks laid over it: across from the parting, or straight back from the brow.
        for (let i = 0; i < n; i++) { const u = i / (n - 1); if (back) { const x = (u - 0.5) * 0.135; head.tube([[x, 1.684 - x * x * 2.2, 0.076 - x * x * 5], [x * 1.05, 1.73 - x * x * 5.4, 0.024], [x * 1.06, 1.729 - x * x * 5.4, -0.045], [x, 1.69 - x * x * 3, -0.103]], 0.0088, hair, 9); } else { const z = 0.078 - u * 0.165; head.tube([[0.052, 1.717 - (z * z) * 4.5, z], [0.01, 1.737 - z * z * 4.6, z + 0.006], [-0.048, 1.72 - z * z * 4.4, z + 0.008], [-0.084, 1.68 - z * z * 1.5, z * 0.86]], 0.0092, hair, 9); } }
      }
      if (l.hair === "curly") for (let i = 0; i < 95; i++) { const a = i * 2.39996, v = i / 95, r = Math.sqrt(1 - (1 - v * 0.95) ** 2), y = 1 - v * 0.95, z = Math.cos(a) * r; if (z > 0.62 && y < 0.72) continue; head.add(new THREE.IcosahedronGeometry(0.017 + 0.004 * Math.sin(i * 7), 1).translate(Math.sin(a) * r * 0.089, 1.637 + y * 0.104, z * 0.099 - 0.01), hair); }
      if (l.hair === "long") for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, u = Math.floor(i / 2) / 5; head.tube([[s * 0.006, 1.742 - u * u * 0.012, 0.055 - u * 0.12], [s * 0.066, 1.72 - u * 0.01, 0.052 - u * 0.12], [s * 0.093, 1.64, 0.022 - u * 0.1], [s * 0.094, 1.55, 0.004 - u * 0.09]], 0.0115, hair, 9); }
    }
  }
  const brim = (y: number, z: number, long: number) => new THREE.CylinderGeometry(0.098, 0.1, 0.007, 28, 1, false, -Math.PI / 2, Math.PI).scale(0.9, 1, long).rotateX(0.16).translate(0, y, z);
  if (l.hat === "cap") {
    head.add(dome([0.0985, 0.103, 0.113], [0, 1.651, -0.004], 0.5, -0.06), hatInk).add(brim(1.654, 0.082, 0.95), hatInk).add(ball([0.007, 0.004, 0.007], [0, 1.755, -0.006], 8, 6), hatInk);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; head.tube([0.06, 0.4, 0.8, 1.2, 1.5].map((b): [number, number, number] => [Math.sin(a) * Math.sin(b) * 0.0992, 1.651 + Math.cos(b) * 0.1036, Math.cos(a) * Math.sin(b) * 0.1137 - 0.004]), 0.0011, `#${new THREE.Color(hatInk).multiplyScalar(0.6).getHexString()}`, 10); }
  }
  if (l.hat === "visor") head.add(new THREE.CylinderGeometry(0.0975, 0.0985, 0.036, 30, 1, true).scale(1, 1, 1.13).rotateX(0.06).translate(0, 1.668, -0.004), hatInk).add(brim(1.654, 0.082, 0.95), hatInk);
  if (l.hat === "beanie") {
    head.add(dome([0.0995, 0.125, 0.112], [0, 1.655, -0.008], 0.52, -0.14), hatInk).add(new THREE.TorusGeometry(0.098, 0.0125, 8, 34).rotateX(Math.PI / 2).scale(1, 1.7, 1.12).rotateX(-0.12).translate(0, 1.657, -0.006), trim);
    head.add(new THREE.IcosahedronGeometry(0.024, 2).translate(0, 1.785, -0.024), trim);
  }
  if (l.hat === "bucket") head.add(new THREE.CylinderGeometry(0.083, 0.101, 0.086, 30).scale(1, 1, 1.12).translate(0, 1.713, -0.004), hatInk).add(new THREE.CylinderGeometry(0.101, 0.152, 0.036, 30, 1, true).scale(1, 1, 1.08).translate(0, 1.654, -0.002), hatInk).add(new THREE.CylinderGeometry(0.1022, 0.1022, 0.014, 30, 1, true).scale(1, 1, 1.12).translate(0, 1.678, -0.004), trim);
  hairOf(l, head, covered, !!own);
  put(P.head, head.mesh(cloth));
  for (const m of clubMarks(l, look.crest as StadiumTeam | undefined, body, face)) { const c = CENTRE[m.part], x = new THREE.Mesh(m.geo.translate(-c[0], -c[1], -c[2]), m.mat); x.matrixAutoUpdate = false; put(m.part, x); }

  if (l.beard === "long") {
    const b = new Pile(P.head, face);
    for (let i = -5; i <= 5; i++) { const x = i * 0.0085; b.tube([[x * 1.3, 1.49, skinAt(Math.min(0.055, Math.abs(x * 1.3)), 1.49)[2] - 0.004], [x * 1.15, 1.462, 0.1 - x * x * 4], [x * 0.8, 1.425 + Math.abs(i) * 0.004, 0.092 - x * x * 3]], 0.0075, hair, 7); }
    put(P.head, b.mesh(cloth));
  }
  if (l.headset) {
    const y = 1.755 + (covered ? 0.008 : 0.004);
    kit.tube([[-0.103, 1.61, -0.006], [-0.106, 1.68, -0.008], [-0.07, y - 0.014, -0.01], [0, y + 0.009, -0.01], [0.07, y - 0.014, -0.01], [0.106, 1.68, -0.008], [0.103, 1.61, -0.006]], 0.0075, "#15171A", 30);
    for (const s of [1, -1]) kit.add(new THREE.CylinderGeometry(0.032, 0.035, 0.024, 20).rotateZ(Math.PI / 2).scale(1, 1.2, 1).translate(s * 0.105, 1.598, -0.006), "#1A1D20").add(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 16).rotateZ(Math.PI / 2).translate(s * 0.1185, 1.598, -0.006), "#C9CED3");
    kit.tube([[-0.106, 1.583, 0.012], [-0.098, 1.545, 0.062], [-0.066, 1.523, 0.112], [-0.034, 1.518, 0.13]], 0.0034, "#15171A", 16).add(ball([0.013, 0.009, 0.009], [-0.029, 1.518, 0.131], 10, 8), "#0D0F11");
  }
  if (l.glasses !== "none") {
    const frame = l.glasses === "sport" ? "#22262A" : l.glasses === "round" ? "#6A5030" : "#101215", glass = new Pile(P.head, face), z = skinAt(0.0335, 1.6)[2] + 0.022, round = l.glasses === "round", w = round ? 0.02 : 0.0235, h = round ? 0.019 : l.glasses === "sport" ? 0.0135 : 0.0165, pow = round ? 1 : 0.55;
    const ring = (s: number): Array<[number, number, number]> => Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI * 2, [c, d] = [Math.cos(a), Math.sin(a)]; const x = s * 0.0325 + Math.sign(c) * Math.abs(c) ** pow * w; return [x, 1.601 + Math.sign(d) * Math.abs(d) ** pow * h, z - x * x * 3.4 + (Math.abs(x) < 0.02 ? 0.003 : 0)]; });
    for (const s of [1, -1]) {
      const r = ring(s);
      kit.tube(r, 0.0021, frame, 40);
      const f = new THREE.BufferGeometry(), v: number[] = [];
      for (let i = 1; i < r.length; i++) v.push(s * 0.0325, 1.601, z - 0.0036, ...(s > 0 ? [...r[i - 1], ...r[i]] : [...r[i], ...r[i - 1]]));
      f.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); f.computeVertexNormals();
      glass.add(f, "#ffffff");
      kit.tube([[s * 0.057, 1.605, z - 0.013], [s * 0.081, 1.605, 0.055], [s * 0.09, 1.603, 0.004]], 0.0022, frame, 8);
    }
    kit.tube([[-0.0105, 1.606, z - 0.0005], [0, 1.609, z + 0.001], [0.0105, 1.606, z - 0.0005]], 0.0021, frame, 6);
    put(P.head, glass.mesh(l.glasses === "dark" || l.glasses === "sport" ? shade : lens));
  }
  put(P.head, kit.mesh(hard));

  // Round his neck: a collar for the cut he wears, a hood that lies on his back, a whistle on a cord.
  const main = look.jersey, dark = `#${new THREE.Color(main).multiplyScalar(0.72).getHexString()}`, chest = new Pile(P.chest), up = new Pile(P.chest);
  const collar = (hex: string, y: number, high: number, open: number, r = 0.084) => { const g = new THREE.CylinderGeometry(r - 0.006, r + 0.014, high, 30, 2, true, open, Math.PI * 2 - open * 2).scale(1, 1, 0.94).rotateX(0.2).translate(0, y, -0.004); return g.index ? (chest.add(g, hex), g) : g; };
  if (l.top === "polo") { collar(main, 1.452, 0.036, 0.3); for (const s of [1, -1]) chest.add(box([0.052, 0.004, 0.03], [0, 0, 0]).rotateY(s * 0.9).rotateX(0.75).translate(s * 0.042, 1.428, 0.077), main); }
  if (l.top === "suit") { collar("#ECEDE8", 1.456, 0.042, 0.16, 0.079); collar(main, 1.437, 0.036, 0.62, 0.09); }
  if (l.top === "quarterzip" || l.top === "jacket" || l.top === "vest") collar(main, 1.46, 0.056, 0.13, 0.081);
  if (l.top === "hoodie") {
    chest.add(new THREE.TorusGeometry(0.088, 0.03, 10, 30, Math.PI * 1.5).rotateX(Math.PI / 2).rotateY(Math.PI * 1.25).scale(1.08, 0.9, 1).rotateX(0.32).translate(0, 1.438, -0.012), main);
    chest.add(ball([0.096, 0.078, 0.05], [0, 1.372, -0.142], 18, 12), dark).add(ball([0.106, 0.09, 0.042], [0, 1.378, -0.133], 18, 12), main);
  }
  put(P.chest, chest.mesh(cloth));
  if (l.whistle) { for (const s of [1, -1]) up.tube([[s * 0.07, 1.45, -0.03], [s * 0.066, 1.42, 0.07], [s * 0.036, 1.3, 0.158], [0, 1.212, 0.172]], 0.0026, "#D8392B", 16); up.add(box([0.016, 0.019, 0.036], [0, 1.2, 0.178]), "#D9DDE0").add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.017, 14).rotateZ(Math.PI / 2).translate(0, 1.193, 0.17), "#D9DDE0"); }
  put(P.chest, up.mesh(hard));
  // Over the belt, level all the way round. A zip runs on to the end of it.
  { const hem = new Pile(P.pelvis, body).add(skirt(l), main); if (l.top === "jacket" || l.top === "vest") hem.tube([[0, 1.09, 0.142], [0, 0.98, 0.156], [0, 0.88, 0.157]], 0.0035, "#A9AEB2", 8); put(P.pelvis, hem.mesh(cloth)); }
  for (const m of onWrists(l, look)) put(m.part, m.mesh);
  {
    const pens = { chest: new Pile(P.chest, body), hips: new Pile(P.pelvis, body), hard: new Pile(P.chest, body), pack: new Pile(P.pelvis, body), foreL: new Pile(P.foreL), foreR: new Pile(P.foreR), footL: new Pile(P.footL), footR: new Pile(P.footR) };
    sewing(l, main, (look.colors ?? ["#fff", "#fff"])[l.topColor === "second" ? 0 : 1], pens);
    for (const [part, pen, m] of [[P.chest, pens.chest, cloth], [P.pelvis, pens.hips, cloth], [P.chest, pens.hard, shiny], [P.pelvis, pens.pack, hard], [P.foreL, pens.foreL, cloth], [P.foreR, pens.foreR, cloth], [P.footL, pens.footL, cloth], [P.footR, pens.footR, cloth]] as const) put(part, pen.mesh(m));
  }
  if (l.card) {
    // Laminated, a grid of plays on it, and he never lets go of it.
    const card = new Pile(P.handR), [cx, cy, cz] = [-0.8, 1.305, 0.075];
    card.add(box([0.215, 0.003, 0.29], [cx, cy, cz]), "#F2F3EE");
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) for (const s of [1, -1]) card.add(box([0.044, 0.0008, 0.024], [cx - 0.077 + i * 0.0513, cy + s * 0.0021, cz - 0.118 + j * 0.0337]), ["#D8392B", "#2C67C9", "#E7B52C", "#2E9B57", "#C9CED3"][(i * 3 + Math.floor(j / 2) + (s > 0 ? 0 : 2)) % 5]);
    put(P.handR, card.mesh(hard));
  }
  return out;
}
