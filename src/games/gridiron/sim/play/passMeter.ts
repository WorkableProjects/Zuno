/**
 * The passing meter: how hard he throws, and nothing else. A tap is a lob, up and over people. The longer the button is down the
 * flatter and harder it comes, and held it is a bullet. The passer always puts it as well as he can; no length of press makes him
 * miss. Letting a bullet go in the gold makes it a perfect one. Held past the end, it simply goes.
 */
import { clamp } from "../math";

export const FILL = 0.55, FULL = 1;
/** Shorter than this is a tap, a fifth of a second. From FIRM on it is a bullet. */
export const TAP = 0.36, FIRM = 0.7;
/** The middle of the gold. */
export const GOLD = 0.86;
export const PASSES = ["Lob", "Touch pass", "Bullet"] as const;
export type Throw = (typeof PASSES)[number] | "Perfect bullet";
/** What letting go at `m` of the meter asks for, with a gold band `gold` wide to either side. `power` is 0 for a lob to 1 for all he has. */
export function judge(m: number, gold: number): { pass: 0 | 1 | 2; power: number; said: Throw } {
  const pass = (m < TAP ? 0 : m < FIRM ? 1 : 2) as 0 | 1 | 2, power = pass === 0 ? 0 : clamp((m - TAP) / (GOLD - TAP), 0.05, 1);
  return { pass, power, said: pass === 2 && Math.abs(m - GOLD) <= gold ? "Perfect bullet" : PASSES[pass] };
}
