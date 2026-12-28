/**
 * The scorebugs of Twitch, SportsCenter and Colossus. Nothing ever floats beside them: whatever happens is said by a part of the machine
 * itself, a drawer, a placard, a carved stone. Each has an engine (../air) that says how hot the game is and how loud the booth is.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Air3D, warm3D } from "../air/Air3D";
import { WORTH } from "../air/engine";
import { TeamLogo } from "../../screens/ui";
import { driveOn, panelVars, Roll, useFact } from "../bugParts";
import { HOLIDAYS } from "../themes";
import { useAir } from "../air/useAir";
import { BEATS, beatName, beatOfBoard, beatOfEvent, familyOf, FAMILY_CUE, FLEETING, freshMemory, skyOf, stageOf, type Beat, type Family } from "../air/beats";
import { hit } from "../air/booth";
import type { AirPack } from "../air/engine";
import { cls, downOf, Mark, Plus, round, Timeouts, v, wonBy, type Shown } from "./pieces";
import { roundMark, STATIONS } from "./stations";
import "./air.css";

const many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
/** What the machine is saying: an event before a flag before the ball inside the twenty. The down is always there beside it. */
interface News { key: string; tone: string; word: ReactNode; more?: string }
function newsOf(s: Shown): News | null {
  const e = s.e;
  if (s.bug.final) return { key: "final", tone: "final", word: "Final", more: wonBy(s.bug) };
  if (e && s.event) return { key: `e${s.event.id}`, tone: e.kind, word: e.title, more: [e.how, e.detail].filter(Boolean).join(". ") || undefined };
  if (s.flag) return { key: "flag", tone: "flag", word: "Flag", more: "Waiting for the referee" };
  if (/^try/i.test(s.bug.down)) return { key: "try", tone: "try", word: "Try", more: "For the extra point" };
  return null;
}
/** One thing leaves completely before the next one comes. `at` is what is on, `out` while it is leaving. */
function useTurn<T>(key: string, value: T, ms: number): { at: T; key: string; out: boolean } {
  const [on, set] = useState({ key, at: value }), fresh = useRef({ key, value });
  fresh.current = { key, value };
  useEffect(() => { if (on.key === key) return; const id = window.setTimeout(() => set({ key: fresh.current.key, at: fresh.current.value }), ms); return () => window.clearTimeout(id); }, [key, on.key, ms]);
  return on.key === key ? { at: value, key, out: false } : { at: on.at, key: on.key, out: true };
}
const Season = ({ s }: { s: Shown }) => {
  const id = s.theme.id, mark = roundMark(id, s.teams[0].conf);
  return id === "regular" ? null : <span className="air-season" aria-hidden="true">{HOLIDAYS.has(id) ? many(9, (i) => <i key={i} style={v({ "--i": i })}><Mark theme={s.theme} size={18} /></i>) : <>{mark && <img src={mark} alt="" />}<b>{round(s.theme)}</b></>}</span>;
};
const Clock = ({ s }: { s: Shown }) => <span className="air-clock">{s.bug.final ? "Final" : <Roll text={s.bug.clock} />}</span>;
const Pc = ({ s }: { s: Shown }) => <span className="air-pc" data-low={s.bug.playClockLow || undefined}>{s.bug.playClock !== null && !s.bug.final && <>:<Roll text={String(s.bug.playClock).padStart(2, "0")} /></>}</span>;
const Score = ({ s, x }: { s: Shown; x: 0 | 1 }) => <span className="air-score" key={`${x}-${s.score[x]}`}><Roll text={String(s.score[x])} /></span>;
/** Where the drive is, 0 to 100 from the left goal line of the picture. */
const useDrive = (s: Shown) => { const d = driveOn(s.info, s.bug); return d && v({ "--from": d.from / 100, "--ball": d.ball / 100, "--gain": (d.gain ?? d.ball) / 100 }); };

/** What has built up since the show began: touchdowns by side, highlights, and the length of the hype train. It is only ever told by events that were on the screen. */
interface Tally { tds: [number, number]; best: number; train: number; burn: 0 | 1 | null; gold: 0 | 1 | null }
const NONE: Tally = { tds: [0, 0], best: 0, train: 0, burn: null, gold: null };
function useTally(s: Shown): Tally {
  const [t, set] = useState<Tally>(NONE), e = s.event?.payload;
  useEffect(() => {
    if (!e) return;
    const td = /touchdown/.test(e.kind), worth = WORTH[e.kind];
    set((x) => ({ tds: e.count?.tds ?? (td ? (e.side === 0 ? [x.tds[0] + 1, x.tds[1]] : [x.tds[0], x.tds[1] + 1]) : x.tds), best: x.best + (worth >= 0.55 && e.kind !== "final" ? 1 : 0), train: Math.min(5, x.train + (worth >= 0.35 ? worth : 0)), burn: td ? (e.side ? 0 : 1) : x.burn, gold: td ? e.side : x.gold }));
    if (!td) return;
    // It burns for as long as the scene is on, and a while after it: then stone is stone again.
    const id = window.setTimeout(() => set((x) => ({ ...x, burn: null, gold: null })), (s.event?.ms ?? 7000) + 6000);
    return () => window.clearTimeout(id);
  }, [s.event?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A game picked up again, or skipped ahead, wears what happened in it.
  const seen = s.info?.count?.tds; useEffect(() => { if (seen) set((x) => (x.tds[0] === seen[0] && x.tds[1] === seen[1] ? x : { ...x, tds: [seen[0], seen[1]] })); }, [seen?.[0], seen?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  // A train that nobody feeds loses a car every minute and a half.
  useEffect(() => { const id = window.setInterval(() => set((x) => (x.train > 0 ? { ...x, train: Math.max(0, x.train - 0.5) } : x)), 45_000); return () => window.clearInterval(id); }, []);
  return t;
}
/** The beat that is on: it waits until the event it belongs to has been read, and gives way to the next event. */
const BEAT_MS = 5200, BEAT_GAP = 9000;
function useBeat(s: Shown): Beat | null {
  const [on, set] = useState<Beat | null>(null), mem = useRef(freshMemory()), was = useRef<Shown["bug"] | null>(null), wait = useRef<Beat | null>(null), last = useRef(-1e9), e = s.event?.payload, pack = s.theme.tv as AirPack;
  useEffect(() => { if (e) { const b = beatOfEvent(e, s.bug); if (b && (!wait.current || BEATS[b.id][1] >= BEATS[wait.current.id][1])) wait.current = b; } }, [s.event?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const old = was.current, b = beatOfBoard(old, s.bug, mem.current), moved = old && (old.down !== s.bug.down || old.spot !== s.bug.spot); was.current = s.bug; if (moved) { if (wait.current && FLEETING.has(wait.current.id)) wait.current = null; set((x) => (x && FLEETING.has(x.id) ? null : x)); } if (b && (!wait.current || BEATS[b.id][1] > BEATS[wait.current.id][1])) wait.current = b; }, [s.bug.down, s.bug.spot, s.bug.period, s.bug.redZone, s.bug.twoMinute, s.bug.final, s.bug.teams[0].timeouts, s.bug.teams[1].timeouts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now(), b = wait.current;
      // Never over an event, and the small ones not in a row.
      if (!b || s.event || (BEATS[b.id][1] < 5 && now - last.current < BEAT_GAP)) return;
      wait.current = null; last.current = now; set(b); hit(pack, FAMILY_CUE[familyOf(b.id)]);
    }, 260);
    return () => window.clearInterval(id);
  }, [s.event?.id, pack]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!on) return; const id = window.setTimeout(() => set(null), BEAT_MS); return () => window.clearTimeout(id); }, [on]);
  // To look at one on the dev page: &beat=third-long
  const asked = import.meta.env.DEV && typeof location !== "undefined" ? (new URLSearchParams(location.search).get("beat") as Beat["id"] | null) : null;
  return s.event ? null : asked && BEATS[asked] ? { id: asked, text: "12 yards to go", side: 0 } : on;
}
const ICON: Record<Family, string> = { fire: "M12 2C13 7 18 9 18 15A6 6 0 0 1 6 15C6 12 8 11 9 8 10 10 11 10 12 2z", clock: "M12 3A9 9 0 1 0 12 21 9 9 0 0 0 12 3zM11 7h2v5l4 2-1 2-5-3z", wall: "M3 5h8v4H3zM13 5h8v4h-8zM7 10h10v4H7zM3 10h3v4H3zM18 10h3v4h-3zM3 15h8v4H3zM13 15h8v4h-8z", crown: "M3 18L2 7l6 4 4-7 4 7 6-4-1 11zM3 19h18v2H3z", bolt: "M14 2L5 13h6l-2 9 10-12h-6z", eye: "M1 12C5 5 19 5 23 12 19 19 5 19 1 12zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", doom: "M12 2a8 8 0 0 0-8 8c0 4 2 5 3 6v4h10v-4c1-1 3-2 3-6a8 8 0 0 0-8-8zM9 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM15 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z", star: "M12 2l3 7 7 .600-5.300 4.700L18.500 22 12 17.800 5.500 22l1.800-7.700L2 9.600 9 9z" };
/** The name of a beat, with its sign. */
const Called = ({ beat, pack }: { beat: Beat; pack: AirPack }) => <><svg className="air-sign" viewBox="0 0 24 24"><path fillRule="evenodd" d={ICON[familyOf(beat.id)]} /></svg>{beatName(beat.id, pack)}</>;
const Flames = ({ n = 7 }: { n?: number }) => <span className="air-flames">{many(n, (i) => <i key={i} style={v({ "--i": i, "--r": ((i * 37) % 23) / 23, "--n": n })} />)}</span>;

/** Twitch: a stepped block with a thick shadow down to the left. The tab, the two rows, the drawer and the annex are one piece. */
function Tw({ s, tally, beat }: { s: Shown; tally: Tally; beat: Beat | null }) {
  const news = newsOf(s), fact = useFact(s.info, s.bug), drive = useDrive(s), red = s.bug.redZone && !news;
  const say = news?.more ? { key: news.key, tone: news.tone, tag: "" as ReactNode, text: news.more } : beat ? { key: `b${beat.id}`, tone: "beat", tag: <Called beat={beat} pack="tw" /> as ReactNode, text: beat.text } : fact.open && fact.at ? { key: fact.at.key, tone: fact.at.tone ?? "fact", tag: fact.at.tag, text: fact.at.text } : null;
  const line = useTurn(say ? `${say.key}${say.text}` : "none", say, 210), row = useTurn(news ? news.key : red ? `red${s.bug.down}` : s.bug.down, news, 170);
  return (
    <div className="xtw" data-news={news?.tone} data-over={tally.train >= 4.2 || undefined}>
      <div className="xtw-train" data-on={tally.train >= 1 || undefined}><b>Hype train</b>{many(5, (i) => <i key={i} data-on={tally.train >= i + 0.7 || undefined} style={v({ "--i": i })} />)}</div>
      <div className="xtw-tab"><svg viewBox="0 0 48 52"><path d="M7 2H45V29L33 41H25L17 49V41H4V11z" fill="#0E0E10" /><path d="M11 5H42V27L34 35H25L18 42V35H11z" fill="#fff" /><path d="M21 13h4.500v11H21zM31 13h4.500v11H31z" fill="#9146FF" /></svg><b><i />Live</b></div>
      <div className="xtw-rows">
        {([1, 0] as const).map((x) => <div key={x} className={`xtw-team ${cls(s, x)}`} style={panelVars(s.colors[x])}><span className="xtw-id"><b>{s.bug.teams[x].abbr}</b><Timeouts s={s} side={x} /></span><Score s={s} x={x} /><Plus s={s} side={x} /></div>)}
      </div>
      <div className="xtw-drawer">
        <div className="xtw-time"><span key={s.bug.period}>{s.bug.final ? "" : s.bug.period}</span><Clock s={s} /><Pc s={s} /></div>
        <div className="xtw-slot"><p key={row.key} data-tone={row.at?.tone ?? (red ? "red" : undefined)} data-out={row.out || undefined}>{row.at ? <strong>{row.at.word}</strong> : <>{red && <em>Red zone</em>}<strong>{downOf(s.bug)}</strong>{!red && s.bug.spot && <small>{s.bug.spot}</small>}</>}</p></div>
        <div className="xtw-hype"><span className="xtw-bar"><i /><i /></span><span className="xtw-wave">{many(13, (i) => <i key={i} style={v({ "--k": 0.35 + 0.65 * Math.abs(Math.sin(i * 1.9 + 0.6)) })} />)}</span></div>
        {drive && !s.bug.final && <span className="xtw-field" style={drive}><i /><b /></span>}
      </div>
      <div className="xtw-annex" data-open={(!!say && !line.out) || undefined}><div>{line.at && <p key={line.key} data-tone={line.at.tone}>{line.at.tag && <b>{line.at.tag}</b>}<span>{line.at.text}</span></p>}</div></div>
      <i className="xtw-arc" /><Season s={s} />
    </div>
  );
}

/** SportsCenter: a bar of metal from edge to edge. The placard on the right turns over; the rail below says one thing at a time. */
function Sc({ s, tally, beat }: { s: Shown; tally: Tally; beat: Beat | null }) {
  const news = newsOf(s), fact = useFact(s.info, s.bug), drive = useDrive(s), red = s.bug.redZone;
  const card = useTurn(news ? news.key : s.bug.down, news, 180);
  const say = news ? { key: news.key, tone: news.tone, tag: String(news.word) as ReactNode, text: news.more ?? `${s.bug.teams[1].name} at ${s.bug.teams[0].name}` } : beat ? { key: `b${beat.id}`, tone: "beat", tag: <Called beat={beat} pack="sc" /> as ReactNode, text: beat.text } : fact.at ? { key: fact.at.key, tone: red ? "red" : fact.at.tone ?? "fact", tag: fact.at.tag, text: fact.at.text } : { key: "names", tone: red ? "red" : "fact", tag: red ? "Red zone" : "Tonight", text: `${s.bug.teams[1].city} ${s.bug.teams[1].name} at ${s.bug.teams[0].city} ${s.bug.teams[0].name}` };
  const line = useTurn(`${say.key}${say.text}`, say, 240);
  return (
    <div className="xsc" data-news={news?.tone}>
      <div className="xsc-medal"><svg viewBox="0 0 120 120"><defs><linearGradient id="xsc-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".48" stopColor="#8D95A1" /><stop offset=".52" stopColor="#4B525E" /><stop offset="1" stopColor="#E9ECF0" /></linearGradient><radialGradient id="xsc-r" cx=".5" cy=".28" r=".8"><stop offset="0" stopColor="#FF5A54" /><stop offset="1" stopColor="#A80D20" /></radialGradient></defs><circle cx="60" cy="60" r="58" fill="url(#xsc-c)" /><circle cx="60" cy="60" r="51" fill="#0D0F14" /><circle cx="60" cy="60" r="47" fill="url(#xsc-r)" />
        <g className="is-letters" fill="none" stroke="#0D0F14" strokeWidth="13" strokeLinejoin="round"><path d="M61 41H28Q17 41 17 50T28 59H48Q59 59 59 68.500T48 78H15" /><path d="M105 41H80Q66 41 66 59.500T80 78H105" /></g><g fill="none" stroke="#fff" strokeWidth="5.500" strokeLinejoin="round"><path d="M61 41H28Q17 41 17 50T28 59H48Q59 59 59 68.500T48 78H15" /><path d="M105 41H80Q66 41 66 59.500T80 78H105" /></g></svg><i />{tally.best > 0 && <span className="xsc-best" key={tally.best}><small>Highlight</small><b>{tally.best}</b></span>}</div>
      <div className="xsc-strip"><i className="xsc-glint" />
        {([1, 0] as const).map((x) => <div key={x} className={`xsc-team ${cls(s, x)}`} style={panelVars(s.colors[x])}><span className="xsc-logo"><TeamLogo team={s.teams[x]} size={46} /></span><span className="xsc-id"><b>{s.bug.teams[x].abbr}</b><Timeouts s={s} side={x} /></span><small>{s.bug.teams[x].record}</small><Score s={s} x={x} /><Plus s={s} side={x} /></div>)}
        <div className="xsc-pod"><span key={s.bug.period}>{s.bug.final ? "" : s.bug.period}</span><Clock s={s} /><Pc s={s} /></div>
        <div className="xsc-hinge"><div className="xsc-card" key={card.key} data-tone={card.at?.tone ?? (red ? "red" : undefined)} data-out={card.out || undefined}><strong>{card.at ? card.at.word : downOf(s.bug)}</strong>{s.bug.spot && !s.bug.final && <span>{s.bug.spot}</span>}</div></div>
      </div>
      <div className="xsc-rail">
        <div className="xsc-line" key={line.key} data-tone={line.at.tone} data-out={line.out || undefined}><b>{line.at.tag}</b><span>{line.at.text}</span></div>
        {drive && !s.bug.final && <span className="xsc-yards" style={drive}>{many(9, (i) => <u key={i} />)}<i /><em /><b /></span>}
        <span className="xsc-vu">{many(8, (i) => <i key={i} style={v({ "--k": i / 8 })} />)}</span>
      </div>
      <Season s={s} />
    </div>
  );
}

/** One of the two who hold it up. He raises his shield for his own points, goes to a knee for the other side's, and leans to where the game goes. */
const Giant = ({ s, x, act, tally }: { s: Shown; x: 0 | 1; act: string; tally: Tally }) => (
  <div className={`xco-giant ${x ? "" : "is-r"}`} data-act={act} data-burn={tally.burn === x || undefined} data-gold={tally.gold === x || undefined} style={panelVars(s.colors[x])}>
    <svg viewBox="0 0 150 170"><g className="is-body"><path className="is-cape" d="M44 52C22 84 20 130 12 168H112C108 128 112 90 98 54z" /><path className="is-stone" d="M42 60L58 44H86L102 60 98 110H48z" /><path className="is-dark" d="M48 110H98L104 168H80L73 132 66 168H40z" /><path className="is-lit" d="M58 44H86L80 62 73 100 64 62z" /><path className="is-stone" d="M46 108h54v11H46z" /><path className="is-trim" d="M66 106h14v15H66z" />
      <g className="is-head"><path className="is-stone" d="M57 14Q72 2 87 14L89 36 80 47H64L55 36z" /><path className="is-crest" d="M68 7L72-9 77 7z" /><path className="is-dark" d="M59 23H85V29H76L74 41H70L68 29H59z" /><path className="is-eye" d="M61 24.500h8v3h-8zM76 24.500h8v3h-8z" /></g>
      <g className="is-arm"><path className="is-stone" d="M94 56L112 66 118 92 106 97 92 76z" /><circle className="is-stone" cx="117" cy="93" r="28" /><circle className="is-field" cx="117" cy="93" r="22.500" /></g>
      <g className="is-far"><path className="is-stone" d="M48 57L31 68 25 96 36 100 50 78z" /><path className="is-dark" d="M22 40h7V168H22z" /><path className="is-trim" d="M25.500 14L34 38 25.500 46 17 38z" /></g></g></svg>
    <span className="xco-crest"><TeamLogo team={s.teams[x]} size={44} /></span>{tally.burn === x && <Flames n={6} />}<span className="xco-trophies">{many(Math.min(6, tally.tds[x]), (i) => <i key={i} style={v({ "--i": i })} />)}</span>
  </div>
);
const GEAR = `M${Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, r = i % 6 < 3 ? 98 : 84; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L")}z`;
/** One for every touchdown a side has let in. */
const SCARS = ["M30 0L44 18 36 30 58 62", "M250 0L228 22 240 34 214 62", "M120 0L132 14 118 28 140 44 132 62", "M0 40L26 34 40 48 70 40", "M280 30L244 26 226 40 196 30", "M170 62L162 44 180 30 168 12"];
const WIN = /touchdown|field-goal|point|lead|safety|final/, BLOW = /interception|fumble|sack|downs/;
function Co({ s, tally, beat }: { s: Shown; tally: Tally; beat: Beat | null }) {
  const news = newsOf(s), fact = useFact(s.info, s.bug), drive = useDrive(s), e = s.e, red = s.bug.redZone, last = /^4/.test(s.bug.period) && !s.bug.final;
  const act = (x: 0 | 1) => (s.bug.final ? (s.bug.teams[x].score >= s.bug.teams[x ? 0 : 1].score ? "raise" : "kneel") : e && WIN.test(e.kind) && !/missed|no-point/.test(e.kind) ? (e.side === x ? "raise" : "kneel") : e && BLOW.test(e.kind) ? (e.side === x ? "strike" : "reel") : red && s.poss !== null && s.poss !== x ? "brace" : s.poss === x ? "march" : "stand");
  const stone = useTurn(news ? news.key : s.bug.down, news, 200);
  const say = news?.more ? { key: news.key, tag: "" as ReactNode, text: news.more } : beat ? { key: `b${beat.id}`, tag: <Called beat={beat} pack="colossus" /> as ReactNode, text: beat.text } : fact.open && fact.at ? fact.at : { key: "field", tag: "", text: s.bug.spot ? `Ball on ${s.bug.spot}` : `${s.bug.teams[1].name} at ${s.bug.teams[0].name}` };
  const line = useTurn(`${say.key}${say.text}`, say, 220);
  return (
    <div className="xco" data-news={news?.tone} data-last={last || undefined} data-wrath={(last && Math.abs(s.bug.teams[0].score - s.bug.teams[1].score) <= 8) || undefined}>
      <Giant s={s} x={1} act={act(1)} tally={tally} />
      <div className="xco-hall">
        <div className="xco-lintel">
          {([1, 0] as const).map((x) => <div key={x} className={`xco-team ${cls(s, x)} ${x ? "" : "is-r"}`} style={panelVars(s.colors[x])}><span className="xco-id"><b>{s.bug.teams[x].abbr}</b><small>{s.bug.teams[x].record}</small></span>{tally.burn === x && <Flames n={9} />}{tally.gold === x && <i className="xco-molten" />}<svg className="xco-scars" viewBox="0 0 280 62" preserveAspectRatio="none">{SCARS.slice(0, tally.tds[x ? 0 : 1]).map((d, i) => <path key={i} pathLength={1} d={d} />)}</svg><Score s={s} x={x} /><Plus s={s} side={x} /></div>)}
        </div>
        {s.bug.twoMinute && !s.bug.final && <i className="xco-bell" />}
        <svg className="xco-gear" viewBox="-100 -100 200 200"><path d={GEAR} /><circle r="52" /></svg>
        <div className="xco-heart"><i className="is-glow" /><span className="is-fire">{many(5, (i) => <i key={i} style={v({ "--i": i })} />)}</span><div><span key={s.bug.period}>{s.bug.final ? "" : s.bug.period}</span><Clock s={s} /><Pc s={s} /></div>{many(10, (i) => <u key={i} style={v({ "--i": i })} />)}</div>
        <div className="xco-key">{([1, 0] as const).map((x) => <span key={x} className={`xco-braziers ${x ? "" : "is-r"}`}>{many(s.bug.timeoutMarks, (i) => <i key={i} data-on={i < s.bug.teams[x].timeouts || undefined} style={v({ "--i": i })}><u /></i>)}</span>)}<p key={stone.key} data-tone={stone.at?.tone ?? (red ? "red" : undefined)} data-out={stone.out || undefined}>{[...(stone.at ? String(stone.at.word) : s.bug.final ? "Final" : s.bug.down)].map((c, i) => <b key={i} style={v({ "--i": i })}>{c === " " ? "\u00a0" : c}</b>)}</p></div>
        <div className="xco-chain" style={drive ?? undefined}>{many(21, (i) => <i key={i} data-ten={i % 2 === 0 || undefined} />)}{drive && !s.bug.final && <><em /><u /><b /></>}</div>
        <div className="xco-word"><p key={line.key} data-out={line.out || undefined}>{line.at.tag && <b>{line.at.tag}</b>} {line.at.text}</p></div>
      </div>
      <Giant s={s} x={0} act={act(0)} tally={tally} />
      <Season s={s} />
    </div>
  );
}
/** What is thrown over the picture for everything that is not a touchdown (hook/air3d.ts). It lies on the field and under every control, and never over a ball that is in the air. */
function Thrown({ s, power }: { s: Shown; power: number }) {
  const here = useRef<HTMLSpanElement>(null), [stage, set] = useState<Element | null>(null), e = s.event?.payload;
  useLayoutEffect(() => set(here.current?.closest(".gd-main")?.querySelector(".gd-stage") ?? null), []);
  useEffect(() => warm3D(), []);
  const small = e?.size === "inline", on = e && s.event && !s.reduced && !/touchdown|injury/.test(e.kind) && (e.size !== "takeover" || e.kind === "final") && (!small || !!s.info);
  return <><span ref={here} hidden />{stage && on && createPortal(<Air3D key={s.event!.id} pack={s.theme.tv as AirPack} mode="hit" kind={e.kind} win={s.colors[e.side].bg} lose={s.colors[e.side ? 0 : 1].bg} power={power} />, stage)}</>;
}
export function AirBug(s: Shown) {
  const pack = s.theme.tv as AirPack, el = useRef<HTMLDivElement>(null), tally = useTally(s), power = Math.min(1, (tally.tds[0] + tally.tds[1]) / 7), beat = useBeat(s), most = Math.min(5, Math.max(...tally.tds));
  useAir(pack, el, s.bug, s.event, s.reduced, s.entering);
  return <><div className="air" data-pack={pack} data-red={s.bug.redZone || undefined} data-beat={beat ? familyOf(beat.id) : undefined} data-sky={skyOf(s.cond)} data-stage={stageOf(s.bug)} data-tds={most || undefined} ref={el} aria-hidden="true">{pack === "tw" ? <Tw s={s} tally={tally} beat={beat} /> : pack === "sc" ? <Sc s={s} tally={tally} beat={beat} /> : <Co s={s} tally={tally} beat={beat} />}<span className="air-sky">{many(12, (i) => <i key={i} style={v({ "--i": i, "--r": ((i * 37) % 23) / 23 })} />)}</span><Thrown s={s} power={power} /></div><span className="gr-sr">{STATIONS[pack].name}</span></>;
}
