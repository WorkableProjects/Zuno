/** What stands over the picture while an offense comes on: its quarterback the first time, a few numbers after that. */
import type { CSSProperties } from "react";
import { portraitUrl } from "../../shell/portrait";
import { heightOf, heightText, weightOf } from "../../gmPhysique";
import { Bevel } from "../networks/Deep";
import { TeamLogo } from "../../screens/ui";
import type { SegmentOf } from "../director";
import { panelVars } from "../bugParts";
import type { Stage } from "./parts";
import "./unit.css";

/** The band they walk on over for every later drive: a few numbers, big enough to read at a glance. */
export function WalkOnCard({ s, d }: { s: Stage; d: SegmentOf<"walkon"> }) {
  return (
    <div className="un is-facts" style={panelVars(s.colors[d.side])}>
      <header className="un-head"><span className="un-crest"><TeamLogo team={s.teams[d.side]} size={54} /></span><span><strong>{d.title}</strong><small>{d.note}</small></span></header>
      <ul className="un-field">
        {d.facts.map((x, i) => <li key={i} style={{ "--i": i } as CSSProperties}><b>{x.value}</b><small>{x.label}</small></li>)}
      </ul>
    </div>
  );
}

/** The first time an offense comes out: its quarterback, beside the picture of him coming on. */
export function UnitCard({ s, d }: { s: Stage; d: SegmentOf<"unit"> }) {
  const t = s.teams[d.side], p = s.show.c.players[d.qb.id], season = d.qb.season;
  if (!p) return null;
  return (
    <div className="qb" style={panelVars(s.colors[d.side])}>
      <Bevel />
      <div className="qb-in">
        <div className="qb-pic">
          <span className="qb-ghost" aria-hidden="true">{[t.city, t.name, t.city, t.name, t.city, t.name].map((w, i) => <i key={i}>{`${w.toUpperCase()} `.repeat(5)}</i>)}</span>
          <span className="qb-mark" aria-hidden="true"><TeamLogo team={t} size={360} /></span>
          <img src={portraitUrl(p, t.colors)} alt="" />
        </div>
        <div className="qb-name"><strong>{p.first} <b>{p.last}</b></strong><small>{p.pos} {p.num}{season ? ` | ${season}` : ""}</small></div>
        <dl>{([["Age", String(p.age)], ["Height", heightText(heightOf(p))], ["Weight", `${weightOf(p)} lbs`]] as const).map(([k, x], i) => <div key={k} style={{ "--i": i } as CSSProperties}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
      </div>
    </div>
  );
}
