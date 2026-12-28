/**
 * A coach, on the same skeleton and in the same layers as the players: the shape of his face, his hair, what is on his head, the
 * cut of his clothes and the things he carries. All of it comes from his look (gmCoachLook.ts), one layer at a time.
 */
import { rigid } from "./rigid";
import * as THREE from "three";
import { defaultGear, type Wear } from "../gmGear";
import { BEARDS, beardInk, clothInk, dyeInk, hairInk, inShorts, legInk, skinInk, weightOfLook, type CoachLook } from "../gmCoachLook";
import { PICKS } from "../gmCoachOptions";
import { hashSeed } from "../gmRandom";
import { CENTRE, P } from "../sim/physics/body";
import type { Shape } from "./bodyShape";
import { clubMarks, glasses, hatMark, sewing } from "./coachDetail";
import { beardOf, browsOf, earsOf, hairOf, hatOf, isCovered, skull, tucked } from "./coachHead";
import { coachCloth, dyes } from "./coachPaint";
import { ball, box, Pile, sheet, Thread } from "./coachPen";
import { Z } from "./gear3d";
import { skinAt } from "./head";
import { chestOf, cutting, fill, hoodDown, hoodUp, pantsOf, sew, skinRound, onFront, topOf, underOf, weigh, type Cutting, type P3 } from "./tailor";
import type { StadiumTeam } from "./look";
import type { TeamLook } from "./playerView";
import type { Uniform } from "./uniforms";

const step = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, bell = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
/** His face against the one every man starts with. Glasses and hair go through it as well, so they sit where the face is. */
export function faceMorph(l: CoachLook, p: P3) {
  const [x, y, z] = p, in1 = step(1.44, 1.48, y), s = Math.abs(x);
  const wide = 1 + (l.face - 2) * 0.032, low = step(1.57, 1.49, y), jaw = 1 + (l.jaw - 2) * 0.05 * low + (l.build - 2) * 0.022 * low;
  p[0] = x * (1 + (wide * jaw - 1) * in1);
  const front = step(0.02, 0.06, z), cheek = (l.cheeks - 2) * 0.0024 * bell(y, 1.545, 0.024) * step(0.02, 0.045, s) * front;
  p[0] += Math.sign(x) * cheek * 0.7;
  const at = step(0.09, 0.1, z), nose = step(1.545, 1.56, y) * step(1.605, 1.58, y) * step(0.022, 0.008, s) * at, sides = step(1.548, 1.556, y) * step(1.582, 1.57, y) * step(0.032, 0.012, s) * step(0.085, 0.096, z);
  p[0] *= 1 + (l.noseWide - 2) * 0.09 * sides;
  p[2] = z + (l.nose - 2) * 0.0042 * nose + cheek + (l.lips - 2) * 0.0011 * bell(y, 1.521, 0.009) * step(0.03, 0.015, s) * front;
  // A longer chin takes the jaw down with it; a higher forehead lifts the hair.
  p[1] = y - (l.chin - 2) * 0.0036 * step(1.512, 1.482, y) * step(1.44, 1.462, y) * step(0.03, 0.07, z) + (l.forehead - 2) * 0.0042 * step(1.632, 1.69, y);
}

/** What the material of his own body is told: his age, his beard and its color, and his shoes. */
export interface Cut { age: number; beard: number; hair: THREE.Color; shoe: THREE.Color; sole: THREE.Color; more: [number, number, number, number]; mark: [number, number, number, number] }
const SHOE: Record<CoachLook["shoes"], [string, string]> = { trainers: ["#25282C", "#D8D8D2"], white: ["#E8E8E3", "#D8D8D2"], dress: ["#1C120C", "#0C0A09"], boots: ["#5B4128", "#241A12"], runners: ["#3A4047", "#ECEDE8"], hightops: ["#1B1D20", "#ECEDE8"], turf: ["#16181A", "#D8D8D2"], loafers: ["#4A2D1A", "#1A100A"], retro: ["#D9DAD5", "#A33A2E"] };
export function cutOf(l: CoachLook, colors: readonly [string, string]): Cut {
  const [shoe, sole] = SHOE[l.shoes], kind = BEARDS.indexOf(l.beard);
  // Six is a strap that only players have; the kinds after it move up by one.
  return { age: l.lines === "age" ? l.age / 4 : { none: 0, light: 0.4, deep: 0.8, carved: 1.25 }[l.lines], beard: l.like?.beard === "strap" ? 6 : kind > 5 ? kind + 1 : kind, hair: new THREE.Color(beardInk(l)), shoe: new THREE.Color(dyeInk(l.shoeColor, colors, shoe)), sole: new THREE.Color(dyeInk(l.soleColor, colors, sole)),
    more: [l.beardGray * 0.24, l.beardLong / 4, l.flush, l.bags / 4], mark: [PICKS.marks.indexOf(l.marks), 1 + (l.lips - 2) * 0.13, 0, 0] };
}

/** Everything PlayerView needs to draw him. */
export function coachWear(l: CoachLook, team: Pick<StadiumTeam, "colors"> & Partial<StadiumTeam>, name = ""): { heightIn: number; weightLb: number; wear: Wear; look: TeamLook; key: string } {
  const main = clothInk(l.topColor, team.colors), legs = legInk(l, team.colors);
  const kit = { jersey: [main, main, "#121416"], number: "#121416", edge: "#121416", pants: [legs, "#121416", "#121416"], socks: "#22262A" };
  const uni = { shell: ["#121416", "#121416", "#121416"], paint: "plain", finish: "matte", mask: "k", body: "plain", sleeve: "plain", leg: "plain", digits: "block", home: kit, away: kit } as unknown as Uniform;
  const look = { uni, kit: kit as never, colors: team.colors as [string, string], jersey: main, pants: legs, stripe: "#121416", number: "#121416", helmet: clothInk(l.hatColor, team.colors), ...(team.logo ? { crest: team as StadiumTeam } : {}) } as TeamLook;
  const gear = { ...defaultGear({ id: 41, pos: "K" }), sleeves: "none", gloves: l.gloves === "none" ? "none" : "both", gloveStyle: "solid", gloveCuff: "short", gloveColor: { none: "black", black: "black", white: "white", gray: "silver", club: "team" }[l.gloves], gloveTrim: "black", elbow: "none", wrist: "none", bicep: "none", fingers: "none", socks: inShorts(l) ? { low: "low", white: "white", black: "black", club: "team" }[l.socks] : "black", cleats: "low", cleatColor: "black", cleatStyle: "solid", accent: "black", towel: "none", handwarmer: false } as unknown as Wear["gear"];
  const key = `coach${hashSeed(JSON.stringify(l), team.colors.join(), name).toString(36)}`;
  return { heightIn: l.heightIn, weightLb: weightOfLook(l), look, key, wear: { gear, skin: skinInk(l), hair: hairInk(l), civil: l.hat === "cap" ? "cap" : "hair", key, name, coach: l } };
}

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
const hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15 });
const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.85 });
const locks = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
const glass = (color: string, opacity: number, metalness = 0) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.05, metalness, clearcoat: 1, side: THREE.DoubleSide });
const LENS = { clear: glass("#DCE8F0", 0.16), dark: glass("#0C0E12", 0.88, 0.3), blue: glass("#1D4E8C", 0.78, 0.45), amber: glass("#A86A1C", 0.6, 0.15), rose: glass("#B4566A", 0.55, 0.15), mirror: glass("#AEB9C4", 0.94, 0.95) };
const DARK = new Set<CoachLook["glasses"]>(["dark", "sport", "aviator", "shield"]);

/** Bends round a wrist: how thick it is where a cuff ends, and where on the arm that is. */
const WRIST = { y: 1.343, ry: 0.0262, rz: 0.0335 };
const round = (r: number, tube: number, x: number, side: 1 | -1, flat = 1) => new THREE.TorusGeometry(WRIST.rz + r, tube, 10, 44).scale(1, (WRIST.ry + r) / (WRIST.rz + r), 1).rotateY(Math.PI / 2).scale(flat, 1, 1).translate(side * x, WRIST.y, 0);
/** One band, chain or cuff on a wrist, `r` along the arm. */
function band(e: CoachLook["wristR"], pen: Pile, metal: Pile, side: 1 | -1, r: number, ink: readonly [string, string]) {
  const R = pen;
  if (e === "bracelet") for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2; metal.add(new THREE.TorusGeometry(0.0034, 0.0011, 6, 10).rotateY(i % 2 ? 0 : Math.PI / 2).rotateX(a).translate(side * r, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0034), Math.sin(a) * (WRIST.rz + 0.0034)), "#D3D8DC"); }
  if (e === "beads") for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; R.add(new THREE.SphereGeometry(0.0047, 10, 8).translate(side * r, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0046), Math.sin(a) * (WRIST.rz + 0.0046)), i % 8 === 0 ? "#C9A24A" : i % 2 ? "#3B2417" : "#24160E"); }
  if (e === "rubber") R.add(round(0.0022, 0.0028, r, side, 1.7), ink[0]).add(round(0.0022, 0.0028, r - 0.012, side, 1.7), ink[1]);
  if (e === "leather") { for (const d of [-0.0065, 0, 0.0065]) R.add(round(0.002, 0.0032, r + d, side, 1.5), d ? "#4A2C1A" : "#5E3A22"); metal.add(ball([0.003, 0.002, 0.003], [side * r, WRIST.y + WRIST.ry + 0.0052, 0], 8, 6), "#C9A24A"); }
  if (e === "cord") for (const [i, h] of [ink[0], "#E8E4DA", ink[1]].entries()) R.add(round(0.0014, 0.0012, r + (i - 1) * 0.0034, side), h);
  if (e === "tape") for (let i = 0; i < 6; i++) R.add(round(0.0012, 0.0024, r - 0.014 + i * 0.0048, side, 1.4), i % 2 ? "#ECEDE8" : "#DFE0DA");
}
/** What he wears round his wrists: a watch that is one, with a case, a dial, hands and lugs, whatever is next to it and on the other arm. */
function onWrists(l: CoachLook, colors: readonly [string, string], bare: boolean, foreL: Pile, foreR: Pile): Array<{ part: number; mesh: THREE.Mesh | null }> {
  // On a bare arm a strap goes round the arm itself, which is thicker than the end of a cuff.
  WRIST.ry = bare ? 0.033 : 0.0262; WRIST.rz = bare ? 0.038 : 0.0335;
  const S = l.watchHand === "right" ? -1 : 1, L = S > 0 ? foreL : foreR, R = S > 0 ? foreR : foreL, metal = new Pile(S > 0 ? P.foreL : P.foreR), other = new Pile(S > 0 ? P.foreR : P.foreL), top = WRIST.y + WRIST.ry, at = bare ? 0.692 : 0.705, w = at * S, ink = colors;
  const strap = (hex: string, wide: number, thick = 0.0022) => { for (const d of [-0.36, -0.12, 0.12, 0.36]) L.add(round(thick, wide * 0.14, at + d * wide, S), hex); };
  const disc = (r: number, h: number, y: number, hex: string, into: Pile, n = 36) => into.add(new THREE.CylinderGeometry(r, r, h, n).translate(w, y, 0), hex);
  const hands = (y: number, r: number, hex: string) => { for (const [a, long, wide] of [[0.9, 0.62, 0.0016], [2.6, 0.82, 0.0011]] as const) metal.add(box([wide, 0.0006, r * long], [0, 0, (r * long) / 2]).rotateY(a).translate(w, y, 0), hex); for (let i = 0; i < 12; i++) metal.add(box([0.0011, 0.0006, i % 3 ? 0.0018 : 0.0034], [0, 0, r * 0.84]).rotateY((i / 12) * Math.PI * 2).translate(w, y, 0), hex); };
  if (l.watch) {
    const kind = l.watchKind, own = (hex: string) => dyeInk(l.strapColor, colors, hex);
    if (kind === "digital") { strap(own("#1B1D20"), 0.02); L.add(new THREE.CylinderGeometry(0.0205, 0.0215, 0.011, 8).rotateY(Math.PI / 8).translate(w, top + 0.0064, 0), "#1B1D20").add(box([0.021, 0.0008, 0.0165], [w, top + 0.0124, 0]), "#AEBBA6").add(box([0.013, 0.0006, 0.0055], [w, top + 0.013, 0]), "#17191C"); for (const b of [1, -1]) L.add(box([0.0035, 0.004, 0.005], [w + S * 0.0205, top + 0.0064, b * 0.0085]), "#C4CACF"); }
    else if (kind === "smart") { strap(own("#1B1D20"), 0.021); L.add(new THREE.BoxGeometry(0.032, 0.0085, 0.038, 1, 1, 1).translate(w, top + 0.0062, 0), "#23262A"); L.add(box([0.0275, 0.0006, 0.0335], [w, top + 0.0107, 0]), "#07090B").add(box([0.012, 0.0004, 0.002], [w, top + 0.0112, 0.007]), "#4BE08A").add(box([0.017, 0.0004, 0.0035], [w, top + 0.0112, -0.002]), "#F2F4F1"); }
    else {
      const gold = kind === "gold" || kind === "rosegold", steel = kind === "rosegold" ? "#C98B76" : gold ? "#D9AE4A" : kind === "blackout" ? "#1B1D20" : "#C4CACF", sport = kind === "sport" || kind === "blackout" || kind === "chrono", leather = kind === "classic" || kind === "field" || kind === "dress", dress = kind === "dress";
      strap(own(kind === "field" ? "#5C6140" : dress ? "#1C1612" : leather ? "#5A3620" : sport ? "#17191C" : steel), leather ? 0.016 : 0.019, leather ? 0.0014 : 0.0024);
      if (!leather && !sport) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; if (Math.cos(a) > 0.72) continue; metal.add(box([0.019, 0.0016, 0.0052], [0, 0, 0]).rotateX(a).translate(w, WRIST.y + Math.cos(a) * (WRIST.ry + 0.0052), Math.sin(a) * (WRIST.rz + 0.0052)), l.strapColor !== "cut" ? own(steel) : i % 2 ? steel : kind === "rosegold" ? "#A96F5C" : gold ? "#B98E30" : "#9AA1A7"); }
      // Case, bezel, dial, crystal rim, crown and the four lugs that hold the strap.
      disc(0.0198, 0.0082, top + 0.0056, steel, metal); disc(0.0205, 0.0022, top + 0.0088, sport ? "#101214" : steel, metal); disc(0.0165, 0.0008, top + 0.0102, kind === "field" ? "#1E2420" : sport ? "#0B0D0F" : gold ? "#F4EBD0" : leather ? "#F1EFE8" : "#12284A", metal);
      hands(top + 0.011, 0.0165, kind === "blackout" ? "#7D838A" : sport || kind === "steel" || kind === "field" ? "#F4F6F4" : "#1B1D1F");
      metal.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.005, 12).rotateZ(Math.PI / 2).translate(w + S * 0.0222, top + 0.0056, 0), steel);
      for (const a of [1, -1]) for (const b of [1, -1]) metal.add(box([0.0042, 0.0052, 0.009], [w + a * 0.0085, top + 0.0036, b * 0.0195]), steel);
      if (kind === "chrono") for (const [x, z] of [[-0.007, 0], [0.0035, 0.0068], [0.0035, -0.0068]]) { metal.add(new THREE.CylinderGeometry(0.0041, 0.0041, 0.0004, 18).translate(w + x, top + 0.0108, z), "#D8DADB").add(box([0.0005, 0.0004, 0.003], [w + x, top + 0.0112, z + 0.0012]), "#17191C"); }
      if (sport && kind !== "blackout") for (const b of [1, -1]) metal.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.005, 10).rotateZ(Math.PI / 2).rotateY(b * S * 0.55).translate(w + S * 0.0188, top + 0.0056, b * 0.0105), "#C4CACF");
    }
  }
  const e = l.wristR, O = -S as 1 | -1, r = at;
  band(l.wristL, L, metal, S as 1 | -1, l.watch ? (bare ? at - 0.0245 : at + 0.019) : at, ink);
  band(e, R, other, O, r, ink);
  if (e === "sweatband") for (let i = 0; i < 6; i++) R.add(round(0.0042, 0.0052, r - 0.022 + i * 0.0078, O), i === 2 || i === 3 ? ink[1] : ink[0]);
  if (e === "sheet") { for (const d of [-0.028, 0.02]) R.add(round(0.002, 0.0034, r - 0.03 + d, O, 2), "#15171A"); R.add(box([0.078, 0.0035, 0.052], [O * (r - 0.034), WRIST.y + WRIST.ry + 0.006, 0]), "#15171A").add(box([0.071, 0.0008, 0.045], [O * (r - 0.034), WRIST.y + WRIST.ry + 0.0081, 0]), "#F2F3EE"); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) R.add(box([0.0105, 0.0006, 0.0115], [O * (r - 0.034) - 0.0265 + i * 0.0133, WRIST.y + WRIST.ry + 0.0087, -0.0145 + k * 0.0145]), ["#D8392B", "#2C67C9", "#E7B52C", "#2E9B57", "#9AA1A7"][(i + k * 2) % 5]); }
  return [{ part: S > 0 ? P.foreL : P.foreR, mesh: metal.mesh(shiny) }, { part: S > 0 ? P.foreR : P.foreL, mesh: other.mesh(shiny) }];
}

/** The headset, by where he wears it. */
function headset(l: CoachLook, kit: Pile, chest: Pile, colors: readonly [string, string], covered: boolean) {
  const own = dyeInk(l.headsetColor, colors, "#15171A"), m = l.mic === "right" ? -1 : 1, kind = l.headsetKind, gap = l.hat === "bucket" || l.hat === "straw" || l.hat === "fedora", up = (covered ? 0.012 : l.hair === "bald" ? 0 : 0.006) + (l.hatHigh - 2) * (covered ? 0.0055 : 0) + (gap ? 0.02 : 0) + (["beanie", "knit"].includes(l.hat) ? 0.022 : 0) + (l.hair === "afro" && !covered ? 0.028 : l.hair === "flat" && !covered ? 0.018 : 0) + (l.hood === "up" ? 0.012 : 0), out = l.hood === "up" || l.hat === "earband" ? 0.009 : 0;
  if (kind === "bud") { kit.add(ball([0.0075, 0.0065, 0.0065], [m * 0.0945, 1.596, 0.003], 12, 8), "#ECEDE8").tube([[m * 0.096, 1.59, 0.0], [m * 0.093, 1.56, -0.012], [m * 0.078, 1.5, -0.04], [m * 0.07, 1.462, -0.055]], 0.0014, "#D8DADB", 16); return; }
  if (kind === "neck") {
    // Pushed down round his neck: the band behind, a cup on each collarbone.
    chest.tube([[-0.086, 1.455, 0.055], [-0.108, 1.468, 0.0], [-0.085, 1.482, -0.07], [0, 1.488, -0.108], [0.085, 1.482, -0.07], [0.108, 1.468, 0.0], [0.086, 1.455, 0.055]], 0.0072, own, 40, 8);
    for (const s of [1, -1]) chest.add(new THREE.CylinderGeometry(0.031, 0.034, 0.023, 24).rotateX(Math.PI / 2).rotateY(s * 0.55).translate(s * 0.078, 1.437, 0.077), "#1A1D20").add(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 18).rotateX(Math.PI / 2).rotateY(s * 0.55).translate(s * 0.0845, 1.437, 0.0885), "#C9CED3");
    chest.tube([[m * 0.094, 1.42, 0.08], [m * 0.075, 1.395, 0.118], [m * 0.045, 1.385, 0.135]], 0.0032, own, 12).add(ball([0.012, 0.009, 0.009], [m * 0.04, 1.384, 0.136], 10, 8), "#0D0F11");
    return;
  }
  const y = 1.738 + up, wide = 0.1035 + out + (gap ? 0.004 : 0);
  kit.tube([[-wide, 1.61, -0.006], [-wide - 0.003, 1.68, -0.008], [-0.07, y - 0.014, -0.01], [0, y + 0.009, -0.01], [0.07, y - 0.014, -0.01], [wide + 0.003, 1.68, -0.008], [wide, 1.61, -0.006]], 0.0068, own, 40, 8);
  kit.tube([[-0.05, y - 0.006, -0.01], [0, y + 0.0045, -0.01], [0.05, y - 0.006, -0.01]], 0.0105, "#0F1113", 14, 8);
  for (const s of [1, -1]) {
    if ((kind === "left" && s < 0) || (kind === "right" && s > 0)) { kit.add(new THREE.CapsuleGeometry(0.011, 0.03, 4, 12).scale(0.5, 1, 1).translate(s * (wide + 0.0005), 1.632, -0.006), "#1A1D20"); continue; }
    kit.add(new THREE.CylinderGeometry(0.0335, 0.0365, 0.015, 28).rotateZ((s * Math.PI) / 2).scale(1, 1.18, 1).translate(s * (0.1 + out), 1.598, -0.006), "#0E1012").add(new THREE.CylinderGeometry(0.027, 0.0335, 0.013, 28).rotateZ((-s * Math.PI) / 2).scale(1, 1.18, 1).translate(s * (0.1135 + out), 1.598, -0.006), own).add(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 22).rotateZ(Math.PI / 2).scale(1, 1.18, 1).translate(s * (0.121 + out), 1.598, -0.006), "#C9CED3");
    kit.add(box([0.0055, 0.03, 0.012], [s * (wide + 0.003), 1.644, -0.0065]), "#8E959B");
  }
  const a = kind === "left" ? 1 : kind === "right" ? -1 : m;
  kit.tube([[a * (0.106 + out), 1.583, 0.012], [a * 0.099, 1.545, 0.062], [a * 0.068, 1.522, 0.113], [a * 0.036, 1.517, 0.1325]], 0.0031, own, 24, 7).add(ball([0.013, 0.0095, 0.0095], [a * 0.03, 1.517, 0.1335], 12, 8), "#0D0F11");
}
/** The sheet with the plays on it, in the hand he keeps it in. */
function sheetOf(l: CoachLook, colors: readonly [string, string]): { part: number; mesh: THREE.Mesh | null } {
  const s = l.cardHand === "left" ? -1 : 1, card = new Pile(s > 0 ? P.handR : P.handL), k = 0.76 + l.cardSize * 0.12, [cx, cy, cz] = [-0.8 * s, 1.305, 0.075], w = 0.215 * k * (l.cardKind === "folded" ? 0.6 : 1), h = 0.29 * k, inks = ["#D8392B", "#2C67C9", "#E7B52C", "#2E9B57", "#C9CED3"], book = l.cardKind === "book", board = l.cardKind === "clipboard";
  card.add(box([w, l.cardKind === "folded" ? 0.0062 : 0.003, h], [cx, cy, cz]), "#F2F3EE");
  if (board) card.add(box([w * 1.07, 0.0045, h * 1.07], [cx, cy - 0.0042, cz]), "#6A4A2C").add(box([w * 0.4, 0.012, 0.018], [cx, cy + 0.006, cz - h * 0.5]), "#B9C0C6").add(new THREE.CylinderGeometry(0.0055, 0.0055, w * 0.3, 12).rotateZ(Math.PI / 2).translate(cx, cy + 0.011, cz - h * 0.525), "#9AA1A7");
  if (book) card.add(box([w * 1.05, 0.004, h * 1.04], [cx, cy - 0.014, cz]), colors[0]).add(box([w * 1.05, 0.0035, h * 1.04], [cx, cy + 0.0035, cz]), colors[0]).add(box([w, 0.013, h * 0.97], [cx, cy - 0.0055, cz]), "#F2F3EE").add(box([0.0045, 0.02, h * 1.04], [cx - s * w * 0.525, cy - 0.0052, cz]), colors[0]).add(box([w * 0.55, 0.0008, h * 0.12], [cx, cy + 0.0057, cz - h * 0.12]), colors[1]);
  else for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) for (const f of board ? [1] : [1, -1]) {
    const x = cx + (i - 1.5) * w * 0.2385, z = cz + (j - 3.5) * h * 0.116, y = cy + f * (l.cardKind === "folded" ? 0.0036 : 0.0021);
    if (l.cardKind === "plain" || board) { for (let n = 0; n < 2; n++) card.add(box([w * (n ? 0.13 : 0.18), 0.0006, h * 0.012], [x - (n ? w * 0.025 : 0), y, z + (n - 0.5) * h * 0.045]), j % 4 === 0 ? "#D8392B" : "#555B61"); }
    else { card.add(box([w * 0.205, 0.0008, h * 0.083], [x, y, z]), inks[(i * 3 + Math.floor(j / 2) + (f > 0 ? 0 : 2)) % 5]); for (let n = 0; n < 2; n++) card.add(box([w * 0.15, 0.0005, h * 0.007], [x - w * 0.012, y + f * 0.0006, z + (n - 0.5) * h * 0.034]), "#1F2328"); }
  }
  return { part: s > 0 ? P.handR : P.handL, mesh: card.mesh(hard) };
}
/** Skin that the model does not have: the top of his head, his ears, and his legs when he is in shorts. In the paint of the rest of him. */
function flesh(l: CoachLook, c: Cutting, skin: string, names: readonly string[], form: Shape): THREE.BufferGeometry {
  const pos: number[] = [], rest: number[] = [], color: number[] = [], zone: number[] = [], si: number[] = [], sw: number[] = [], index: number[] = [], ink = new THREE.Color(skin), by = weigh(names), HEAD = Math.max(0, names.indexOf("Head"));
  const put = (g: THREE.BufferGeometry, k: number, z: number, kind: "head" | "legs" | "top" | "neck", as?: P3) => {
    const at = g.getAttribute("position"), from = pos.length / 3;
    for (let i = 0; i < at.count; i++) {
      const p: P3 = [at.getX(i), at.getY(i), at.getZ(i)], w = kind === "head" ? [[HEAD, 1]] : by(p, kind === "neck" ? "head" : kind), low = kind === "legs" && p[1] < 0.16 ? step(0.11, 0.07, p[1]) : 0;
      rest.push(...(as ?? p));
      if (kind === "head") faceMorph(l, p);
      pos.push(...(kind === "head" ? p : fill(form, p, kind === "neck" ? "head" : kind))); color.push(ink.r * k, ink.g * k, ink.b * k); zone.push(z);
      if (low && w[0]) { const foot = names.indexOf(`${p[0] > 0 ? "Left" : "Right"}Foot`); w[0][1] *= 1 - low; w.push([foot, low]); }
      for (let n = 0; n < 4; n++) { si.push(w[n]?.[0] ?? 0); sw.push(w[n]?.[1] ?? 0); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index.push(from + g.index.getX(i)); else for (let i = 0; i < at.count; i++) index.push(from + i);
  };
  if (c.under === "none" || c.open < 9 || l.collar === "none") { const chest = chestOf(c); put(sheet(16, 14, (u, v) => onFront(chest, (u - 0.5) * 0.2 * (1 - 0.45 * v), 1.12 + v * 0.31)), 0.94, Z.skin, "top", [0.02, 1.45, 0]); }
  // His neck: wide where it comes out of his shoulders, two cords in it, and up inside his jaw.
  const thick = 1 + (l.neck - 2) * 0.05 + (l.build - 2) * 0.025, rows = [[1.4, 0.082, 0.07, -0.016], [1.435, 0.0675, 0.0635, -0.016], [1.47, 0.0615, 0.061, -0.016], [1.51, 0.061, 0.0605, -0.018], [1.55, 0.057, 0.055, -0.022]], of = (y: number, c: number) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < y) i++; const [a, b] = [rows[i], rows[i + 1]]; return a[c] + (b[c] - a[c]) * step(a[0], b[0], y); };
  put(sheet(14, 44, (u, v) => { const y = 1.4 + 0.15 * v, a = u * Math.PI * 2, cord = 1 + 0.035 * bell(Math.abs(Math.sin(a)), 0.55 + (1.5 - y) * 2, 0.16) * step(0.1, 0.5, Math.cos(a)), apple = 0.003 * bell(y, 1.458, 0.011) * bell(Math.sin(a), 0, 0.14) * step(0, 0.4, Math.cos(a)); return [Math.sin(a) * of(y, 1) * thick * cord, y, Math.cos(a) * (of(y, 2) * thick * cord + apple) + of(y, 3)]; }), 0.86, Z.skin, "neck", [0.02, 1.44, 0]);
  const low = 1.02;
  put(sheet(18, 56, (u, v) => { const d = 0.01 + (1 - v) * (low + 0.62 * step(0.7, 1.6, Math.abs(u - 0.5) * Math.PI * 2) - 0.01), a = (u - 0.5) * Math.PI * 2; return skull(a, d, 0.0006 - 0.006 * step(0.1, 0, v)); }), 1, Z.skin, "head");
  earsOf(l, (g, k) => put(g, k, Z.skin, "head", [0.02, 1.7, 0]));
  if (inShorts(l)) for (const s of [1, -1]) {
    const shin = [[0.085, 0.036, 0.042, -0.018], [0.12, 0.0345, 0.04, -0.02], [0.2, 0.043, 0.05, -0.022], [0.3, 0.054, 0.062, -0.028], [0.36, 0.0545, 0.061, -0.026], [0.43, 0.05, 0.053, -0.014], [0.48, 0.053, 0.057, -0.006], [0.54, 0.056, 0.06, -0.006], [0.64, 0.066, 0.07, -0.008], [0.7, 0.07, 0.074, -0.008]];
    const at = (y: number, c: number) => { let i = 0; while (i < shin.length - 2 && shin[i + 1][0] < y) i++; const [a, b] = [shin[i], shin[i + 1]]; return a[c] + (b[c] - a[c]) * step(a[0], b[0], y); };
    const leg = (from: number, to: number, z: number) => put(sheet(16, 26, (u, v) => { const y = from + (to - from) * v, a = u * Math.PI * 2, knee = 0.004 * bell(y, 0.485, 0.03) * Math.max(0, Math.cos(a)), calf = 0.007 * bell(y, 0.33, 0.07) * Math.max(0, -Math.cos(a)); return [s * 0.104 + Math.sin(a) * (at(y, 1) + (z === Z.sock ? 0.0012 : 0)), y, Math.cos(a) * (at(y, 2) + knee + calf + (z === Z.sock ? 0.0012 : 0)) + at(y, 3)]; }), 1, z, "legs", z === Z.skin ? [0.02, 1.45, 0] : undefined);
    leg(0.18, 0.7, Z.skin); leg(0.08, l.socks === "low" ? 0.19 : 0.25, Z.sock);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("rest", new THREE.Float32BufferAttribute(rest, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3)); g.setAttribute("zone", new THREE.Float32BufferAttribute(zone, 1));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** A piece that hangs on one part of him, or one that is tied to his bones the way his skin is. `own` is painted like his body. */
export interface CoachParts { pieces: Array<{ part: number; mesh: THREE.Mesh }>; tied: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material | "own"; shadow: boolean; kept?: boolean }> }
/** Clothes that have been cut are kept: a change of color does not need them cut again. */
const rack = new Map<string, THREE.BufferGeometry>();
const CUTS = ["build", "shoulders", "belly", "heightIn", "top", "fit", "topLong", "tuck", "sleeve", "collar", "zip", "under", "hood", "pants", "pantsFit", "hatHigh"] as const;
export function coachParts(l: CoachLook, look: TeamLook, skin: string, form: Shape, names: readonly string[], fine: boolean): CoachParts {
  const out: CoachParts = { pieces: [], tied: [] }, put = (part: number, m: THREE.Mesh | null) => { if (m) out.pieces.push({ part, mesh: m }); };
  const face = (p: P3) => faceMorph(l, p), colors = look.colors ?? (["#1B3A6B", "#D8D8D8"] as [string, string]), c = cutting(l), ink = dyes(l, c, colors), hatInk = clothInk(l.hatColor, colors), covered = isCovered(l), hooded = c.hooded > 0 && l.hood === "up";
  // ----- His clothes
  const top = topOf(c), under = underOf(c), pants = pantsOf(c), id = JSON.stringify([fine, l.like?.weightLb, inShorts(l), names.length, form.bmi, CUTS.map((k) => l[k])]);
  let cut = rack.get(id);
  if (!cut) {
    const cell = fine ? 0.0125 : 0.021, wide = Math.max(c.sleeve, c.underSleeve) + 0.03, joined = c.hooded === 1 && !hooded ? hoodDown(c) : null, whole = joined ? (x: number, y: number, z: number) => { const d = top(x, y, z); return y < 1.27 || Math.abs(x) > 0.2 ? d : Math.min(d, joined(x, y, z)); } : top, loose = c.hooded === 2 && !hooded ? hoodDown(c) : null;
    const parts: Parameters<typeof sew>[0] = [{ ...skinRound(whole, [-(c.sleeve + 0.03), c.sleeve + 0.03, Math.min(0.92, c.hem - 0.03), 1.53, -0.24, 0.26], cell), part: 0, kind: "top" }, { ...skinRound(pants, [-0.25, 0.25, c.legEnd - 0.03, 1.02, -0.2, 0.21], cell), part: 2, kind: "legs" }];
    if (under) parts.push({ ...skinRound(under, [-(c.underSleeve > c.sleeve ? wide : 0.26), c.underSleeve > c.sleeve ? wide : 0.26, l.top === "suit" || l.zip === "open" ? 0.94 : 1.12, 1.54, -0.2, 0.22], cell), part: 1, kind: "top" });
    if (loose) parts.push({ ...skinRound(loose, [-0.17, 0.17, 1.27, 1.52, -0.24, 0.17], cell), part: 1, kind: "top" });
    if (hooded) parts.push({ ...skinRound(hoodUp(["beanie", "knit", "cap", "snapback", "trucker"].includes(l.hat)), [-0.15, 0.15, 1.4, 1.82, -0.2, 0.16], cell * 0.85), part: c.hooded === 2 ? 1 : 0, kind: "head" });
    cut = sew(parts, names, form);
    if (rack.size > 48) { const old = rack.keys().next().value!; rack.get(old)!.dispose(); rack.delete(old); }
    rack.set(id, cut);
  }
  out.tied.push({ geo: cut, mat: coachCloth(l, c, ink), shadow: true, kept: true }, { geo: flesh(l, c, skin, names, form), mat: "own", shadow: true });
  const T = () => new Thread(names, form), pens = { cloth: T(), shiny: T(), hard: T(), legs: new Thread(names, form, "legs"), feet: [new Pile(P.footL), new Pile(P.footR)] as [Pile, Pile] };
  sewing(l, c, { top, under, pants }, ink, colors, pens);
  for (const k of clubMarks(l, top, `#${ink.main.getHexString()}`, look.crest, pens.cloth)) out.tied.push({ ...k, shadow: false });
  // Rings go on the finger next to the smallest.
  for (const [k, side] of [[l.ringL, 1], [l.ringR, -1]] as const) if (k !== "none" && l.gloves === "none") {
    const hex = k === "silver" ? "#CDD3D8" : "#D9AE4A", bone = side > 0 ? "LeftKnuckles" : "RightKnuckles", x = 0.7865 * side, hand = form.hand, y = 1.343 - 0.002 * hand, z = -0.0121 * hand, r = 0.0128 * hand;
    pens.shiny.add(new THREE.TorusGeometry(r, k === "title" ? 0.0026 : 0.0017, 8, 26).rotateY(Math.PI / 2).scale(k === "signet" || k === "title" ? 1.6 : 1.35, 1, 1).translate(x, y, z), hex, bone);
    if (k === "signet") pens.shiny.add(box([0.0095, 0.0026, 0.0085], [x, y + r + 0.0012, z]), hex, bone);
    if (k === "title") { pens.shiny.add(new THREE.CylinderGeometry(0.0082, 0.0092, 0.005, 14).translate(x, y + r + 0.002, z), hex, bone).add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.001, 14).translate(x, y + r + 0.005, z), colors[0], bone); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; pens.shiny.add(new THREE.OctahedronGeometry(0.0013).translate(x + Math.cos(a) * 0.0068, y + r + 0.0048, z + Math.sin(a) * 0.0068), "#F4F8FB", bone); } }
  }
  for (const [pen, mat] of [[pens.cloth, cloth], [pens.shiny, shiny], [pens.hard, hard], [pens.legs, cloth]] as const) { const geo = pen.geometry(); if (geo) out.tied.push({ geo, mat, shadow: true }); }
  put(P.footL, pens.feet[0].mesh(rigid(cloth))); put(P.footR, pens.feet[1].mesh(rigid(cloth)));

  // ----- His head
  const hair = new Pile(P.head, face), hat = new Pile(P.head, face), kit = new Pile(P.head, face), lens = new Pile(P.head, face);
  hairOf(l, hair, fine); browsOf(l, hair, fine); beardOf(l, hair, fine);
  hatOf(l, hat, hatInk, colors); tucked(l, hat);
  if (l.hat !== "none") { const m = hatMark(l, look.crest, hatInk, face); if (m) { const x = new THREE.Mesh(m.geo.translate(-CENTRE[P.head][0], -CENTRE[P.head][1], -CENTRE[P.head][2]), m.mat); x.matrixAutoUpdate = false; put(P.head, x); } }
  put(P.head, hair.mesh(locks)); put(P.head, hat.mesh(rigid(cloth)));
  const collarbones = new Pile(P.chest);
  if (l.headset) headset(l, kit, collarbones, colors, covered);
  const z = skinAt(0.0335, 1.6)[2] + 0.022, frame = (k: CoachLook["glasses"]) => dyeInk(l.frameColor, colors, k === "sport" || k === "shield" ? "#22262A" : k === "round" ? "#6A5030" : k === "aviator" ? "#C9A24A" : k === "rimless" ? "#9AA1A7" : "#101215");
  if (l.glasses !== "none") glasses({ hex: frame(l.glasses), kind: l.glasses }, kit, lens, true, z);
  put(P.head, lens.mesh(LENS[l.lens !== "cut" ? l.lens : DARK.has(l.glasses) ? "dark" : "clear"]));
  if (l.shades === "hat") {
    // Pushed up on to the hat, or into his hair.
    const up = new Pile(P.head, face), ahead = l.hat === "none" ? 0.0 : l.hat === "visor" ? 0.004 : 0.006, high = l.hat === "none" ? 0.095 : 0.082;
    glasses({ hex: frame("dark"), kind: "square", at: ([x, y, q]) => { const b = q - z, h = y - 1.601; return [x * 1.12, 1.601 + high + h * 0.72 + b * 0.35 + (q < z - 0.03 ? -0.018 : 0), z - 0.026 + ahead - h * 0.62 + b * 1.02]; } }, kit, up, true, z);
    put(P.head, up.mesh(LENS[l.lens === "cut" || l.lens === "clear" ? "dark" : l.lens]));
  }
  put(P.head, kit.mesh(rigid(hard))); put(P.chest, collarbones.mesh(rigid(hard)));

  // ----- In his hands and on his wrists
  const foreL = new Pile(P.foreL), foreR = new Pile(P.foreR);
  for (const m of onWrists(l, colors, Math.max(c.sleeve, c.underSleeve) < 0.66, foreL, foreR)) put(m.part, m.mesh);
  put(P.foreL, foreL.mesh(rigid(cloth))); put(P.foreR, foreR.mesh(rigid(cloth)));
  if (l.card) { const m = sheetOf(l, colors); put(m.part, m.mesh); }
  return out;
}
