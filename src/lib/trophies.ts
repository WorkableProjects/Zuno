import { ACHIEVEMENTS, RETIRED, TIERS, type AchievementDef, type ProgressMap, type Tier } from "./achievements";

/** The trophy shelf in numbers: how many of each metal, and a level that grows with what they are worth. */
export { TIERS, TIER_LABEL, type Tier } from "./achievements";

const POINTS: Record<Tier, number> = { god: 3000, platinum: 300, gold: 90, silver: 30, bronze: 15 };
/** What one trophy is worth. The hardest golds count twice. */
export const pointsOf = (a: Pick<AchievementDef, "tier" | "hard">) => POINTS[a.tier] * (a.hard ? 2 : 1);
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
  // The retired ones count for what somebody has, never for what there is to get.
  const earned = [...all, ...RETIRED.filter((a) => !gameType || a.gameType === gameType)].filter((a) => progress[a.id]?.at).sort((a, b) => (progress[b.id]!.at ?? 0) - (progress[a.id]!.at ?? 0));
  const counts: Record<Tier, number> = { god: 0, platinum: 0, gold: 0, silver: 0, bronze: 0 };
  let points = 0;
  for (const a of earned) {
    counts[a.tier]++;
    points += pointsOf(a);
  }
  let level = 1;
  while (points >= need(level)) points -= need(level++);
  return { counts, earned, total: all.length, level, toNext: points / need(level) };
}

/** The ones nearest to being earned. */
export function closestNext(progress: ProgressMap, n: number): Array<{ def: AchievementDef; count: number }> {
  return ACHIEVEMENTS.filter((a) => !progress[a.id]?.at && a.tier !== "platinum" && a.tier !== "god")
    .map((def) => ({ def, count: Math.min(def.goal, progress[def.id]?.count ?? 0) }))
    .sort((x, y) => y.count / y.def.goal - x.count / x.def.goal)
    .slice(0, n);
}

/** A game's list the way a shelf shows it: platinum on top, then by metal. */
export const trophyList = (gameType: string) => ACHIEVEMENTS.filter((a) => a.gameType === gameType).sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));

/** How hard a trophy is to come by, from what it asks for. Zuno has no server that counts who has what, so this is not a share of players. */
export type Rarity = "Common" | "Rare" | "Very rare" | "Ultra rare";
export const rarityOf = (a: Pick<AchievementDef, "tier" | "hard">): Rarity => (a.hard || a.tier === "platinum" || a.tier === "god" ? "Ultra rare" : a.tier === "gold" ? "Very rare" : a.tier === "silver" ? "Rare" : "Common");
/** The ones of a game that are not given any more and that this player has. */
export const retiredOf = (progress: ProgressMap, gameType?: string) => RETIRED.filter((a) => progress[a.id]?.at && (!gameType || a.gameType === gameType));
