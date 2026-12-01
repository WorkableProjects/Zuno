/**
 * One RAF loop with a fixed 60 Hz update and one render per frame (TECHNICAL_PLAN §6).
 * Timing functions are injected so the loop is testable; it stops when the page is hidden and on stop().
 */
export const STEP_MS = 1000 / 60;
const MAX_STEPS = 5;

export interface LoopDeps {
  raf: (cb: (t: number) => void) => number;
  caf: (id: number) => void;
  now: () => number;
  /** Subscribe to page visibility; returns an unsubscribe. */
  onVisibility?: (cb: (hidden: boolean) => void) => () => void;
}

export interface Loop {
  stop: () => void;
  running: () => boolean;
}

export function browserLoopDeps(): LoopDeps {
  return {
    raf: (cb) => requestAnimationFrame(cb),
    caf: (id) => cancelAnimationFrame(id),
    now: () => performance.now(),
    onVisibility: (cb) => {
      const h = () => cb(document.hidden);
      document.addEventListener("visibilitychange", h);
      return () => document.removeEventListener("visibilitychange", h);
    },
  };
}

export function startLoop(update: (frame: number) => void, render: (alpha: number) => void, deps: LoopDeps): Loop {
  let id = 0;
  let last = deps.now();
  let acc = 0;
  let frame = 0;
  let live = true;
  let paused = false;
  const tick = (t: number) => {
    if (!live || paused) return;
    acc += Math.min(250, t - last);
    last = t;
    let n = 0;
    while (acc >= STEP_MS && n < MAX_STEPS) {
      update(frame++);
      acc -= STEP_MS;
      n++;
    }
    if (n === MAX_STEPS) acc = 0;
    render(acc / STEP_MS);
    id = deps.raf(tick);
  };
  const unVis = deps.onVisibility?.((hidden) => {
    if (!live) return;
    if (hidden) {
      paused = true;
      deps.caf(id);
    } else if (paused) {
      paused = false;
      last = deps.now();
      acc = 0;
      id = deps.raf(tick);
    }
  });
  id = deps.raf(tick);
  return {
    stop: () => {
      live = false;
      deps.caf(id);
      unVis?.();
    },
    running: () => live && !paused,
  };
}
