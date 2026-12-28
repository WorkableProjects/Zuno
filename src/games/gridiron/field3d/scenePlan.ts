/** Stoppages worth watching: a man who is hurt, and a flag the referee explains. When each part happens, and where the camera stands. */
import { DEAD_BALL, NAMELESS, PERSONAL } from "../sim/rules/fouls";
import { clamp, mix, smooth, type V3 } from "../sim/math";
import type { Shot } from "./cameras";
import { BIT, bitShot, type Bit } from "./coachBits";
import { FIELD } from "./look";
import type { Act } from "./life";
import { CUT, scoreShot, WHOLE, type Joy, type Rage } from "./touchdown";

export type Ride = "walk" | "cart" | "ambulance";
export interface SceneCue {
  key: number;
  /** A scuffle breaks out after the whistle; a coach gives an official a piece of his mind; a coach meets the men who have just scored. */
  kind: "injury" | "flag" | "scuffle" | "tirade" | "greet" | "score" | "review" | "bit" | "measure" | "eject";
  /** Measured: the ball reaches the stick, or it does not. */
  made?: boolean;
  /** One of the short scenes with a head coach. */
  bit?: Bit;
  /** Score: what the scorers do, and then what the others do. `foe` is their coach's color. */
  joy?: Joy;
  rage?: Rage;
  foe?: string;
  /** Tirade and greeting: whose coach, in his club's color. */
  side?: 0 | 1;
  color?: string;
  /** Scuffle: it goes to the ground, everybody jumps on, and the officials dig them out one by one. */
  pile?: boolean;
  /** Hurt: which man of the film, and how he leaves. */
  who?: number;
  ride?: Ride;
  /** Flag: the signal, whether it ends with a first down, and the side it is against (0 offense, 1 defense). */
  signal?: Act;
  first?: boolean;
  against?: 0 | 1;
  declined?: boolean;
  /** Review: whether the call was changed. The signal is for what counts now. */
  changed?: boolean;
  /** Which way the offense was going, and how many words he has to say. */
  dir?: 1 | -1;
  words?: number;
}
const LENGTH: Record<Ride | "flag" | "scuffle" | "tirade" | "greet", number> = { walk: 8.2, cart: 11, ambulance: 13.4, flag: 6, scuffle: 7.4, tirade: 6.4, greet: 5.4 };
/** A review: he is at the screen, he runs back out, and he tells everybody. Seconds. */
export const REVIEW = { over: 2.2, look: 4.4, back: 5.6 } as const;
/** The chains come out: they are there, the front stick is planted and the chain pulled tight, everybody looks, and he says it. Seconds. */
export const MEASURE = { there: 2, tight: 3.1, look: 4.5, long: 7.6 } as const;
/** Thrown out: the arm goes up, he cannot believe it, and then the long walk. Seconds. */
export const EJECT = { arm: 0.7, walk: 2.6, long: 7 } as const;
/** A greeting: seconds from one helmet to the next, and how many he gets to. */
export const GREET = { beat: 0.85, men: 5 } as const;
/** Seconds: words first, then hands, then everybody else arrives, then they are pulled apart. */
export const SCUFFLE = { grab: 0.9, crowd: 1.7, apart: 4.2 } as const;
/** The same when it turns into a pile: down they go, the first ones jump on, the whistles get there, and the last man is up. */
export const PILE = { down: 1.9, jump: 2.1, refs: 3.6, dig: 4.9, each: 0.55, men: 7, long: 10.2 } as const;
/** Seconds until the referee opens his mouth: the picture has cut to him and his microphone is on. */
export const REFEREE_SPEAKS = 1.4;
/** About how long he takes. When a voice really speaks, the picture stays on him until it is done, however long that is. */
export const sceneLength = (c: Pick<SceneCue, "kind" | "ride" | "words" | "pile" | "bit">) => (c.kind === "measure" ? MEASURE.long : c.kind === "eject" ? EJECT.long : c.kind === "score" ? WHOLE : c.kind === "bit" ? BIT[c.bit!].long : c.kind === "review" ? REVIEW.back + REFEREE_SPEAKS + (c.words ?? 0) / 2.5 + 1.6 : c.pile ? PILE.long : c.kind === "flag" ? Math.max(LENGTH.flag, REFEREE_SPEAKS + (c.words ?? 0) / 2.5 + 1.4) : c.kind === "scuffle" || c.kind === "tirade" || c.kind === "greet" ? LENGTH[c.kind] : LENGTH[c.ride ?? "walk"]);
/** How he leaves the field, by how many weeks he will miss. */
export const rideFor = (weeks: number): Ride => (weeks <= 1 ? "walk" : weeks < 8 ? "cart" : "ambulance");

/** Seconds: the help gets there, it stops beside him, he is on it, it drives off. */
export const RIDE = { cart: { come: 1.6, stop: 4.4, on: 6.6, off: 7.8 }, ambulance: { come: 1.8, stop: 5, on: 8, off: 9.6 }, walk: { come: 0, stop: 0, on: 4, off: 4.4 } } as const;

/** What the referee is doing. */
export function refereeAct(c: SceneCue, t: number): Act {
  if (c.kind === "eject") return t < EJECT.arm ? "hips" : t < EJECT.walk ? "fist" : "hips";
  if (c.kind === "measure") return t < MEASURE.tight ? "hips" : t < MEASURE.look ? "spot" : c.made ? armToward(c.dir ?? 1) : "hold";
  if (c.kind === "review") {
    if (t < REVIEW.look) return "monitor";
    if (t < REVIEW.back) return "hips";
    // First the words, then the signal for what counts.
    const talk = REVIEW.back + REFEREE_SPEAKS + (c.words ?? 0) / 2.5 - 0.6;
    return t < talk ? "mic" : c.signal ?? "mic";
  }
  if (t < REFEREE_SPEAKS + 0.25) return "mic";
  if (t < REFEREE_SPEAKS + 2.3) return c.signal ?? "mic";
  const till = REFEREE_SPEAKS + 4.3;
  if (t > till) return "mic";
  if (c.declined) return "wave";
  // The arm goes out toward the way the ball will be moved: back against the offense, on against the defense, and on for a first down.
  const way = (c.against === 0 && !c.first ? -1 : 1) * (c.dir ?? 1);
  return armToward(way);
}
/** He faces the camera on the near side, so his left hand is the one toward the right end of the field. */
export const armToward = (way: number): Act => (way > 0 ? "first" : "point");

/** `at` is where it is happening, `back` the way the vehicle comes from. */
export function sceneShot(c: SceneCue, t: number, at: { x: number; z: number }, aspect: number, back: 1 | -1 = 1): Shot {
  const open = aspect < 0.8 ? 1.4 : 1;
  const V = (x: number, y: number, z: number): V3 => [x, y, z];
  if (c.kind === "measure") {
    // Wide while they run out; then down in the grass beside the ball, where a chain link is as big as a hand; then up to his face.
    if (t < MEASURE.there) { const u = smooth(clamp(t / MEASURE.there, 0, 1)); return { eye: V(at.x + mix(2.6, 1.6, u), mix(3, 2.2, u), at.z + mix(9, 7.2, u) * open), target: V(at.x - (c.dir ?? 1) * 2.6, 0.7, at.z), fov: 40 }; }
    if (t < MEASURE.look) { const u = smooth(clamp((t - MEASURE.there) / 2.4, 0, 1)); return { eye: V(at.x + mix(0.5, 0.22, u), mix(0.52, 0.36, u), at.z + mix(1.9, 1.35, u) * open), target: V(at.x, 0.17, at.z), fov: 34 }; }
    const u = smooth(clamp((t - MEASURE.look) / 2.4, 0, 1));
    return { eye: V(at.x + mix(1.1, 0.8, u), 1.45, at.z + mix(3.7, 3.2, u) * open), target: V(at.x, 1.28, at.z - 0.9), fov: 38 };
  }
  if (c.kind === "eject") {
    // The two of them; then from in front of him, going backward as he comes, everybody else getting smaller behind him.
    if (t < EJECT.walk) { const u = smooth(clamp(t / EJECT.walk, 0, 1)); return { eye: V(at.x + mix(-0.5, 0, u), 1.6, at.z + mix(4.2, 3.4, u) * open), target: V(at.x + 0.15, 1.3, at.z), fov: 36 }; }
    const z = at.z - Math.max(0, t - EJECT.walk) * 1.25;
    return { eye: V(at.x + 1.5, 1.3, z - 3.6 * open), target: V(at.x + 0.7, 1.3, z), fov: 38 };
  }
  if (c.kind === "review" && t < REVIEW.back) {
    // His face in the light of the screen, from beside the hood; then over his shoulder, to see what he sees; then he turns round.
    const over = t >= REVIEW.over && t < REVIEW.look, u = smooth(clamp((t - (over ? REVIEW.over : 0)) / 2.4, 0, 1));
    if (over) return { eye: V(at.x + mix(0.62, 0.5, u), mix(1.92, 1.82, u), at.z + mix(1.15, 0.85, u) * open), target: V(at.x + 0.02, 1.33, at.z - 0.6), fov: 36 };
    const w = t < REVIEW.over ? mix(1.32, 1.12, u) : 2.2;
    return { eye: V(at.x + Math.sin(w) * 2.1 * open, 1.72, at.z - Math.cos(w) * 2.1 * open), target: V(at.x, 1.5, at.z - 0.12), fov: 36 };
  }
  if (c.kind === "flag" || c.kind === "review") {
    const u = smooth(clamp((c.kind === "review" ? t - REVIEW.back : t) / 6, 0, 1));
    return { eye: V(at.x + mix(0.75, 0.3, u), 1.52, at.z + mix(3.9, 3.2, u) * open), target: V(at.x, 1.4, at.z), fov: 36 };
  }
  if (c.kind === "bit") return bitShot(c.bit!, t, at, c.side === 1 ? -1 : 1, open);
  if (c.kind === "tirade") {
    // The two of them nose to nose, from the side, creeping in.
    const u = smooth(clamp(t / LENGTH.tirade, 0, 1)), out = c.side === 1 ? -1 : 1;
    return { eye: V(at.x + mix(-3.3, -2.5, u) * open, 1.62, at.z + out * mix(1.7, 1.35, u) * open), target: V(at.x, 1.34, at.z + out * 0.42), fov: 38 };
  }
  if (c.kind === "score" && (c.joy !== "tap" || t >= CUT)) return scoreShot(c.joy!, c.rage!, t, at, back, open);
  if (c.kind === "greet" || c.kind === "score") {
    // From the way they are going, low and close: their faces, his hand, and the whole sideline running away behind them.
    const u = smooth(clamp(t / LENGTH.greet, 0, 1)), out = c.side === 1 ? -1 : 1;
    return { eye: V(at.x - back * mix(3.5, 2.8, u) * open, 1.66, at.z + out * mix(2.5, 2.1, u) * open), target: V(at.x + back * 0.35, 1.45, at.z + out * 0.45), fov: 38 };
  }
  if (c.kind === "scuffle") {
    const u = clamp(t / sceneLength(c), 0, 1), wide = smooth(clamp((t - SCUFFLE.crowd) / 1.4, 0, 1)), a = Math.PI / 2 + mix(-0.5, 0.45, u), far = mix(3.7, 7.2, wide) * open;
    // Somebody is holding this camera, and he is jogging.
    const shake = 0.03 * (1 - wide);
    return { eye: V(at.x + Math.cos(a) * far, mix(1.55, 2.5, wide) + shake * Math.sin(t * 11), at.z + Math.sin(a) * far), target: V(at.x + shake * Math.sin(t * 7), mix(1.25, 1.05, wide), at.z), fov: 40 };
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
  [/use of hands/i, "push"], [/unsportsmanlike|taunting/i, "wide"], [/too many|substitution/i, "crown"], [/holding/i, "hold"], [/false start|formation|motion|shift/i, "roll"], [/offside|encroach|neutral/i, "hips"], [/interference/i, "push"], [/facemask/i, "grab"],
  [/roughing|personal|unnecessary|horse|defenseless|lowering|block in the back|chop|clip/i, "chop"], [/delay/i, "fold"], [/grounding|illegal/i, "wave"],
];
export const signalFor = (name: string): Act => SIGNALS.find(([r]) => r.test(name))?.[1] ?? "chop";

const COUNT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
const Up = (x: string) => x.replace(/^./, (c) => c.toUpperCase());
export interface Called { name: string; on: "off" | "def"; num?: number }
/** "Holding, offense, number 72." The side is said once, even when the foul already has it in its name. */
function called(p: Called): string {
  const foul = Up(p.name.replace(/^(offensive|defensive) /i, ""));
  return `${PERSONAL.test(p.name) ? `Personal foul, ${foul.replace(/^./, (c) => c.toLowerCase())}` : foul}, ${p.on === "off" ? "offense" : "defense"}${p.num !== undefined && !NAMELESS.has(p.name) ? `, number ${p.num}` : ""}.`;
}
/** What he says into the microphone. `half`: it was marked off half the distance to the goal line. */
export function refereeWords(p: Called & { yards: number; autoFirst?: boolean; lossOfDown?: boolean; declined?: boolean; down: number; result?: string; after?: boolean; later?: boolean; half?: boolean; offset?: Called }): string {
  const yards = Math.abs(Math.round(p.yards)), down = p.down >= 1 ? `${NTH[p.down] ?? "next"} down` : "";
  if (p.offset) return `There are fouls on both teams. ${called(p)} ${called(p.offset)} The penalties offset.${down ? ` Repeat ${down}.` : ""}`;
  if (p.declined) return `${called(p)} The penalty is declined.${p.result ? ` ${p.result}.` : down ? ` ${Up(down)}.` : ""}`;
  const far = p.half ? "Half the distance to the goal. " : p.name === "Defensive pass interference" ? "The ball will be placed at the spot of the foul. " : yards ? `${Up(COUNT[yards] ?? String(yards))}-yard penalty${p.later ? ", enforced on the kickoff" : p.after ? ", enforced at the end of the play" : ""}. ` : "";
  const next = p.later ? "" : p.autoFirst ? "Automatic first down." : p.lossOfDown ? `Loss of down. ${Up(down || "next down")}.` : !down ? "" : p.on === "def" && p.down === 1 && !p.after ? "First down." : DEAD_BALL.has(p.name) ? `Still ${down}.` : p.after ? `${Up(down)}.` : `Repeat ${down}.`;
  return `${called(p)} ${far}${next}`.trim();
}
