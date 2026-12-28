/** Pieces the shows and cards share. */
import type { CSSProperties, ReactNode } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import type { Show } from "../director";
import { panelVars } from "../Scorebug";
import type { PanelColors } from "../situation";
import type { PlayerRef } from "../view";

export interface Stage {
  show: Show;
  /** [home, away] */
  teams: [Team, Team];
  colors: [PanelColors, PanelColors];
  /** Keeps what is on air there for this many milliseconds from now. */
  keep?: (ms: number) => void;
}
export const i = (n: number) => ({ "--i": n }) as CSSProperties;

export function Board({ kind, title, aside, children, tone }: { kind: string; title?: ReactNode; aside?: ReactNode; children: ReactNode; tone?: "ink" | "team" }) {
  return (
    <div className={`bd bd-${kind}`} data-tone={tone}>
      {title && (
        <header className="bd-head">
          <h2>{title}</h2>
          {aside && <span>{aside}</span>}
        </header>
      )}
      <div className="bd-body">{children}</div>
    </div>
  );
}

export function LineScore({ s, scores, total, upTo }: { s: Stage; scores: [number[], number[]]; total: [number, number]; upTo?: number }) {
  const n = Math.max(scores[0].length, scores[1].length);
  return (
    <table className="bd-line">
      <thead>
        <tr><th scope="col"><span className="gr-sr">Team</span></th>{Array.from({ length: n }, (_, q) => <th key={q} scope="col">{q < 4 ? q + 1 : "OT"}</th>)}<th scope="col">Total</th></tr>
      </thead>
      <tbody>
        {([1, 0] as const).map((x) => (
          <tr key={x} style={panelVars(s.colors[x])}>
            <th scope="row"><span className="bd-team"><TeamLogo team={s.teams[x]} size={40} /><b className="is-name">{s.teams[x].name}</b><b className="is-abbr">{s.teams[x].abbr}</b></span></th>
            {Array.from({ length: n }, (_, q) => <td key={q}>{upTo !== undefined && q >= upTo ? "" : scores[x][q] ?? 0}</td>)}
            <td className="is-total">{total[x]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A player as the broadcast shows him: number on the club's colour, name, today's line. */
export function Man({ s, p, big }: { s: Stage; p: PlayerRef; big?: boolean }) {
  return (
    <span className={`man${big ? " is-big" : ""}`} style={panelVars(s.colors[p.side])}>
      <b className="man-num">{p.num}</b>
      <span className="man-id"><strong>{p.name}</strong><small>{p.pos}, {s.teams[p.side].abbr}</small></span>
      {p.line && <span className="man-line">{p.line}</span>}
    </span>
  );
}

/** Two numbers against each other on one bar, away side on the left. */
export function Versus({ s, away, home, a, h }: { s: Stage; away: ReactNode; home: ReactNode; a: number; h: number }) {
  const t = a + h;
  return (
    <span className="vs">
      <b>{away}</b>
      <span className="vs-bar">
        <i style={{ width: `${t ? (a / t) * 100 : 50}%`, background: s.colors[1].bg }} />
        <i style={{ width: `${t ? (h / t) * 100 : 50}%`, background: s.colors[0].bg }} />
      </span>
      <b>{home}</b>
    </span>
  );
}
