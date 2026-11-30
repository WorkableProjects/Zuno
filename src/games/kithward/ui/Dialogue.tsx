import { useEffect, useRef, useState } from "react";
import { isReducedMotion } from "../../../lib/reducedMotion";

export interface DialogueView {
  speaker?: string;
  pages: string[];
  choices?: Array<{ label: string; next: string }>;
}

const SPEED = { slow: 28, normal: 50, fast: 110 } as const;

/**
 * Bottom paper box (UX §4.7): name tab, ≤ 3 lines, typewriter text. Confirm completes the line, then advances;
 * holding Back fast-forwards. Choices appear as a right-side list. Mirrors text to an aria-live region.
 */
export function Dialogue({ view, speed, onDone, onChoice }: { view: DialogueView; speed: keyof typeof SPEED; onDone: () => void; onChoice?: (next: string) => void }) {
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(0);
  const text = view.pages[page] ?? "";
  const full = shown >= text.length;
  const last = page >= view.pages.length - 1;
  const box = useRef<HTMLDivElement>(null);
  const instant = isReducedMotion();

  useEffect(() => {
    setShown(instant ? text.length : 0);
  }, [page, text, instant]);
  useEffect(() => {
    if (full) return;
    const id = window.setInterval(() => setShown((n) => Math.min(text.length, n + Math.max(1, Math.round(SPEED[speed] / 30)))), 33);
    return () => window.clearInterval(id);
  }, [full, text, speed]);
  useEffect(() => box.current?.focus(), []);

  const advance = () => {
    if (!full) return setShown(text.length);
    if (!last) return setPage((p) => p + 1);
    if (!view.choices?.length) onDone();
  };
  const advRef = useRef(advance);
  advRef.current = advance;
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (["KeyZ", "Enter", "Space", "NumpadEnter"].includes(e.code)) {
        if ((e.target as HTMLElement)?.tagName === "BUTTON" && view.choices?.length && last && full) return;
        e.preventDefault();
        if (!e.repeat) advRef.current();
      } else if (["KeyX", "Escape", "Backspace"].includes(e.code)) {
        e.preventDefault();
        setShown(Number.MAX_SAFE_INTEGER);
      }
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  }, [view.choices, last, full]);

  return (
    <div className="kw-dialogue" ref={box} tabIndex={-1} role="dialog" aria-label={view.speaker ? `${view.speaker} says` : "Message"} onClick={advance}>
      {view.speaker && <span className="kw-dialogue-name">{view.speaker}</span>}
      <p className="kw-dialogue-text">
        {text.slice(0, shown)}
        <span className="kw-sr">{text.slice(shown)}</span>
      </p>
      {full && (!last || !view.choices?.length) && <span className="kw-dialogue-more" aria-hidden="true">▾</span>}
      {full && last && view.choices?.length ? (
        <ul className="kw-list kw-dialogue-choices">
          {view.choices.map((c, i) => <li key={c.label}><button className="kw-btn" autoFocus={i === 0} onClick={(e) => { e.stopPropagation(); onChoice?.(c.next); }}>{c.label}</button></li>)}
        </ul>
      ) : null}
      <p className="kw-sr" aria-live="polite">{full ? text : ""}</p>
    </div>
  );
}
