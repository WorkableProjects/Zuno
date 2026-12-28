import { useEffect, useRef, useState } from "react";
import { getProgress } from "../../../lib/achievements";
import { unlockAudio } from "../../../lib/audio";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { playBoot, unlockSfx, type BootVoice } from "../../../lib/sfx";
import { trophyCase } from "../../../lib/trophies";
import { ZunoMark, ZunoWordmark } from "../../brand/Logo";
import { BEAT, sceneAt, SHORT_FROM, SKIP_AFTER, type Look, type Rgb } from "./beats";
import { atlas, glPainter, plainPainter, trial, type Painter } from "./draw";
import { bootSeen, specialOf, tuneOf, type BootChoice } from "./plan";
import "./boot.css";

/** Nobody there: it plays without them, and without sound. */
const PATIENCE_MS = 8000;
/** Less motion: the logo comes and goes. */
const CALM_MS = 1900;
const NOT_A_PRESS = ["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"];

const rgbOf = (name: string): Rgb => {
  const g = document.createElement("canvas").getContext("2d");
  if (!g) return [1, 1, 1];
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#fff";
  g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
};

/**
 * The startup. A mark breathing in the dark asks for a press; the press unlocks the sound and is the first beat of the show, and
 * from there picture and sound run on one clock. `onOpen` is when the light opens out and the profiles may land, `onDone` when
 * the last of it has gone. Any press after the first half second goes straight to the profiles.
 */
export function Boot({ kind, pressed, onOpen, onDone }: { kind: Exclude<BootChoice, "off">; /** Somebody has pressed something just now: it can start. */ pressed: boolean; onOpen: () => void; onDone: () => void }) {
  const [stage, setStage] = useState<"ask" | "show">(pressed ? "show" : "ask");
  const [calm] = useState(isReducedMotion);
  const canvas = useRef<HTMLCanvasElement>(null), from = useRef<[number, number]>([0, 0]), heard = useRef(pressed), held = useRef(new Set<string>());
  const say = useRef({ onOpen, onDone });
  say.current = { onOpen, onDone };

  // What is held down while it starts is a wish.
  useEffect(() => {
    const down = (e: KeyboardEvent) => void held.current.add(e.key.toLowerCase()), up = (e: KeyboardEvent) => void held.current.delete(e.key.toLowerCase());
    const touch = (e: TouchEvent) => { if (e.touches.length > 1) held.current.add("fingers"); else held.current.delete("fingers"); };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("touchstart", touch, { capture: true, passive: true });
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("touchstart", touch, true); };
  }, []);

  useEffect(() => {
    if (stage !== "ask") return;
    const go = (e?: Event) => {
      if (e instanceof KeyboardEvent && (NOT_A_PRESS.includes(e.key) || e.repeat)) return;
      if (e) {
        heard.current = true;
        e.preventDefault();
        e.stopPropagation();
        if (e instanceof PointerEvent) from.current = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
        unlockSfx();
        unlockAudio();
      }
      setStage("show");
    };
    // A controller has no events: it is asked.
    let raf = 0;
    const pads = () => {
      raf = requestAnimationFrame(pads);
      for (const p of navigator.getGamepads?.() ?? []) if (p?.buttons.some((b) => b.pressed)) {
        if (p.buttons[4]?.pressed) held.current.add("shoulderL");
        if (p.buttons[5]?.pressed) held.current.add("shoulderR");
        cancelAnimationFrame(raf);
        heard.current = true;
        unlockSfx();
        return setStage("show");
      }
    };
    raf = requestAnimationFrame(pads);
    // Only while somebody could see it.
    let late = 0;
    const wait = () => { window.clearTimeout(late); if (document.visibilityState === "visible") late = window.setTimeout(() => go(), PATIENCE_MS); };
    wait();
    document.addEventListener("visibilitychange", wait);
    window.addEventListener("keydown", go, true);
    window.addEventListener("pointerdown", go, true);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      document.removeEventListener("visibilitychange", wait);
      window.removeEventListener("keydown", go, true);
      window.removeEventListener("pointerdown", go, true);
    };
  }, [stage]);

  useEffect(() => {
    if (stage !== "show") return;
    bootSeen();
    const first = kind === "full" ? 0 : SHORT_FROM;
    let voice: BootVoice | null = heard.current ? playBoot(calm ? "calm" : kind, tuneOf(held.current), first) : null;
    let opened = false, done = false, raf = 0;
    const open = () => { if (!opened) { opened = true; say.current.onOpen(); } };
    const end = () => { if (!done) { done = true; open(); say.current.onDone(); } };
    const timers: number[] = [];
    const began = performance.now();
    let hurry = false;
    const skip = (e: Event) => {
      if (performance.now() - began < SKIP_AFTER * 1000 || (e instanceof KeyboardEvent && NOT_A_PRESS.includes(e.key)) || opened) return;
      e.preventDefault();
      e.stopPropagation();
      hurry = true;
      voice?.stop();
      voice = null;
      if (calm) end();
    };
    window.addEventListener("keydown", skip, true);
    window.addEventListener("pointerdown", skip, true);
    let painter: Painter | null = null;
    const el = canvas.current;
    if (calm || !el) timers.push(window.setTimeout(open, CALM_MS - 500), window.setTimeout(end, CALM_MS));
    else {
      const root = document.documentElement, light = root.dataset.theme === "light", special = specialOf(new Date(), trophyCase(getProgress()).counts.platinum);
      const art = atlas(special);
      const box = (s: string, wide = false): [number, number, number] | null => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        if (!r?.width) return null;
        const u = innerHeight / 2;
        return [((wide ? r.left : r.left + r.width / 2) - innerWidth / 2) / u, -(r.top + r.height / 2 - innerHeight / 2) / u, r.height / u];
      };
      const mark = box(".gate-logo .logo > svg"), word = box(".gate-logo .logo-word svg", true);
      const look: Look = { aspect: innerWidth / innerHeight, a: rgbOf("--mark-a"), b: rgbOf("--mark-b"), ink: light ? rgbOf("--text") : [1, 1, 1], from: from.current, special: !!special, few: root.dataset.motionAuto === "still", home: mark && word ? { mark, word } : null };
      painter = glPainter(el, art);
      if (painter) {
        // One picture first, waited for: a machine that needs this long for it gets the plain shapes.
        const cost = trial(el, painter, sceneAt(BEAT.lock + 0.1, look));
        if (cost > 40) {
          painter.end();
          painter = null;
          // A canvas that has been one kind cannot become the other.
          const fresh = el.cloneNode() as HTMLCanvasElement;
          el.replaceWith(fresh);
          canvas.current = fresh;
          look.few = true;
        } else if (cost > 9) painter.ease();
      }
      if (!painter) { painter = plainPainter(canvas.current!, art); painter?.size(); }
      const size = () => { look.aspect = innerWidth / innerHeight; painter?.size(); };
      window.addEventListener("resize", size);
      let t = first, last = 0, slow = 0;
      const start = performance.now();
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        // The sound sets the time. While the browser is still waking it up, the picture waits for it, but not for long.
        const at = voice?.time() ?? null;
        if (at !== null && at <= first && now - start < 350) t = first;
        else {
          t += dt;
          if (at !== null && at > first && !hurry) { const off = at - t; t += Math.abs(off) > 0.09 ? off : off * 0.15; }
        }
        if (hurry && t < BEAT.open) t = BEAT.open;
        if (dt > 0.045 && ++slow > 5) { slow = 0; look.few = true; painter?.ease(); }
        painter?.draw(sceneAt(t, look));
        if (t >= BEAT.open) open();
        if (t >= BEAT.end) { cancelAnimationFrame(raf); end(); }
      };
      if (painter) raf = requestAnimationFrame(loop);
      else end();
      // A tab that was left, or a browser that has stopped drawing, still gets to the profiles.
      timers.push(window.setTimeout(end, (BEAT.end - first) * 1000 + 6000));
      timers.push(window.setTimeout(() => window.removeEventListener("resize", size), 20000));
    }
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((x) => window.clearTimeout(x));
      window.removeEventListener("keydown", skip, true);
      window.removeEventListener("pointerdown", skip, true);
      painter?.end();
    };
  }, [stage, kind, calm]);

  if (stage === "ask") return (
    <div className="boot is-ask">
      <span className="boot-breath" aria-hidden="true"><ZunoMark size={120} /></span>
      <p role="status"><span className="boot-keys">Press any button</span><span className="boot-touch">Tap to start</span></p>
    </div>
  );
  return <div className={`boot is-show${calm ? " is-calm" : ""}`} aria-hidden="true">{calm ? <span className="boot-calm"><ZunoMark size={96} /><ZunoWordmark height={46} /></span> : <canvas ref={canvas} />}</div>;
}
