/** The power meter while a throw is being loaded: it changes dozens of times a second, so only the meter itself hears of it. */
import type { LiveState } from "../sim/play/manual";

export type MeterNow = Pick<LiveState, "power" | "gold">;
let now: MeterNow = { power: 0, gold: 0 };
const heard = new Set<() => void>();
export const meterNow = (): MeterNow => now;
export const hearMeter = (f: () => void) => { heard.add(f); return () => void heard.delete(f); };
export function setMeter(x: MeterNow) { if (x.power === now.power && x.gold === now.gold) return; now = { power: x.power, gold: x.gold }; heard.forEach((f) => f()); }
/** Everything else about the state, as one word: when it is the same there is nothing for the rest of the screen to draw again. */
export const restOf = (s: LiveState): string => JSON.stringify({ ...s, power: s.power > 0, gold: 0 });
