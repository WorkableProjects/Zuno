import { LockKeyhole } from "lucide-react";
import { useMemo, useState } from "react";
import { TIER_LABEL, TIERS, wasGiven, type AchievementDef, type ProgressMap } from "../../lib/achievements";
import { tierNameOf, useCustomTrophies } from "../../lib/customTrophies";
import { rarityOf } from "../../lib/trophies";
import { TrophyArt } from "./TrophyArt";
import { replayTrophy } from "./TrophyNotice";
import { TrophyIcon } from "./TrophyIcon";
import { TrophyView } from "./TrophyView";

const FIRST = 12;
type Sort = "metal" | "date" | "rarity" | "closest";
const SORTS: readonly (readonly [Sort, string])[] = [["metal", "Metal"], ["date", "Newest"], ["rarity", "Rarest"], ["closest", "Closest"]];
const RARE = ["Ultra rare", "Very rare", "Rare", "Common"];

/** The list in another order. Whatever ties keeps the order of the shelf. */
export function sortTrophies(defs: readonly AchievementDef[], progress: ProgressMap, by: Sort): AchievementDef[] {
  const at = (a: AchievementDef) => progress[a.id]?.at ?? 0, near = (a: AchievementDef) => (at(a) ? -1 : Math.min(1, (progress[a.id]?.count ?? 0) / a.goal));
  const out = [...defs];
  if (by === "date") out.sort((a, b) => at(b) - at(a));
  if (by === "rarity") out.sort((a, b) => RARE.indexOf(rarityOf(a)) - RARE.indexOf(rarityOf(b)));
  if (by === "closest") out.sort((a, b) => near(b) - near(a));
  return out;
}

/**
 * Trophies as a shelf: earned ones in their metal, the others waiting in gray with how far along they are, and a warning on any that
 * can be missed. Each can be picked up. `head` puts how far you are on top, with ways to sort.
 */
export function TrophyList({ defs, progress, all = false, head = false, retired = [] }: { defs: readonly AchievementDef[]; progress: ProgressMap; /** Show every one at once. */ all?: boolean; head?: boolean; /** Not given any more, and this player has them. */ retired?: readonly AchievementDef[] }) {
  const [open, setOpen] = useState(all), [by, setBy] = useState<Sort>("metal"), [held, setHeld] = useState<AchievementDef | null>(null);
  const [bare, setBare] = useState<ReadonlySet<string>>(new Set());
  const sorted = useMemo(() => (by === "metal" ? defs : sortTrophies(defs, progress, by)), [defs, progress, by]);
  const shown = open ? sorted : sorted.slice(0, FIRST), done = defs.filter((a) => progress[a.id]?.at).length;
  const row = (a: AchievementDef, old = false) => {
    const p = progress[a.id], count = Math.min(a.goal, p?.count ?? 0), covered = a.hidden && !p?.at && !bare.has(a.id);
    return (
      <li key={a.id} data-locked={p?.at ? undefined : ""}>
        {covered ? <span className="tart is-covered" aria-hidden="true"><LockKeyhole size={22} /></span> : <TrophyArt def={a} />}
        <span>
          <strong>{covered ? "Hidden trophy" : a.label}{a.missable && !p?.at && <b className="sp-miss" title="One chance">Missable</b>}{old && <b className="sp-miss">Retired</b>}</strong>
          <small>{covered ? "Press to see what it is." : a.description}</small>
          {!p?.at && a.goal > 1 && <span className="cx-meter" role="meter" aria-label={`${a.label} progress`} aria-valuemin={0} aria-valuemax={a.goal} aria-valuenow={count}><i style={{ transform: `scaleX(${count / a.goal})` }} /></span>}
        </span>
        <em>{p?.at ? new Date(p.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : a.goal > 1 ? `${count}/${a.goal}` : TIER_LABEL[a.tier]}<i className="tl-rare">{wasGiven(p) ? "Given" : rarityOf(a)}</i></em>
        <button type="button" className="tl-pick" data-sfx="open" aria-label={covered ? "Uncover a hidden trophy" : `${a.label}. ${TIER_LABEL[a.tier]}, ${p?.at ? "earned" : "not earned yet"}. Look at it`} onClick={() => (covered ? setBare(new Set([...bare, a.id])) : setHeld(a))} />
      </li>
    );
  };
  return (
    <>
      {head && defs.length > 0 && (
        <div className="tl-head">
          <strong>{Math.round((done / defs.length) * 100)}%</strong>
          <span className="cx-meter" role="meter" aria-label="Trophies earned" aria-valuemin={0} aria-valuemax={defs.length} aria-valuenow={done}><i style={{ transform: `scaleX(${done / defs.length})` }} /></span>
          <ul className="tl-tiers">{TIERS.map((t) => <li key={t}><TrophyIcon tier={t} size={24} />{defs.filter((a) => a.tier === t && progress[a.id]?.at).length}<span className="sr-only"> {TIER_LABEL[t]}</span></li>)}</ul>
          <div className="tl-sort" role="radiogroup" aria-label="Sort by">{SORTS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={by === id} onClick={() => setBy(id)}>{label}</button>)}</div>
        </div>
      )}
      {defs.some((a) => a.missable && !progress[a.id]?.at) && <p className="sp-note">Missable trophies have one chance: per save, or per night in a party game. Miss one, and a new save or the next night is the way back to it.</p>}
      <ul className="sp-list">{shown.map((a) => row(a))}{open || defs.length <= FIRST ? retired.map((a) => row(a, true)) : null}</ul>
      {!open && defs.length > FIRST && <button type="button" className="cx-pill sp-more" onClick={() => setOpen(true)}>Show all {defs.length} trophies</button>}
      {held && <TrophyView def={held} onClose={() => setHeld(null)} />}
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
        {own.map((t) => {
          const at = progress[t.id]?.at;
          return (
            <li key={t.id} className="adt-row" data-secret={t.tier === "secret" ? "" : undefined}>
              <TrophyArt def={t} />
              <span><strong>{t.label}</strong><small>{t.description || `${tierNameOf(t)} trophy`}</small></span>
              <span className="adt-rail">
                <em>{at ? new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : t.when === "now" ? "On its way" : "Next login"}</em>
                <button type="button" className="cx-pill" data-sfx="none" aria-label={`Watch ${t.label} again`} onClick={() => replayTrophy(t)}>Watch again</button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
