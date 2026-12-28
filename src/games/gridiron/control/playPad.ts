/** The controller he plays with, a PlayStation 5 or an Xbox one: finding it, reading it, and letting it shake. Nothing runs until one is connected. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { bit, BTN, KEYBOARD, padKind, type Btn, type PadKind, type PadState } from "../sim/control/pad";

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

// ---------- the keyboard, for whoever has no controller ----------
const down = new Set<string>(), KEYS_ON = "gridiron.keys", keyed = new Set<() => void>();
let keysOn = false;
try { keysOn = localStorage.getItem(KEYS_ON) === "1"; } catch { /* only a convenience */ }
/** Plays with the keyboard while no controller is connected. */
export function setKeyPlay(on: boolean) {
  keysOn = on;
  try { localStorage.setItem(KEYS_ON, on ? "1" : "0"); } catch { /* only a convenience */ }
  keyed.forEach((f) => f());
  heldNow();
}
export const keyPlay = () => keysOn;
const MOVES: Record<string, [number, number, "l" | "r"]> = { KeyW: [0, 1, "l"], KeyS: [0, -1, "l"], KeyA: [-1, 0, "l"], KeyD: [1, 0, "l"], ArrowUp: [0, 1, "r"], ArrowDown: [0, -1, "r"], ArrowLeft: [-1, 0, "r"], ArrowRight: [1, 0, "r"] };
function readKeys(): PadState {
  const s = { b: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
  for (const k of down) {
    if (KEYBOARD[k]) s.b |= bit(KEYBOARD[k]);
    const m = MOVES[k];
    if (m) { if (m[2] === "l") { s.lx += m[0]; s.ly += m[1]; } else { s.rx += m[0]; s.ry += m[1]; } }
  }
  const l = Math.hypot(s.lx, s.ly), r = Math.hypot(s.rx, s.ry);
  if (l > 1) { s.lx /= l; s.ly /= l; }
  if (r > 1) { s.rx /= r; s.ry /= r; }
  return s;
}
/** The keys belong to the player only while a play is in his hands. Menus and text boxes keep theirs. */
function hearKeys(heard: () => void) {
  const on = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !(KEYBOARD[e.code] || MOVES[e.code])) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el.tagName === "INPUT" && (el as HTMLInputElement).type === "text"))) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "keydown") down.add(e.code); else down.delete(e.code);
    heard();
  }, off = () => { down.clear(); heard(); };
  window.addEventListener("keydown", on, true);
  window.addEventListener("keyup", on, true);
  window.addEventListener("blur", off);
  return () => { window.removeEventListener("keydown", on, true); window.removeEventListener("keyup", on, true); window.removeEventListener("blur", off); off(); };
}

const KEPT = "gridiron.pad";
let kind: PadKind = (() => { try { return localStorage.getItem(KEPT) === "xbox" ? "xbox" : "ps"; } catch { return "ps"; } })();
const told = new Set<() => void>();
/** Whose buttons to draw: the controller he plays with now, or the one he played with last. */
function heldNow() {
  const p = findPlayPad(), now = p ? padKind(p.id) : keysOn ? "keys" : null;
  if (!now || now === kind) return;
  kind = now;
  try { if (kind !== "keys") localStorage.setItem(KEPT, kind); } catch { /* only a convenience */ }
  told.forEach((f) => f());
}
const watch = (f: () => void) => {
  if (!told.size) { window.addEventListener("gamepadconnected", heldNow); window.addEventListener("gamepaddisconnected", heldNow); heldNow(); }
  told.add(f);
  return () => { told.delete(f); if (!told.size) { window.removeEventListener("gamepadconnected", heldNow); window.removeEventListener("gamepaddisconnected", heldNow); } };
};
/** The same outside of a component. */
export const padNow = (): PadKind => kind;
export const usePadKind = (): PadKind => useSyncExternalStore(watch, () => kind, () => "ps");

/** Whether there is something to play with: a controller, or the keyboard when he has asked for it. Browsers only say so once a button on it has been pressed. */
export function usePlayPad(): boolean {
  const [on, setOn] = useState(() => findPlayPad() !== null || keysOn);
  useEffect(() => {
    const look = () => { setOn(findPlayPad() !== null || keysOn); heldNow(); };
    look();
    keyed.add(look);
    window.addEventListener("gamepadconnected", look);
    window.addEventListener("gamepaddisconnected", look);
    return () => { keyed.delete(look); window.removeEventListener("gamepadconnected", look); window.removeEventListener("gamepaddisconnected", look); };
  }, []);
  return on;
}
/** Milliseconds between two looks at the controller. */
const LOOK = 6;
/**
 * Hands over every new reading until it is told to stop. It looks far more often than the picture is drawn: a tap that starts and
 * ends between two pictures is still a tap, and on a slow computer there is a lot of time between two pictures. A key speaks for itself.
 */
export function feedPad(hear: (s: PadState) => void): () => void {
  let raf = 0, last: PadState | null = null, over = false;
  const look = () => {
    if (over) return;
    const p = findPlayPad();
    if (!p && !keysOn) return;
    heldNow();
    const s = p ? readPad(p) : readKeys();
    if (last && samePad(s, last)) return;
    last = s;
    hear(s);
  };
  const deaf = keysOn ? hearKeys(look) : null, often = setInterval(look, LOOK), loop = () => { raf = requestAnimationFrame(loop); look(); };
  raf = requestAnimationFrame(loop);
  return () => { over = true; cancelAnimationFrame(raf); clearInterval(often); deaf?.(); };
}
/** The same for as long as `on`. */
export function usePadFeed(on: boolean, hear: (s: PadState) => void) {
  const now = useRef(hear);
  now.current = hear;
  useEffect(() => (on ? feedPad((s) => now.current(s)) : undefined), [on]);
}
