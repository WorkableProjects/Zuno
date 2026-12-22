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
const isTrick = (p: PastCall) => p.trick ?? TRICK_CATALOG.some((t) => t.id === p.id || t.call.concept === p.concept);
export const tricksUsed = (past: readonly PastCall[]) => past.filter(isTrick).length;

export function trickSetup(play: Pick<OffPlayDef, "id" | "trick">, past: readonly PastCall[], s: TrickSit): TrickSetup {
  const used = tricksUsed(past);
  const out = (level: number, text: string, ready = level >= 1): TrickSetup => ({ ready, level: Math.max(0, Math.min(1, level)), text });
  if (used >= MAX_TRICKS) return out(0, `You have run ${used} trick plays today. They are waiting for another.`);
  if (past.some((p) => p.id === play.id)) return out(0.2, "They have seen this one today.", false);
  // Built from runs or passes the defense has already had to respect.
  const shown = (list: PastCall[], need: number, avg: number, what: string) => {
    const good = list.length ? list.reduce((a, p) => a + p.yards, 0) / list.length : 0;
    if (list.length < need) return out((list.length / need) * 0.9, `${list.length} of ${need} ${what} so far.`);
    return good >= avg ? out(1, `${list.length} ${what} for ${good.toFixed(1)} yards each. They have to respect it.`) : out(0.7, `Your ${what} are only getting ${good.toFixed(1)} yards each.`);
  };
  const runs = past.filter((p) => p.type === "run" && !isTrick(p));
  const outside = past.filter((p) => p.type === "run" && OUTSIDE.includes(p.concept));
  const quick = past.filter((p) => p.type === "short" || p.type === "screen");
  const passes = past.filter((p) => !["run", "kneel", "spike"].includes(p.type));
  const late = s.quarter === 2 || s.quarter >= 4;
  if (play.id === "last-gasp-laterals") return late && s.clock <= 10 && s.ballOn < 70 && (s.quarter < 4 || s.diff < 0) ? out(1, "No time for anything else.") : out(0.1, "Save it for the last play.");
  if (play.id === "double-reverse") {
    const rev = past.find((p) => p.id === "reverse" || p.concept === "Reverse");
    return rev && rev.yards >= 4 ? out(1, `The reverse got ${rev.yards} yards. They will jump it now.`) : out(rev ? 0.5 : 0.1, rev ? "The reverse didn't fool them." : "Run the plain reverse first.");
  }
  if (play.id === "jet-sweep" || play.id === "jet-touch-pass") return out(1, "Works any time. It stretches the edge.");
  if (play.id === "hidden-handoff" && s.dist > 3) return out(0.3, "Needs a pile of bodies. Wait for short yardage.");
  switch (play.trick?.copies) {
    case "run": return shown(runs, 4, 3.5, "runs");
    case "outside run": return shown(outside, 2, 3.5, "outside runs");
    case "quick pass": return shown(quick, 3, 4, "quick passes");
    case "pass": return s.dist >= 7 ? shown(passes, 4, 4, "passes") : out(0.4, "Better when they expect a pass.");
    case "punt": return s.down === 4 && s.dist <= 3 && s.ballOn >= 35 ? out(1, "They are setting up a return.") : out(0.1, "Fourth and short, once they expect a punt.");
    case "field goal": return s.down === 4 && s.dist <= 6 && s.ballOn >= 65 ? out(1, "They expect the kick.") : out(0.1, "Fourth down, inside field goal range.");
    case "spike": return late && s.clock <= 60 && s.ballOn >= 70 && s.diff <= 0 ? out(1, "They think you are stopping the clock.") : out(0.1, "Final minute, clock running, near the end zone.");
    default: return out(0.5, play.trick?.setup ?? "Best when the defense has settled into a habit.", true);
  }
}

/** A trick play's call, going right (1) or left (-1). */
export const trickCall = (p: OffPlayDef, side: -1 | 1): OffCallEx => (side === (p.call.plan?.side ?? 1) ? { ...p.call, side } : { ...p.call, side, plan: flip(p.call.plan!) });

/**
 * The coordinator's chance to call a trick. Null almost always: the setup has to be there, it never repeats one, and it
 * stops at three. Draws from `r` only when something is ready, so other calls stay the same for a seed.
 */
export function aiTrick(r: Rng, s: TrickSit, past: readonly PastCall[], aggression = 50): OffCallEx | null {
  if (tricksUsed(past) >= MAX_TRICKS) return null;
  const ready = TRICK_CATALOG.filter((p) => p.id !== "jet-touch-pass" && trickSetup(p, past, s).ready && (s.ballOn > 15 || p.id === "last-gasp-laterals"));
  if (!ready.length) return null;
  const forced = ready.find((p) => p.id === "last-gasp-laterals");
  if (forced) return trickCall(forced, r() < 0.5 ? -1 : 1);
  // Good field position to gamble from, and a coach who likes to.
  const chance = (0.015 + 0.0005 * aggression) * (s.ballOn >= 40 && s.ballOn <= 75 ? 1.5 : 1) * (s.quarter >= 4 && s.diff > 8 ? 0.2 : 1);
  if (r() >= chance) return null;
  return trickCall(ready[Math.floor(r() * ready.length)], r() < 0.5 ? -1 : 1);
}
