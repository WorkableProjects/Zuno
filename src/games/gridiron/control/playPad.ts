/** The controller he plays with, a PlayStation 5 or an Xbox one: finding it, reading it, and letting it shake. Nothing runs until one is connected. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { bit, BTN, padKind, type Btn, type PadKind, type PadState } from "../sim/control/pad";

const pads = (): Gamepad[] => (typeof navigator === "undefined" || !navigator.getGamepads ? [] : Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p));
/** The one used last, when there are more. Any other kind of controller still moves through menus, but does not play. */
export const findPlayPad = (): Gamepad | null => pads().filter((p) => p.connected && padKind(p.id)).sort((a, b) => b.timestamp - a.timestamp)[0] ?? null;

/** One reading, in the shape the game wants it. */
export function readPad(p: Pick<Gamepad, "buttons" | "axes"> & { id?: string }): PadState {
  let b = 0;
  for (const k of Object.keys(BTN) as Btn[]) {
    const x = p.buttons[BTN[k]];
    // Triggers count from a third of the way down.
    if (x && (x.pressed || x.value > 0.34)) b |= bit(k);
  }
  // An Xbox controller has no touchpad: its View button does that work.
  if (p.id && padKind(p.id) === "xbox" && b & bit("create")) b = (b & ~bit("create")) | bit("touch");
  const at = (n: number) => { const v = p.axes[n] ?? 0; return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0; };
  return { b, lx: at(0), ly: -at(1), rx: at(2), ry: -at(3) };
}
export const samePad = (a: PadState, b: PadState) => a.b === b.b && a.lx === b.lx && a.ly === b.ly && a.rx === b.rx && a.ry === b.ry;

export function rumble(strong: number, weak: number, ms: number) {
  const m = findPlayPad()?.vibrationActuator;
  try { void m?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch(() => undefined); } catch { /* this browser cannot */ }
}

const KEPT = "gridiron.pad";
let kind: PadKind = (() => { try { return localStorage.getItem(KEPT) === "xbox" ? "xbox" : "ps"; } catch { return "ps"; } })();
const told = new Set<() => void>();
/** Whose buttons to draw: the controller he plays with now, or the one he played with last. */
function heldNow() {
  const p = findPlayPad(), now = p && padKind(p.id);
  if (!now || now === kind) return;
  kind = now;
  try { localStorage.setItem(KEPT, kind); } catch { /* only a convenience */ }
  told.forEach((f) => f());
}
const watch = (f: () => void) => {
  if (!told.size) { window.addEventListener("gamepadconnected", heldNow); window.addEventListener("gamepaddisconnected", heldNow); heldNow(); }
  told.add(f);
  return () => { told.delete(f); if (!told.size) { window.removeEventListener("gamepadconnected", heldNow); window.removeEventListener("gamepaddisconnected", heldNow); } };
};
export const usePadKind = (): PadKind => useSyncExternalStore(watch, () => kind, () => "ps");

/** Whether a controller that plays the game is connected right now. Browsers only say so once a button on it has been pressed. */
export function usePlayPad(): boolean {
  const [on, setOn] = useState(() => findPlayPad() !== null);
  useEffect(() => {
    const look = () => { setOn(findPlayPad() !== null); heldNow(); };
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
      const p = findPlayPad();
      if (!p) return;
      heldNow();
      const s = readPad(p);
      if (last && samePad(s, last)) return;
      last = s;
      hear(s);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}
