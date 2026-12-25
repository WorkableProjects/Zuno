/** "Here is the offense": the eleven where they line up, over the picture of them coming on. */
import type { CSSProperties } from "react";
import { portraitUrl } from "../../shell/portrait";
import { TeamLogo } from "../../screens/ui";
import type { SegmentOf, UnitRow } from "../director";
import { panelVars } from "../bugParts";
import type { Stage } from "./parts";
import "./unit.css";

/** Column and row (0 on the line, 1 behind it) of every slot, on a field nine places wide. */
const LINE: Record<string, number> = { LT: 3, LG: 4, C: 5, RG: 6, RT: 7 };
export function spots(rows: UnitRow[]): Array<UnitRow & { col: number; row: number }> {
  const wide = [1, 9, 2];
  let w = 0, te = 0, fb = 0;
  return rows.map((r) => {
    if (LINE[r.slot]) return { ...r, col: LINE[r.slot], row: 0 };
    if (r.slot === "QB") return { ...r, col: 5, row: 1 };
    if (r.slot === "RB") return { ...r, col: 6, row: 1 };
    if (r.slot === "TE") return { ...r, col: te++ ? 2 : 8, row: 0 };
    if (r.slot === "FB") return { ...r, col: fb++ ? 7 : 4, row: 1 };
    const col = wide[w++] ?? 8;
    return { ...r, col, row: col === 2 || col === 8 ? 1 : 0 };
  });
}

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

export function UnitCard({ s, d }: { s: Stage; d: SegmentOf<"unit"> }) {
  const t = s.teams[d.side];
  const men = spots(d.rows);
  const best = men.reduce((a, b) => (b.rating > a.rating ? b : a), men[0]);
  return (
    <div className="un" style={panelVars(s.colors[d.side])}>
      <header className="un-head"><span className="un-crest"><TeamLogo team={t} size={54} /></span><span><strong>{d.title}</strong><small>{d.note}</small></span></header>
      <ol className="un-field">
        {men.map((m, i) => {
          const p = s.show.c.players[m.id];
          return (
            <li key={m.id} className={`${m === best ? "is-best" : ""}${m.slot === "QB" ? " is-qb" : ""}`} style={{ gridColumn: m.col, gridRow: m.row + 1, "--i": Math.abs(m.col - 5) + m.row, "--n": i } as CSSProperties}>
              {p && <img src={portraitUrl(p, t.colors)} alt="" width={56} height={62} />}
              <b>{m.name}</b><small>{m.slot} {m.num}</small>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
