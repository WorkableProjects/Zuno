/**
 * The passing meter. It fills for as long as a receiver's button is down: the first third is a lob, the second a touch pass, the
 * last a bullet, and each has a gold band in its middle. Let go in the gold and the ball goes where it is meant to; beside it the
 * miss is small and always the same way: early is short, late is long. Held past the end he lets it fly before he wants to.
 */
import { clamp } from "../math";

export const FILL = 0.6, THIRD = 1 / 3, FULL = 1.12;
export const GOLD = [THIRD * 0.5, THIRD * 1.5, THIRD * 2.5] as const;
export const PASSES = ["Lob", "Touch", "Bullet"] as const;
export type Timing = "Perfect" | "Early" | "Late" | "Forced";
/** What letting go at `m` of the meter is worth, with a band `gold` wide to either side. `off` runs from -1, short, to 1, long. */
export function judge(m: number, gold: number): { pass: 0 | 1 | 2; timing: Timing; off: number } {
  const pass = (m < THIRD ? 0 : m < 2 * THIRD ? 1 : 2) as 0 | 1 | 2, by = m - GOLD[pass];
  if (m >= FULL - 0.001) return { pass: 2, timing: "Forced", off: 1 };
  if (Math.abs(by) <= gold) return { pass, timing: "Perfect", off: 0 };
  return { pass, timing: by < 0 ? "Early" : "Late", off: clamp((Math.abs(by) - gold) / (THIRD / 2 - gold), 0, 1) * Math.sign(by) };
}
