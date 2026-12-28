/**
 * The first bar of a broadcast: how the package says its own name. An eye opens, a coin drops, a film counts down, the lamps of a stadium
 * come on. Every one of them is over exactly when the bar is, because the next picture is cut on the beat. 3D has its tunnel.
 */
import type { CSSProperties, ReactNode } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { Package } from "./plan";
import "./openings.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
interface P { away: Team; home: Team; round: string; badge: ReactNode; week: string; /** A holiday or a round, on top of it all. */ dress?: ReactNode }
const Logo = ({ t }: { t: Team }) => <TeamLogo team={t} size={400} />;
const Two = ({ p }: { p: P }) => <p className="op-two"><b>{p.away.name}</b><i>at</i><b>{p.home.name}</b></p>;
const Ident = ({ p }: { p: P }) => <div className="op-ident">{p.badge}<strong>{p.round}</strong></div>;

const OPEN: Record<Exclude<Package, "d3">, (p: P) => ReactNode> = {
  // The lids part. In the iris are the two of them.
  cbs: (p) => <><div className="op-eye"><span><Logo t={p.away} /></span><span><Logo t={p.home} /></span>{many(24, (i) => <i key={i} style={v({ "--a": `${i * 15}deg` })} />)}</div><i className="op-lid" /><i className="op-lid is-low" /><Ident p={p} /></>,
  // Somebody very heavy walks in: every word is a footstep and the picture jumps.
  fox: (p) => <div className="op-steps">{[p.away.name, "at", p.home.name].map((w, i) => <strong key={w + i} style={v({ "--i": i, "--n": w.length })}>{w}</strong>)}<Ident p={p} /></div>,
  // A stage at night. The lights come up, then the sign.
  nbc: (p) => <><div className="op-beams">{many(9, (i) => <i key={i} style={v({ "--i": i, "--a": `${(i - 4) * 13}deg` })} />)}</div><div className="op-floor" /><strong className="op-sign">{p.away.name}<br />{p.home.name}</strong><Ident p={p} /></>,
  // Letters from everywhere run into each other and lock.
  tnf: (p) => <><div className="op-crash">{[...`${p.away.abbr} ${p.home.abbr}`].map((c, i) => <b key={i} style={v({ "--x": ((i * 61) % 9) - 4, "--y": ((i * 37) % 7) - 3, "--t": ((i * 53) % 11) - 5 })}>{c}</b>)}</div><Ident p={p} /></>,
  // Over the roofs of the town, and down into the ground.
  espn: (p) => <><div className="op-town"><span>{many(48, (i) => <i key={i} style={v({ "--x": i % 8, "--y": Math.floor(i / 8), "--h": 4 + ((i * 41) % 13) })} />)}<em /></span></div><Ident p={p} /></>,
  // Film leader: three, two, one.
  nfln: (p) => <><div className="op-leader">{[3, 2, 1].map((n, i) => <b key={n} style={v({ "--i": i })}>{n}</b>)}<i /></div><div className="op-frames">{many(6, (i) => <span key={i}><Logo t={i % 2 ? p.home : p.away} /></span>)}</div><Ident p={p} /></>,
  // Black. Then what it is called.
  netflix: (p) => <><div className="op-cold"><small>{p.week}</small><strong>{p.away.name}</strong><strong>{p.home.name}</strong></div><i className="op-ray" /><Ident p={p} /></>,
  // Five telephones held upright become one picture held flat.
  yt: (p) => <><div className="op-phones">{many(5, (i) => <span key={i} style={v({ "--i": i, "--c": (i % 2 ? p.home : p.away).colors[i > 2 ? 1 : 0] })}><Logo t={i % 2 ? p.home : p.away} /></span>)}</div><Ident p={p} /></>,
  // The stream goes live: a window of blocks builds itself, two cameras come on, the counter runs.
  tw: (p) => <><div className="xtw-op">{many(24, (i) => <i key={i} style={v({ "--x": i % 6, "--y": Math.floor(i / 6), "--i": (i * 7) % 24 })} />)}</div><div className="xtw-cams">{[p.away, p.home].map((t, i) => <span key={i} style={v({ "--i": i, "--c": t.colors[0] })}><Logo t={t} /><b>{t.name}</b></span>)}</div><strong className="xtw-live"><i />Live</strong><Ident p={p} /></>,
  // The medallion spins up out of the dark and the bars lock on to it.
  sc: (p) => <><div className="xsc-op">{many(5, (i) => <i key={i} style={v({ "--i": i })} />)}</div><div className="xsc-coin"><b>SC</b></div><div className="xsc-names"><b style={v({ "--c": p.away.colors[0] })}>{p.away.name}</b><b style={v({ "--c": p.home.colors[0] })}>{p.home.name}</b></div><Ident p={p} /></>,
  // The Gathering: the doors of the hall, the two banners, and the fire behind them.
  colossus: (p) => <><div className="xco-fire">{many(16, (i) => <i key={i} style={v({ "--i": i, "--r": ((i * 37) % 23) / 23 })} />)}</div><div className="xco-banners">{[p.away, p.home].map((t, i) => <span key={i} style={v({ "--i": i, "--c": t.colors[0], "--d": t.colors[1] })}><Logo t={t} /></span>)}</div><div className="xco-doors">{many(2, (i) => <span key={i} data-r={i ? "" : undefined}>{many(12, (k) => <i key={k} />)}<b /></span>)}</div>{many(18, (i) => <u key={i} className="xco-spark" style={v({ "--i": i, "--r": ((i * 53) % 29) / 29 })} />)}<Ident p={p} /></>,
  // Marker on poster board, on the wall of the gym.
  hs: (p) => <><div className="op-gym" /><div className="op-poster"><em>Tonight</em><strong>{p.away.name}</strong><i>at</i><strong>{p.home.name}</strong><b /></div><Ident p={p} /></>,
  // The drums come first.
  college: (p) => <><div className="op-band">{many(30, (i) => <i key={i} style={v({ "--x": i % 10, "--y": Math.floor(i / 10) })} />)}</div><Two p={p} /><Ident p={p} /></>,
  // The bar comes down like a tree and the badge jumps up where it stood.
  zuno: (p) => <><div className="op-tree"><b>{p.away.name}</b><b>{p.home.name}</b></div><Ident p={p} /></>,
  // A thread of light finds its way through all of it.
  prime: (p) => <><svg className="op-thread" viewBox="0 0 160 90" preserveAspectRatio="none">{many(5, (i) => <path key={i} pathLength={1} style={v({ "--i": i })} d={`M-5 ${20 + i * 9}C40 ${90 - i * 16} 60 ${i * 14} 90 ${46 + i * 3}S130 ${80 - i * 12} 166 ${24 + i * 10}`} />)}</svg><Two p={p} /><Ident p={p} /></>,
  // A chrome ball down a grid into the sun.
  classic: (p) => <><div className="op-sun" /><div className="op-grid" /><div className="op-ball"><i /></div><Ident p={p} /></>,
  // Backwards through the week to where it starts.
  one: (p) => <><div className="op-clock">{many(12, (i) => <i key={i} style={v({ "--a": `${i * 30}deg` })} />)}<b /><b /></div><div className="op-days">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => <span key={d} style={v({ "--i": i })}>{d}</span>)}</div><Ident p={p} /></>,
  // Bank after bank.
  vision: (p) => <><div className="op-banks">{many(6, (i) => <span key={i} style={v({ "--i": i })}>{many(15, (k) => <i key={k} />)}</span>)}</div><Two p={p} /><Ident p={p} /></>,
  // The presses roll.
  press: (p) => <><div className="op-press">{many(3, (i) => <span key={i} style={v({ "--i": i })}>{many(4, (k) => <b key={k}>{k % 2 ? p.home.name : p.away.name}<i /></b>)}</span>)}</div><Ident p={p} /></>,
  // One more credit.
  arcade: (p) => <><strong className="op-insert">Insert coin</strong><i className="op-coin" /><i className="op-slot" /><p className="op-ready"><b>{p.away.abbr}</b><i>VS</i><b>{p.home.abbr}</b></p><Ident p={p} /></>,
  // Eleven and eleven, until they stand right.
  chalk: (p) => <><svg className="op-xo" viewBox="0 0 160 90">{many(22, (i) => { const o = i < 11, x = 30 + (i % 11) * 10, y = o ? 52 + (i % 3) * 5 : 38 - (i % 3) * 5; return <path key={i} style={v({ "--i": i, "--x": `${((i * 47) % 60) - 30}px`, "--y": `${((i * 31) % 50) - 25}px` })} d={o ? `M${x - 3} ${y}a3 3 0 1 0 6 0a3 3 0 1 0-6 0` : `M${x - 3} ${y - 3}l6 6m0-6l-6 6`} />; })}</svg><Two p={p} /><Ident p={p} /></>,
  // Letters on a jacket, one stitch after another.
  varsity: (p) => <><div className="op-wool" /><div className="op-letters">{[p.away.name[0], p.home.name[0]].map((c, i) => <span key={i} style={v({ "--i": i })}>{c}<svg viewBox="0 0 100 100"><path pathLength={1} d="M8 8H92V92H8z" /></svg></span>)}</div><Two p={p} /><Ident p={p} /></>,
  // The carpet rolls out between the lights.
  gala: (p) => <><div className="op-doors"><i /><i /></div><div className="op-carpet" />{many(8, (i) => <u key={i} className="op-flash" style={v({ "--i": i })} />)}<Two p={p} /><Ident p={p} /></>,
};
export function Opening({ pack, ...p }: P & { pack: Exclude<Package, "d3"> }) {
  return <div className="op" data-pack={pack} style={v({ "--ac": p.away.colors[0], "--hc": p.home.colors[0], "--at": p.away.colors[1], "--ht": p.home.colors[1] })}>{OPEN[pack](p)}{p.dress}</div>;
}
