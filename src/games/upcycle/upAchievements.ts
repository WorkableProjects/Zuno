/**
 * UPCYCLE achievements: 30 trophies, and the milestones between them, GLOBAL per browser, never in save files.
 * Ids are permanent. Every test is a total, pure function of an UpSave.
 * Trophy tiers, lowest to highest: Normal, Silver, Gold, Emerald, Platinum. There is one Platinum,
 * earned by unlocking every other achievement (like a console platinum trophy).
 */
import { TROPHY_ROWS } from "../../lib/trophyData";
import { LEGACY_MAX_RANK, LEGACY_TOOLS } from "./upData";
import { HYPE_CAP } from "./upEconomy";
import { ACHIEVEMENTS_KEY } from "./upSave";
import type { UpSave } from "./upTypes";

export type TrophyTier = "bronze" | "silver" | "gold" | "platinum";
export const TIERS: readonly TrophyTier[] = ["bronze", "silver", "gold", "platinum"];
export const TIER_LABEL: Record<TrophyTier, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum" };

export interface AchievementDef {
  id: string;
  tier: TrophyTier;
  name: string;
  description: string;
  hidden?: boolean;
  /** A step on the way: kept in the game's own list, and no trophy in Zuno. */
  milestone?: true;
  /** One chance per save. */
  missable?: true;
  /** One of the last golds (see TIER_OF). */
  late?: true;
  test: (s: UpSave) => boolean;
}

const floors = (s: UpSave) => Object.values(s.industries);
const maxOwned = (s: UpSave) => floors(s).reduce((m, f) => Math.max(m, f.owned), 0);
const anyOwned = (s: UpSave) => floors(s).some((f) => f.owned > 0);
const anyBot = (s: UpSave) => floors(s).some((f) => f.automated || f.bots.haul || f.bots.feeder || f.bots.sorter);
const rank = (s: UpSave, id: string) => s.legacyTools[id] ?? 0;

const ACT_NAMES = [
  ["Pocket change, officially", "Clear Act 1, Street Hustle."],
  ["Compost with ambition", "Clear Act 2, Curbside & Yard."],
  ["Salvage rights", "Clear Act 3, The Salvage Yard."],
  ["Small parts, large opinions", "Clear Act 4, Micro-Manufacturing."],
  ["Heavy lifting, light conscience", "Clear Act 5, Heavy Industry."],
  ["Disrupting the dustbin", "Clear Act 6, Tech & Attention."],
  ["Trust the chart", "Clear Act 7, High Finance."],
  ["Terraforming, but make it quarterly", "Clear Act 8, Planetary Engineering."],
  ["A star in the portfolio", "Clear Act 9, Solar Megastructures."],
  ["Equity of a cosmic nature", "Clear Act 10, Cosmic Equity."],
] as const;

const INCOME: Array<[number, string, string]> = [
  [1e3, "A thousand a second", "Reach $1K/s."],
  [1e6, "Seven figures per second, allegedly", "Reach $1M/s."],
  [1e9, "Billionaire pace", "Reach $1B/s."],
  [1e12, "Trillion-dollar hobby", "Reach $1T/s."],
  [1e15, "Quadrillion and counting", "Reach $1Qa/s."],
  [1e18, "Rounding error of a rounding error", "Reach $1Qi/s."],
  [1e21, "The numbers are decorative now", "Reach $1Sx/s."],
  [1e24, "Beyond the ticker", "Reach $1e24/s."],
];

const TOOL_NAMES: Record<string, string> = {
  legacy_golden_tongs: "Tongs of distinction",
  legacy_ledger_accord: "Accord, fully ratified",
  legacy_steady_hands: "Surgeon-grade sorting",
  legacy_long_streak: "Streak with no end in sight",
  legacy_hype_reservoir: "Reservoir of other people's excitement",
  legacy_bubble_sense: "A nose for bubbles",
  legacy_feeder_discount: "Feeders at cost, mostly",
  legacy_offline_heart: "The heart wants what it wants, offline",
};

type Draft = Omit<AchievementDef, "tier">;
const drafts: Draft[] = [
  { id: "ach_first_purchase", name: "Open for business", description: "Buy your first floor.", test: anyOwned },
  { id: "ach_first_bot", name: "Someone else's problem", description: "Put your first bot to work.", test: anyBot },
  ...ACT_NAMES.map(
    ([name, description], i): Draft => ({
      id: `ach_act_${String(i + 1).padStart(2, "0")}_cleared`,
      name,
      description,
      test: (s) => s.clearedActs.includes(i + 1),
    }),
  ),
  { id: "ach_own_10", name: "Starting to look like a pattern", description: "Own 10 of a single floor.", test: (s) => maxOwned(s) >= 10 },
  { id: "ach_own_100", name: "Economies of scale, as advertised", description: "Own 100 of a single floor.", test: (s) => maxOwned(s) >= 100 },
  { id: "ach_own_1000", name: "A thousand of the same thing", description: "Own 1,000 of a single floor.", test: (s) => maxOwned(s) >= 1000 },
  ...INCOME.map(
    ([n, name, description]): Draft => ({ id: `ach_income_1e${Math.round(Math.log10(n))}`, name, description, test: (s) => s.peakIncomePerSec >= n }),
  ),
  { id: "ach_anomaly_1", name: "Free money, no strings", description: "Claim an anomaly.", test: (s) => s.stats.anomaliesClaimed >= 1 },
  { id: "ach_anomaly_25", name: "Opportunity knocks, you answer", description: "Claim 25 anomalies.", test: (s) => s.stats.anomaliesClaimed >= 25 },
  { id: "ach_anomaly_100", name: "Professional glitch hunter", description: "Claim 100 anomalies.", test: (s) => s.stats.anomaliesClaimed >= 100 },
  { id: "ach_liquidate_1", name: "Sold at a respectable top", description: "Liquidate the market once.", test: (s) => s.stats.liquidations >= 1 },
  { id: "ach_liquidate_10", name: "Timing is a personality", description: "Liquidate the market 10 times.", test: (s) => s.stats.liquidations >= 10 },
  { id: "ach_liquidate_50", name: "Seller of last resort", description: "Liquidate the market 50 times.", test: (s) => s.stats.liquidations >= 50 },
  { id: "ach_crash_1", name: "Fundamentals reasserted themselves", description: "Survive a market crash.", test: (s) => s.stats.crashes >= 1 },
  { id: "ach_crash_5", name: "Seasoned bag holder", description: "Survive 5 market crashes.", test: (s) => s.stats.crashes >= 5 },
  { id: "ach_equity_1", name: "A first share of nothing in particular", description: "Hold 1 Equity.", test: (s) => s.equity >= 1 },
  { id: "ach_equity_100", name: "Diversified, in a way", description: "Hold 100 Equity.", test: (s) => s.equity >= 100 },
  { id: "ach_equity_1000", name: "Pure Equity, quite literally", description: "Hold 1,000 Equity.", test: (s) => s.equity >= 1000 },
  ...LEGACY_TOOLS.map(
    (t): Draft => ({
      id: `ach_${t.id}_r5`,
      name: TOOL_NAMES[t.id] ?? t.name,
      description: `Take ${t.name} to rank ${LEGACY_MAX_RANK}.`,
      test: (s) => rank(s, t.id) >= LEGACY_MAX_RANK,
    }),
  ),
  { id: "ach_constellation_1", name: "Connecting dots for a living", description: "Buy a constellation node.", test: (s) => s.constellationNodes.length >= 1 },
  { id: "ach_constellation_10", name: "An asterism, at least", description: "Own 10 constellation nodes.", test: (s) => s.constellationNodes.length >= 10 },
  { id: "ach_constellation_30", name: "Navigating by your own stars", description: "Own 30 constellation nodes.", test: (s) => s.constellationNodes.length >= 30 },
  { id: "ach_compress_1", name: "Squeezed a little", description: "Compress your first Act.", test: (s) => s.compressedActs.length >= 1 },
  { id: "ach_compress_5", name: "Dense reading", description: "Compress five Acts.", test: (s) => s.compressedActs.length >= 5 },
  { id: "ach_compress_9", name: "Gravity's favourite tenant", description: "Compress all nine Acts.", test: (s) => s.compressedActs.length >= 9 },
  { id: "ach_universal_liquidation", name: "Everything must go", description: "Trigger the Universal Liquidation.", hidden: true, test: (s) => s.finished },
  { id: "ach_ngplus_1", name: "Back to the alley, with notes", description: "Begin New Game Plus.", test: (s) => s.ngPlus.count >= 1 },
  { id: "ach_ngplus_3", name: "A recurring theme", description: "Begin New Game Plus three times.", hidden: true, test: (s) => s.ngPlus.count >= 3 },
  { id: "ach_manual_1", name: "Hands on", description: "Perform a manual action.", test: (s) => s.stats.manualActions >= 1 },
  { id: "ach_manual_100", name: "Repetitive, but honest", description: "Perform 100 manual actions.", test: (s) => s.stats.manualActions >= 100 },
  { id: "ach_manual_1000", name: "Calluses as collateral", description: "Perform 1,000 manual actions.", test: (s) => s.stats.manualActions >= 1000 },
  { id: "ach_manual_10000", name: "Artisanal at scale", description: "Perform 10,000 manual actions.", test: (s) => s.stats.manualActions >= 10000 },
  { id: "ach_offline_1h", name: "Earned while you slept", description: "Accumulate one hour of offline progress.", test: (s) => s.stats.offlineSeconds >= 3600 },
  { id: "ach_offline_8h", name: "Passive income, a full shift of it", description: "Accumulate eight hours of offline progress.", test: (s) => s.stats.offlineSeconds >= 8 * 3600 },
  { id: "ach_purity_100", name: "Suspiciously clean", description: "Reach 100% purity.", test: (s) => s.meters.purity >= 1 },
  // One chance per save: both ask how you got there, and the counts never go back down.
  { id: "ach_no_anomaly", name: "If it looks too good", description: "Clear Act 1 without claiming an anomaly.", missable: true, test: (s) => s.clearedActs.includes(1) && s.stats.anomaliesClaimed === 0 },
  { id: "ach_no_crash", name: "Out before the music stopped", description: "Liquidate the market 3 times before it ever crashes on you.", missable: true, test: (s) => s.stats.liquidations >= 3 && s.stats.crashes === 0 },
  { id: "ach_hype_cap", name: "Peak enthusiasm", description: "Fill the Hype meter to its cap.", test: (s) => s.unlockedActs >= 4 && s.meters.hype >= HYPE_CAP },
];

/** Tier of each achievement; anything not listed is Normal. */
const TIER_OF: Record<string, TrophyTier | "late"> = {
  // Silver: the middle of the climb.
  ach_act_04_cleared: "silver", ach_act_05_cleared: "silver", ach_act_06_cleared: "silver",
  ach_own_100: "silver", ach_income_1e9: "silver", ach_income_1e12: "silver",
  ach_anomaly_25: "silver", ach_liquidate_10: "silver", ach_crash_1: "silver", ach_equity_100: "silver",
  ach_no_anomaly: "silver", ach_no_crash: "silver",
  ach_constellation_10: "silver", ach_manual_1000: "silver", ach_offline_8h: "silver", ach_purity_100: "silver", ach_hype_cap: "silver",
  ach_legacy_golden_tongs_r5: "silver", ach_legacy_steady_hands_r5: "silver", ach_legacy_offline_heart_r5: "silver",
  // Gold: the late game.
  ach_act_07_cleared: "gold", ach_act_08_cleared: "gold", ach_act_09_cleared: "gold",
  ach_own_1000: "gold", ach_income_1e15: "gold", ach_income_1e18: "gold",
  ach_anomaly_100: "gold", ach_liquidate_50: "gold", ach_crash_5: "gold", ach_constellation_30: "gold",
  ach_compress_1: "gold", ach_compress_5: "gold", ach_manual_10000: "gold",
  ach_legacy_ledger_accord_r5: "gold", ach_legacy_long_streak_r5: "gold", ach_legacy_hype_reservoir_r5: "gold",
  ach_legacy_bubble_sense_r5: "gold", ach_legacy_feeder_discount_r5: "gold",
  // Late: gold too, from the end of the universe and beyond. Some looks ask for these.
  ach_act_10_cleared: "late", ach_income_1e21: "late", ach_income_1e24: "late", ach_equity_1000: "late",
  ach_compress_9: "late", ach_universal_liquidation: "late", ach_ngplus_1: "late", ach_ngplus_3: "late",
};

export const PLATINUM_ID = "ach_platinum";
/** Its id among Zuno's trophies (lib/achievements.ts), which the account database limits to 24 plain characters. */
export const zunoTrophyId = (id: string) => (id === PLATINUM_ID ? "up-platinum" : `up-${id.replace(/^ach_(legacy_)?/, "").replace(/_/g, "-")}`);
/** The ones that are trophies in Zuno, with their names there. The rest are milestones of this game. */
const IN_ZUNO = new Map(TROPHY_ROWS.upcycle.map((r) => [r[0], r]));
const regular: AchievementDef[] = drafts.map((d) => {
  const row = IN_ZUNO.get(zunoTrophyId(d.id));
  return { ...d, ...(row ? { name: row[2], description: row[3], tier: row[5] } : { milestone: true as const, tier: TIER_OF[d.id] === "late" ? ("gold" as const) : (TIER_OF[d.id] as TrophyTier | undefined) ?? "bronze" }), ...(TIER_OF[d.id] === "late" && { late: true as const }) };
});
const platinum: AchievementDef = {
  id: PLATINUM_ID,
  tier: "platinum",
  name: "The whole scrapyard",
  description: "Earn every other UPCYCLE trophy. Milestones do not count.",
  hidden: true,
  // Decided in checkAchievements from what is already unlocked; never from the save alone.
  test: () => false,
};
export const ACHIEVEMENTS: readonly AchievementDef[] = [...regular, platinum];
export const tierCount = (tier: TrophyTier) => ACHIEVEMENTS.filter((a) => a.tier === tier).length;

export function loadAchievements(): Record<string, number> {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(ACHIEVEMENTS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

export function saveAchievements(map: Record<string, number>): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(map));
  } catch {
    /* blocked or full storage: achievements simply do not persist */
  }
}

export function checkAchievements(s: UpSave, have: Record<string, number>, nowMs: number): { have: Record<string, number>; fresh: AchievementDef[] } {
  const fresh: AchievementDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (have[a.id] !== undefined) continue;
    let ok = false;
    try {
      ok = a.test(s);
    } catch {
      ok = false;
    }
    if (ok) fresh.push(a);
  }
  const next = { ...have };
  for (const a of fresh) next[a.id] = nowMs;
  if (next[PLATINUM_ID] === undefined && regular.every((a) => a.milestone || next[a.id] !== undefined)) {
    next[PLATINUM_ID] = nowMs;
    fresh.push(platinum);
  }
  if (!fresh.length) return { have, fresh };
  return { have: next, fresh };
}
