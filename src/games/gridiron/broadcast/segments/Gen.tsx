/**
 * What the tracking measured during the film. The numbers are the same everywhere; how one looks at them is not. A pen rings them, a
 * needle swings to them, they are notes on a staff or a tape measure pulled across the grass. `r` is how rare the number is, 0 to 1.
 */
import type { CSSProperties, ReactNode } from "react";
import { clockAt, type Fact, type Pace } from "../../gmTracking";
import type { Package } from "../hook/plan";
import "./gen.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const many = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));
/** What each package calls it. The stations have the league's own name for it already. */
const NAME: Partial<Record<Package, string>> = { tw: "Clip stats", sc: "Inside the play", colossus: "The Weighing", hs: "Measured by hand", college: "The band's count", zuno: "Leverage", prime: "Traces", classic: "Tale of the tape", one: "Radar", vision: "Sensors", press: "By the numbers", arcade: "Player stats", chalk: "Coach's grades", varsity: "Superlatives", gala: "The score" };
const grade = (r: number) => (r > 0.8 ? "A+" : r > 0.55 ? "A" : r > 0.32 ? "B+" : r > 0.14 ? "B" : "C");
const ART: Record<Package, (r: number, i: number) => ReactNode> = {
  tw: (r) => <span className="gn-hype">{many(12, (i) => <i key={i} data-on={i / 12 <= r || undefined} style={v({ "--k": i })} />)}</span>,
  sc: () => <span className="gn-slot"><i /></span>,
  colossus: () => <span className="gn-scale"><i /><b /><b /></span>,
  d3: () => <span className="gn-block"><i /><i /><i /></span>,
  cbs: () => <svg viewBox="0 0 120 50" preserveAspectRatio="none"><path pathLength={1} d="M14 30C6 8 60 2 92 8S116 42 66 45 8 40 20 18" /></svg>,
  fox: () => null,
  nbc: () => <svg viewBox="0 0 60 34"><path d="M5 30A25 25 0 0 1 55 30" /><path className="is-on" pathLength={1} d="M5 30A25 25 0 0 1 55 30" /></svg>,
  tnf: () => <span className="gn-orb"><i /><i /></span>,
  espn: (r) => <svg viewBox="0 0 120 34" preserveAspectRatio="none"><path pathLength={1} d={`M0 22H24L30 ${20 - 8 * r} 36 26 44 ${18 - 15 * r} 52 32 60 20H78L84 ${20 - 12 * r} 91 27 97 20H120`} /></svg>,
  nfln: (r) => <span className="gn-dots">{many(22, (i) => <i key={i} data-on={i / 22 <= r || undefined} />)}</span>,
  netflix: () => <span className="gn-bar"><i /></span>,
  yt: (r) => <svg viewBox="0 0 120 26" preserveAspectRatio="none"><path d={`M0 26L0 20C12 18 18 ${16 - 6 * r} 28 17S44 ${14 - 12 * r} 56 ${11 - 10 * r} 70 18 84 15 104 20 120 19V26z`} /></svg>,
  hs: () => <span className="gn-tape">{many(13, (i) => <i key={i}>{i % 3 === 0 ? i * 3 : ""}</i>)}</span>,
  college: (r) => <span className="gn-march">{many(16, (i) => <i key={i} data-on={i / 16 <= r || undefined} style={v({ "--k": i })} />)}</span>,
  zuno: () => <span className="gn-lever"><i /></span>,
  prime: () => <span className="gn-tube"><i /></span>,
  classic: () => <span className="gn-dial"><i /></span>,
  one: () => <span className="gn-radar"><i /><b /></span>,
  vision: (r) => <span className="gn-heat">{many(10, (i) => <i key={i} style={v({ "--h": Math.max(0.12, Math.min(1, r * 1.1 - Math.abs(i - 6) * 0.09 + ((i * 7) % 5) * 0.05)) })} />)}</span>,
  press: () => <span className="gn-ink" />,
  arcade: (r) => <span className="gn-cells">{many(10, (i) => <i key={i} data-on={i / 10 <= r || undefined} />)}</span>,
  chalk: (r) => <span className="gn-grade">{grade(r)}</span>,
  varsity: () => <span className="gn-rosette"><i /></span>,
  gala: (r) => <svg viewBox="0 0 120 34">{many(5, (i) => <path key={i} d={`M0 ${5 + i * 6}H120`} />)}{many(6, (i) => { const y = 29 - Math.round(((i + 1) / 6) * r * 4) * 6 + (i % 2) * 3; return <g key={i} style={v({ "--k": i })}><ellipse cx={12 + i * 19} cy={y} rx="4" ry="3" /><path className="is-stem" d={`M${15.6 + i * 19} ${y}V${y - 15}`} /></g>; })}</svg>,
};
/** When the film all but stops, and how long the number that is stamped on it stays, milliseconds. */
export function freezeAt(pace: Pace[]) {
  const p = pace.find((x) => x.rate < 0.1);
  if (!p) return null;
  const from = Math.round(clockAt(pace, p.from));
  return { from, long: Math.round(clockAt(pace, p.to)) - from + 500 };
}
type Stamp = { label: string; value: string; unit: string } | null;
/** When a number comes up here. The one that is stamped on the picture waits until the stamp has gone: never the same number twice at once. */
export function comesAt(f: Fact, pace: Pace[], stamp: Stamp): number {
  const at = Math.round(clockAt(pace, f.at)), z = stamp && stamp.label === f.label && stamp.value === f.value ? freezeAt(pace) : null;
  return z ? Math.max(at, z.from + z.long) : at;
}
export function GenStats({ stats, pace, stamp, pack }: { stats: Fact[]; pace: Pace[]; stamp: Stamp; pack: Package }) {
  const lead = stats.reduce<Fact | null>((a, b) => (!a || b.rare > a.rare ? b : a), null);
  // One package shows a single number as big as it can. The others show what there is, the rare one first.
  const list = pack === "fox" ? (lead ? [lead] : []) : [...stats].sort((a, b) => Number(b === lead) - Number(a === lead));
  return (
    <div className="gn" data-pack={pack} aria-hidden="true">
      {NAME[pack] && <span className="gn-name">{NAME[pack]}</span>}
      {list.map((f, i) => <div key={f.key} className={f === lead ? "is-lead" : ""} style={v({ "--r": Math.max(0.06, Math.min(1, f.rare)), "--i": i, "--at": `${comesAt(f, pace, stamp)}ms` })}>{ART[pack](Math.min(1, f.rare), i)}<b>{f.value}{f.unit && <small>{f.unit}</small>}</b><em>{f.label}</em></div>)}
    </div>
  );
}
