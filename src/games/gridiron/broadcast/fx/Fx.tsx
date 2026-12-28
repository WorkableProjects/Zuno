/** Puts the drawn effects on screen: a transition between pictures, and the burst behind a big moment. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { BugEvent } from "../bugEvents";
import { HolidayBadge } from "../HolidayTrim";
import { LeagueMark, ORNAMENT } from "../marks";
import type { PanelColors } from "../situation";
import { HOLIDAYS, showOf, type Theme } from "../themes";
import { BIG, drawBurst } from "./bursts";
import { COVER_MS, COVERED, drawCover, seeds, type Ctx, type Kit, type Paint } from "./covers";
import { drawNetBurst, NET_COVER } from "./network";
import { NetMark } from "../networks/NetMark";
import "./fx.css";

const SEEDS = seeds(400, 20261);
const paintOf = (theme: Theme, a: string, b: string): Paint => ({ a, b, trim: theme.trim, trim2: theme.trim2, flag: theme.flag, ink: theme.ink, paper: theme.plate });

/** A canvas that fills its box and calls `draw` every frame until `ms` have gone by. */
export function Drawn({ ms, theme, a, b, draw, className }: { ms: number; theme: Theme; a: string; b: string; draw: (c: Ctx, seconds: number, k: Kit) => void; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const now = useRef(draw);
  now.current = draw;
  useEffect(() => {
    const el = ref.current, c = el?.getContext("2d");
    if (!el || !c) return;
    // A circle that has shrunk to nothing can come out a hair below it, and the browser throws at that: the whole effect would stop there.
    const round = c.arc.bind(c);
    c.arc = (x, y, r, ...rest) => round(x, y, Math.max(0, r), ...rest);
    // Drawn a little under full size: it moves too fast to tell, and the 3D picture needs the time.
    const scale = Math.min(1, 1280 / Math.max(1, el.clientWidth)) * Math.min(1.5, devicePixelRatio || 1);
    const [w, h] = [el.clientWidth, el.clientHeight];
    el.width = Math.round(w * scale);
    el.height = Math.round(h * scale);
    const kit: Kit = { w, h, p: paintOf(theme, a, b), r: SEEDS, shape: ORNAMENT[theme.id] && typeof Path2D !== "undefined" ? new Path2D(ORNAMENT[theme.id]) : null, theme: theme.id };
    const from = performance.now();
    let id = 0;
    const frame = (t: number) => {
      const s = Math.max(0, t - from) / 1000;
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.clearRect(0, 0, w, h);
      if (s * 1000 >= ms) return;
      c.save();
      now.current(c, s, kit);
      c.restore();
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
    // It plays once, from the moment it is put on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Covers the picture, then shows `children` underneath as it opens. */
export function Transition({ theme, colors, label, still, children }: { theme: Theme; colors: [PanelColors, PanelColors]; label?: string; still?: boolean; children: ReactNode }) {
  const skip = still || typeof window === "undefined", show = showOf(theme);
  const [shown, setShown] = useState(skip);
  const [over, setOver] = useState(skip);
  useEffect(() => {
    if (skip) return;
    const a = window.setTimeout(() => setShown(true), COVER_MS * (COVERED + 0.08));
    const b = window.setTimeout(() => setOver(true), COVER_MS);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [skip]);
  return (
    <>
      {shown && children}
      {!over && (
        <div className="fx-cover" data-theme={theme.tv ? undefined : theme.id} data-net={show} aria-hidden="true" style={{ "--fx": `${COVER_MS}ms` } as CSSProperties}>
          <Drawn ms={COVER_MS} theme={theme} a={colors[0].bg} b={colors[1].bg} draw={(c, s, k) => drawCover(c, theme.wipe, (s * 1000) / COVER_MS, k, show === "zuno" ? undefined : NET_COVER[show])} />
          <span className="fx-mark">
            <span className="fx-spin">{theme.tv ? <NetMark theme={theme} /> : theme.net === "zuno" && HOLIDAYS.has(theme.id) ? <HolidayBadge id={theme.id} /> : <LeagueMark size={220} ink="#F4F5F1" cut={theme.ink} />}</span>
            {label && <strong>{label}</strong>}
          </span>
        </div>
      )}
    </>
  );
}

/** The whole picture reacts to a score, a turnover or a long play, behind the scorebug's own words. */
export function Burst({ e, id, ms, theme, teams, colors, dir }: { e: BugEvent; id: number; ms: number; theme: Theme; teams: [Team, Team]; colors: [PanelColors, PanelColors]; dir: 1 | -1 }) {
  if (!BIG.has(e.kind)) return null;
  // A score has a scene of its own over the whole picture (networks/TdShow.tsx): nothing is thrown in front of that. 3D keeps its wall.
  if (theme.tv !== "d3" && e.size === "takeover" && !/final|flag|injury/.test(e.kind)) return null;
  const c = colors[e.side], end = ms / 1000, show = showOf(theme);
  const score = /touchdown|final|safety/.test(e.kind);
  const word = e.kind === "defensive-touchdown" && e.title === "Pick six" ? "PICK SIX" : e.kind === "big-play" ? e.title.toUpperCase() : null;
  return (
    <div className={`fx-burst is-${e.kind}`} data-take={id % 4} data-theme={theme.id} data-net={show} aria-hidden="true" style={{ "--tc": c.bg, "--tc-ink": c.ink, "--tc-trim": c.trim, "--ms": `${ms}ms` } as CSSProperties}>
      <Drawn ms={ms} theme={theme} a={c.bg} b={c.trim} draw={(ctx, s, k) => { const m = { kind: e.kind, take: id, dir, theme: theme.id }; if (show === "zuno") drawBurst(ctx, m, s, end, k); else drawNetBurst(show, ctx, m, s, end, k); }} />
      {theme.net === "zuno" && (score || /interception|fumble|downs/.test(e.kind)) && <span className="fx-crest"><span><TeamLogo team={teams[e.side]} size={280} /></span></span>}
      {e.kind === "safety" && <b className="fx-two">2</b>}
      {theme.net === "zuno" && word && <strong className="fx-word">{[...word].map((ch, i) => <i key={i} style={{ "--i": i } as CSSProperties}>{ch === " " ? "\u00a0" : ch}</i>)}</strong>}
    </div>
  );
}
