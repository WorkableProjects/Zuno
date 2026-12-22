import * as THREE from "three";
import { frameSize, PART_FLOATS, type PlayLog } from "../sim/log/playlog";

export type BallFlightKind = "spiral" | "punt" | "kick" | "tumble";

/** Display-only ball pose. All work is deterministic from film time and uses reusable Three.js objects. */
export class BallPose {
  private readonly dir = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private readonly spin = new THREE.Quaternion();
  private readonly tilt = new THREE.Quaternion();
  private readonly heldA = new THREE.Quaternion();
  private readonly heldB = new THREE.Quaternion();
  private readonly fallback = new THREE.Vector3();

  pose(out: THREE.Quaternion, log: PlayLog, t: number, i: number, u: number, planId: string | null = null) {
    const size = frameSize(log.players.length);
    const o = size - PART_FLOATS;
    const holder = log.holder[Math.min(log.holder.length - 1, i)];
    if (holder >= 0) {
      this.heldA.set(log.data[i * size + o + 3], log.data[i * size + o + 4], log.data[i * size + o + 5], log.data[i * size + o + 6]);
      const j = Math.min(log.frames - 1, i + 1);
      this.heldB.set(log.data[j * size + o + 3], log.data[j * size + o + 4], log.data[j * size + o + 5], log.data[j * size + o + 6]);
      out.copy(this.heldA).slerp(this.heldB, u);
      return;
    }

    let throwT = -1;
    let clean = 1;
    let kickT = -1;
    let deflectT = -1;
    for (let n = 0; n < log.events.length; n++) {
      const e = log.events[n];
      if (e.kind === "throw" && throwT < 0) {
        throwT = e.t;
        clean = e.clean ?? 1;
      }
      if (e.kind === "kick" && kickT < 0) kickT = e.t;
      if (deflectT < 0 && (e.kind === "tip" || e.kind === "interception" || e.kind === "fumble")) deflectT = e.t;
    }
    if (throwT < 0 && kickT < 0) {
      this.heldA.set(log.data[i * size + o + 3], log.data[i * size + o + 4], log.data[i * size + o + 5], log.data[i * size + o + 6]);
      const j = Math.min(log.frames - 1, i + 1);
      this.heldB.set(log.data[j * size + o + 3], log.data[j * size + o + 4], log.data[j * size + o + 5], log.data[j * size + o + 6]);
      out.copy(this.heldA).slerp(this.heldB, u);
      return;
    }

    const start = Math.max(0, i - 2);
    const end = Math.min(log.frames - 1, i + 7);
    this.dir.set(
      log.data[end * size + o] - log.data[start * size + o],
      log.data[end * size + o + 1] - log.data[start * size + o + 1],
      log.data[end * size + o + 2] - log.data[start * size + o + 2],
    );
    if (this.dir.lengthSq() < 1e-8) this.dir.set(1, 0, 0); else this.dir.normalize();

    this.up.set(0, 1, 0);
    if (Math.abs(this.dir.dot(this.up)) > 0.92) this.up.set(1, 0, 0);
    this.side.crossVectors(this.dir, this.up).normalize();
    if (this.side.lengthSq() < 1e-8) {
      this.fallback.set(0, 0, 1);
      this.side.crossVectors(this.dir, this.fallback).normalize();
    }
    this.up.crossVectors(this.side, this.dir).normalize();
    this.basis.makeBasis(this.dir, this.up, this.side);
    out.setFromRotationMatrix(this.basis);

    const startT = throwT >= 0 ? throwT : kickT;
    const elapsed = Math.max(0, t - startT);
    const isKick = kickT >= 0;
    let kind: BallFlightKind = "spiral";
    if (isKick) {
      kind = planId === "punt" ? "punt" : "kick";
    }
    if (deflectT >= 0 && t >= deflectT) kind = "tumble";

    if (kind === "kick") {
      this.spin.setFromAxisAngle(this.side, elapsed * 7.2);
      out.premultiply(this.spin);
    } else if (kind === "tumble") {
      this.spin.setFromAxisAngle(this.side, elapsed * 6.2);
      out.premultiply(this.spin);
    } else {
      const clampClean = Math.max(0.3, Math.min(1, clean));
      const phase = elapsed * 46 * clampClean;
      this.spin.setFromAxisAngle(this.dir, phase);
      out.premultiply(this.spin);
      if (clampClean < 0.999) {
        const amount = (1 - clampClean) * 0.62;
        this.tilt.setFromAxisAngle(this.side, amount * Math.sin(elapsed * 5.5));
        out.premultiply(this.tilt);
        this.tilt.setFromAxisAngle(this.up, amount * 0.55 * Math.sin(elapsed * 3.9 + 1));
        out.premultiply(this.tilt);
      }
    }
  }
}
