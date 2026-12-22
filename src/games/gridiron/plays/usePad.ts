/** Standard game controllers for the picker. Costs nothing until one is plugged in. */
import { useEffect, useRef } from "react";

export type PadKey = "left" | "right" | "up" | "down" | "a" | "b" | "x" | "y" | "lb" | "rb" | "start";
const BUTTON: Partial<Record<number, PadKey>> = { 0: "a", 1: "b", 2: "x", 3: "y", 4: "lb", 5: "rb", 9: "start", 12: "up", 13: "down", 14: "left", 15: "right" };

export function usePad(on: (k: PadKey) => void, active = true) {
  const cb = useRef(on);
  cb.current = on;
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !navigator.getGamepads) return;
    let raf = 0;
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
      pad.buttons.forEach((b, i) => { const k = BUTTON[i]; if (k) press(`b${i}`, b.pressed, k, t, i >= 12); });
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
      window.removeEventListener("gamepadconnected", start);
      cancelAnimationFrame(raf);
    };
  }, [active]);
}
