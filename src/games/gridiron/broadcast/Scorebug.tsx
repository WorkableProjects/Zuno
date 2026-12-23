/**
 * The scorebug: two leaning decks. The clubs meet in the middle of the top one; the clock, down and spot run below.
 * Bigger moments open out of it.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Team } from "../gmTypes";
import { TeamLogo } from "../screens/ui";
import { REVEAL, shownScore, type BugEvent } from "./bugEvents";
import type { BugInfo } from "./bugLine";
import type { BugState } from "./bugState";
import { HolidayTrim } from "./HolidayTrim";
import type { QItem } from "./eventQueue";
import type { PanelColors } from "./situation";
import type { Conditions, Theme } from "./themes";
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

/** Three arrowheads that run across a plate: the ball has moved, or the chains have. */
const Chevrons = ({ className }: { className: string }) => (
  <svg className={`bug-chev ${className}`} viewBox="0 0 90 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{[0, 26, 52].map((x) => <path key={x} d={`M${x} 0h14l14 20-14 20h-14l14-20z`} />)}</svg>
);

interface Props {
  bug: BugState;
  /** [home, away] */
  teams: [Team, Team];
  colors: [PanelColors, PanelColors];
  theme: Theme;
  cond: Conditions;
  event: QItem<BugEvent> | null;
  reduced: boolean;
  /** The line under the bar. Left out while the ball is live, and it folds away. */
  info?: BugInfo;
  /** A flag is down and nobody has said for what yet. */
  flag?: boolean;
  /** Set once, at the start, when the bar assembles itself on screen. */
  entering?: boolean;
}

/** One fact at a time, changing every few seconds. The play that just ended comes first. */
function InfoLine({ info, colors, still, bug }: { info: BugInfo | undefined; colors: [PanelColors, PanelColors]; still: boolean; bug: BugState }) {
  const [n, setN] = useState(0);
  const stamp = info ? `${info.last?.label ?? ""}|${bug.down}|${bug.spot}` : "";
  const items = info ? [...(info.last ? [{ key: "last", tag: info.last.label, text: "", tone: info.last.tone, side: undefined }] : []), ...info.lines.map((l) => ({ ...l, tone: undefined }))] : [];
  useEffect(() => setN(0), [stamp]);
  useEffect(() => {
    if (items.length < 2) return;
    const id = window.setTimeout(() => setN((x) => (x + 1) % items.length), n === 0 && info?.last ? 2600 : 4600);
    return () => window.clearTimeout(id);
  }, [n, stamp, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = items[Math.min(n, items.length - 1)];
  // The last words stay on it while it folds away.
  const held = useRef(now);
  if (now) held.current = now;
  const at = now ?? held.current;
  // The drive, drawn along the field the way it is on screen.
  const goal = bug.dir > 0 ? 110 : 10, x = (v: number) => `${((v - 10) / 100) * 100}%`;
  const from = info && info.from !== null ? (bug.dir > 0 ? 10 + info.from : 110 - info.from) : null;
  const ball = bug.ballX;
  return (
    <div className="bug-line" data-open={(now && !bug.final) || undefined} data-still={still || undefined}>
      <span className="bug-fact bug-up" key={at?.key ?? "none"} data-tone={at?.tone} style={at?.side !== undefined ? panelVars(colors[at.side]) : undefined}>{at && <>{at.side !== undefined && <i />}<b>{at.tag}</b>{at.text}</>}</span>
      {ball !== null && (
        <span className="bug-field">
          {from !== null && Math.abs(ball - from) > 0.5 && <i className="is-drive" style={{ left: x(Math.min(from, ball)), width: `${Math.abs(ball - from)}%` }} />}
          {bug.gainX !== null && bug.gainX !== goal && <i className="is-gain" style={{ left: x(bug.gainX) }} />}
          <i className="is-ball" style={{ left: x(ball) }} />
        </span>
      )}
    </div>
  );
}

/** How the bar itself takes the news. */
const HIT: Partial<Record<BugEvent["kind"], "hard" | "soft" | "lead">> = { sack: "hard", interception: "hard", fumble: "hard", safety: "hard", "big-play": "soft", "first-down": "soft", "field-goal": "soft", downs: "hard", lead: "lead", takeover: "soft" };

/** The playoffs hang their name on the bar for the whole game. */
const ROUND_TAB: Partial<Record<Theme["id"], string>> = { wildcard: "Wild Card", divisional: "Divisional", conference: "Championship", bowl: "Zuno Bowl" };

export function Scorebug({ bug, teams, colors, theme, cond, event, reduced, info, flag, entering }: Props) {
  const e = event?.payload ?? null;
  const inline = e?.size === "inline" ? e : null;
  const { score, scored } = useReveal(event, [bug.teams[0].score, bug.teams[1].score]);
  const poss = bug.teams[0].hasBall ? 0 : bug.teams[1].hasBall ? 1 : null;
  // Each club reads from the outside in: timeouts, crest, name and record, then the score against the other one's.
  const team = (s: 0 | 1) => {
    const t = bug.teams[s];
    const mine = inline && inline.side === s && (inline.kind === "timeout" || inline.kind === "takeover" || inline.kind === "lead");
    const ball = poss === s;
    const plus = scored === s && e?.scoreFrom ? bug.teams[s].score - e.scoreFrom[s] : 0;
    const lost = bug.final && bug.teams[s].score < bug.teams[s === 0 ? 1 : 0].score;
    return (
      <div className={`bug-team ${s === 0 ? "is-home" : "is-away"}${mine ? " is-lit" : scored === s ? " is-scored" : ""}${ball ? " has-ball" : ""}${lost ? " is-beaten" : ""}`} style={panelVars(colors[s])}>
        <span className="bug-to">{Array.from({ length: bug.timeoutMarks }, (_, i) => <i key={i} className={i < t.timeouts ? "on" : ""} />)}</span>
        <span className="bug-slab">
          {ball && <Chevrons key="ball" className="bug-arrive" />}
          <span className="bug-crest"><span className="bug-up"><TeamLogo team={teams[s]} size={42} /></span></span>
          <span className="bug-id bug-up">
            <span className="bug-name">{t.abbr}</span>
            <span className="bug-rec">{t.record}</span>
          </span>
          <span className="bug-score bug-up" key={`${s}-${score[s]}`}><Roll text={String(score[s])} /><i className="bug-ball" /></span>
          {plus > 0 && <span className="bug-plus bug-up" key={`p${event!.id}`}>+{plus}</span>}
          <i className="bug-shine" />
        </span>
        {ball && <i className="bug-frame" />}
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
      data-hurry={(!bug.final && /^0:(0\d|10)$/.test(bug.clock)) || undefined}
      data-fourth={/^4th/.test(bug.down) || undefined}
      data-hit={e ? HIT[e.kind] : undefined}
      data-reduced={reduced || undefined}
      data-entering={entering || undefined}
      style={{ ...themeVars(theme), "--ms": `${event?.ms ?? 900}ms` } as CSSProperties}
    >
      <p className="gr-sr">{bug.say}</p>
      {event && e && e.size !== "inline" && <EventLayer key={event.id} take={event.id} e={e} teams={teams} colors={colors} theme={theme} bug={bug} final={[bug.teams[0].score, bug.teams[1].score]} />}
      <div className="bug-body" aria-hidden="true">
        {ROUND_TAB[theme.id] && <span className="bug-round">{ROUND_TAB[theme.id]}</span>}
        {theme.id === "christmas" && <span className="bug-lights">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>}
        <HolidayTrim id={theme.id} />
        <div className="bug-deck">
          {team(1)}
          {team(0)}
        </div>
        <div className="bug-strip">
          <div className="bug-clock">
            <span className="bug-q bug-up" key={bug.period}>{bug.period}</span>
            {!bug.final && <span className="bug-time bug-up"><Roll text={bug.clock} /></span>}
            <span className={`bug-pc${bug.playClockLow ? " is-low" : ""}`} data-on={bug.playClock !== null || undefined}><span className="bug-up">{bug.playClock !== null ? <Roll text={String(bug.playClock)} /> : null}</span></span>
          </div>
          <div className="bug-down" data-tone={inline ? inline.kind : flag ? "flag" : undefined}>
            {(inline?.kind === "first-down" || inline?.kind === "red-zone") && <Chevrons key={event!.id} className="bug-gain" />}
            <span className="bug-dd bug-up" key={inline ? `e${event!.id}` : flag ? "flag" : bug.down}>
              {inline ? (
                <><strong>{inline.title}</strong>{inline.detail && <small>{inline.detail}</small>}</>
              ) : flag ? <strong>Flag</strong> : bug.final ? <strong>Final</strong> : /&/.test(bug.down) ? (
                <strong>{bug.down.split(" & ")[0]}<em>&amp;</em>{bug.down.split(" & ")[1]}</strong>
              ) : <strong>{bug.down}</strong>}
            </span>
          </div>
          {bug.spot && <div className="bug-spot" data-dir={bug.dir}><span className="bug-up"><i className="bug-arrow" /><span key={bug.spot}>{bug.spot}</span></span></div>}
        </div>
        <InfoLine info={info} colors={colors} still={reduced} bug={bug} />
      </div>
    </section>
  );
}

/** Takeovers and half-width panels. They rise out of the bar and fold back into it. */
function EventLayer({ e, take, teams, colors, theme, bug, final }: { take: number; e: BugEvent; teams: [Team, Team]; colors: [PanelColors, PanelColors]; theme: Theme; bug: BugState; final: [number, number] }) {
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
    <div className={`ev-take is-${e.kind}`} data-take={take % 4} data-dir={dir} style={{ ...panelVars(c), "--n": word.length } as CSSProperties} aria-hidden="true">
      <i className="ev-run" />
      <div className="ev-open">
        <div className="ev-stage">
          <WipeArt theme={theme} />
          <span className="ev-ghost"><TeamLogo team={t} size={300} /></span>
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
