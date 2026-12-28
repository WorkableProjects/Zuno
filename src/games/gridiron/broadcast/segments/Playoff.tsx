/** The playoff ceremonies on air. When the 3D field is playing one, these are the names over the picture; without it they are full boards. */
import { BOWL } from "../../gmWords";
import type { CSSProperties } from "react";
import { TeamLogo } from "../../screens/ui";
import { BURST, HOLD, LANDS, LIFT, POUR, STAR } from "../../field3d/ceremonyPlan";
import type { Segment, SegmentOf } from "../director";
import type { LiveKind } from "../playoffShow";
import { LeagueMark, Trophy } from "../marks";
import { panelVars } from "../Scorebug";
import { Confetti } from "../WipeArt";
import { FinalPlayer } from "./Final";
import { i, type Stage } from "./parts";
import { Lineup, Toss } from "./Pregame";
import "./playoff.css";

/** When a line comes in and how long it stays, in seconds of the ceremony. */
const at = (from: number, stay: number) => ({ "--from": from, "--stay": stay }) as CSSProperties;

function Walkout({ s, d }: { s: Stage; d: SegmentOf<"walkout"> }) {
  const t = s.teams[d.side], end = BURST + d.names.length * STAR;
  return (
    <div style={panelVars(s.colors[d.side])}>
      <div className="lv-slam" style={at(HOLD + 0.5, BURST - HOLD - 0.8)}><TeamLogo team={t} size={200} /><span><small>{t.city}</small><strong style={{ "--n": t.name.length } as CSSProperties}>{t.name}</strong><em>{s.show.records[d.side]}</em></span></div>
      {d.names.map((n, k) => (
        <div key={n.id} className={`lv-man${k % 2 ? " is-right" : ""}`} style={at(BURST + k * STAR + 0.2, STAR - 0.4)}>
          <b>{n.num}</b><span><small>{n.first}</small><strong>{n.last}</strong><em>{n.pos}, rated {n.rating}</em></span>
        </div>
      ))}
      <div className="lv-foot" style={at(end + 0.2, POUR - 0.3)}><TeamLogo team={t} size={76} /><strong>{d.side === 0 ? d.tradition.name : `${t.city} ${t.name}`}</strong><em>{d.side === 0 ? d.tradition.line : s.show.records[d.side]}</em></div>
    </div>
  );
}

function TraditionLive({ s, d }: { s: Stage; d: SegmentOf<"tradition"> }) {
  const t = s.teams[d.side];
  return (
    <div style={panelVars(s.colors[d.side])}>
      <div className="lv-trad" style={at(0.5, 5.6)}><TeamLogo team={t} size={110} /><span><small>{t.city} {t.name}</small><strong style={{ "--n": d.title.length } as CSSProperties}>{d.title}</strong><em>{d.line}</em></span></div>
    </div>
  );
}

function Coin({ s, d }: { s: Stage; d: SegmentOf<"coin"> }) {
  const { toss } = d, w = s.teams[toss.winner];
  return (
    <>
      <div className="lv-foot is-ink" style={at(0.3, LANDS - 0.6)}><LeagueMark size={52} ink="var(--flag)" cut="var(--ink)" /><strong>Coin toss</strong><em>{s.teams[1].abbr} at {s.teams[0].abbr}</em></div>
      {([1, 0] as const).map((x) => toss.captains[x].length > 0 && <div key={x} className={`lv-caps ${x ? "is-l" : "is-r"}`} style={{ ...panelVars(s.colors[x]), ...at(0.5, LANDS - 0.8) }}><small>{s.teams[x].name} captains</small>{toss.captains[x].slice(0, 3).map((p) => <b key={p.id}>{p.num} {p.name}</b>)}</div>)}
      <div className="lv-foot" style={{ ...panelVars(s.colors[toss.winner]), ...at(LANDS + 0.35, 2.3) }}><TeamLogo team={w} size={76} /><strong>{w.name} win the toss</strong><em>{toss.receives === toss.winner ? "They take the ball" : `They defer. ${s.teams[toss.receives].city} gets the ball first`}</em></div>
    </>
  );
}

function HalfShow({ s }: { s: Stage }) {
  return (
    <>
      <div className="lv-title" style={at(0.5, 2.7)}><small>{BOWL} {s.show.c.year}</small><strong>Halftime</strong></div>
      <div className="lv-foot is-ink" style={at(3.5, 5)}><LeagueMark size={52} ink="var(--flag)" cut="var(--ink)" /><strong>{BOWL} halftime show</strong></div>
    </>
  );
}

function Podium({ s, d }: { s: Stage; d: SegmentOf<"podium"> }) {
  const t = s.teams[d.side];
  return (
    <div style={panelVars(s.colors[d.side])}>
      <div className="lv-slam is-low" style={at(LIFT + 0.1, 7)}><TeamLogo team={t} size={200} /><span><small>{d.title}</small><strong style={{ "--n": t.name.length } as CSSProperties}>{t.name}</strong><em>{d.score}</em></span></div>
      <div className="lv-foot is-ink" style={at(0.3, LIFT - 0.4)}><LeagueMark size={52} ink="var(--flag)" cut="var(--ink)" /><strong>{d.bowl ? `The ${BOWL} trophy` : "Conference trophy"}</strong></div>
    </div>
  );
}

function Mvp({ s, d }: { s: Stage; d: SegmentOf<"mvp"> }) {
  const { player: p, stats } = d.card;
  return (
    <div className="lv-mvp" style={{ ...panelVars(s.colors[p.side]), ...at(0.4, 5.9) }}>
      <strong className="lv-mvp-t">MVP</strong>
      <span className="lv-mvp-n"><b>{p.num}</b><span>{p.name}</span><small>{p.pos}, {s.teams[p.side].name}</small></span>
      <dl>{stats.map(([l, v], n) => <div key={l} style={i(n)}><dd>{v}</dd><dt>{l}</dt></div>)}</dl>
    </div>
  );
}

/** Names and results over the field. `ms` is the time on air; `length` the ceremony's own, so words and pictures stay together. */
export function Live({ s, d, ms, length }: { s: Stage; d: SegmentOf<LiveKind>; ms: number; length: number }) {
  return (
    <div className={`lv is-${d.kind}`} style={{ "--s": `${ms / length}ms` } as CSSProperties}>
      <i className="lv-shade" aria-hidden="true" />
      {d.kind === "tradition" ? <TraditionLive s={s} d={d} /> : d.kind === "walkout" ? <Walkout s={s} d={d} /> : d.kind === "coin" ? <Coin s={s} d={d} /> : d.kind === "halfshow" ? <HalfShow s={s} /> : d.kind === "podium" ? <Podium s={s} d={d} /> : <Mvp s={s} d={d} />}
    </div>
  );
}

export function Champions({ s, d }: { s: Stage; d: SegmentOf<"podium"> }) {
  const t = s.teams[d.side];
  return (
    <div className="bd bd-champ" style={panelVars(s.colors[d.side])}>
      <span className="ch-crest"><TeamLogo team={t} size={640} /></span>
      {d.bowl && <Trophy className="ch-cup" />}
      <div className="ch-words"><small>{d.title}</small><span>{t.city}</span><strong>{t.name}</strong><em>{d.score}</em>{d.mvp && <span className="ch-mvp">{d.mvp.name}, player of the game. {d.mvp.line}</span>}</div>
      <Confetti colors={t.colors} />
    </div>
  );
}

/** The same moments without a 3D field, or with motion turned down. */
export function Flat({ s, d }: { s: Stage; d: Extract<Segment, { kind: LiveKind }> }) {
  if (d.kind === "walkout") return <Lineup s={s} d={d.card} />;
  if (d.kind === "tradition") {
    const t = s.teams[d.side];
    return <div className="bd bd-trad" style={panelVars(s.colors[d.side])}><span className="ch-crest"><TeamLogo team={t} size={640} /></span><div className="ch-words"><small>{t.city} {t.name}</small><strong style={{ "--n": d.title.length } as CSSProperties}>{d.title}</strong><em>{d.line}</em></div></div>;
  }
  if (d.kind === "coin") return <Toss s={s} d={d.toss} />;
  if (d.kind === "podium") return <Champions s={s} d={d} />;
  if (d.kind === "mvp") return <FinalPlayer s={s} d={d.card} />;
  return <div className="bd bd-trophy" data-tone="ink"><strong className="tr-word"><span>Half</span><span>time</span></strong><Trophy className="tr-cup" /></div>;
}
