/** Which throw a quarterback makes. He reads what is around him and picks one; the ball and the hands around it decide how it turns out. */
import type { ThrowHow } from "../log/playlog";

export interface ThrowSituation {
  /** Metres to the nearest free rusher. */
  gap: number;
  /** How fast he is moving, m/s. */
  moving: number;
  /** The man in his passing lane: how far ahead, and how far to his throwing side (negative is the other side). */
  lane: { ahead: number; side: number } | null;
  /** 0 to 1. */
  awr: number;
  agi: number;
  arm: number;
  /** Yards the ball has to go. */
  yards: number;
  wet: number;
}
/** What each one does to the ball. `up` and `out` move where it leaves his hand, metres; `out` is toward his throwing side. */
export const THROWS: Record<ThrowHow, { quick: number; up: number; out: number; power: number; wild: number }> = {
  pocket: { quick: 1, up: 0, out: 0, power: 1, wild: 1 },
  pressure: { quick: 0.86, up: 0, out: 0, power: 0.98, wild: 1.04 },
  run: { quick: 0.95, up: 0, out: 0.1, power: 1, wild: 1 },
  sidearm: { quick: 0.78, up: -0.62, out: 0.5, power: 0.95, wild: 1.3 },
  jump: { quick: 0.92, up: 0.05, out: 0, power: 0.9, wild: 1.34 },
  dive: { quick: 0.5, up: -0.5, out: 0.25, power: 0.74, wild: 1.95 },
};
/** The best can do the hard ones nearly as well as the easy ones. */
export const wildness = (how: ThrowHow, skill: number): number => 1 + (THROWS[how].wild - 1) * (1.25 - 0.85 * skill);
export const throwSkill = (s: Pick<ThrowSituation, "awr" | "agi" | "arm">): number => 0.4 * s.agi + 0.35 * s.arm + 0.25 * s.awr;

/** The throw for this moment. `roll` is called only when there is something to decide. */
export function chooseThrow(s: ThrowSituation, roll: () => number): ThrowHow {
  const skill = throwSkill(s);
  if (s.lane && s.lane.ahead > 0.5 && s.lane.ahead < 3.2 && s.yards < 26) {
    // Somebody's hands are where the ball has to go. Seeing it is half of it.
    if (roll() < 0.2 + 0.65 * skill * (1 - 0.3 * s.wet)) {
      const round = s.lane.side < 0.22 && s.yards < 18;
      const over = s.lane.ahead > 0.9 && s.moving < 4.5;
      if (round && (!over || roll() < 0.62)) return "sidearm";
      if (over) return "jump";
    }
  }
  if (s.moving > 2.6) return "run";
  return s.gap < 1.8 ? "pressure" : "pocket";
}
/** Hit already, or about to be: does he fling it anyway? The clever ones know when it is there, and the foolish ones do it regardless. */
export function flingsIt(s: Pick<ThrowSituation, "awr" | "agi" | "arm">, open: number, down: number, roll: () => number): boolean {
  const nerve = 0.16 + 0.34 * throwSkill(s) + (down >= 3 ? 0.1 : 0);
  const sees = open > 1.6 ? 1 : open > 0.7 ? 0.5 : 0.55 * (1 - s.awr);
  return roll() < nerve * sees;
}
