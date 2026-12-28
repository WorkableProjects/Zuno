/** Box score and highlight player. */
import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import { FieldView } from "../FieldView";
import { passerRating } from "../gmPlayers";
import { buildPlayScript } from "../gmPlayScript";
import type { PlaySpec, ScheduledGame, StatLine } from "../gmTypes";
import { Btn, Choice, Club, Empty, Mark, PlayerName, Portrait, Scroller, Sheet } from "./parts";
import { roundLabel } from "./selectors";
import { teamVars } from "./theme";
import { useGm } from "../screens/ui";

const COLS: Array<[string, (s: StatLine) => boolean, (s: StatLine) => number, Array<[string, (s: StatLine) => string | number]>, number?]> = [
  ["Passing", (s) => s.pAtt > 0, (s) => s.pAtt, [["C/A", (s) => `${s.pCmp}/${s.pAtt}`], ["Yds", (s) => s.pYds], ["TD", (s) => s.pTd], ["INT", (s) => s.pInt], ["Rtg", (s) => passerRating(s)]]],
  ["Rushing", (s) => s.rAtt > 0, (s) => s.rYds, [["Att", (s) => s.rAtt], ["Yds", (s) => s.rYds], ["TD", (s) => s.rTd]]],
  ["Receiving", (s) => s.rec > 0, (s) => s.recYds, [["Rec", (s) => s.rec], ["Yds", (s) => s.recYds], ["TD", (s) => s.recTd]]],
  ["Defense", (s) => s.tkl + s.sck + s.dInt > 0, (s) => s.tkl, [["Tkl", (s) => s.tkl], ["Sck", (s) => s.sck], ["INT", (s) => s.dInt], ["PD", (s) => s.pd], ["FF", (s) => s.ff]], 6],
  ["Kicking", (s) => s.fga + s.xpa + s.punts > 0, (s) => s.fga, [["FG", (s) => `${s.fgm}/${s.fga}`], ["XP", (s) => `${s.xpm}/${s.xpa}`], ["Punts", (s) => (s.punts ? `${s.punts}, ${(s.puntYds / s.punts).toFixed(1)} avg` : "0")]]],
];
const TEAM_ROWS = [["Total yards", "totalYds"], ["Passing", "passYds"], ["Rushing", "rushYds"], ["First downs", "firstDowns"], ["Turnovers", "turnovers"], ["Sacks", "sacks"], ["Penalties", "penalties"]] as const;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function BoxScore({ game, onClose }: { game: ScheduledGame; onClose: () => void }) {
  const { c } = useGm();
  const [clip, setClip] = useState<PlaySpec | null>(null);
  const r = game.result!;
  const home = c.teams[game.home], away = c.teams[game.away];
  const mvp = r.mvp !== null ? c.players[r.mvp] : undefined;
  const section = (tid: number) => {
    const list = Object.entries(r.players).map(([id, s]) => ({ p: c.players[Number(id)], s })).filter((x) => x.p && x.p.teamId === tid);
    return (
      <section style={teamVars(c.teams[tid])}>
        <h3><Club team={c.teams[tid]} full /></h3>
        {!list.length && <Empty>Player stats are kept for your games and the playoffs.</Empty>}
        {COLS.map(([name, keep, by, cols, max]) => {
          const rows = list.filter((x) => keep(x.s)).sort((a, b) => by(b.s) - by(a.s)).slice(0, max);
          return rows.length ? <table key={name} className="gx-table is-tight"><thead><tr><th>{name}</th>{cols.map(([l]) => <th key={l} className="is-n">{l}</th>)}</tr></thead><tbody>{rows.map(({ p, s }) => <tr key={p.id}><td><PlayerName p={p} /></td>{cols.map(([l, f]) => <td key={l} className="is-n">{f(s)}</td>)}</tr>)}</tbody></table> : null;
        })}
      </section>
    );
  };
  return (
    <Sheet title={`${roundLabel(game)} box score`} onClose={onClose} className="gx-box">
      <div className="gx-box-top">
        <div style={teamVars(away)} className={r.score[1] >= r.score[0] ? "is-win" : ""}><Mark team={away} size={92} /><b>{away.name}</b><strong>{r.score[1]}</strong></div>
        <Scroller label="Score by quarter"><table className="gx-table is-line"><thead><tr><th><span className="sr-only">Team</span></th>{r.quarters[0].map((_, i) => <th key={i} className="is-n">{i < 4 ? i + 1 : "OT"}</th>)}<th className="is-n">T</th></tr></thead><tbody>
          {([[away, 1], [home, 0]] as const).map(([t, s]) => <tr key={t.id}><td>{t.abbr}</td>{r.quarters[s].map((q, i) => <td key={i} className="is-n">{q}</td>)}<td className="is-n"><b>{r.score[s]}</b></td></tr>)}
        </tbody></table></Scroller>
        <div style={teamVars(home)} className={r.score[0] >= r.score[1] ? "is-win" : ""}><Mark team={home} size={92} /><b>{home.name}</b><strong>{r.score[0]}</strong></div>
      </div>
      <p className="gx-dim">{r.weather === "Dome" ? "Played indoors" : `${{ Clear: "Clear skies", Rain: "Rain", Snow: "Snow", Wind: "Windy", Dome: "" }[r.weather]}`} at {home.stadium}{r.ot ? ", decided in overtime" : ""}.</p>
      <div className="gx-box-mid">
        <table className="gx-table is-compare"><thead><tr><th className="is-n">{away.abbr}</th><th>Team stats</th><th className="is-n">{home.abbr}</th></tr></thead><tbody>
          {TEAM_ROWS.map(([l, k]) => <tr key={k}><td className="is-n">{r.team[1][k]}</td><td>{l}</td><td className="is-n">{r.team[0][k]}</td></tr>)}
          <tr><td className="is-n">{clock(r.team[1].top)}</td><td>Possession</td><td className="is-n">{clock(r.team[0].top)}</td></tr>
        </tbody></table>
        <div>
          {mvp && <div className="gx-duel"><Portrait player={mvp} size={72} plate /><p><b>Player of the game</b><PlayerName p={mvp} /> {mvp.pos}</p></div>}
          {r.highlights.length > 0 && <><h3>Highlights</h3><ul className="gx-plays">{r.highlights.map((h) => <li key={h.id}><button type="button" onClick={() => setClip(h)}><Play size={18} fill="currentColor" aria-hidden="true" /><span><b>{h.label ?? "Play"}</b>{h.text}</span></button></li>)}</ul></>}
        </div>
      </div>
      {r.log.length > 0 && <details className="gx-more"><summary>Scoring</summary><ul className="gx-lines">{r.log.map((l, i) => <li key={i}>{l}</li>)}</ul></details>}
      <div className="gx-two">{section(game.away)}{section(game.home)}</div>
      {clip && <Highlight spec={clip} onClose={() => setClip(null)} />}
    </Sheet>
  );
}

export function Highlight({ spec, onClose }: { spec: PlaySpec; onClose: () => void }) {
  const { c } = useGm();
  const script = useMemo(() => buildPlayScript(spec), [spec]);
  const [run, setRun] = useState(0);
  const [speed, setSpeed] = useState(1);
  const off = c.teams[spec.offTeam], def = c.teams[spec.defTeam];
  const left = spec.dir > 0 ? off : def, right = left === off ? def : off;
  return (
    <Sheet title={spec.label ?? "Highlight"} onClose={onClose} className="gx-clip">
      <p>{spec.text}</p>
      <div className="gx-clip-stage">
        <FieldView key={run} script={script} teams={{ left: { abbr: left.abbr, colors: left.colors }, right: { abbr: right.abbr, colors: right.colors } }} offColors={off.colors} defColors={["#f3f3ef", def.colors[0]]}
          losX={spec.dir > 0 ? 10 + spec.los : 110 - spec.los} firstX={spec.special ? null : spec.dir > 0 ? 10 + spec.firstDownAt : 110 - spec.firstDownAt} speed={speed} paused={false} mode="follow" overlays={{ routes: true, coverage: false, blocks: false, names: false }} />
      </div>
      <div className="gx-row"><Btn look="main" onClick={() => setRun((k) => k + 1)}>Replay</Btn><Choice small label="Speed" value={speed} options={[[0.25, "¼×"], [0.5, "½×"], [1, "1×"], [2, "2×"]]} onChange={setSpeed} /></div>
    </Sheet>
  );
}
