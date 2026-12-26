import { ACHIEVEMENTS, type AchievementDef, type ProgressMap, type Rarity } from "./achievements";

/** Achievements shown as trophies: one tier per rarity, and a level that grows with what they are worth. */
export type Tier = "platinum" | "gold" | "silver" | "bronze";
export const TIERS: readonly Tier[] = ["platinum", "gold", "silver", "bronze"];
export const TIER_LABEL: Record<Tier, string> = { platinum: "Platinum", gold: "Gold", silver: "Silver", bronze: "Bronze" };
const TIER: Record<Rarity, Tier> = { legendary: "platinum", epic: "gold", rare: "silver", common: "bronze" };
export const tierOf = (r: Rarity): Tier => TIER[r];

const POINTS: Record<Tier, number> = { platinum: 300, gold: 90, silver: 30, bronze: 15 };
/** The points each level asks for: 40, then 15 more each time. */
const need = (level: number) => 40 + (level - 1) * 15;

export interface TrophyCase {
  counts: Record<Tier, number>;
  earned: AchievementDef[];
  total: number;
  level: number;
  /** How far into the next level, 0 to 1. */
  toNext: number;
}

/** Newest first. `gameType` keeps to one game's own trophies. */
export function trophyCase(progress: ProgressMap, gameType?: string): TrophyCase {
  const all = gameType ? ACHIEVEMENTS.filter((a) => a.gameType === gameType) : ACHIEVEMENTS;
  const earned = all.filter((a) => progress[a.id]?.at).sort((a, b) => (progress[b.id]!.at ?? 0) - (progress[a.id]!.at ?? 0));
  const counts: Record<Tier, number> = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
  let points = 0;
  for (const a of earned) {
    const t = tierOf(a.rarity);
    counts[t]++;
    points += POINTS[t];
  }
  let level = 1;
  while (points >= need(level)) points -= need(level++);
  return { counts, earned, total: all.length, level, toNext: points / need(level) };
}

/** The ones nearest to being earned. */
export function closestNext(progress: ProgressMap, n: number): Array<{ def: AchievementDef; count: number }> {
  return ACHIEVEMENTS.filter((a) => !progress[a.id]?.at)
    .map((def) => ({ def, count: Math.min(def.goal, progress[def.id]?.count ?? 0) }))
    .sort((x, y) => y.count / y.def.goal - x.count / x.def.goal)
    .slice(0, n);
}
