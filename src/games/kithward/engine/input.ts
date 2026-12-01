/**
 * Input → actions (UX_UI_SPEC §2). Keyboard listeners, Gamepad API polling (called from the loop) and touch buttons all
 * feed one held-state table. `pressed` holds actions that went down since the last `endFrame()`.
 */
export type Action = "up" | "down" | "left" | "right" | "confirm" | "back" | "run" | "menu" | "party" | "log" | "repeat";

export const KEYMAP: Record<string, Action> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  KeyZ: "confirm", Enter: "confirm", Space: "confirm", NumpadEnter: "confirm",
  KeyX: "back", Escape: "back", Backspace: "back",
  ShiftLeft: "run", ShiftRight: "run",
  Tab: "menu", KeyM: "menu", KeyP: "party", KeyL: "log", KeyR: "repeat",
};

/** Standard gamepad buttons: A=0, B=1, Y=3, Start=9, d-pad 12–15. */
const PAD: Array<[number, Action]> = [[0, "confirm"], [1, "back"], [3, "party"], [9, "menu"], [12, "up"], [13, "down"], [14, "left"], [15, "right"]];

export const DIRS: Action[] = ["up", "down", "left", "right"];

export class Input {
  private held = new Map<Action, Set<string>>();
  pressed = new Set<Action>();
  private order: Action[] = [];
  private detach: (() => void) | null = null;
  private padHeld = new Set<string>();
  /** When false, keyboard events are ignored (a DOM menu has focus). */
  enabled = true;

  isHeld(a: Action): boolean {
    return (this.held.get(a)?.size ?? 0) > 0;
  }
  /** Most recently pressed direction that is still held. */
  dir(): "up" | "down" | "left" | "right" | null {
    for (let i = this.order.length - 1; i >= 0; i--) if (this.isHeld(this.order[i])) return this.order[i] as "up";
    return null;
  }
  down(a: Action, source: string): void {
    let s = this.held.get(a);
    if (!s) this.held.set(a, (s = new Set()));
    if (!s.size) {
      this.pressed.add(a);
      if (DIRS.includes(a)) this.order = [...this.order.filter((x) => x !== a), a];
    }
    s.add(source);
  }
  up(a: Action, source: string): void {
    this.held.get(a)?.delete(source);
  }
  releaseAll(): void {
    this.held.clear();
    this.pressed.clear();
  }
  endFrame(): void {
    this.pressed.clear();
  }

  attach(target: Window): void {
    this.detachAll();
    const kd = (e: KeyboardEvent) => {
      const a = KEYMAP[e.code];
      if (!a || !this.enabled) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      if (!e.repeat) this.down(a, `k:${e.code}`);
    };
    const ku = (e: KeyboardEvent) => {
      const a = KEYMAP[e.code];
      if (a) this.up(a, `k:${e.code}`);
    };
    const blur = () => this.releaseAll();
    target.addEventListener("keydown", kd);
    target.addEventListener("keyup", ku);
    target.addEventListener("blur", blur);
    this.detach = () => {
      target.removeEventListener("keydown", kd);
      target.removeEventListener("keyup", ku);
      target.removeEventListener("blur", blur);
    };
  }
  detachAll(): void {
    this.detach?.();
    this.detach = null;
    this.releaseAll();
  }

  /** Poll the first connected gamepad; call once per update. B held while moving = run (UX §2). */
  pollGamepad(nav: Navigator | undefined): void {
    const pads = nav?.getGamepads?.() ?? [];
    const pad = [...pads].find((p) => p && p.connected);
    const now = new Set<string>();
    if (pad) {
      for (const [i, a] of PAD) if (pad.buttons[i]?.pressed) now.add(`${a}`);
      const [x = 0, y = 0] = pad.axes;
      if (x < -0.5) now.add("left");
      if (x > 0.5) now.add("right");
      if (y < -0.5) now.add("up");
      if (y > 0.5) now.add("down");
      if (pad.buttons[1]?.pressed && (["up", "down", "left", "right"] as const).some((d) => now.has(d))) now.add("run");
    }
    for (const a of now) if (!this.padHeld.has(a)) this.down(a as Action, "pad");
    for (const a of this.padHeld) if (!now.has(a)) this.up(a as Action, "pad");
    this.padHeld = now;
  }
}
