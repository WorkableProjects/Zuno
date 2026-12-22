/** When a trick play has been earned. The picker shows it, and the AI may only call one when it has. */
import { TRICK_CATALOG, type OffCallEx, type OffPlayDef } from "../gmPlayCatalog";
import type { Rng } from "../gmRandom";
import type { OffCall } from "../gmTypes";
import { flip } from "../sim/plan/build";

/** One offensive snap from this game, oldest first. */
export interface PastCall {
  type: OffCall["type"];
  concept: string;
  yards: number;
  /** Built-in or custom id, when known. */
  id?: string;
  /** False when it was not a trick or not known to be one. */
  trick?: boolean;
}
export interface TrickSit {
  down: number;
  dist: number;
  ballOn: number;
  quarter: number;
  clock: number;
  /** The offense's lead, negative when trailing. */
  diff: number;
}
export interface TrickSetup {
  ready: boolean;
  /** 0 to 1: how much of the setup is done. */
  level: number;
  text: string;
}

export const MAX_TRICKS = 3;
const OUTSIDE = ["Outside Zone", "Toss", "Jet Sweep", "End Around", "Reverse"];
const TRICK_IDS = new Set(TRICK_CATALOG.map((t) => t.id));
const TRICK_CONCEPTS = new Set(TRICK_CATALOG.map((t) => t.call.concept));
const isTrick = (p: PastCall) => p.trick ?? ((p.id !== undefined && TRICK_IDS.has(p.id)) || TRICK_CONCEPTS.has(p.concept));
export const tricksUsed = (past: readonly PastCall[]) => past.filter(isTrick).length;

interface Shown { n: number; yards: number }
/** Everything the setups ask about the calls so far, added up one call at a time. */
export interface PastTally { tricks: number; ids: Set<string>; runs: Shown; outside: Shown; quick: Shown; passes: Shown; /** Yards of the first reverse. */ reverse: number | null }
export const emptyTally = (): PastTally => ({ tricks: 0, ids: new Set(), runs: { n: 0, yards: 0 }, outside: { n: 0, yards: 0 }, quick: { n: 0, yards: 0 }, passes: { n: 0, yards: 0 }, reverse: null });
export function addPast(t: PastTally, p: PastCall): void {
  const add = (q: Shown) => { q.n++; q.yards += p.yards; };
  const trick = isTrick(p);
  if (trick) t.tricks++;
  if (p.id !== undefined) t.ids.add(p.id);
  if (p.type === "run") {
    if (!trick) add(t.runs);
    if (OUTSIDE.includes(p.concept)) add(t.outside);
  } else if (p.type !== "kneel" && p.type !== "spike") add(t.passes);
  if (p.type === "short" || p.type === "screen") add(t.quick);
  if (t.reverse === null && (p.id === "reverse" || p.concept === "Reverse")) t.reverse = p.yards;
}
function tallyOf(past: readonly PastCall[] | PastTally): PastTally {
  if ("tricks" in past) return past;
  const t = emptyTally();
  for (const p of past) addPast(t, p);
  return t;
}

export function trickSetup(play: Pick<OffPlayDef, "id" | "trick">, calls: readonly PastCall[] | PastTally, s: TrickSit): TrickSetup {
  const past = tallyOf(calls);
  const used = past.tricks;
  const out = (level: number, text: string, ready = level >= 1): TrickSetup => ({ ready, level: Math.max(0, Math.min(1, level)), text });
  if (used >= MAX_TRICKS) return out(0, `You have run ${used} trick plays today. They are waiting for another.`);
  if (past.ids.has(play.id)) return out(0.2, "They have seen this one today.", false);
  // Built from runs or passes the defense has already had to respect.
  const shown = ({ n, yards }: Shown, need: number, avg: number, what: string) => {
    const good = n ? yards / n : 0;
    if (n < need) return out((n / need) * 0.9, `${n} of ${need} ${what} so far.`);
    return good >= avg ? out(1, `${n} ${what} for ${good.toFixed(1)} yards each. They have to respect it.`) : out(0.7, `Your ${what} are only getting ${good.toFixed(1)} yards each.`);
  };
  const late = s.quarter === 2 || s.quarter >= 4;
  if (play.id === "last-gasp-laterals") return late && s.clock <= 10 && s.ballOn < 70 && (s.quarter < 4 || s.diff < 0) ? out(1, "No time for anything else.") : out(0.1, "Save it for the last play.");
  if (play.id === "double-reverse") {
    const rev = past.reverse;
    return rev !== null && rev >= 4 ? out(1, `The reverse got ${rev} yards. They will jump it now.`) : out(rev !== null ? 0.5 : 0.1, rev !== null ? "The reverse didn't fool them." : "Run the plain reverse first.");
  }
  if (play.id === "jet-sweep" || play.id === "jet-touch-pass") return out(1, "Works any time. It stretches the edge.");
  if (play.id === "hidden-handoff" && s.dist > 3) return out(0.3, "Needs a pile of bodies. Wait for short yardage.");
  switch (play.trick?.copies) {
    case "run": return shown(past.runs, 4, 3.5, "runs");
    case "outside run": return shown(past.outside, 2, 3.5, "outside runs");
    case "quick pass": return shown(past.quick, 3, 4, "quick passes");
    case "pass": return s.dist >= 7 ? shown(past.passes, 4, 4, "passes") : out(0.4, "Better when they expect a pass.");
    case "punt": return s.down === 4 && s.dist <= 3 && s.ballOn >= 35 ? out(1, "They are setting up a return.") : out(0.1, "Fourth and short, once they expect a punt.");
    case "field goal": return s.down === 4 && s.dist <= 6 && s.ballOn >= 65 ? out(1, "They expect the kick.") : out(0.1, "Fourth down, inside field goal range.");
    case "spike": return late && s.clock <= 60 && s.ballOn >= 70 && s.diff <= 0 ? out(1, "They think you are stopping the clock.") : out(0.1, "Final minute, clock running, near the end zone.");
    case "kneel": return late && s.clock <= 40 && s.ballOn >= 20 && s.ballOn <= 75 ? out(1, "They think you are happy to run it out.") : out(0.1, "The last seconds of a half, when a kneel makes sense.");
    default: return out(0.5, play.trick?.setup ?? "Best when the defense has settled into a habit.", true);
  }
}

/** A trick play's call, going right (1) or left (-1). */
export const trickCall = (p: OffPlayDef, side: -1 | 1): OffCallEx => (side === (p.call.plan?.side ?? 1) ? { ...p.call, side } : { ...p.call, side, plan: flip(p.call.plan!) });

const LAST_GASP = TRICK_CATALOG.find((p) => p.id === "last-gasp-laterals");
/** What a coordinator may pick from, with the one that is nearly always ready in front. */
const AI_TRICKS = TRICK_CATALOG.filter((p) => p.id !== "jet-touch-pass" && p !== LAST_GASP).sort((a, b) => Number(b.id === "jet-sweep") - Number(a.id === "jet-sweep"));

/**
 * The coordinator's chance to call a trick. Null almost always: the setup has to be there, it never repeats one, and it
 * stops at three. Draws from `r` only when something is ready, so other calls stay the same for a seed.
 */
export function aiTrick(r: Rng, s: TrickSit, calls: readonly PastCall[] | PastTally, aggression = 50): OffCallEx | null {
  const past = tallyOf(calls);
  if (past.tricks >= MAX_TRICKS) return null;
  const isReady = (p: OffPlayDef) => (s.ballOn > 15 || p === LAST_GASP) && trickSetup(p, past, s).ready;
  if (LAST_GASP && isReady(LAST_GASP)) return trickCall(LAST_GASP, r() < 0.5 ? -1 : 1);
  // One ready play is enough to roll for; the whole list only matters when the roll comes up.
  if (!AI_TRICKS.some(isReady)) return null;
  // Good field position to gamble from, and a coach who likes to.
  const chance = (0.015 + 0.0005 * aggression) * (s.ballOn >= 40 && s.ballOn <= 75 ? 1.5 : 1) * (s.quarter >= 4 && s.diff > 8 ? 0.2 : 1);
  if (r() >= chance) return null;
  const ready = TRICK_CATALOG.filter((p) => p.id !== "jet-touch-pass" && isReady(p));
  return trickCall(ready[Math.floor(r() * ready.length)], r() < 0.5 ? -1 : 1);
}
