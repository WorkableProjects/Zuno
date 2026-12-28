/**
 * The other games, along the bottom of the picture for as long as this one goes on, and what this one's men have done when there are few
 * or none. tickers.ts knows what each package fits in. One line slides down and away, and then the next comes down from above.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { LeagueScore } from "../league";
import { themeVars } from "../Scorebug";
import { showOf, type Theme } from "../themes";
import { deal, stays, TICKERS, type Leaf, type Stat } from "../tickers";
import { v } from "../networks/pieces";
import { SeasonDress } from "../networks/Season";
import "./around.css";

/** How much of the game is gone, 0 to 1, from the words that say where it stands. */
const gone = (g: LeagueScore) => { if (g.final) return 1; const q = /(\d)(?:st|nd|rd|th)?/.exec(g.state); return /half/i.test(g.state) ? 0.5 : q ? Math.min(0.98, (Number(q[1]) - 0.4) / 4) : 0; };
export function Ticker({ games, stats = [], week, theme, teams }: { games: LeagueScore[]; stats?: Stat[]; week: string; theme: Theme; teams: Team[] }) {
  const pack = showOf(theme), spec = TICKERS[pack], box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(1100), [turn, setTurn] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const see = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width)); });
    see.observe(el);
    return () => see.disconnect();
  }, [games.length + stats.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaves = deal(spec, width, games, stats), now = leaves.length ? leaves[turn % leaves.length] : null, stay = now ? stays(spec, now) : 0, more = leaves.length > 1;
  useEffect(() => { if (!more) return; const id = window.setTimeout(() => setTurn((n) => n + 1), stay + spec.away + spec.land); return () => window.clearTimeout(id); }, [turn, stay, more, spec]);
  // What was up a moment ago, as it was when it left.
  const shown = useRef<{ turn: number; leaf: Leaf | null }>({ turn, leaf: now }), [gone_, setGone] = useState<{ turn: number; leaf: Leaf } | null>(null);
  useLayoutEffect(() => {
    if (shown.current.turn === turn) { shown.current.leaf = now; return; }
    const was = shown.current;
    shown.current = { turn, leaf: now };
    if (was.leaf) setGone({ turn: was.turn, leaf: was.leaf });
  });
  useEffect(() => { if (!gone_) return; const id = window.setTimeout(() => setGone(null), spec.away + spec.step * 6 + 40); return () => window.clearTimeout(id); }, [gone_, spec]);
  // Only a score that really changed lights up, not one that is merely shown again.
  const known = useRef(new Map<number, string>()), fresh = new Set(games.filter((g) => known.current.has(g.id) && known.current.get(g.id) !== `${g.score}`).map((g) => g.id));
  const scores = games.map((g) => `${g.id}:${g.score}`).join();
  useEffect(() => { const id = window.setTimeout(() => games.forEach((g) => known.current.set(g.id, `${g.score}`)), 900); return () => window.clearTimeout(id); }, [scores]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!now) return null;
  const club = (abbr: string) => teams.find((x) => x.abbr === abbr);
  const side = (abbr: string, n: number, up: boolean) => { const t = club(abbr); return <span data-up={up || undefined} style={t ? v({ "--c": t.colors[0] }) : undefined}>{t && <i><TeamLogo team={t} size={20} /></i>}{abbr} <b key={n}>{n}</b></span>; };
  const card = (g: LeagueScore, i: number) => <li key={g.id} data-new={fresh.has(g.id) || undefined} data-final={g.final || undefined} data-tight={(!g.final && gone(g) > 0.7 && Math.abs(g.score[0] - g.score[1]) <= 8) || undefined} style={v({ "--i": i, "--p": gone(g) })}><u key={`${g.score}`} />{side(g.away, g.score[1], g.score[1] > g.score[0])}{side(g.home, g.score[0], g.score[0] > g.score[1])}<em>{g.state}</em></li>;
  const line = (s: Stat, i: number) => { const t = club(s.team); return <li key={s.key} className="is-stat" style={v({ "--i": i, "--p": 0, ...(t ? { "--c": t.colors[0] } : {}) })}>{t && <i><TeamLogo team={t} size={20} /></i>}<small>{s.label}</small><strong>{s.text}</strong></li>; };
  const leaf = (l: Leaf, key: number, go: "in" | "out" | "still") => l.kind === "run"
    ? <div className="ti-leaf ti-long" key={key} data-go={go}><div className="ti-run" style={v({ "--n": l.games.length })}>{[0, 1].map((k) => <ul key={k} aria-hidden={k === 1 || undefined}>{l.games.map(card)}</ul>)}</div></div>
    : <ul className="ti-leaf ti-page" key={key} data-go={go} aria-hidden={go === "out" || undefined} style={v({ "--n": l.across, gap: spec.gap })}>{l.kind === "scores" ? l.games.map(card) : l.stats.map(line)}</ul>;
  return (
    <div className="ti" data-pack={pack} data-tv={theme.tv} style={{ ...themeVars(theme), ...v({ "--away": `${spec.away}ms`, "--land": `${spec.land}ms`, "--step": `${spec.step}ms`, "--lean": `${spec.lean}px`, "--set": spec.set }) }}><strong>{week}</strong><SeasonDress theme={theme} where="scores" /><div ref={box}>
      {gone_ && gone_.turn !== turn && leaf(gone_.leaf, gone_.turn, "out")}
      {leaf(now, turn, turn ? "in" : "still")}
    </div></div>
  );
}
