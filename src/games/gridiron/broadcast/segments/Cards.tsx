/** Lower-third cards: one strip above the scorebug, on the side of the picture the ball is not on. */
import type { CSSProperties, ReactNode } from "react";
import { TeamLogo } from "../../screens/ui";
import type { Segment, SegmentOf } from "../director";
import { panelVars } from "../Scorebug";
import type { Stage } from "./parts";

function Shell({ s, side, children, lead }: { s: Stage; side: 0 | 1; children: ReactNode; lead?: ReactNode }) {
  return (
    <div className="cd" style={panelVars(s.colors[side])}>
      <span className="cd-lead">{lead ?? <TeamLogo team={s.teams[side]} size={52} />}</span>
      <div className="cd-body">{children}</div>
    </div>
  );
}
const Dots = ({ made, of }: { made: number; of: number }) => (of <= 14 ? <span className="cd-dots" aria-hidden="true">{Array.from({ length: of }, (_, n) => <i key={n} className={n < made ? "on" : ""} />)}</span> : null);

export function DriveStrip({ start, now, result }: { start: number; now: number; result?: string }) {
  const [a, b] = [Math.min(start, now), Math.max(start, now)];
  return (
    <span className="cd-strip" aria-hidden="true">
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => <i key={x} className="tick" style={{ left: `${x}%` }} />)}
      <i className="run" style={{ left: `${a}%`, width: `${Math.max(1, b - a)}%` }} />
      <i className="tip" style={{ left: `${now}%` }} data-result={result || undefined} />
    </span>
  );
}

export function Card({ s, d }: { s: Stage; d: Extract<Segment, { lane: "card" }> }) {
  switch (d.kind) {
    case "player":
      return <Shell s={s} side={d.player.side} lead={<b className="cd-num">{d.player.num}</b>}><strong>{d.player.name}<small>{d.player.pos}</small></strong><span className="cd-big">{d.player.line}</span>{d.note && <span>{d.note}</span>}</Shell>;
    case "drive":
      return <Shell s={s} side={d.drive.side}><strong>This drive</strong><span className="cd-big">{d.text}</span><DriveStrip start={d.drive.start} now={d.drive.start + d.drive.yards} /></Shell>;
    case "matchup":
      return <MatchupCard s={s} d={d} />;
    case "rates":
      return <Shell s={s} side={d.side}><strong>{d.title}</strong>{d.rows.map((r) => <span key={r.label} className="cd-rate"><span>{r.label}</span><b>{r.made} of {r.of}</b><Dots made={r.made} of={r.of} /></span>)}</Shell>;
    case "drive-start":
      return <Shell s={s} side={d.side}><strong>{s.teams[d.side].name}<small>from {d.spot}</small></strong><span className="cd-big">{d.text}</span></Shell>;
    case "turnovers":
      return (
        <div className="cd cd-two">
          <div className="cd-body"><strong>Points off turnovers</strong></div>
          {[d.rows[1], d.rows[0]].map((r) => <span key={r.side} className="cd-pair" style={panelVars(s.colors[r.side])}><TeamLogo team={s.teams[r.side]} size={36} /><b>{r.points}</b><small>{r.won} {r.won === 1 ? "takeaway" : "takeaways"}</small></span>)}
        </div>
      );
    case "win-prob":
      return <WinProb s={s} d={d} />;
    case "timeout":
      return <Shell s={s} side={d.side}><strong>{s.teams[d.side].name} timeout<small>{d.left === 0 ? "none left" : `${d.left} left`}</small></strong><span className="cd-big">{d.reason}</span></Shell>;
    case "adjust":
      return <Shell s={s} side={d.side}><strong>{d.title}</strong>{d.lines.map((l) => <span key={l} className="cd-big">{l}</span>)}</Shell>;
    case "ritual":
      return <Shell s={s} side={d.side}><strong>{d.title}</strong><span className="cd-big">{d.text}</span></Shell>;
    case "around": {
      const { title, note, rows, topic } = d.around;
      return (
        <div className={`cd cd-around is-${topic}`} style={panelVars(s.colors[d.side])}>
          <header><strong>{title}</strong><small>{note}</small></header>
          <ul>{rows.map((r, i) => { const t = s.show.c.teams[r.team]; return <li key={`${r.team}${i}`} data-here={r.here !== undefined || undefined} style={{ "--i": i } as CSSProperties}>{t && <TeamLogo team={t} size={topic === "wire" ? 46 : 32} />}<span>{r.label}{r.note && <small>{r.note}</small>}</span><b>{r.value}</b></li>; })}</ul>
        </div>
      );
    }
    case "report":
      return <Shell s={s} side={d.side} lead={<svg viewBox="0 0 64 64" width={52} height={52} aria-hidden="true"><rect x="22" y="5" width="20" height="30" rx="10" fill="currentColor" /><path d="M14 26 v4 a18 18 0 0 0 36 0 v-4 M32 48 v11 M21 59 h22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></svg>}><strong>{d.by}<small>Sideline</small></strong><span className="cd-big">{d.text}</span></Shell>;
    case "receive":
      return <Shell s={s} side={d.side}><strong>Kickoff</strong><span className="cd-big">{d.text}</span></Shell>;
  }
}

function MatchupCard({ s, d }: { s: Stage; d: SegmentOf<"matchup"> }) {
  return (
    <div className="cd cd-two">
      <span className="cd-pair is-man" style={panelVars(s.colors[d.off.side])}><b>{d.off.num}</b><small>{d.off.name}</small></span>
      <div className="cd-body"><strong>Head to head</strong><span className="cd-big">{d.caught.made} of {d.caught.of} for {d.yards} yards</span></div>
      <span className="cd-pair is-man" style={panelVars(s.colors[d.def.side])}><b>{d.def.num}</b><small>{d.def.name}</small></span>
    </div>
  );
}

function WinProb({ s, d }: { s: Stage; d: SegmentOf<"win-prob"> }) {
  const [w, h] = [220, 54];
  const pts = [0.5, ...d.path];
  const path = pts.map((v, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * w).toFixed(1)} ${((1 - v) * h).toFixed(1)}`).join("");
  return (
    <Shell s={s} side={d.side}>
      <strong>{s.teams[d.side].name} win probability</strong>
      <span className="cd-wp"><span>{d.from}%</span><i aria-hidden="true" /><b>{d.to}%</b>
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true"><path d={`M0 ${h / 2}H${w}`} className="mid" /><path d={path} className="line" /></svg>
      </span>
    </Shell>
  );
}
