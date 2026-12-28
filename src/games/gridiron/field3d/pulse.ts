/**
 * One moment, felt everywhere. The simulation says what happened; this says what it is worth, and from here the stands, both benches,
 * the camera, its focus and the grass all hear about it at the same instant. Anything new the players or the officials can do gets one line here.
 */
import type { PlayLogEvent } from "../sim/log/playlog";

export interface Pulse {
  /** Whose moment it is, as an index into the twenty-two. */
  who: number;
  /** How much of a moment it is, 0 to 1. */
  worth: number;
  /** For the man who did it, or against him. */
  good: boolean;
  /** A shove to the camera, 0 to 1. */
  knock: number;
  /** Seconds the lens stays on him. */
  hold: number;
  /** He comes down on the grass this many seconds later, this hard. */
  lands?: [after: number, hard: number];
}
/** What a move is worth when it comes off: the ones nobody believes until the replay are worth the most. */
const MOVES: Partial<Record<string, Omit<Pulse, "who" | "good">>> = {
  flip: { worth: 0.95, knock: 0.1, hold: 1.5, lands: [0.7, 0.6] }, helicopter: { worth: 1, knock: 0.35, hold: 1.5, lands: [0.72, 0.85] },
  jumpthrow: { worth: 0.7, knock: 0.05, hold: 0.9 }, divethrow: { worth: 0.9, knock: 0.12, hold: 1.2, lands: [0.5, 0.8] }, nolook: { worth: 0.75, knock: 0, hold: 0.9 }, sidearm: { worth: 0.45, knock: 0, hold: 0.5 },
  hurdle: { worth: 0.82, knock: 0.12, hold: 1.1, lands: [0.84, 0.35] }, leap: { worth: 0.7, knock: 0.12, hold: 0.9, lands: [0.7, 0.7] }, vault: { worth: 0.35, knock: 0, hold: 0.5 },
  onehand: { worth: 0.9, knock: 0.08, hold: 1.4 }, divecatch: { worth: 0.85, knock: 0.1, hold: 1.4, lands: [0.6, 0.8] }, jumpcatch: { worth: 0.7, knock: 0.05, hold: 1.1 }, toetap: { worth: 0.8, knock: 0, hold: 1.4 }, backshoulder: { worth: 0.5, knock: 0, hold: 0.8 }, shoestring: { worth: 0.55, knock: 0, hold: 0.9 },
  spin: { worth: 0.5, knock: 0, hold: 0.5 }, juke: { worth: 0.45, knock: 0, hold: 0.5 }, jumpcut: { worth: 0.5, knock: 0, hold: 0.5 }, stiffarm: { worth: 0.5, knock: 0.08, hold: 0.6 }, truck: { worth: 0.7, knock: 0.3, hold: 0.7 },
  dive: { worth: 0.4, knock: 0.05, hold: 0.8, lands: [0.62, 0.75] }, pylon: { worth: 0.75, knock: 0.05, hold: 1.2, lands: [0.62, 0.75] }, divetackle: { worth: 0.35, knock: 0, hold: 0, lands: [0.6, 0.7] }, leapswat: { worth: 0.6, knock: 0, hold: 0.6 }, batdown: { worth: 0.55, knock: 0, hold: 0.5 }, punchout: { worth: 0.7, knock: 0.05, hold: 0.8 }, pancakeblock: { worth: 0.3, knock: 0.05, hold: 0 },
};
/** A dive throws up grass whether it worked or not; the rest of a move only counts when it came off. */
export function pulseOf(e: PlayLogEvent): Pulse | null {
  if (e.who === undefined) return null;
  if (e.kind === "flag") return { who: e.who, worth: 0.45, good: false, knock: 0, hold: 0 };
  if (e.kind === "interception") return { who: e.who, worth: 0.95, good: true, knock: 0.1, hold: 1.2 };
  if (e.kind === "fumble") return { who: e.who, worth: 0.75, good: false, knock: 0.1, hold: 0.8 };
  if (e.kind === "drop") return { who: e.who, worth: 0.4, good: false, knock: 0, hold: 0.8 };
  const m = e.kind === "move" && e.move ? MOVES[e.move] : undefined;
  if (!m) return null;
  // Held on the button until it was as big as it gets: everybody feels that one more.
  const big = (e.move === "hurdle" || e.move === "dive") && e.value ? Math.min(1, e.value) : 0;
  if (e.clean && big) return { who: e.who, good: true, ...m, worth: Math.min(1, m.worth + 0.35 * big), knock: m.knock + 0.3 * big, hold: m.hold + 0.4 * big, ...(m.lands ? { lands: [m.lands[0] + 0.14 * big, Math.min(1, m.lands[1] + 0.35 * big)] as [number, number] } : {}) };
  return e.clean ? { who: e.who, good: true, ...m } : m.lands ? { who: e.who, good: true, worth: 0, knock: 0, hold: 0, lands: m.lands } : null;
}
/** How loud the stands get for it: up for one of their own, a gasp for the others, and the other way round when it is against him. */
export const loudness = (p: Pulse, home: boolean, neutral: boolean): number => (p.worth <= 0 ? 0 : neutral || home === p.good ? 0.3 + 0.62 * p.worth : 0.18 + 0.2 * p.worth);
