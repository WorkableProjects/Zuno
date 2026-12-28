/**
 * The other games, along the bottom of the picture for as long as this one goes on. Some packages let them run past, some turn a page,
 * some give one game at a time the whole strip. A game whose score has just changed lights up in all of them.
 */
import { useEffect, useState } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { Package } from "../hook/plan";
import type { LeagueScore } from "../league";
import { themeVars } from "../Scorebug";
import { showOf, type Theme } from "../themes";
import { v } from "../networks/pieces";
import { SeasonDress } from "../networks/Season";
import "./around.css";

/** How many games stand there at once, and for how long. None: they run past instead. */
const PAGE: Record<Package, [number, number]> = {
  d3: [3, 5600], cbs: [3, 5600], fox: [1, 2600], nbc: [4, 6400], tnf: [2, 4200], espn: [0, 0], nfln: [4, 6000], netflix: [4, 6800], yt: [3, 5200], hs: [1, 3600], college: [4, 6400],
  zuno: [3, 5000], prime: [3, 6200], classic: [0, 0], one: [2, 4000], vision: [0, 0], press: [5, 7600], arcade: [3, 5000], chalk: [3, 6200], varsity: [4, 6200], gala: [1, 3800],
};
/** How much of the game is gone, 0 to 1, from the words that say where it stands. */
const gone = (g: LeagueScore) => { if (g.final) return 1; const q = /(\d)(?:st|nd|rd|th)?/.exec(g.state); return /half/i.test(g.state) ? 0.5 : q ? Math.min(0.98, (Number(q[1]) - 0.4) / 4) : 0; };
export function Ticker({ games, week, theme, teams }: { games: LeagueScore[]; week: string; theme: Theme; teams: Team[] }) {
  const pack = showOf(theme), [size, ms] = PAGE[pack], pages = size ? Math.ceil(games.length / size) : 1, [turn, next] = useState(0);
  useEffect(() => { if (!ms || pages < 2) return; const id = window.setInterval(() => next((n) => n + 1), ms); return () => window.clearInterval(id); }, [ms, pages]);
  if (games.length < 2) return null;
  const side = (abbr: string, n: number, up: boolean) => { const t = teams.find((x) => x.abbr === abbr); return <span data-up={up || undefined} style={t ? v({ "--c": t.colors[0] }) : undefined}>{t && <i><TeamLogo team={t} size={20} /></i>}{abbr} <b key={n}>{n}</b></span>; };
  const card = (g: LeagueScore, i: number) => <li key={g.id} data-final={g.final || undefined} data-tight={(!g.final && gone(g) > 0.7 && Math.abs(g.score[0] - g.score[1]) <= 8) || undefined} style={v({ "--i": i, "--p": gone(g) })}><u key={`${g.score}`} />{side(g.away, g.score[1], g.score[1] > g.score[0])}{side(g.home, g.score[0], g.score[0] > g.score[1])}<em>{g.state}</em></li>;
  const at = turn % pages;
  return (
    <div className="ti" data-pack={pack} data-tv={theme.tv} style={{ ...themeVars(theme), ...v({ "--stay": `${ms}ms` }) }}><strong>{week}</strong><SeasonDress theme={theme} where="scores" /><div>
      {size ? <ul className="ti-page" key={turn} style={v({ "--n": size })}>{games.slice(at * size, at * size + size).map(card)}</ul>
        : <div className="ti-run" style={v({ "--n": games.length })}>{[0, 1].map((k) => <ul key={k} aria-hidden={k === 1 || undefined}>{games.map(card)}</ul>)}</div>}
    </div></div>
  );
}
