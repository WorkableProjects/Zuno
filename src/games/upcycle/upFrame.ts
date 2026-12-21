/**
 * The single requestAnimationFrame loop for UPCYCLE's pages (PLAN.md §13: one RAF loop).
 * Views subscribe with useFrame; the loop runs only while something is subscribed and stops on unmount.
 */
import { useEffect, useRef } from "react";

type FrameFn = (dtMs: number, nowMs: number) => void;
const subs = new Set<{ current: FrameFn }>();
let raf = 0;
let last = 0;

function loop(now: number) {
  const dt = last ? Math.min(100, now - last) : 16;
  last = now;
  for (const s of subs) {
    try {
      s.current(dt, now);
    } catch {
      /* a broken view never stops the others */
    }
  }
  raf = subs.size ? requestAnimationFrame(loop) : 0;
}

export function subscribeFrame(ref: { current: FrameFn }): () => void {
  subs.add(ref);
  if (!raf && typeof requestAnimationFrame !== "undefined") {
    last = 0;
    raf = requestAnimationFrame(loop);
  }
  return () => {
    subs.delete(ref);
    if (!subs.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

/** Runs `fn(dtMs, nowMs)` every frame while mounted and `active` is true. */
export function useFrame(fn: FrameFn, active = true): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => (active ? subscribeFrame(ref) : undefined), [active]);
}

/** True when the player asked for less motion (OS setting or Zuno's data-motion="reduce"). */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  const attr = document.documentElement.getAttribute("data-motion");
  if (attr === "reduce" || attr === "low") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
