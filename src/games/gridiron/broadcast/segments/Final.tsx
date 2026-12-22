import { TeamLogo } from "../../screens/ui";
import type { SegmentOf } from "../director";
import { Trophy } from "../marks";
import { panelVars } from "../Scorebug";
import { Confetti } from "../WipeArt";
import { Board, i, type Stage } from "./parts";

export function FinalPlayer({ s, d }: { s: Stage; d: SegmentOf<"final-player"> }) {
  const p = d.player;
  return (
    <div className="bd bd-potg" style={panelVars(s.colors[p.side])}>
      <b className="pg-num">{p.num}</b>
      <div className="pg-id">
        <small>Player of the game</small>
        <strong>{p.name}</strong>
        <span>{p.pos}, {s.teams[p.side].city} {s.teams[p.side].name}</span>
      </div>
      <dl className="pg-stats">{d.stats.map(([l, v], n) => <div key={l} style={i(n)}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
      <div className="pg-more">
        {d.plays.map((x) => <span key={x}>{x}</span>)}
        {d.season && <span>Season before today: {d.season}</span>}
      </div>
    </div>
  );
}

export function StandingsAfter({ s, d }: { s: Stage; d: SegmentOf<"standings"> }) {
  return (
    <Board kind="table" title={d.title}>
      <div className="tb-lines">{d.lines.map((l, n) => <p key={l} style={i(n)}>{l}</p>)}</div>
      {d.rows.length > 0 && (
        <ol className="rc">
          {d.rows.map((r, n) => (
            <li key={r.teamId} style={{ ...i(n), ...(r.side !== null ? panelVars(s.colors[r.side]) : {}) }} data-playing={r.side !== null || undefined}>
              <b>{n + 1}</b><TeamLogo team={s.show.c.teams[r.teamId]} size={36} /><strong><span className="is-name">{r.name}</span><span className="is-abbr">{r.abbr}</span></strong><span /><b>{r.record}</b>
            </li>
          ))}
        </ol>
      )}
    </Board>
  );
}

export function Champions({ s, d }: { s: Stage; d: SegmentOf<"champions"> }) {
  const t = s.teams[d.side];
  return (
    <div className="bd bd-champ" style={panelVars(s.colors[d.side])}>
      <span className="ch-crest"><TeamLogo team={t} size={640} /></span>
      <Trophy className="ch-cup" />
      <div className="ch-words"><small>Zuno Bowl champions</small><span>{t.city}</span><strong>{t.name}</strong><em>{d.score}</em>{d.mvp && <span className="ch-mvp">{d.mvp.name}, player of the game. {d.mvp.line}</span>}</div>
      <Confetti colors={t.colors} />
    </div>
  );
}
