/** The scorebugs of every network but the main one. Same facts as the main one, told by four different machines. */
import { TeamLogo } from "../../screens/ui";
import { driveOn, HIT, panelVars, Roll, themeVars, useFact, useReveal, type BugProps } from "../bugParts";
import { ORNAMENT } from "../marks";
import type { PanelColors } from "../situation";
import { HOLIDAYS } from "../themes";
import { NETWORKS } from "./networks";
import { RealBug } from "./Real";
import { STATIONS } from "./stations";
import { TdShow } from "./TdShow";
import { Arcade, Chalk, Gala, Press, Varsity } from "./Fresh";
import { cls, Facts, Final, Inline, Letters, Mark, Plus, quarterLeft, round, Timeouts, v, type Shown } from "./pieces";
import "@fontsource-variable/unbounded/wght.css";
import "@fontsource-variable/outfit/wght.css";
import "@fontsource/doto/latin-900.css";
import "@fontsource/bungee/latin-400.css";
import "../broadcast.css";
import "./prime.css";
import "./classic.css";
import "./one.css";
import "./vision.css";

export function NetworkBug(p: BugProps) {
  const { bug, theme, event, reduced, entering, flag, cond } = p;
  const e = event?.payload ?? null;
  const { score, scored } = useReveal(event, [bug.teams[0].score, bug.teams[1].score]);
  const inline = e?.size === "inline" ? e : null;
  // A score takes the whole picture, in the package's own way (TdShow.tsx). The small machines keep everything else.
  const full = !theme.tv && event && e && e.size === "takeover" && !/final|flag|injury/.test(e.kind) ? event : null;
  const s: Shown = { ...p, ...(full ? { event: null } : {}), score, scored, inline, e: full ? null : e, poss: bug.teams[0].hasBall ? 0 : bug.teams[1].hasBall ? 1 : null };
  const Bug = theme.tv ? RealBug : { prime: Prime, classic: Classic, one: One, vision: Vision, press: Press, arcade: Arcade, chalk: Chalk, varsity: Varsity, gala: Gala, zuno: Prime }[theme.net];
  return (
    <section className={theme.tv ? "nb nb-tv" : `nb nb-${theme.net}`} aria-label="Scorebug" data-tv={theme.tv} data-at={(theme.tv ? STATIONS[theme.tv].top : NETWORKS[theme.net].top) ? "top" : undefined} data-theme={theme.id} data-day={HOLIDAYS.has(theme.id) || undefined} data-wx={cond.kind}
      data-final={bug.final || undefined} data-two={bug.twoMinute || undefined} data-red={bug.redZone || undefined} data-fourth={/^4th/.test(bug.down) || undefined}
      data-hurry={(!bug.final && /^0:(0\d|10)$/.test(bug.clock)) || undefined} data-flag={flag || undefined}
      data-hit={e ? HIT[e.kind] : undefined} data-side={e ? e.side : undefined} data-event={e && e.size !== "inline" ? e.size : undefined} data-reduced={reduced || undefined} data-entering={entering || undefined}
      style={{ ...themeVars(theme), ...v({ "--ms": `${event?.ms ?? 900}ms` }) }}>
      <p className="gr-sr">{bug.say}</p>
      <Bug {...s} />
      {full && <TdShow theme={theme} key={full.id} e={full.payload} team={p.teams[full.payload.side]} pack={theme.net} colors={p.colors[full.payload.side]} ms={full.ms} />}
    </section>
  );
}
// ---------------------------------------------------------------------------
// Prime: a ribbon of glass from edge to edge. Its rim is the field, and the ball is a light running along it.

function Prime(s: Shown) {
  const { bug, teams, colors, theme, info, event, e } = s;
  const fact = useFact(info, bug);
  const drive = driveOn(info, bug);
  const team = (x: 0 | 1) => (
    <div className={`pr-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <i className="pr-beam" />
      <span className="pr-crest"><TeamLogo team={teams[x]} size={40} /></span>
      <span className="pr-id"><b>{bug.teams[x].abbr}</b><small>{bug.teams[x].record}</small></span>
      <Timeouts s={s} side={x} />
      <span className="pr-score" key={`${x}-${s.score[x]}`}><Roll text={String(s.score[x])} /></span>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      {event && e && e.size !== "inline" && (
        <div className={`pr-rise is-${e.size} is-${e.kind}`} data-take={event.id % 3} key={event.id} style={panelVars(colors[e.side])} aria-hidden="true">
          <span className="pr-panes">{Array.from({ length: 14 }, (_, i) => <i key={i} style={v({ "--i": i, "--far": Math.abs(i - 6.5) })} />)}</span>
          {e.kind === "final" ? <Final s={s} e={e} /> : <><span className="pr-ghost"><TeamLogo team={teams[e.side]} size={260} /></span><Letters word={e.title} /><Facts e={e} team={teams[e.side]} /></>}
        </div>
      )}
      <div className="pr-bar" aria-hidden="true">
        {theme.id !== "regular" && <span className="pr-neon">{Array.from({ length: 9 }, (_, i) => <Mark key={i} theme={theme} size={24} />)}</span>}
        {team(1)}
        <div className="pr-core" data-tone={s.inline?.kind}>
          {round(theme) && <span className="pr-round">{round(theme)}</span>}
          <span className="pr-when"><b key={bug.period}>{bug.period}</b>{!bug.final && <Roll text={bug.clock} />}</span>
          <span className="pr-what"><Inline s={s} /></span>
          <span className="pr-pc" data-low={bug.playClockLow || undefined}>{bug.playClock !== null && <Roll text={String(bug.playClock)} />}</span>
        </div>
        {team(0)}
      </div>
      <div className="pr-rail" aria-hidden="true">
        {drive && <><i className="pr-drive" style={{ left: `${Math.min(drive.from, drive.ball)}%`, width: `${Math.abs(drive.ball - drive.from)}%` }} />{drive.gain !== null && <i className="pr-gain" style={{ left: `${drive.gain}%` }} />}<i className="pr-light" style={{ left: `${drive.ball}%` }} data-dir={bug.dir} /></>}
      </div>
      <div className="pr-foot" data-open={fact.open || undefined} aria-hidden="true">
        <span className="pr-net">{NETWORKS.prime.name}</span>
        <span className="pr-fact" key={fact.at?.key ?? "none"} data-tone={fact.at?.tone}>{fact.at && <><b>{fact.at.tag}</b>{fact.at.text}</>}</span>
        {bug.spot && <span className="pr-spot">{bug.dir < 0 ? "◂ " : ""}{bug.spot}{bug.dir > 0 ? " ▸" : ""}</span>}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Classic: a stack of heavy plates in the corner. Numbers flip over, news drops out of the bottom, and big words are chrome.

function Classic(s: Shown) {
  const { bug, teams, colors, theme, info, event, e } = s;
  const fact = useFact(info, bug);
  return (
    <>
      <div className="cl-box" aria-hidden="true">
        <span className="cl-cap">{HOLIDAYS.has(theme.id) ? <span className="cl-row">{Array.from({ length: 7 }, (_, i) => <Mark key={i} theme={theme} size={18} />)}</span> : round(theme) ?? "Zuno Classic"}</span>
        {([1, 0] as const).map((x) => (
          <div key={x} className={`cl-team ${cls(s, x)}`} style={panelVars(colors[x])}>
            <span className="cl-crest"><TeamLogo team={teams[x]} size={38} /></span>
            <b className="cl-abbr">{bug.teams[x].abbr}</b>
            <Timeouts s={s} side={x} />
            <span className="cl-score"><i key={`${x}${s.score[x]}`}>{s.score[x]}</i></span>
            <Plus s={s} side={x} />
          </div>
        ))}
        {s.poss !== null && <span className="cl-ball" data-row={s.poss === 1 ? 0 : 1}><svg viewBox="0 0 28 18"><path d="M1 9C5 2.500 10 .8 14 .8S23 2.500 27 9c-4 6.500-9 8.200-13 8.200S5 15.500 1 9z" fill="#9A5228" stroke="#4A220B" /><path d="M9 9h10M11 6.800v4.400M14 6.800v4.400M17 6.800v4.400" stroke="#fff" strokeWidth="1.4" /></svg></span>}
        <div className="cl-time"><b key={bug.period}>{bug.period}</b><span>{bug.final ? "" : bug.clock}</span>{bug.playClock !== null && <em data-low={bug.playClockLow || undefined}>{bug.playClock}</em>}</div>
        <div className="cl-down" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}><Inline s={s} />{bug.spot && !s.inline && <small>{bug.spot}</small>}</div>
        <div className="cl-drop" data-open={fact.open || undefined}><span key={fact.at?.key ?? "none"} data-tone={fact.at?.tone}>{fact.at && <><b>{fact.at.tag}</b> {fact.at.text}</>}</span></div>
      </div>
      {event && e && e.size !== "inline" && (
        <div className={`cl-news is-${e.size} is-${e.kind}`} data-take={event.id % 4} key={event.id} style={panelVars(colors[e.side])} aria-hidden="true">
          {e.kind === "final" ? <Final s={s} e={e} /> : (
            <>
              <span className="cl-star">{Array.from({ length: 12 }, (_, i) => <i key={i} style={v({ "--i": i })} />)}</span>
              <span className="cl-cube"><span className="is-front"><TeamLogo team={teams[e.side]} size={120} /></span><span className="is-side">{theme.id !== "regular" && ORNAMENT[theme.id] ? <Mark theme={theme} size={92} /> : <b>{bug.teams[e.side].abbr}</b>}</span></span>
              <Letters word={e.title} />
              <Facts e={e} team={teams[e.side]} />
            </>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// One: everything hangs on a round clock. The quarter runs down its outer ring, the play clock down the inner one.

function Ring({ r, share, className }: { r: number; share: number; className: string }) {
  const long = 2 * Math.PI * r;
  if (share <= 0) return null;
  return <circle className={className} cx="60" cy="60" r={r} pathLength={long} strokeDasharray={`${long * Math.max(0, Math.min(1, share))} ${long}`} transform="rotate(-90 60 60)" />;
}
function One(s: Shown) {
  const { bug, teams, colors, theme, info, event, e } = s;
  const fact = useFact(info, bug);
  const wing = (x: 0 | 1) => (
    <div className={`on-wing ${cls(s, x)}`} style={panelVars(colors[x])}>
      <span className="on-crest"><TeamLogo team={teams[x]} size={38} /></span>
      <span className="on-id"><b>{bug.teams[x].abbr}</b><small>{bug.teams[x].record}</small></span>
      <Timeouts s={s} side={x} />
      <span className="on-score" key={`${x}-${s.score[x]}`}><Roll text={String(s.score[x])} /></span>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      {event && e && e.size !== "inline" && (
        <div className={`on-open is-${e.size} is-${e.kind}`} data-take={event.id % 3} key={event.id} style={panelVars(colors[e.side])} aria-hidden="true">
          <i className="on-disc" /><i className="on-disc is-2" /><i className="on-disc is-3" />
          {e.kind === "final" ? <Final s={s} e={e} /> : <><span className="on-badge"><TeamLogo team={teams[e.side]} size={150} /></span><Letters word={e.title} /><Facts e={e} team={teams[e.side]} /></>}
        </div>
      )}
      <div className="on-fact" data-open={fact.open || undefined} aria-hidden="true"><span key={fact.at?.key ?? "none"} data-tone={fact.at?.tone}>{fact.at && <><b>{fact.at.tag}</b>{fact.at.text && <i>{fact.at.text}</i>}</>}</span></div>
      <div className="on-row" aria-hidden="true">
        {wing(1)}
        <div className="on-hub" data-low={bug.playClockLow || undefined}>
          <svg viewBox="0 0 120 120"><circle className="on-track" cx="60" cy="60" r="54" /><Ring className="on-quarter" r={54} share={bug.final ? 0 : quarterLeft(bug.clock)} /><Ring className="on-play" r={46} share={bug.playClock === null ? 0 : bug.playClock / 40} /></svg>
          {ORNAMENT[theme.id] && <span className="on-moon"><Mark theme={theme} size={22} /></span>}
          {s.poss !== null && <span className="on-needle" data-side={s.poss} />}
          <span className="on-clock"><b key={bug.period}>{bug.period}</b>{!bug.final && <strong data-long={bug.clock.length > 4 || undefined}><Roll text={bug.clock} /></strong>}{bug.playClock !== null && <em>:{String(bug.playClock).padStart(2, "0")}</em>}</span>
        </div>
        {wing(0)}
      </div>
      <div className="on-chip" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)} aria-hidden="true"><Inline s={s} />{bug.spot && !s.inline && <small>{bug.spot}</small>}{round(theme) && !bug.spot && <small>{round(theme)}</small>}</div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Vision: the LED board from the stadium roof. It thinks in dots: digits, marquees, and a board that turns over for the news.

function Vision(s: Shown) {
  const { bug, teams, colors, theme, info, event, e } = s;
  const fact = useFact(info, bug);
  const drive = driveOn(info, bug);
  const all = fact.items.map((f) => `${f.tag}${f.text ? ` ${f.text}` : ""}`);
  const crawl = [round(theme), NETWORKS.vision.name, `${bug.teams[1].name} ${bug.teams[1].record}`, `${bug.teams[0].name} ${bug.teams[0].record}`, ...all.slice(info?.last ? 1 : 0)].filter(Boolean).join("   •   ");
  // Long enough to fill the strip twice over, so it never shows a gap.
  const loop = `${crawl}   •   `.repeat(Math.max(1, Math.ceil(110 / crawl.length)));
  const block = (x: 0 | 1) => (
    <div className={`vi-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <span className="vi-crest"><TeamLogo team={teams[x]} size={44} /></span>
      <span className="vi-id"><b>{bug.teams[x].abbr}</b><Timeouts s={s} side={x} /></span>
      <span className="vi-score" key={`${x}-${s.score[x]}`}>{String(s.score[x]).padStart(2, "0")}</span>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <div className="vi-hang" aria-hidden="true">
      <i className="vi-cable" /><i className="vi-cable is-2" />
      <div className="vi-board" data-turn={event && e && e.size !== "inline" ? "" : undefined}>
        <div className="vi-face">
          {ORNAMENT[theme.id] && <><span className="vi-lamp"><Mark theme={theme} size={34} /></span><span className="vi-lamp is-2"><Mark theme={theme} size={34} /></span></>}
          {block(1)}
          <div className="vi-core">
            <span className="vi-clock"><small>{bug.period}</small>{!bug.final && <b>{bug.clock.split(":")[0]}{bug.clock.includes(":") && <i className="vi-colon" />}{bug.clock.split(":")[1]}</b>}<em data-low={bug.playClockLow || undefined}>{bug.playClock !== null ? String(bug.playClock).padStart(2, "0") : ""}</em></span>
            <span className="vi-down" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}><Inline s={s} /></span>
            <span className="vi-field">{Array.from({ length: 50 }, (_, i) => { const at = i * 2 + 1; const on = drive && at >= Math.min(drive.from, drive.ball) && at <= Math.max(drive.from, drive.ball); return <i key={i} className={drive && Math.abs(at - drive.ball) <= 1 ? "is-ball" : drive?.gain !== null && drive && Math.abs(at - drive.gain!) <= 1 ? "is-gain" : on ? "is-on" : ""} />; })}</span>
          </div>
          {block(0)}
        </div>
        {event && e && e.size !== "inline" && (
          <div className={`vi-back is-${e.size} is-${e.kind}`} data-take={event.id % 3} key={event.id} style={panelVars(colors[e.side])}>
            {e.kind === "final" ? <Final s={s} e={e} /> : <><span className="vi-crest"><TeamLogo team={teams[e.side]} size={74} /></span><Letters word={e.title} /><span className="vi-run"><span>{[`${teams[e.side].city} ${teams[e.side].name}`, e.how, e.detail].filter(Boolean).join("   •   ")}</span></span></>}
          </div>
        )}
        <div className="vi-crawl"><span key={crawl} style={v({ "--long": `${Math.round(loop.length * 0.26)}s` })}><i>{loop}</i><i>{loop}</i></span></div>
      </div>
    </div>
  );
}
export type { PanelColors };
