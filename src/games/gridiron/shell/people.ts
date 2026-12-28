/** Players out of uniform, and the people around them, for the scenes that are not football. */
import { inventLook, type CoachLook } from "../gmCoachLook";
import { heightOf, weightOf } from "../gmPhysique";
import type { Player } from "../gmTypes";
import type { Seat } from "../field3d/PressRoom";
import { faceOf, skinOf } from "./portrait";

const HAIR: Record<string, CoachLook["hair"]> = { bald: "bald", locs: "long", long: "long", swept: "swept", curls: "curly", afro: "curly", bun: "swept" };
const BEARD: Record<string, CoachLook["beard"]> = { none: "none", stubble: "stubble", goatee: "goatee", moustache: "mustache", boxed: "full", strap: "full", full: "full", heavy: "long" };
/** A player on his way home: showered, no helmet, the club's hoodie. */
export function atPodium(p: Player): Seat {
  const f = faceOf(p), four = (v: number, lo: number, hi: number) => (4 * (v - lo)) / (hi - lo), kg = (weightOf(p) * 703) / heightOf(p) ** 2;
  return { skin: skinOf(p), heightIn: heightOf(p), look: { ...inventLook("player", p.id), age: 0, heightIn: heightOf(p), build: [0, 24, 27.5, 32, 37].filter((x) => kg >= x).length - 1, face: four(f.cheek, 40, 54), jaw: four(f.jaw, 26, 44), nose: four(f.nose, 9, 19), hair: HAIR[f.hair] ?? "short", hairColor: 0, like: { hair: f.hair, beard: f.beard, ink: f.hairColor, eye: f.eye, weightLb: weightOf(p) }, beard: BEARD[f.beard] ?? "none", glasses: "none", hat: p.id % 5 === 0 ? "cap" : "none", hatColor: "first", top: p.id % 2 ? "hoodie" : "quarterzip", topColor: "first", headset: false, card: false, whistle: false, watch: p.id % 3 === 0 } };
}
/** In a suit, for the one night he will always remember. */
export function dressedUp(p: Player): Seat {
  const s = atPodium(p);
  return { ...s, look: { ...s.look, hat: "none", top: "suit", topColor: (["navy", "gray", "black", "white"] as const)[p.id % 4], legs: (["navy", "gray", "black", "white"] as const)[p.id % 4], shoes: "dress" } };
}
/** His mother, his father, his brother: they look like him, more or less. */
export function kinOf(p: Player, n: 0 | 1 | 2): Seat {
  const l = inventLook("kin", p.id, n);
  return { skin: skinOf(p), look: { ...l, age: n === 2 ? 0 : Math.max(2, l.age), hair: n === 0 ? "long" : l.hair === "long" ? "short" : l.hair, beard: n === 0 ? "none" : l.beard, heightIn: n === 0 ? 66 : n === 1 ? 70 : 72, build: Math.min(3, l.build), hairColor: n === 2 ? 0 : p.id % 2 ? 0 : 6, hat: "none", top: n === 2 ? "hoodie" : "polo", topColor: (["white", "navy", "gray"] as const)[(p.id + n) % 3], legs: "black", headset: false, card: false, whistle: false } };
}
/** The one who runs the league, in the same gray suit every year. */
export const BOSS: Seat = { look: { ...inventLook("commissioner"), skin: 1, age: 3, build: 2, heightIn: 73, hair: "side", hairColor: 7, beard: "none", glasses: "none", hat: "none", top: "suit", topColor: "gray", legs: "gray", shoes: "dress", headset: false, card: false, whistle: false, watch: true } };
