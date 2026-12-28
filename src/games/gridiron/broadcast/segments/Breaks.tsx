import { TeamLogo } from "../../screens/ui";
import type { SegmentOf } from "../director";
import { WindArrow } from "../marks";
import { panelVars } from "../Scorebug";
import { ordinal } from "../situation";
import { Board, i, LineScore, Man, Versus, type Stage } from "./parts";

export function Quarter({ s, d }: { s: Stage; d: SegmentOf<"quarter"> }) {
  return (
    <Board kind="quarter" title={`End of the ${ordinal(d.quarter)}`} aside={d.wind && s.show.cond.kind === "Wind" ? <span className="bd-wind"><WindArrow wind={d.wind} />{d.wind.mph} mph</span> : s.show.cond.text}>
      <LineScore s={s} scores={d.scores} total={d.total} upTo={d.quarter} />
      <div className="qt-side">
        <h3>Yards in the {ordinal(d.quarter)}</h3>
        <Versus s={s} away={d.yards[1]} home={d.yards[0]} a={Math.max(0, d.yards[1])} h={Math.max(0, d.yards[0])} />
        <div className="qt-men">{d.leaders.map((p) => <Man key={p.id} s={s} p={p} />)}</div>
      </div>
      <p className="bd-next">{d.next}</p>
    </Board>
  );
}

export function League({ s, d }: { s: Stage; d: SegmentOf<"league"> }) {
  return (
    <Board kind="league" title={d.title} aside={s.show.game.round ? undefined : `Week ${s.show.game.week}`}>
      <ul className="lg">
        {d.games.map((g, n) => (
          <li key={g.id} style={i(n)} className={g.final ? "is-final" : ""}>
            <span data-up={g.score[1] > g.score[0] || undefined}><b>{g.away}</b><b>{g.score[1]}</b></span>
            <span data-up={g.score[0] > g.score[1] || undefined}><b>{g.home}</b><b>{g.score[0]}</b></span>
            <small>{g.state}</small>
          </li>
        ))}
      </ul>
    </Board>
  );
}

export function TwoMinute({ s, d }: { s: Stage; d: SegmentOf<"two-minute"> }) {
  return (
    <Board kind="two" tone="ink">
      <div className="tm-title"><strong>2:00</strong><span>Two-minute warning</span></div>
      <div className="tm-need">
        {d.need ? <><strong>{d.needSide !== null ? s.teams[d.needSide].name : "All square"}</strong><span>{d.need.replace(/^Tied\. /, "")}.</span></> : <><strong>Before the half</strong><span>{d.situation}.</span></>}
      </div>
      <div className="tm-teams">
        {([1, 0] as const).map((x) => (
          <section key={x} style={panelVars(s.colors[x])}>
            <header><TeamLogo team={s.teams[x]} size={44} /><strong>{s.teams[x].abbr}</strong><span className="tm-to" role="img" aria-label={`${d.timeouts[x]} timeouts`}>{[0, 1, 2].map((n) => <i key={n} className={n < d.timeouts[x] ? "on" : ""} />)}</span></header>
            {d.qbs[x] && <Man s={s} p={d.qbs[x]!} />}
          </section>
        ))}
      </div>
      <div className="tm-wp">
        <b style={panelVars(s.colors[1])}>{s.teams[1].abbr} {100 - d.wp}%</b>
        <span className="tm-bar"><i style={{ width: `${100 - d.wp}%`, background: s.colors[1].bg }} /><i style={{ width: `${d.wp}%`, background: s.colors[0].bg }} /></span>
        <b style={panelVars(s.colors[0])}>{s.teams[0].abbr} {d.wp}%</b>
        <small>Win probability</small>
      </div>
    </Board>
  );
}

export function HalfScore({ s, d }: { s: Stage; d: SegmentOf<"half-score"> }) {
  return (
    <Board kind="half" title="Halftime">
      <LineScore s={s} scores={d.scores} total={d.total} upTo={2} />
      <ol className="hs-plays">
        {d.plays.map((p, n) => (
          <li key={n} style={{ ...i(n), ...panelVars(s.colors[p.side]) }}>
            <i /><small>{ordinal(p.quarter)} {p.clock}</small><strong>{p.text}</strong><b>{p.score[1]}-{p.score[0]}</b>
          </li>
        ))}
        {!d.plays.length && <li className="is-none">No points in the first half.</li>}
      </ol>
    </Board>
  );
}

export function TeamStats({ s, d }: { s: Stage; d: SegmentOf<"team-stats"> }) {
  return (
    <Board kind="stats" title={d.title}>
      <div className="tst">
        <header>
          {([1, 0] as const).map((x) => <span key={x} style={panelVars(s.colors[x])}><TeamLogo team={s.teams[x]} size={40} /><b className="is-name">{s.teams[x].name}</b><b className="is-abbr">{s.teams[x].abbr}</b></span>)}
        </header>
        {d.rows.map((r, n) => {
          const t = r.a + r.h;
          const [aw, hw] = r.lowWins ? [r.a < r.h, r.h < r.a] : [r.a > r.h, r.h > r.a];
          return (
            <div key={r.label} className="sts-row" style={i(n)}>
              <b className={aw ? "is-up" : ""}>{r.away}</b>
              <span className="tst-bar is-away"><i style={{ transform: `scaleX(${t ? Math.max(0, r.a / t) : 0})`, background: s.colors[1].bg }} /></span>
              <span className="tst-label">{r.label}</span>
              <span className="tst-bar is-home"><i style={{ transform: `scaleX(${t ? Math.max(0, r.h / t) : 0})`, background: s.colors[0].bg }} /></span>
              <b className={hw ? "is-up" : ""}>{r.home}</b>
            </div>
          );
        })}
      </div>
    </Board>
  );
}

export function Performers({ s, d }: { s: Stage; d: SegmentOf<"performers"> }) {
  return (
    <div className="bd bd-perf" style={panelVars(s.colors[d.top.side])}>
      <div className="pf-top">
        <b className="pf-num">{d.top.num}</b>
        <span><small>Player of the half</small><strong>{d.top.name}</strong><em>{d.top.line}</em></span>
      </div>
      <div className="pf-rest"><h2>{d.title}</h2>{d.rest.map((p) => <Man key={p.id} s={s} p={p} big />)}</div>
    </div>
  );
}

export function Race({ s, d }: { s: Stage; d: SegmentOf<"race"> }) {
  return (
    <Board kind="race" title="If the season ended today" aside={d.conf}>
      <ol className="rc">
        {d.rows.map((r, n) => (
          <li key={r.teamId} style={{ ...i(n), ...(r.playing !== null ? panelVars(s.colors[r.playing]) : {}) }} data-playing={r.playing !== null || undefined} data-out={r.seed === 0 || undefined}>
            <b>{r.seed || "Out"}</b><TeamLogo team={s.show.c.teams[r.teamId]} size={36} /><strong><span className="is-name">{r.name}</span><span className="is-abbr">{r.abbr}</span></strong><span>{r.note}</span><b>{r.record}</b>
          </li>
        ))}
      </ol>
    </Board>
  );
}

export function Overtime({ d }: { s: Stage; d: SegmentOf<"overtime"> }) {
  return (
    <Board kind="ot" tone="ink">
      <strong className="ot-word">Overtime</strong>
      <ol className="ot-rules">{d.rules.map((r, n) => <li key={r} style={i(n)}>{r}</li>)}<li style={i(4)}>Two timeouts each.</li></ol>
    </Board>
  );
}
