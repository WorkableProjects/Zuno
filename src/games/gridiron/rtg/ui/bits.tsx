/** Small parts every page of a life shares. What they look like comes from the era they are in. */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TeamLogo } from "../../screens/ui";
import { schoolMark } from "../marks";
import type { Team } from "../../gmTypes";
import { X } from "lucide-react";
import { reducedMotion } from "../../shell/motion";
import type { Life } from "../life";

export type Era = "hs" | "college" | "pro";
export const eraOf = (l: Life): Era => (l.chapter === "hs" ? "hs" : l.chapter === "college" || (l.chapter === "draft") ? "college" : "pro");
export interface Road { l: Life; /** After changing the life: draws it again, saves it, and says something if there is something to say. */ touch: (say?: string) => void; go: (page: Page | null) => void; play: (how: "play" | "watch" | "sim" | "star") => void; era: Era }
export type Page = "week" | "phone" | "you" | "people" | "money" | "stock" | "season" | "ahead" | "look" | "coach" | "god" | "out";
export const RoadCtx = createContext<Road | null>(null);
export const useRoad = () => useContext(RoadCtx)!;

export function Press({ big, quiet, bad, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { big?: boolean; quiet?: boolean; bad?: boolean }) {
  return <button type="button" {...p} className={`rd-btn${big ? " is-big" : ""}${quiet ? " is-quiet" : ""}${bad ? " is-bad" : ""}${className ? ` ${className}` : ""}`} />;
}
/** A sheet that comes out of the locker: paper in high school, card in college, glass in the pros. */
export function Leaf({ title, onClose, aside, children, wide }: { title: string; onClose?: () => void; aside?: ReactNode; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = document.activeElement;
    box.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    if (!reducedMotion()) box.current?.animate([{ transform: "translateY(5vh) rotate(-0.6deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && onClose && !document.querySelector(".rd-talk")) { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("keydown", esc); if (was instanceof HTMLElement && was.isConnected) was.focus({ preventScroll: true }); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rd-over" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={box} className={`rd-leaf${wide ? " is-wide" : ""}`} role={onClose ? "dialog" : "main"} aria-label={title} data-nav-scope>
        <header><h1 tabIndex={-1}>{title}</h1>{aside}{onClose && <button type="button" className="rd-x" onClick={onClose} aria-label="Back to your locker"><X size={22} aria-hidden="true" /></button>}</header>
        <div className="rd-leaf-in" tabIndex={0} role="region" aria-label={title}>{children}</div>
      </div>
    </div>
  );
}
export function Meter({ name, value, most = 100, note, mark }: { name: string; value: number; most?: number; note?: string; mark?: number }) {
  return (
    <div className="rd-meter">
      <span>{name}</span><b>{Math.round(value)}</b>
      <i role="img" aria-label={`${name}: ${Math.round(value)} of ${most}`}><u style={{ transform: `scaleX(${Math.max(0, Math.min(1, value / most))})` }} />{mark !== undefined && <s style={{ left: `${(100 * mark) / most}%` }} />}</i>
      {note && <small>{note}</small>}
    </div>
  );
}
/**
 * Something done by hand: a mark runs back and forth and is stopped as near to the middle as he can, three times, a little faster each
 * time. Gives 0.7 to 1.3. It can always be left to go as it usually does.
 */
export function Drill({ name, cue, onDone, reps = 3 }: { name: string; cue: string; onDone: (well: number) => void; reps?: number }) {
  const [n, setN] = useState(0), [said, setSaid] = useState(""), sum = useRef(0), at = useRef(0), dot = useRef<HTMLElement>(null), wait = useRef(false);
  useEffect(() => {
    let raf = 0, from = performance.now();
    const slow = reducedMotion() ? 0.55 : 1, turn = (t: number) => {
      raf = requestAnimationFrame(turn);
      if (wait.current) { from = t; return; }
      at.current = Math.sin(((t - from) / 1000) * (2.3 + n * 0.55) * slow);
      if (dot.current) dot.current.style.transform = `translateX(${at.current * 50}cqw)`;
    };
    raf = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  const stop = () => {
    if (wait.current || n >= reps) return;
    const off = Math.abs(at.current), hit = off < 0.1 ? 1 : off < 0.28 ? 0.75 : off < 0.55 ? 0.45 : 0.1;
    sum.current += hit;
    setSaid(hit === 1 ? "Perfect" : hit > 0.7 ? "Good" : hit > 0.4 ? "Close" : "Off");
    wait.current = true;
    window.setTimeout(() => { wait.current = false; setSaid(""); if (n + 1 >= reps) onDone(0.7 + 0.6 * (sum.current / reps)); else setN(n + 1); }, 620);
  };
  const hear = useRef(stop);
  hear.current = stop;
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code === "Space" && !(e.target as HTMLElement).closest?.("button")) { e.preventDefault(); hear.current(); } }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  return (
    <div className="rd-drill" role="group" aria-label={name}>
      <h2>{name}</h2>
      <p>{cue}</p>
      <div className="rd-track"><i className="is-ok" /><i className="is-good" /><b ref={dot} /></div>
      <p className="rd-drill-said" role="status">{said || `${n + 1} of ${reps}`}</p>
      <div className="rd-row"><Press big autoFocus onClick={stop}>Now</Press><Press quiet onClick={() => onDone(1)}>Let it run</Press></div>
    </div>
  );
}

/** A school's crest, drawn from its mascot; a pro club brings its own. */
export function SchoolCrest({ school, size = 40, level = "college" }: { school: { name: string; mascot: string; colors: [string, string] }; size?: number; level?: "hs" | "college" }) {
  const team = useMemo(() => ({ name: school.mascot, colors: school.colors, level, logo: { shape: "shield", glyph: school.name[0] ?? "?", design: schoolMark(school, level) } }) as unknown as Team, [school, level]);
  return <span className="rd-mark" aria-hidden="true"><TeamLogo team={team} size={size} /></span>;
}
