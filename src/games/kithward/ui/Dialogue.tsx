import { useEffect, useRef, useState } from "react";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { ACTOR_SPRITES } from "../art/actors";
import { spriteDataUrl, type SpriteDef } from "../art/sprite";

/** 32×32 portrait from the speaker's character sprite: the head and shoulders of its front-facing frame. */
const cache = new Map<string, string>();
export function portraitUrl(actor: string): string {
  if (cache.has(actor)) return cache.get(actor)!;
  const d = ACTOR_SPRITES[actor]?.down?.[0];
  if (!d) return "";
  const head: SpriteDef = { ...d, h: 16, rows: d.rows.slice(0, 16) };
  const url = spriteDataUrl(head, 4, undefined, "", `portrait-${actor}`);
  cache.set(actor, url);
  return url;
}

export interface DialogueView {
  speaker?: string;
  /** Actor sprite id for the portrait (bryn, pim, miller, kid). */
  portrait?: string;
  pages: string[];
  choices?: Array<{ label: string; next: string }>;
}

const SPEED = { slow: 28, normal: 50, fast: 110 } as const;

/**
 * Bottom paper box (UX §4.7): name tab, ≤ 3 lines, typewriter text. Confirm completes the line, then advances;
 * holding Back fast-forwards. Choices appear as a right-side list. Mirrors text to an aria-live region.
 */
export function Dialogue({ view, speed, onDone, onChoice, paused = false }: { paused?: boolean; view: DialogueView; speed: keyof typeof SPEED; onDone: () => void; onChoice?: (next: string) => void }) {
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
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const advRef = useRef(advance);
  advRef.current = advance;
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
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
      {view.portrait && portraitUrl(view.portrait) && <img className="kw-portrait" data-talking={!full || undefined} src={portraitUrl(view.portrait)} width={64} height={64} alt="" />}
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
