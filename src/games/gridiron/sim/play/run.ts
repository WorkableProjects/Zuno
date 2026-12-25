/** Runs one play start to finish and hands back the film and the result. Everything the worker does happens here. */
import { frameSize, PART_FLOATS, type PlayLog } from "../log/playlog";
import { YARD } from "../physics/units";
import type { JoltModule } from "../physics/world";
import { Football, type PlayInput } from "./football";
import { Kick } from "./kick";
import { settle, type PlayResult } from "./result";

export interface Played {
  log: PlayLog;
  result: PlayResult;
  /** Seconds into the film when the ball is snapped (or kicked off). */
  snap: number;
}

const KICKS = ["punt", "kickoff", "onside", "fg", "pat"];
export const isKick = (inp: PlayInput) => KICKS.includes(inp.special ?? "");

export function runPlay(J: JoltModule, inp: PlayInput, tail = 1.6): Played {
  for (let attempt = 0; ; attempt++) {
    const f = isKick(inp) ? new Kick(J, attempt ? { ...inp, seed: inp.seed + 7919 * attempt } : inp) : new Football(J, attempt ? { ...inp, seed: inp.seed + 7919 * attempt } : inp);
    try {
      const { log, facts } = f.play(tail);
      // A play that broke, or never ended, is run again from the same start with another draw.
      if ((f.worst.bad > 0 || facts.stuck) && attempt < 2) continue;
      return { log, result: settle(facts, inp, log, f.pre), snap: f.pre };
    } finally {
      f.destroy();
    }
  }
}

/** Film shot for a team going the other way: the whole field turned half a circle. */
export function turnLog(log: PlayLog): PlayLog {
  turnFrames(log.data, frameSize(log.players.length), log.frames);
  return log;
}
export function turnFrames(d: Float32Array, size: number, frames: number) {
  const L = 120 * YARD;
  const W = (160 / 3) * YARD;
  for (let f = 0; f < frames; f++) for (let o = f * size; o < (f + 1) * size; o += PART_FLOATS) {
    d[o] = L - d[o];
    d[o + 2] = W - d[o + 2];
    // Half a turn about the vertical, applied after the body's own rotation.
    const x = d[o + 3];
    const y = d[o + 4];
    const z = d[o + 5];
    const w = d[o + 6];
    d[o + 3] = z;
    d[o + 4] = w;
    d[o + 5] = -x;
    d[o + 6] = -y;
  }
}
