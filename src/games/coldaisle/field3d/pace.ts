/**
 * Renderer sizing, WebGL2 capability probe, and automatic pace governor.
 * Mirrors src/games/gridiron/field3d/fit.ts and stage.ts (no player quality toggle).
 */
import type { WebGLRenderer } from "three";

export interface QualityStep {
  readonly label: "high" | "medium" | "low";
  readonly ratio: number;
  readonly shadow: number;
  readonly mostPixels: number;
  readonly motes: boolean;
}

export const STEPS: readonly QualityStep[] = [
  { label: "high", ratio: 2, shadow: 2048, mostPixels: 2.6, motes: true },
  { label: "high", ratio: 1.5, shadow: 2048, mostPixels: 2.0, motes: true },
  { label: "medium", ratio: 1.25, shadow: 1024, mostPixels: 1.5, motes: true },
  { label: "medium", ratio: 1.0, shadow: 1024, mostPixels: 1.1, motes: false },
  { label: "low", ratio: 0.85, shadow: 512, mostPixels: 0.8, motes: false },
];

const lastSize = new WeakMap<WebGLRenderer, string>();

/** Only resizes the WebGL drawing buffer when dimensions or pixel ratio actually changed. */
export function fit(renderer: WebGLRenderer, width: number, height: number): void {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const key = `${w}x${h}@${renderer.getPixelRatio().toFixed(3)}`;
  if (lastSize.get(renderer) === key) return;
  lastSize.set(renderer, key);
  renderer.setSize(w, h, false);
}

/** Device pixel ratio bounded by both the screen and the current governor step. */
export function ratioFor(width: number, height: number, dpr: number, step: QualityStep): number {
  const budget = Math.sqrt((step.mostPixels * 1e6) / Math.max(1, width * height));
  return Math.max(0.5, Math.min(2, dpr || 1, step.ratio, budget));
}

/** Pure frame-time governor that steps quality down when a device struggles. */
export class Pace {
  step: number;
  private mean = 16;
  private bad = 0;
  private good = 0;
  private floor = 0;
  private stuck = 0;

  constructor(start = 0, readonly last = STEPS.length - 1, private readonly slowMs = 26) {
    this.step = Math.max(0, Math.min(last, start));
  }

  frame(ms: number): boolean {
    if (ms > 400) {
      if (++this.stuck < 4 || this.step >= this.last) return false;
      this.stuck = 0;
      this.bad = 0;
      this.mean = 18;
      this.floor = this.step = this.last;
      return true;
    }
    this.stuck = 0;
    this.mean += (ms - this.mean) * 0.08;
    this.bad = this.mean > this.slowMs ? this.bad + ms : 0;
    this.good = this.mean < 17.5 ? this.good + ms : 0;
    if (this.bad > 950 && this.step < this.last) {
      this.step++;
      this.floor = this.step;
      this.bad = 0;
      this.mean = 18;
      return true;
    }
    if (this.good > 18000 && this.step > this.floor) {
      this.step--;
      this.good = 0;
      return true;
    }
    return false;
  }

  current(): QualityStep {
    return STEPS[this.step];
  }
}

let cachedWebGL2: boolean | null = null;

/** Checks whether WebGL2 can be initialized in this browser without leaking a context. */
export function hasWebGL2(): boolean {
  if (typeof document === "undefined") return false;
  if (cachedWebGL2 !== null) return cachedWebGL2;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 4;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
    if (!gl) {
      cachedWebGL2 = false;
      return false;
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedWebGL2 = true;
    return true;
  } catch {
    cachedWebGL2 = false;
    return false;
  }
}
