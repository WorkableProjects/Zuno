/** The PlayStation 5 controller: finding it, reading it, and letting it shake. Nothing runs until one is connected. */
import { useEffect, useState } from "react";
import { bit, BTN, isDualSense, type Btn, type PadState } from "../sim/control/pad";

const pads = (): Gamepad[] => (typeof navigator === "undefined" || !navigator.getGamepads ? [] : Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p));
/** The first PS5 controller that is awake. Any other controller still moves through menus, but does not play. */
export const findDualSense = (): Gamepad | null => pads().find((p) => p.connected && isDualSense(p.id)) ?? null;

/** One reading, in the shape the game wants it. */
export function readPad(p: Pick<Gamepad, "buttons" | "axes">): PadState {
  let b = 0;
  for (const k of Object.keys(BTN) as Btn[]) {
    const x = p.buttons[BTN[k]];
    // Triggers count from a third of the way down.
    if (x && (x.pressed || x.value > 0.34)) b |= bit(k);
  }
  const at = (n: number) => { const v = p.axes[n] ?? 0; return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; };
  return { b, lx: at(0), ly: -at(1), rx: at(2), ry: -at(3) };
}
export const samePad = (a: PadState, b: PadState) => a.b === b.b && a.lx === b.lx && a.ly === b.ly && a.rx === b.rx && a.ry === b.ry;

export function rumble(strong: number, weak: number, ms: number) {
  const m = findDualSense()?.vibrationActuator;
  try { void m?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch(() => undefined); } catch { /* this browser cannot */ }
}

/** Whether a PS5 controller is connected right now. Browsers only say so once a button on it has been pressed. */
export function useDualSense(): boolean {
  const [on, setOn] = useState(() => findDualSense() !== null);
  useEffect(() => {
    const look = () => setOn(findDualSense() !== null);
    look();
    window.addEventListener("gamepadconnected", look);
    window.addEventListener("gamepaddisconnected", look);
    return () => { window.removeEventListener("gamepadconnected", look); window.removeEventListener("gamepaddisconnected", look); };
  }, []);
  return on;
}
/** Hands over every new reading, once a picture, for as long as `on`. */
export function usePadFeed(on: boolean, hear: (s: PadState) => void) {
  useEffect(() => {
    if (!on) return;
    let raf = 0, last: PadState | null = null;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = findDualSense();
      if (!p) return;
      const s = readPad(p);
      if (last && samePad(s, last)) return;
      last = s;
      hear(s);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}
