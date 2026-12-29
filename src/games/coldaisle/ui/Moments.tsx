/** What deserves more than a line in the corner: a plate that slides across, and small things that fly to the cash counter. */
import { useEffect, useState } from "react";
import { isReducedMotion } from "../../../lib/reducedMotion";

export interface Moment { id: number; title: string; line: string; tone: "copper" | "cold" }
const STAYS = 2600, LEAVES = 260;

/** One at a time; a press sends it away. */
export function MomentPlate({ list, onDone }: { list: readonly Moment[]; onDone: (id: number) => void }) {
  const now = list[0], [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!now) return;
    setLeaving(false);
    const a = window.setTimeout(() => setLeaving(true), STAYS), b = window.setTimeout(() => onDone(now.id), STAYS + LEAVES);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [now, onDone]);
  if (!now) return null;
  return <button type="button" key={now.id} className={`ca-moment is-${now.tone}${leaving ? " is-leaving" : ""}`} aria-live="polite" onClick={() => onDone(now.id)}>
    <i aria-hidden="true" /><strong>{now.title}</strong><span>{now.line}</span><i aria-hidden="true" />
  </button>;
}

let flying = 0;
/** A letter, a paid answer: from where it was pressed to the counter it changes. */
export function flyToCash(root: HTMLElement | null, text: string, from: { x: number; y: number }, big = false): void {
  const goal = root?.querySelector(".ca-meter-copper .ca-meter-value");
  if (!root || !goal || flying >= 10 || isReducedMotion()) return;
  const r = goal.getBoundingClientRect(), box = root.getBoundingClientRect();
  const x0 = from.x - box.left, y0 = from.y - box.top, x1 = r.left + r.width / 2 - box.left, y1 = r.top + r.height / 2 - box.top;
  const el = document.createElement("span");
  el.className = `ca-fly${big ? " is-big" : ""}`;
  el.textContent = text;
  el.setAttribute("aria-hidden", "true");
  root.appendChild(el);
  flying++;
  const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
  const run = el.animate([
    { transform: at(x0, y0, 0.6), opacity: 0 },
    { transform: at(x0, y0 - 38, 1.15), opacity: 1, offset: 0.28, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)" },
    { transform: at(x1, y1, 0.5), opacity: 0.2 },
  ], { duration: big ? 900 : 620, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  run.onfinish = run.oncancel = () => { el.remove(); flying--; };
}
