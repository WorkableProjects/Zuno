/** What every network's scorebug is put together from: the same facts, ready to be dressed. */
import type { CSSProperties, ReactNode } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { BugEvent } from "../bugEvents";
import { panelVars, ROUND_TAB, type BugProps } from "../bugParts";
import type { BugState } from "../bugState";
import { ORNAMENT } from "../marks";
import type { Theme } from "../themes";

export const v = (o: Record<string, string | number>) => o as CSSProperties;
/** The day's own mark, as a plain shape each network lights, stamps or spins in its own way. */
export const Mark = ({ theme, size, className }: { theme: Theme; size?: number; className?: string }) => {
  const d = ORNAMENT[theme.id];
  return d ? <svg className={className} viewBox="0 0 40 40" width={size} height={size} aria-hidden="true"><path d={d} /></svg> : null;
};
export const round = (t: Theme) => ROUND_TAB[t.id];
/** The last word on a finished game, in the slot the down had. */
export const wonBy = (b: BugState) => { const [h, a] = b.teams, n = h.score - a.score; return n ? `${(n > 0 ? h : a).abbr} by ${Math.abs(n)}` : "Tied"; };
export const downOf = (b: BugState): ReactNode => (/&/.test(b.down) ? <>{b.down.split(" & ")[0]}<em>&amp;</em>{b.down.split(" & ")[1]}</> : b.final ? wonBy(b) : b.down);
/** Seconds left on "12:34" as a share of a fifteen-minute quarter. */
export const quarterLeft = (clock: string) => { const [m, s] = clock.split(":").map(Number); return Number.isFinite(m) && Number.isFinite(s) ? Math.min(1, (m * 60 + s) / 900) : 0; };

export interface Shown extends BugProps { score: [number, number]; scored: 0 | 1 | null; inline: BugEvent | null; e: BugEvent | null; poss: 0 | 1 | null }
export const cls = (s: Shown, side: 0 | 1) => `${side === 0 ? "is-home" : "is-away"}${s.poss === side ? " has-ball" : ""}${s.scored === side ? " is-scored" : ""}${s.inline && s.inline.side === side && /timeout|takeover|lead/.test(s.inline.kind) ? " is-lit" : ""}${s.bug.final && s.bug.teams[side].score < s.bug.teams[side ? 0 : 1].score ? " is-beaten" : ""}`;
export const Timeouts = ({ s, side }: { s: Shown; side: 0 | 1 }) => <span className="nb-to">{Array.from({ length: s.bug.timeoutMarks }, (_, i) => <i key={i} className={i < s.bug.teams[side].timeouts ? "on" : ""} />)}</span>;
export const Plus = ({ s, side }: { s: Shown; side: 0 | 1 }) => (s.scored === side && s.e?.scoreFrom ? <b className="nb-plus" key={`p${s.event!.id}`}>+{s.bug.teams[side].score - s.e.scoreFrom[side]}</b> : null);
/** What a network's big moment says, in the shape it wants it. */
export const Letters = ({ word }: { word: string }) => <strong className="nb-word" style={v({ "--n": word.length })}>{[...word].map((ch, i) => <b key={i} data-ch={ch} style={v({ "--i": i })}>{ch === " " ? "\u00a0" : ch}</b>)}</strong>;
export function Facts({ e, team }: { e: BugEvent; team: Team }) {
  return <span className="nb-facts"><b>{team.city} {team.name}</b>{e.how && <span>{e.how}</span>}{e.detail && <span>{e.detail}</span>}</span>;
}
export function Final({ s, e }: { s: Shown; e: BugEvent }) {
  return (
    <div className="nb-final">
      <strong>{e.title}</strong>
      {([1, 0] as const).map((x) => <span key={x} className={e.winner === x ? "is-win" : ""} style={panelVars(s.colors[x])}><TeamLogo team={s.teams[x]} size={54} /><b>{s.teams[x].name}</b><em>{s.bug.teams[x].score}</em></span>)}
      <small>{e.how}</small>
    </div>
  );
}
export const Inline = ({ s }: { s: Shown }) => (s.inline ? <span className="nb-news" key={`n${s.event!.id}`} data-tone={s.inline.kind}><strong>{s.inline.title}</strong>{s.inline.detail && <small>{s.inline.detail}</small>}</span> : s.flag ? <span className="nb-news" key="flag" data-tone="flag"><strong>Flag</strong></span> : <span className="nb-dd" key={s.bug.down}>{downOf(s.bug)}</span>);

