/** The motion system: four speeds, a few helpers built on the Web Animations API, and the Director that runs big moments. */

export const MS = { instant: 80, quick: 180, move: 320, stage: 700 } as const;
export const EASE = { out: "cubic-bezier(0.16, 1, 0.3, 1)", in: "cubic-bezier(0.5, 0, 0.75, 0)", slam: "cubic-bezier(0.2, 1.4, 0.4, 1)", soft: "cubic-bezier(0.45, 0, 0.55, 1)" } as const;

/** The game's own setting wins over the system's. */
export function reducedMotion(): boolean {
  if (typeof document === "undefined") return true;
  const set = document.documentElement.dataset.motion;
  if (set === "reduced") return true;
  if (set === "full") return false;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Frame = { transform?: string; opacity?: number };
/** Animates transform and opacity only. With reduced motion the movement is dropped and the fade stays. */
export function play(el: Element | null | undefined, from: Frame, to: Frame, o: { ms?: number; delay?: number; ease?: string } = {}): Animation | null {
  if (!el || typeof (el as HTMLElement).animate !== "function") return null;
  const still = reducedMotion();
  const a: Frame = still ? { opacity: from.opacity ?? 0 } : from;
  const b: Frame = still ? { opacity: to.opacity ?? 1 } : to;
  return (el as HTMLElement).animate([a, b] as Keyframe[], { duration: still ? MS.quick : o.ms ?? MS.move, delay: still ? 0 : o.delay ?? 0, easing: o.ease ?? EASE.out, fill: "backwards" });
}

/** Moves an element from where it was to where it is now. */
export function flip(el: HTMLElement | null, was: DOMRect | { left: number; top: number; width: number; height: number } | undefined, o: { ms?: number; delay?: number; scale?: boolean; ease?: string } = {}) {
  if (!el || !was || reducedMotion()) return null;
  const now = el.getBoundingClientRect();
  const dx = was.left - now.left, dy = was.top - now.top;
  const s = o.scale && now.width ? was.width / now.width : 1;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(s - 1) < 0.01) return null;
  el.style.transformOrigin = "0 0";
  return play(el, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: "none" }, { ms: o.ms ?? MS.move, delay: o.delay, ease: o.ease });
}

// ---------------------------------------------------------------------------
// Director

export interface SceneSpec {
  /** Kind of scene. Long scenes play in full once per kind, then use the short length. */
  id: string;
  /** Length in ms the first time. Moments run 1500 to 3000, scenes 5000 to 20000. */
  full: number;
  /** Length after that. Defaults to `full` for moments and 2000 for scenes. */
  short?: number;
  /** What a screen reader hears, and the whole story in one line. */
  summary: string;
  /** Anything the scene host needs to draw it. */
  data?: unknown;
  /** Moments left waiting are dropped when a newer scene of the same id arrives. */
  replaces?: boolean;
}
export interface RunningScene extends SceneSpec { key: number; brief: boolean; still: boolean; ms: number }

export interface SeenStore { has(id: string): boolean; add(id: string): void }
const SEEN_KEY = "gridiron.scenes";
export const localSeen: SeenStore = {
  has(id) { try { return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]).includes(id); } catch { return false; } },
  add(id) { try { const l = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]; if (!l.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...l, id])); } catch { /* storage unavailable */ } },
};

/**
 * Runs one scene at a time. Queue with `play`, end the current one with `skip`, drop everything with `clear`.
 * It never holds game state: whatever a scene shows was applied and saved before `play` was called.
 */
export class Director {
  current: RunningScene | null = null;
  private queue: Array<{ s: SceneSpec; done: () => void }> = [];
  private done: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private subs = new Set<() => void>();
  private key = 0;
  private seen: SeenStore;
  private still: () => boolean;
  constructor(seen: SeenStore = localSeen, still: () => boolean = reducedMotion) {
    this.seen = seen;
    this.still = still;
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.current;
  get waiting() { return this.queue.length; }

  /** Resolves when the scene has ended, been skipped or been dropped. */
  play(s: SceneSpec): Promise<void> {
    return new Promise((done) => {
      if (s.replaces) this.queue = this.queue.filter((q) => (q.s.id === s.id ? (q.done(), false) : true));
      this.queue.push({ s, done });
      if (!this.current) this.next();
    });
  }
  /** Ends the current scene now. */
  skip = () => { if (this.current) this.finish(); };
  clear = () => {
    const q = this.queue;
    this.queue = [];
    q.forEach((x) => x.done());
    this.skip();
  };

  private next() {
    const q = this.queue.shift();
    if (!q) { this.emit(); return; }
    const scene = q.s.full >= 5000;
    const brief = scene && this.seen.has(q.s.id);
    const ms = this.still() ? Math.min(q.s.full, 2200) : brief ? q.s.short ?? 2000 : q.s.full;
    if (scene) this.seen.add(q.s.id);
    this.current = { ...q.s, key: ++this.key, brief, still: this.still(), ms };
    this.done = q.done;
    this.timer = setTimeout(() => this.finish(), ms);
    this.emit();
  }
  private finish() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const d = this.done;
    this.done = null;
    this.current = null;
    d?.();
    // `done` may have queued something new; start whatever is next.
    if (!this.current) this.next();
  }
  private emit() { this.subs.forEach((f) => f()); }
}

/** One director for the whole game: menus and matches queue on the same one. */
export const director = new Director();
