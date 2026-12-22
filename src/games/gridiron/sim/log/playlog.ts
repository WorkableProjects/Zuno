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
export type PlayLogEvent = { t: number; kind: "snap" | "throw" | "catch" | "drop" | "tip" | "interception" | "contact" | "grip" | "break" | "down" | "whistle" | "handoff" | "pitch" | "fake" | "fumble" | "recovery" | "sack" | "touchdown" | "out" | "incomplete" | "kick" | "good" | "nogood" | "touchback" | "faircatch" | "flag" | "pressure" | "shed" | "pancake" | "juke" | "motion"; who?: number; by?: number; value?: number; clean?: number };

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
