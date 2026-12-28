import { flushSync } from "react-dom";
import { isReducedMotion } from "./reducedMotion";

export type NavDirection = "forward" | "back" | "up" | "down" | "theme";

type ViewTransition = { ready?: Promise<void>; finished: Promise<void>; skipTransition: () => void };
type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => ViewTransition };

let current: ViewTransition | null = null;
let startedAt = 0;
/** A press made while a transition was on screen. The browser gives those to the page itself, not to the button under it. */
let caught: { x: number; y: number; at: number } | null = null;
/** The second half of a double click on a tile is not a press on whatever the next page puts there. */
const DOUBLE_CLICK_MS = 320;
let generation = 0;
/** How long a transition may take to get going. */
const STUCK_MS = 600;

const MORPH = "zuno-morph";

// The control the person last pressed, so a morph starts from the card they actually chose.
let lastPressed: Element | null = null;
let lastPoint: { x: number; y: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      lastPressed = e.target as Element;
      lastPoint = { x: e.clientX, y: e.clientY };
      caught = null;
      if (!current || performance.now() - startedAt < DOUBLE_CLICK_MS) return;
      // Whoever is already pressing something has seen enough: jump to the end and let the press count.
      caught = { x: e.clientX, y: e.clientY, at: performance.now() };
      try {
        current.skipTransition();
      } catch {
        /* already done */
      }
    },
    { capture: true, passive: true },
  );
  window.addEventListener(
    "click",
    (e) => {
      const press = caught;
      caught = null;
      if (!press || performance.now() - press.at > 900) return;
      if (e.target !== document.documentElement && e.target !== document.body) return;
      // Two frames: the page takes its presses back once the snapshots are gone.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        document.elementFromPoint(press.x, press.y)?.closest<HTMLElement>("button, a[href], [role='button'], label, input, summary")?.click();
      }));
    },
    { capture: true, passive: true },
  );
  window.addEventListener(
    "keydown",
    () => {
      lastPressed = document.activeElement;
      lastPoint = null;
    },
    { capture: true, passive: true },
  );
}

function morphTarget(key: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-morph="${CSS.escape(key)}"]`)];
  const pressed = lastPressed?.closest("button, a, [role=button]");
  const chosen = pressed && all.find((el) => pressed.contains(el) || el.contains(pressed));
  if (chosen) return chosen;
  // Otherwise the first one that is actually on screen.
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) return el;
  }
  return null;
}

function clearMorphs() {
  document.querySelectorAll<HTMLElement>("[data-morph]").forEach((el) => {
    if (el.style.viewTransitionName) el.style.viewTransitionName = "";
  });
}

export interface TransitionOptions {
  /** A shared element key: the element with data-morph=key before the change grows/shrinks into the one after it. */
  morph?: string;
}

/**
 * Runs a screen change inside a View Transition. The app content lives in one
 * named "stage" group (above the live backdrop) and the top bar in its own
 * pinned group, so only the page itself moves. See motion.css for the motion.
 *
 * A change that lands while another is still playing skips the running one to
 * its end state and starts fresh, so fast clicks never snap or stack.
 * Browsers without the API simply update straight away.
 */
export function withScreenTransition(direction: NavDirection, update: () => void, options: TransitionOptions = {}): boolean {
  const doc = document as ViewTransitionDoc;
  // Behind the curtain of a game that is opening (launchShow.ts) nobody sees the change, so it is made at once.
  if (!doc.startViewTransition || "launching" in document.documentElement.dataset || document.visibilityState !== "visible" || isReducedMotion()) {
    if (current) {
      try {
        current.skipTransition();
      } catch {
        /* already done */
      }
    }
    update();
    return false;
  }
  if (current) {
    try {
      current.skipTransition();
    } catch {
      /* already done */
    }
    current = null;
    clearMorphs();
  }
  const root = document.documentElement;
  const id = ++generation;
  root.dataset.nav = direction;
  root.dataset.vt = "";
  if (direction === "theme") {
    // The wipe grows from the press point, or from the focused control when using the keyboard.
    const r = lastPressed?.getBoundingClientRect();
    const x = lastPoint?.x ?? (r ? r.left + r.width / 2 : window.innerWidth / 2);
    const y = lastPoint?.y ?? (r ? r.top + r.height / 2 : window.innerHeight / 2);
    root.style.setProperty("--wipe-x", `${Math.round(x)}px`);
    root.style.setProperty("--wipe-y", `${Math.round(y)}px`);
  }

  const from = options.morph ? morphTarget(options.morph) : null;
  if (from) from.style.viewTransitionName = MORPH;
  root.toggleAttribute("data-morphing", !!from);

  const done = () => {
    if (id !== generation) return;
    current = null;
    delete root.dataset.nav;
    delete root.dataset.vt;
    root.removeAttribute("data-morphing");
    clearMorphs();
  };

  try {
    startedAt = performance.now();
    let changed = false;
    const change = () => {
      if (changed) return;
      changed = true;
      flushSync(update);
      if (from) {
        from.style.viewTransitionName = "";
        const to = morphTarget(options.morph!);
        if (to) to.style.viewTransitionName = MORPH;
        else root.removeAttribute("data-morphing");
      }
    };
    const mine = (current = doc.startViewTransition(change));
    // The browser asks for the change only once it has drawn a frame. One that is too busy to draw must not keep the page from changing.
    window.setTimeout(() => {
      if (changed) return;
      change();
      try {
        mine.skipTransition();
      } catch {
        /* already done */
      }
    }, STUCK_MS);
    // One that is skipped says so by failing. The page has changed all the same.
    void mine.ready?.catch(() => undefined);
    void mine.finished.catch(() => undefined).finally(done);
    return true;
  } catch {
    done();
    update();
    return false;
  }
}

/** True while a screen transition is playing (used to hold back in-page entrance motion). */
export function transitioning(): boolean {
  return "vt" in document.documentElement.dataset;
}

/** Resolves when no screen transition is playing. Heavy work waits for it, so it never freezes one half-way. */
export async function settled(): Promise<void> {
  while (current) await current.finished.catch(() => undefined).then(() => new Promise((r) => setTimeout(r)));
}
