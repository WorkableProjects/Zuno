/** Standard game controllers for the picker. Costs nothing until one is plugged in. */
import { useEffect, useRef } from "react";
import { claimPad, movePad, padRoot, pressPad, type Dir } from "../../../components/navigation/padNav";

export type PadKey = "left" | "right" | "up" | "down" | "a" | "b" | "x" | "y" | "lb" | "rb" | "lt" | "rt" | "start";
const BUTTON: Partial<Record<number, PadKey>> = { 0: "a", 1: "b", 2: "x", 3: "y", 4: "lb", 5: "rb", 6: "lt", 7: "rt", 9: "start", 12: "up", 13: "down", 14: "left", 15: "right" };

export function usePad(on: (k: PadKey) => void, active = true) {
  const cb = useRef(on);
  cb.current = on;
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !navigator.getGamepads) return;
    let raf = 0;
    const free = claimPad();
    const held = new Map<string, number>();
    const pads = () => Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p);
    // Whatever is down when the picker opens was meant for something else.
    for (const p of pads()) p.buttons.forEach((b, i) => { if (b.pressed) held.set(`b${i}`, Infinity); });
    const press = (id: string, down: boolean, key: PadKey, t: number, repeat: boolean) => {
      const next = held.get(id);
      if (!down) held.delete(id);
      else if (next === undefined) {
        held.set(id, t + 380);
        cb.current(key);
      } else if (repeat && t > next) {
        held.set(id, t + 130);
        cb.current(key);
      }
    };
    const loop = (t: number) => {
      const pad = pads()[0];
      raf = pad ? requestAnimationFrame(loop) : 0;
      if (!pad) return;
      pad.buttons.forEach((b, i) => { const k = BUTTON[i]; if (k) press(`b${i}`, b.pressed, k, t, i >= 12 && i < 16); });
      const [x = 0, y = 0] = pad.axes;
      press("x-", x < -0.6, "left", t, true);
      press("x+", x > 0.6, "right", t, true);
      press("y-", y < -0.6, "up", t, true);
      press("y+", y > 0.6, "down", t, true);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
    window.addEventListener("gamepadconnected", start);
    if (pads().length) start();
    return () => {
      free();
      window.removeEventListener("gamepadconnected", start);
      cancelAnimationFrame(raf);
    };
  }, [active]);
}

/** Whether a controller is connected at all. */
export const anyPad = () => typeof navigator !== "undefined" && Array.from(navigator.getGamepads?.() ?? []).some(Boolean);
/**
 * The controls around a list of cards: up from the first row leads out to them, and there the arrows, X and Circle mean what they
 * mean in any menu. Returns true when the press was for them and not for the cards.
 */
export function aroundCards(k: PadKey, cards: HTMLElement | null, top: boolean): boolean {
  if (!cards) return false;
  const root = padRoot(cards.closest<HTMLElement>(".gr-call") ?? cards.closest<HTMLElement>(".gp-picker") ?? document.body), at = document.activeElement;
  const home = () => cards.querySelector<HTMLElement>('.is-sel button, [tabindex="0"], button')?.focus({ preventScroll: true });
  const out = !!at && at !== document.body && root.contains(at) && !cards.contains(at);
  if (!out) {
    if (k !== "up" || !top) return false;
    home();
    return movePad("up", root);
  }
  if (k === "up" || k === "down" || k === "left" || k === "right") { movePad(k as Dir, root); return true; }
  if (k === "a") { pressPad(root); return true; }
  if (k === "b") {
    // Something open under a button closes first.
    if (root.querySelector(".qb-pop")) window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    else home();
    return true;
  }
  return false;
}
