/** Flat SVG drawings (2px #0D111A ink outline, warm palette) and shared helpers for the UPCYCLE minigames. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useFrame } from "../upFrame";
import type { IndustryDef } from "../upData";
import type { MinigameResult } from "./types";

const INK = "#0D111A";

export type ArtKind =
  | "can" | "coin" | "penny" | "box" | "wetbox" | "flatbox" | "gum" | "pawn"
  | "grass" | "letter" | "sale" | "plank" | "wire"
  | "duck" | "neon" | "rover" | "sat" | "press" | "stamp" | "beam" | "deed" | "bond" | "flare"
  | "part" | "cell" | "kit" | "phone" | "post" | "adslot" | "patent" | "cloud" | "dark"
  | "stock" | "buyout" | "deriv" | "hawking" | "furnace" | "ingot" | "board" | "tower" | "drill"
  | "membrane" | "valve" | "tow" | "rack" | "wafer" | "gen";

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
    case "duck":
      return (<g {...S}><path d="M6 28c0-7 5-9 9-9 0-6 3-11 9-11s8 5 5 9l5 2-5 3c0 6-5 10-12 10-6 0-11-1-11-4z" fill="#F4D04A" /><path d="M29 14l6 2-6 2" fill="#E8833A" /><circle cx="24" cy="13" r="1.6" fill={INK} stroke="none" /><path d="M12 27c3 3 9 3 13-1" fill="none" strokeWidth="1.5" /></g>);
    case "neon":
      return (<g {...S}><rect x="4" y="8" width="32" height="24" rx="3" fill="#2B2F45" /><path d="M10 26V14l8 12V14M24 26V14h6M24 20h5M24 26h6" fill="none" stroke="#FF5FA2" strokeWidth="3" /></g>);
    case "rover":
      return (<g {...S}><rect x="9" y="12" width="22" height="11" rx="2" fill="#C9C2B4" /><path d="M20 12V6l5-2" fill="none" /><circle cx="12" cy="29" r="5" fill="#6B6258" /><circle cx="28" cy="29" r="5" fill="#6B6258" /><rect x="13" y="15" width="8" height="5" fill="#7FB7D6" strokeWidth="1.5" /></g>);
    case "sat":
      return (<g {...S}><rect x="15" y="14" width="10" height="12" rx="2" fill="#C9C2B4" /><rect x="2" y="16" width="11" height="8" fill="#4A78B8" /><rect x="27" y="16" width="11" height="8" fill="#4A78B8" /><path d="M20 14V8M18 8h4" fill="none" /></g>);
    case "press":
      return (<g {...S}><rect x="8" y="4" width="24" height="12" rx="2" fill="#6B6258" /><rect x="6" y="30" width="28" height="6" fill="#4A4540" /><rect x="11" y="21" width="18" height="9" fill="#D9573B" /><path d="M20 16v5" fill="none" /></g>);
    case "stamp":
      return (<g {...S}><rect x="15" y="4" width="10" height="14" rx="3" fill="#D9573B" /><rect x="8" y="18" width="24" height="7" rx="1" fill="#6B6258" /><rect x="5" y="30" width="30" height="6" fill="#FFF6DE" /></g>);
    case "beam":
      return (<g {...S}><path d="M3 10h34v5H24v10h13v5H3v-5h13V15H3z" fill="#8FA3B8" /><path d="M3 10l4-3h30M37 10v5" fill="none" strokeWidth="1.5" /></g>);
    case "deed":
      return (<g {...S}><rect x="8" y="5" width="24" height="30" rx="2" fill="#FFF6DE" /><path d="M13 12h14M13 17h14M13 22h8" fill="none" /><circle cx="27" cy="28" r="4" fill="#D9573B" /></g>);
    case "bond":
      return (<g {...S}><rect x="4" y="9" width="32" height="22" rx="2" fill="#B9D6A8" /><path d="M9 15h22M9 20h10M9 25h22M23 20h8" fill="none" strokeDasharray="3 2" /></g>);
    case "flare":
      return (<g {...S}><circle cx="20" cy="22" r="11" fill="#F4B642" /><path d="M20 4v7M6 8l6 6M34 8l-6 6M3 22h6M31 22h6" fill="none" /></g>);
    case "part":
      return (<g {...S}><circle cx="16" cy="20" r="9" fill="#8FA3B8" /><circle cx="16" cy="20" r="3" fill="#F6E7C8" /><rect x="24" y="8" width="11" height="8" fill="#D9573B" /><path d="M24 26h11v6H24z" fill="#F4D58D" /></g>);
    case "cell":
      return (<g {...S}><rect x="11" y="9" width="18" height="27" rx="3" fill="#6BA36B" /><rect x="16" y="5" width="8" height="4" fill="#C9C2B4" /><path d="M21 15l-4 8h6l-4 8" fill="none" strokeWidth="2.5" stroke="#F4D58D" /></g>);
    case "kit":
      return (<g {...S}><rect x="5" y="12" width="30" height="22" rx="2" fill="#E58AA6" /><path d="M5 19h30M20 12v7" fill="none" /><circle cx="14" cy="27" r="3" fill="#F4D58D" /><rect x="22" y="24" width="8" height="6" fill="#6BA3A0" /></g>);
    case "phone":
      return (<g {...S}><rect x="11" y="3" width="18" height="34" rx="3" fill="#4A4540" /><rect x="13" y="8" width="14" height="22" fill="#7FB7D6" strokeWidth="1.5" /><path d="M15 12l8 8M23 12l-8 8" fill="none" strokeWidth="1.5" /></g>);
    case "post":
      return (<g {...S}><rect x="5" y="6" width="30" height="28" rx="3" fill="#FFF6DE" /><circle cx="13" cy="15" r="3.5" fill="#6BA3A0" /><path d="M20 13h12M20 18h9M9 26h22" fill="none" /><path d="M28 31l2-2 2 2-2 3z" fill="#D9573B" strokeWidth="1.5" /></g>);
    case "adslot":
      return (<g {...S}><rect x="4" y="8" width="32" height="24" rx="2" fill="#F4D58D" /><rect x="8" y="12" width="14" height="16" fill="#6BA3A0" /><path d="M26 14h7M26 19h7M26 24h5" fill="none" /></g>);
    case "patent":
      return (<g {...S}><rect x="8" y="4" width="24" height="32" rx="2" fill="#FFF6DE" /><circle cx="20" cy="15" r="5" fill="none" /><path d="M20 12v3l2 1M13 26h14M13 31h9" fill="none" /><path d="M26 28l5 8 2-5 5-1z" fill="#D9573B" strokeWidth="1.5" /></g>);
    case "cloud":
      return (<g {...S}><path d="M10 28a7 7 0 010-14 9 9 0 0117-2 7 7 0 013 16z" fill="#C7D6E8" /><path d="M20 28l-3 6M26 28l-3 6" fill="none" stroke="#4A78B8" /></g>);
    case "dark":
      return (<g {...S}><circle cx="20" cy="20" r="14" fill="#2B2147" /><circle cx="20" cy="20" r="6" fill="#0D111A" /><path d="M8 14c8-8 20-4 24 6" fill="none" stroke="#B77BE0" strokeWidth="1.5" /></g>);
    case "stock":
      return (<g {...S}><rect x="4" y="6" width="32" height="28" rx="2" fill="#1F2A24" /><path d="M8 28l7-8 5 4 6-10 6 4" fill="none" stroke="#7FE08A" strokeWidth="3" /></g>);
    case "buyout":
      return (<g {...S}><rect x="5" y="14" width="30" height="20" rx="2" fill="#6B5B4A" /><path d="M15 14v-4h10v4M5 22h30" fill="none" /><rect x="18" y="20" width="4" height="5" fill="#F4D58D" /></g>);
    case "deriv":
      return (<g {...S}><path d="M4 32c6 0 6-24 16-24s10 24 16 24z" fill="#C9B5E8" /><path d="M4 32h32M20 8v24" fill="none" strokeDasharray="3 2" /></g>);
    case "hawking":
      return (<g {...S}><circle cx="20" cy="20" r="8" fill="#0D111A" /><ellipse cx="20" cy="20" rx="16" ry="5" fill="none" stroke="#E0A3FF" /><path d="M31 8l3-3M34 14l3-1M9 7L6 4" fill="none" stroke="#E0A3FF" /></g>);
    case "furnace":
      return (<g {...S}><path d="M7 36V14l5-8h16l5 8v22z" fill="#6B6258" /><rect x="13" y="22" width="14" height="14" rx="7" fill="#F4803A" /><path d="M20 24c3 3 3 6 0 8-3-2-3-5 0-8z" fill="#F4D58D" strokeWidth="1.5" /></g>);
    case "ingot":
      return (<g {...S}><path d="M4 30l5-12h22l5 12z" fill="#E0B84A" /><path d="M9 18l-1 5h24l-1-5" fill="none" strokeWidth="1.5" /></g>);
    case "board":
      return (<g {...S}><rect x="4" y="8" width="32" height="24" rx="2" fill="#3F8F5A" /><rect x="14" y="14" width="12" height="12" fill="#2B2F45" /><path d="M7 12h5M28 12h5M7 28h5M28 28h5" fill="none" stroke="#E0B84A" /></g>);
    case "tower":
      return (<g {...S}><rect x="14" y="4" width="12" height="32" rx="2" fill="#C9C2B4" /><path d="M14 12h12M14 20h12M14 28h12M26 14h8M6 22h8" fill="none" /><circle cx="35" cy="14" r="2" fill="#F4803A" strokeWidth="1.5" /></g>);
    case "drill":
      return (<g {...S}><rect x="15" y="3" width="10" height="10" fill="#6B6258" /><path d="M16 13h8l-4 24z" fill="#C9C2B4" /><path d="M17 19h6M18 26h4" fill="none" /></g>);
    case "membrane":
      return (<g {...S}><rect x="6" y="6" width="28" height="28" rx="3" fill="#BFD9E3" /><path d="M14 8v24M20 8v24M26 8v24" fill="none" strokeDasharray="2 2" /></g>);
    case "valve":
      return (<g {...S}><rect x="3" y="22" width="34" height="8" fill="#8FA3B8" /><path d="M20 22v-9M12 13h16" fill="none" strokeWidth="3" /><circle cx="20" cy="26" r="4" fill="#D9573B" /></g>);
    case "tow":
      return (<g {...S}><path d="M8 24l4-9 9-3 9 5 2 9-8 6-10-1z" fill="#8A7A68" /><path d="M30 17l8-8" fill="none" strokeWidth="3" /><circle cx="15" cy="21" r="2" fill="none" strokeWidth="1.5" /></g>);
    case "rack":
      return (<g {...S}><rect x="9" y="4" width="22" height="32" rx="2" fill="#4A4540" />{[9, 16, 23, 30].map((y) => <g key={y}><rect x="12" y={y - 3} width="16" height="5" fill="#8FA3B8" strokeWidth="1.5" /><circle cx="25" cy={y - 0.5} r="1" fill="#7FE08A" stroke="none" /></g>)}</g>);
    case "wafer":
      return (<g {...S}><circle cx="20" cy="20" r="15" fill="#B8C0CC" /><path d="M8 20h24M20 8v24M12 12l16 16M28 12L12 28" fill="none" strokeWidth="1" /></g>);
    case "gen":
      return (<g {...S}><rect x="4" y="14" width="32" height="18" rx="2" fill="#6B8F5A" /><rect x="8" y="8" width="8" height="6" fill="#4A4540" /><path d="M22 20l-3 5h5l-3 5" fill="none" stroke="#F4D58D" strokeWidth="2.5" /></g>);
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

/** Per-act ground colours (Acts 8-10 are darker, cosmic). Colour is decoration only; every state also has text. */
const ACT_THEME: Record<number, { paper: string; paper2: string; ink?: string }> = {
  1: { paper: "#F6E7C8", paper2: "#E8D3A6" }, 2: { paper: "#F2E6CF", paper2: "#DCCBA6" },
  3: { paper: "#EBD3B0", paper2: "#D7B88C" }, 4: { paper: "#F3E3D0", paper2: "#E2C6B0" },
  5: { paper: "#E4E1D3", paper2: "#CCCAB8" }, 6: { paper: "#DDE6E1", paper2: "#C2D3CC" },
  7: { paper: "#D8E2EA", paper2: "#BACADA" },
  8: { paper: "#1F2740", paper2: "#2A3556", ink: "#D8DCE8" },
  9: { paper: "#1B1A3A", paper2: "#2A2852", ink: "#DCD8EE" },
  10: { paper: "#150F2B", paper2: "#241A48", ink: "#E6DDF5" },
};
export const themeStyle = (act: number): CSSProperties => {
  const t = ACT_THEME[act] ?? ACT_THEME[1];
  return { ["--paper" as string]: t.paper, ["--paper-2" as string]: t.paper2, ...(t.ink ? { ["--ink" as string]: t.ink } : {}) } as CSSProperties;
};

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
    <div className={cls} role="application" aria-label={`${industry.name} minigame`} style={{ ...themeStyle(industry.act), ["--up-accent" as string]: accent } as CSSProperties} aria-disabled={disabled || undefined}>
      <div className="up-mg-stage">{children}</div>
      <p className="up-mg-status" role="status" aria-live="polite">{status ?? ""}</p>
      <p className="up-mg-help">{help}</p>
    </div>
  );
}
