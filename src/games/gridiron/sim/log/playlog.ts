/** What the screen plays back: every body's place over time, the ball, and the events. Drawing never runs the physics. */
import { CENTRE, LEGS, PART_COUNT, PARTS } from "../physics/body";
import { qRot, sub, type Quat, type V3 } from "../math";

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
  | "flip" | "helicopter" | "nolook" | "onehand" | "jumpcut" | "pancakeblock" | "cutblock" | "bull" | "punchout" | "sidearm" | "jumpthrow" | "divethrow" | "pumpfake" | "scramble" | "extend" | "keep" | "give";
/** The ways a pass can leave a hand. */
export type ThrowHow = "pocket" | "pressure" | "run" | "sidearm" | "jump" | "dive";
export type PlayLogEvent = { t: number; kind: "snap" | "throw" | "catch" | "drop" | "tip" | "interception" | "contact" | "grip" | "break" | "down" | "whistle" | "handoff" | "pitch" | "fake" | "fumble" | "recovery" | "sack" | "touchdown" | "out" | "incomplete" | "kick" | "good" | "nogood" | "touchback" | "faircatch" | "flag" | "pressure" | "shed" | "pancake" | "move" | "motion" | /** The ball changes arms. `value`: 1 the left one, 0 the right. */ "hand"; move?: MoveName; who?: number; by?: number; value?: number; clean?: number; /** Throws: which kind. */ how?: ThrowHow };

/** The shape of the log. 1 did not say: it was the fourteen parts of ORIGINAL_PARTS, in that order. */
export const LOG_VERSION = 2;
/** The body a log without a version was recorded with. Never changes. */
export const ORIGINAL_PARTS = ["pelvis", "spine", "chest", "head", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "footL", "thighR", "shinR", "footR"] as const;

export interface PlayLog {
  /** Left out, it is 1. */
  version?: number;
  /** The name of every part a player is made of, in the order `data` has them. */
  parts?: readonly string[];
  hz: number;
  frames: number;
  players: PlayLogPlayer[];
  /** frames × (players × parts × 7, then the ball's 7) */
  data: Float32Array;
  /** Holder per frame, -1 when nobody has it. */
  holder: Int8Array;
  events: PlayLogEvent[];
}

/** What a new log says about itself. */
export const logHead = () => ({ version: LOG_VERSION, parts: PARTS as readonly string[] });

/** The part another one hangs on when the body that was recorded did not have it, nearest first. */
const STANDS_FOR: Record<string, readonly string[]> = {
  spineLow: ["spine", "pelvis"], neck: ["chest"], collarL: ["chest"], collarR: ["chest"], handL: ["foreL"], handR: ["foreR"], toeL: ["footL"], toeR: ["footR"],
};
/**
 * Opens a log for the body of today, whatever body it was recorded with. Parts are matched by name; one that the old body did not
 * have rides along, unbent, on the part it belongs to. A log that already fits comes back as it is.
 */
export function openLog(log: PlayLog, names: readonly string[] = PARTS, centre: readonly V3[] = CENTRE): PlayLog {
  const had = log.parts ?? ORIGINAL_PARTS;
  if (had.length === names.length && had.every((n, i) => n === names[i])) return log.version === LOG_VERSION ? log : { ...log, ...logHead(), parts: names };
  if ((log.version ?? 1) > LOG_VERSION) throw new Error(`This play was recorded by a newer version (${log.version}).`);
  const from = names.map((n) => { const at = had.indexOf(n); if (at >= 0) return { at, ride: false }; const s = (STANDS_FOR[n] ?? []).map((x) => had.indexOf(x)).find((i) => i >= 0); return { at: s ?? had.indexOf("pelvis"), ride: true }; });
  const restOf = (n: string) => centre[names.indexOf(n)];
  const men = log.players.length, was = had.length * PART_FLOATS, now = names.length * PART_FLOATS, a = men * was + PART_FLOATS, b = men * now + PART_FLOATS, data = new Float32Array(log.frames * b);
  for (let f = 0; f < log.frames; f++) {
    for (let m = 0; m < men; m++) {
      const o = f * a + m * was, q = f * b + m * now;
      from.forEach(({ at, ride }, i) => {
        const s = o + at * PART_FLOATS, d = q + i * PART_FLOATS;
        for (let k = 0; k < PART_FLOATS; k++) data[d + k] = log.data[s + k];
        const host = restOf(had[at]);
        if (!ride || !host) return;
        // Where it sits on the part that carries it, turned with that part.
        const off = qRot([log.data[s + 3], log.data[s + 4], log.data[s + 5], log.data[s + 6]] as Quat, sub(centre[i], host));
        for (let k = 0; k < 3; k++) data[d + k] += off[k];
      });
    }
    data.set(log.data.subarray(f * a + men * was, (f + 1) * a), f * b + men * now);
  }
  return { ...log, version: LOG_VERSION, parts: names, data };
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
        if (moved && f > n / 4 && LEGS.has(p)) continue;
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
