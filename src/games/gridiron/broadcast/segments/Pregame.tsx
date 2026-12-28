import { BOWL } from "../../gmWords";
import { Fragment, type CSSProperties } from "react";
import { TeamLogo } from "../../screens/ui";
import type { SegmentOf, UnitRow } from "../director";
import { LeagueMark, Trophy, WindArrow } from "../marks";
import { panelVars } from "../Scorebug";
import { HolidayBadge } from "../HolidayTrim";
import { WipeArt } from "../WipeArt";
import { Board, i, Man, type Stage } from "./parts";

export function TrophyIntro({ s }: { s: Stage; d: SegmentOf<"trophy"> }) {
  return (
    <div className="bd bd-trophy" data-tone="ink">
      <strong className="tr-word"><span>{BOWL.split(" ")[0]}</span><span>{BOWL.split(" ")[1]}</span></strong>
      <Trophy className="tr-cup" />
      <span className="tr-foot">{s.teams[1].name} and {s.teams[0].name}, {s.show.c.year} season</span>
    </div>
  );
}

export function HolidayOpen({ s, d }: { s: Stage; d: SegmentOf<"holiday"> }) {
  const { theme } = s.show;
  return (
    <div className="bd bd-day" data-tone="ink">
      <WipeArt theme={theme} />
      <HolidayBadge id={theme.id} className="dy-badge" />
      <div className="dy-words"><strong style={{ "--n": d.title.length } as CSSProperties}>{d.title}</strong><span>{d.line}</span></div>
      <span className="dy-teams"><TeamLogo team={s.teams[1]} size={64} />{s.teams[1].name} at {s.teams[0].name}<TeamLogo team={s.teams[0]} size={64} /></span>
    </div>
  );
}

export function Open({ s, d }: { s: Stage; d: SegmentOf<"open"> }) {
  const half = (x: 0 | 1) => (
    <div className={`op-half ${x === 0 ? "is-home" : "is-away"}`} style={panelVars(s.colors[x])}>
      <span className="op-crest"><TeamLogo team={s.teams[x]} size={420} /></span>
      <span className="op-name"><small>{s.teams[x].city}</small><strong style={{ "--n": s.teams[x].name.length } as CSSProperties}>{s.teams[x].name}</strong><em>{s.show.records[x]}</em></span>
    </div>
  );
  return (
    <div className="bd bd-open">
      {half(1)}
      {half(0)}
      <div className="op-strip">
        <LeagueMark size={46} ink="var(--plate-ink)" />
        <strong>{d.round}</strong>
        {!s.show.game.round && s.teams[0].conf === s.teams[1].conf && s.teams[0].div === s.teams[1].div && <b className="op-rival">{s.teams[0].level ? "Rivals" : "Division rivals"}</b>}
        <span>{d.date}</span>
        <span>{d.stadium}</span>
        <span className="op-wx">{s.show.cond.wind && s.show.cond.kind === "Wind" && <WindArrow wind={s.show.cond.wind} />}{d.weather}</span>
      </div>
    </div>
  );
}

/** Three men and what each of them is carrying into the game. */
export function Stories({ s, d }: { s: Stage; d: SegmentOf<"stories"> }) {
  return (
    <Board kind="stories" tone="ink">
      <ul className="sy">{d.rows.map((r, n) => (
        <li key={r.player.id} style={{ ...panelVars(s.colors[r.player.side]), ...i(n) }}>
          <span className="sy-num"><b>{r.player.num}</b><TeamLogo team={s.teams[r.player.side]} size={60} /></span>
          <strong>{r.player.name}<small>{r.player.pos}, {s.teams[r.player.side].name}</small></strong>
          <em>{r.title}</em>
          <p>{r.text}</p>
        </li>
      ))}</ul>
    </Board>
  );
}

export function Stakes({ s, d }: { s: Stage; d: SegmentOf<"stakes"> }) {
  return (
    <Board kind="stakes" title="What it means" aside={`${s.teams[1].abbr} ${d.seasons[1]}, ${s.teams[0].abbr} ${d.seasons[0]}`}>
      <ul className="sk-lines">{d.lines.map((l, n) => <li key={l} style={i(n)}>{l}</li>)}</ul>
      <div className="sk-rate">
        {([1, 0] as const).map((x) => <span key={x} className="sk-team" style={{ gridColumn: x === 1 ? 1 : 3, ...panelVars(s.colors[x]) }}><TeamLogo team={s.teams[x]} size={52} />{s.teams[x].abbr}</span>)}
        {(["ovr", "off", "def"] as const).map((k, n) => {
          const cell = (x: 0 | 1) => <b style={{ gridColumn: x === 1 ? 1 : 3, gridRow: n + 2 }} className={d.ratings[x][k] >= d.ratings[x === 0 ? 1 : 0][k] ? "is-up" : ""}>{d.ratings[x][k]}</b>;
          return <Fragment key={k}>{cell(1)}<span style={{ gridColumn: 2, gridRow: n + 2 }}>{k === "ovr" ? "Overall" : k === "off" ? "Offense" : "Defense"}</span>{cell(0)}</Fragment>;
        })}
      </div>
    </Board>
  );
}

export function Keys({ s, d }: { s: Stage; d: SegmentOf<"keys"> }) {
  return (
    <Board kind="keys" title="Three keys">
      <ol className="ky">
        {d.rows.map((r, n) => (
          <li key={r.title + r.text} style={{ ...i(n), ...panelVars(s.colors[r.side]) }}>
            <b className="ky-n">{n + 1}</b>
            <span className="ky-text"><strong>{r.title}</strong><span>{r.text}</span></span>
            <span className="ky-vs">
              <span className={r.a.value >= r.b.value ? "is-up" : ""}><b>{r.a.value}</b><small>{r.a.label}</small></span>
              <span className={r.b.value > r.a.value ? "is-up" : ""}><b>{r.b.value}</b><small>{r.b.label}</small></span>
            </span>
          </li>
        ))}
      </ol>
    </Board>
  );
}

/** Where each starter stands, as [column of nine, row]. Repeated positions take the next spot. */
const OFF_AT: Record<string, Array<[number, number]>> = { WR: [[1, 1], [9, 1], [2, 2]], LT: [[3, 1]], LG: [[4, 1]], C: [[5, 1]], RG: [[6, 1]], RT: [[7, 1]], TE: [[8, 1]], QB: [[5, 2]], RB: [[7, 2], [4, 2]], FB: [[3, 2]] };
const DEF_AT: Record<string, Array<[number, number]>> = { LE: [[3, 2]], DT: [[4, 2], [6, 2]], RE: [[7, 2]], LOLB: [[2, 1]], MLB: [[5, 1], [4, 1]], ROLB: [[8, 1]], CB: [[1, 2], [9, 2], [8, 2]], FS: [[3, 1]], SS: [[7, 1]] };

export function Lineup({ s, d }: { s: Stage; d: SegmentOf<"lineup"> }) {
  const t = s.teams[d.side];
  const field = (rows: UnitRow[], at: typeof OFF_AT) => {
    const used: Record<string, number> = {};
    return rows.map((r, n) => {
      const k = (used[r.slot] = (used[r.slot] ?? -1) + 1);
      const [x, y] = at[r.slot]?.[k] ?? [5, 1];
      return (
        <li key={r.id} style={{ gridColumn: x, gridRow: y, ...i(n) }} className={r.id === d.star.id ? "is-star" : ""}>
          <b>{r.num}</b><span>{r.name.replace(/^\S+\s/, "")}</span><small>{r.slot}</small>
        </li>
      );
    });
  };
  return (
    <div className="bd bd-lineup" style={panelVars(s.colors[d.side])}>
      <header className="lu-head">
        <TeamLogo team={t} size={84} />
        <span><small>{t.city}</small><strong>{t.name}</strong></span>
        <span className="lu-star"><small>One to watch</small><strong>{d.star.name}</strong><small>{d.star.pos}, No. {d.star.num}. {d.star.line}</small></span>
      </header>
      <div className="lu-units">
        <section aria-label="Defense"><h3>Defense, {t.defBase}</h3><ol className="lu-field">{field(d.defense, DEF_AT)}</ol></section>
        <i className="lu-los" />
        <section aria-label="Offense"><h3>Offense, {t.offScheme}</h3><ol className="lu-field">{field(d.offense, OFF_AT)}</ol></section>
      </div>
    </div>
  );
}

export function Toss({ s, d }: { s: Stage; d: SegmentOf<"toss"> }) {
  const w = s.teams[d.winner];
  return (
    <Board kind="toss" title={d.overtime ? "Overtime coin toss" : "Coin toss"}>
      <div className="ts-coin" style={panelVars(s.colors[d.winner])}><i><LeagueMark size={96} ink="var(--plate-ink)" /></i><i className="is-face"><TeamLogo team={w} size={120} /></i></div>
      <p className="ts-call"><strong>{w.name} win the toss</strong><span>{d.receives === d.winner ? `They take the ball first.` : `They defer. ${s.teams[d.receives].city} gets the ball first.`}</span></p>
      <div className="ts-caps">
        {([1, 0] as const).map((x) => (
          <section key={x}><h3>{s.teams[x].abbr} {d.named ? "captains" : "at midfield"}</h3>{d.captains[x].map((p) => <Man key={p.id} s={s} p={p} />)}</section>
        ))}
      </div>
    </Board>
  );
}
