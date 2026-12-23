/** Stoppages worth watching: a man who is hurt, and a flag the referee explains. When each part happens, and where the camera stands. */
import { clamp, mix, smooth, type V3 } from "../sim/math";
import type { Shot } from "./cameras";
import { FIELD } from "./look";
import type { Act } from "./life";

export type Ride = "walk" | "cart" | "ambulance";
export interface SceneCue {
  key: number;
  kind: "injury" | "flag";
  /** Hurt: which man of the film, and how he leaves. */
  who?: number;
  ride?: Ride;
  /** Flag: the signal, whether it ends with a first down, and the side it is against (0 offense, 1 defense). */
  signal?: Act;
  first?: boolean;
  against?: 0 | 1;
  declined?: boolean;
}
const LENGTH: Record<Ride | "flag", number> = { walk: 8.2, cart: 11, ambulance: 13.4, flag: 6 };
export const sceneLength = (c: Pick<SceneCue, "kind" | "ride">) => LENGTH[c.kind === "flag" ? "flag" : c.ride ?? "walk"];
/** How he leaves the field, by how many weeks he will miss. */
export const rideFor = (weeks: number): Ride => (weeks <= 1 ? "walk" : weeks < 8 ? "cart" : "ambulance");

/** Seconds: the help gets there, it stops beside him, he is on it, it drives off. */
export const RIDE = { cart: { come: 1.6, stop: 4.4, on: 6.6, off: 7.8 }, ambulance: { come: 1.8, stop: 5, on: 8, off: 9.6 }, walk: { come: 0, stop: 0, on: 4, off: 4.4 } } as const;

/** What the referee is doing. */
export function refereeAct(c: SceneCue, t: number): Act {
  if (t < 1) return "mic";
  if (t < 3.1) return c.signal ?? "mic";
  if (c.declined) return t < 4.9 ? "wave" : "mic";
  return t < 4.9 ? (c.first ? "first" : "point") : "mic";
}

/** `at` is where it is happening, `back` the way the vehicle comes from. */
export function sceneShot(c: SceneCue, t: number, at: { x: number; z: number }, aspect: number, back: 1 | -1 = 1): Shot {
  const open = aspect < 0.8 ? 1.4 : 1;
  const V = (x: number, y: number, z: number): V3 => [x, y, z];
  if (c.kind === "flag") {
    const u = smooth(clamp(t / 6, 0, 1));
    return { eye: V(at.x + mix(0.75, 0.3, u), 1.52, at.z + mix(3.9, 3.2, u) * open), target: V(at.x, 1.4, at.z), fov: 36 };
  }
  const r = RIDE[c.ride ?? "walk"];
  const u = smooth(clamp(t / sceneLength(c), 0, 1));
  const wide = c.ride === "walk" ? smooth(clamp((t - r.on) / 2, 0, 1)) * 0.6 : smooth(clamp((t - r.come - 0.6) / 1.4, 0, 1)) * (1 - 0.35 * smooth(clamp((t - r.stop - 0.4) / 1, 0, 1)));
  const a = Math.PI / 2 - back * mix(-0.35, 0.3, u);
  const far = mix(6.4, 14.5, wide) * open;
  const eye = V(at.x + Math.cos(a) * far, mix(1.75, 4.2, wide), at.z + Math.sin(a) * far);
  eye[2] = Math.min(eye[2], FIELD.wide + 7);
  return { eye, target: V(at.x + back * (c.ride === "walk" ? 0 : 1.9 * wide), mix(0.55, 0.9, wide), at.z), fov: 40 };
}
/** Where the referee stands to talk: behind the play, in front of the field. */
export const refereeSpot = (s: { x: number; z: number; dir: 1 | -1 } | null) => ({ x: clamp(s ? s.x - s.dir * 8 : FIELD.midX, 8, FIELD.long - 8), z: clamp((s?.z ?? FIELD.midZ) + 5.5, 6, FIELD.wide - 7) });

const SIGNALS: Array<[RegExp, Act]> = [
  [/holding/i, "hold"], [/false start|formation|motion/i, "roll"], [/offside|encroach|neutral/i, "hips"], [/interference/i, "push"], [/facemask/i, "grab"],
  [/roughing|personal|unnecessary|block in the back|clip/i, "chop"], [/delay/i, "fold"], [/grounding|illegal/i, "wave"],
];
export const signalFor = (name: string): Act => SIGNALS.find(([r]) => r.test(name))?.[1] ?? "chop";

const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
/** What he says into the microphone. */
export function refereeWords(p: { name: string; on: "off" | "def"; yards: number; autoFirst?: boolean; lossOfDown?: boolean; num?: number; declined?: boolean; down: number; result?: string; after?: boolean }): string {
  const yards = Math.abs(Math.round(p.yards));
  // The side is said once, even when the foul already has it in its name.
  const foul = p.name.replace(/^(offensive|defensive) /i, "").replace(/^./, (c) => c.toUpperCase());
  const who = `${p.on === "off" ? "offense" : "defense"}${p.num !== undefined ? `, number ${p.num}` : ""}`;
  if (p.declined) return `${foul}, ${who}. The penalty is declined.${p.result ? ` ${p.result}.` : ` ${(NTH[p.down] ?? "next").replace(/^./, (c) => c.toUpperCase())} down.`}`;
  const far = yards ? `${(COUNT[yards] ?? String(yards)).replace(/^./, (c) => c.toUpperCase())}-yard penalty. ` : "";
  const next = p.autoFirst ? "Automatic first down." : p.lossOfDown ? `Loss of down. ${(NTH[p.down] ?? "Next").replace(/^./, (c) => c.toUpperCase())} down.` : p.after ? "It will be enforced at the end of the play." : p.down >= 1 ? `${(NTH[p.down] ?? "Next").replace(/^./, (c) => c.toUpperCase())} down.` : "";
  return `${foul}, ${who}. ${far}${next}`.trim();
}
