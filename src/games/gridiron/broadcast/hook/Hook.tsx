/** The opening of the broadcast: the package, one star, the other, both of them, and the game. Every package has its own shapes, type, cuts and music; every season dresses all of them. */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { duckHook, startHook } from "../../gmHook";
import { wearOf } from "../../gmGear";
import { heightOf, weightOf } from "../../gmPhysique";
import { fullName } from "../../gmPlayers";
import type { Player } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import { panelVars } from "../bugParts";
import type { SegmentOf } from "../director";
import { drawCover } from "../fx/covers";
import { Drawn } from "../fx/Fx";
import { NET_COVER } from "../fx/network";
import { drawSeason } from "../fx/seasons";
import { HolidayBadge } from "../HolidayTrim";
import { LeagueMark } from "../marks";
import { NetMark } from "../networks/NetMark";
import { Bevel, LeagueShield, Tunnel } from "../networks/Deep";
import { NETWORKS } from "../networks/networks";
import type { Station } from "../networks/stations";
import type { Stage } from "../segments/parts";
import { HOLIDAYS, showOf, type Theme } from "../themes";
import { hookMs, barOf, beatAt, CUTS, hookLine, hookTakes, SHORT_FROM, type Package } from "./plan";
import { SeasonDress } from "../networks/Season";
import { Opening } from "./Openings";
import type { Texture } from "./wall";
import { held, StarStage, type Actor } from "./StarStage";
import "./hook.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const poly = (n: number, r = 100, turn = -90) => `M${Array.from({ length: n }, (_, i) => { const a = ((turn + (i * 360) / n) * Math.PI) / 180; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L")}z`;
const burst = (n: number, out: number, inn: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? inn : out; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L")}z`;
const ring = "M-100 0a100 100 0 1 0 200 0a100 100 0 1 0 -200 0z";
/** What a package builds its picture out of: one shape, 200 wide, nested and thrown at the viewer. `move` is how it arrives, `lean` how far the words lean. */
export const LOOK: Record<Package, { shape: string; move: "zoom" | "spin" | "slide" | "drop" | "pop" | "open"; lean: number; line?: boolean; /** What the big screen is woven of between two pictures. */ texture: Texture }> = {
  d3: { shape: "M-94 -88L0 -100 94 -88 79 72 0 100 -79 72z", move: "zoom", lean: 0, texture: "zigzag", line: true },
  cbs: { shape: ring, move: "zoom", lean: 0 , texture: "rings"},
  fox: { shape: "M-100 -62L-58 -100H100V62L58 100H-100z", move: "drop", lean: -8 , texture: "slant"},
  nbc: { shape: "M0 100C-26 40 -30 -40 -96 -62A112 112 0 0 1 96 -62C30 -40 26 40 0 100z", move: "open", lean: -6 , texture: "fans"},
  tnf: { shape: "M-60 -100H130L60 100H-130z", move: "slide", lean: -14 , texture: "slant"},
  espn: { shape: "M-130 -100H130V-44H-130zM-130 -28H130V28H-130zM-130 44H130V100H-130z", move: "slide", lean: -10 , texture: "bars"},
  nfln: { shape: "M-120 -100H120V-34H-120zM-120 -33H120V33H-120zM-120 34H120V100H-120z", move: "drop", lean: 0 , texture: "bars"},
  netflix: { shape: "M-90 -120H-40L90 120H40zM-90 -120H-52V120H-90zM52 -120H90V120H52z", move: "open", lean: 0 , texture: "ribbons"},
  yt: { shape: "M-92 -70Q-90 -92 -66 -94Q0 -100 66 -94Q90 -92 92 -70Q98 0 92 70Q90 92 66 94Q0 100 -66 94Q-90 92 -92 70Q-98 0 -92 -70z", move: "pop", lean: 0 , texture: "dots"},
  tw: { shape: "M-104 -84H84V44L44 84H-20L-52 112V84H-104z", move: "slide", lean: 0, texture: "blocks" },
  sc: { shape: "M-128 -58H-52A78 78 0 0 1 52 -58H128V58H52A78 78 0 0 1 -52 58H-128z", move: "drop", lean: 0, texture: "bars" },
  colossus: { shape: "M-112 104V-20C-112 -70 -62 -108 0 -120C62 -108 112 -70 112 -20V104H70V-10C70 -46 38 -68 0 -76C-38 -68 -70 -46 -70 -10V104z", move: "open", lean: 0, texture: "zigzag", line: true },
  hs: { shape: "M-110 -74H110V74H-110z", move: "drop", lean: 0, texture: "dots", line: true },
  college: { shape: "M-90 -96H90V20C90 66 34 88 0 104C-34 88 -90 66 -90 20z", move: "zoom", lean: 0 , texture: "stitch"},
  zuno: { shape: poly(4, 118), move: "spin", lean: -8 , texture: "zigzag"},
  prime: { shape: ring, move: "open", lean: 0, texture: "rings", line: true },
  classic: { shape: burst(12, 118, 78), move: "pop", lean: -7 , texture: "blocks"},
  one: { shape: "M-100 0A100 100 0 0 1 100 0H56A56 56 0 0 0 -56 0z", move: "spin", lean: 0 , texture: "dots"},
  vision: { shape: "M-120 -90H120V90H-120z", move: "pop", lean: 0, texture: "dots", line: true },
  press: { shape: "M-86 -116H86V116H-86z", move: "drop", lean: 0 , texture: "bars"},
  arcade: { shape: "M-60 -100H60V-80H80V-60H100V60H80V80H60V100H-60V80H-80V60H-100V-60H-80V-80H-60z", move: "pop", lean: 0 , texture: "blocks"},
  chalk: { shape: "M-96 -4C-104 -70 -40 -104 8 -98C70 -92 104 -44 97 10C92 68 40 101 -6 97C-60 93 -98 52 -93 -12", move: "spin", lean: -3, texture: "chalk", line: true },
  varsity: { shape: "M-120 -70L120 0 -120 70z", move: "slide", lean: 0 , texture: "stitch"},
  gala: { shape: `${poly(8, 112, -67.5)}${poly(8, 70, -67.5)}`, move: "open", lean: 0, texture: "fans", line: true },
};
/** The letters on the big screen, where they are not the usual ones. */
export const FACE: Partial<Record<Package, string>> = { tw: '"Unbounded Variable", sans-serif', cbs: '"Figtree Variable", sans-serif', nbc: '"Outfit Variable", sans-serif', tnf: '"Unbounded Variable", sans-serif', netflix: '"Anton", sans-serif', yt: '"Figtree Variable", sans-serif', hs: '"Graduate", serif', college: '"Anton", sans-serif', prime: '"Unbounded Variable", sans-serif', classic: '"Bungee", sans-serif', one: '"Outfit Variable", sans-serif', press: '"Abril Fatface", serif', arcade: '"Jersey 10", monospace', chalk: '"Cabin Sketch", cursive', varsity: '"Graduate", serif', gala: '"Limelight", serif' };
/** The season paints with the same hand as the station it most resembles. */
const HAND: Partial<Record<Package, Station>> = { zuno: "fox", prime: "nfln", classic: "yt", one: "cbs", vision: "espn", press: "tnf", arcade: "yt", chalk: "college", varsity: "college", gala: "nbc" };
const NAME = (t: Theme) => (t.tv ? null : NETWORKS[t.net].name);

/** The package's own shape, one inside the other, coming at you, with whatever word is behind it all. */
function Back({ theme, words, plain }: { theme: Theme; words: [string, string]; plain?: boolean }) {
  const net = showOf(theme), look = LOOK[net], hand = HAND[net] ?? (net as Station);
  return (
    <div className="hk-back" data-move={look.move} style={v({ "--lean": `${look.lean}deg` })}>
      <i className="hk-wash" /><i className="hk-grain" />
      <svg viewBox="-400 -225 800 450" preserveAspectRatio="xMidYMid slice">{[3.7, 2.7, 1.9, 1.25].map((k, i) => <g key={k} style={v({ "--i": i, "--k": k })}><path d={look.shape} data-line={look.line || i % 2 === 1 || undefined} /></g>)}</svg>
      {!plain && <><span className="hk-word" style={v({ "--n": words[0].length })}><b>{`${words[0]} `.repeat(4)}</b></span><span className="hk-word is-line" style={v({ "--n": words[1].length })}><b>{`${words[1]} `.repeat(4)}</b></span></>}
      {theme.id !== "regular" && <Drawn className="hk-season" ms={60_000} theme={theme} a="#000" b="#fff" draw={(c, s, k) => drawSeason(hand, c, k, s + 0.8, 0.85)} />}
    </div>
  );
}
const Badge = ({ theme, size }: { theme: Theme; size: number }) => (theme.tv ? <NetMark theme={theme} /> : <span className="hk-badge">{HOLIDAYS.has(theme.id) ? <HolidayBadge id={theme.id} /> : <LeagueMark size={size} ink="#F4F5F1" cut="#0A0D12" />}<b>{NAME(theme)}</b></span>);

/** How each package flies through its own shape: how far one frame is turned against the last (degrees), how the whole tube tips over on the way, and how it is stretched. */
const FLY: Record<Package, readonly [turn: number, tipX: number, tipY: number, wide: number, tall: number]> = {
  d3: [0, 0, 0, 1, 1], cbs: [17, 0, 18, 1.1, 1.1], fox: [0, 26, -10, 1.75, 0.9], nbc: [30, -14, 0, 1.15, 1.15], tnf: [-6, 0, -15, 1.7, 1], espn: [3, 12, 14, 1.8, 0.82], nfln: [45, 0, 0, 1.2, 1.2], netflix: [0, 0, 12, 1.5, 1.35], yt: [-11, 10, -16, 1.6, 0.95],
  tw: [12, 16, -16, 1.35, 1.1], sc: [0, 9, 9, 1.7, 0.9], colossus: [0, -8, 0, 1.25, 1.35], hs: [9, 0, 0, 1.2, 1], college: [0, 14, 0, 1.4, 1], zuno: [12, -10, 12, 1.4, 1], prime: [22, 0, 0, 1.2, 1.2], classic: [36, 0, 0, 1.1, 1.1], one: [0, 0, 20, 1.3, 1.3], vision: [90, 0, 0, 1.4, 1], press: [4, 0, 0, 1.5, 1.1], arcade: [45, 20, 20, 1.2, 1.2], chalk: [-8, 0, 0, 1.3, 1], varsity: [6, 10, 0, 1.4, 1], gala: [22.5, 0, 0, 1.15, 1.15],
};
/** Frames of the package's own shape, one behind another in a real space, and the two clubs along the walls. */
function Tube({ theme, words, slow = false }: { theme: Theme; words: [string, string]; /** Drifting behind the last card instead of flying. */ slow?: boolean }) {
  const net = showOf(theme), look = LOOK[net], [turn, tipX, tipY, wide, tall] = FLY[net];
  return (
    <div className="hk-tube" data-slow={slow || undefined} aria-hidden="true" style={v({ "--turn": `${turn}deg`, "--tx": `${tipX}deg`, "--ty": `${tipY}deg`, "--w": wide, "--h": tall })}><span>
      {Array.from({ length: 13 }, (_, r) => <i key={r} data-r={r % 3} style={v({ "--r": r })}><svg viewBox="-130 -130 260 260"><path d={net === "nbc" ? burst(6, 122, 50) : look.shape} /></svg></i>)}
      {words.map((w, x) => <b key={x} data-x={x}>{`${w} `.repeat(5)}</b>)}
    </span></div>
  );
}

export function Hook({ s, d, theme }: { s: Stage; d: SegmentOf<"hook">; theme: Theme }) {
  const net = showOf(theme), from = d.short ? SHORT_FROM : 0, bar = barOf(net), players = d.stars.map((id) => s.show.c.players[id]) as [Player, Player];
  const [beat, setBeat] = useState(() => beatAt(net, 0, from)), [flat, setFlat] = useState(false), [go, setGo] = useState(false);
  // For the screenshot page: `hk` with a number of seconds stops everything there.
  useEffect(() => { if (!import.meta.env.DEV) return; const stop = (e: Event) => { held.at = (e as CustomEvent<number>).detail; setBeat(beatAt(net, held.at, from)); }; window.addEventListener("hk", stop); return () => { held.at = null; window.removeEventListener("hk", stop); }; }, [net, from]);
  // Nothing starts before the two of them are standing there: not the picture, not the music, and not the time it has on air.
  useEffect(() => { const late = window.setTimeout(() => setGo(true), 8000); return () => window.clearTimeout(late); }, []);
  useEffect(() => { if (!go) return; s.keep?.(hookMs(net, from)); startHook(net, theme.id, from); return duckHook; }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!go) return;
    const all = CUTS.map((b, i) => (b > from ? window.setTimeout(() => { if (held.at === null) setBeat(i); }, (b - from) * bar * 1000) : 0));
    return () => all.forEach((x) => window.clearTimeout(x));
  }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  const actors = useMemo(() => players.map((p, x): Actor => ({ man: { num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }, wear: wearOf(p), team: s.teams[x], away: x === 1, glow: [s.colors[x].bg, s.colors[x].trim], screen: { team: s.teams[x], ink: s.teams[x].colors, shape: (typeof Path2D === "undefined" ? null : new Path2D(LOOK[net].shape)) as Path2D, texture: LOOK[net].texture, font: FACE[net] ?? "\"Saira Variable\", sans-serif", lean: LOOK[net].lean } })), []); // eslint-disable-line react-hooks/exhaustive-deps
  const takes = useMemo(() => hookTakes(net, players, from), []); // eslint-disable-line react-hooks/exhaustive-deps
  const who = beat === 1 ? 1 : beat === 2 ? 0 : null, c = panelVars(s.colors[who ?? 0]), foe = { "--oc": s.colors[1].bg, "--oc-trim": s.colors[1].trim };
  const t = who === null ? null : s.teams[who], p = who === null ? null : players[who], line = p && hookLine(p, s.show.c.seasonStats[p.id]);
  const day = d.open.date.split(",")[0], round = theme.id === "regular" ? d.open.round : theme.name;
  const deep = net === "d3";
  let front: ReactNode = null;
  if (beat === 0) front = deep ? <Tunnel day={d.day} round={theme.id === "regular" ? null : theme.name.toUpperCase()} part="tunnel" /> : <Opening pack={net as Exclude<Package, "d3">} away={s.teams[1]} home={s.teams[0]} round={round} week={d.open.round} badge={<><Badge theme={theme} size={260} /></>} dress={<SeasonDress theme={theme} where="open" />} />;
  else if (t && p && line) front = (
    <div className="hk-star">
      <span className="hk-crest" aria-hidden="true"><TeamLogo team={t} size={300} /></span>
      <div className="hk-id"><small><b>{p.num}</b> {p.pos}, {t.city} {t.name}</small><strong style={v({ "--n": p.last.length })}><i>{p.first}</i>{p.last}</strong></div>
      <dl><dt className="hk-when">{line.when}</dt>{line.stats.map(([x, label], i) => <div key={label} style={v({ "--i": i })}><dd>{x}</dd><dt>{label}</dt></div>)}</dl>
    </div>
  );
  else if (beat === 3) front = (
    <div className="hk-versus">
      {([1, 0] as const).map((x) => <div key={x} className={x ? "is-away" : "is-home"} style={panelVars(s.colors[x])}><small>{players[x].pos} {players[x].num}, {s.teams[x].name}</small><strong style={v({ "--n": players[x].last.length })}>{players[x].last}</strong></div>)}
      <span className="hk-vs" aria-hidden="true">{deep ? <LeagueShield /> : "vs"}</span>
      <dl>{d.rows.map((r, i) => <div key={r.label} style={v({ "--i": i })}><dd data-up={r.up === 1 || undefined}>{r.away}</dd><dt>{r.label}</dt><dd data-up={r.up === 0 || undefined}>{r.home}</dd></div>)}</dl>
    </div>
  );
  else front = (
    <div className="hk-game">
      {deep && <Tunnel day={d.day} round={theme.id === "regular" ? null : theme.name.toUpperCase()} part="hall" />}
      {!deep && <><span className="hk-halves" aria-hidden="true">{([1, 0] as const).map((x) => <i key={x} style={panelVars(s.colors[x])} />)}</span><Tube theme={theme} words={[s.teams[1].name, s.teams[0].name]} slow /></>}
      <div className="hk-teams">{([1, 0] as const).map((x) => <span key={x} style={panelVars(s.colors[x])} className={x ? "is-away" : "is-home"}><TeamLogo team={s.teams[x]} size={320} /><b>{s.teams[x].name}</b><small>{s.show.records[x]}</small></span>)}</div>
      {!deep && <span className="hk-mid"><Badge theme={theme} size={150} /></span>}
      <p><strong>{round}</strong><span>{day}, {d.open.stadium}</span><span>{d.open.weather}</span></p>
    </div>
  );
  return (
    <div className="hk" data-pack={net} data-season={theme.id} data-beat={beat} style={{ ...c, ...foe, ...v({ "--bar": `${bar}s` }) } as CSSProperties}>
      <Bevel />
      {!(beat === 0 || (deep && beat === 4)) && (flat || beat === 4) && <Back key={`b${beat}`} theme={theme} words={t ? [t.name, t.city] : [s.teams[1].name, s.teams[0].name]} />}
      {!flat && <StarStage actors={actors} takes={takes} beat={bar / 4} pack={net} go={go} onReady={() => setGo(true)} onNone={() => { setFlat(true); setGo(true); }} />}
      {flat && (who !== null || beat === 3) && <div className="hk-flat">{(who !== null ? [who] : [1, 0]).map((x) => <img key={x} src={portraitUrl(players[x], s.teams[x].colors)} alt="" />)}</div>}
      <i className="hk-shade" />
      {(go || import.meta.env.DEV && held.at !== null) && <div className="hk-front" key={`f${beat}`}>{front}</div>}
      {/* The package's own transition, at the speed of the music: it covers the picture exactly on the bar line. */}
      {go && CUTS.slice(1).filter((b) => b > from).map((b) => <Cut key={b} at={(b - from) * bar} theme={theme} a={s.colors[b === 1 ? 1 : 0].bg} b={s.colors[b === 3 ? 0 : 1].bg} />)}
    </div>
  );
}
const CUT = 0.62;
export function Cut({ at, theme, a, b }: { at: number; theme: Theme; a: string; b: string }) {
  const [on, setOn] = useState(false), net = showOf(theme);
  useEffect(() => { const x = window.setTimeout(() => setOn(true), (at - CUT / 2) * 1000), y = window.setTimeout(() => setOn(false), (at + CUT) * 1000); return () => { window.clearTimeout(x); window.clearTimeout(y); }; }, [at]);
  return on ? <Drawn className="hk-cut" ms={CUT * 1000} theme={theme} a={a} b={b} draw={(c, s, k) => drawCover(c, theme.wipe, s / CUT, k, net === "zuno" ? undefined : NET_COVER[net])} /> : null;
}
export const sayHook = (men: readonly [Player, Player], away: string, home: string) => `${fullName(men[1])} and the ${away} against ${fullName(men[0])} and the ${home}.`;
