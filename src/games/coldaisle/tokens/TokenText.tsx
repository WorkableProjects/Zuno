/**
 * Inline capability icons in any game string. Hover, focus or press opens a small enamelled plate
 * with the plain label and its live demo, clamped inside the window.
 */
import { useCallback, useEffect, useLayoutEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { parseTokens } from "./parse";
import { TOKENS } from "./registry";
import type { TokenId } from "./types";

const PLATE_W = 196;
const PLATE_H = 172;
const DEMO_SIZE = 168;
const STEP_MS = 140;

function seedOf(id: string): number {
  let n = 2166136261;
  for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
  return n | 0;
}

export interface TokenTextProps {
  text: string;
  className?: string;
  /** Inline icon size in px, 14 by default. */
  size?: number;
}

function TokenInline({ id, size }: { id: TokenId; size: number }) {
  const def = TOKENS[id];
  const seed = seedOf(id);
  const plateId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [step, setStep] = useState(0);
  const open = hover || focus || pinned;

  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r || typeof window === "undefined") return;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - PLATE_W / 2, window.innerWidth - PLATE_W - 8));
    const below = r.bottom + 8;
    const above = r.top - PLATE_H - 8;
    const top = below + PLATE_H <= window.innerHeight - 8 ? below : Math.max(8, above);
    setPos({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) {
      setStep(0);
      return;
    }
    if (isReducedMotion()) {
      setStep(def.steps);
      return;
    }
    setStep(0);
    let n = 0;
    const timer = window.setInterval(() => {
      n += 1;
      setStep(n);
      if (n >= def.steps) window.clearInterval(timer);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [open, def.steps]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setHover(false);
        setFocus(false);
        setPinned(false);
        btnRef.current?.blur();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!btnRef.current?.contains(e.target as Node)) setPinned(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  const { Icon, Demo, label, steps } = def;
  const plate = open && typeof document !== "undefined" && pos
    ? createPortal(
      <span id={plateId} role="tooltip" className="ca-tok-plate" style={{ left: pos.left, top: pos.top }}>
        <span className="ca-tok-screw" />
        <span className="ca-tok-screw" />
        <span className="ca-tok-plate-head">
          <strong>{label}</strong>
          <small>{step}/{steps}</small>
        </span>
        <span className="ca-tok-demo">
          <Demo seed={seed} step={step} size={DEMO_SIZE} />
        </span>
      </span>,
      document.body,
    )
    : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="ca-tok-inline"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? plateId : undefined}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onClick={() => setPinned((v) => !v)}
      >
        <Icon size={size} />
      </button>
      {plate}
    </>
  );
}

export function TokenText({ text, className, size = 14 }: TokenTextProps) {
  const { pieces } = parseTokens(text);
  return (
    <span className={className ? `ca-tok-text ${className}` : "ca-tok-text"}>
      {pieces.map((p, i) => (p.kind === "text" ? p.text : <TokenInline key={i} id={p.id} size={size} />))}
    </span>
  );
}
