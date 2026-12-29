/**
 * The tutorial: one thing at a time, done by doing it. It starts with the old computer on the bench and ends where the hints of guide.ts take over.
 * Which step is next is part of the save. A step is over when the game says so, never because somebody pressed "next".
 */
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { View } from "../sim/api";

export type Input = "mouse" | "touch" | "pad";
export interface Watch {
  view: View;
  /** How far the view has turned since the step began, in radians. */
  turned: number;
  panel: "none" | "limits" | "work" | "computer";
  /** What was done since the game was opened. */
  did: (type: "predict" | "serve" | "buyHardware") => number;
}
export interface Step {
  id: string;
  text: (input: Input, v: View) => string;
  /** What to press: the first of these that is on the page gets the frame. */
  aim: readonly string[] | ((v: View) => readonly string[]);
  mark?: "bench" | "desk" | "crates";
  done: (w: Watch) => boolean;
  /** Nothing to do but read. */
  read?: true;
}
const bench = (v: View) => v.bench?.server;
const machines = (v: View) => v.hardware.reduce((n, h) => n + h.owned, 0);

export const STEPS: readonly Step[] = [
  { id: "look", text: (i) => (i === "touch" ? "Look around: drag across the picture." : i === "pad" ? "Look around with the right stick." : "Look around: drag with the mouse, or swipe with two fingers. A click holds the mouse, Esc lets go."), aim: [], done: (w) => w.turned > 0.9 || w.panel !== "none" },
  { id: "walk", text: (i) => (i === "touch" ? "Walk to the bench with the stick and press Use." : i === "pad" ? "Walk to the bench with the left stick and press A." : "Walk to the bench under the arrow with WASD and press E."), aim: ["bench"], mark: "bench", done: (w) => w.panel === "work" || !!bench(w.view)?.slots.memory.some(Boolean) },
  { id: "memory", text: (i) => `This old computer has no memory. ${i === "pad" ? "Pick up the stick and put it in." : "Drag the stick to where it lights up."}`, aim: ["part-memory", "tab-bench", "bench"], mark: "bench", done: (w) => !!bench(w.view)?.slots.memory.some(Boolean) },
  { id: "case", text: () => "Press the lid to close the case.", aim: ["tab-bench", "bench"], mark: "bench", done: (w) => !!bench(w.view)?.closed },
  { id: "power", text: (_, v) => (bench(v)?.closed ? "Now press the glowing power button on the case." : "It only starts with the lid closed. Press the lid."), aim: ["tab-bench", "bench"], mark: "bench", done: (w) => w.view.servers.some((s) => s.powered) },
  { id: "computer", text: (i) => (i === "touch" ? "It runs. Now the computer on the desk: press the screen button at the top." : i === "pad" ? "It runs. Now walk to the desk and press A at the computer." : "It runs. Now sit down at the computer on the desk, or press C."), aim: ["computer"], mark: "desk", done: (w) => w.panel === "computer" },
  { id: "predict", text: (_, v) => `A tiny model lives here. Open Model and let it guess three letters. Each pays ${v.settings.notation === "scientific" ? "$0.5" : "50 cents"}.`, aim: ["predict", "app-model", "lower", "computer"], mark: "desk", done: (w) => w.did("predict") >= 3 },
  { id: "deploy", text: () => "Deploy it. From then on it sells answers by itself.", aim: ["deploy", "app-model", "lower", "computer"], mark: "desk", done: (w) => w.view.model.model.deployed },
  { id: "serve", text: () => "Your first customer. Open Contracts and answer one by hand.", aim: ["serve", "app-jobs", "lower", "computer"], mark: "desk", done: (w) => w.did("serve") >= 1 },
  { id: "buy", text: () => "Guess and answer until you can pay for a machine in the Shop. More machines, more answers.", aim: ["buy-machine", "app-shop", "lower", "computer"], mark: "desk", done: (w) => w.view.crates.length + machines(w.view) > 0 },
  { id: "unpack", text: (i) => `It stands beside the desk. ${i === "touch" ? "Get up, walk to the crate and press Use." : i === "pad" ? "Get up, walk to the crate and press A." : "Get up, walk to the crate and press E."}`, aim: ["leave", "unpack"], mark: "crates", done: (w) => w.view.crates.length === 0 && machines(w.view) > 0 },
  { id: "limits", text: () => "The top line always names your tightest limit. Press it.", aim: ["limits"], done: (w) => w.panel === "limits" },
  { id: "heat", text: () => "Machines make heat. When Cooling gets tight they slow down: then buy a fan in the Shop.", aim: [], read: true, done: () => false },
];
/** What the frame goes round. The button that opened a panel would close it again: never that one. */
export const aimsOf = (step: Step, v: View, panel: Watch["panel"]): readonly string[] =>
  (typeof step.aim === "function" ? step.aim(v) : step.aim).filter((a) => !(a === "computer" && panel === "computer") && !(a === "bench" && panel === "work"));
/** Written to the save when it is over. */
export const TUTORIAL_OVER = 99;

export function Coach({ step, watch, input, inside, onNext, onSkip }: { step: number; watch: Omit<Watch, "turned">; input: Input; inside: boolean; onNext: (step: number) => void; onSkip: () => void }) {
  const now = STEPS[step], [ticked, setTicked] = useState(false);
  const last = useRef(onNext);
  useEffect(() => { last.current = onNext; });
  // Done once is done, also when the panel is closed again a moment later.
  const reached = useRef(-1);
  if (now && now.id !== "look" && now.done({ ...watch, turned: 0 })) reached.current = step;
  const finished = reached.current === step;
  useEffect(() => {
    if (!finished) return;
    // The tick is seen before the next line comes.
    setTicked(true);
    const id = window.setTimeout(() => { setTicked(false); last.current(step + 1); }, 420);
    return () => { window.clearTimeout(id); setTicked(false); };
  }, [finished, step]);
  if (!now) return null;
  return <div className={`ca-coach${inside ? " is-inside" : ""}${ticked ? " is-done" : ""}`} role="status">
    <span className="ca-coach-count"><b>{ticked ? <Check size={16} strokeWidth={3} aria-label="Done" /> : step + 1}</b><small>of {STEPS.length}</small></span>
    <p key={now.id}>{now.text(input, watch.view)}</p>
    {now.read && <button type="button" className="ca-btn ca-btn-compact ca-btn-primary" onClick={() => onNext(step + 1)}>Got it</button>}
    <button type="button" className="ca-coach-skip" onClick={onSkip}>Skip all</button>
    <i style={{ transform: `scaleX(${(step + (ticked ? 1 : 0)) / STEPS.length})` }} />
  </div>;
}

/** A copper frame round the thing to press. It glides from one to the next. */
export function AimFrame({ aims }: { aims: readonly string[] }) {
  const frame = useRef<HTMLDivElement>(null), key = aims.join();
  useEffect(() => {
    const shown = new WeakSet<Element>();
    const look = () => {
      const el = frame.current, root = el?.parentElement;
      if (!el || !root) return;
      // The first one that can really be pressed: not under a window, not scrolled away.
      let target: Element | null = null, r: DOMRect | undefined;
      for (const aim of key.split(",")) {
        const found = aim ? root.querySelector(`[data-coach="${aim}"]`) : null;
        if (!found || found.closest("[inert]") || found.getAttribute("aria-pressed") === "true") continue;
        if (!shown.has(found)) { shown.add(found); found.scrollIntoView({ block: "nearest" }); }
        const at = found.getBoundingClientRect(), top = at.width ? document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2) : null;
        if (top && found.contains(top)) { target = found; r = at; break; }
      }
      el.style.opacity = target ? "1" : "0";
      if (!r) return;
      const box = root.getBoundingClientRect();
      el.style.transform = `translate(${r.left - box.left - 5}px, ${r.top - box.top - 5}px)`;
      el.style.width = `${r.width + 10}px`; el.style.height = `${r.height + 10}px`;
    };
    look();
    const id = window.setInterval(look, 120);
    return () => window.clearInterval(id);
  }, [key]);
  return <div ref={frame} className="ca-aim" aria-hidden="true"><i /></div>;
}
