import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { TIER_LABEL, type AchievementDef, type ProgressMap } from "../../lib/achievements";
import { useCustomTrophies } from "../../lib/customTrophies";
import { TrophyArt } from "./TrophyArt";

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
              {covered ? <span className="tart is-covered" aria-hidden="true"><LockKeyhole size={22} /></span> : <TrophyArt def={a} />}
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

/** Trophies the admin made for this player. Nothing at all, not even the heading, for anybody who has none. */
export function AdminTrophies({ progress, className }: { progress: ProgressMap; className?: string }) {
  const own = useCustomTrophies();
  if (!own.length) return null;
  return (
    <section className={className} aria-labelledby="admin-trophies">
      <h2 id="admin-trophies" className={className ? "st-card-title" : undefined}>Admin given trophies <small>{own.length}</small></h2>
      <ul className="sp-list">
        {own.map((t) => (
          <li key={t.id} data-secret={t.tier === "secret" ? "" : undefined}>
            <TrophyArt def={t} />
            <span><strong>{t.label}</strong><small>{t.description || (t.tier === "secret" ? "Secret trophy" : `${TIER_LABEL[t.tier]} trophy`)}</small></span>
            <em>{new Date(progress[t.id]!.at!).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</em>
          </li>
        ))}
      </ul>
    </section>
  );
}
