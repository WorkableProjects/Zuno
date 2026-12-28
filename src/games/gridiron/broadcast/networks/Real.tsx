/** The scorebugs of the stations that carry the NFL, for NFL mode. The same facts as every other bug, laid out the way each of them does it. */
import { SeasonDress } from "./Season";
import { OverAll, TdShow } from "./TdShow";
import type { ReactNode } from "react";
import { TeamLogo } from "../../screens/ui";
import { panelVars, Roll, useFact } from "../bugParts";
import { HOLIDAYS } from "../themes";
import { cls, downOf, Facts, Final, Inline, Letters, Mark, Plus, round, Timeouts, v, type Shown } from "./pieces";
import { AirBug } from "./Air";
import { isAir, type AirPack } from "../air/engine";
import { DeepBug, Wall } from "./Deep";
import { roundMark, STATIONS, type Station } from "./stations";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/graduate/latin-400.css";
import "@fontsource/doto/latin-900.css";
import "./real.css";
import "./school.css";

const Score = ({ s, x }: { s: Shown; x: 0 | 1 }) => <span className="tv-score" key={`${x}-${s.score[x]}`}><Roll text={String(s.score[x])} /></span>;
const Logo = ({ s, x, size = 46 }: { s: Shown; x: 0 | 1; size?: number }) => <span className="tv-logo"><TeamLogo team={s.teams[x]} size={size} /></span>;
const Clock = ({ s }: { s: Shown }) => (s.bug.final ? <span className="tv-clock">Final</span> : <span className="tv-clock"><Roll text={s.bug.clock} /></span>);
const Pc = ({ s, colon = false }: { s: Shown; colon?: boolean }) => <span className="tv-pc" data-low={s.bug.playClockLow || undefined}>{s.bug.playClock !== null && <>{colon ? ":" : ""}<Roll text={String(s.bug.playClock).padStart(2, "0")} /></>}</span>;
const Down = ({ s, children }: { s: Shown; children?: ReactNode }) => <span className="tv-down" data-tone={s.inline?.kind ?? (s.flag ? "flag" : undefined)}>{s.inline || s.flag ? <Inline s={s} /> : <span className="tv-dn">{children ?? downOf(s.bug)}</span>}</span>;
const Period = ({ s }: { s: Shown }) => s.bug.final ? null : <span className="tv-per" key={s.bug.period}>{s.bug.period}</span>;
const Team = ({ s, x, children, className = "" }: { s: Shown; x: 0 | 1; children: ReactNode; className?: string }) => <div className={`tv-team ${cls(s, x)} ${className}`} style={panelVars(s.colors[x])}>{children}<Plus s={s} side={x} /></div>;
const Abbr = ({ s, x, record = false }: { s: Shown; x: 0 | 1; record?: boolean }) => <span className="tv-id"><b>{s.bug.teams[x].abbr}</b>{record && <small>{s.bug.teams[x].record}</small>}</span>;

const Shield = () => (
  <svg className="tv-shield" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 1c5 4 12 5 17 3v24c0 9-9 12-17 17C12 40 3 37 3 28V4c5 2 12 1 17-3z" fill="#fff" /><path d="M20 4c5 3 10 4 14.500 3v21c0 7-7 10-14.500 14.500C12.500 38 5.500 35 5.500 28V7C10 8 15 7 20 4z" fill="#123B7A" /><path d="M5.500 18h29v10c0 7-7 10-14.500 14.500C12.500 38 5.500 35 5.500 28z" fill="#C8102E" /><path d="M9 21h3l3 6v-6h2.500v11H15l-3.500-7v7H9zM19.500 21H25v2.400h-3v2h2.600v2.300H22V32h-2.500zM27 21h2.500v8.600h3V32H27z" fill="#fff" /></svg>
);
const Fan = () => <svg className="tv-fan" viewBox="0 0 60 34" aria-hidden="true">{["#F2C230", "#EF7A1E", "#D9293B", "#7A55B5", "#2C7BD1", "#2FA85A"].map((c, i) => <path key={c} d="M30 32C24 22 24 12 30 3c6 9 6 19 0 29z" fill={c} transform={`rotate(${-65 + i * 26} 30 32)`} />)}</svg>;

const cbs = (s: Shown) => <>
  <Team s={s} x={1}><Logo s={s} x={1} size={64} /><span className="tv-sc"><Score s={s} x={1} /><Timeouts s={s} side={1} /></span></Team>
  <div className="cbs-mid"><Down s={s} /><span className="cbs-time"><Period s={s} /><i /><Clock s={s} /><Pc s={s} /></span></div>
  <Team s={s} x={0}><span className="tv-sc"><Score s={s} x={0} /><Timeouts s={s} side={0} /></span><Logo s={s} x={0} size={64} /></Team>
</>;
const fox = (s: Shown) => <>
  <Team s={s} x={1}>{s.poss === 1 && <span className="fox-tab"><Down s={s} /><Pc s={s} colon /></span>}<Logo s={s} x={1} size={104} /><span className="tv-sc"><Score s={s} x={1} /><Timeouts s={s} side={1} /></span></Team>
  <div className="fox-mid">{s.poss === null && <Down s={s} />}<span className="fox-time"><Clock s={s} /><Period s={s} /></span></div>
  <Team s={s} x={0}>{s.poss === 0 && <span className="fox-tab"><Down s={s} /><Pc s={s} colon /></span>}<span className="tv-sc"><Score s={s} x={0} /><Timeouts s={s} side={0} /></span><Logo s={s} x={0} size={104} /></Team>
</>;
const nbc = (s: Shown) => <>
  <Team s={s} x={1}><Logo s={s} x={1} size={56} /><Abbr s={s} x={1} /><Score s={s} x={1} /><Timeouts s={s} side={1} /></Team>
  <div className="nbc-hub"><Fan /><Clock s={s} /><span><Period s={s} /><Pc s={s} /></span></div>
  <Team s={s} x={0}><Score s={s} x={0} /><Abbr s={s} x={0} /><Logo s={s} x={0} size={56} /><Timeouts s={s} side={0} /></Team>
  <div className="nbc-foot" data-side={s.poss ?? undefined} style={panelVars(s.colors[s.poss ?? 0])}><i /><Down s={s} /><i /></div>
</>;
const tnf = (s: Shown) => <>
  <Team s={s} x={1}><Logo s={s} x={1} size={74} /><Abbr s={s} x={1} /><Score s={s} x={1} /><Timeouts s={s} side={1} /></Team>
  <div className="tnf-mid"><span className="tnf-net">{s.theme.id === "bowl" ? "SB" : s.theme.id === "regular" ? "TNF" : "NFL"}</span><Down s={s} /><Period s={s} /><span className="tnf-time"><Clock s={s} /><Pc s={s} /></span></div>
  <Team s={s} x={0}><Score s={s} x={0} /><Abbr s={s} x={0} /><Logo s={s} x={0} size={74} /><Timeouts s={s} side={0} /></Team>
</>;
const espn = (s: Shown) => <>
  <span className="espn-net"><b>ESPN</b>{s.theme.id === "regular" ? "MNF" : "NFL"}</span>
  <Team s={s} x={1}><Timeouts s={s} side={1} /><Logo s={s} x={1} size={104} /><Abbr s={s} x={1} /><Score s={s} x={1} /></Team>
  <Team s={s} x={0}><Score s={s} x={0} /><Abbr s={s} x={0} /><Logo s={s} x={0} size={104} /><Timeouts s={s} side={0} /></Team>
  <div className="espn-time"><Period s={s} /><Clock s={s} /><Pc s={s} /></div>
  <div className="espn-down" style={panelVars(s.colors[s.poss ?? 0])}><Down s={s} /></div>
</>;
const nfln = (s: Shown) => <>
  <span className="nfln-net"><Shield /><span>NFL<br />NETWORK</span></span>
  {([1, 0] as const).map((x) => <Team key={x} s={s} x={x}><Logo s={s} x={x} size={66} /><span className="nfln-id"><span><small>{s.bug.teams[x].record}</small> <b>{s.bug.teams[x].abbr}</b></span><Timeouts s={s} side={x} /></span><Score s={s} x={x} /></Team>)}
  <div className="nfln-time"><Period s={s} /><Clock s={s} /><Pc s={s} /></div>
  <div className="nfln-down" style={panelVars(s.colors[s.poss ?? 0])}><Down s={s} /></div>
</>;
const netflix = (s: Shown) => <>
  <div className="nx-top" style={panelVars(s.colors[s.poss ?? 0])}><i>{s.poss === 1 ? "»" : "«"}</i><Down s={s} /><i>{s.poss === 1 ? "»" : "«"}</i></div>
  <Team s={s} x={1}><Timeouts s={s} side={1} /><Logo s={s} x={1} size={64} /><Abbr s={s} x={1} record /><Score s={s} x={1} /></Team>
  <div className="nx-crown"><Pc s={s} /></div>
  <Team s={s} x={0}><Score s={s} x={0} /><Abbr s={s} x={0} record /><Logo s={s} x={0} size={64} /><Timeouts s={s} side={0} /></Team>
  <div className="nx-time"><Period s={s} /><Clock s={s} /></div>
</>;
const yt = (s: Shown) => <>
  <div className="yt-row">
    <Team s={s} x={1}><Logo s={s} x={1} size={64} /><Abbr s={s} x={1} /><Score s={s} x={1} /><Timeouts s={s} side={1} /></Team>
    <span className="yt-net"><i />YouTube</span>
    <Team s={s} x={0}><Score s={s} x={0} /><Abbr s={s} x={0} /><Logo s={s} x={0} size={64} /><Timeouts s={s} side={0} /></Team>
  </div>
  <div className="yt-foot"><span><Period s={s} /><Clock s={s} /><Pc s={s} /></span><Down s={s}>{s.poss === 1 && "◂ "}{downOf(s.bug)}{s.poss === 0 && " ▸"}</Down></div>
</>;
/** The board at the end of a high school field: everything has its painted word and its bulbs. */
const Bulbs = ({ word, children, wide }: { word: string; children: ReactNode; wide?: boolean }) => <span className={`hs-slot${wide ? " is-wide" : ""}`}><small>{word}</small><b>{children}</b></span>;
const hs = (s: Shown) => {
  const [down, togo] = /&/.test(s.bug.down) ? s.bug.down.split(" & ") : ["", ""];
  const side = (x: 0 | 1) => <Team s={s} x={x}><span className="hs-who"><small>{x === 0 ? "Home" : "Guest"}</small><b>{s.teams[x].name}</b><Timeouts s={s} side={x} /></span><Score s={s} x={x} /></Team>;
  return <>
    {side(1)}
    <div className="hs-mid">
      <div className="hs-time"><Clock s={s} /></div>
      {s.inline || s.flag || !down ? <div className="hs-news"><Down s={s} /></div> : <div className="hs-row"><Bulbs word="Down">{down.replace(/\D/g, "")}</Bulbs><Bulbs word="To go">{togo.replace(/^goal$/i, "G")}</Bulbs><Bulbs word="Qtr">{s.bug.period.replace(/[a-z]+$/i, "") || s.bug.period}</Bulbs><Bulbs word="Play"><Pc s={s} /></Bulbs></div>}
    </div>
    {side(0)}
    <span className="hs-net">Channel 8</span>
  </>;
};
/** Saturday: the crests stand up out of the bar, the school's place in the country goes before its name. */
const college = (s: Shown) => {
  const name = (x: 0 | 1) => <span className="tv-id"><b>{s.teams[x].rank ? <i>{s.teams[x].rank}</i> : null}{s.teams[x].city}</b><small>{s.teams[x].name}, {s.bug.teams[x].record}</small></span>;
  return <>
    <Team s={s} x={1}><Logo s={s} x={1} size={82} />{name(1)}<Score s={s} x={1} /><Timeouts s={s} side={1} /></Team>
    <div className="cg-mid"><Period s={s} /><Clock s={s} /><Pc s={s} colon /></div>
    <Team s={s} x={0}><Score s={s} x={0} />{name(0)}<Logo s={s} x={0} size={82} /><Timeouts s={s} side={0} /></Team>
    <div className="cg-foot" style={panelVars(s.colors[s.poss ?? 0])}><Down s={s} />{s.bug.spot && <span className="cg-spot">{s.bug.spot}</span>}</div>
  </>;
};
const d3 = (s: Shown) => <DeepBug
  wing={(x) => <Team s={s} x={x}><span className="d3-ghost"><i>{`${s.teams[x].name.toUpperCase()} `.repeat(6)}</i></span><Logo s={s} x={x} size={108} /><Abbr s={s} x={x} /><Score s={s} x={x} /><Timeouts s={s} side={x} /></Team>}
  foot={<><Down s={s} /><Period s={s} /><Clock s={s} /><Pc s={s} colon /><span className="d3-spot">{s.bug.spot && <>{s.bug.dir < 0 ? "◂ " : ""}{s.bug.spot}{s.bug.dir > 0 ? " ▸" : ""}</>}</span></>} />;
const BARS: Record<Exclude<Station, AirPack>, (s: Shown) => ReactNode> = { d3, cbs, fox, nbc, tnf, espn, nfln, netflix, yt, hs, college };

export function RealBug(s: Shown) {
  const { bug, teams, theme, info, event, e, colors } = s;
  const tv = theme.tv!, fact = useFact(info, bug), mark = roundMark(theme.id, teams[0].conf), day = HOLIDAYS.has(theme.id);
  // These three say everything inside the machine itself. Only a score takes the picture.
  if (isAir(tv)) return <>{event && e && e.size === "takeover" && !/final|flag|injury/.test(e.kind) && <TdShow theme={theme} key={event.id} e={e} team={teams[e.side]} pack={tv} colors={colors[e.side]} foe={colors[e.side ? 0 : 1].bg} take={event.id % 3} power={Math.min(1, (s.bug.teams[0].score + s.bug.teams[1].score) / 60)} ms={event.ms} />}<AirBug {...s} /></>;
  return (
    <>
      {event && e && tv === "d3" && e.size === "takeover" && e.kind !== "final" && e.kind !== "flag" && e.kind !== "injury" ? (
        <OverAll key={event.id} className="dp-hold" style={{ ...panelVars(colors[e.side]), ...v({ "--ms": `${event.ms}ms` }) }}><Wall title={e.title} team={teams[e.side]} man={e.man} /><SeasonDress theme={theme} where="td" /></OverAll>
      ) : event && e && e.size === "takeover" && e.kind !== "final" && e.kind !== "flag" && e.kind !== "injury" ? (
        <TdShow theme={theme} key={event.id} e={e} team={teams[e.side]} pack={tv === "d3" ? "cbs" : tv} colors={colors[e.side]} ms={event.ms} />
      ) : event && e && e.size !== "inline" && (
        <div className={`tv-big is-${e.size} is-${e.kind}`} data-take={event.id % 3} key={event.id} style={panelVars(colors[e.side])} aria-hidden="true">
          <span className="tv-sweep">{Array.from({ length: 6 }, (_, i) => <i key={i} style={v({ "--i": i })} />)}</span>
          {theme.id !== "regular" && <span className="tv-sn">{mark && <img src={mark} alt="" />}{day && Array.from({ length: 12 }, (_, i) => <span key={i} style={v({ "--i": i, "--x": `${(i * 61.8) % 100}%` })}><Mark theme={theme} size={34} /></span>)}{theme.id === "bowl" && Array.from({ length: 22 }, (_, i) => <b key={i} style={v({ "--i": i, "--x": `${(i * 61.8) % 100}%` })} />)}</span>}
          {e.kind === "final" ? <Final s={s} e={e} /> : <><span className="tv-ghost"><TeamLogo team={teams[e.side]} size={280} /></span><span className="tv-badge"><TeamLogo team={teams[e.side]} size={150} /></span><Letters word={e.title} /><Facts e={e} team={teams[e.side]} /></>}
        </div>
      )}
      <div className="tv-wrap" aria-hidden="true">
        {mark && <span className="tv-round"><img src={mark} alt="" />{theme.id !== "bowl" && theme.id !== "conference" && <b>{round(theme)}</b>}</span>}
        <div className={`tv-bar tv-${tv}`}>{BARS[tv as Exclude<Station, AirPack>](s)}</div>
        {day && <span className="tv-day">{Array.from({ length: 15 }, (_, i) => <Mark key={i} theme={theme} size={20} />)}</span>}
      </div>
      <div className="tv-fact" data-open={fact.open || undefined} aria-hidden="true"><span key={fact.at?.key ?? "none"} data-tone={fact.at?.tone}>{fact.at && <><b>{fact.at.tag}</b> {fact.at.text}</>}</span></div>
      <span className="gr-sr">{STATIONS[tv].name}</span>
    </>
  );
}
