/**
 * How the ball is turned on screen. The physics spins a pass about ten times a second, which a 60 Hz picture cannot show: at
 * 60 degrees a frame the laces seem to jump about or stand still. So the nose, the wobble and every tumble come straight from
 * the recording, and only the turning about the long axis is slowed to a speed the eye can follow.
 */
import * as THREE from "three";
import { frameSize, PART_FLOATS, type PlayLog } from "../sim/log/playlog";

/** Fastest turning about the long axis that still reads as a spiral, radians a second: a bit under five turns. */
export const SHOWN_SPIN = 29;
/** Once somebody has the ball, the picture eases back onto the recording over this long. */
const SETTLE = 0.16;
const TAU = Math.PI * 2;

/** How far to turn the drawn ball back about its own nose, per recorded frame, radians. */
export const spinBack = (log: PlayLog) => new Unspin(log).grow();
/** The same, kept up with a film that is still being made. */
class Unspin {
  private back: Float32Array<ArrayBuffer>;
  private sum = 0;
  private from = 0;
  private held = 0;
  private seen = 1;
  constructor(private log: PlayLog) { this.back = new Float32Array(Math.max(log.frames, Math.floor(log.data.length / frameSize(log.players.length)))); }
  grow(): Float32Array<ArrayBuffer> {
  const { log, back } = this;
  const size = frameSize(log.players.length);
  const at = size - PART_FLOATS + 3;
  const most = SHOWN_SPIN / log.hz;
  const d = log.data;
  let { sum, from, held } = this;
  for (let i = this.seen; i < log.frames; i++) {
    if (log.holder[i] >= 0) {
      // Whole turns look the same, so only the odd part has to be let go.
      if (held === 0) from = sum - Math.round(sum / TAU) * TAU;
      held++;
      const u = Math.min(1, held / log.hz / SETTLE);
      sum = from * (1 - u * u * (3 - 2 * u));
    } else {
      held = 0;
      const a = (i - 1) * size + at;
      const b = i * size + at;
      // The part of the step between two frames that turns about the nose (local x).
      const x = d[a + 3] * d[b] - d[a] * d[b + 3] - d[a + 1] * d[b + 2] + d[a + 2] * d[b + 1];
      const w = d[a + 3] * d[b + 3] + d[a] * d[b] + d[a + 1] * d[b + 1] + d[a + 2] * d[b + 2];
      let roll = 2 * Math.atan2(x, w);
      if (roll > Math.PI) roll -= TAU;
      else if (roll < -Math.PI) roll += TAU;
      sum += Math.sign(roll) * Math.max(0, Math.abs(roll) - most);
    }
    back[i] = sum;
  }
  Object.assign(this, { sum, from, held, seen: Math.max(this.seen, log.frames) });
  return back;
  }
}

/** The model's origin is under one tip, so it has to be moved to turn about its middle and not swing round its own edge. */
export function centered(model: THREE.Object3D): THREE.Object3D {
  const mid = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
  model.position.sub(mid);
  const out = new THREE.Group();
  out.add(model);
  return out;
}

export class BallPose {
  private log: PlayLog | null = null;
  private back = new Float32Array(0);
  private un: Unspin | null = null;
  private seen = 0;
  private readonly next = new THREE.Quaternion();
  private readonly roll = new THREE.Quaternion();

  /** Between frame `i` and the next, `u` of the way. */
  pose(out: THREE.Quaternion, log: PlayLog, i: number, u: number) {
    if (log !== this.log) {
      this.log = log;
      this.un = new Unspin(log);
      this.seen = 0;
    }
    if (log.frames !== this.seen) { this.back = this.un!.grow(); this.seen = log.frames; }
    const size = frameSize(log.players.length);
    const a = (i + 1) * size - 4;
    const j = Math.min(log.frames - 1, i + 1);
    const b = (j + 1) * size - 4;
    const d = log.data;
    out.set(d[a], d[a + 1], d[a + 2], d[a + 3]).slerp(this.next.set(d[b], d[b + 1], d[b + 2], d[b + 3]), u);
    // On the first frame in somebody's hands the odd part has just been dropped; a whole turn either way is the same picture.
    let step = this.back[j] - this.back[i];
    step -= Math.round(step / TAU) * TAU;
    const half = -(this.back[i] + step * u) / 2;
    out.multiply(this.roll.set(Math.sin(half), 0, 0, Math.cos(half)));
  }
}
