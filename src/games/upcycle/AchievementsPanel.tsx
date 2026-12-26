import { useEffect, useRef } from "react";
import { ACHIEVEMENTS, TIERS, TIER_LABEL, tierCount, type TrophyTier } from "./upAchievements";
import "./fx.css";

export interface AchievementsPanelProps {
  have: Record<string, number>;
  onClose: () => void;
}

const fmtDate = (ms: number) => {
  try {
    return new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "";
  }
};

export function AchievementsPanel({ have, onClose }: AchievementsPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const n = ACHIEVEMENTS.filter((a) => have[a.id] !== undefined).length;
  const got = (t: TrophyTier) => ACHIEVEMENTS.filter((a) => a.tier === t && have[a.id] !== undefined).length;
  return (
    <div className="up-modal up-ach-modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="up-modal-card up-modal-wide" role="dialog" aria-modal="true" aria-labelledby="up-ach-title">
        <div className="up-modal-head">
          <h2 id="up-ach-title">Trophies</h2>
          <span className="up-ach-count">{`${n} of ${ACHIEVEMENTS.length}`}</span>
          <button type="button" className="up-ach-close" ref={closeRef} onClick={onClose}>Close</button>
        </div>
        <ul className="up-ach-tiers" aria-label="Trophies by tier">
          {TIERS.map((t) => (
            <li key={t} className={`up-ach-tier is-${t}`}>
              <span className="up-ach-medal" aria-hidden="true" />
              {TIER_LABEL[t]} <span className="up-num">{got(t)}/{tierCount(t)}</span>
            </li>
          ))}
        </ul>
        <ul className="up-ach-list">
          {[...ACHIEVEMENTS].sort((x, y) => TIERS.indexOf(y.tier) - TIERS.indexOf(x.tier)).map((a) => {
            const at = have[a.id];
            const isGot = at !== undefined;
            const veiled = a.hidden && !isGot;
            return (
              <li key={a.id} className={`up-ach-item is-${a.tier}${isGot ? " is-got" : ""}`}>
                <span className="up-ach-tierline">
                  <span className="up-ach-medal" aria-hidden="true" />
                  {TIER_LABEL[a.tier]}{a.missable && ", missable"}
                </span>
                <strong>{veiled ? "Hidden" : a.name}</strong>
                <span>{veiled ? "Keep playing to find out." : a.description}</span>
                <small>{isGot ? `Unlocked ${fmtDate(at)}` : "Locked"}</small>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
