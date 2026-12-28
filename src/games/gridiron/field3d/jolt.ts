/** The camera feels a hit: it punches in on the two of them, is shoved the way the man was hit, and settles back. Whoever asked for less motion gets none of it. */
import { clamp, smooth } from "../sim/math";
import type { Shot } from "./cameras";

const calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Seconds of real time: going in, staying, and coming back out. */
const IN = 0.2, STAY = 0.5, OUT = 0.85;
/** How fast the shove swings. It dies with the knock itself: it is as far as it goes after about a fifteenth of a second, comes back a little past the middle and rests. */
const SWING = 14;
/** How much of the knock is only a rattle, once it is known which way it went. */
const RATTLE = 0.45;
export class Jolt {
  private force = 0;
  private t = 9;
  private power = 0;
  private at: { x: number; z: number } | null = null;
  /** Seconds since the last knock, and the way it went, one metre long. */
  private since = 9;
  private way: { x: number; z: number } | null = null;
  constructor(private readonly still = calm) {}
  /** `at` is where it happened, for the ones worth a closer look. `way` is from the one who hit to the one who was hit. */
  hit(power: number, at: { x: number; z: number } | null = null, way: { x: number; z: number } | null = null) {
    if (this.still) return;
    // A smaller knock on top of a bigger one does not start it over.
    if (power >= this.force) { const long = way ? Math.hypot(way.x, way.z) : 0; this.since = 0; this.way = way && long > 0.05 ? { x: way.x / long, z: way.z / long } : null; }
    this.force = Math.max(this.force, clamp(power, 0, 1));
    if (!at || (this.t < STAY && power < this.power)) return;
    this.power = clamp(power, 0, 1);
    this.at = { x: at.x, z: at.z };
    this.t = 0;
  }
  clear() { this.force = 0; this.t = this.since = 9; this.at = this.way = null; }
  /** How far in it is, 0 to 1. */
  get close(): number { return this.at ? smooth(clamp(this.t / IN, 0, 1)) * (1 - smooth(clamp((this.t - STAY) / OUT, 0, 1))) : 0; }
  /** `dt` is real time: the knock does not slow down with the play. */
  apply(s: Shot, dt: number): Shot {
    this.t += dt;
    this.since += dt;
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
    const a = this.force * this.force * far(target) * Math.tan((fov * Math.PI) / 360) * 0.06 * (this.way ? RATTLE : 1), t = this.since;
    const x = Math.sin(t * 71) * 0.6 + Math.sin(t * 43 + 1) * 0.4, y = Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 37) * 0.4, z = Math.sin(t * 59 + 4);
    const out: [number, number, number] = [target[0] + x * a, target[1] + y * a, target[2] + z * a];
    if (this.way) {
      // Across the picture it goes with him. Straight at the camera or away from it, the camera nods.
      const dx = target[0] - s.eye[0], dz = target[2] - s.eye[2], long = Math.hypot(dx, dz) || 1, side = (this.way.z * dx - this.way.x * dz) / long, deep = Math.abs(this.way.x * dx + this.way.z * dz) / long;
      const push = (a / RATTLE) * 1.5 * Math.sin(t * SWING);
      out[0] -= (dz / long) * side * push; out[2] += (dx / long) * side * push; out[1] -= deep * push * 0.7;
    }
    return { ...s, target: out, fov };
  }
}
