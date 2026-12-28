/** Any color at all: the browser's own box, and beside it the code, to type or paste. The change is made when it is settled, not on every shade passed over. */
import { useEffect, useRef, useState } from "react";
import "./hexColor.css";

/** "f80", "#F80" and "ff8800" all mean #ff8800. Null for anything else. */
export function hexOf(text: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  const x = m[1].toLowerCase();
  return `#${x.length === 3 ? [...x].map((c) => c + c).join("") : x}`;
}
export function HexColor({ label, value, onSet, on = false, disabled }: { label: string; value: string; onSet: (hex: string) => void; /** The color in use is one of these, not a named one. */ on?: boolean; disabled?: boolean }) {
  const now = hexOf(value) ?? "#000000", [text, setText] = useState(now), box = useRef<HTMLInputElement>(null), put = useRef(onSet), bad = hexOf(text) === null;
  put.current = onSet;
  useEffect(() => { setText(now); if (box.current) box.current.value = now; }, [now]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // "input" comes with every shade while the box is open, "change" when it closes.
    const pass = () => setText(el.value), done = () => { if (el.value !== now) put.current(el.value); };
    el.addEventListener("input", pass); el.addEventListener("change", done);
    return () => { el.removeEventListener("input", pass); el.removeEventListener("change", done); };
  }, [now]);
  const settle = () => { const x = hexOf(text); if (x === null) setText(now); else { setText(x); if (x !== now) onSet(x); } };
  return (
    <span className="hx" data-on={on || undefined}>
      <input ref={box} type="color" defaultValue={now} disabled={disabled} aria-label={label} title="Any color" />
      <input type="text" value={text} disabled={disabled} maxLength={7} spellCheck={false} autoComplete="off" autoCapitalize="off" aria-label={`${label}, hex code`} aria-invalid={bad || undefined} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={settle} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") settle(); if (e.key === "Escape") setText(now); }} />
    </span>
  );
}
