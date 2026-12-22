/**
 * The scorebug: a bar across the bottom of the picture, laid out as a field. The rule along its top edge is the
 * field itself, end zone to end zone, with the ball, the drive and the line to gain on it. When a touchdown is
 * scored the drive runs down that rule into the end zone and the bar opens from there.
 */
import { memo, useEffect, useState, type CSSProperties } from "react";
import type { Team } from "../gmTypes";
import { TeamLogo } from "../screens/ui";
import { REVEAL, shownScore, type BugEvent } from "./bugEvents";
import type { BugState } from "./bugState";
import type { QItem } from "./eventQueue";
import { Football, LeagueMark, WindArrow } from "./marks";
import type { PanelColors } from "./situation";
import type { Conditions, Theme } from "./themes";
import type { LeagueScore } from "./league";
import { WipeArt } from "./WipeArt";
import "@fontsource-variable/saira/wdth.css";
import "./broadcast.css";
import "./scorebug.css";

export const themeVars = (t: Theme): CSSProperties =>
  ({
    "--plate": t.plate, "--plate-ink": t.plateInk, "--plate-soft": t.plateSoft, "--ink": t.ink, "--ink-text": t.inkText, "--ink-soft": t.inkSoft, "--line": t.line, "--line-text": t.lineText,
    "--trim": t.trim, "--trim-2": t.trim2, "--flag": t.flag, "--flag-text": t.flagText, "--bc-mark-cut": t.plate,
  }) as CSSProperties;
export const panelVars = (p: PanelColors): CSSProperties => ({ "--tc": p.bg, "--tc-ink": p.ink, "--tc-trim": p.trim }) as CSSProperties;

/** Digits on drums: each one rolls to its new value. */
export function Roll({ text }: { text: string }) {
  return (
    <span className="roll" aria-hidden="true">
      {[...text].map((ch, i) => {
        const n = "0123456789".indexOf(ch);
        // Keyed from the right, so "9" to "10" adds a drum instead of re-reading every digit.
        const key = text.length - i;
        return n < 0 ? (
          <span key={`s${key}`} className="roll-sep">{ch}</span>
        ) : (
          <span key={`d${key}`} className="roll-drum">
            <span className="roll-strip" style={{ transform: `translateY(${-n * 10}%)` }}>
              {"0123456789".split("").map((d) => <b key={d}>{d}</b>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** How far into the event on air we are, in the two steps the bar cares about: before and after its reveal. */
function useReveal(item: QItem<BugEvent> | null, truth: [number, number]): { score: [number, number]; scored: 0 | 1 | null } {
  const [done, setDone] = useState(0);
  const id = item?.id ?? 0;
  useEffect(() => {
    if (!item?.payload.scoreFrom) return;
    const t = window.setTimeout(() => setDone(id), item.ms * REVEAL[item.payload.size]);
    return () => window.clearTimeout(t);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = !!item && done === id;
  return { score: shownScore(truth, item?.payload ?? null, out ? 1 : 0), scored: out ? item.payload.side : null };
}

interface Props {
  bug: BugState;
  /** [home, away] */
  teams: [Team, Team];
  colors: [PanelColors, PanelColors];
  theme: Theme;
  cond: Conditions;
  event: QItem<BugEvent> | null;
  round: string;
  date: string;
  scores: LeagueScore[];
  /** Shown on the thin line when no other game has a score yet. */
  notes: string[];
  reduced: boolean;
  /** Set once, at the start, when the bar assembles itself on screen. */
  entering?: boolean;
}

export function Scorebug({ bug, teams, colors, theme, cond, event, round, date, scores, notes, reduced, entering }: Props) {
  const e = event?.payload ?? null;
  const inline = e?.size === "inline" ? e : null;
  const { score, scored } = useReveal(event, [bug.teams[0].score, bug.teams[1].score]);
  const poss = bug.teams[0].hasBall ? 0 : bug.teams[1].hasBall ? 1 : null;
  const team = (s: 0 | 1) => {
    const t = bug.teams[s];
    const mine = inline && inline.side === s && (inline.kind === "timeout" || inline.kind === "takeover" || inline.kind === "lead");
    return (
      <div className={`bug-team ${s === 0 ? "is-home" : "is-away"}${mine ? " is-lit" : scored === s ? " is-scored" : ""}`} style={panelVars(colors[s])}>
        <span className="bug-crest"><TeamLogo team={teams[s]} size={44} /></span>
        <span className="bug-id">
          <span className="bug-name"><span className="bug-full">{t.name}</span><span className="bug-abbr">{t.abbr}</span></span>
          <span className="bug-sub">
            <span className="bug-rec">{t.record}</span>
            <span className="bug-to">{Array.from({ length: bug.timeoutMarks }, (_, i) => <i key={i} className={i < t.timeouts ? "on" : ""} />)}</span>
          </span>
        </span>
        <span className="bug-score"><Roll text={String(score[s])} /></span>
      </div>
    );
  };
  return (
    <section
      className="bug"
      aria-label="Scorebug"
      data-theme={theme.id}
      data-shape={theme.shape}
      data-wx={cond.kind}
      data-final={bug.final || undefined}
      data-two={bug.twoMinute || undefined}
      data-red={bug.redZone || undefined}
      data-reduced={reduced || undefined}
      data-entering={entering || undefined}
      style={{ ...themeVars(theme), "--ms": `${event?.ms ?? 900}ms` } as CSSProperties}
    >
      <p className="gr-sr">{bug.say}</p>
      {event && e && e.size !== "inline" && <EventLayer key={event.id} e={e} teams={teams} colors={colors} theme={theme} bug={bug} final={[bug.teams[0].score, bug.teams[1].score]} />}
      <div className="bug-body" aria-hidden="true">
        <Ruler bug={bug} colors={colors} poss={poss} />
        <div className="bug-row">
          <div className="bug-league"><LeagueMark size={40} ink="var(--plate-ink)" /></div>
          <div className="bug-teams" data-poss={poss ?? "none"}>
            {team(1)}
            {team(0)}
            <span className="bug-poss"><Football /></span>
          </div>
          <div className="bug-clock">
            <span className="bug-q" key={bug.period}>{bug.period}</span>
            {!bug.final && <span className="bug-time"><Roll text={bug.clock} /></span>}
            <span className={`bug-pc${bug.playClockLow ? " is-low" : ""}`} data-on={bug.playClock !== null || undefined}>{bug.playClock !== null ? <Roll text={String(bug.playClock)} /> : null}</span>
          </div>
          <div className="bug-down" data-tone={inline ? inline.kind : undefined}>
            <span className="bug-dd" key={inline ? `e${event!.id}` : bug.down}>
              {inline ? (
                <><strong>{inline.title}</strong>{inline.detail && <small>{inline.detail}</small>}</>
              ) : bug.final ? <strong>Final</strong> : /&/.test(bug.down) ? (
                <strong>{bug.down.split(" & ")[0]}<em>&amp;</em>{bug.down.split(" & ")[1]}</strong>
              ) : <strong>{bug.down}</strong>}
            </span>
          </div>
          <div className="bug-spot" data-dir={bug.spot ? bug.dir : undefined}>
            {bug.spot ? <><i className="bug-arrow" /><span key={bug.spot}>{bug.spot}</span></> : null}
          </div>
        </div>
        <LowerLine round={round} date={date} scores={scores} notes={notes} cond={cond} lights={theme.id === "christmas"} />
      </div>
    </section>
  );
}

/** The field along the top of the bar. Zero to 120 yards, in the same direction as the picture above it. */
const Ruler = memo(function Ruler({ bug, colors, poss }: { bug: BugState; colors: [PanelColors, PanelColors]; poss: 0 | 1 | null }) {
  const at = (x: number) => `${(x / 120) * 100}%`;
  return (
    <div className="bug-ruler" style={poss !== null ? ({ "--dc": colors[poss].bg } as CSSProperties) : undefined}>
      <i className="rz" style={{ left: 0, background: colors[0].bg }} />
      <i className="rz" style={{ right: 0, background: colors[1].bg }} />
      {[20, 30, 40, 50, 60, 70, 80, 90, 100].map((x) => <i key={x} className="rt" style={{ left: at(x) }} />)}
      {bug.gainX !== null && <i className="rg" style={{ left: at(bug.gainX) }} />}
      {bug.ballX !== null && <i className="rb" data-dir={bug.dir} style={{ left: at(bug.ballX) }} />}
    </div>
  );
});

function LowerLine({ round, date, scores, notes, cond, lights }: { round: string; date: string; scores: LeagueScore[]; notes: string[]; cond: Conditions; lights: boolean }) {
  // Five games to a page; pages change every eight seconds.
  const pages: LeagueScore[][] = [];
  for (let i = 0; i < scores.length; i += 5) pages.push(scores.slice(i, i + 5));
  const [page, setPage] = useState(0);
  const count = pages.length;
  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => setPage((p) => p + 1), 8000);
    return () => window.clearInterval(id);
  }, [count]);
  const list = pages[count ? page % count : 0] ?? [];
  return (
    <div className="bug-line">
      {lights && <span className="bug-lights">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>}
      <span className="bug-round">{round}</span>
      <span className="bug-games" key={list.length ? page % Math.max(1, count) : "notes"}>
        {list.length
          ? list.map((s) => <span key={s.id}><b data-up={s.score[1] > s.score[0] || undefined}>{s.away} {s.score[1]}</b><b data-up={s.score[0] > s.score[1] || undefined}>{s.home} {s.score[0]}</b><small>{s.state}</small></span>)
          : notes.map((n) => <span key={n}>{n}</span>)}
      </span>
      <span className="bug-meta">{cond.kind === "Wind" && cond.wind && <WindArrow wind={cond.wind} />}<span className="bug-wx">{cond.text}</span><span>{date}</span></span>
    </div>
  );
}

/** Takeovers and half-width panels. They rise out of the bar and fold back into it. */
function EventLayer({ e, teams, colors, theme, bug, final }: { e: BugEvent; teams: [Team, Team]; colors: [PanelColors, PanelColors]; theme: Theme; bug: BugState; final: [number, number] }) {
  const t = teams[e.side];
  const c = colors[e.side];
  if (e.size === "panel")
    return (
      <div className={`ev-panel is-${e.kind} ${e.side === 0 ? "on-home" : "on-away"}`} style={panelVars(c)} aria-hidden="true">
        <div className="ev-panel-in">
          <span className="ev-crest"><TeamLogo team={t} size={64} /></span>
          <span className="ev-words">
            <strong>{e.title}</strong>
            {(e.how || e.detail) && <span>{[e.how, e.detail].filter(Boolean).join(". ")}</span>}
          </span>
        </div>
      </div>
    );
  const word = e.title;
  // The drive runs toward the end zone the scoring side was attacking; everything else follows that direction.
  const dir = e.kind === "final" ? 1 : e.side === 0 ? (oddPeriod(bug) ? 1 : -1) : oddPeriod(bug) ? -1 : 1;
  return (
    <div className={`ev-take is-${e.kind}`} data-dir={dir} style={{ ...panelVars(c), "--n": word.length } as CSSProperties} aria-hidden="true">
      <i className="ev-run" />
      <div className="ev-open">
        <div className="ev-stage">
          <WipeArt theme={theme} />
          <span className="ev-ghost"><TeamLogo team={t} size={520} /></span>
          {e.kind === "final" ? <FinalWords e={e} teams={teams} colors={colors} score={final} /> : (
            <>
              <strong className="ev-word">{[...word].map((ch, i) => <b key={i} style={{ "--i": dir > 0 ? i : word.length - 1 - i } as CSSProperties}><i>{ch === " " ? "\u00a0" : ch}</i></b>)}</strong>
              <div className="ev-facts">
                <span className="ev-team"><TeamLogo team={t} size={44} />{t.city} {t.name}</span>
                {e.how && <span className="ev-how">{e.how}</span>}
                {e.detail && <span className="ev-detail">{e.detail}</span>}
              </div>
            </>
          )}
        </div>
        <i className="ev-lip" />
      </div>
    </div>
  );
}
/** The home side drives right in odd quarters and odd overtime periods, as in the engine. */
const oddPeriod = (b: BugState) => b.rightToHome;

function FinalWords({ e, teams, colors, score }: { e: BugEvent; teams: [Team, Team]; colors: [PanelColors, PanelColors]; score: [number, number] }) {
  return (
    <div className="ev-final">
      <strong>{e.title}</strong>
      {([1, 0] as const).map((s) => (
        <span key={s} className={e.winner === s ? "is-win" : ""} style={panelVars(colors[s])}>
          <TeamLogo team={teams[s]} size={56} />
          <b>{teams[s].name}</b>
          <em>{score[s]}</em>
        </span>
      ))}
      <small>{e.how}</small>
    </div>
  );
}
