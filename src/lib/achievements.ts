import { GENERAL_NAMES, PLATINUM_ROWS, RETIRED_ROWS, TROPHY_ROWS } from "./trophyData";

/**
 * Trophies: a small event bus that games and screens emit into, and listeners that turn events into progress. Emitting never
 * blocks gameplay: work is queued to a microtask and nothing here can throw into the caller.
 *
 * Every trophy is bronze, silver, gold or platinum. Each game has all four, and exactly one platinum, which is never reported by
 * the game: it comes with the last of its other trophies (settle, below).
 *
 * Progress lives in localStorage so it works signed out; when signed in it is also merged into profiles/{uid}/achievements
 * (highest count wins), see profile.ts. The storage key, the database path and the ids keep the older name, "achievements", so
 * nobody loses anything. Ids that reward a cosmetic use the cosmetic's id (see cosmetics.ts).
 */

export type GameEvent =
  | { type: "gameStarted"; gameType: string; online: boolean }
  | { type: "roomHosted"; gameType: string }
  | { type: "builderOpened" }
  | { type: "themeChanged"; theme: string }
  | { type: "profileCreated" }
  /** 5.0: an in-game moment, e.g. reportEvent("tidewater", "mythicCaught"). */
  | { type: "gameMoment"; gameType: string; moment: string; value?: number };

/** God is one trophy only: all the others. It is no metal of the shelf, so TIERS leaves it out. */
export type Tier = "platinum" | "gold" | "silver" | "bronze" | "god";
export const TIERS: readonly Tier[] = ["platinum", "gold", "silver", "bronze"];
export const TIER_LABEL: Record<Tier, string> = { platinum: "Platinum", gold: "Gold", silver: "Silver", bronze: "Bronze", god: "God" };

export interface AchievementDef {
  id: string;
  label: string;
  description: string;
  /** Count needed to unlock. */
  goal: number;
  tier: Tier;
  /** One chance per save, or per night in a party game: once the moment has passed, only a new one can earn it. */
  missable?: true;
  /** Only a few will have it: worth twice its metal. */
  hard?: true;
  /** Its name and terms stay covered until it is earned. */
  hidden?: true;
  /** Game it belongs to; omitted for Zuno's own. */
  gameType?: string;
  /** How an event advances it: returns the new count, or null if the event is irrelevant. */
  step: (ev: GameEvent, p: Progress) => number | null;
}

export interface Progress {
  count: number;
  /** Distinct values seen, for "try every…" goals. */
  seen?: string[];
  /** Unlock time (ms). */
  at?: number;
}

const GAME_TYPES = ["jeopardy", "headbands", "liar", "rpg", "blackjack", "drawit", "feud", "gridiron", "tidewater", "kithward", "upcycle", "coldaisle"];

const addSeen = (p: Progress, v: string) => {
  const seen = new Set(p.seen ?? []);
  seen.add(v);
  p.seen = [...seen];
  return p.seen.length;
};

const GENERAL_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: "first-game", label: GENERAL_NAMES["first-game"], description: "Start your first game.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "regular", label: GENERAL_NAMES["regular"], description: "Start 10 games.", goal: 10, tier: "bronze", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "marathon", label: GENERAL_NAMES["marathon"], description: "Start 50 games.", goal: 50, tier: "silver", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  {
    id: "explorer",
    label: GENERAL_NAMES["explorer"],
    description: "Play every Zuno game at least once.",
    goal: GAME_TYPES.length,
    tier: "silver",
    step: (ev, p) => (ev.type === "gameStarted" && GAME_TYPES.includes(ev.gameType) ? addSeen(p, ev.gameType) : null),
  },
  { id: "host", label: GENERAL_NAMES["host"], description: "Host an online room.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "roomHosted" ? p.count + 1 : null) },
  { id: "builder", label: GENERAL_NAMES["builder"], description: "Open the game builder.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "builderOpened" ? p.count + 1 : null) },
  { id: "stylist", label: GENERAL_NAMES["stylist"], description: "Try three different themes.", goal: 3, tier: "bronze", step: (ev, p) => (ev.type === "themeChanged" ? addSeen(p, ev.theme) : null) },
];

/** Every trophy of the table (trophyData.ts), advanced by `reportEvent(gameType, moment)`. */
const EARNABLE: readonly AchievementDef[] = Object.entries(TROPHY_ROWS).flatMap(([gameType, rows]) => rows.map(([id, mom, label, description, goal, tier, marks = ""]): AchievementDef => ({
  id, label, description, goal, tier, gameType,
  ...(marks.includes("m") && { missable: true as const }), ...(marks.includes("h") && { hidden: true as const }), ...(marks.includes("x") && { hard: true as const }),
  step: (ev, p) => (ev.type === "gameMoment" && ev.gameType === gameType && ev.moment === mom ? p.count + 1 : null),
})));

const othersOf = (gameType: string) => EARNABLE.filter((a) => a.gameType === gameType);
const GAME_NAMES: Record<string, string> = { social: "friends and messages",  gridiron: "Gridiron GM", tidewater: "Tidewater", kithward: "Kithward", upcycle: "UPCYCLE", jeopardy: "Jeopardy", headbands: "Headbands", liar: "LIAR", rpg: "Rock Paper Gamble", blackjack: "Blackjack", drawit: "Draw It", feud: "Survey Feud", coldaisle: "Cold Aisle" };
/** The one platinum of a game: all of its other trophies. Whoever has it keeps it when a game gets new ones. */
const PLATINUMS: readonly AchievementDef[] = Object.entries(PLATINUM_ROWS).map(([gameType, [id, label]]) => ({ id, label, description: `Earn every other ${GAME_NAMES[gameType]} trophy.`, goal: othersOf(gameType).length, tier: "platinum", gameType, step: () => null }));
/** Zuno's own gold, for the first platinum anywhere. */
const FIRST_PLATINUM: AchievementDef = { id: "first-platinum", label: GENERAL_NAMES["first-platinum"], description: "Earn a platinum trophy in any game.", goal: 1, tier: "gold", step: () => null };

export const GAME_ACHIEVEMENTS: readonly AchievementDef[] = [...EARNABLE, ...PLATINUMS];
/** Friends and messages have a shelf like a game has, and are no part of the God trophy: nobody should need 25 friends for it. */
export const SOCIAL = "social";
const ALL_BUT_ONE: readonly AchievementDef[] = [...GENERAL_ACHIEVEMENTS, FIRST_PLATINUM, ...GAME_ACHIEVEMENTS.filter((a) => a.gameType !== SOCIAL)];
const SOCIAL_ONES = GAME_ACHIEVEMENTS.filter((a) => a.gameType === SOCIAL);
/** The last one there is. Its goal grows with every trophy that is added. */
export const GOD: AchievementDef = { id: "zuno-god", label: "God of Zuno", description: "Earn every trophy of Zuno and its games. The ones for friends and messages are extra.", goal: ALL_BUT_ONE.length, tier: "god", step: () => null };
export const ACHIEVEMENTS: readonly AchievementDef[] = [GOD, ...ALL_BUT_ONE, ...SOCIAL_ONES];

/** Not given any more, and kept by whoever has them: on the shelf as "Retired", and worth what they were. */
export const RETIRED: readonly AchievementDef[] = RETIRED_ROWS.map(([id, label, tier]) => ({ id, label, description: "Not given any more. Yours to keep.", goal: 1, tier, gameType: "upcycle", step: () => null }));

/** The trophies that follow from others: platinums, the one for having a platinum, and last the one for having them all. Changes `map`, returns what that unlocked. */
function settle(map: ProgressMap, now: number): AchievementDef[] {
  const out: AchievementDef[] = [];
  const set = (def: AchievementDef, count: number) => {
    if (map[def.id]?.at || count === (map[def.id]?.count ?? 0)) return;
    map[def.id] = count >= def.goal ? { count: def.goal, at: now } : { count };
    if (count >= def.goal) out.push(def);
  };
  for (const p of PLATINUMS) set(p, othersOf(p.gameType!).filter((a) => map[a.id]?.at).length);
  set(FIRST_PLATINUM, PLATINUMS.some((p) => p.gameType !== SOCIAL && map[p.id]?.at) ? 1 : 0);
  set(GOD, ALL_BUT_ONE.filter((a) => map[a.id]?.at).length);
  return out;
}

export type ProgressMap = Record<string, Progress>;

const VALID_ID = /^[a-z0-9-]{1,24}$/;
const MAX_COUNT = 10000; // matches database.rules.json

const KEY = "zuno.achievements";

function readLocal(): ProgressMap {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? (v as ProgressMap) : {};
  } catch {
    return {};
  }
}
function writeLocal(m: ProgressMap) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* progress lasts for this visit */
  }
}

/** Keeps only well-formed entries for known trophies (input may come from the network). */
export function cleanProgress(raw: unknown): ProgressMap {
  const out: ProgressMap = {};
  if (!raw || typeof raw !== "object") return out;
  const known = new Map(ACHIEVEMENTS.map((d) => [d.id, d]));
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    // Ids this build doesn't know are kept when well-formed, so a newer client's progress survives an older one.
    if (!known.has(id) && !VALID_ID.test(id)) continue;
    const v = val as Record<string, unknown> | undefined;
    if (!v || typeof v !== "object") continue;
    const goal = known.get(id)?.goal ?? MAX_COUNT;
    const count = Math.max(0, Math.min(goal, Math.floor(Number(v.count) || 0)));
    const p: Progress = { count };
    if (Array.isArray(v.seen)) p.seen = v.seen.filter((s): s is string => typeof s === "string" && s.length <= 32).slice(0, 16);
    if (typeof v.at === "number" && v.at > 0) p.at = v.at;
    out[id] = p;
  }
  return out;
}

/** Merges two progress maps: highest count, union of seen, earliest unlock. */
export function mergeProgress(a: ProgressMap, b: ProgressMap): ProgressMap {
  const out: ProgressMap = {};
  const goals = new Map(ACHIEVEMENTS.map((d) => [d.id, d.goal]));
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id];
    const y = b[id];
    const goal = goals.get(id) ?? MAX_COUNT;
    if (!x && !y) continue;
    const seen = [...new Set([...(x?.seen ?? []), ...(y?.seen ?? [])])];
    const at = [x?.at, y?.at].filter((t): t is number => typeof t === "number").sort((m, n) => m - n)[0];
    // For "try every…" goals the count is the number of distinct values seen on either device.
    const p: Progress = { count: Math.min(goal, Math.max(x?.count ?? 0, y?.count ?? 0, seen.length)) };
    if (seen.length) p.seen = seen;
    if (at) p.at = at;
    else if (goals.has(id) && p.count >= goal) p.at = Date.now();
    out[id] = p;
  }
  return out;
}

let progress: ProgressMap = cleanProgress(readLocal());
// Counts towards each platinum, for progress from before there was one.
settle(progress, Date.now());
const listeners = new Set<() => void>();
const unlockListeners = new Set<(def: AchievementDef) => void>();
/** Called after every change so profile.ts can sync it; set by profile.ts. */
let persist: ((m: ProgressMap) => void) | null = null;

export const getProgress = (): ProgressMap => progress;
export function subscribeProgress(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
/** Fires once per trophy, the moment it unlocks. */
export function onUnlock(fn: (def: AchievementDef) => void): () => void {
  unlockListeners.add(fn);
  return () => void unlockListeners.delete(fn);
}
export function setProgressSink(fn: ((m: ProgressMap) => void) | null) {
  persist = fn;
}
/** Replaces progress with a merge of local and remote (on sign-in). */
export function adoptProgress(remote: ProgressMap) {
  const next = mergeProgress(progress, remote);
  // Two devices together can complete a game that neither had alone.
  const done = settle(next, Date.now());
  progress = next;
  writeLocal(progress);
  listeners.forEach((l) => l());
  done.forEach((def) => unlockListeners.forEach((l) => l(def)));
}
/**
 * Trophies a save already deserves (from before Zuno kept them, or from another browser): they go on the shelf without a notice.
 * A platinum they complete is still announced.
 */
export function syncTrophies(ids: readonly string[]) {
  const now = Date.now(), next = { ...progress };
  let changed = false;
  for (const def of GAME_ACHIEVEMENTS) {
    if (def.tier === "platinum" || next[def.id]?.at || !ids.includes(def.id)) continue;
    next[def.id] = { ...next[def.id], count: def.goal, at: now };
    changed = true;
  }
  if (!changed) return;
  const done = settle(next, now);
  progress = next;
  writeLocal(progress);
  listeners.forEach((l) => l());
  done.forEach((def) => unlockListeners.forEach((l) => l(def)));
  persist?.(progress);
}

/** Kept among what a trophy has seen, so that it travels with the account: the admin gave this one. */
const GIVEN = "given";
export const wasGiven = (p: Progress | undefined): boolean => !!p?.seen?.includes(GIVEN);

/** Trophies the admin gave (profile.ts): on the shelf and announced, each in its turn, along with any they complete. */
export function receiveTrophies(ids: readonly string[]) {
  const now = Date.now(), next = { ...progress };
  const got = ACHIEVEMENTS.filter((def) => ids.includes(def.id) && !next[def.id]?.at);
  if (!got.length) return;
  for (const def of got) next[def.id] = { ...next[def.id], count: def.goal, at: now, seen: [...(next[def.id]?.seen ?? []), GIVEN].slice(-16) };
  got.push(...settle(next, now));
  progress = next;
  writeLocal(progress);
  listeners.forEach((l) => l());
  got.forEach((def) => unlockListeners.forEach((l) => l(def)));
  persist?.(progress);
}

/** Marks trophies the admin made (customTrophies.ts) as earned now. Returns the ones that were new. */
export function stampGiven(ids: readonly string[]): string[] {
  const fresh = ids.filter((id) => !progress[id]?.at), now = Date.now();
  if (!fresh.length) return [];
  progress = { ...progress, ...Object.fromEntries(fresh.map((id) => [id, { count: 1, at: now }])) };
  writeLocal(progress);
  listeners.forEach((l) => l());
  persist?.(progress);
  return fresh;
}

/** Pure: applies one event to a progress map. Returns the new map and the trophies it unlocked. */
export function applyEvent(map: ProgressMap, ev: GameEvent, now = Date.now()): { next: ProgressMap; unlocked: AchievementDef[] } {
  const next: ProgressMap = { ...map };
  const unlocked: AchievementDef[] = [];
  for (const def of ACHIEVEMENTS) {
    const prev = next[def.id];
    const cur: Progress = { count: prev?.count ?? 0, at: prev?.at, seen: prev?.seen ? [...prev.seen] : undefined };
    if (cur.at) continue;
    const n = def.step(ev, cur);
    if (n === null) continue;
    cur.count = Math.min(def.goal, n);
    if (cur.count >= def.goal) {
      cur.at = now;
      unlocked.push(def);
    }
    next[def.id] = cur;
  }
  if (unlocked.length) unlocked.push(...settle(next, now));
  return { next, unlocked };
}

/** Reports a gameplay event. Never throws and never blocks the caller. */
export function track(ev: GameEvent): void {
  queueMicrotask(() => {
    try {
      const { next, unlocked } = applyEvent(progress, ev);
      if (next === progress) return;
      progress = next;
      writeLocal(progress);
      listeners.forEach((l) => l());
      unlocked.forEach((def) => unlockListeners.forEach((l) => l(def)));
      persist?.(progress);
    } catch {
      /* trophies are optional */
    }
  });
}

export const unlockedIds = (m: ProgressMap) => Object.keys(m).filter((id) => m[id]?.at);

/** 5.0: games call this for their trophies. Never throws. */
export function reportEvent(gameType: string, moment: string, value?: number): void {
  track({ type: "gameMoment", gameType, moment, value });
}
