/**
 * What the hands are doing on a controller, moment by moment: buttons going down and up, how long they were held, second taps,
 * and the right stick flicked one way or rolled round. It knows nothing about football. Pure, so it can be tested without a pad.
 */
export const BTN = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, create: 8, options: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15, ps: 16, touch: 17 } as const;
export type Btn = keyof typeof BTN;
const NAMES = Object.keys(BTN) as Btn[];

/** One reading. Sticks are -1 to 1 with up and right positive. */
export interface PadState { /** One bit for each button that is down. */ b: number; lx: number; ly: number; rx: number; ry: number }
export const REST: PadState = { b: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
export type Way = "up" | "down" | "left" | "right" | "upleft" | "upright" | "downleft" | "downright";
export type PadEvent =
  | { k: "down"; b: Btn; /** The second tap within a moment. */ again: boolean }
  | { k: "up"; b: Btn; held: number }
  | { k: "flick"; way: Way; x: number; y: number }
  | { k: "roll"; side: 1 | -1 };

/** Seconds between two taps that still make a double tap, and that a press may last and still be a tap. */
export const DOUBLE = 0.32, TAP = 0.2;
const OUT = 0.62, HOME = 0.34;
const WAYS: Way[] = ["right", "upright", "up", "upleft", "left", "downleft", "down", "downright"];
export const bit = (b: Btn) => 1 << BTN[b];

/** The middle of a stick is never quite still, and a thumb never quite reaches the edge. */
export function stick(x: number, y: number, dead = 0.16): { x: number; y: number } {
  const l = Math.sqrt(x * x + y * y);
  if (l < dead) return { x: 0, y: 0 };
  const k = Math.min(1, (l - dead) / (0.94 - dead)) / l;
  return { x: x * k, y: y * k };
}

export class PadReader {
  now: PadState = REST;
  private since: Partial<Record<Btn, number>> = {};
  private last: Partial<Record<Btn, number>> = {};
  private out = false;
  private turned = 0;
  private at: [number, number] = [0, 0];
  private rolled = false;
  held(b: Btn) { return (this.now.b & bit(b)) !== 0; }
  /** Seconds it has been down. */
  age(b: Btn, t: number) { return this.held(b) ? t - (this.since[b] ?? t) : 0; }

  read(s: PadState, t: number): PadEvent[] {
    const ev: PadEvent[] = [], was = this.now.b;
    this.now = s;
    for (const b of NAMES) {
      const m = bit(b);
      if ((s.b & m) && !(was & m)) {
        const again = t - (this.last[b] ?? -9) < DOUBLE;
        ev.push({ k: "down", b, again });
        this.since[b] = t;
        // A third tap starts over.
        this.last[b] = again ? -9 : t;
      } else if (!(s.b & m) && (was & m)) ev.push({ k: "up", b, held: t - (this.since[b] ?? t) });
    }
    const l = Math.sqrt(s.rx * s.rx + s.ry * s.ry);
    if (!this.out && l > OUT) {
      this.out = true;
      this.turned = 0;
      this.rolled = false;
      this.at = [s.rx / l, s.ry / l];
      // Eight ways, without asking for an angle.
      const [ax, ay] = [Math.abs(s.rx), Math.abs(s.ry)];
      const way: Way = ax > 2.2 * ay ? (s.rx > 0 ? "right" : "left") : ay > 2.2 * ax ? (s.ry > 0 ? "up" : "down") : `${s.ry > 0 ? "up" : "down"}${s.rx > 0 ? "right" : "left"}`;
      ev.push({ k: "flick", way, x: s.rx / l, y: s.ry / l });
    } else if (this.out && l < HOME) this.out = false;
    else if (this.out && l > 0.5 && !this.rolled) {
      const [x, y] = [s.rx / l, s.ry / l];
      // For small steps the cross product is the angle turned.
      this.turned += this.at[0] * y - this.at[1] * x;
      this.at = [x, y];
      if (Math.abs(this.turned) > 1.25) { this.rolled = true; ev.push({ k: "roll", side: this.turned < 0 ? 1 : -1 }); }
    }
    return ev;
  }
}
export const isWay = (w: Way, ...list: Array<"up" | "down" | "left" | "right">) => list.some((x) => w.includes(x)) && WAYS.includes(w);

/** `keys` is a keyboard: the left hand moves and the right one has the four face buttons where they are on a controller. */
export type PadKind = "ps" | "xbox" | "keys";
export const KEYBOARD: Record<string, Btn> = { KeyK: "cross", Space: "cross", KeyL: "circle", KeyJ: "square", KeyI: "triangle", KeyU: "l1", KeyO: "r1", KeyH: "l2", ShiftLeft: "r2", ShiftRight: "r2", KeyP: "r3", KeyT: "touch", Escape: "options", Digit1: "left", Digit2: "right", Digit3: "up", Digit4: "down" };
/** Browsers name a controller in their own ways, but the maker's numbers are always the same. */
export function isDualSense(id: string): boolean {
  const s = id.toLowerCase();
  return s.includes("dualsense") || (/054c/.test(s) && /0ce6|0df2/.test(s));
}
/** Any Xbox controller, from the 360's on, and the many others that present themselves as one. */
export const isXbox = (id: string): boolean => /xbox|x-box|xinput|045e/i.test(id);
/** The controllers that play the game, by whose buttons they have. Null for one that only moves through menus. */
export const padKind = (id: string): PadKind | null => (isDualSense(id) ? "ps" : isXbox(id) ? "xbox" : null);
/** The same for a real one. Many are sold under a name of their own: with the usual layout it plays like an Xbox controller, or like a PlayStation one if Sony made it. */
export const kindOfPad = (p: { id?: string; mapping?: string }): PadKind | null => padKind(p.id ?? "") ?? (p.mapping !== "standard" ? null : /054c|dualshock|playstation/i.test(p.id ?? "") ? "ps" : "xbox");

const NAMES_ON: Record<PadKind, Record<string, string>> = {
  ps: { cross: "✕", circle: "○", square: "□", triangle: "△", l1: "L1", r1: "R1", l2: "L2", r2: "R2", l3: "L3", r3: "R3", touch: "Touchpad" },
  xbox: { cross: "A", circle: "B", square: "X", triangle: "Y", l1: "LB", r1: "RB", l2: "LT", r2: "RT", l3: "LS", r3: "RS", touch: "View" },
  keys: { cross: "K", circle: "L", square: "J", triangle: "I", l1: "U", r1: "O", l2: "H", r2: "Shift", l3: "nothing", r3: "P", touch: "T" },
};
/** Words with buttons in them, written `{l1}`, for the controller in his hands. */
export const padWords = (text: string, kind: PadKind): string => text.replace(/\{(\w+)\}/g, (all, k: string) => NAMES_ON[kind][k] ?? all);
