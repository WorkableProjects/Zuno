/** Arrow-key and controller movement: focus goes to the nearest control in the direction pressed. */
import { useEffect, useRef } from "react";
import { findDualSense } from "../control/dualsense";
import { isDualSense } from "../sim/control/pad";

const STOPS = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
export type Dir = "left" | "right" | "up" | "down";

const seen = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1 && !el.closest("[inert],[hidden]") && getComputedStyle(el).visibility !== "hidden";
};

/** Picks the best next stop from rectangles alone, so it can be tested without a browser. */
export function nearest(from: { left: number; top: number; right: number; bottom: number }, to: Array<{ left: number; top: number; right: number; bottom: number }>, dir: Dir): number {
  const cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
  let best = -1, score = Infinity;
  to.forEach((r, i) => {
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    const ahead = dir === "right" ? r.left - from.right : dir === "left" ? from.left - r.right : dir === "down" ? r.top - from.bottom : from.top - r.bottom;
    const forward = dir === "right" ? x - cx : dir === "left" ? cx - x : dir === "down" ? y - cy : cy - y;
    if (forward <= 1 || ahead < -Math.min(12, (dir === "left" || dir === "right" ? from.right - from.left : from.bottom - from.top) / 2)) return;
    const overlap = dir === "left" || dir === "right" ? Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top) : Math.min(from.right, r.right) - Math.max(from.left, r.left);
    const side = dir === "left" || dir === "right" ? Math.abs(y - cy) : Math.abs(x - cx);
    const s = Math.max(0, ahead) + (overlap > 0 ? side * 0.25 : side * 2.2 + 60);
    if (s < score) { score = s; best = i; }
  });
  return best;
}

export function moveFocus(dir: Dir): boolean {
  const scopes = document.querySelectorAll<HTMLElement>("[data-nav-scope]");
  const root = scopes.length ? scopes[scopes.length - 1] : document.querySelector<HTMLElement>(".gx") ?? document.querySelector<HTMLElement>(".gr-gameday .gd-main");
  if (!root) return false;
  const stops = Array.from(root.querySelectorAll<HTMLElement>(STOPS)).filter((e) => e.tabIndex >= 0 && seen(e) && !(e.getAttribute("role") === "region" && e.scrollWidth <= e.clientWidth + 1));
  if (!stops.length) return false;
  const here = document.activeElement as HTMLElement | null;
  if (!here || !root.contains(here)) { stops[0].focus(); return true; }
  const rest = stops.filter((s) => s !== here && !s.contains(here));
  const i = nearest(here.getBoundingClientRect(), rest.map((e) => e.getBoundingClientRect()), dir);
  if (i < 0) return false;
  rest[i].focus({ preventScroll: true });
  rest[i].scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

export const PAD_KEYS: Record<string, string> = { Q: "LB", E: "RB", Enter: "A", Esc: "B", N: "Y", "Ctrl K": "X", Arrows: "Pad" };
/** The same buttons by the names a PS5 controller gives them. */
const PS_KEYS: Record<string, string> = { Q: "L1", E: "R1", Enter: "✕", Esc: "○", N: "△", "Ctrl K": "□", Arrows: "D-pad" };
export const padKey = (k: string): string => (findDualSense() ? PS_KEYS[k] : PAD_KEYS[k]) ?? k;
export type PadAction = "left" | "right" | "up" | "down" | "select" | "back" | "news" | "find" | "prev" | "next" | "menu" | "timeout";
const BUTTON: Partial<Record<number, PadAction>> = { 0: "select", 1: "back", 2: "find", 3: "news", 4: "prev", 5: "next", 6: "timeout", 9: "menu", 17: "timeout", 12: "up", 13: "down", 14: "left", 15: "right" };

/** Reads a connected controller. Does nothing, and costs nothing, until one is plugged in. */
export function usePad(on: (a: PadAction) => void, active: (used: boolean) => void) {
  const cb = useRef(on);
  cb.current = on;
  useEffect(() => {
    let raf = 0;
    const held = new Map<string, number>();
    const fire = (key: string, down: boolean, a: PadAction, t: number, repeat: boolean) => {
      const at = held.get(key);
      if (!down) { held.delete(key); return; }
      if (at === undefined) { held.set(key, t + 380); active(true); cb.current(a); }
      else if (repeat && t > at) { held.set(key, t + 110); cb.current(a); }
    };
    const loop = (t: number) => {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      if (!pad) { raf = 0; return; }
      pad.buttons.forEach((b, i) => { const a = i === 6 && isDualSense(pad.id) ? undefined : BUTTON[i]; if (a) fire(`b${i}`, b.pressed, a, t, i >= 12); });
      const [x = 0, y = 0] = pad.axes;
      fire("x-", x < -0.6, "left", t, true); fire("x+", x > 0.6, "right", t, true);
      fire("y-", y < -0.6, "up", t, true); fire("y+", y > 0.6, "down", t, true);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
    window.addEventListener("gamepadconnected", start);
    if (Array.from(navigator.getGamepads?.() ?? []).some(Boolean)) start();
    return () => { window.removeEventListener("gamepadconnected", start); cancelAnimationFrame(raf); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
