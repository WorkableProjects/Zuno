/**
 * The computer on the desk. It lies exactly on the glass of the monitor in the room: a desktop with icons, windows that can be moved, and a
 * task bar. The programs are the rows of programs.tsx. On a small screen a window takes the whole of it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Minus, Power, X } from "lucide-react";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { formatMoney, formatNum } from "./format";
import { formatBytes, formatSize } from "./guide";
import { useLeaving } from "./primitives";
import { PROGRAMS, type PageProps, type Program, type ProgramId } from "./programs";

export interface Glass { left: number; top: number; width: number; height: number }
interface Win { id: ProgramId; x: number; y: number; down: boolean }
/** The start-up lines are shown once, then the computer only wakes. */
let started = false;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function Computer({ open, wanted, helper, glass, onClose, ...page }: Omit<PageProps, "onOpen"> & {
  open: boolean;
  /** A program to bring to the front; a new object every time. */
  wanted: { id: ProgramId } | null;
  helper: ReactNode;
  glass: () => Glass | null;
  onClose: () => void;
}) {
  const [wins, setWins] = useState<readonly Win[]>([]);
  const [starting, setStarting] = useState(false), [place, setPlace] = useState<Glass | null>(null);
  const { here, leaving } = useLeaving(open, 220);
  const root = useRef<HTMLDivElement>(null), closing = useRef(onClose), find = useRef(glass);
  useEffect(() => { closing.current = onClose; find.current = glass; });

  const show = (id: ProgramId) => setWins((list) => {
    const old = list.find((w) => w.id === id), n = list.length;
    return [...list.filter((w) => w.id !== id), old ? { ...old, down: false } : { id, x: 118 + (n % 4) * 34, y: 10 + (n % 4) * 26, down: false }];
  });
  /** On a small screen every window fills it: putting one away means going back to the icons, not to the window behind it. */
  const lower = (id: ProgramId) => {
    const small = matchMedia("(max-width: 760px), (max-height: 460px)").matches;
    setWins((list) => list.map((w) => (small || w.id === id ? { ...w, down: true } : w)));
  };
  const quit = (id: ProgramId) => setWins((list) => list.filter((w) => w.id !== id));
  useEffect(() => { if (wanted) show(wanted.id); }, [wanted]);

  useLayoutEffect(() => {
    if (!open) return;
    const fit = () => setPlace(find.current());
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    root.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); closing.current(); } };
    window.addEventListener("keydown", onKey);
    let timer = 0;
    if (!started) { started = true; setStarting(true); timer = window.setTimeout(() => setStarting(false), isReducedMotion() ? 500 : 1500); }
    return () => { window.removeEventListener("keydown", onKey); window.clearTimeout(timer); setStarting(false); };
  }, [open]);

  if (!here) return null;
  const { view } = page, up = wins.filter((w) => !w.down), front = up[up.length - 1]?.id;
  const m = view.model.model;
  return <div className={`ca-os${place ? " is-glass" : ""}${leaving ? " is-leaving" : ""}`} inert={leaving} role="dialog" aria-label="Computer" tabIndex={-1} ref={root}
    style={place ? { left: place.left, top: place.top, width: place.width, height: place.height } : undefined}>
    <div className="ca-os-picture">
      {helper && <div className="ca-os-helper">{helper}</div>}
      <div className="ca-os-area">
        <nav className="ca-os-icons" aria-label="Programs">{PROGRAMS.map((p) => { const Icon = p.icon; return <button key={p.id} type="button" className={`ca-os-icon${p.Page ? "" : " is-later"}`} data-coach={`app-${p.id}`} data-icon={p.id} title={p.line} onClick={() => show(p.id)}>
          <span className="ca-os-tile"><Icon size={24} strokeWidth={1.7} aria-hidden="true" />{p.calls?.(view) && <b className="ca-os-dot" aria-label="Something is waiting" />}</span><span>{p.name}</span></button>; })}</nav>
        {wins.map((w, i) => { const p = PROGRAMS.find((x) => x.id === w.id)!; return !w.down && <Window key={w.id} win={w} program={p} order={i} front={w.id === front} page={{ ...page, onOpen: show }}
          onFront={() => { if (w.id !== front) show(w.id); }} onLower={() => lower(w.id)} onQuit={() => quit(w.id)}
          onMoved={(x, y) => setWins((list) => list.map((o) => (o.id === w.id ? { ...o, x, y } : o)))} />; })}
      </div>
      <footer className="ca-os-bar">
        <button type="button" className="ca-os-off" data-coach="leave" onClick={onClose} aria-label="Leave the computer"><Power size={17} strokeWidth={2.2} aria-hidden="true" /><span>Leave</span></button>
        <div className="ca-os-tasks">{PROGRAMS.filter((p) => wins.some((w) => w.id === p.id)).map((p) => { const Icon = p.icon; return <button key={p.id} type="button" data-task={p.id} aria-pressed={p.id === front} onClick={() => (p.id === front ? lower(p.id) : show(p.id))}><Icon size={16} strokeWidth={2} aria-hidden="true" /><span>{p.name}</span></button>; })}</div>
        <span className="ca-os-fact">{formatMoney(view.money, view.settings.notation)}</span>
        <time className="ca-os-clock">{new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
      </footer>
      {starting && <button type="button" className="ca-os-start" onClick={() => setStarting(false)} aria-label="Skip the start">
        {["Bench OS", `Compute     ${formatNum(view.rates.computeTF)} TF`, `Memory      ${formatBytes(view.model.haveGB)}`, `Model       ${m.name || "Bench-1"}, ${formatSize(m.pM)} parameters`, "Ready."].map((t, i) => <span key={t} style={{ "--ca-n": i } as CSSProperties}>{t}</span>)}
      </button>}
    </div>
  </div>;
}

function Window({ win, program, order, front, page, onFront, onLower, onQuit, onMoved }: {
  win: Win; program: Program; order: number; front: boolean; page: PageProps;
  onFront: () => void; onLower: () => void; onQuit: () => void; onMoved: (x: number, y: number) => void;
}) {
  const frame = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), busy = useRef(false);
  /** Between its icon (or its place in the task bar) and its place on the desktop. */
  const travel = (to: "icon" | "task", out: boolean) => {
    const el = body.current, os = el?.closest(".ca-os"), other = os?.querySelector(`[data-${to}="${program.id}"]`);
    if (!el) return null;
    if (isReducedMotion() || !other) return null;
    const a = el.getBoundingClientRect(), b = other.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    const small = { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width}, ${b.height / a.height})`, opacity: 0 };
    const full = { transform: "none", opacity: 1 };
    return el.animate(out ? [full, small] : [small, full], { duration: out ? 170 : 260, easing: EASE, fill: out ? "forwards" : "none" });
  };
  useLayoutEffect(() => { travel("icon", false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = (to: "icon" | "task", then: () => void) => {
    if (busy.current) return;
    busy.current = true;
    const run = travel(to, true);
    if (run) run.onfinish = then; else then();
  };
  const grab = (e: ReactPointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const el = frame.current, area = el?.parentElement;
    if (!el || !area || getComputedStyle(el).position !== "absolute" || el.offsetWidth >= area.clientWidth - 8) return;
    const bar = e.currentTarget, from = { x: e.clientX - win.x, y: e.clientY - win.y };
    let x = win.x, y = win.y;
    bar.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      x = Math.max(60 - el.offsetWidth, Math.min(area.clientWidth - 60, ev.clientX - from.x));
      y = Math.max(0, Math.min(area.clientHeight - 40, ev.clientY - from.y));
      el.style.transform = `translate(${x}px, ${y}px)`;
    };
    const done = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", done); bar.removeEventListener("pointercancel", done); onMoved(x, y); };
    bar.addEventListener("pointermove", move); bar.addEventListener("pointerup", done); bar.addEventListener("pointercancel", done);
  };
  const Icon = program.icon;
  return <section ref={frame} className={`ca-win${front ? " is-front" : ""}`} aria-label={program.name} style={{ transform: `translate(${win.x}px, ${win.y}px)`, zIndex: order + 1 }} onPointerDownCapture={onFront}>
    <div ref={body} className="ca-win-body">
      <header className="ca-win-bar" onPointerDown={grab}><Icon size={16} strokeWidth={2} aria-hidden="true" /><strong>{program.name}</strong>
        <button type="button" data-coach={front ? "lower" : undefined} onClick={() => leave("task", onLower)} aria-label={`Minimise ${program.name}`}><Minus size={16} strokeWidth={2.4} /></button>
        <button type="button" onClick={() => leave("icon", onQuit)} aria-label={`Close ${program.name}`}><X size={16} strokeWidth={2.4} /></button></header>
      <div className={`ca-win-page${program.id === "terminal" ? " is-dark" : ""}`}>{program.Page ? <program.Page {...page} /> : <section className="ca-work-section"><h3>{program.name}</h3><p className="ca-work-note">{program.line} It comes in a later update.</p></section>}</div>
    </div>
  </section>;
}
