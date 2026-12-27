import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { cachedRect, cancelWrite, forgetRect, writeNextFrame } from "../../lib/pointerFrame";
import { isReducedMotion } from "../../lib/reducedMotion";

/** The home screen's moving parts that CSS cannot do alone. Everything stays still with reduced motion. */

const still = () => isReducedMotion() || document.documentElement.dataset.motion === "off";

/** Sends a push through Zuno's background (ZunoField): `power` 0 to 1, `dir` -1 or 1 for the way it goes. */
export const PULSE = "zuno:pulse";
export const pulse = (power: number, dir = 1) => void window.dispatchEvent(new CustomEvent(PULSE, { detail: { power, dir } }));

/** A number that runs up to its value when it appears, and to a new one when it changes. */
export function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const [n, setN] = useState(to);
  const from = useRef(0);
  useLayoutEffect(() => {
    if (still() || from.current === to) return setN(to);
    const start = from.current, wait = document.querySelector(".cx-home[data-enter]") ? 820 : 260, ms = 760;
    setN(start);
    let raf = 0;
    const t0 = performance.now() + wait;
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      setN(Math.round(start + (to - start) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}{suffix}</>;
}

/** A title whose letters come up one after another. Read out as one piece; words never break. */
export function Letters({ text }: { text: string }) {
  let i = 0;
  return (
    <span aria-hidden="true">
      {text.split(" ").map((w, k) => (
        <span key={k}>{k > 0 && " "}<span className="ltr-word">{[...w].map((c, j) => <span key={j} className="ltr" style={{ "--i": i++ } as React.CSSProperties}>{c}</span>)}</span></span>
      ))}
    </span>
  );
}

/** Text whose characters roll over when they change (the clock). */
export function Roll({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{[...text].map((c, i) => <span key={`${i}${c}`} className="roll">{c}</span>)}</span>
    </>
  );
}

/**
 * The mouse over the home screen: the card under it leans towards it with a light on the spot, and the picture behind, the mark
 * and the words drift a little at their own depths. One listener, one write a frame, no layout reads while it moves.
 */
export function usePointerDepth(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let card: HTMLElement | null = null;
    const level = () => {
      if (!card) return;
      cancelWrite(card);
      forgetRect(card);
      for (const v of ["--rx", "--ry"]) card.style.removeProperty(v);
      card = null;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still()) return;
      const over = (e.target as Element | null)?.closest?.<HTMLElement>(".cx-card") ?? null;
      if (over !== card) { level(); card = over; }
      if (over) {
        const r = cachedRect(over), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        writeNextFrame(over, () => {
          over.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
          over.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
          over.style.setProperty("--rx", `${((0.5 - y) * 9).toFixed(2)}deg`);
          over.style.setProperty("--ry", `${((x - 0.5) * 11).toFixed(2)}deg`);
        });
      }
      const dx = e.clientX / window.innerWidth - 0.5, dy = e.clientY / window.innerHeight - 0.5;
      if (document.documentElement.dataset.motionAuto === "still") return;
      writeNextFrame(el, () => {
        for (const [sel, depth] of [[".zf-mark", -46], [".bg-layer:last-child .bg-scene", -18], [".hub-words", 10]] as const) {
          const d = document.querySelector<HTMLElement>(sel);
          if (d) d.style.translate = `${(dx * depth).toFixed(1)}px ${(dy * depth).toFixed(1)}px`;
        }
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", level);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", level);
      cancelWrite(el);
      level();
    };
  }, [root]);
}

/** Which way the last step along the row went. The picture behind reads it when it is built (AmbientBackground), so nothing already on the page is restyled. */
let sceneDir = 1;
export const setSceneDir = (d: number) => void (sceneDir = d);
export const getSceneDir = () => sceneDir;

/** How long a page that was just left takes to go (homeMotion.css, .is-ghost). */
const GHOST_MS = 260;
/**
 * React takes the old page away the moment another tile is chosen. This leaves a picture of it behind for a quarter of a second,
 * going out the way the new one comes in. The picture is a plain copy: nothing in it can be pressed or is read out.
 */
export function useGhost(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    // Measured while nothing moves: asking on the way out would lay the whole page out in the middle of the change.
    let box: [number, number, number] | null = null;
    const t = window.setTimeout(() => { if (el) box = [el.offsetTop, el.offsetLeft, el.offsetWidth]; }, 200);
    return () => {
      window.clearTimeout(t);
      // The first moments are left alone: a page that is only passed over has not been seen.
      if (!el?.parentElement || still() || !box) return;
      // Only what is on the first screen: the rest would be copied for nobody.
      const copy = el.cloneNode(false) as HTMLElement;
      for (const c of el.children) if (!c.matches(".hub-about, .hub-wait")) copy.appendChild(c.cloneNode(true));
      const marks = ["id", "data-nav-row", "data-nav-default", "data-autofocus", "role", "aria-modal"];
      for (const x of [copy, ...copy.querySelectorAll(marks.map((m) => `[${m}]`).join(","))]) marks.forEach((m) => x.removeAttribute(m));
      copy.classList.add("is-ghost");
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      Object.assign(copy.style, { top: `${box[0]}px`, left: `${box[1]}px`, right: "auto", bottom: "auto", width: `${box[2]}px`, margin: "0" });
      const home = el.parentElement;
      home.querySelectorAll(":scope > .is-ghost").forEach((x) => x.remove());
      home.appendChild(copy);
      // Development mounts everything twice: a page that is still there has not left.
      queueMicrotask(() => { if (el.isConnected) copy.remove(); });
      window.setTimeout(() => copy.remove(), GHOST_MS);
    };
  }, [ref]);
}

/** An element that leaves a picture of itself behind when it goes (see useGhost). */
export function Leaving({ as: Tag = "div", ...rest }: { as?: "div" | "section" } & React.HTMLAttributes<HTMLElement> & Record<`data-${string}`, string | undefined>) {
  const ref = useRef<HTMLElement>(null);
  useGhost(ref);
  return <Tag ref={ref as never} {...rest} />;
}

/** How long a page takes to clear before the next one is built (homeMotion.css, [data-out]). */
const OUT_MS = 270;
let going: (() => void) | null = null;
/**
 * Plays the way out of the page that is showing, then runs `next`. `all` takes the top bar along, for leaving the launcher.
 * Asked again while it plays, the newest wish wins. A game that is launching has a way out of its own.
 */
export function playOut(next: () => void, all = false) {
  const shell = document.querySelector<HTMLElement>(".cx"), page = shell?.querySelector<HTMLElement>(".cx-home, .lx-page");
  if (!shell || !page || still() || page.querySelector("[data-firing]") || "launching" in document.documentElement.dataset) return next();
  if (going) return void (going = next);
  going = next;
  shell.dataset.out = all ? "all" : "";
  window.setTimeout(() => {
    const run = going!;
    going = null;
    run();
    // The next page is up two frames later at the most.
    window.setTimeout(() => { if (!going) delete shell.dataset.out; }, 60);
  }, OUT_MS);
}

/** Drags a sheet down to close it: it follows the finger, gives a little the other way, and springs back unless it was meant. */
export function usePullDown(sheet: RefObject<HTMLElement | null>, close: () => void) {
  const from = useRef<{ y: number; t: number } | null>(null);
  const at = (y: number) => {
    const el = sheet.current;
    if (!el) return;
    el.style.setProperty("--pull", `${y}px`);
    el.style.setProperty("--pulled", String(Math.max(0, Math.min(1, y / 320))));
  };
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      from.current = { y: e.clientY, t: performance.now() };
      e.currentTarget.setPointerCapture(e.pointerId);
      sheet.current?.setAttribute("data-pulling", "");
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!from.current) return;
      const dy = e.clientY - from.current.y;
      at(dy > 0 ? dy : -14 * (1 - Math.exp(dy / 60)));
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const f = from.current;
      from.current = null;
      sheet.current?.removeAttribute("data-pulling");
      if (!f) return;
      const dy = e.clientY - f.y, quick = dy > 24 && dy / Math.max(1, performance.now() - f.t) > 0.6;
      // A plain press closes too.
      if (dy > 110 || quick || Math.abs(dy) < 4) close();
      else at(0);
    },
    onPointerCancel: () => { from.current = null; sheet.current?.removeAttribute("data-pulling"); at(0); },
  };
}
