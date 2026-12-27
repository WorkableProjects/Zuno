import { ACHIEVEMENTS as UPCYCLE_TROPHIES, PLATINUM_ID, zunoTrophyId } from "../games/upcycle/upAchievements";
import { FEATS } from "../games/tidewater/twData";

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
  /** One chance per save: once the moment has passed, only a new save can earn it. */
  missable?: true;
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

const GAME_TYPES = ["jeopardy", "headbands", "liar", "rpg", "blackjack", "drawit", "feud", "gridiron", "tidewater", "kithward", "upcycle"];

const addSeen = (p: Progress, v: string) => {
  const seen = new Set(p.seen ?? []);
  seen.add(v);
  p.seen = [...seen];
  return p.seen.length;
};

const GENERAL_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: "first-game", label: "First game", description: "Start your first game.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "regular", label: "Regular", description: "Start 10 games.", goal: 10, tier: "bronze", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "marathon", label: "Marathon", description: "Start 50 games.", goal: 50, tier: "silver", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  {
    id: "explorer",
    label: "Explorer",
    description: "Play every Zuno game at least once.",
    goal: GAME_TYPES.length,
    tier: "silver",
    step: (ev, p) => (ev.type === "gameStarted" && GAME_TYPES.includes(ev.gameType) ? addSeen(p, ev.gameType) : null),
  },
  { id: "host", label: "Host with the most", description: "Host an online room.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "roomHosted" ? p.count + 1 : null) },
  { id: "builder", label: "Builder", description: "Open the game builder.", goal: 1, tier: "bronze", step: (ev, p) => (ev.type === "builderOpened" ? p.count + 1 : null) },
  { id: "stylist", label: "Stylist", description: "Try three different themes.", goal: 3, tier: "bronze", step: (ev, p) => (ev.type === "themeChanged" ? addSeen(p, ev.theme) : null) },
];

/** A game's trophy, advanced by `reportEvent(gameType, moment)`. */
const moment = (id: string, gameType: string, mom: string, label: string, description: string, goal: number, tier: Tier): AchievementDef => ({
  id,
  label,
  description,
  goal,
  tier,
  gameType,
  step: (ev, p) => (ev.type === "gameMoment" && ev.gameType === gameType && ev.moment === mom ? p.count + 1 : null),
});
/** A trophy its game reports by its own id, once. */
const once = (id: string, gameType: string, label: string, description: string, tier: Tier) => moment(id, gameType, id, label, description, 1, tier);

/** Marks a trophy that a save can miss for good. */
const missable = (a: AchievementDef): AchievementDef => ({ ...a, missable: true });

const EARNABLE: readonly AchievementDef[] = [
  moment("gridiron-td-10", "gridiron", "touchdown", "Red zone regular", "Score 10 touchdowns.", 10, "bronze"),
  moment("gridiron-win", "gridiron", "gameWon", "Winner winner", "Win a Gridiron game.", 1, "bronze"),
  moment("gridiron-td-50", "gridiron", "touchdown", "Touchdown machine", "Score 50 touchdowns.", 50, "silver"),
  moment("gridiron-comeback", "gridiron", "comebackWin", "Comeback kid", "Win a game after trailing by 10 or more.", 1, "silver"),
  moment("gridiron-win-10", "gridiron", "gameWon", "Winning streak", "Win 10 Gridiron games.", 10, "gold"),
  moment("gridiron-dynasty", "gridiron", "titleWon", "Dynasty", "Win 3 league titles.", 3, "gold"),
  missable(moment("gridiron-rookie", "gridiron", "rookieTitle", "Beginner's luck, they said", "Win the league title in your first season with a career.", 1, "gold")),
  // Tidewater's feats, one trophy each. The mythic one is counted from the catch, with its bigger sibling.
  ...FEATS.map((f) => moment(`tide-${f.id}`, "tidewater", f.id === "mythic" ? "mythicCaught" : `feat:${f.id}`, f.name, f.desc, 1, f.tier)).map((a, i) => (FEATS[i].missable ? missable(a) : a)),
  moment("tide-mythic-5", "tidewater", "mythicCaught", "Deep legend", "Catch 5 mythic fish.", 5, "gold"),
  moment("tide-archivist", "tidewater", "archiveLegendary", "Archivist", "Archive a legendary catch.", 1, "silver"),
  moment("tide-collector", "tidewater", "collectionClaimed", "Collector", "Claim 5 collections.", 5, "silver"),
  once("kw-starter", "kithward", "Chosen", "Meet your first kith.", "bronze"),
  once("kw-friends-5", "kithward", "Good company", "Befriend 5 different kith.", "bronze"),
  once("kw-seal-1", "kithward", "First light", "Relight your first Waystone.", "bronze"),
  once("kw-seal-3", "kithward", "Lamplighter", "Earn 3 Trial Seals.", "silver"),
  once("kw-friends-10", "kithward", "Friend of the valley", "Befriend 10 different kith.", "silver"),
  missable(once("kw-small-circle", "kithward", "Small circle", "Earn your first Trial Seal with no more than 3 kith befriended.", "silver")),
  missable(once("kw-wardened", "kithward", "No easy lanterns", "Earn a Trial Seal on a journey begun as Wardened.", "silver")),
  once("kw-seal-5", "kithward", "Every Waystone", "Earn all 5 Trial Seals.", "gold"),
  once("kw-friends-16", "kithward", "Hollowvale knows you", "Befriend 16 different kith in one journey.", "gold"),
  once("kw-hollow", "kithward", "Not alone up here", "Win over the Hollow Heart at Skyrest.", "gold"),
  // UPCYCLE keeps its own list and reports each one by its id here.
  ...UPCYCLE_TROPHIES.filter((a) => a.id !== PLATINUM_ID).map((a) => ({ ...once(zunoTrophyId(a.id), "upcycle", a.name, a.description, a.tier), ...(a.missable && { missable: true as const }), ...(a.hidden && { hidden: true as const }) })),
  moment("jeo-sweep", "jeopardy", "boardCleared", "Clean sweep", "Clear a Jeopardy board.", 1, "bronze"),
  moment("jeo-final", "jeopardy", "finalPlayed", "Final answer", "Play a Final round.", 1, "bronze"),
  moment("jeo-sweep-5", "jeopardy", "boardCleared", "Board wipe", "Clear 5 Jeopardy boards.", 5, "silver"),
  moment("jeo-sweep-20", "jeopardy", "boardCleared", "Quiz night institution", "Clear 20 Jeopardy boards.", 20, "gold"),
  moment("head-first", "headbands", "guessedIdentity", "It's me", "Guess your identity.", 1, "bronze"),
  moment("head-mind", "headbands", "guessedIdentity", "Mind reader", "Guess your identity 10 times.", 10, "silver"),
  moment("head-mind-50", "headbands", "guessedIdentity", "Open book", "Guess your identity 50 times.", 50, "gold"),
  moment("liar-first", "liar", "fooledRoom", "Straight face", "Fool the whole room.", 1, "bronze"),
  moment("liar-silver", "liar", "fooledRoom", "Silver tongue", "Fool the room 5 times.", 5, "silver"),
  moment("liar-gold", "liar", "fooledRoom", "Nobody suspects a thing", "Fool the room 20 times.", 20, "gold"),
  moment("rpg-local", "rpg", "wonLocal", "Local hero", "Play a one-screen game to its winner.", 1, "bronze"),
  moment("rpg-local-5", "rpg", "wonLocal", "House regular", "Play 5 one-screen games to their winner.", 5, "silver"),
  moment("rpg-local-15", "rpg", "wonLocal", "High roller", "Play 15 one-screen games to their winner.", 15, "gold"),
  moment("bj-first-21", "blackjack", "hit21", "Twenty-one", "Hit 21.", 1, "bronze"),
  moment("bj-21", "blackjack", "hit21", "House edge", "Hit 21 ten times.", 10, "silver"),
  moment("bj-21-50", "blackjack", "hit21", "Asked to leave", "Hit 21 fifty times.", 50, "gold"),
  moment("draw-first", "drawit", "guessed", "They got it", "Get a drawing guessed.", 1, "bronze"),
  moment("draw-picasso", "drawit", "guessed", "Picasso", "Get 25 drawings guessed.", 25, "silver"),
  moment("draw-gallery", "drawit", "guessed", "Own exhibition", "Get 100 drawings guessed.", 100, "gold"),
  moment("feud-clear", "feud", "cleared", "Full board", "Clear a Feud board.", 1, "bronze"),
  moment("feud-sweep", "feud", "sweep", "Survey says", "Clear a Feud board without a strike.", 1, "silver"),
  moment("feud-sweep-10", "feud", "sweep", "Ask everyone", "Clear 10 Feud boards without a strike.", 10, "gold"),
];

const othersOf = (gameType: string) => EARNABLE.filter((a) => a.gameType === gameType);
/** The one platinum of a game: all of its other trophies. */
const platinum = (id: string, gameType: string, label: string, name: string): AchievementDef => ({
  id,
  label,
  description: `Earn every other ${name} trophy.`,
  goal: othersOf(gameType).length,
  tier: "platinum",
  gameType,
  step: () => null,
});
const PLATINUMS: readonly AchievementDef[] = [
  platinum("gridiron-platinum", "gridiron", "First ballot", "Gridiron GM"),
  platinum("tide-platinum", "tidewater", "The whole tide", "Tidewater"),
  platinum("kw-platinum", "kithward", "Keeper of the light", "Kithward"),
  platinum("up-platinum", "upcycle", "The whole scrapyard", "UPCYCLE"),
  platinum("jeo-platinum", "jeopardy", "In the form of a platinum", "Jeopardy"),
  platinum("head-platinum", "headbands", "I know exactly who I am", "Headbands"),
  platinum("liar-platinum", "liar", "The perfect lie", "LIAR"),
  platinum("rpg-platinum", "rpg", "The whole pot", "Rock Paper Gamble"),
  platinum("bj-platinum", "blackjack", "Broke the bank", "Blackjack"),
  platinum("draw-platinum", "drawit", "Old master", "Draw It"),
  platinum("feud-platinum", "feud", "Number one answer", "Survey Feud"),
];
/** Zuno's own gold, for the first platinum anywhere. */
const FIRST_PLATINUM: AchievementDef = { id: "first-platinum", label: "Shelf of its own", description: "Earn a platinum trophy in any game.", goal: 1, tier: "gold", step: () => null };

export const GAME_ACHIEVEMENTS: readonly AchievementDef[] = [...EARNABLE, ...PLATINUMS];
const ALL_BUT_ONE: readonly AchievementDef[] = [...GENERAL_ACHIEVEMENTS, FIRST_PLATINUM, ...GAME_ACHIEVEMENTS];
/** The last one there is. Its goal grows with every trophy that is added. */
export const GOD: AchievementDef = { id: "zuno-god", label: "God of Zuno", description: "Earn every other trophy in Zuno.", goal: ALL_BUT_ONE.length, tier: "god", step: () => null };
export const ACHIEVEMENTS: readonly AchievementDef[] = [GOD, ...ALL_BUT_ONE];

/** The trophies that follow from others: platinums, the one for having a platinum, and last the one for having them all. Changes `map`, returns what that unlocked. */
function settle(map: ProgressMap, now: number): AchievementDef[] {
  const out: AchievementDef[] = [];
  const set = (def: AchievementDef, count: number) => {
    if (map[def.id]?.at || count === (map[def.id]?.count ?? 0)) return;
    map[def.id] = count >= def.goal ? { count: def.goal, at: now } : { count };
    if (count >= def.goal) out.push(def);
  };
  for (const p of PLATINUMS) set(p, othersOf(p.gameType!).filter((a) => map[a.id]?.at).length);
  set(FIRST_PLATINUM, PLATINUMS.some((p) => map[p.id]?.at) ? 1 : 0);
  set(GOD, ALL_BUT_ONE.filter((a) => map[a.id]?.at).length);
  return out;
}

export type ProgressMap = Record<string, Progress>;

const VALID_ID = /^[a-z0-9-]{1,24}$/;
const MAX_COUNT = 1000; // matches database.rules.json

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

/** Trophies the admin gave (profile.ts): on the shelf and announced, each in its turn, along with any they complete. */
export function receiveTrophies(ids: readonly string[]) {
  const now = Date.now(), next = { ...progress };
  const got = ACHIEVEMENTS.filter((def) => ids.includes(def.id) && !next[def.id]?.at);
  if (!got.length) return;
  for (const def of got) next[def.id] = { ...next[def.id], count: def.goal, at: now };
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
