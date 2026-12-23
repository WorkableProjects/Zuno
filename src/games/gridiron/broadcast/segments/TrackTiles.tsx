/** What field tracking measured, one tile at a time as the film shows it. The rarest number leads. */
import type { CSSProperties } from "react";
import { clockAt, type Fact, type Pace } from "../../gmTracking";

/** On a broadcast replay `pace` times the tiles; on one you scrub yourself `time` does. */
export function TrackTiles({ stats, pace, time }: { stats: Fact[]; pace?: Pace[]; time?: number }) {
  const lead = stats.reduce<Fact | null>((a, b) => (!a || b.rare > a.rare ? b : a), null);
  return (
    <div className="tk" data-scrub={time === undefined ? undefined : ""} aria-hidden={pace ? true : undefined}>
      <span className="tk-name">Field tracking</span>
      <dl>
        {stats.map((f) => (
          <div key={f.key} className={`tk-tile${f === lead && f.rare > 0.2 ? " is-lead" : ""}${time !== undefined && time < f.at ? " is-off" : ""}`} style={pace ? ({ "--at": `${Math.round(clockAt(pace, f.at))}ms`, "--rare": f.rare } as CSSProperties) : ({ "--rare": f.rare } as CSSProperties)}>
            <dt>{f.label}</dt>
            <dd><strong>{f.value}</strong>{f.unit && <span>{f.unit}</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
