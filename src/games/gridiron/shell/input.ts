/** The controller in the franchise menus and on game day. Where a press goes is worked out in one place for all of Zuno. */
import { useEffect, useRef } from "react";
import { claimPad, movePad, padRoot, type Dir } from "../../../components/navigation/padNav";
import { isDualSense } from "../sim/control/pad";
import { findPlayPad } from "../control/playPad";

export { nearest, type Dir } from "../../../components/navigation/padNav";

/** Everything inside the game's own frame, or whatever is open on top of it. */
export const gmRoot = () => padRoot(document.querySelector<HTMLElement>(".gx") ?? document.querySelector<HTMLElement>(".gr-gameday .gd-main") ?? document.body);
export const moveFocus = (dir: Dir): boolean => movePad(dir, gmRoot());

export const PAD_KEYS: Record<string, string> = { Q: "LB", E: "RB", Enter: "A", Esc: "B", N: "Y", "Ctrl K": "X", Arrows: "Pad" };
/** The same buttons by the names a PS5 controller gives them. */
const PS_KEYS: Record<string, string> = { Q: "L1", E: "R1", Enter: "✕", Esc: "○", N: "△", "Ctrl K": "□", Arrows: "D-pad" };
export const padKey = (k: string): string => { const p = findPlayPad(); return (p && isDualSense(p.id) ? PS_KEYS[k] : PAD_KEYS[k]) ?? k; };
export type PadAction = "left" | "right" | "up" | "down" | "select" | "back" | "news" | "find" | "prev" | "next" | "pageback" | "pagenext" | "menu" | "timeout";
const BUTTON: Partial<Record<number, PadAction>> = { 0: "select", 1: "back", 2: "find", 3: "news", 4: "prev", 5: "next", 6: "pageback", 7: "pagenext", 8: "timeout", 9: "menu", 17: "timeout", 12: "up", 13: "down", 14: "left", 15: "right" };
/** How long a button is held before it means something else. */
export const HOLD_MS = 550;

/** Reads a connected controller. Does nothing, and costs nothing, until one is plugged in. `onHold` hears a button that stays down. */
export function usePad(on: (a: PadAction) => void, active: (used: boolean) => void, onHold?: (a: PadAction) => void) {
  const cb = useRef(on), long = useRef(onHold);
  cb.current = on;
  long.current = onHold;
  useEffect(() => {
    let raf = 0;
    const free = claimPad(), held = new Map<string, number>(), since = new Map<string, number>();
    // Whatever is down when this starts was meant for something else.
    for (const p of Array.from(navigator.getGamepads?.() ?? [])) p?.buttons.forEach((b, i) => { if (b.pressed) held.set(`b${i}`, Infinity); });
    const fire = (key: string, down: boolean, a: PadAction, t: number, repeat: boolean) => {
      const at = held.get(key);
      if (!down) { held.delete(key); since.delete(key); return; }
      if (at === undefined) { held.set(key, t + 380); since.set(key, t); active(true); cb.current(a); }
      else if (repeat && t > at) { held.set(key, t + 110); cb.current(a); }
      const from = since.get(key);
      if (from !== undefined && t - from > HOLD_MS) { since.delete(key); long.current?.(a); }
    };
    const loop = (t: number) => {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      if (!pad) { raf = 0; return; }
      pad.buttons.forEach((b, i) => { const a = BUTTON[i]; if (a) fire(`b${i}`, b.pressed, a, t, i >= 12 && i < 16); });
      const [x = 0, y = 0] = pad.axes;
      fire("x-", x < -0.6, "left", t, true); fire("x+", x > 0.6, "right", t, true);
      fire("y-", y < -0.6, "up", t, true); fire("y+", y > 0.6, "down", t, true);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
    window.addEventListener("gamepadconnected", start);
    if (Array.from(navigator.getGamepads?.() ?? []).some(Boolean)) start();
    return () => { free(); window.removeEventListener("gamepadconnected", start); cancelAnimationFrame(raf); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
