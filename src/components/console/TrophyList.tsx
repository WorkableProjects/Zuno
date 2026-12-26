import { useState } from "react";
import { TIER_LABEL, type AchievementDef, type ProgressMap } from "../../lib/achievements";
import { TrophyIcon } from "./TrophyIcon";

const FIRST = 12;

/** Trophies as a shelf: earned ones in their metal, the others waiting in gray with how far along they are, and a warning on any that a save can miss. */
export function TrophyList({ defs, progress, all = false }: { defs: readonly AchievementDef[]; progress: ProgressMap; /** Show every one at once. */ all?: boolean }) {
  const [open, setOpen] = useState(all);
  const shown = open ? defs : defs.slice(0, FIRST);
  return (
    <>
      {defs.some((a) => a.missable && !progress[a.id]?.at) && <p className="sp-note">Missable trophies have one chance per save. Miss one, and a new save is the way back to it.</p>}
      <ul className="sp-list">
        {shown.map((a) => {
          const p = progress[a.id], count = Math.min(a.goal, p?.count ?? 0), covered = a.hidden && !p?.at;
          return (
            <li key={a.id} data-locked={p?.at ? undefined : ""}>
              <TrophyIcon tier={a.tier} size={44} />
              <span>
                <strong>{covered ? "Hidden trophy" : a.label}{a.missable && !p?.at && <b className="sp-miss" title="One chance per save">Missable</b>}</strong>
                <small>{covered ? "Keep playing to find out." : a.description}</small>
                {!p?.at && a.goal > 1 && <span className="cx-meter" role="meter" aria-label={`${a.label} progress`} aria-valuemin={0} aria-valuemax={a.goal} aria-valuenow={count}><i style={{ transform: `scaleX(${count / a.goal})` }} /></span>}
              </span>
              <em>{p?.at ? new Date(p.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : a.goal > 1 ? `${count}/${a.goal}` : TIER_LABEL[a.tier]}</em>
            </li>
          );
        })}
      </ul>
      {!open && defs.length > FIRST && <button type="button" className="cx-pill sp-more" onClick={() => setOpen(true)}>Show all {defs.length} trophies</button>}
    </>
  );
}
