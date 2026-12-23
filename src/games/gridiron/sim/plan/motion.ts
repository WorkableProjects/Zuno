/** When men move before the snap, and how fast. The engine, the card art and the editor all read their timing from here. */
import type { Motion, PlayPlan, Pt } from "./types";

const YARD = 0.9144;
/** A second to be set is the rule for everyone who is not still moving at the snap. */
export const SET = 1;
export const MAX_SET = 5;
/** Yards a second. */
export function motionSpeed(m: Motion): number {
  const base = (m.kind === "jet" || m.kind === "orbit" ? 5.4 : 3.6) / YARD;
  return base * (m.pace === "easy" ? 0.66 : m.pace === "fast" ? 1.3 : 1);
}
export interface MotionTime {
  /** Seconds before the snap at which he leaves and at which he is done. */
  start: number;
  end: number;
}
export function motionTime(m: Motion, at: Pt): MotionTime {
  let yards = 0;
  let from = at;
  for (const p of m.path) {
    yards += Math.sqrt((p.x - from.x) ** 2 + (p.y - from.y) ** 2);
    from = p;
  }
  const end = m.live ? 0 : Math.min(MAX_SET, Math.max(SET, m.set ?? SET));
  return { start: end + yards / motionSpeed(m), end };
}
/** Everyone who moves before the snap, first to leave first. */
export function movers(plan: PlayPlan): Array<MotionTime & { who: number; live: boolean }> {
  return plan.players.flatMap((p, who) => (p.motion?.path.length ? [{ who, live: !!p.motion.live, ...motionTime(p.motion, p.at) }] : [])).sort((a, b) => b.start - a.start || a.who - b.who);
}
/** How long the offense stands over the ball for all of it. */
export const preSnap = (plan: PlayPlan): number => movers(plan).reduce((n, m) => Math.max(n, m.start), 0);
