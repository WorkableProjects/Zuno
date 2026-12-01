import { KITHWARD_SAVE_VERSION } from "../../../game-files/schema/kithward";
import type { Dir } from "../data/types";
import type { KithInstance } from "../kith/instance";

export type Difficulty = "gentle" | "standard" | "wardened";
export interface FieldbookEntry {
  seen: boolean;
  befriended: boolean;
  lamplit: boolean;
}
export interface KwSettings {
  textSpeed: "slow" | "normal" | "fast";
  battleAnim: "full" | "fast" | "off";
  sfx: boolean;
  touchSide: "left" | "right";
}

/** The whole saved game (TECHNICAL_PLAN §5). Plain data, mutated only by pure reducers. */
export interface KwSave {
  version: 1;
  saveVersion: number;
  slot: number;
  /** Story chapter (ROADMAP "Chapters"); later chapters continue the same save. */
  chapter: number;
  name: string;
  /** Apprentice look preset, 0–5. */
  look: number;
  difficulty: Difficulty;
  playMs: number;
  area: string;
  pos: [number, number];
  facing: Dir;
  /** Total steps walked; the time-of-day phase is floor(phaseSteps / 600) mod 4 (starts at day). */
  phaseSteps: number;
  party: KithInstance[];
  /** Meadows of up to 30 kith each. */
  commons: KithInstance[][];
  bag: Record<string, number>;
  coins: number;
  fieldbook: Record<string, FieldbookEntry>;
  flags: string[];
  quests: Record<string, number>;
  seals: number;
  /** Bond levels between kith, key "uidA|uidB" (sorted). */
  bonds: Record<string, number>;
  /** Steps left on a Quiet Bell. */
  quietSteps: number;
  rngSeed: number;
  nextUid: number;
  settings: KwSettings;
  /** One-time notices from migration (e.g. a kith that could not be read). */
  notices: string[];
  updatedAt: number;
}

export const LOOKS = ["Moss cloak", "Lamp coat", "River smock", "Ash jacket", "Bell scarf", "Fern hood"] as const;
export const NAME_MAX = 12;
export const START = { area: "brookfield", pos: [4, 4] as [number, number], facing: "down" as Dir };
export const MEADOW_SIZE = 30;
export const PARTY_MAX = 6;

export function newSave(name: string, slot: number, opts: { look?: number; difficulty?: Difficulty; seed?: number } = {}): KwSave {
  const clean = name.trim().slice(0, NAME_MAX) || "Apprentice";
  return {
    version: 1,
    saveVersion: KITHWARD_SAVE_VERSION,
    slot,
    chapter: 1,
    name: clean,
    look: Math.max(0, Math.min(LOOKS.length - 1, Math.floor(opts.look ?? 0))),
    difficulty: opts.difficulty ?? "standard",
    playMs: 0,
    area: START.area,
    pos: [...START.pos],
    facing: START.facing,
    phaseSteps: 600,
    party: [],
    commons: [[]],
    bag: { "plain-knot": 5, "sweet-snack": 2, "salty-snack": 2, "bitter-snack": 2, tonic: 3, "wardens-lantern": 1 },
    coins: 300,
    fieldbook: {},
    flags: [],
    quests: {},
    seals: 0,
    quietSteps: 0,
    bonds: {},
    rngSeed: (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0,
    nextUid: 1,
    settings: { textSpeed: "normal", battleAnim: "full", sfx: true, touchSide: "right" },
    notices: [],
    updatedAt: 0,
  };
}

export const hasFlag = (s: KwSave, f: string): boolean => s.flags.includes(f);
export function setFlag(s: KwSave, f: string): void {
  if (!s.flags.includes(f)) s.flags.push(f);
}
export function newUid(s: KwSave): string {
  return `k${s.nextUid++}`;
}

/** Puts a kith in the party, or the first meadow with room. Returns where it went. */
export function addKith(s: KwSave, k: KithInstance): "party" | "commons" {
  if (s.party.length < PARTY_MAX) {
    s.party.push(k);
    return "party";
  }
  let meadow = s.commons.find((m) => m.length < MEADOW_SIZE);
  if (!meadow) {
    meadow = [];
    s.commons.push(meadow);
  }
  meadow.push(k);
  return "commons";
}

export function markSeen(s: KwSave, species: string): void {
  const e = (s.fieldbook[species] ??= { seen: false, befriended: false, lamplit: false });
  e.seen = true;
}
export function markBefriended(s: KwSave, species: string, lamplit: boolean): void {
  const e = (s.fieldbook[species] ??= { seen: true, befriended: false, lamplit: false });
  e.seen = true;
  e.befriended = true;
  if (lamplit) e.lamplit = true;
}

export function addItem(s: KwSave, id: string, n = 1): void {
  s.bag[id] = Math.max(0, (s.bag[id] ?? 0) + n);
  if (s.bag[id] === 0) delete s.bag[id];
}
export function takeItem(s: KwSave, id: string): boolean {
  if ((s.bag[id] ?? 0) <= 0) return false;
  addItem(s, id, -1);
  return true;
}

export const timePhase = (s: KwSave): "dawn" | "day" | "dusk" | "night" => (["dawn", "day", "dusk", "night"] as const)[Math.floor(s.phaseSteps / 600) % 4];
