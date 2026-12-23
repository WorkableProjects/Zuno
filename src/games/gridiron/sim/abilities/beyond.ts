/**
 * Ratings past 99. The scale from 40 to 99 covers every ordinary player; beyond it there is no ceiling, and every point
 * is worth several ordinary ones. Plain arithmetic only, so plays replay exactly.
 */
import type { AttrKey } from "../../gmTypes";
import { LOWER_IS_BETTER } from "./effects";
import type { EffectKey } from "./types";

/** What one point past 99 does, as a share of the number it changes. */
const EACH: Partial<Record<AttrKey, Partial<Record<EffectKey, number>>>> = {
  spd: { topSpeed: 0.011, accel: 0.01 }, agi: { cutLoss: 0.03, accel: 0.012, balanceRecover: 0.02 }, str: { push: 0.018, anchor: 0.02, balance: 0.02 },
  awr: { reaction: 0.03, vision: 0.02, biteOnFakes: 0.035, stuntPickup: 0.02 }, cat: { catchGrip: 0.03, catchTiming: 0.03, catchContact: 0.025 }, rte: { cutLoss: 0.03, hideCatch: 0.025 },
  thp: { armSpeed: 0.012, release: 0.015 }, tas: { aimShort: 0.04, aimPressure: 0.02 }, tam: { aimMedium: 0.04, aimPressure: 0.02 }, tad: { aimDeep: 0.045, aimMoving: 0.02 },
  rbk: { push: 0.02, handSpeed: 0.02 }, pbk: { anchor: 0.025, handSpeed: 0.02 }, prs: { firstStep: 0.02, handSpeed: 0.025, push: 0.012 }, tak: { grip: 0.03, hitForce: 0.018 },
  mcv: { reaction: 0.025, accel: 0.008 }, zcv: { reaction: 0.025, vision: 0.02 }, bcv: { balance: 0.022, ballSecurity: 0.03, vision: 0.015 }, kpw: { kickPower: 0.012 }, kac: { kickAim: 0.045 },
};
/** The first forty points count in full. After that each still helps, a little less than the one before, without end. */
export const past99 = (r: number): number => { const o = r - 99; return o <= 0 ? 0 : o <= 40 ? o : 2 * Math.sqrt(40 * o) - 40; };
/** A rating as the quick simulation weighs it: a point past 99 counts for three. */
export const felt = (r: number): number => (r <= 99 ? r : 99 + 3 * past99(r));

export function beyond(attrs: Partial<Record<AttrKey, number>>, fx: Record<EffectKey, number>): Record<EffectKey, number> {
  for (const k in EACH) {
    const o = past99(attrs[k as AttrKey] ?? 0);
    if (!o) continue;
    const per = EACH[k as AttrKey]!;
    for (const e in per) {
      const by = 1 + per[e as EffectKey]! * o;
      fx[e as EffectKey] = LOWER_IS_BETTER.has(e as EffectKey) ? fx[e as EffectKey] / by : fx[e as EffectKey] * by;
    }
  }
  return fx;
}
/** "+12% top speed" for the sheet that shows what a rating past 99 is worth. */
const WORDS: Partial<Record<EffectKey, string>> = { topSpeed: "top speed", cutLoss: "sharper cuts", push: "push", anchor: "anchor", reaction: "quicker reads", catchGrip: "hands", armSpeed: "arm speed", aimShort: "short accuracy", aimMedium: "medium accuracy", aimDeep: "deep accuracy", firstStep: "first step", grip: "tackle grip", balance: "balance", kickPower: "leg", kickAim: "kick accuracy" };
export function beyondText(k: AttrKey, value: number): string | null {
  const o = past99(value);
  const first = Object.entries(EACH[k] ?? {}).find(([e]) => WORDS[e as EffectKey]);
  return o && first ? `+${Math.round(first[1]! * o * 100)}% ${WORDS[first[0] as EffectKey]}` : null;
}
