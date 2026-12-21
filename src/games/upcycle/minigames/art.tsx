/** Flat SVG drawings (2px #0D111A ink outline, warm palette) and shared helpers for the UPCYCLE minigames. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useFrame } from "../upFrame";
import type { IndustryDef } from "../upData";
import type { MinigameResult } from "./types";

const INK = "#0D111A";

export type ArtKind =
  | "can" | "coin" | "penny" | "box" | "wetbox" | "flatbox" | "gum" | "pawn"
  | "grass" | "letter" | "sale" | "plank" | "wire";

const S = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Shape({ kind }: { kind: ArtKind }) {
  switch (kind) {
    case "can":
      return (
        <g {...S}>
          <rect x="11" y="7" width="18" height="27" rx="3" fill="#D9573B" />
          <rect x="11" y="15" width="18" height="9" fill="#F4D58D" />
          <ellipse cx="20" cy="7" rx="9" ry="2.5" fill="#C9C2B4" />
          <path d="M16 20h8" fill="none" />
        </g>
      );
    case "coin":
      return (
        <g {...S}>
          <circle cx="20" cy="20" r="12" fill="#C9C2B4" />
          <circle cx="20" cy="20" r="7" fill="none" />
          <path d="M20 16v8" fill="none" />
        </g>
      );
    case "penny":
      return (
        <g {...S}>
          <circle cx="20" cy="20" r="12" fill="#C8763A" />
          <circle cx="20" cy="20" r="7" fill="none" />
          <path d="M20 5v-3M20 38v-3M5 20H2M38 20h-3M9 9L7 7M31 31l2 2M31 9l2-2M9 31l-2 2" fill="none" />
        </g>
      );
    case "box":
      return (
        <g {...S}>
          <path d="M6 14l14-7 14 7v18l-14 7-14-7z" fill="#C9955A" />
          <path d="M6 14l14 7 14-7M20 21v18" fill="none" />
          <path d="M13 10.5l14 7" fill="none" />
        </g>
      );
    case "wetbox":
      return (
        <g {...S}>
          <path d="M6 14l14-7 14 7v18l-14 7-14-7z" fill="#8A6A45" />
          <path d="M6 14l14 7 14-7M20 21v18" fill="none" />
          <path d="M10 28c2-2 3 2 5 0s3 2 5 0 3 2 5 0" fill="none" />
          <path d="M31 4c-2 3-3 4-3 6a3 3 0 006 0c0-2-1-3-3-6z" fill="#7FB7D6" />
        </g>
      );
    case "flatbox":
      return (
        <g {...S}>
          <path d="M3 17l16-6 18 6-16 8z" fill="#D8AE76" />
          <path d="M3 17v5l18 8 16-8v-5M21 25v5" fill="none" />
        </g>
      );
    case "gum":
      return (
        <g {...S}>
          <path d="M8 24c-2-6 3-11 9-10 3-5 11-4 12 2 5 1 7 7 3 10-2 4-8 4-11 3-5 3-12 1-13-5z" fill="#E58AA6" />
          <circle cx="16" cy="20" r="1.6" fill={INK} stroke="none" />
          <circle cx="23" cy="22" r="1.6" fill={INK} stroke="none" />
        </g>
      );
    case "pawn":
      return (
        <g {...S}>
          <circle cx="20" cy="23" r="12" fill="#F4D58D" />
          <circle cx="20" cy="23" r="8" fill="#FFF6DE" />
          <path d="M20 23v-5M20 23l4 2M17 7h6v4h-6zM20 11v0" fill="none" />
        </g>
      );
    case "grass":
      return (
        <g {...S}>
          <path d="M8 34l2-14 4 8 3-18 4 16 4-10 2 18z" fill="#7FA650" />
          <path d="M6 34h28" fill="none" />
        </g>
      );
    case "letter":
      return (
        <g {...S}>
          <rect x="5" y="9" width="30" height="22" rx="2" fill="#FFF6DE" />
          <path d="M5 11l15 12 15-12" fill="none" />
          <rect x="27" y="13" width="5" height="5" fill="#D9573B" strokeWidth="1.5" />
        </g>
      );
    case "sale":
      return (
        <g {...S}>
          <rect x="7" y="16" width="26" height="18" rx="2" fill="#6BA3A0" />
          <path d="M13 16v-5a7 7 0 0114 0v5" fill="none" />
          <rect x="17" y="22" width="6" height="6" fill="#F4D58D" />
        </g>
      );
    case "plank":
      return (
        <g {...S}>
          <rect x="3" y="10" width="34" height="20" rx="2" fill="#C9955A" />
          <path d="M3 20h34" fill="none" strokeWidth="1.5" strokeDasharray="4 2" />
          <path d="M9 14c4 1 6 0 10-1M21 26c4 1 8 0 12 0" fill="none" strokeWidth="1.5" />
          <circle cx="8" cy="30" r="0.01" />
        </g>
      );
    case "wire":
      return (
        <g {...S}>
          <path d="M3 24c6-12 12 12 18 0s12 8 16-4" fill="none" stroke="#C8763A" strokeWidth="6" />
          <path d="M3 24c6-12 12 12 18 0s12 8 16-4" fill="none" strokeWidth="2" stroke="#F4B16B" />
          <rect x="2" y="21" width="5" height="7" fill="#6BA3A0" />
        </g>
      );
  }
}

/** A small drawing on a 40x40 box. Decorative: aria-hidden. */
export function Art({ kind, className, style }: { kind: ArtKind; className?: string; style?: CSSProperties }) {
  return (
    <svg className={`up-mg-art${className ? " " + className : ""}`} style={style} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <Shape kind={kind} />
    </svg>
  );
}

/** Industry id without its "ind_NN_" prefix, e.g. "soda_cans". */
export const flavourOf = (industry: IndustryDef): string => industry.id.replace(/^ind_\d+_/, "");

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function makeMeta(assist: number, hitStop = false): NonNullable<MinigameResult["meta"]> {
  return { ...(assist > 0 ? { assist: true } : {}), ...(hitStop ? { hitStop: true } : {}) };
}

/** Returns a function that is true (and re-arms) only when the cooldown has elapsed. Call from handlers, not render. */
export function useCooldown(seconds: number): () => boolean {
  const until = useRef(0);
  return useCallback(() => {
    const n = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (n < until.current) return false;
    until.current = n + seconds * 1000;
    return true;
  }, [seconds]);
}

/** Calls fn once each time a monotonic counter increases. Presses while inactive are consumed, not replayed. */
export function useEdge(count: number, active: boolean, fn: () => void): void {
  const last = useRef(count);
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    const fired = count > last.current;
    last.current = count;
    if (fired && active) f.current();
  }, [count, active]);
}

interface Burst { id: number; x: number; y: number; born: number; kind: "dust" | "spark" }
const MAX_BURSTS = 5; // 4 particles each = 20 live particles

/** Capped dust/spark bursts drawn as DOM elements. No-op under reduced motion. */
export function useBursts(reduced: boolean) {
  const list = useRef<Burst[]>([]);
  const clock = useRef(0);
  const ids = useRef(0);
  const [, setV] = useState(0);
  useFrame((dt) => {
    clock.current += dt;
    if (!list.current.length) return;
    const keep = list.current.filter((b) => clock.current - b.born < 700);
    if (keep.length !== list.current.length) {
      list.current = keep;
      setV((v) => v + 1);
    }
  });
  const spawn = useCallback(
    (x: number, y: number, kind: "dust" | "spark" = "dust") => {
      if (reduced) return;
      ids.current += 1;
      list.current = [...list.current, { id: ids.current, x, y, born: clock.current, kind }].slice(-MAX_BURSTS);
      setV((v) => v + 1);
    },
    [reduced],
  );
  return { bursts: list.current, spawn };
}

export function Bursts({ bursts }: { bursts: readonly Burst[] }) {
  return (
    <div className="up-mg-bursts" aria-hidden="true">
      {bursts.map((b) => (
        <span key={b.id} className={`up-mg-burst up-mg-burst-${b.kind}`} style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          <i /><i /><i /><i />
        </span>
      ))}
    </div>
  );
}

/** Common root: contract class names, aria, instruction line and a polite status line. */
export function McShell(props: {
  industry: IndustryDef;
  archetype: string;
  accent: string;
  disabled: boolean;
  reducedMotion: boolean;
  help: string;
  status?: string;
  extraClass?: string;
  children: ReactNode;
}) {
  const { industry, archetype, accent, disabled, reducedMotion, help, status, extraClass, children } = props;
  const cls = ["up-mg", `up-mg-${archetype}`, extraClass, disabled ? "up-mg-disabled" : "", reducedMotion ? "up-mg-calm" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls} role="application" aria-label={`${industry.name} minigame`} style={{ ["--up-accent" as string]: accent } as CSSProperties} aria-disabled={disabled || undefined}>
      <div className="up-mg-stage">{children}</div>
      <p className="up-mg-status" role="status" aria-live="polite">{status ?? ""}</p>
      <p className="up-mg-help">{help}</p>
    </div>
  );
}
