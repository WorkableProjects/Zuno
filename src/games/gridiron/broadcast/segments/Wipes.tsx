/** How a station goes into a replay and out of it: the measured ones through Next Gen Stats, a touchdown through the word itself, and the rest through the club, all in the station's own shape. */
import type { CSSProperties } from "react";
import type { Team } from "../../gmTypes";
import { TeamLogo } from "../../screens/ui";
import { LOOK } from "../hook/Hook";
import { LeagueShield } from "../networks/Deep";
import { panelVars } from "../bugParts";
import type { PanelColors } from "../situation";
import { showOf, type Theme } from "../themes";
import "./wipes.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const Shape = ({ d, className }: { d: string; className?: string }) => <svg className={className} viewBox="-400 -225 800 450" preserveAspectRatio="xMidYMid slice">{[5.2, 4.5, 3.7, 2.9, 1.9].map((k, i) => <g key={k} style={v({ "--k": k, "--i": i })}><path d={d} /></g>)}</svg>;
export const NextGen = ({ small = false }: { small?: boolean }) => <span className="ng-mark" data-small={small || undefined}><LeagueShield /><b>Next Gen<i>Stats</i></b></span>;

export function ReplayWipe({ kind, theme, team, colors }: { kind: "gen" | "touchdown" | "club"; theme: Theme; team: Team; colors: PanelColors }) {
  const look = LOOK[showOf(theme)], word = "TOUCHDOWN";
  return (
    <>
      <div className="wp is-in" data-kind={kind} data-pack={showOf(theme)} style={{ ...panelVars(colors), ...v({ "--lean": `${look.lean}deg` }) }} aria-hidden="true">
        {kind === "gen" ? <><strong className="wp-gen">Gen</strong><strong className="wp-gen is-b">Stats</strong><div className="wp-grid">{["Next", "Gen", "Stats"].flatMap((w) => [0, 1, 2].map((i) => <b key={w + i}>{w}</b>))}</div></>
          : kind === "touchdown" ? <div className="wp-td">{[0, 1, 2].map((r) => <strong key={r}>{[...word].map((ch, i) => <b key={i} style={v({ "--i": i, "--r": (i * 5) % 9 })}>{ch}</b>)}</strong>)}</div>
            : <><Shape d={look.shape} /><span className="wp-logo"><TeamLogo team={team} size={320} /></span><strong className="wp-name" style={v({ "--n": team.name.length })}><small>{team.city}</small>{team.name}</strong></>}
      </div>
      <div className="wp is-out" data-kind={kind} data-pack={showOf(theme)} style={panelVars(colors)} aria-hidden="true"><Shape d={look.shape} />{kind === "gen" ? <NextGen /> : <span className="wp-logo"><TeamLogo team={team} size={320} /></span>}</div>
    </>
  );
}
