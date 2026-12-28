/** Boards that stand in the stadium and not in front of it: the numbers between the two clubs' banners, a draft class over the field, and one man beside what he is rated. */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { wearOf } from "../../gmGear";
import { heightOf, weightOf } from "../../gmPhysique";
import { TeamLogo } from "../../screens/ui";
import { portraitUrl } from "../../shell/portrait";
import { panelVars } from "../bugParts";
import type { SegmentOf } from "../director";
import { LOOK } from "../hook/Hook";
import { StarStage, type Take } from "../hook/StarStage";
import { curtain } from "../../field3d/curtain";
import { NetMark } from "../networks/NetMark";
import { showOf, type Theme } from "../themes";
import type { Stage } from "./parts";
import "./stands.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const Banner = ({ s, x }: { s: Stage; x: 0 | 1 }) => <div className={`sd-flag ${x ? "is-away" : "is-home"}`} style={panelVars(s.colors[x])}><TeamLogo team={s.teams[x]} size={260} /></div>;

export function StatStand({ s, d }: { s: Stage; d: SegmentOf<"team-stats"> }) {
  return (
    <div className="sd"><div className="sd-turn">
      <Banner s={s} x={1} />
      <div className="sd-slab"><h2>{d.title}</h2>{d.rows.slice(0, 7).map((r, n) => { const [a, h] = r.lowWins ? [r.a < r.h, r.h < r.a] : [r.a > r.h, r.h > r.a]; return <div key={r.label} style={v({ "--i": n })}><b data-up={a || undefined}>{r.away}</b><span>{r.label}</span><b data-up={h || undefined}>{r.home}</b></div>; })}</div>
      <Banner s={s} x={0} />
    </div></div>
  );
}
export function DraftStand({ s, d }: { s: Stage; d: SegmentOf<"draft-class"> }) {
  const t = s.teams[d.side];
  return (
    <div className="sd is-high" style={panelVars(s.colors[d.side])}><div className="sd-turn"><div className="sd-slab is-class">
      <h2><TeamLogo team={t} size={54} />{t.name} {d.year} draft class</h2>
      <table><thead><tr><th scope="col">Round</th><th scope="col">Pick</th><th scope="col">Player</th><th scope="col">Position</th><th scope="col">School</th></tr></thead><tbody>{d.rows.map((r, n) => <tr key={r.pick} style={v({ "--i": n })}><td>{r.round}</td><td>{r.pick}</td><td>{r.name}</td><td>{r.pos}</td><td>{r.school}</td></tr>)}</tbody></table>
    </div></div></div>
  );
}
const STILL: Take[] = [{ at: 0, men: [{ who: 0, pose: "fold", x: 0, yaw: 0.12 }], from: [1.05, 4.7, 0.1, 1.04, 0], to: [1.05, 4.3, -0.06, 1.04, 0], fov: 28 }];
export function RatingStand({ s, d, theme }: { s: Stage; d: SegmentOf<"ratings">; theme: Theme }) {
  const p = s.show.c.players[d.id], t = s.teams[d.side], c = s.colors[d.side], look = LOOK[showOf(theme)], [flat, setFlat] = useState(false);
  const actor = useMemo(() => (p ? [{ man: { num: p.num, heightIn: heightOf(p), weightLb: weightOf(p) }, wear: wearOf(p), team: t, away: d.side === 1, glow: [c.bg, c.trim] as [string, string] }] : []), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  return (
    <div className="rt" style={panelVars(c)}>
      <svg className="rt-back" viewBox="-400 -225 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{[5, 4.2, 3.4, 2.6, 1.8, 1].map((k, i) => <g key={k} style={v({ "--k": k, "--i": i })}><path d={look.shape} /></g>)}</svg>
      <section>
        <h2>Player ratings</h2>
        <div className="rt-man"><span className="rt-logo"><TeamLogo team={t} size={330} /></span><b className="rt-word" style={v({ "--n": t.name.length })}>{t.name}</b>{flat ? <img src={portraitUrl(p, t.colors)} alt="" /> : <StarStage actors={actor} takes={STILL} beat={0.5} bare onNone={() => setFlat(true)} />}</div>
        <dl>{d.rows.map(([k, x], n) => <div key={k} style={v({ "--i": n })}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
        <p><b>{p.pos} #{p.num}</b> {p.first} {p.last}</p>
      </section>
    </div>
  );
}
/** A timeout: round the stadium from above, and the score on the two clubs' colors. */
export function TimeoutView({ s, d, theme }: { s: Stage; d: SegmentOf<"timeout">; theme: Theme }) {
  useEffect(() => { curtain.fly = true; return () => { curtain.fly = false; }; }, []);
  const side = (x: 0 | 1) => <span className={x ? "is-away" : "is-home"} style={panelVars(s.colors[x])}><TeamLogo team={s.teams[x]} size={90} /><b>{d.score[x]}</b></span>;
  return <div className="to">{side(1)}<div><NetMark theme={theme} /><strong>{s.teams[d.side].name} timeout, {d.left === 0 ? "none" : d.left} left</strong><small>{d.reason}</small></div>{side(0)}</div>;
}
