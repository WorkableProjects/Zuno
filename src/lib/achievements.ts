/**
 * Achievements: a small event bus that games and screens emit into, and listeners that
 * turn events into progress. Emitting never blocks gameplay: work is queued to a microtask
 * and nothing here can throw into the caller.
 *
 * Progress lives in localStorage so it works signed out; when signed in it is also merged
 * into profiles/{uid}/achievements (highest count wins), see profile.ts.
 * Achievement ids that reward a cosmetic use the cosmetic's id (see cosmetics.ts).
 */

export type GameEvent =
  | { type: "gameStarted"; gameType: string; online: boolean }
  | { type: "roomHosted"; gameType: string }
  | { type: "builderOpened" }
  | { type: "themeChanged"; theme: string }
  | { type: "profileCreated" }
  /** 5.0: an in-game moment, e.g. reportEvent("tidewater", "mythicCaught"). */
  | { type: "gameMoment"; gameType: string; moment: string; value?: number };

export type Rarity = "common" | "rare" | "epic" | "legendary";

export const RARITY_LABEL: Record<Rarity, string> = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };

export interface AchievementDef {
  id: string;
  label: string;
  description: string;
  /** Count needed to unlock. */
  goal: number;
  /** How rare it is: shown as a chip (text + colour) and in toasts. */
  rarity: Rarity;
  /** Game it belongs to; omitted for general achievements. */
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

const GAME_TYPES = ["jeopardy", "headbands", "liar", "rpg", "blackjack", "drawit", "feud", "gridiron", "tidewater"];

const addSeen = (p: Progress, v: string) => {
  const seen = new Set(p.seen ?? []);
  seen.add(v);
  p.seen = [...seen];
  return p.seen.length;
};

const GENERAL_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: "first-game", label: "First game", description: "Start your first game.", goal: 1, rarity: "common", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "regular", label: "Regular", description: "Start 10 games.", goal: 10, rarity: "common", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  { id: "marathon", label: "Marathon", description: "Start 50 games.", goal: 50, rarity: "rare", step: (ev, p) => (ev.type === "gameStarted" ? p.count + 1 : null) },
  {
    id: "explorer",
    label: "Explorer",
    description: "Play every Zuno game at least once.",
    goal: GAME_TYPES.length,
    rarity: "rare",
    step: (ev, p) => (ev.type === "gameStarted" && GAME_TYPES.includes(ev.gameType) ? addSeen(p, ev.gameType) : null),
  },
  { id: "host", label: "Host with the most", description: "Host an online room.", goal: 1, rarity: "common", step: (ev, p) => (ev.type === "roomHosted" ? p.count + 1 : null) },
  { id: "builder", label: "Builder", description: "Open the game builder.", goal: 1, rarity: "common", step: (ev, p) => (ev.type === "builderOpened" ? p.count + 1 : null) },
  { id: "stylist", label: "Stylist", description: "Try three different themes.", goal: 3, rarity: "common", step: (ev, p) => (ev.type === "themeChanged" ? addSeen(p, ev.theme) : null) },
];

/** A per-game achievement advanced by `reportEvent(gameType, moment)`. */
const moment = (id: string, gameType: string, mom: string, label: string, description: string, goal: number, rarity: Rarity): AchievementDef => ({
  id,
  label,
  description,
  goal,
  rarity,
  gameType,
  step: (ev, p) => (ev.type === "gameMoment" && ev.gameType === gameType && ev.moment === mom ? p.count + 1 : null),
});

export const GAME_ACHIEVEMENTS: readonly AchievementDef[] = [
  moment("gridiron-td-10", "gridiron", "touchdown", "Red zone regular", "Score 10 touchdowns.", 10, "common"),
  moment("gridiron-td-50", "gridiron", "touchdown", "Touchdown machine", "Score 50 touchdowns.", 50, "rare"),
  moment("gridiron-win", "gridiron", "gameWon", "Winner winner", "Win a Gridiron game.", 1, "common"),
  moment("gridiron-win-10", "gridiron", "gameWon", "Winning streak", "Win 10 Gridiron games.", 10, "epic"),
  moment("gridiron-comeback", "gridiron", "comebackWin", "Comeback kid", "Win a game after trailing.", 1, "rare"),
  moment("gridiron-dynasty", "gridiron", "titleWon", "Dynasty", "Win 3 league titles.", 3, "legendary"),
  moment("tide-mythic", "tidewater", "mythicCaught", "Mythic angler", "Catch a mythic fish.", 1, "epic"),
  moment("tide-mythic-5", "tidewater", "mythicCaught", "Deep legend", "Catch 5 mythic fish.", 5, "legendary"),
  moment("tide-archivist", "tidewater", "archiveLegendary", "Archivist", "Archive a legendary catch.", 1, "rare"),
  moment("tide-collector", "tidewater", "collectionClaimed", "Collector", "Claim 5 collections.", 5, "rare"),
  moment("up-alley", "upcycle", "actCleared", "Out of the alley", "Clear Act 1 in UPCYCLE.", 1, "common"),
  moment("up-halfway", "upcycle", "actCleared", "Halfway up the shaft", "Clear 5 Acts in UPCYCLE.", 5, "rare"),
  moment("up-sold-top", "upcycle", "liquidated", "Sold the top", "Liquidate the UPCYCLE market before it crashes.", 1, "rare"),
  moment("up-trophy-case", "upcycle", "trophy", "Trophy case", "Earn 25 UPCYCLE trophies.", 25, "epic"),
  moment("up-universe", "upcycle", "finale", "Liquidated the universe", "Finish UPCYCLE with Universal Liquidation.", 1, "legendary"),
  moment("up-platinum", "upcycle", "platinum", "Platinum scrap", "Earn UPCYCLE's Platinum trophy.", 1, "legendary"),
  moment("jeo-sweep", "jeopardy", "boardCleared", "Clean sweep", "Clear a Jeopardy board.", 1, "common"),
  moment("jeo-sweep-5", "jeopardy", "boardCleared", "Board wipe", "Clear 5 Jeopardy boards.", 5, "rare"),
  moment("jeo-final", "jeopardy", "finalPlayed", "Final answer", "Play a Final round.", 1, "common"),
  moment("head-mind", "headbands", "guessedIdentity", "Mind reader", "Guess your identity 10 times.", 10, "rare"),
  moment("head-mind-50", "headbands", "guessedIdentity", "Open book", "Guess your identity 50 times.", 50, "epic"),
  moment("liar-silver", "liar", "fooledRoom", "Silver tongue", "Fool the room 5 times.", 5, "rare"),
  moment("rpg-local", "rpg", "wonLocal", "Local hero", "Win a local battle.", 1, "common"),
  moment("bj-21", "blackjack", "hit21", "House edge", "Hit 21 ten times.", 10, "rare"),
  moment("draw-picasso", "drawit", "guessed", "Picasso", "Get 25 drawings guessed.", 25, "rare"),
  moment("feud-sweep", "feud", "sweep", "Survey says", "Sweep a Feud board.", 1, "rare"),
];

export const ACHIEVEMENTS: readonly AchievementDef[] = [...GENERAL_ACHIEVEMENTS, ...GAME_ACHIEVEMENTS];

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

/** Keeps only well-formed entries for known achievements (input may come from the network). */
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
const listeners = new Set<() => void>();
const unlockListeners = new Set<(def: AchievementDef) => void>();
/** Called after every change so profile.ts can sync it; set by profile.ts. */
let persist: ((m: ProgressMap) => void) | null = null;

export const getProgress = (): ProgressMap => progress;
export function subscribeProgress(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
/** Fires once per achievement, the moment it unlocks. */
export function onUnlock(fn: (def: AchievementDef) => void): () => void {
  unlockListeners.add(fn);
  return () => void unlockListeners.delete(fn);
}
export function setProgressSink(fn: ((m: ProgressMap) => void) | null) {
  persist = fn;
}
/** Replaces progress with a merge of local and remote (on sign-in). */
export function adoptProgress(remote: ProgressMap) {
  progress = mergeProgress(progress, remote);
  writeLocal(progress);
  listeners.forEach((l) => l());
}

/** Pure: applies one event to a progress map. Returns the new map and the achievements it unlocked. */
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
      /* achievements are optional */
    }
  });
}

export const unlockedIds = (m: ProgressMap) => Object.keys(m).filter((id) => m[id]?.at);

/** 5.0: games call this for in-game achievements. Never throws. */
export function reportEvent(gameType: string, moment: string, value?: number): void {
  track({ type: "gameMoment", gameType, moment, value });
}
