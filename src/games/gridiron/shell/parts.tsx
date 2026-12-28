/** Building blocks shared by every menu screen. */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, ChevronLeft, X } from "lucide-react";
import { Dialog } from "../../../components/ui/Dialog";
import { fullName, ovr } from "../gmPlayers";
import { crestOf } from "../gmCrests";
import type { LogoSpec, Player, ScheduledGame, Team } from "../gmTypes";
import { CrestArt, injuryTag, useGm } from "../screens/ui";
import { EASE, flip, MS, play, reducedMotion, type SceneSpec } from "./motion";
import { portraitUrl, type Expression } from "./portrait";
import { tierOf } from "./selectors";
import { luminance, mix, teamVars, TEXT, tonesOf } from "./theme";

// ---------------------------------------------------------------------------
// What the frame offers to screens

export interface ShellApi {
  /** Plays a moment. The result must already be applied and saved. */
  scene: (s: SceneSpec) => Promise<void>;
  /** Saves now; used right before a scene plays. */
  save: () => void;
  openGame: (g: ScheduledGame) => void;
  openNews: () => void;
  launch: (g: ScheduledGame, side: 0 | 1 | null) => void;
  advance: () => void;
  /** Opens the calendar to jump ahead on. */
  jump: () => void;
  /** Plays every game left this week without moving the calendar. */
  simWeek: () => void;
  busy: boolean;
  back: () => void;
  /** Rectangle of the thing that opened a player, so his page can grow out of it. */
  origin: { current: DOMRect | null };
}
const nothing = () => undefined;
export const ShellCtx = createContext<ShellApi>({ scene: () => Promise.resolve(), save: nothing, openGame: nothing, openNews: nothing, launch: nothing, advance: nothing, jump: nothing, simWeek: nothing, busy: false, back: nothing, origin: { current: null } });
export const useShell = () => useContext(ShellCtx);

export type Hint = [key: string, label: string];
export const HintCtx = createContext<(h: Hint[]) => void>(nothing);
/** Puts this screen's own keys in the hint strip while it is open. */
export function useHints(hints: Hint[]) {
  const set = useContext(HintCtx);
  const key = JSON.stringify(hints);
  useEffect(() => {
    set(JSON.parse(key) as Hint[]);
    return () => set([]);
  }, [key, set]);
}

/** Runs a key handler for this screen. Typing in a field and open dialogs are left alone. */
export function useKeys(handler: (e: KeyboardEvent) => void, on = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!on) return;
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector("[data-nav-scope],[data-gx-scene]")) return;
      ref.current(e);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [on]);
}
export const typing = (t: EventTarget | null) => typeof HTMLElement !== "undefined" && t instanceof HTMLElement && (t.isContentEditable || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && !["checkbox", "radio", "button", "range", "file"].includes(t.type)));

// ---------------------------------------------------------------------------
// Headings and slabs

export function Title({ children, note, back }: { children: ReactNode; note?: ReactNode; back?: boolean }) {
  const { back: goBack } = useShell();
  return (
    <header className="gx-title">
      {back && <button type="button" className="gx-back" onClick={goBack} aria-label="Back"><ChevronLeft size={22} aria-hidden="true" /></button>}
      <h1 tabIndex={-1} data-screen-title>{children}</h1>
      {note && <div className="gx-title-note">{note}</div>}
    </header>
  );
}

export function Slab({ title, aside, children, className, as: As = "section", style }: { title?: ReactNode; aside?: ReactNode; children?: ReactNode; className?: string; as?: "section" | "div" | "aside"; style?: CSSProperties }) {
  const id = useId();
  return (
    <As className={`gx-slab${className ? ` ${className}` : ""}`} aria-labelledby={title && As !== "div" ? id : undefined} style={style}>
      {(title || aside) && (
        <header className="gx-slab-head">
          {title && <h2 id={id}>{title}</h2>}
          {aside && <div className="gx-slab-aside">{aside}</div>}
        </header>
      )}
      {children}
    </As>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="gx-empty">{children}</p>;

export function Scroller({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div className={`gx-xscroll${className ? ` ${className}` : ""}`} role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

// ---------------------------------------------------------------------------
// Buttons and choices

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { look?: "main" | "line" | "quiet" | "bad"; small?: boolean; busy?: boolean };
export function Btn({ look = "line", small, busy, className, children, type = "button", ...rest }: BtnProps) {
  return <button type={type} className={`gx-btn is-${look}${small ? " is-sm" : ""}${busy ? " is-busy" : ""}${className ? ` ${className}` : ""}`} aria-busy={busy || undefined} {...rest}>{children}</button>;
}

/** One-of-many choice. Arrow keys move inside it, Tab passes it by. */
export function Choice<T extends string | number>({ value, options, onChange, label, small }: { value: T; options: ReadonlyArray<readonly [T, ReactNode]>; onChange: (v: T) => void; label: string; small?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const move = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const i = (options.findIndex(([v]) => v === value) + d + options.length) % options.length;
    onChange(options[i][0]);
    root.current?.querySelectorAll<HTMLButtonElement>("button")[i]?.focus();
  };
  return (
    <div ref={root} className={`gx-choice${small ? " is-sm" : ""}`} role="radiogroup" aria-label={label} onKeyDown={move}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="gx-field"><span>{label}</span>{children}</label>;
}

/** Asks before doing something that can't be taken back. Escape cancels. */
export function Ask({ label, children, yes, onYes, onNo, no = "Cancel", bad, extra }: { label: string; children: ReactNode; yes: string; onYes: () => void; onNo: () => void; no?: string; bad?: boolean; extra?: ReactNode }) {
  return (
    <div className="gx-ask" role="alertdialog" aria-label={label} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onNo(); } }}>
      <div>{children}</div>
      <div className="gx-row">
        <Btn look={bad ? "bad" : "main"} autoFocus onClick={onYes}>{yes}</Btn>
        {extra}
        <Btn look="quiet" onClick={onNo}>{no}</Btn>
      </div>
    </div>
  );
}

export function Sheet({ title, onClose, children, className, note }: { title: string; onClose: () => void; children: ReactNode; className?: string; note?: ReactNode }) {
  return (
    <Dialog title={title} onClose={onClose} wide>
      {(close) => (
        <div className={`gx-sheet${className ? ` ${className}` : ""}`}>
          <header>
            <h2>{title}</h2>
            {note}
            <button type="button" className="gx-x" onClick={close} aria-label="Close"><X size={20} aria-hidden="true" /></button>
          </header>
          <div className="gx-sheet-body">{children}</div>
        </div>
      )}
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Numbers that move

/** A number whose digits roll to a new value. Rises flash good, falls flash bad, each with an arrow. */
export function Roll({ value, className, decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const text = value.toFixed(decimals);
  const was = useRef(value);
  const [dir, setDir] = useState<"" | "up" | "down">("");
  useEffect(() => {
    if (was.current === value) return;
    setDir(value > was.current ? "up" : "down");
    was.current = value;
    const id = window.setTimeout(() => setDir(""), 1300);
    return () => window.clearTimeout(id);
  }, [value]);
  return (
    <span className={`gx-roll${dir ? ` is-${dir}` : ""}${className ? ` ${className}` : ""}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="gx-roll-in">
        {text.split("").map((d, i) => (/\d/.test(d)
          ? <span key={text.length - i} className="gx-digit"><i style={{ transform: `translateY(${-Number(d) * 10}%)` }}>{"0123456789".split("").map((x) => <b key={x}>{x}</b>)}</i></span>
          : <span key={text.length - i}>{d}</span>))}
      </span>
      {dir && <span className="gx-roll-tag" aria-hidden="true">{dir === "up" ? <ArrowUp size="0.45em" /> : <ArrowDown size="0.45em" />}</span>}
    </span>
  );
}

/** Counts up from zero once, when it first shows. */
export function CountUp({ value, delay = 0, className }: { value: number; delay?: number; className?: string }) {
  const [v, setV] = useState(value);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current || reducedMotion()) { setV(value); return; }
    first.current = false;
    let raf = 0;
    const t0 = performance.now() + delay;
    const from = Math.max(0, value - 24);
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 600));
      setV(Math.round(from + (value - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, delay]);
  return <span className={className}><span className="sr-only">{value}</span><span aria-hidden="true">{v}</span></span>;
}

export type Tone = "good" | "warn" | "bad" | "team" | "plain";
export const toneOf = (v: number, good = 70, warn = 45): Tone => (v >= good ? "good" : v >= warn ? "warn" : "bad");

/** A ring that draws to its value by turning two half discs, so only transforms animate. */
export function Ring({ value, label, center, note, tone = toneOf(value), size = 108 }: { value: number; label: string; center?: ReactNode; note?: ReactNode; tone?: Tone; size?: number }) {
  const v = Math.max(0, Math.min(100, value));
  const [shown, setShown] = useState(v);
  useLayoutEffect(() => { if (!reducedMotion()) setShown(0); }, []);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(v))); return () => cancelAnimationFrame(id); }, [v]);
  const deg = shown * 3.6;
  // Longer text gets smaller so it always clears the ring.
  const chars = typeof center === "string" ? center.length : 3;
  return (
    <figure className={`gx-ring is-${tone}`} style={{ "--ring-size": `${size}px` } as CSSProperties}>
      <div className="gx-ring-dial" role="img" aria-label={`${label}: ${typeof center === "string" ? center : Math.round(value)}`}>
        <span className="gx-ring-half is-right"><i style={{ transform: `rotate(${Math.min(180, deg) - 180}deg)` }} /></span>
        <span className="gx-ring-half is-left"><i style={{ transform: `rotate(${Math.max(180, deg) - 360}deg)` }} /></span>
        <strong aria-hidden="true" style={{ fontSize: `calc(var(--ring-size) * ${chars > 6 ? 0.155 : chars > 4 ? 0.19 : 0.27})` }}>{center ?? Math.round(value)}</strong>
      </div>
      <figcaption><b>{label}</b>{note && <span>{note}</span>}</figcaption>
    </figure>
  );
}

export function Bar({ value, tone = "team", mark, label }: { value: number; tone?: Tone; mark?: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <span className={`gx-bar is-${tone}${value > 100 || (label === undefined && value > 99) ? " is-beyond" : ""}`} role={label ? "meter" : undefined} aria-label={label} aria-valuemin={label ? 0 : undefined} aria-valuemax={label ? 100 : undefined} aria-valuenow={label ? Math.round(v) : undefined}>
      <i style={{ transform: `scaleX(${v / 100})` }} />
      {mark !== undefined && <b style={{ left: `${mark}%` }} />}
    </span>
  );
}

/** A rating plate: the number, on a trim that says bronze, silver or gold. */
export function Rating({ p, value, big }: { p?: Player; value?: number; big?: boolean }) {
  const v = value ?? (p ? ovr(p) : 0);
  return <span className={`gx-rate is-${tierOf(v)}${v > 99 ? " is-beyond" : ""}${v < 60 ? " is-low" : ""}${big ? " is-big" : ""}`}>{v}</span>;
}

export function Flag({ tone, children }: { tone: "good" | "warn" | "bad"; children: ReactNode }) {
  return <span className={`gx-flag is-${tone}`}>{tone === "good" ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : <AlertTriangle size={13} strokeWidth={2.4} aria-hidden="true" />}{children}</span>;
}
export const Delta = ({ v }: { v: number }) => (v === 0 ? <span className="gx-delta">0</span> : <span className={`gx-delta is-${v > 0 ? "good" : "bad"}`}>{v > 0 ? <ArrowUp size={12} strokeWidth={3} aria-hidden="true" /> : <ArrowDown size={12} strokeWidth={3} aria-hidden="true" />}{Math.abs(v)}<span className="sr-only">{v > 0 ? " up" : " down"}</span></span>);

// ---------------------------------------------------------------------------
// Clubs and players

const SHAPE: Record<LogoSpec["shape"], { d: string; cy: number }> = {
  shield: { d: "M50 4 L92 15 V52 C92 74 74 90 50 97 C26 90 8 74 8 52 V15 Z", cy: 48 },
  circle: { d: "M50 4 A46 46 0 1 1 49.9 4 Z", cy: 50 },
  diamond: { d: "M50 2 L97 50 L50 98 L3 50 Z", cy: 50 },
  hex: { d: "M50 3 L91 26 V74 L50 97 L9 74 V26 Z", cy: 50 },
  star: { d: "M50 3 L63 33 L97 37 L72 60 L79 95 L50 78 L21 95 L28 60 L3 37 L37 33 Z", cy: 53 },
  bolt: { d: "M6 10 H94 L84 60 L50 96 L16 60 Z", cy: 46 },
};
/** The club's mark, drawn for any size: rim, field, a lit half and a cut letter. */
export function Mark({ team, size, className }: { team: Pick<Team, "logo" | "colors" | "abbr"> & { name?: string }; size?: number; className?: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [a, b] = team.colors;
  const s = SHAPE[team.logo.shape];
  const x = tonesOf(team);
  const field = a, rim = mix(b, "#ffffff", 0.06);
  // A dark second colour can't carry the letter, so the letter goes light and the dark becomes its outline.
  const dark = luminance(b) < 0.09;
  const two = team.logo.glyph.length > 1;
  if (crestOf(team)) return <svg className={`gx-mark${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"><CrestArt team={team} /></svg>;
  const fs = (two ? 38 : 54) * (team.logo.shape === "star" || team.logo.shape === "diamond" ? 0.76 : 1);
  return (
    <svg className={`gx-mark${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs><clipPath id={`k${id}`}><path d={s.d} transform={`translate(50 ${s.cy}) scale(.84) translate(-50 ${-s.cy})`} /></clipPath></defs>
      <path d={s.d} fill={mix(x.solid, "#000000", 0.55)} stroke={mix(x.solid, "#000000", 0.55)} strokeWidth="5" strokeLinejoin="round" />
      <path d={s.d} fill={rim} />
      <g clipPath={`url(#k${id})`}>
        <rect width="100" height="100" fill={field} />
        <path d="M0 0 H100 L0 100 Z" fill="#fff" opacity=".13" />
        <path d="M100 44 V100 H44 Z" fill="#000" opacity=".22" />
        <path d={`M-6 ${s.cy + 31} L106 ${s.cy + 13} V${s.cy + 18} L-6 ${s.cy + 36} Z`} fill={rim} opacity=".9" />
      </g>
      <text x="50" y={s.cy + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight="900" className="gx-mark-t" fill={dark ? TEXT : rim} stroke={dark ? rim : mix(field, "#000000", 0.55)} strokeWidth={fs * 0.13} strokeLinejoin="round" paintOrder="stroke">{team.logo.glyph}</text>
    </svg>
  );
}

export function Club({ team, full, size = 22 }: { team: Team; full?: boolean; size?: number }) {
  return <span className="gx-club"><Mark team={team} size={size} /><span>{full ? `${team.city} ${team.name}` : team.abbr}</span></span>;
}

export function Portrait({ player, size, mood, className, plate }: { player: Player; size?: number; mood?: Expression; className?: string; plate?: boolean }) {
  const { c } = useGm();
  const t = player.teamId !== null ? c.teams[player.teamId] : null;
  return (
    <span className={`gx-face${plate ? " is-plate" : ""}${className ? ` ${className}` : ""}`} style={{ ...(size ? { width: size, height: size } : {}), ...(t ? teamVars(t) : {}) }}>
      <img src={portraitUrl(player, t ? t.colors : null, mood)} alt="" draggable={false} decoding="async" loading={size && size < 60 ? "lazy" : undefined} />
    </span>
  );
}

/** Opens a player and remembers where from, so his page can grow out of that spot. */
export function useOpenPlayer() {
  const { openPlayer } = useGm();
  const { origin } = useShell();
  return (id: number, from?: Element | null) => {
    origin.current = from?.getBoundingClientRect() ?? null;
    openPlayer(id);
  };
}

export function PlayerName({ p, short, className }: { p: Player; short?: boolean; className?: string }) {
  const open = useOpenPlayer();
  return <button type="button" className={`gx-name${className ? ` ${className}` : ""}`} onClick={(e) => open(p.id, e.currentTarget)}>{short ? p.last : fullName(p)}</button>;
}

export function Hurt({ p }: { p: Player }) {
  if (!p.injury) return null;
  if (p.injury.name === "Holdout") return <Flag tone="bad">Holding out</Flag>;
  return <Flag tone="bad">{injuryTag(p)}, {p.injury.weeks} wk</Flag>;
}

/** Row with a face, used in lists across the menus. */
export function Person({ p, sub, right, onOpen }: { p: Player; sub: ReactNode; right?: ReactNode; onOpen?: () => void }) {
  const open = useOpenPlayer();
  const face = useRef<HTMLSpanElement>(null);
  return (
    <div className="gx-person">
      <button type="button" className="gx-person-main" onClick={() => (onOpen ? onOpen() : open(p.id, face.current))}>
        <span ref={face}><Portrait player={p} size={48} plate /></span>
        <span className="gx-person-t"><b>{fullName(p)}</b><span>{sub}</span></span>
      </button>
      {right}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Motion helpers for lists

/** Remembers where rows were by key and slides them to their new place, even across visits when `store` is named. */
const lastOrder = new Map<string, string[]>();
export function useClimb(store: string, order: string[]) {
  const root = useRef<HTMLElement | null>(null);
  const key = order.join();
  useLayoutEffect(() => {
    const before = lastOrder.get(store);
    lastOrder.set(store, order);
    const el = root.current;
    if (!el || !before || before.join() === key || reducedMotion()) return;
    const rows = Array.from(el.querySelectorAll<HTMLElement>("[data-climb]"));
    const h = rows[0]?.getBoundingClientRect().height ?? 0;
    for (const r of rows) {
      const k = r.dataset.climb!;
      const was = before.indexOf(k), now = order.indexOf(k);
      if (was < 0 || was === now) continue;
      play(r, { transform: `translateY(${(was - now) * h}px)` }, { transform: "none" }, { ms: MS.stage, delay: 160 });
    }
  }, [store, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return root;
}

/** Slides children marked data-flip="key" from their previous place whenever `on` changes. */
export function useFlip(on: string) {
  const root = useRef<HTMLDivElement>(null);
  const was = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const next = new Map<string, DOMRect>();
    for (const x of Array.from(el.querySelectorAll<HTMLElement>("[data-flip]"))) {
      const k = x.dataset.flip!;
      const r = x.getBoundingClientRect();
      if (was.current.has(k)) flip(x, was.current.get(k), { ms: 420 });
      else if (was.current.size) play(x, { opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }, { ms: MS.move });
      next.set(k, r);
    }
    was.current = next;
  }, [on]);
  return root;
}

/** Deals children marked data-deal in one after another when the screen opens. */
export function useDeal(on: string = "", step = 55) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    root.current?.querySelectorAll("[data-deal]").forEach((x, i) => play(x, { opacity: 0, transform: "translateY(26px) scale(.98)" }, { opacity: 1, transform: "none" }, { ms: 420, delay: i * step, ease: EASE.out }));
  }, [on, step]);
  return root;
}

/** Leans a card a few degrees toward the pointer. */
export function useTilt<T extends HTMLElement>(max = 5) {
  const ref = useRef<T>(null);
  return {
    ref,
    onPointerMove: (e: React.PointerEvent) => {
      const el = ref.current;
      if (!el || e.pointerType === "touch" || reducedMotion()) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--tilt", `perspective(900px) rotateY(${(x * max).toFixed(2)}deg) rotateX(${(-y * max).toFixed(2)}deg)`);
      el.style.setProperty("--drift", `translate(${(-x * 14).toFixed(1)}px, ${(-y * 10).toFixed(1)}px)`);
    },
    onPointerLeave: () => { ref.current?.style.removeProperty("--tilt"); ref.current?.style.removeProperty("--drift"); },
  };
}
