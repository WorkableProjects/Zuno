/** The camera feels a hit: it punches in on the two of them, is knocked by it, and settles back. Whoever asked for less motion gets none of it. */
import { clamp, smooth } from "../sim/math";
import type { Shot } from "./cameras";

const calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Seconds of real time: going in, staying, and coming back out. */
const IN = 0.2, STAY = 0.5, OUT = 0.85;
export class Jolt {
  private force = 0;
  private t = 9;
  private power = 0;
  private at: { x: number; z: number } | null = null;
  constructor(private readonly still = calm) {}
  /** `at` is where it happened, for the ones worth a closer look. */
  hit(power: number, at: { x: number; z: number } | null = null) {
    if (this.still) return;
    this.force = Math.max(this.force, clamp(power, 0, 1));
    if (!at || (this.t < STAY && power < this.power)) return;
    this.power = clamp(power, 0, 1);
    this.at = { x: at.x, z: at.z };
    this.t = 0;
  }
  clear() { this.force = 0; this.t = 9; this.at = null; }
  /** How far in it is, 0 to 1. */
  get close(): number { return this.at ? smooth(clamp(this.t / IN, 0, 1)) * (1 - smooth(clamp((this.t - STAY) / OUT, 0, 1))) : 0; }
  /** `dt` is real time: the knock does not slow down with the play. */
  apply(s: Shot, dt: number): Shot {
    this.t += dt;
    const k = this.close * (0.55 + 0.45 * this.power);
    if (this.force < 0.012 && k < 0.004) return s;
    this.force *= Math.exp(-dt * 5.5);
    let { target, fov } = s;
    const far = (p: Shot["target"]) => Math.hypot(s.eye[0] - p[0], s.eye[1] - p[1], s.eye[2] - p[2]);
    if (k > 0 && this.at) {
      const u = k * 0.8, to = [this.at.x, 0.95, this.at.z] as const;
      target = [target[0] + (to[0] - target[0]) * u, target[1] + (to[1] - target[1]) * u, target[2] + (to[2] - target[2]) * u];
      // Until the two of them fill about half of the picture, however far away the camera stands.
      const wanted = 2 * Math.atan(2.1 / far(target)) * (180 / Math.PI);
      fov += (Math.min(fov, Math.max(wanted, s.fov * 0.5, 7)) - fov) * k;
    }
    // Measured in the picture, not in metres, so it is the same knock from every seat.
    const a = this.force * this.force * far(target) * Math.tan((fov * Math.PI) / 360) * 0.06, t = this.t;
    const x = Math.sin(t * 71) * 0.6 + Math.sin(t * 43 + 1) * 0.4, y = Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 37) * 0.4, z = Math.sin(t * 59 + 4);
    return { ...s, target: [target[0] + x * a, target[1] + y * a, target[2] + z * a], fov };
  }
}
