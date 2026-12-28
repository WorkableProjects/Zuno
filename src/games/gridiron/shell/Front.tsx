/**
 * The way in: a loading picture, a title that waits for any button, and one menu with a rail of modes down the side. Everything is one place:
 * the name on the title flies to the top of the rail, the floor and the strip of lights change their words with the mode, and the white
 * marker in the rail glides to whatever is picked. Inside a career nothing of this is used.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Team } from "../gmTypes";
import { gmUi } from "../gmUiSfx";
import { Backdrop } from "./Backdrop";
import { reducedMotion } from "./motion";
import { uiSize } from "./size";
import { teamVars } from "./theme";
import "./front.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
/** Once in a visit: whoever comes back from a career has already been let in. */
let entered = false;

/** The game's own name, with its own ball and its own crest. */
export function Lockup() {
  return (
    <span className="fr-lock" aria-hidden="true">
      <svg className="fr-badge" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#fff" /><g transform="rotate(-32 50 50)"><path d="M12 50C22 27 78 27 88 50 78 73 22 73 12 50z" fill="#0b0e1a" /><path d="M34 50h32M40 44v12M47 43v14M53 43v14M60 44v12" stroke="#fff" strokeWidth="3.600" fill="none" /></g></svg>
      <b>Gridiron</b>
      <svg className="fr-crest" viewBox="0 0 80 100"><path d="M40 3c10 9 22 11 35 9v45c0 20-17 31-35 40C22 88 5 77 5 57V12c13 2 25 0 35-9z" fill="#1a37e6" stroke="#fff" strokeWidth="5" /><path d="M8 40h64" stroke="#fff" strokeWidth="5" /><text x="40" y="76" textAnchor="middle" fontSize="33" fontWeight="900" fill="#fff" fontFamily="Saira Variable, sans-serif">GM</text><path d="M40 13l3 7 7 .6-5 5 1.500 7L40 29l-6.500 3.600 1.500-7-5-5 7-.6z" fill="#fff" /></svg>
      <b>GM</b>
    </span>
  );
}

export interface Mode { id: string; name: string; icon: ReactNode; title: string; about: string; /** The word on the floor and on the lights. */ word: string; body: ReactNode; /** A line under it starts a new group in the rail. */ after?: boolean }
const HOUSE: Pick<Team, "colors" | "name" | "city" | "abbr"> = { colors: ["#1a2fd0", "#8fb0ff"], name: "Gridiron", city: "", abbr: "GM" };

export function Front({ modes, at, onMode, ready, top, foot, onBack }: { modes: Mode[]; at: string; onMode: (id: string) => void; /** The saves have been read. */ ready: boolean; top?: ReactNode; foot?: ReactNode; onBack: () => void }) {
  const [stage, setStage] = useState<"load" | "title" | "menu">(entered || typeof window === "undefined" ? "menu" : "load");
  const root = useRef<HTMLDivElement>(null), lock = useRef<HTMLDivElement>(null), home = useRef<HTMLDivElement>(null), rail = useRef<HTMLElement>(null), pill = useRef<HTMLSpanElement>(null), go = useRef<HTMLButtonElement>(null);
  const i = Math.max(0, modes.findIndex((m) => m.id === at)), mode = modes[i], was = useRef(i), down = i >= was.current;
  useEffect(() => { was.current = i; }, [i]);
  // The picture stays up until the saves are there, and long enough to be a picture.
  useEffect(() => { if (stage !== "load" || !ready) return; const id = window.setTimeout(() => setStage("title"), reducedMotion() ? 200 : 1700); return () => window.clearTimeout(id); }, [stage, ready]);
  const enter = () => {
    if (stage !== "title") return;
    entered = true;
    gmUi("confirm");
    const a = lock.current?.getBoundingClientRect(), b = home.current?.getBoundingClientRect();
    if (!lock.current || !a || !b || !b.width || reducedMotion()) { setStage("menu"); return; }
    // The name itself goes to the rail: it turns on its side on the way and is set down there.
    const s = b.height / a.width, x = b.left + b.width / 2 - (a.left + a.width / 2), y = b.top + b.height / 2 - (a.top + a.height / 2);
    root.current?.setAttribute("data-going", "");
    const fly = lock.current.animate([{ transform: "none" }, { transform: `translate(${x * 0.3}px, ${y * 0.1 - 30}px) scale(${(1 + s) / 1.7}) rotate(14deg)`, offset: 0.35 }, { transform: `translate(${x}px, ${y}px) scale(${s}) rotate(90deg)` }], { duration: 720, easing: "cubic-bezier(.6, 0, .15, 1)", fill: "forwards" });
    const land = () => { root.current?.removeAttribute("data-going"); setStage("menu"); };
    fly.onfinish = land; fly.oncancel = land;
  };
  // Any button at all, on anything.
  useEffect(() => {
    if (stage === "menu") return;
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || e.key === "Tab" || e.key === "Escape") return; e.preventDefault(); if (stage === "load") setStage("title"); else enter(); };
    window.addEventListener("keydown", key);
    if (stage === "title") go.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", key);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stage !== "menu") return;
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape" || e.defaultPrevented || root.current?.querySelector('[role="alertdialog"], .gx-ask')) return; e.preventDefault(); onBack(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [stage, onBack]);
  useLayoutEffect(() => {
    const b = rail.current?.querySelector<HTMLElement>(`[data-mode="${at}"]`);
    if (b && pill.current) pill.current.style.transform = `translateY(${b.offsetTop}px)`;
  }, [at, stage]);
  useEffect(() => { if (stage === "menu") root.current?.querySelector<HTMLElement>("[data-nav-default]")?.focus({ preventScroll: true }); }, [stage]);
  const pick = (id: string) => { if (id !== at) { gmUi("tab"); onMode(id); } };
  const strip = [0, 1, 2, 3, 4, 5].map((k) => <span key={k}>{k % 2 ? mode.word : <Lockup />}</span>);
  return (
    <div className="gx gx-front fr" data-stage={stage} data-size={uiSize()} style={teamVars(HOUSE)} ref={root}>
      <Backdrop spot={mode.id === "road" ? "tunnel" : mode.id === "franchise" ? "high" : "midfield"} team={HOUSE} />
      <div className="fr-air" aria-hidden="true">
        <i className="fr-haze" /><i className="fr-haze is-2" /><i className="fr-beam" /><i className="fr-beam is-2" />
        <div className="fr-strip"><div>{strip}{strip}</div></div><div className="fr-strip is-below"><div>{strip}{strip}</div></div>
        <div className="fr-floor"><b key={mode.word}>{mode.word}</b></div>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <u key={k} style={v({ "--i": k })} />)}
      </div>
      {stage === "load" && (
        <div className="fr-load" role="status" aria-label="Loading Gridiron GM" onClick={() => setStage("title")}>
          <div className="fr-cloth" aria-hidden="true"><b>Gridiron</b><b>Gridiron</b><em>Coach it. Play it. Live it.</em><em>Gridiron GM</em></div>
          <div className="fr-load-name"><Lockup /></div>
          <span className="fr-chev" aria-hidden="true">{[0, 1, 2, 3].map((k) => <i key={k} style={v({ "--i": k })} />)}{[0, 1, 2, 3].map((k) => <i key={`r${k}`} className="is-r" style={v({ "--i": k })} />)}</span>
        </div>
      )}
      {stage !== "menu" && (
        <div className="fr-title" onClick={enter}>
          <div className="fr-name" ref={lock}><Lockup /></div>
          <button type="button" ref={go} className="fr-any" onClick={(e) => { e.stopPropagation(); enter(); }}>Press any button</button>
          <p>Gridiron GM, a Zuno game</p>
        </div>
      )}
      <div className="fr-menu" inert={stage !== "menu"}>
        <nav className="fr-rail" ref={rail} aria-label="Game modes">
          <div className="fr-home" ref={home}><Lockup /></div>
          <span className="fr-pill" ref={pill} aria-hidden="true" />
          {modes.map((m) => <button key={m.id} type="button" data-mode={m.id} data-after={m.after || undefined} aria-label={m.name} aria-current={m.id === at || undefined} title={m.name} onFocus={() => stage === "menu" && pick(m.id)} onClick={() => pick(m.id)}>{m.icon}</button>)}
        </nav>
        <main className="fr-main" key={mode.id} data-way={down ? "down" : "up"}>
          {top}
          <div className="fr-head"><h1 tabIndex={-1} data-screen-title>{[...mode.title].map((ch, k) => <span key={k} style={v({ "--i": k })}>{ch === " " ? "\u00a0" : ch}</span>)}</h1><p>{mode.about}</p></div>
          <div className="fr-body">{mode.body}</div>
        </main>
        <footer className="fr-foot"><button type="button" onClick={onBack}><kbd>Esc</kbd>Back to Zuno</button>{foot}<span className="fr-foot-r"><Lockup /></span></footer>
      </div>
    </div>
  );
}
