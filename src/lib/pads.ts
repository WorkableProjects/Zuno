/**
 * Every controller that is plugged in, in one place: which one is in somebody's hands, the same button in the same spot on each of
 * them, and a look at them often enough that a quick tap is never missed.
 */
type Pad = Gamepad;
const down = (p: Pad) => p.buttons.reduce((n, b, i) => (b.pressed || b.value > 0.5 ? n | (1 << i) : n), 0);

/** Firefox on Linux hands an Xbox controller over as the system numbers it: triggers and arrows are axes, and the middle buttons sit elsewhere. */
export function standard(p: Pad): Pad {
  if (p.mapping === "standard" || p.buttons.length !== 11 || p.axes.length !== 8 || !/xbox|x-box|xinput|045e/i.test(p.id)) return p;
  const is = (on: boolean, value = on ? 1 : 0): GamepadButton => ({ pressed: on, touched: on, value });
  // A trigger rests at -1, and says 0 until it has been touched for the first time.
  const trigger = (n: number) => { const v = p.axes[n] ? (p.axes[n] + 1) / 2 : 0; return is(v > 0.34, v); };
  const b = p.buttons, x = p.axes[6], y = p.axes[7];
  return {
    id: p.id, index: p.index, connected: p.connected, mapping: "standard", timestamp: p.timestamp, vibrationActuator: p.vibrationActuator,
    axes: [p.axes[0], p.axes[1], p.axes[3], p.axes[4]],
    buttons: [b[0], b[1], b[2], b[3], b[4], b[5], trigger(2), trigger(5), b[6], b[7], b[9], b[10], is(y < -0.5), is(y > 0.5), is(x < -0.5), is(x > 0.5), b[8]],
  } as unknown as Pad;
}

const was = new Map<number, number>();
let mine: number | null = null;
/** The connected ones, first the one a button was last pressed on. Another device that only sits there never gets in front of it. */
export function inHand(list: ArrayLike<Pad | null>): Pad[] {
  const on = Array.from(list).filter((p): p is Pad => !!p && p.connected !== false).map(standard);
  for (const p of on) {
    const now = down(p), before = was.get(p.index);
    // One that says a button is down from the start may be stuck: it only counts while nobody else has pressed anything.
    if (before === undefined ? now && mine === null : now & ~before) mine = p.index;
    was.set(p.index, now);
  }
  for (const i of was.keys()) if (!on.some((p) => p.index === i)) { was.delete(i); if (mine === i) mine = null; }
  const rank = (p: Pad) => (p.index === mine ? 0 : p.mapping === "standard" ? 1 : 2);
  return on.sort((a, b) => rank(a) - rank(b));
}
export const padsNow = (): Pad[] => (typeof navigator === "undefined" || !navigator.getGamepads ? [] : inHand(navigator.getGamepads()));

/** Milliseconds between two looks. */
const LOOK = 8;
/** Looks for as long as a controller is connected, more often than pictures are drawn. Costs nothing without one. Call what it returns to stop. */
export function watchPads(look: (p: Pad, t: number) => void): () => void {
  let id = 0;
  const once = () => { const p = padsNow()[0]; if (p) look(p, performance.now()); else { window.clearInterval(id); id = 0; } };
  const start = () => { if (!id) id = window.setInterval(once, LOOK); };
  window.addEventListener("gamepadconnected", start);
  if (padsNow().length) start();
  return () => { window.removeEventListener("gamepadconnected", start); window.clearInterval(id); };
}
