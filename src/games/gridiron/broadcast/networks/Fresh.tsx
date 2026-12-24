/** Five more networks: a newspaper, a game cabinet, a blackboard, a wall of pennants and a night at the opera. */
import type { ReactNode } from "react";
import { TeamLogo } from "../../screens/ui";
import { driveOn, panelVars, Roll, useFact } from "../bugParts";
import { cls, Facts, Final, Inline, Letters, Mark, Plus, round, Timeouts, v, type Shown } from "./pieces";
import { NETWORKS } from "./networks";
import "@fontsource/abril-fatface/latin-400.css";
import "@fontsource/old-standard-tt/latin-400.css";
import "@fontsource/old-standard-tt/latin-400-italic.css";
import "@fontsource/old-standard-tt/latin-700.css";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/cabin-sketch/latin-700.css";
import "@fontsource/patrick-hand/latin-400.css";
import "@fontsource/graduate/latin-400.css";
import "@fontsource/limelight/latin-400.css";
import "@fontsource/josefin-sans/latin-400.css";
import "@fontsource/josefin-sans/latin-600.css";
import "./press.css";
import "./arcade.css";
import "./chalk.css";
import "./varsity.css";
import "./gala.css";

const long = (p: string) => (/^\d/.test(p) ? `${p} quarter` : p);
/** The big moment, with whatever the network puts behind and beside the word. */
function Big({ s, c, behind, crest = 120 }: { s: Shown; c: string; behind?: ReactNode; crest?: number }) {
  const { event, e } = s;
  if (!event || !e || e.size === "inline") return null;
  return (
    <div className={`${c}-big is-${e.size} is-${e.kind}`} data-take={event.id % 3} key={event.id} style={panelVars(s.colors[e.side])} aria-hidden="true">
      {behind}
      {e.kind === "final" ? <Final s={s} e={e} /> : <><span className={`${c}-crest-big`}><TeamLogo team={s.teams[e.side]} size={crest} /></span><Letters word={e.title} /><Facts e={e} team={s.teams[e.side]} /></>}
    </div>
  );
}
const FactLine = ({ at, open, className }: { at: ReturnType<typeof useFact>["at"]; open: boolean; className: string }) => (
  <div className={className} data-open={open || undefined} aria-hidden="true"><span key={at?.key ?? "none"} data-tone={at?.tone}>{at && <><b>{at.tag}</b>{at.text && <i>{at.text}</i>}</>}</span></div>
);
const Crest = ({ s, x, c, size }: { s: Shown; x: 0 | 1; c: string; size: number }) => <span className={`${c}-crest`}><TeamLogo team={s.teams[x]} size={size} /></span>;
const Score = ({ s, x, c }: { s: Shown; x: 0 | 1; c: string }) => <span className={`${c}-score`} key={`${x}-${s.score[x]}`}><Roll text={String(s.score[x])} /></span>;
const Row = ({ s, n, size, className }: { s: Shown; n: number; size: number; className: string }) => (s.theme.id === "regular" ? null : <span className={className}>{Array.from({ length: n }, (_, i) => <Mark key={i} theme={s.theme} size={size} />)}</span>);

// ---------------------------------------------------------------------------
// Press: a folded front page. Things are stamped, circled in red pencil and torn off.

export function Press(s: Shown) {
  const { bug, colors, info } = s;
  const fact = useFact(info, bug);
  const team = (x: 0 | 1) => (
    <div className={`ps-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <Crest s={s} x={x} c="ps" size={46} />
      <span className="ps-id"><b>{bug.teams[x].abbr}</b><small>{bug.teams[x].record}</small></span>
      <Timeouts s={s} side={x} />
      <Score s={s} x={x} c="ps" />
      <svg className="ps-ring" viewBox="0 0 100 60" preserveAspectRatio="none"><path pathLength="1" d="M54 5C24 1 4 14 5 31s26 26 52 24 40-15 37-31S66 3 38 8" /></svg>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      <Big s={s} c="ps" behind={<><span className="ps-extra">Extra! Extra!</span><i className="ps-dots" /></>} />
      <div className="ps-sheet" aria-hidden="true">
        <div className="ps-mast"><Row s={s} n={3} size={15} className="ps-cuts" /><b>The Zuno Press</b><em>{round(s.theme) ?? "Late city edition"}</em><Row s={s} n={3} size={15} className="ps-cuts" /></div>
        <div className="ps-cols">
          {team(1)}
          <div className="ps-lead" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}>
            <strong><Inline s={s} /></strong>
            <small>{bug.final ? "Final" : <>{long(bug.period)}, <b><Roll text={bug.clock} /></b></>}{bug.spot && <> at {bug.spot}</>}{bug.playClock !== null && <em data-low={bug.playClockLow || undefined}>:{String(bug.playClock).padStart(2, "0")}</em>}</small>
          </div>
          {team(0)}
        </div>
        {fact.open ? <FactLine at={fact.at} open className="ps-fact" /> : <div className="ps-fact" data-open=""><span><i>The weather: {s.cond.text}</i></span></div>}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Arcade: two players at the top of the screen. The bar fills as a drive nears the end zone, hearts are timeouts.

export function Arcade(s: Shown) {
  const { bug, colors, info } = s;
  const fact = useFact(info, bug);
  const drive = driveOn(info, bug);
  const near = drive ? Math.round((bug.dir > 0 ? drive.ball : 100 - drive.ball) / 5) : 0;
  const team = (x: 0 | 1) => (
    <div className={`ar-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <Crest s={s} x={x} c="ar" size={44} />
      <div className="ar-mid">
        <span className="ar-id"><b>{bug.teams[x].abbr}</b><small>{x ? "1P" : "2P"} {bug.teams[x].record}</small><span className="ar-hearts">{Array.from({ length: bug.timeoutMarks }, (_, i) => <svg key={i} viewBox="0 0 9 8" className={i < bug.teams[x].timeouts ? "on" : ""}><path d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z" /></svg>)}</span></span>
        <span className="ar-life">{Array.from({ length: 20 }, (_, i) => <i key={i} className={s.poss === x && i < near ? "on" : ""} />)}</span>
      </div>
      <span className="ar-score" key={`${x}-${s.score[x]}`}>{String(s.score[x]).padStart(2, "0")}</span>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      <div className="ar-top" aria-hidden="true">
        {team(1)}
        <div className="ar-hub">
          <small key={bug.period}>{bug.period}</small>
          <strong>{bug.final ? "End" : bug.clock}</strong>
          <Row s={s} n={2} size={22} className="ar-sprites" />
        </div>
        {team(0)}
        <div className="ar-say" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}><Inline s={s} />{bug.spot && !s.inline && <small>{bug.spot}</small>}{bug.playClock !== null && !s.inline && <em data-low={bug.playClockLow || undefined}>{bug.playClock}</em>}</div>
        <FactLine at={fact.at} open={fact.open} className="ar-fact" />
      </div>
      <Big s={s} c="ar" behind={<span className="ar-bricks">{Array.from({ length: 24 }, (_, i) => <i key={i} style={v({ "--i": i })} />)}</span>} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Chalk: a slate in a wooden frame. Every line is drawn while you watch.

const OX = [[14, 30], [30, 30], [46, 30], [62, 30], [78, 30]] as const;
export function Chalk(s: Shown) {
  const { bug, colors, info } = s;
  const fact = useFact(info, bug);
  const team = (x: 0 | 1) => (
    <div className={`ck-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <Crest s={s} x={x} c="ck" size={46} />
      <span className="ck-id"><b>{bug.teams[x].abbr}</b><Timeouts s={s} side={x} /></span>
      <Score s={s} x={x} c="ck" />
      <svg className="ck-under" viewBox="0 0 200 14" preserveAspectRatio="none"><path pathLength="1" d="M3 8c30-5 62 3 96-1s66-4 98 2M20 12c50-4 104-2 160-3" /></svg>
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      <Big s={s} c="ck" behind={<svg className="ck-play" viewBox="0 0 640 220" preserveAspectRatio="none"><path pathLength="1" d="M40 180c80-10 90-120 190-124s90 96 180 84 90-90 190-104M584 22l18 14-14 20" /><path pathLength="1" d="M60 22l22 22m0-22L60 44M330 184l20 20m0-20l-20 20M552 170l22 22m0-22l-22 22" /></svg>} />
      <div className="ck-board" aria-hidden="true">
        <Row s={s} n={7} size={24} className="ck-doodles" />
        {team(1)}
        <div className="ck-mid" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}>
          <svg className="ck-ox" viewBox="0 0 92 62">{OX.map(([x, y], i) => <circle key={i} cx={x} cy={y + 14} r="4.500" />)}{OX.map(([x, y], i) => <path key={`x${i}`} d={`M${x - 4} ${y - 14}l8 8m0-8l-8 8`} />)}<path className="is-run" pathLength="1" d="M46 58C20 56 8 40 12 6M7 12l5-7 6 6" /></svg>
          <span className="ck-when"><b key={bug.period}>{bug.period}</b>{!bug.final && <span><Roll text={bug.clock} /></span>}{bug.playClock !== null && <em data-low={bug.playClockLow || undefined}>{bug.playClock}</em>}</span>
          <strong><Inline s={s} /></strong>
          {bug.spot && !s.inline && <small>{bug.spot}</small>}
        </div>
        {team(0)}
        {round(s.theme) && <span className="ck-round">{round(s.theme)}</span>}
        <FactLine at={fact.at} open={fact.open} className="ck-note" />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Varsity: two felt pennants pinned to a shield, everything sewn on

const Ball = () => <svg className="vr-ball" viewBox="0 0 34 20"><path className="is-skin" d="M1 10C6 2.500 12 1 17 1s11 1.500 16 9c-5 7.500-11 9-16 9S6 17.500 1 10z" /><path className="is-lace" d="M10 10h14M13 7.200v5.600M17 7.200v5.600M21 7.200v5.600M6 4.600v10.800M28 4.600v10.800" /></svg>;
export function Varsity(s: Shown) {
  const { bug, colors, info } = s;
  const fact = useFact(info, bug);
  const team = (x: 0 | 1) => (
    <div className={`vr-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <div className="vr-flag"><svg className="vr-sew" viewBox="0 0 330 74" preserveAspectRatio="none"><path d="M326 5L30 15c-26 4-26 40 0 44L326 69" /></svg>
        <Crest s={s} x={x} c="vr" size={38} />
        <span className="vr-id"><b>{bug.teams[x].abbr}</b><small>{bug.teams[x].record}</small></span>
        <Timeouts s={s} side={x} />
        <Ball />
      </div>
      <Score s={s} x={x} c="vr" />
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      <Big s={s} c="vr" behind={<><i className="vr-bunting" /><i className="vr-felt" /></>} />
      <div className="vr-row" aria-hidden="true">
        <Row s={s} n={6} size={24} className="vr-pins" />
        {team(1)}
        <div className="vr-shield"><svg viewBox="0 0 150 116" preserveAspectRatio="none"><path className="is-felt" d="M75 2l68 13v53c0 27-34 38-68 46C41 106 7 95 7 68V15z" /><path className="is-sew" d="M75 9l61 12v46c0 22-30 32-61 40-31-8-61-18-61-40V21z" /></svg>
          <span><b key={bug.period}>{bug.period}</b><strong>{bug.final ? "End" : <Roll text={bug.clock} />}</strong>{bug.playClock !== null && <em data-low={bug.playClockLow || undefined}>:{String(bug.playClock).padStart(2, "0")}</em>}</span>
        </div>
        {team(0)}
      </div>
      <div className="vr-ribbon" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)} aria-hidden="true"><Inline s={s} />{bug.spot && !s.inline && <small>{bug.spot}</small>}{round(s.theme) && !bug.spot && !s.inline && <small>{round(s.theme)}</small>}</div>
      <FactLine at={fact.at} open={fact.open} className="vr-tag" />
    </>
  );
}

// ---------------------------------------------------------------------------
// Gala: black lacquer and gold. Fans open, lines grow out of the middle, a curtain falls.

const Fan = ({ n = 15, className = "ga-fan" }: { n?: number; className?: string }) => <svg className={className} viewBox="-100 -100 200 100">{Array.from({ length: n }, (_, i) => { const a = (Math.PI * i) / (n - 1), [x, y] = [-Math.cos(a), -Math.sin(a)]; return <path key={i} pathLength="1" style={v({ "--i": Math.abs(i - (n - 1) / 2) })} d={`M${(x * 26).toFixed(1)} ${(y * 26).toFixed(1)}L${(x * 98).toFixed(1)} ${(y * 98).toFixed(1)}`} />; })}</svg>;
export function Gala(s: Shown) {
  const { bug, colors, info } = s;
  const fact = useFact(info, bug);
  const team = (x: 0 | 1) => (
    <div className={`ga-team ${cls(s, x)}`} style={panelVars(colors[x])}>
      <Crest s={s} x={x} c="ga" size={42} />
      <span className="ga-id"><b>{bug.teams[x].abbr}</b><small>{bug.teams[x].record}</small></span>
      <Timeouts s={s} side={x} />
      <Score s={s} x={x} c="ga" />
      <i className="ga-line" />
      <Plus s={s} side={x} />
    </div>
  );
  return (
    <>
      <Big s={s} c="ga" behind={<><i className="ga-drape" /><i className="ga-drape is-2" /><Fan n={25} className="ga-sun" /></>} />
      <div className="ga-row" aria-hidden="true">
        {team(1)}
        <div className="ga-arch">
          <Fan />
          <Row s={s} n={1} size={22} className="ga-jewel" />
          <b key={bug.period}>{bug.period}</b>
          <strong>{bug.final ? "Fin" : <Roll text={bug.clock} />}</strong>
          {bug.playClock !== null && <em data-low={bug.playClockLow || undefined}>{bug.playClock}</em>}
        </div>
        {team(0)}
      </div>
      <div className="ga-plate" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)} aria-hidden="true"><Inline s={s} />{bug.spot && !s.inline && <small>{bug.spot}</small>}</div>
      <div className="ga-foot"><FactLine at={fact.at} open={fact.open} className="ga-fact" />{!fact.open && <span className="ga-name" aria-hidden="true">{round(s.theme) ?? NETWORKS.gala.name}</span>}</div>
    </>
  );
}
