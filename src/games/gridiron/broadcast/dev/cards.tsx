/** Dev only: the pop-ups from around the league and the sideline, late in week ten. ?cards=1&net=prime or &tv=fox */
import type { Root } from "react-dom/client";
import { createGame, step, type GameState } from "../../gmEngine";
import { simWeek, advance } from "../../gmCareer";
import type { Career } from "../../gmTypes";
import { aroundOf, TOPICS } from "../around";
import { halfInterview, makeShow, type Segment } from "../director";
import { leagueGame, otherGames, scoreAt } from "../league";
import { SegmentLayer } from "../segments/SegmentLayer";
import { matchupColors } from "../situation";
import { themeVars } from "../Scorebug";
import { conditions, type Theme } from "../themes";
import { snapView } from "../view";
import { seenLive } from "../bugState";

export function cards(root: Root, q: URLSearchParams, c: Career, theme: Theme) {
  while (c.week < Number(q.get("week") ?? 10) && c.phase === "regular") { simWeek(c); advance(c); }
  const game = c.schedule.find((g) => g.week === c.week && (g.home === c.userTeam || g.away === c.userTeam))!, g: GameState = createGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed: 5, rules: c.rules });
  for (let i = 0; i < 95 && g.phase !== "final"; i++) step(g);
  const v = snapView(g), show = makeShow(c, game, theme, conditions(g.weather, 5, 3), 0), league = otherGames(c, game).map((x) => scoreAt(leagueGame(c, x), 2300)), turn = Number(q.get("turn") ?? 0);
  const list = [...TOPICS.map((t) => aroundOf(t, show, v, g.score, league, turn)).filter((x) => x !== null).map((x): Segment => ({ kind: "around", lane: "card", side: 0, around: x, say: x.say })), halfInterview(show, v, seenLive(g))];
  root.render(<div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, height: "100vh", background: "#345" }}>{list.map((d, i) => (
    <div key={i} className="gr-app" style={{ minHeight: 0 }}><div className="gr-gameday gd" style={{ ...themeVars(theme), height: "100%" }}><div className="gd-main"><div className="gd-stage" style={{ background: "#3c7a46" }} /><SegmentLayer item={{ id: i + 1, rank: 0, ms: 60000, hold: false, queuedAt: 0, payload: d }} stage={{ show, teams: show.teams, colors: matchupColors(show.teams[0], show.teams[1]) }} theme={theme} reduced={false} clear="left" onSkip={() => {}} /></div></div></div>
  ))}</div>);
  window.__ready = true;
}
