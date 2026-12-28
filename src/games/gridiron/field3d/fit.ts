/** Gives a renderer the size of its place, and only when that has changed: setting it, even to the same size, throws the whole drawing buffer away and makes a new one. */
import type { WebGLRenderer } from "three";

const last = new WeakMap<WebGLRenderer, string>();
export function fit(r: WebGLRenderer, w: number, h: number) {
  const now = `${w}x${h}@${r.getPixelRatio()}`;
  if (last.get(r) === now) return;
  last.set(r, now);
  r.setSize(w, h, false);
}
