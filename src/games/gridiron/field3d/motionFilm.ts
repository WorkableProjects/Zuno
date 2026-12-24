/** A few seconds of one quarterback alone: he waits, takes the snap, looks, throws. Made up, not simulated, so that a stance and a throw can be looked at on their own. */
import { qAxis, qMul, qRot, smooth, type Quat, type V3 } from "../sim/math";
import { frameSize, type PlayLog, type ThrowHow } from "../sim/log/playlog";
import { PART_COUNT, scaleOf } from "../sim/physics/body";
import { writePose } from "./ceremonyPlan";

export const SNAP = 1.9;
const CAUGHT = 2.22;
export const THROW = 4.1;
const HZ = 60;
const LONG = 5.6;
/** How fast he rolls out, m/s. */
const RUN = 4.6;
export type Scene = "stance" | "pocket" | "throw" | "all";
/** The part of the film each look plays round and round, and how fast. */
export const WINDOW: Record<Scene, { from: number; to: number; rate: number }> = { stance: { from: 0, to: SNAP + 0.5, rate: 1 }, pocket: { from: SNAP - 0.1, to: THROW - 0.45, rate: 1 }, throw: { from: THROW - 0.95, to: THROW + 1.05, rate: 0.55 }, all: { from: 0, to: LONG - 0.1, rate: 1 } };

export function motionFilm(man: { num: number; heightIn: number; weightLb: number }, how: ThrowHow = "pocket"): PlayLog {
  const size = frameSize(1), frames = Math.round(LONG * HZ), body = PART_COUNT * 7;
  const data = new Float32Array(frames * size), holder = new Int8Array(frames).fill(-1);
  const k = scaleOf({ ...man, speed: 0, strength: 0, agility: 0 });
  for (let f = 0; f < frames; f++) {
    const t = f / HZ, o = f * size;
    // He faces down the field, toward larger x.
    const v = t - THROW;
    // Rolling out to his right, and still going as he lets it go.
    const going = how === "run" ? smooth((t - CAUGHT - 0.2) / 0.5) * (1 - smooth((v - 0.7) / 0.6)) : 0;
    const across = how === "run" ? Math.max(0, t - CAUGHT - 0.45) * RUN * (1 - 0.25 * smooth((v - 0.7) / 0.6)) : 0;
    writePose(data, { x: 0, z: 0, yaw: going * (1.05 - 0.7 * smooth((v + 0.3) / 0.3)), pose: going > 0.5 ? "run" : "stand", t: going > 0.5 ? t : 1, speed: RUN }, k, o);
    // Up and down again, or over on his side and onto the grass.
    const leap = v + 0.27;
    const air = how === "jump" ? Math.max(0, 2.75 * leap - 4.9 * leap * leap) : 0;
    const fall = how === "dive" ? smooth((v + 0.42) / 0.75) : 0;
    const tip = qAxis([1, 0, 0], fall * 1.42);
    for (let p = 0; p < PART_COUNT; p++) {
      const q = o + p * 7;
      let at: V3 = [data[q], data[q + 1], data[q + 2]];
      if (fall) {
        at = qRot(tip, at);
        at[1] = Math.max(0.1, at[1] + 0.5 * Math.sin(Math.min(1, fall) * Math.PI) * 0.5 + 0.12 * fall);
        at[2] += fall * 0.35;
        const turn = qMul(tip, [data[q + 3], data[q + 4], data[q + 5], data[q + 6]] as Quat);
        for (let c = 0; c < 4; c++) data[q + 3 + c] = turn[c];
      }
      data[q] = at[0]; data[q + 1] = at[1] + air; data[q + 2] = at[2] + across;
    }
    const held = t >= CAUGHT && t < THROW;
    if (held) holder[f] = 0;
    const u = (t - SNAP) / (CAUGHT - SNAP);
    const at = t < SNAP ? [5, 0.14, 0] : t < CAUGHT ? [5 - 4.62 * u, 0.4 + 0.78 * u + 0.5 * u * (1 - u), 0] : held ? [0.38, 1.18 * k, across] : [0.5 + 17 * v, (how === "dive" ? 1.1 : how === "sidearm" ? 1.5 : how === "jump" ? 2.3 : 1.95) * k + 3.4 * v - 4.9 * v * v, (THROW - CAUGHT - 0.45) * (how === "run" ? RUN : 0)];
    data.set([...at, 0, 0, 0.7071, 0.7071], o + body);
  }
  return { hz: HZ, frames, data, holder, players: [{ team: 0, ...man }] as unknown as PlayLog["players"], events: [{ t: SNAP, kind: "snap", who: 0 }, { t: THROW, kind: "throw", who: 0, how }] };
}
