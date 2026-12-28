/**
 * What a coach looks like, layer by layer: his body, his face, his hair, what he wears and what he carries, and how he is on a
 * sideline. Everybody has one. Left alone it comes from his name, so the same coach looks the same in every season.
 */
import { hashSeed, mulberry32 } from "./gmRandom";
import type { Career, Team } from "./gmTypes";
import { realLook } from "./nfl/looks";
import { BEARDS, BOTTOMS, CLOTHS as CLOTH, CLOTH_INK, DAYS, DIALS, DYES, GLASSES, HAIR_COLORS, HAIRS, HATS, isHex, MANNERS, OUTFIT, PICKS, PLAIN, SHOES, SKIN_TONES, SWITCHES, TINTS, TOPS, WATCHES, WRISTS, type Cloth, type Day, type Dye, type Extras } from "./gmCoachOptions";
import { COACH_SHELVES } from "./gmCoachShelves";

export { BEARDS, BOTTOMS, CLOTH, COACH_SHELVES, GLASSES, HAIR_COLORS, HAIRS, HATS, MANNERS, PLAIN, SHOES, SKIN_TONES, TOPS, WATCHES, WRISTS };
export type { Cloth, Day, Dye };

export type Manner = (typeof MANNERS)[number];

export interface CoachLook extends Extras {
  skin: number;
  /** 0 to 4: thirties to seventies. */
  age: number;
  /** 0 to 4 each: narrow to wide, soft to square, small to large. */
  face: number;
  jaw: number;
  nose: number;
  heightIn: number;
  /** 0 to 4: slim to big. */
  build: number;
  hair: (typeof HAIRS)[number];
  hairColor: number;
  beard: (typeof BEARDS)[number];
  glasses: (typeof GLASSES)[number];
  hat: (typeof HATS)[number];
  hatColor: Cloth;
  top: (typeof TOPS)[number];
  topColor: Cloth;
  legs: (typeof BOTTOMS)[number] | `#${string}`;
  shoes: (typeof SHOES)[number];
  headset: boolean;
  card: boolean;
  watch: boolean;
  /** A man who has a face already: his own hair, its color, his beard and his weight, as in his portrait. Never saved with a coach. */
  like?: { hair: string; beard: string; ink: string; eye: string; weightLb: number };
  watchKind: (typeof WATCHES)[number];
  /** On the other arm. */
  wristR: (typeof WRISTS)[number];
  whistle: boolean;
  /** 0 to 5: which of the voices is his. */
  voice: number;
  manner: Manner;
  /** What he changes when it is cold, when it rains and when it is hot. Left out, see `forDay`. */
  days?: Partial<Record<Day, Partial<CoachLook>>>;
}

type Key = keyof CoachLook;
const NUMBERS: Partial<Record<Key, [number, number]>> = { skin: [0, SKIN_TONES.length - 1], age: [0, 4], face: [0, 4], jaw: [0, 4], nose: [0, 4], heightIn: [66, 78], build: [0, 4], hairColor: [0, HAIR_COLORS.length - 1], voice: [0, 5], ...Object.fromEntries(Object.entries(DIALS).map(([k, v]) => [k, [v[0], v[1]]])) };
const LISTS: Partial<Record<Key, readonly string[]>> = { hair: HAIRS, beard: BEARDS, glasses: GLASSES, hat: HATS, top: TOPS, legs: BOTTOMS, shoes: SHOES, manner: MANNERS, watchKind: WATCHES, wristR: WRISTS, ...PICKS };
const FLAGS = ["headset", "card", "watch", "whistle", ...Object.keys(SWITCHES)] as Key[];
/** Colors of cloth, colors that may be left to the piece, and exact colors of him. */
const INKS: Record<string, readonly string[]> = { hatColor: CLOTH, topColor: CLOTH, legs: BOTTOMS, ...Object.fromEntries(Object.keys(DYES).map((k) => [k, ["cut", ...CLOTH]])), ...Object.fromEntries(Object.keys(TINTS).map((k) => [k, [""]])) };

/** A coach nobody has dressed: the same name and seed always give the same one. */
export function inventLook(...seed: Array<string | number>): CoachLook {
  const r = mulberry32(hashSeed("coachlook", ...seed)), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), one = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const age = Math.min(4, Math.floor(r() * 3 + r() * 2.4)), gray = r() < age * 0.24, hat = one(["none", "cap", "cap", "cap", "visor", "none", "beanie"] as const);
  const old: CoachLook = {
    ...PLAIN,
    skin: int(0, SKIN_TONES.length - 1), age, face: int(0, 4), jaw: int(0, 4), nose: int(0, 4), heightIn: int(68, 76), build: Math.min(4, Math.floor(r() * 2.6 + r() * 2.6)),
    hair: r() < 0.08 + age * 0.08 ? "bald" : one(HAIRS.slice(1, 6)), hairColor: gray ? int(6, 7) : int(0, 5), beard: one(["none", "none", "none", "stubble", "mustache", "goatee", "full", "long"] as const), glasses: one(["none", "none", "none", "none", "round", "square", "sport", "dark"] as const),
    hat, hatColor: one(["first", "first", "black", "white", "second"] as const), top: one(["polo", "polo", "quarterzip", "quarterzip", "hoodie", "jacket", "vest", "suit"] as const), topColor: one(["first", "first", "first", "black", "gray", "white", "second"] as const),
    legs: one(["khaki", "khaki", "black", "navy", "gray"] as const), shoes: one(["trainers", "white", "trainers", "boots"] as const), headset: r() < 0.88, card: r() < 0.72, watch: r() < 0.5, whistle: r() < 0.2, voice: int(0, 5), manner: one(MANNERS),
    // Drawn after everything else, so that the coaches there already are keep the rest of what they look like.
    watchKind: one(["steel", "steel", "classic", "sport", "smart", "smart", "gold"] as const), wristR: one(["none", "none", "none", "none", "rubber", "bracelet", "beads", "sheet"] as const),
  };
  // And everything there has been to choose since. Most of them have nothing out of the ordinary.
  return { ...old, ...finish(old, r) };
}
/** The small things that make a coach nobody has dressed somebody, chosen so that they go with what he already wears. */
function finish(l: CoachLook, r: () => number): Partial<CoachLook> {
  const some = <T,>(p: number, a: readonly T[], b: T): T => { const u = r(), v = r(); return u < p ? a[Math.floor(v * a.length)] : b; }, near = () => 1 + Math.floor(r() * 3);
  const cap = l.hat === "cap", suit = l.top === "suit", sport = l.top === "hoodie" || l.top === "quarterzip", old = l.age >= 2;
  return {
    shoulders: near(), belly: near(), neck: near(), posture: some(0.5, [1, 3], 2), chin: near(), cheeks: near(), forehead: near(), noseWide: near(), lips: near(), ears: near(), bags: some(old ? 0.5 : 0.15, [1, 2], 0), flush: some(0.4, [0, 2], 1),
    hairline: some(0.5, old ? [2, 3] : [0, 2], 1), hairGray: some(old && l.hairColor < 6 ? 0.6 : 0.05, [1, 2], 0), beardGray: some(old ? 0.5 : 0.05, [1, 2, 3], 0), brows: some(0.4, ["thick", "thin", "bushy", "arched", "flat"] as const, "natural"), part: some(0.4, ["right"] as const, "left"),
    fit: near(), hat: some(cap ? 0.4 : 0, ["dad", "snapback", "trucker"] as const, l.hat), brim: near(), sleeve: some(l.top === "quarterzip" || l.top === "hoodie" ? 0.35 : 0, ["pushed"] as const, "cut"), zip: some(0.4, ["mid"] as const, "high"),
    pattern: some(sport ? 0.25 : 0, ["shoulders", "sides", "heather", "chestband"] as const, "cut"), tie: some(suit ? 0.5 : 0, ["plain", "dots"] as const, "stripe"), tuck: l.top === "polo" ? some(0.4, [true], false) : false, hair: l.hair === "bald" ? "bald" : some(0.35, old ? ["crew", "horseshoe", "comb", "slick", "crew"] as const : ["crew", "messy", "slick", "spiky", "middle"] as const, l.hair), belt: some(l.top === "polo" ? 1 : 0, ["black", "brown"] as const, "none"),
    headsetKind: some(0.35, ["left", "right"] as const, "both"), mic: some(0.4, ["left"] as const, "right"), cardKind: some(0.3, ["plain", "folded"] as const, "color"), watchHand: some(0.12, ["right"] as const, "left"),
    ringL: some(0.45, ["band", "silver"] as const, "none"), lanyard: some(0.12, ["pass"] as const, "none"), pen: some(0.12, ["ear", "collar"] as const, "none"), mouth: some(0.1, ["gum"] as const, "none"), habit: some(0.5, ["fold", "hips", "card", "chin", "clap", "ear"] as const, "own"), roam: near(),
  };
}
/** Copies over what is right in a saved look, and leaves the rest of `out` as it is. */
function copy(from: Record<string, unknown>, out: Record<string, unknown>, only?: readonly string[]) {
  const may = (k: string) => !only || only.includes(k);
  for (const [k, [a, b]] of Object.entries(NUMBERS)) if (may(k) && typeof from[k] === "number" && Number.isFinite(from[k])) out[k] = Math.min(b, Math.max(a, Math.round(from[k] as number)));
  for (const [k, l] of Object.entries(LISTS)) if (may(k) && typeof from[k] === "string" && l.includes(from[k] as string)) out[k] = from[k];
  for (const [k, l] of Object.entries(INKS)) if (may(k) && typeof from[k] === "string" && (l.includes(from[k] as string) || isHex(from[k]))) out[k] = from[k];
  for (const k of FLAGS) if (may(k) && typeof from[k] === "boolean") out[k] = from[k];
  return out;
}
/** Reads a look from a save or a file: whatever is wrong or missing is made up. What a look from before could not say stays plain. */
export function readLook(v: unknown, ...seed: Array<string | number>): CoachLook {
  const from = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, out = { ...inventLook(...seed), ...(Object.keys(from).length ? { ...PLAIN, hat: plainHat(...seed) } : {}) } as unknown as Record<string, unknown>;
  copy(from, out);
  const days = (from.days && typeof from.days === "object" ? from.days : {}) as Record<string, unknown>, kept: Record<string, unknown> = {};
  for (const d of DAYS) if (days[d] && typeof days[d] === "object") { const o = copy(days[d] as Record<string, unknown>, {}, OUTFIT); if (Object.keys(o).length) kept[d] = o; }
  if (Object.keys(kept).length) out.days = kept;
  return out as unknown as CoachLook;
}
/** A cap is a cap: the newer kinds are only drawn for coaches made up since. */
const plainHat = (...seed: Array<string | number>) => { const h = inventLook(...seed).hat; return h === "dad" || h === "snapback" || h === "trucker" ? "cap" : h; };
/** A coach made up from his name, with nothing on him that was not there to choose at first: for people who are not coaches. */
export const plainLook = (...seed: Array<string | number>): CoachLook => ({ ...inventLook(...seed), ...PLAIN, hat: plainHat(...seed) });
/**
 * What he has on today. A second outfit somebody made for the cold, the rain or the heat goes over the first. With none, he dresses
 * for it himself, unless he is told to look the same every week: nobody stands in the snow in a polo.
 */
export function forDay(l: CoachLook, day: Day | null): CoachLook {
  if (!day) return l;
  const own = l.days?.[day];
  if (own) return { ...l, ...own };
  if (l.weather === "same") return l;
  const light = l.top === "polo" || l.top === "tee" || l.top === "longtee", bare = l.legs === "shorts" || l.pants === "shorts";
  if (day === "cold") return { ...l, ...(light ? { top: "jacket", pattern: "plain" } : l.top === "quarterzip" && l.under === "cut" ? { under: "mock" } : {}), ...(l.sleeve !== "cut" && !light ? { sleeve: "long" } : { sleeve: "cut" }), ...(bare ? { legs: l.legs === "shorts" ? "khaki" : l.legs, pants: "cut" } : {}), ...(l.gloves === "none" ? { gloves: "black" } : {}) } as CoachLook;
  if (day === "rain") return light ? { ...l, top: "windbreaker", sleeve: "cut" } : l;
  return l;
}
/** Which of his outfits a day asks for: by the weather, and by degrees Fahrenheit. */
export const dayOfWeather = (weather: string, temp: number): Day | null => (weather === "Dome" ? null : weather === "Snow" || temp <= 34 ? "cold" : weather === "Rain" ? "rain" : temp >= 86 ? "heat" : null);

const base = plainLook("preset");
export const PRESETS: ReadonlyArray<{ name: string; look: CoachLook }> = [
  { name: "The veteran", look: { ...base, skin: 1, age: 3, face: 3, jaw: 2, nose: 3, heightIn: 72, build: 3, hair: "side", hairColor: 7, beard: "none", glasses: "none", hat: "cap", hatColor: "first", top: "jacket", topColor: "first", legs: "khaki", shoes: "trainers", headset: true, card: true, watch: true, whistle: false, voice: 1, manner: "stern" } },
  { name: "The young mind", look: { ...base, skin: 2, age: 0, face: 1, jaw: 3, nose: 1, heightIn: 71, build: 1, hair: "swept", hairColor: 2, beard: "stubble", glasses: "none", hat: "visor", hatColor: "white", top: "quarterzip", topColor: "gray", legs: "black", shoes: "white", headset: true, card: true, watch: false, whistle: false, voice: 4, manner: "calm" } },
  { name: "The old school", look: { ...base, skin: 0, age: 4, face: 2, jaw: 4, nose: 4, heightIn: 73, build: 2, hair: "short", hairColor: 7, beard: "none", glasses: "square", hat: "none", hatColor: "black", top: "suit", topColor: "gray", legs: "gray", shoes: "dress", headset: false, card: false, watch: true, whistle: false, voice: 5, manner: "stern" } },
  { name: "The motivator", look: { ...base, skin: 6, age: 1, face: 3, jaw: 4, nose: 2, heightIn: 74, build: 3, hair: "bald", hairColor: 0, beard: "goatee", glasses: "dark", hat: "none", hatColor: "black", top: "polo", topColor: "first", legs: "black", shoes: "trainers", headset: true, card: true, watch: true, whistle: true, voice: 0, manner: "loud" } },
  { name: "The hoodie", look: { ...base, skin: 1, age: 3, face: 2, jaw: 1, nose: 3, heightIn: 70, build: 3, hair: "curly", hairColor: 6, beard: "none", glasses: "none", hat: "none", hatColor: "black", top: "hoodie", topColor: "navy", legs: "black", shoes: "trainers", headset: true, card: true, watch: false, whistle: false, voice: 2, manner: "calm" } },
  { name: "The players' coach", look: { ...base, skin: 7, age: 2, face: 4, jaw: 2, nose: 2, heightIn: 75, build: 4, hair: "short", hairColor: 0, beard: "full", glasses: "none", hat: "bucket", hatColor: "second", top: "vest", topColor: "first", legs: "khaki", shoes: "white", headset: true, card: true, watch: false, whistle: true, voice: 3, manner: "joker" } },
];

/** Your own coach. */
export const myLook = (c: Pick<Career, "coachLook" | "coachName" | "seed">): CoachLook => c.coachLook ?? inventLook(c.seed, c.coachName);
/** Whoever runs that club: you, or the other man. */
/** A head coach everybody knows, as they know him. */
function knownLook(name: string | undefined, ...seed: number[]): CoachLook | null { const real = realLook(name); return real && name ? readLook(real, ...seed, name) : null; }
export function headLook(c: Pick<Career, "coachLook" | "coachName" | "seed" | "userTeam">, t: Pick<Team, "id" | "coach" | "coachLook">): CoachLook {
  return t.id === c.userTeam ? myLook(c) : t.coachLook ?? knownLook(t.coach?.name, c.seed, t.id) ?? inventLook(c.seed, t.id, t.coach?.name ?? "head");
}
export const staffLook = (seed: number, id: number, name: string, own?: CoachLook): CoachLook => own ?? inventLook(seed, id, name);
/** The color of the hair on his head and his face. */
export const hairInk = (l: CoachLook): string => l.like?.ink ?? (l.hairHex || HAIR_COLORS[l.hairColor]);
export const beardInk = (l: CoachLook): string => l.like?.ink ?? (l.beardHex || hairInk(l));
export const skinInk = (l: CoachLook): string => l.skinHex || SKIN_TONES[l.skin];
/** Shorts were a color of trousers before they were a cut. */
export const inShorts = (l: CoachLook) => l.legs === "shorts" || l.pants === "shorts";
export const weightOfLook = (l: CoachLook) => l.like?.weightLb ?? Math.round((l.heightIn * l.heightIn * [21.6, 24, 27, 30.5, 34.5][l.build]) / 703);
export function clothInk(k: Cloth, colors: readonly [string, string]): string {
  return isHex(k) ? k : k === "first" ? colors[0] : k === "second" ? colors[1] : CLOTH_INK[k as keyof typeof CLOTH_INK];
}
/** The color of a piece that may come in one of its own. */
export const dyeInk = (k: Dye, colors: readonly [string, string], own: string): string => (k === "cut" ? own : clothInk(k, colors));
export const LEG_INK: Record<Exclude<(typeof BOTTOMS)[number], "first" | "second">, string> = { khaki: "#A79878", black: "#1A1C1F", navy: "#1E2638", gray: "#60666D", white: "#DDDDD6", shorts: "#A79878", charcoal: "#373B40", stone: "#C6BCA6", olive: "#5A5C42", brown: "#5A4330", denim: "#37506F" };
export const legInk = (l: Pick<CoachLook, "legs">, colors: readonly [string, string]): string => (isHex(l.legs) ? l.legs : l.legs === "first" ? colors[0] : l.legs === "second" ? colors[1] : LEG_INK[l.legs as keyof typeof LEG_INK]);
