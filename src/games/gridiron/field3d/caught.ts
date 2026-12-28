/**
 * What the weather has done to one man. Rain soaks him while he is out in it, snow settles on him while he stands and comes off
 * when he runs, dust sticks to the side the wind blows on, and whatever lies on the field is on him once he has been down in it.
 */
import * as THREE from "three";
import { clamp } from "./look";

/** The weather over the field, for everybody who is out there. Set by the stage. */
export const OUT = {
  rain: 0, snow: 0, dust: 0, wind: 0,
  /** The way it blows at this moment, metres a second, and how much its gusts swing, 0 to 1. */
  blow: new THREE.Vector3(), gust: 0,
  /** On the grass: water and snow. */
  wet: 0, lying: 0,
  /** Another day altogether: everybody starts over. */
  day: 0,
  /** Something comes off him: snow off his shoulders, water off his sleeves. */
  shed: null as null | ((kind: "powder" | "water" | "dust", x: number, y: number, z: number, vx: number, vz: number) => void),
};
type Sky = Omit<typeof OUT, "shed">;

/** How hard it blows right now against its usual strength: lulls, and gusts that come up fast and die away slowly. `t` in seconds. */
export function gustNow(t: number, gust: number): number {
  const u = (t * 0.19 + 0.35 * Math.sin(t * 0.13)) % 1, x = u < 0 ? u + 1 : u, hit = x < 0.16 ? x / 0.16 : Math.exp(-(x - 0.16) * 4.2);
  return 1 - 0.45 * gust + gust * (1.5 * hit + 0.18 * Math.sin(t * 2.3) * Math.sin(t * 1.1));
}
/** How he looks when he comes out: as much as somebody who has been out there a while. */
export function firstOf(air: THREE.Vector4, luck: number, o: Sky = OUT) {
  const k = 0.6 + 0.35 * luck;
  air.set(o.rain > 0.02 || o.wet > 0.35 ? k * clamp(o.wet, 0, 1) : 0.25 * k * clamp(o.lying + o.snow, 0, 1), o.snow > 0.02 ? k * 0.75 * clamp(o.lying + o.snow * 0.4, 0, 1) : 0, k * 0.85 * o.dust, 0);
}
/** One moment of it. `air` is soaked, snow on him, dust on him, and caked with what he lay in: 0 to 1 each. */
export function land(air: THREE.Vector4, dt: number, speed: number, down: boolean, /** How warm he has run himself, 0 to 1. */ heat = 0, o: Sky = OUT) {
  const still = 1 - 0.6 * clamp(speed / 7, 0, 1);
  air.x = clamp(air.x + dt * (o.rain > 0.02 ? 0.085 * o.rain * (1 - air.x) : -0.004)
    // Snow on him melts from the warmth under it, and where it melts it goes into the shirt.
    + dt * air.y * (0.012 + 0.05 * heat) * (1 - air.x), 0, 1);
  air.y = clamp(air.y + dt * (o.snow > 0.02 ? 0.055 * o.snow * still * (1 - air.y) : -0.012) - dt * air.y * (0.004 + 0.016 * heat + 0.05 * Math.max(0, speed - 3)), 0, 1);
  air.z = clamp(air.z + dt * (o.dust > 0.02 ? 0.06 * o.dust * (1 - air.z) : -0.003) - dt * 0.06 * o.rain * air.z, 0, 1);
  const ground = Math.max(o.lying > 0.1 ? 0.5 + 0.5 * o.lying : 0, o.rain > 0.02 && o.wet > 0.3 ? o.wet : 0, o.dust);
  if (down && ground > 0) air.w = clamp(air.w + dt * ground * (0.55 + 0.25 * speed), 0, 0.95);
  else air.w = clamp(air.w - dt * (o.lying > 0.1 ? 0.03 + 0.012 * speed : 0.003 + 0.02 * o.rain * air.x), 0, 1);
}
