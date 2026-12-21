/**
 * UPCYCLE economy (PLAN.md §7). Pure functions: the generator (§7.1), multiplier stacking (§7.2),
 * buy modes and manual payout (§7.3), bots (§7.4) and number formatting (§7.6).
 * Tuning changes the constants, never the formulas.
 */
import { ACTS, BOTS, CONSTELLATION, FEEDBACK_EDGES, FLOORS, INDUSTRIES, INDUSTRY_BY_ID, type BotKind, type FeedbackEdge, type IndustryDef } from "./upData";
import type { UpSave } from "./upTypes";

export const TICK_HZ = 10;
export const MANUAL_SHARE = 5;
export const SKILL_MULT = 1.0;
export const MANUAL_RATE_LIMIT = 5;
export const STREAK_CAP = 2.0;
export const HYPE_CAP = 3.0;
export const PURITY_CAP = 0.5;
export const EQUITY_BASE = 1e12;
export const OFFLINE_CAP_S = 8 * 3600;
export const OFFLINE_RATE = 0.5;
export const OFFLINE_STEP_S = 60;
/** Act 10 sinks pay floorIncome / MASS_RATE Mass per second; Mass prices are coin prices / MASS_RATE (§8.8). */
export const MASS_RATE = 1e20;
export const MASS_TO_FINALE = 450;
export const FINALE_EQUITY = 1000;
/** Haul bots pay 0.5 × manualPayout(quality 0.5) every 2 s (§7.4). */
export const HAUL_SHARE = 0.5;
export const HAUL_PERIOD_S = 2;

/** Time speeds the player can pick, and the share of every profit each one keeps. */
export const TIME_SCALES = [1, 2, 5, 10, 100] as const;
export type TimeScale = (typeof TIME_SCALES)[number];
const PENALTY: Record<TimeScale, number> = { 1: 1, 2: 0.8, 5: 0.6, 10: 0.45, 100: 0.2 };
export const isTimeScale = (x: unknown): x is TimeScale => TIME_SCALES.includes(x as TimeScale);
/** Profit multiplier at a time speed: 2× keeps 80%, 5× 60%, 10× 45%, 100× 20%. */
export const speedPenalty = (scale: number) => (isTimeScale(scale) ? PENALTY[scale] : 1);

// ---------------------------------------------------------------------------
// Phase 6: manual progression per floor

/** Haul bots unlock at this floor level (Phase 6: automation is earned by hand). */
export const AUTO_LEVEL = 3;
/** Units a floor runs at a level. No maximum level; every level's ceiling is higher than the last. */
export const ceiling = (level: number) => Math.round(12 * 1.25 ** Math.max(0, level));
/** XP needed to go from `level` to `level + 1`. */
export const xpNeed = (level: number) => Math.ceil(8 * 1.22 ** Math.max(0, level));
/** The lowest level whose ceiling covers `owned` units (used to migrate format-1 saves). */
export function levelFor(owned: number): number {
  let l = 0;
  while (ceiling(l) < owned && l < 1000) l++;
  return l;
}
/** XP from one manual action of quality q; a QTE success adds 4. */
export const xpFor = (q: number, qte?: "success" | "fail") => (qte === "fail" ? 0 : 1 + Math.max(0, Math.min(1, q)) + (qte === "success" ? 4 : 0));
export const QTE_PAY_MULT = 3;
export const upgradePoints = (st: { level: number; upgrades: { precision: number; yield: number; drive: number } }) => st.level - st.upgrades.precision - st.upgrades.yield - st.upgrades.drive;
/** Units that actually run: an automated floor runs to its tuned ceiling, a manual one to its level's ceiling. */
export const runningUnits = (st: { owned: number; automated: boolean; level: number; tunedCeiling: number }) => Math.min(st.owned, st.automated ? st.tunedCeiling : ceiling(st.level));
export const needsRetune = (st: { automated: boolean; level: number; tunedCeiling: number }) => st.automated && st.tunedCeiling < ceiling(st.level);

// ---------------------------------------------------------------------------
// §7.1 Generator

export const N_REF = (act: number) => (act <= 5 ? 25 : 40);
export const GROWTH = (act: number) => (act <= 3 ? 1.07 : act <= 7 ? 1.1 : 1.13);

/** Target income ($/s) of floor g at Act clear. */
export function target(g: number): number {
  const d = INDUSTRIES[g - 1];
  const [lo, hi] = ACTS[d.act - 1].band;
  return (lo / 5) * (hi / lo) ** ((d.i - 1) / 4);
}
export const baseRate = (g: number) => target(g) / N_REF(INDUSTRIES[g - 1].act);
/**
 * Seconds of a floor's target income that one unit costs at reference scale (§7.1 uses 50 as the first value).
 * Tuned per Act with the bot sim so each Act lands in its §5 pacing band; the formula is unchanged.
 */
export const COST_SECONDS: number[] = [38.8, 134, 351, 2620, 2520, 18900, 24500, 109000, 123000, 261000];
export function baseCost(g: number): number {
  const a = INDUSTRIES[g - 1].act;
  return (target(g) * COST_SECONDS[a - 1]) / GROWTH(a) ** N_REF(a);
}

export interface GeneratorRow { g: number; id: string; target: number; baseRate: number; baseCost: number; growth: number }
export const GENERATOR: readonly GeneratorRow[] = INDUSTRIES.map((d) => ({ g: d.g, id: d.id, target: target(d.g), baseRate: baseRate(d.g), baseCost: baseCost(d.g), growth: GROWTH(d.act) }));

/** Phase 0 validation rules for the generator. Returns a list of problems (empty when valid). */
export function validateGenerator(): string[] {
  const errs: string[] = [];
  for (const r of GENERATOR) {
    for (const k of ["target", "baseRate", "baseCost"] as const) if (!(Number.isFinite(r[k]) && r[k] > 0)) errs.push(`${r.id}: ${k} is not finite and positive`);
  }
  for (let a = 1; a <= 10; a++) {
    const rows = GENERATOR.filter((r) => INDUSTRIES[r.g - 1].act === a);
    for (let k = 1; k < rows.length; k++) {
      if (!(rows[k].baseRate > rows[k - 1].baseRate)) errs.push(`Act ${a}: baseRate does not increase at ${rows[k].id}`);
      if (!(rows[k].baseCost > rows[k - 1].baseCost)) errs.push(`Act ${a}: baseCost does not increase at ${rows[k].id}`);
    }
  }
  if (!(GENERATOR[49].target >= 1000 * GENERATOR[0].target)) errs.push("target(50) is not at least 1000× target(1)");
  return errs;
}

// ---------------------------------------------------------------------------
// §7.3 Buy modes (closed forms)

export function bulkCost(base: number, r: number, o: number, n: number): number {
  if (n <= 0) return 0;
  return (base * r ** o * (r ** n - 1)) / (r - 1);
}
export function maxAffordable(base: number, r: number, o: number, cash: number): number {
  if (!(cash > 0)) return 0;
  const n = Math.floor(Math.log(1 + (cash * (r - 1)) / (base * r ** o)) / Math.log(r));
  // Guard float edge: never report a count the cash can't cover.
  let k = Math.max(0, n);
  while (k > 0 && bulkCost(base, r, o, k) > cash) k--;
  return k;
}

// ---------------------------------------------------------------------------
// Save-aware helpers

const rank = (s: UpSave, id: string) => s.legacyTools[id] ?? 0;
export const hasSmuggled = (s: UpSave, id: string) => (s.ngPlus.smuggledTools[id] ?? 0) > 0;

/** Act 10 prices switch to Mass after the first compression (§8.8). */
export const pricedInMass = (s: UpSave, d: IndustryDef) => d.act === 10 && s.compressedActs.length > 0;

/** The floor's baseCost in this save's currency (NG+ halves Acts 1–2; Act 10 may be priced in Mass). */
export function floorBaseCost(s: UpSave, d: IndustryDef): number {
  let c = baseCost(d.g);
  if (s.ngPlus.count > 0 && d.act <= 2) c *= 0.5;
  if (pricedInMass(s, d)) c /= MASS_RATE;
  return c;
}
export function nextCost(s: UpSave, d: IndustryDef, mode: 1 | 10 | 100 | "max"): { n: number; cost: number } {
  const st = s.industries[d.id];
  const base = floorBaseCost(s, d);
  const r = GROWTH(d.act);
  const cash = pricedInMass(s, d) ? s.resources.mass : s.currency;
  if (mode === "max") {
    const n = maxAffordable(base, r, st.owned, cash);
    return { n, cost: bulkCost(base, r, st.owned, n) };
  }
  return { n: mode, cost: bulkCost(base, r, st.owned, mode) };
}
export function botCost(s: UpSave, d: IndustryDef, bot: BotKind): number {
  return floorBaseCost(s, d) * BOTS[bot].costMult * (1 - 0.04 * rank(s, "legacy_feeder_discount"));
}
export const ownedIndustries = (s: UpSave) => FLOORS.filter((d) => s.industries[d.id].owned > 0).length;
export const botSlots = (s: UpSave) => 2 + Math.floor(ownedIndustries(s) / 10);
export const botSlotsUsed = (s: UpSave) => FLOORS.reduce((n, d) => n + (s.industries[d.id].bots.feeder ? 1 : 0) + (s.industries[d.id].bots.sorter ? 1 : 0), 0);

const nodesOf = (s: UpSave, act: number) => CONSTELLATION.filter((n) => n.act === act && s.constellationNodes.includes(n.id));
function nodeSum(s: UpSave, act: number, kind: "rate" | "manual" | "bot"): number {
  let v = 0;
  for (const n of nodesOf(s, act)) {
    if (kind === "rate") v += n.kind === "rate" ? 0.05 : n.kind === "choice_rate" ? 0.1 : 0;
    if (kind === "manual") v += n.kind === "manual" ? 0.05 : n.kind === "choice_manual" ? 0.1 : 0;
    if (kind === "bot") v += n.kind === "bot" ? 0.1 : 0;
  }
  return v;
}

export const hypeCap = (s: UpSave) => HYPE_CAP + 0.2 * rank(s, "legacy_hype_reservoir");
export const hypeActive = (s: UpSave) => s.unlockedActs >= 4;
export const streakCap = (s: UpSave) => STREAK_CAP + 0.1 * rank(s, "legacy_long_streak");
export const streakMult = (s: UpSave, streak: number) => Math.min(streakCap(s), 1 + 0.02 * streak);
export const ledgerDividend = (s: UpSave) => 2 + 0.05 * rank(s, "legacy_ledger_accord");
export const crashLoss = (s: UpSave) => 0.25 - 0.02 * rank(s, "legacy_bubble_sense");
export const offlineCapS = (s: UpSave) => OFFLINE_CAP_S + 1800 * rank(s, "legacy_offline_heart");

/** Power grid (§8.7). Generators come from floor 24: one per started 10 owned, max 3. */
export function powerSatisfaction(s: UpSave): { supply: number; demand: number; s: number } {
  const act5 = FLOORS.filter((d) => d.act === 5);
  const demand = act5.filter((d) => s.industries[d.id].owned > 0).length;
  const gens = Math.min(3, Math.ceil(s.industries[act5[3].id].owned / 10));
  const supply = gens * 2.5;
  return { supply, demand, s: demand === 0 ? 1 : Math.max(0.25, Math.min(1, supply / demand)) };
}
/** Freight routes (§8.7): one per started 10 owned on floor 25, max 3. */
export const freightRoutes = (s: UpSave) => Math.min(3, Math.ceil(s.industries[FLOORS[24].id].owned / 10));

function edgeActive(s: UpSave, e: FeedbackEdge): boolean {
  if (e.requiresNode && !s.constellationNodes.includes(e.requiresNode)) return false;
  return s.industries[e.fromIndustry]?.automated === true;
}
function retroValue(s: UpSave, e: FeedbackEdge): number {
  const pebble = hasSmuggled(s, "smuggled_singularity_pebble") && e.group === "duck_algorithm" ? 2 : 1;
  switch (e.formulaId) {
    case "retro_x12": return 12 * pebble;
    case "retro_x1000": return 1000 * pebble;
    case "retro_x3": return 3;
    case "patent_x10": return 10;
    default: return 1;
  }
}
/** feed_small: up to +0.10 to A, scaled by how close the source floor runs to its target (previous tick). */
function feedValue(s: UpSave, e: FeedbackEdge): number {
  const src = INDUSTRY_BY_ID.get(e.fromIndustry)!;
  const prev = s.prevTickRates[e.fromIndustry] ?? 0;
  return 0.1 * Math.min(1, prev / target(src.g));
}

const EDGES_BY_TARGET: ReadonlyMap<string, FeedbackEdge[]> = (() => {
  const m = new Map<string, FeedbackEdge[]>();
  for (const e of FEEDBACK_EDGES) m.set(e.toIndustry, [...(m.get(e.toIndustry) ?? []), e]);
  return m;
})();

/** Meter edges active on a floor: each raises Hype gain from manual actions by 25% (non-cash buff, §8 rule 6). */
export function hypeGainMult(s: UpSave): number {
  let n = 0;
  for (const e of FEEDBACK_EDGES) if (e.mode === "meter" && edgeActive(s, e)) n++;
  return 1 + 0.25 * n;
}

export interface FloorTerms { A: number; M: number; s: number; retro: number; floorRate: number; effectiveRate: number; quality: number }

/** §7.2: floorRate = owned × baseRate × (1 + A) × M × s. Market index is applied by the engine (position), not here. */
export function floorTerms(s: UpSave, d: IndustryDef): FloorTerms {
  const st = s.industries[d.id];
  let A = 0;
  if (hypeActive(s)) A += Math.min(hypeCap(s), s.meters.hype);
  if (d.act === 3) A += s.meters.purity * PURITY_CAP;
  const botBoost = 1 + nodeSum(s, d.act, "bot");
  if (st.bots.feeder) A += 0.1 * botBoost;
  A += nodeSum(s, d.act, "rate");
  A += 0.05 * st.upgrades.drive;
  let M = 1;
  if (s.clearedActs.includes(d.act)) M *= ledgerDividend(s);
  M *= 1.25 ** freightRoutes(s);
  const groups = new Map<string, number>();
  let retro = 1;
  for (const e of EDGES_BY_TARGET.get(d.id) ?? []) {
    if (!edgeActive(s, e)) continue;
    if (e.mode === "produce") A += feedValue(s, e);
    else if (e.mode === "multiply") {
      const v = retroValue(s, e);
      if (e.group) groups.set(e.group, Math.max(groups.get(e.group) ?? 1, v));
      else retro *= v;
    }
  }
  for (const v of groups.values()) retro *= v;
  M *= retro;
  const sat = d.act === 5 ? powerSatisfaction(s).s : 1;
  const br = baseRate(d.g);
  const floorRate = runningUnits(st) * br * (1 + A) * M * sat;
  const effectiveRate = Math.max(floorRate, br * (1 + A) * M * sat);
  let quality = nodeSum(s, d.act, "manual") + 0.02 * rank(s, "legacy_steady_hands") + 0.03 * st.upgrades.precision;
  if (st.bots.sorter) quality += 0.25 * botBoost;
  return { A, M, s: sat, retro, floorRate, effectiveRate, quality };
}

/** §7.3 manual payout for one action of the given raw quality. */
export function manualPayout(s: UpSave, d: IndustryDef, rawQuality: number, streak: number, assist = false, terms = floorTerms(s, d)): number {
  let q = Math.max(0, Math.min(1, rawQuality + terms.quality));
  if (assist) q = Math.min(q, 0.8);
  const pay = Math.max(baseRate(d.g), terms.effectiveRate * MANUAL_SHARE * (1 + q * SKILL_MULT) * streakMult(s, streak));
  return pay * (1 + 0.04 * rank(s, "legacy_golden_tongs")) * (1 + 0.1 * s.industries[d.id].upgrades.yield);
}

/** Income per second of a floor: passive floorRate plus its Haul bot (if automated). */
export function floorIncome(s: UpSave, d: IndustryDef, terms = floorTerms(s, d)): number {
  const st = s.industries[d.id];
  let v = terms.floorRate;
  if (st.automated) v += (HAUL_SHARE * manualPayout(s, d, 0.5, 0, false, terms)) / HAUL_PERIOD_S;
  return v;
}

export const totalIncome = (s: UpSave) => FLOORS.reduce((t, d) => t + (s.prevTickRates[d.id] ?? 0), 0);

// ---------------------------------------------------------------------------
// §7.6 Number formatting

const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
const SPOKEN = ["", "thousand", "million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion", "octillion", "nonillion", "decillion"];

/** Trims trailing zeros from a fixed-point string: "1.50" -> "1.5", "2.00" -> "2". */
const trim = (t: string) => (t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t);

/**
 * Compact number text. Below 1000: a plain number (cents, or enough decimals to show a tiny amount, never
 * scientific). From 1000: one suffix per thousand, K M B T Qa Qi Sx Sp Oc No Dc (to 1e33), with trailing
 * zeros dropped ("1K", "1.5K", "100K", "1M"); past Dc, scientific.
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) n = n > 0 ? Number.MAX_VALUE : 0;
  if (n < 0) return `-${formatNumber(-n)}`;
  if (n < 1000) {
    if (n === 0) return "0";
    if (n >= 0.01) return trim(n.toFixed(2));
    // Tiny amounts: two significant digits as a plain decimal (0.002, 0.000015); below a millionth, 0.
    if (n < 1e-6) return "0";
    return trim(n.toFixed(Math.min(8, 1 - Math.floor(Math.log10(n)))));
  }
  let k = Math.floor(Math.log10(n) / 3);
  let v = n / 10 ** (3 * k);
  if (v >= 999.995) {
    k += 1;
    v = n / 10 ** (3 * k);
  }
  if (k >= SUFFIXES.length) return n.toExponential(2).replace("e+", "e");
  let text = v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2);
  // 99.999… rounds up into the next band: re-format with that band's digit count.
  const shown = Number(text);
  if (shown >= 100) text = v.toFixed(0);
  else if (shown >= 10) text = v.toFixed(1);
  return `${trim(text)}${SUFFIXES[k]}`;
}
export const formatMoney = (n: number) => `$${formatNumber(n)}`;
/** Screen-reader text, e.g. "1.2 billion dollars per second". */
export function formatSpoken(n: number, unit = "dollars", perSecond = false): string {
  const tail = `${unit}${perSecond ? " per second" : ""}`;
  if (!Number.isFinite(n) || n < 1000) return `${Number.isFinite(n) ? Number(n.toFixed(2)) : 0} ${tail}`;
  const k = Math.floor(Math.log10(n) / 3);
  if (k >= SPOKEN.length) return `${n.toExponential(2).replace("e+", " times ten to the ")} ${tail}`;
  return `${Number((n / 10 ** (3 * k)).toFixed(1))} ${SPOKEN[k]} ${tail}`;
}
