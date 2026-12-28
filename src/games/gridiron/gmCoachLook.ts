/**
 * What a coach looks like, layer by layer: his body, his face, his hair, what he wears and what he carries, and how he is on a
 * sideline. Everybody has one. Left alone it comes from his name, so the same coach looks the same in every season.
 */
import { hashSeed, mulberry32 } from "./gmRandom";
import type { Career, Team } from "./gmTypes";
import { realLook } from "./nfl/looks";

export const SKIN_TONES = ["#F0C8A6", "#E3B48C", "#D9A57C", "#C98F63", "#A06A42", "#8A5836", "#6B4028", "#5D3822"] as const;
export const HAIR_COLORS = ["#15110E", "#2A1D14", "#5A4632", "#8A5A2E", "#A8412A", "#C9A66B", "#8E8A85", "#D8D5CF"] as const;
export const HAIRS = ["bald", "short", "side", "swept", "curly", "long"] as const;
export const BEARDS = ["none", "stubble", "mustache", "goatee", "full", "long"] as const;
export const GLASSES = ["none", "round", "square", "sport", "dark"] as const;
export const HATS = ["none", "cap", "visor", "beanie", "bucket"] as const;
export const TOPS = ["polo", "quarterzip", "hoodie", "jacket", "vest", "suit"] as const;
export const BOTTOMS = ["khaki", "black", "navy", "gray", "white", "shorts"] as const;
export const SHOES = ["trainers", "white", "dress", "boots"] as const;
export const CLOTH = ["first", "second", "black", "white", "gray", "navy"] as const;
export const WATCHES = ["steel", "gold", "classic", "sport", "smart"] as const;
export const WRISTS = ["none", "bracelet", "beads", "rubber", "sweatband", "sheet"] as const;
export const MANNERS = ["calm", "loud", "stern", "joker"] as const;
export type Manner = (typeof MANNERS)[number];

export interface CoachLook {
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
  hatColor: (typeof CLOTH)[number];
  top: (typeof TOPS)[number];
  topColor: (typeof CLOTH)[number];
  legs: (typeof BOTTOMS)[number];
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
}

type Key = keyof CoachLook;
export interface Piece { key: Key; label: string; options?: readonly string[]; names?: Record<string, string>; swatches?: readonly string[]; range?: [number, number]; ends?: [string, string] }
/** The creator goes from the inside out, one layer to a shelf. */
export const COACH_SHELVES: ReadonlyArray<{ name: string; look: "head" | "whole" | "arms" | "feet"; pieces: Piece[] }> = [
  { name: "Body", look: "whole", pieces: [
    { key: "skin", label: "Skin", swatches: SKIN_TONES },
    { key: "age", label: "Age", options: ["0", "1", "2", "3", "4"], names: { 0: "30s", 1: "40s", 2: "50s", 3: "60s", 4: "70s" } },
    { key: "heightIn", label: "Height", range: [66, 78], ends: ["5'6\"", "6'6\""] },
    { key: "build", label: "Build", range: [0, 4], ends: ["Slim", "Big"] },
  ] },
  { name: "Face", look: "head", pieces: [
    { key: "face", label: "Face", range: [0, 4], ends: ["Narrow", "Wide"] },
    { key: "jaw", label: "Jaw", range: [0, 4], ends: ["Soft", "Square"] },
    { key: "nose", label: "Nose", range: [0, 4], ends: ["Small", "Large"] },
    { key: "hair", label: "Hair", options: HAIRS, names: { bald: "Bald", short: "Short", side: "Side part", swept: "Swept back", curly: "Curly", long: "Long" } },
    { key: "hairColor", label: "Hair color", swatches: HAIR_COLORS },
    { key: "beard", label: "Beard", options: BEARDS, names: { none: "None", stubble: "Stubble", mustache: "Mustache", goatee: "Goatee", full: "Full", long: "Long" } },
    { key: "glasses", label: "Glasses", options: GLASSES, names: { none: "None", round: "Round", square: "Square", sport: "Sport", dark: "Sunglasses" } },
  ] },
  { name: "Clothes", look: "whole", pieces: [
    { key: "top", label: "Top", options: TOPS, names: { polo: "Polo", quarterzip: "Quarter-zip", hoodie: "Hoodie", jacket: "Jacket", vest: "Vest", suit: "Suit" } },
    { key: "topColor", label: "Color", options: CLOTH, names: { first: "Team color", second: "Second color", black: "Black", white: "White", gray: "Gray", navy: "Navy" } },
    { key: "legs", label: "Pants", options: BOTTOMS, names: { khaki: "Khaki", black: "Black", navy: "Navy", gray: "Gray", white: "White", shorts: "Shorts" } },
    { key: "shoes", label: "Shoes", options: SHOES, names: { trainers: "Trainers", white: "White", dress: "Dress shoes", boots: "Boots" } },
    { key: "hat", label: "Hat", options: HATS, names: { none: "None", cap: "Cap", visor: "Visor", beanie: "Beanie", bucket: "Bucket hat" } },
    { key: "hatColor", label: "Hat color", options: CLOTH, names: { first: "Team color", second: "Second color", black: "Black", white: "White", gray: "Gray", navy: "Navy" } },
  ] },
  { name: "Extras", look: "arms", pieces: [
    { key: "headset", label: "Headset" }, { key: "card", label: "Play card" }, { key: "whistle", label: "Whistle" }, { key: "watch", label: "Watch" },
    { key: "watchKind", label: "Which watch", options: WATCHES, names: { steel: "Steel", gold: "Gold", classic: "Leather strap", sport: "Diver", smart: "Smart watch" } },
    { key: "wristR", label: "Other wrist", options: WRISTS, names: { none: "Nothing", bracelet: "Chain", beads: "Beads", rubber: "Team bands", sweatband: "Sweatband", sheet: "Play sheet" } },
  ] },
  { name: "Manner", look: "whole", pieces: [
    { key: "manner", label: "On the sideline", options: MANNERS, names: { calm: "Calm", loud: "Loud", stern: "Stern", joker: "Joker" } },
    { key: "voice", label: "Voice", options: ["0", "1", "2", "3", "4", "5"], names: { 0: "Low", 1: "Gravel", 2: "Even", 3: "Bright", 4: "Quick", 5: "Slow" } },
  ] },
];

const NUMBERS: Partial<Record<Key, [number, number]>> = { skin: [0, SKIN_TONES.length - 1], age: [0, 4], face: [0, 4], jaw: [0, 4], nose: [0, 4], heightIn: [66, 78], build: [0, 4], hairColor: [0, HAIR_COLORS.length - 1], voice: [0, 5] };
const LISTS: Partial<Record<Key, readonly string[]>> = { hair: HAIRS, beard: BEARDS, glasses: GLASSES, hat: HATS, hatColor: CLOTH, top: TOPS, topColor: CLOTH, legs: BOTTOMS, shoes: SHOES, manner: MANNERS, watchKind: WATCHES, wristR: WRISTS };
const FLAGS: Key[] = ["headset", "card", "watch", "whistle"];

/** A coach nobody has dressed: the same name and seed always give the same one. */
export function inventLook(...seed: Array<string | number>): CoachLook {
  const r = mulberry32(hashSeed("coachlook", ...seed)), int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)), one = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const age = Math.min(4, Math.floor(r() * 3 + r() * 2.4)), gray = r() < age * 0.24, hat = one(["none", "cap", "cap", "cap", "visor", "none", "beanie"] as const);
  return {
    skin: int(0, SKIN_TONES.length - 1), age, face: int(0, 4), jaw: int(0, 4), nose: int(0, 4), heightIn: int(68, 76), build: Math.min(4, Math.floor(r() * 2.6 + r() * 2.6)),
    hair: r() < 0.08 + age * 0.08 ? "bald" : one(HAIRS.slice(1)), hairColor: gray ? int(6, 7) : int(0, 5), beard: one(["none", "none", "none", "stubble", "mustache", "goatee", "full", "long"] as const), glasses: one(["none", "none", "none", "none", "round", "square", "sport", "dark"] as const),
    hat, hatColor: one(["first", "first", "black", "white", "second"] as const), top: one(["polo", "polo", "quarterzip", "quarterzip", "hoodie", "jacket", "vest", "suit"] as const), topColor: one(["first", "first", "first", "black", "gray", "white", "second"] as const),
    legs: one(["khaki", "khaki", "black", "navy", "gray"] as const), shoes: one(["trainers", "white", "trainers", "boots"] as const), headset: r() < 0.88, card: r() < 0.72, watch: r() < 0.5, whistle: r() < 0.2, voice: int(0, 5), manner: one(MANNERS),
    // Drawn after everything else, so that the coaches there already are keep the rest of what they look like.
    watchKind: one(["steel", "steel", "classic", "sport", "smart", "smart", "gold"] as const), wristR: one(["none", "none", "none", "none", "rubber", "bracelet", "beads", "sheet"] as const),
  };
}
/** Reads a look from a save or a file: whatever is wrong or missing is made up. */
export function readLook(v: unknown, ...seed: Array<string | number>): CoachLook {
  const out = inventLook(...seed) as unknown as Record<string, unknown>, from = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  for (const [k, [a, b]] of Object.entries(NUMBERS)) if (typeof from[k] === "number" && Number.isFinite(from[k])) out[k] = Math.min(b, Math.max(a, Math.round(from[k] as number)));
  for (const [k, l] of Object.entries(LISTS)) if (typeof from[k] === "string" && l.includes(from[k] as string)) out[k] = from[k];
  for (const k of FLAGS) if (typeof from[k] === "boolean") out[k] = from[k];
  return out as unknown as CoachLook;
}

const base = inventLook("preset");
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
export const hairInk = (l: CoachLook): string => l.like?.ink ?? HAIR_COLORS[l.hairColor];
export const weightOfLook = (l: CoachLook) => l.like?.weightLb ?? Math.round((l.heightIn * l.heightIn * [21.6, 24, 27, 30.5, 34.5][l.build]) / 703);
export function clothInk(k: CoachLook["topColor"], colors: readonly [string, string]): string {
  return { first: colors[0], second: colors[1], black: "#17191C", white: "#ECEDE8", gray: "#7D838A", navy: "#1A2540" }[k];
}
export const LEG_INK: Record<CoachLook["legs"], string> = { khaki: "#A79878", black: "#1A1C1F", navy: "#1E2638", gray: "#60666D", white: "#DDDDD6", shorts: "#A79878" };
