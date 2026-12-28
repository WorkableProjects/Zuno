/**
 * A score, over the whole picture. Every package has a scene of its own here: what is on the screen, how it moves and what it is made
 * of belong to that one alone. A chalkboard draws the route, a newspaper prints an extra, a stadium holds up cards. The facts are the same.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import type { BugEvent } from "../bugEvents";
import { Air3D } from "../air/Air3D";
import { isAir } from "../air/engine";
import { panelVars } from "../bugParts";
import { sceneBeat, type Package } from "../hook/plan";
import { SeasonDress } from "./Season";
import type { Theme } from "../themes";
import type { PanelColors } from "../situation";
import "@fontsource/anton/latin-400.css";
import "@fontsource/caveat/600.css";
import "@fontsource/graduate/latin-400.css";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/limelight/latin-400.css";
import "@fontsource/old-standard-tt/latin-700.css";
import "@fontsource/cabin-sketch/latin-700.css";
import "./tdShow.css";
import "./airshow.css";

/** The beat the last line of the Fox scene lands on. */
export const FOX_LAST = 7;
const v = (o: Record<string, string | number>) => o as CSSProperties;
const many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
interface P { word: string; first: string; last: string; line: string; facts: string[]; num: string; face: ReactNode; logo: (size: number) => ReactNode; club: string; city: string; abbr: string; /** Points on the board: not an interception or a stop. */ td: boolean; /** The world of the three guests. */ world: ReactNode }
/** A word whose letters can be moved one by one. */
const Ltr = ({ t }: { t: string }) => <>{[...t].map((c, i) => <b key={i} style={v({ "--i": i })}>{c === " " ? "\u00a0" : c}</b>)}</>;
const Facts = ({ p }: { p: P }) => <p className="tx-facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</p>;
/** Dots on a grid that spell a number, for whoever holds up cards or lights lamps. */
const DIGIT = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
function lit(num: string, x: number, y: number, w: number): boolean {
  const cols = num.length * 4 - 1, k = 2, x0 = Math.floor((w - cols * k) / 2), y0 = 1, cx = Math.floor((x - x0) / k), cy = Math.floor((y - y0) / k);
  if (x < x0 || y < y0 || cx >= cols || cy >= 5 || cx % 4 === 3) return false;
  return DIGIT[Number(num[Math.floor(cx / 4)])]?.[cy * 3 + (cx % 4)] === "1";
}

const SCENES: Record<Exclude<Package, "d3">, (p: P) => ReactNode> = {
  // Twitch: the clip of the day. His camera in a stepped window, the chat running up beside it, and the word cut in blocks.
  tw: (p) => <>
    <div className="xtw-tdbg">{many(18, (i) => <i key={i} style={v({ "--i": i, "--y": i % 9, "--r": ((i * 37) % 23) / 23 })} />)}</div>{p.world}
    <div className="xtw-cam"><span>{p.face}</span><b><i />Clipped</b><em>{p.abbr} {p.num}</em></div>
    <div className="xtw-chat">{many(14, (i) => <p key={i} style={v({ "--i": i })}><b style={v({ "--c": ["#BF94FF", "#00F593", "#FF7AB0", "#7ACBFF"][i % 4] })}>{["row_f_seat_9", "fourth_and_long", "hash_marks", "tailgate_tom", "end_zone_ed", "two_deep", "no_huddle"][i % 7]}</b> {[p.word.toUpperCase(), `${p.last}!!!`, "GG", "CLIP IT", `${p.club} let's go`, "no way", "again again again"][(i * 3) % 7]}</p>)}</div>
    <div className="xtw-tdword"><strong><Ltr t={p.word} /></strong><em>{p.first} {p.last}</em><Facts p={p} /></div>
  </>,
  // SportsCenter: the countdown. Placards turn from ten to one, and number one is him.
  sc: (p) => <>
    <div className="xsc-wall">{many(20, (i) => <i key={i} style={v({ "--x": i % 5, "--y": Math.floor(i / 5) })} />)}</div>{p.world}
    <div className="xsc-count">{[5, 4, 3, 2, 1].map((n, i) => <b key={n} style={v({ "--i": i })}>{n}</b>)}</div>
    <div className="xsc-frame">{p.face}<i /></div>
    <div className="xsc-plate"><small>{p.line}</small><strong>{p.first} {p.last}</strong><em>{p.word}</em><Facts p={p} /></div>
  </>,
  // Colossus: the wall falls and he stands in the breach, his number burning over him. Then his name is carved.
  colossus: (p) => <>
    <div className="xco-tdfire">{many(18, (i) => <i key={i} style={v({ "--i": i, "--r": ((i * 41) % 19) / 19 })} />)}</div><b className="xco-num">{p.num}</b>{p.world}
    <div className="xco-man">{p.face}</div><div className="xco-wall">{many(30, (i) => <i key={i} style={v({ "--x": i % 6, "--y": Math.floor(i / 6), "--dx": `${((i % 6) - 2.5) * 34}cqw`, "--dy": `${(Math.floor(i / 6) - 2) * 38}cqh`, "--t": `${((i * 47) % 100) - 50}deg`, "--r": ((i * 13) % 11) / 11 })} />)}</div>
    <div className="xco-carved"><em>{p.word}</em><strong><Ltr t={p.last} /></strong><Facts p={p} /></div>{many(24, (i) => <u key={i} className="xco-spark" style={v({ "--i": i, "--r": ((i * 53) % 29) / 29 })} />)}
  </>,
  // CBS: the analyst's pen draws the play that scored, then the diagram fills with the man who scored it.
  cbs: (p) => <>
    <svg className="xcb-field" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">
      {many(9, (i) => <path key={i} d={`M0 ${10 * i + 5}H160`} />)}<text x="80" y="9">{p.city}</text>
      {[[52, 62], [60, 62], [68, 62], [76, 62], [84, 62], [80, 70], [30, 62], [118, 62]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" />)}
      {[[54, 52], [64, 52], [74, 52], [84, 52], [34, 44], [114, 44], [70, 36], [96, 30]].map(([x, y], i) => <path key={i} className="is-x" d={`M${x - 2} ${y - 2}l4 4m0-4l-4 4`} />)}
      <path className="is-pen" pathLength={1} d="M80 70C78 60 96 58 104 48S108 26 92 8" /><path className="is-pen is-tip" pathLength={1} d="M86 13L91.500 7.500 97 13" /><ellipse className="is-pen is-ring" pathLength={1} cx="92" cy="9" rx="13" ry="7" />
    </svg>
    <div className="xcb-iris">{p.face}</div>
    <div className="xcb-say"><strong>{p.last}</strong><em>{p.word}</em><Facts p={p} /></div>
  </>,
  // Fox: type and nothing else. Four lines of it land on the half beats and swap colors on the beat, then one digit as tall as the screen (`--beat`, see tdShow.css).
  fox: (p) => <>
    <div className="xfx-stack">{many(4, (i) => <strong key={i} style={v({ "--i": i, "--n": p.word.length })}>{p.word}<i className="xfx-swap"><b>{p.word}</b></i></strong>)}</div>
    <div className="xfx-six"><b>{p.num}</b><span className="xfx-face">{p.face}</span><strong>{p.last}</strong><Facts p={p} /></div>
  </>,
  // NBC: neon lines burst from the middle and he lands on a billboard over the city at night.
  nbc: (p) => <>
    <div className="xnn-rays">{many(28, (i) => <i key={i} style={v({ "--i": i, "--a": `${i * 12.857}deg` })} />)}</div>
    <div className="xnn-sky">{many(22, (i) => <i key={i} style={v({ "--h": 18 + ((i * 37) % 44), "--i": i })} />)}</div>
    <div className="xnn-board"><span className="xnn-face">{p.face}</span><div><small>{p.first}</small><strong>{p.last}</strong><em>{p.line}</em></div><b className="xnn-tube"><Ltr t={p.word} /></b></div>
    <Facts p={p} />
  </>,
  // Prime Video: chevrons rush past as if down a tunnel, and scrambled letters lock into the word.
  tnf: (p) => <>
    <div className="xtf-tunnel"><svg viewBox="-100 -60 200 120">{many(12, (i) => <path key={i} style={v({ "--i": i })} d="M-92 -44H56L96 0 56 44H-92L-58 0z" />)}</svg></div>
    <div className="xtf-lock">{[...p.word].map((c, i) => <span key={i} style={v({ "--i": i })}><b>{c}</b><b>{"XTNKFVZA"[(i * 3) % 8]}</b><b>{"HMRLEWDY"[(i * 5) % 8]}</b><b>{c}</b></span>)}</div>
    <div className="xtf-man">{p.face}<div><strong>{p.last}</strong><Facts p={p} /></div></div>
  </>,
  // ESPN: slices cut at one angle, that shuffle past each other until they are him.
  espn: (p) => <>
    <div className="xes-cut">{many(7, (i) => <span key={i} style={v({ "--i": i, "--d": i % 2 ? 1 : -1 })}><i>{p.face}</i></span>)}</div>
    <div className="xes-slab"><b>{p.num}</b><strong><Ltr t={p.last} /></strong><em>{p.word}</em><Facts p={p} /></div>
  </>,
  // NFL Network: nine boxes, each with its own look at it, until the one in the middle takes over.
  nfln: (p) => <div className="xnw-boxes">
    {many(9, (i) => <div key={i} data-c={i === 4 ? "" : undefined} style={v({ "--i": i })}>{i === 4 ? <>{p.face}<strong>{p.last}</strong><em>{p.word}</em></> : i % 4 === 0 ? p.logo(120) : i === 1 ? <><small>Player</small><b>{p.line}</b></> : i === 3 ? <b className="is-num">{p.num}</b> : i === 5 ? <><small>How</small><b>{p.facts[0] ?? p.club}</b></> : i === 7 ? <><small>Drive</small><b>{p.facts[1] ?? p.city}</b></> : <span className="xnw-crop">{p.face}</span>}</div>)}
  </div>,
  // Netflix: the last shot of a film. Streams of light, black bars, and a title card.
  netflix: (p) => <>
    <div className="xnx-streams">{many(34, (i) => <i key={i} style={v({ "--i": i, "--w": 1 + ((i * 7) % 5) })} />)}</div>
    <div className="xnx-shot">{p.face}</div>
    <div className="xnx-title"><small>{p.first}</small><strong>{p.last}</strong><em>{p.word}</em><Facts p={p} /></div><i className="xnx-bar" /><i className="xnx-bar" />
  </>,
  // YouTube: the comments come in so fast that they bury the screen, with him in the player.
  yt: (p) => <>
    <div className="xyy-flood">{many(26, (i) => <span key={i} style={v({ "--i": i, "--x": (i * 37) % 88, "--s": 0.8 + ((i * 13) % 7) / 9 })}><i />{[p.word.toUpperCase(), p.last, "no way", "GO " + p.club, "he did it again", "replay that", "LETS GO", p.num, "called it", "what a play"][i % 10]}</span>)}</div>
    <div className="xyy-player"><span>{p.face}</span><b className="xyy-play" /><i className="xyy-bar" /></div>
    <div className="xyy-title"><strong>{p.first} {p.last}: {p.word.toLowerCase()}</strong><Facts p={p} /></div>
  </>,
  // Channel 8: the cheerleaders' paper, lettered by hand, and he runs through it.
  hs: (p) => <>
    <div className="xhb-man">{p.face}<strong>{p.first} {p.last}</strong><Facts p={p} /></div>
    {many(6, (i) => <div key={i} className="xhb-paper" data-p={i} style={v({ "--i": i })}><span><em>Go {p.club}</em><strong>{p.word}</strong><small>Beat everybody</small></span></div>)}
  </>,
  // Zuno Saturday: a whole stand holds up cards. They turn over row by row into his number.
  college: (p) => <>
    <div className="xcg-cards">{many(18 * 38, (i) => { const x = i % 38, y = Math.floor(i / 38); return <i key={i} data-on={lit(p.num, x, y, 38) || undefined} style={v({ "--d": y * 0.012 + (((x * 31 + y * 17) % 9) / 9) * 0.05 })} />; })}</div>
    <div className="xcg-plate"><span>{p.face}</span><strong>{p.last}</strong><em>{p.word}, {p.club}</em><Facts p={p} /></div>
  </>,
  // Zuno Sports: the big bar is a see-saw. The score lands on one end and throws the name up off the other.
  zuno: (p) => <>
    <div className="xzu-beam"><i /><b className="xzu-hit">{p.num}</b></div><i className="xzu-foot" />
    <strong className="xzu-name">{p.last}</strong><div className="xzu-man">{p.face}</div><em className="xzu-word">{p.word}</em><Facts p={p} />
  </>,
  // Zuno Prime: one ribbon of glass ties itself round him and breaks.
  prime: (p) => <>
    <svg className="xpm-ribbon" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><path pathLength={1} d="M-10 70C30 20 60 100 84 46S60 -6 48 34 120 92 170 14" /><path pathLength={1} className="is-core" d="M-10 70C30 20 60 100 84 46S60 -6 48 34 120 92 170 14" /></svg>
    <div className="xpm-face">{p.face}</div>{many(14, (i) => <i key={i} className="xpm-shard" style={v({ "--i": i, "--a": `${i * 25.700}deg` })} />)}
    <div className="xpm-say"><small>{p.word}</small><strong>{p.last}</strong><Facts p={p} /></div>
  </>,
  // Zuno Classic: 1994. Chrome letters fly in from far away over a grid, and a star goes off.
  classic: (p) => <>
    <div className="xcl-grid" /><div className="xcl-chrome">{[...p.word].map((c, i) => <b key={i} style={v({ "--i": i, "--n": p.word.length })}>{c}</b>)}</div><i className="xcl-star" />
    <div className="xcl-frame">{p.face}</div><div className="xcl-name"><strong>{p.first} {p.last}</strong><Facts p={p} /></div>
  </>,
  // Zuno One: the clock face opens like a shutter and he is behind it.
  one: (p) => <>
    <div className="xon-dial">{many(60, (i) => <i key={i} data-h={i % 5 === 0 ? "" : undefined} style={v({ "--a": `${i * 6}deg` })} />)}<span className="xon-in">{p.face}</span>{many(8, (i) => <b key={i} className="xon-blade" style={v({ "--a": `${i * 45}deg` })} />)}<u className="xon-hand" /><u className="xon-hand is-min" /></div>
    <div className="xon-wing"><strong>{p.last}</strong></div><div className="xon-wing is-r"><em>{p.word}</em><Facts p={p} /></div>
  </>,
  // Zuno Vision: nothing but lamps. The word runs across the board and the number burns itself in.
  vision: (p) => <>
    <div className="xvs-run"><strong>{`${p.word} `.repeat(4)}</strong></div>
    <div className="xvs-face">{p.face}</div><div className="xvs-num"><b>{p.num}</b><strong>{p.last}</strong><em>{p.club}</em></div><div className="xvs-run is-low"><strong>{`${p.facts.join("   ") || p.city}   `.repeat(3)}</strong></div><i className="xvs-lamps" />
  </>,
  // Zuno Press: an extra. The front page comes spinning out of the press and the photograph is still wet.
  press: (p) => <div className="xps-page">
    <header><small>Extra</small><b>The {p.city} Press</b><small>Late edition</small></header>
    <strong>{p.td ? `${p.last} scores for ${p.club}` : `${p.word}! ${p.last}`}</strong>
    <div><figure>{p.face}<figcaption>{p.first} {p.last}, {p.line.toLowerCase()}</figcaption></figure><section>{p.facts.map((f) => <h4 key={f}>{f}</h4>)}{many(3, (k) => <p key={k}>{many(7, (i) => <i key={i} style={v({ "--w": 100 - ((i * 29 + k * 13) % 34) })} />)}</p>)}</section></div>
  </div>,
  // Zuno Arcade: player one wins the round, and the points are counted in.
  arcade: (p) => <>
    <div className="xac-floor" /><div className="xac-bars"><i /><i /></div>
    <div className="xac-hero">{p.face}</div><div className="xac-win"><small>{p.abbr} {p.td ? "scores" : "has it"}</small><strong><Ltr t={p.word} /></strong></div>
    <div className="xac-tally"><span>{p.last} <b>no. {p.num}</b></span>{p.facts.map((f) => <span key={f}>{f}</span>)}{p.td && <span className="is-plus">+6</span>}</div>{many(12, (i) => <u key={i} className="xac-coin" style={v({ "--i": i })} />)}
  </>,
  // Zuno Chalk: somebody draws the last route all the way into the end zone, and the dust flies.
  chalk: (p) => <>
    <svg className="xck-board" viewBox="0 0 160 90"><path className="is-line" d="M8 22H152M8 24H152" />{many(14, (i) => <path key={i} className="is-line" d={`M${12 + i * 11} 20L${18 + i * 11} 6`} />)}<path pathLength={1} className="is-run" d="M30 80C36 60 60 78 66 58S50 40 74 34 96 30 104 13" /><path pathLength={1} className="is-run is-x" d="M99 8l10 10m0-10l-10 10" /><circle className="is-run is-o" pathLength={1} cx="30" cy="81" r="3.500" /></svg>
    <strong className="xck-word">{p.word}</strong><div className="xck-face">{p.face}</div><div className="xck-name"><strong>{p.last}</strong><Facts p={p} /></div>{many(18, (i) => <i key={i} className="xck-dust" style={v({ "--i": i, "--a": `${i * 20}deg` })} />)}
  </>,
  // Zuno Varsity: a letter is sewn onto a jacket, stitch by stitch.
  varsity: (p) => <>
    <div className="xvr-wool" /><div className="xvr-patch"><span>{p.club[0]}</span><svg viewBox="0 0 100 100"><path pathLength={1} d="M12 10H88V90H12z" /><path className="is-dash" d="M12 10H88V90H12z" /></svg><b className="xvr-needle" /></div>
    <div className="xvr-face">{p.face}</div><div className="xvr-name"><strong>{p.last}</strong></div><div className="xvr-year"><em>{p.word}</em><Facts p={p} /></div>
  </>,
  // Zuno Gala: the curtain goes up, the light finds him, and the envelope is opened.
  gala: (p) => <>
    <div className="xga-stage"><i className="xga-light" /><i className="xga-light is-r" />{p.face}</div>
    <div className="xga-card"><small>And {p.td ? "the points go" : "the moment goes"} to</small><strong>{p.first} {p.last}</strong><Facts p={p} /></div>{many(2, (i) => <div key={i} className="xga-curtain" data-r={i ? "" : undefined} />)}<b className="xga-flap" />
  </>,
};

export const SCENE_IDS = Object.keys(SCENES) as Array<Exclude<Package, "d3">>;
/** Puts a scene over the whole game. */
export function OverAll({ children, className, style }: { children: ReactNode; className: string; style: CSSProperties }) {
  const here = useRef<HTMLSpanElement>(null), [stage, set] = useState<Element | null>(null);
  useLayoutEffect(() => set(here.current?.ownerDocument.querySelector(".gd-main") ?? here.current?.parentElement ?? null), []);
  return <><span ref={here} hidden />{stage && createPortal(<div className={`${className} is-overall`} style={style} aria-hidden="true">{children}</div>, stage)}</>;
}
/** The one thing that lies over everything, the scorebug and the ticker too: it goes away and comes back with the new score. Only the controls stay above it. */
export function TdShow({ e, team, pack, colors, ms, theme, foe = "#3A2F26", take = 0, power = 0 }: { /** The other side's color. */ foe?: string; take?: number; power?: number; theme: Theme; e: BugEvent; team: Team; pack: Exclude<Package, "d3">; colors: PanelColors; ms: number }) {
  const here = useRef<HTMLSpanElement>(null), [stage, set] = useState<Element | null>(null);
  useLayoutEffect(() => set(here.current?.ownerDocument.querySelector(".gd-main") ?? here.current?.parentElement ?? null), []);
  const man = e.man, facts = [e.how, e.detail].filter((x): x is string => !!x);
  const p: P = {
    word: e.title, first: man?.first ?? team.city, last: man?.last ?? team.name, line: man ? `${man.pos} ${man.num}, ${team.name}` : team.name, facts, num: String(man?.num ?? 6), club: team.name, city: team.city, abbr: team.abbr,
    face: man ? <img src={portraitUrl(man, team.colors)} alt="" /> : <TeamLogo team={team} size={420} />, world: isAir(pack) ? <Air3D pack={pack} mode="score" win={colors.bg} lose={foe} take={take} power={power} /> : null, td: /touchdown|six|safety/i.test(`${e.kind} ${e.title}`), logo: (size) => <TeamLogo team={team} size={size} />,
  };
  return <><span ref={here} className="gr-sr">{[e.title, ...facts].join(". ")}</span>{stage && createPortal(<div className="tx" data-pack={pack} aria-hidden="true" style={{ ...panelVars(colors), ...v({ "--ms": `${ms}ms`, ...(pack === "fox" ? { "--beat": `${sceneBeat(pack, ms, FOX_LAST)}ms` } : {}), "--n": p.last.length, "--w": p.word.length, "--low": "0px" }) }}>{SCENES[pack](p)}<SeasonDress theme={theme} where="td" /></div>, stage)}</>;
}
