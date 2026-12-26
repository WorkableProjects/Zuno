/** What the screen plays back: every body's place over time, the ball, and the events. Drawing never runs the physics. */
import { PART_COUNT } from "../physics/body";

/** x, y, z and a rotation for each part. */
export const PART_FLOATS = 7;

export interface PlayLogPlayer {
  team: 0 | 1;
  num: number;
  heightIn: number;
  weightLb: number;
}
/** Things a player can do on purpose. `clean` on the event is 1 when it worked. */
export type MoveName =
  | "juke" | "spin" | "stiffarm" | "hurdle" | "truck" | "hesitate" | "dive" | "reach" | "slide" | "stepout"
  | "jumpcatch" | "divecatch" | "toetap" | "swat" | "divetackle" | "bighit" | "decleat" | "shoestring" | "backshoulder" | "leapswat" | "jarred" | "blindside" | "slip" | "gangtackle" | "helmetoff" | "tushpush" | "vault" | "leap" | "pylon" | "coverup" | "lateral" | "batdown" | "jumproute" | "fallon" | "scoop" | "giveup" | "laststand" | "swim" | "rip" | "rushspin"
  | "club" | "longarm" | "blowup" | "impactblock" | "footfire" | "justgo" | "changeup" | "hopstep" | "showboat" | "possession" | "rac" | "cutstick" | "wrap" | "playmaker"
  | "onehand" | "jumpcut" | "pancakeblock" | "cutblock" | "bull" | "punchout" | "sidearm" | "jumpthrow" | "divethrow" | "pumpfake" | "scramble" | "extend" | "keep" | "give";
/** The ways a pass can leave a hand. */
export type ThrowHow = "pocket" | "pressure" | "run" | "sidearm" | "jump" | "dive";
export type PlayLogEvent = { t: number; kind: "snap" | "throw" | "catch" | "drop" | "tip" | "interception" | "contact" | "grip" | "break" | "down" | "whistle" | "handoff" | "pitch" | "fake" | "fumble" | "recovery" | "sack" | "touchdown" | "out" | "incomplete" | "kick" | "good" | "nogood" | "touchback" | "faircatch" | "flag" | "pressure" | "shed" | "pancake" | "move" | "motion"; move?: MoveName; who?: number; by?: number; value?: number; clean?: number; /** Throws: which kind. */ how?: ThrowHow };

export interface PlayLog {
  hz: number;
  frames: number;
  players: PlayLogPlayer[];
  /** frames × (players × 14 parts × 7, then the ball's 7) */
  data: Float32Array;
  /** Holder per frame, -1 when nobody has it. */
  holder: Int8Array;
  events: PlayLogEvent[];
}

export const frameSize = (players: number) => players * PART_COUNT * PART_FLOATS + PART_FLOATS;

/** Seconds a body takes to fall from the shape it is built in, arms out, into his stance. */
const SETTLES = 0.4;
/**
 * Every film starts with everybody already set. The first moments of a run show the bodies dropping out of the shape they were
 * built in, so those frames take the stance that follows them. A man already in motion keeps his run and gets the arms only.
 */
export function setStance(log: PlayLog): PlayLog {
  const first = log.events.find((e) => e.kind === "snap" || e.kind === "kick")?.t ?? SETTLES;
  const n = Math.min(log.frames - 1, Math.round(Math.min(SETTLES, first) * log.hz));
  const size = frameSize(log.players.length);
  const man = PART_COUNT * PART_FLOATS;
  const d = log.data;
  const last = n * size;
  for (let i = 0; i < log.players.length; i++) {
    const o = last + i * man;
    const moved = Math.abs(d[o] - d[i * man]) + Math.abs(d[o + 2] - d[i * man + 2]) > 0.4;
    for (let f = 0; f < n; f++) {
      const at = f * size + i * man;
      const [x, z] = moved ? [d[at] - d[o], d[at + 2] - d[o + 2]] : [0, 0];
      // Past the first instant his legs are really running.
      for (let p = 0; p < PART_COUNT; p++) {
        const q = p * PART_FLOATS;
        if (moved && f > n / 4 && p >= 8) continue;
        d.copyWithin(at + q, o + q, o + q + PART_FLOATS);
        d[at + q] += x;
        d[at + q + 2] += z;
      }
    }
  }
  return log;
}

/** Fingerprint of a log, for checking that two machines computed exactly the same play. */
export function fingerprint(log: PlayLog): string {
  const bytes = new Uint8Array(log.data.buffer, log.data.byteOffset, log.data.byteLength);
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 0x01000193);
    b = Math.imul(b ^ bytes[i], 0x5bd1e995) ^ (b >>> 15);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}
