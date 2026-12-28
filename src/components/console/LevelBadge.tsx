import { useId } from "react";
import { getProgress, GOD, subscribeProgress } from "../../lib/achievements";
import { useSyncExternalStore } from "react";
import type { Metal } from "../../lib/customTrophies";
import { METAL } from "./TrophyIcon";

/** The metal of a level's badge. All of Zuno's trophies together come to a little over level 40. */
export const metalAt = (level: number): Metal => (level >= 40 ? "platinum" : level >= 27 ? "gold" : level >= 14 ? "silver" : "bronze");

/**
 * The badge beside a name: a shield in the metal of the level that grows richer every five levels (a point, wings, a crown), with
 * the level on it. Whoever has the God trophy has a badge of their own.
 */
export function LevelBadge({ level, size = 44, god }: { level: number; size?: number; god?: boolean }) {
  const id = useId(), has = useSyncExternalStore(subscribeProgress, () => !!getProgress()[GOD.id]?.at, () => false), isGod = god ?? has;
  const metal = isGod ? "god" : metalAt(level), [hi, mid, lo] = METAL[metal], from = metal === "platinum" ? 40 : metal === "gold" ? 27 : metal === "silver" ? 14 : 1, rich = isGod ? 4 : Math.min(3, Math.floor((level - from) / 5));
  return (
    <svg className="lvl" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Level ${level}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={hi} /><stop offset=".5" stopColor={mid} /><stop offset="1" stopColor={lo} /></linearGradient></defs>
      {rich >= 2 && <path d="M16 22C8 18 4 20 0 24c4 0 6 2 7 5-2 0-3 0-5 1 3 5 8 7 14 6zM48 22c8-4 12-2 16 2-4 0-6 2-7 5 2 0 3 0 5 1-3 5-8 7-14 6z" fill={`url(#${id})`} />}
      {rich >= 3 && <path d="M20 12l3-9 5 5 4-8 4 8 5-5 3 9z" fill={hi} stroke={lo} strokeWidth="1.500" strokeLinejoin="round" />}
      <path d="M32 8l20 6v18c0 13-9 21-20 26C21 53 12 45 12 32V14z" fill={`url(#${id})`} stroke={lo} strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M32 13l15 4.500V32c0 10-6.500 16-15 20.500z" fill="#000" opacity=".13" />
      {rich >= 1 && <path d="M18 18l14-4 14 4" fill="none" stroke={hi} strokeWidth="2.500" strokeLinecap="round" />}
      <text x="32" y="41" textAnchor="middle" fontSize={level > 99 ? 18 : 23} fontWeight="700" fill={metal === "bronze" ? "#2f1408" : "#101622"} style={{ fontFamily: "var(--font-ui)", fontVariantNumeric: "tabular-nums" }}>{level}</text>
    </svg>
  );
}
