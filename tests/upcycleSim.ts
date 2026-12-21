/**
 * UPCYCLE bot sim (PLAN.md §16). Deterministic decision policy so pacing results mean something:
 * - Buy: the unlocked floor with the lowest payback (nextCost / marginal rate), ×10 when affordable.
 * - Automation: a Haul bot as soon as affordable.
 * - Manual play: 0.75 actions/s at quality 0.6 on the frontier floor (heat band held at 0.6).
 * - Anomalies claimed at once. Constellation: first affordable node in listed order.
 * - Liquidate at index ≥ 0.9 × peak. Compress Acts and trigger the finale as soon as allowed.
 * - Phase 6: manual play levels the frontier floor to the Haul-bot level, then levels whichever floor has hit
 *   its ceiling and earns the most; bots are re-tuned as soon as a level raises the ceiling; level points go
 *   to Drive; nothing is bought past a floor's ceiling.
 * Runs at a 1 s cadence (step with dtTicks = 10), which the engine integrates exactly like ten 10 Hz ticks
 * apart from meter decay granularity.
 */
import { CONSTELLATION, FLOORS, MILESTONES, industriesOfAct, type IndustryDef } from "../src/games/upcycle/upData";
import type { UpCommand } from "../src/games/upcycle/upCommands";
import { AUTO_LEVEL, MASS_RATE, baseRate, botCost, ceiling, floorTerms, needsRetune, nextCost, pricedInMass, upgradePoints } from "../src/games/upcycle/upEconomy";
import { compressionOpen, finaleReady, newSave, step } from "../src/games/upcycle/upEngine";
import type { UpSave } from "../src/games/upcycle/upTypes";

export const SIM_SEEDS = [11, 23, 37, 41, 59] as const;

export interface SimResult {
  seed: number;
  finished: boolean;
  seconds: number;
  /** Seconds at which each Act was first unlocked ("1".."10") and the finale. */
  actReachedS: Record<string, number>;
  /** Longest gap between micro-milestones, in seconds, and where it ended. */
  maxMilestoneGapS: number;
  maxGapAt: string;
  firstBotS: number | null;
  equity: number;
  liquidations: number;
  crashes: number;
  warnings: number;
  final: UpSave;
}

/** The floor manual play should work this second. */
function manualTarget(s: UpSave): IndustryDef {
  const f = frontier(s);
  const fs = s.industries[f.id];
  if (fs.unlocked && !fs.automated && fs.level < AUTO_LEVEL) return f;
  let best: IndustryDef | null = null;
  for (const d of FLOORS) {
    const st = s.industries[d.id];
    if (!st.unlocked || s.compressedActs.includes(d.act) || st.owned < ceiling(st.level)) continue;
    if (!best || (s.prevTickRates[d.id] ?? 0) > (s.prevTickRates[best.id] ?? 0)) best = d;
  }
  return best ?? f;
}

function frontier(s: UpSave): IndustryDef {
  const act = s.unlockedActs;
  const floors = industriesOfAct(act).filter((d) => FLOORS.includes(d) && s.industries[d.id].unlocked);
  return floors.find((d) => !s.industries[d.id].automated) ?? floors[floors.length - 1] ?? FLOORS[0];
}

/** Coins-equivalent of a price, so Mass-priced Act 10 floors compare with coin-priced ones. */
const asCoins = (s: UpSave, d: IndustryDef, v: number) => (pricedInMass(s, d) ? v * MASS_RATE : v);
const wallet = (s: UpSave, d: IndustryDef) => (pricedInMass(s, d) ? s.resources.mass : s.currency);

function plan(s0: UpSave, manualAcc: { v: number }): UpCommand[] {
  const s = structuredClone(s0);
  const cmds: UpCommand[] = [];
  const push = (c: UpCommand) => cmds.push(c);

  // Finale and compression first.
  if (compressionOpen(s)) for (const a of [1, 2, 3, 4, 5, 6, 7, 8, 9]) if (s.clearedActs.includes(a) && !s.compressedActs.includes(a)) {
    push({ type: "compressAct", act: a });
    s.compressedActs.push(a);
    s.resources.mass += 10 * a;
  }
  if (finaleReady(s)) push({ type: "triggerUniversalLiquidation" });
  for (const a of s.anomalies.active) push({ type: "claimAnomaly", anomalyId: a.id });
  if (s.unlockedActs >= 7 && s.market.position > 0 && s.market.index >= 0.9 * s.market.peakTarget && ["accumulate", "hype", "peak"].includes(s.market.phase)) push({ type: "liquidateMarket" });

  for (const n of CONSTELLATION) {
    if (s.constellationNodes.includes(n.id) || n.act > s.unlockedActs || n.cost > s.constellationPoints) continue;
    if (n.excludes && s.constellationNodes.includes(n.excludes)) continue;
    push({ type: "buyConstellation", nodeId: n.id });
    s.constellationNodes.push(n.id);
    s.constellationPoints -= n.cost;
  }

  // Re-tune and spend level points first: both are free.
  for (const d of FLOORS) {
    const st = s.industries[d.id];
    if (needsRetune(st)) {
      push({ type: "retuneFloor", industryId: d.id });
      st.tunedCeiling = ceiling(st.level);
    }
    for (let k = upgradePoints(st); k > 0; k--) {
      push({ type: "buyFloorUpgrade", industryId: d.id, track: "drive" });
      st.upgrades.drive += 1;
    }
  }

  // Haul bots as soon as affordable (and the floor has reached the Haul-bot level).
  for (const d of FLOORS) {
    const st = s.industries[d.id];
    if (!st.unlocked || st.owned < 1 || st.automated || st.level < AUTO_LEVEL) continue;
    const c = botCost(s, d, "haul");
    if (c <= wallet(s, d)) {
      push({ type: "assignBot", industryId: d.id, bot: "haul" });
      if (pricedInMass(s, d)) s.resources.mass -= c;
      else s.currency -= c;
      st.automated = st.bots.haul = true;
      st.tunedCeiling = ceiling(st.level);
      const next = FLOORS[d.g];
      if (next && next.act === d.act) s.industries[next.id].unlocked = true;
    }
  }

  // Greedy payback buying.
  for (let k = 0; k < 40; k++) {
    let best: IndustryDef | null = null;
    let bestPay = Infinity;
    for (const d of FLOORS) {
      const st = s.industries[d.id];
      // Units past the ceiling would sit idle until the floor levels up.
      if (!st.unlocked || s.compressedActs.includes(d.act) || st.owned >= ceiling(st.level)) continue;
      const t = floorTerms(s, d);
      const marginal = baseRate(d.g) * (1 + t.A) * t.M * t.s;
      const pay = asCoins(s, d, nextCost(s, d, 1).cost) / Math.max(marginal, 1e-300);
      if (pay < bestPay) {
        bestPay = pay;
        best = d;
      }
    }
    if (!best) break;
    const ten = nextCost(s, best, 10);
    const one = nextCost(s, best, 1);
    const w = wallet(s, best);
    const room = ceiling(s.industries[best.id].level) - s.industries[best.id].owned;
    const pick = ten.cost <= w && room >= 10 ? ten : one.cost <= w ? one : null;
    if (!pick) break;
    push({ type: "buyFloor", industryId: best.id, mode: pick.n as 1 | 10 });
    if (pricedInMass(s, best)) s.resources.mass -= pick.cost;
    else s.currency -= pick.cost;
    s.industries[best.id].owned += pick.n;
  }

  // Manual play on the frontier floor.
  const f = manualTarget(s);
  if (s0.currentAct !== f.act) push({ type: "selectAct", act: f.act });
  manualAcc.v += 0.75;
  while (manualAcc.v >= 1) {
    manualAcc.v -= 1;
    push({ type: "manualAction", tick: s0.tick, industryId: f.id, quality: 0.6, ...(f.act === 3 ? { meta: { heatRun: 0.8 } } : {}) });
  }
  return cmds;
}

export function runSim(seed: number, maxSeconds = 60 * 3600): SimResult {
  let s = newSave(1, "2026-01-01T00:00:00.000Z", seed);
  const acc = { v: 0 };
  let lastMs = 0;
  let maxGap = 0;
  let maxGapAt = "";
  let firstBot: number | null = null;
  let warnings = 0;
  let t = 0;
  const milestoneIds = new Set(MILESTONES.map((m) => m.id));
  for (; t < maxSeconds && !s.finished; t++) {
    const r = step(s, plan(s, acc), 10);
    s = r.save;
    for (const e of r.events) {
      if (e.type === "warning") warnings++;
      if (e.type === "milestone" && (milestoneIds.has(e.id) || e.id.startsWith("own_"))) {
        if (t - lastMs > maxGap) {
          maxGap = t - lastMs;
          maxGapAt = e.id;
        }
        lastMs = t;
      }
    }
    if (firstBot === null && FLOORS.some((d) => s.industries[d.id].automated)) firstBot = t;
  }
  const actReachedS = Object.fromEntries(Object.entries(s.stats.actReachedTick).map(([k, v]) => [k, v / 10]));
  return { seed, finished: s.finished, seconds: t, actReachedS, maxMilestoneGapS: maxGap, maxGapAt, firstBotS: firstBot, equity: s.equity, liquidations: s.stats.liquidations, crashes: s.stats.crashes, warnings, final: s };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const p90 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.ceil(xs.length * 0.9) - 1)];

/** Pacing report: median and 90th percentile minutes to reach each Act, and time spent in each. */
export function pacingReport(results: SimResult[]): string {
  const lines = ["Act | reached (median min) | p90 min | time in Act (median min)"];
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "finale"];
  for (let k = 0; k < keys.length; k++) {
    const at = results.map((r) => r.actReachedS[keys[k]] ?? NaN).filter(Number.isFinite);
    const nextK = keys[k + 1];
    const spent = nextK ? results.map((r) => (r.actReachedS[nextK] ?? NaN) - (r.actReachedS[keys[k]] ?? NaN)).filter(Number.isFinite) : [];
    lines.push(`${keys[k].padEnd(6)} | ${at.length ? (median(at) / 60).toFixed(1) : "-"} | ${at.length ? (p90(at) / 60).toFixed(1) : "-"} | ${spent.length ? (median(spent) / 60).toFixed(1) : "-"}`);
  }
  return lines.join("\n");
}
