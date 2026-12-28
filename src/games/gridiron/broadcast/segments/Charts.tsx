/** The boards that are drawn: the game as a line, every drive on the field, how far he throws it, and two men side by side. */
import { useMemo } from "react";
import { portraitUrl } from "../../shell/portrait";
import type { SegmentOf } from "../director";
import { panelVars } from "../Scorebug";
import { Board, i, type Stage } from "./parts";
import "./charts.css";

const W = 1000, H = 360;
export function Story({ s, d }: { s: Stage; d: SegmentOf<"story"> }) {
  const n = d.path.length - 1, x = (k: number) => (k / n) * W, y = (v: number) => H - v * H, line = d.path.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  return (
    <Board kind="story" title={d.title}>
      <div className="ch-story">
        <span className="ch-end is-home" style={panelVars(s.colors[0])}>{s.teams[0].abbr}</span><span className="ch-end is-away" style={panelVars(s.colors[1])}>{s.teams[1].abbr}</span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <clipPath id="ch-up"><rect width={W} height={H / 2} /></clipPath><clipPath id="ch-dn"><rect y={H / 2} width={W} height={H / 2} /></clipPath>
          {d.quarters.slice(1).map((q) => <path key={q} className="ch-q" d={`M${x(q)} 0V${H}`} />)}
          <path className="ch-mid" d={`M0 ${H / 2}H${W}`} />
          <g className="ch-fill"><path d={`${line}L${W} ${H / 2}L0 ${H / 2}Z`} fill={s.colors[0].bg} clipPath="url(#ch-up)" /><path d={`${line}L${W} ${H / 2}L0 ${H / 2}Z`} fill={s.colors[1].bg} clipPath="url(#ch-dn)" /></g>
          <path className="ch-line" pathLength={1} d={line} />
        </svg>
        {d.marks.map((m, k) => <i key={m.at} className="ch-dot" style={{ ...i(k), left: `${(m.at / n) * 100}%`, top: `${(1 - d.path[m.at]) * 100}%` }}>{k + 1}</i>)}
      </div>
      <ol className="ch-marks">{d.marks.map((m, k) => <li key={m.at} style={{ ...i(k), ...panelVars(s.colors[m.side]) }}><b>{k + 1}</b><span><strong>{m.text}</strong><small>{m.clock}. {m.by} points toward {s.teams[m.side].name}</small></span></li>)}</ol>
    </Board>
  );
}
export function Drives({ s, d }: { s: Stage; d: SegmentOf<"drives"> }) {
  return (
    <Board kind="drives" title={d.title}>
      <ol className="ch-drives">
        <li className="ch-yards" aria-hidden="true"><span /><span>{["", 10, 20, 30, 40, 50, 40, 30, 20, 10, ""].map((t, k) => <i key={k}>{t}</i>)}</span><span /></li>
        {d.rows.map((r, k) => { const lost = r.to < r.from, a = Math.min(r.from, r.to), b = Math.max(r.from, r.to); return (
          <li key={k} style={{ ...i(k), ...panelVars(s.colors[r.side]) }} data-points={/^(Touchdown|Field goal)/.test(r.result) || undefined}>
            <b>{s.teams[r.side].abbr}</b><span className="ch-field"><i data-lost={lost || undefined} style={{ left: `${a}%`, width: `${Math.max(1.2, b - a)}%` }} /></span><span><strong>{r.result}</strong><small>{r.plays} {r.plays === 1 ? "play" : "plays"}, {r.to - r.from} yd</small></span>
          </li>); })}
      </ol>
    </Board>
  );
}
export function Throws({ s, d }: { s: Stage; d: SegmentOf<"throws"> }) {
  const most = Math.max(1, ...d.bands.map((b) => b.of));
  return (
    <Board kind="throws" title={d.title} aside={`${d.player.name}, ${s.teams[d.player.side].abbr}`}>
      <ol className="ch-throws" style={panelVars(s.colors[d.player.side])}>
        {d.bands.map((b, k) => <li key={b.label} style={i(3 - k)}><span>{b.label}</span><i style={{ width: `${(b.of / most) * 100}%` }}><u style={{ width: `${b.of ? (b.made / b.of) * 100 : 0}%` }} /></i><b>{b.made} of {b.of}</b><small>{b.yards} yards</small></li>)}
      </ol>
      <p className="ch-line-text">{d.player.line}</p>
    </Board>
  );
}
export function Tape({ s, d }: { s: Stage; d: SegmentOf<"tape"> }) {
  const pics = useMemo(() => d.ids.map((id, x) => (s.show.c.players[id] ? portraitUrl(s.show.c.players[id], s.teams[x].colors, "neutral") : "")), [d.ids, s]);
  const side = (x: 0 | 1) => <figure className={x ? "is-away" : "is-home"} style={panelVars(s.colors[x])}><img src={pics[x]} alt="" /><figcaption><strong>{d.men[x].name}</strong><small>{d.men[x].pos}, {s.teams[x].name}</small></figcaption></figure>;
  return (
    <Board kind="tape" title="Head to head">
      <div className="ch-tape">{side(1)}<dl>{d.rows.map((r, k) => <div key={r.label} style={i(k)}><dd data-up={r.up === 1 || undefined}>{r.away}</dd><dt>{r.label}</dt><dd data-up={r.up === 0 || undefined}>{r.home}</dd></div>)}</dl>{side(0)}</div>
    </Board>
  );
}
