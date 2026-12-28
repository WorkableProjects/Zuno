/**
 * Momentum: which way the game is leaning, -100 to 100, up for the home side. Big plays push it, every play lets a little of it
 * go, and halftime takes half. The side that has it plays a shade better, never enough to decide a game by itself.
 */
import type { PlayRecord } from "./gmEngine";
import type { Impact } from "./sim/log/impacts";

const clamp = (v: number) => Math.max(-100, Math.min(100, v));
/** What a play was worth to the offense: negative for the defense. */
export function pushOf(r: PlayRecord): number {
  const o = r.spec.outcome, sp = r.spec.special;
  if (o.kind === "penalty") return o.penalty?.offset || o.penalty?.waved ? 0 : o.penalty?.on === "off" ? -4 : 4;
  if (o.defTouchdown) return -40;
  if (o.touchdown) return 26;
  if (o.kind === "interception") return -26;
  if (o.kind === "fumble" && o.recoveredByDefense) return -26;
  if (sp === "fg") return o.good ? 8 : -14;
  if (sp) return (o.returnYards ?? 0) >= 40 ? -14 : 0;
  if (o.safety || o.kind === "safety") return -30;
  if (o.turnoverOnDowns) return -24;
  if (o.kind === "sack") return r.down === 3 ? -15 : -11;
  if (o.yards >= 20) return 14 + Math.min(8, (o.yards - 20) / 5);
  if (o.firstDown) return r.down >= 3 ? 9 : 4;
  if (r.down === 3) return -8;
  return o.yards <= -2 ? -5 : 0;
}
/** Where it stands after a play. `quarter` is the one the play was run in. */
export function swing(now: number, r: PlayRecord, quarter = r.quarter): number {
  const kept = now * (quarter === 2 && r.after?.quarter === 3 ? 0.5 : 0.94);
  return clamp(kept + pushOf(r) * (r.poss === 0 ? 1 : -1));
}
/** A hit everybody felt moves it as well: for whoever won it. */
export const jolted = (now: number, x: Impact, offense: 0 | 1): number => clamp(now + 9 * Math.max(0, x.power - 0.45) * ((x.who < 11) === (offense === 0) ? 1 : -1));
/** What it is worth to a side: at most two in a hundred. */
export const carried = (momentum: number | undefined, side: 0 | 1): number => 1 + (0.02 * (momentum ?? 0) * (side === 0 ? 1 : -1)) / 100;
export const holdsIt = (m: number): { side: 0 | 1; level: number } | null => (Math.abs(m) < 22 ? null : { side: m > 0 ? 0 : 1, level: Math.abs(m) / 100 });
