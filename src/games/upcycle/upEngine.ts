/**
 * UPCYCLE engine (PLAN.md §8.0, §13). `step(save, commands, dtTicks)` is pure: it takes time as dtTicks and
 * randomness from save.rngState, and never reads Date.now() or Math.random().
 *
 * Tick order (one step):
 *   1. Apply queued commands in order.
 *   2–3. Integrate income for every floor; cross-floor terms read save.prevTickRates (the previous tick).
 *   4. Update meters (hype, purity, power) and the market.
 *   5. Spawn or expire anomalies.
 *   6. Write this tick's rates to prevTickRates, clamped to [0, Number.MAX_VALUE].
 * dtTicks may be 0 (apply commands only), 1 (normal 10 Hz tick), or 600 (one 60 s offline step).
 */
import { ARCHETYPES, ANOMALY_TABLE, BOTS, FINALE_ID, FLOORS, INDUSTRIES, INDUSTRY_BY_ID, LEGACY_MAX_RANK, LEGACY_TOOLS, MILESTONES, NODE_BY_ID, RESOURCE_IDS, SMUGGLED_TOOLS, industriesOfAct, legacyRankCost, type IndustryDef, type Milestone, type ResourceId } from "./upData";
import type { UpCommand, UpEvent } from "./upCommands";
import { COMMAND_TYPES } from "./upCommands";
import {
  AUTO_LEVEL, EQUITY_BASE, FINALE_EQUITY, MANUAL_RATE_LIMIT, MASS_RATE, MASS_TO_FINALE, OFFLINE_RATE, OFFLINE_STEP_S, QTE_PAY_MULT, TICK_HZ, ceiling, upgradePoints, xpFor, xpNeed,
  botCost, botSlots, botSlotsUsed, formatMoney, formatNumber, isTimeScale, speedPenalty, crashLoss, floorIncome, floorTerms, hasSmuggled, hypeActive, hypeCap, hypeGainMult, manualPayout, nextCost, offlineCapS, ownedIndustries, powerSatisfaction, pricedInMass, totalIncome,
} from "./upEconomy";
import { equityFor, holding, newMarket, stepMarket } from "./upMarket";
import { Rng, seedFromString } from "./upRng";
import type { IndustryState, UpSave } from "./upTypes";

export const UPCYCLE_SAVE_VERSION = 2;
const MAX = Number.MAX_VALUE;

// ---------------------------------------------------------------------------
// New save

export const blankIndustry = (): IndustryState => ({ owned: 0, unlocked: false, automated: false, bots: { haul: false, feeder: false, sorter: false }, streak: 0, bestQuality: 0, level: 0, xp: 0, tunedCeiling: 0, upgrades: { precision: 0, yield: 0, drive: 0 } });
export const blankResources = (): Record<ResourceId, number> => Object.fromEntries(RESOURCE_IDS.map((r) => [r, 0])) as Record<ResourceId, number>;

export function newSave(slotId: 1 | 2 | 3, createdAt: string, seed = seedFromString(createdAt)): UpSave {
  const rng = new Rng(seed >>> 0);
  const industries: Record<string, IndustryState> = {};
  for (const d of INDUSTRIES) industries[d.id] = blankIndustry();
  industries[INDUSTRIES[0].id].unlocked = true;
  const market = newMarket(rng, false, 0);
  const nextSpawnTick = Math.round(rng.range(90, 180) * TICK_HZ);
  const save: UpSave = {
    saveVersion: UPCYCLE_SAVE_VERSION,
    slotId,
    createdAt,
    lastSavedAt: createdAt,
    tick: 0,
    currency: 0,
    lifetimeEarnings: 0,
    peakIncomePerSec: 0,
    currentAct: 1,
    unlockedActs: 1,
    clearedActs: [],
    industries,
    resources: blankResources(),
    meters: { hype: 0, purity: 0, power: 1, heat: 0 },
    equity: 0,
    legacyTools: {},
    constellationNodes: [],
    constellationPoints: 0,
    market,
    anomalies: { nextSpawnTick, active: [] },
    compressedActs: [],
    ngPlus: { count: 0, smuggledTools: {}, modifiers: [] },
    rngState: rng.state,
    microMilestoneCursor: 0,
    lastManualTick: -1e9,
    lastActionTick: {},
    manualWindow: {},
    locks: {},
    prevTickRates: {},
    craneWindow: [0, 0],
    finished: false,
    stats: { manualActions: 0, anomaliesClaimed: 0, liquidations: 0, crashes: 0, offlineSeconds: 0, actReachedTick: { "1": 0 } },
    timeScale: 1,
  };
  // Rungs already true at the start (floor 1 unlocked) are not announced.
  while (save.microMilestoneCursor < MILESTONES.length && rungDone(save, MILESTONES[save.microMilestoneCursor])) save.microMilestoneCursor++;
  return save;
}

export const cloneSave = (s: UpSave): UpSave => structuredClone(s);

// ---------------------------------------------------------------------------
// Small helpers

function clamp(v: number, events: UpEvent[], what: string): number {
  if (Number.isNaN(v)) {
    events.push({ type: "warning", message: `${what} was not a number; set to 0.` });
    return 0;
  }
  if (v < 0) return 0;
  if (v > MAX) {
    events.push({ type: "warning", message: `${what} hit the number ceiling and was clamped.` });
    return MAX;
  }
  return v;
}
const warn = (events: UpEvent[], message: string) => events.push({ type: "warning", message });
const addCoins = (s: UpSave, amount: number, events: UpEvent[]) => {
  s.currency = clamp(s.currency + amount, events, "Cash");
  s.lifetimeEarnings = clamp(s.lifetimeEarnings + amount, events, "Lifetime earnings");
};
const actCleared = (s: UpSave, act: number) => industriesOfAct(act).filter((d) => d.id !== FINALE_ID).every((d) => s.industries[d.id].automated && s.industries[d.id].owned >= 1);

export const canAct = (s: UpSave, d: IndustryDef) => s.industries[d.id].unlocked && (d.act === s.currentAct || hasSmuggled(s, "smuggled_cosmic_tongs"));
/** Act 10 compression is open once Industry 49 is automated (§8.8). */
export const compressionOpen = (s: UpSave) => s.industries[FLOORS[48].id].automated;
export const finaleReady = (s: UpSave) =>
  !s.finished && FLOORS.every((d) => s.industries[d.id].automated) && [1, 2, 3, 4, 5, 6, 7, 8, 9].every((a) => s.compressedActs.includes(a)) && s.resources.mass >= MASS_TO_FINALE;

/** After a floor is automated: unlock the next floor, clear the Act, unlock the next Act, grant CP. */
function onAutomated(s: UpSave, d: IndustryDef, events: UpEvent[]) {
  s.constellationPoints += 1;
  const next = INDUSTRIES[d.g]; // g is 1-based, so this is floor g+1
  if (next && next.act === d.act && !s.industries[next.id].unlocked) s.industries[next.id].unlocked = true;
  if (d.act < 10 && !s.clearedActs.includes(d.act) && actCleared(s, d.act)) {
    s.clearedActs.push(d.act);
    s.constellationPoints += 5;
    events.push({ type: "milestone", id: `act_cleared_${d.act}` });
    const first = industriesOfAct(d.act + 1)[0];
    s.industries[first.id].unlocked = true;
    if (s.unlockedActs < d.act + 1) {
      s.unlockedActs = d.act + 1;
      s.stats.actReachedTick[String(d.act + 1)] = s.tick;
      events.push({ type: "milestone", id: `act_unlocked_${d.act + 1}` });
    }
  }
}

// ---------------------------------------------------------------------------
// Commands

function applyCommand(s: UpSave, c: UpCommand, events: UpEvent[], rng: Rng) {
  switch (c.type) {
    case "manualAction": {
      const d = INDUSTRY_BY_ID.get(c.industryId);
      if (!d || d.archetype === "special") return warn(events, "That floor has no minigame.");
      if (!canAct(s, d)) return warn(events, `${d.name} is not reachable right now.`);
      if ((s.locks[d.id] ?? -1) > s.tick) return warn(events, `${d.name} is cooling down after an overheat.`);
      const sec = Math.floor(c.tick / TICK_HZ);
      const w = s.manualWindow[d.id];
      if (w && w[0] === sec && w[1] >= MANUAL_RATE_LIMIT) return void events.push({ type: "rateLimited", industryId: d.id });
      s.manualWindow[d.id] = w && w[0] === sec ? [sec, w[1] + 1] : [sec, 1];
      const st = s.industries[d.id];
      const win = ARCHETYPES[d.archetype].streakWindowS;
      const last = s.lastActionTick[d.id];
      st.streak = win === null ? 0 : last !== undefined && c.tick - last <= win * TICK_HZ ? st.streak + 1 : 1;
      s.lastActionTick[d.id] = c.tick;
      s.lastManualTick = Math.max(s.lastManualTick, c.tick);
      const q = Number.isFinite(c.quality) ? Math.max(0, Math.min(1, c.quality)) : 0;
      st.bestQuality = Math.max(st.bestQuality, q);
      const qte = c.meta?.qte;
      let pay = qte === "fail" ? 0 : manualPayout(s, d, qte === "success" ? 1 : q, st.streak, c.meta?.assist === true) * (qte === "success" ? QTE_PAY_MULT : 1);
      // Floor XP and levels (Phase 6): earned only here, by hand. No maximum level.
      st.xp += xpFor(q, qte);
      while (st.xp >= xpNeed(st.level)) {
        st.xp -= xpNeed(st.level);
        st.level += 1;
        events.push({ type: "milestone", id: `level_${String(d.g).padStart(2, "0")}_${st.level}` });
      }
      if (d.act === 3 && c.meta?.heatRun) s.meters.purity = Math.min(1, s.meters.purity + 0.1 * Math.max(0, c.meta.heatRun));
      pay *= speedPenalty(s.timeScale);
      if (c.meta?.overheat) {
        pay *= 0.75;
        s.locks[d.id] = s.tick + 3 * TICK_HZ;
      }
      if (hypeActive(s)) {
        let gain = 0.4;
        if (d.act === 4 && win !== null && st.streak > 0 && st.streak % 5 === 0) gain += 1.2; // a completed order
        s.meters.hype = Math.min(hypeCap(s), s.meters.hype + gain * hypeGainMult(s));
      }
      s.stats.manualActions++;
      if (s.compressedActs.includes(d.act)) s.resources.mass = clamp(s.resources.mass + pay / MASS_RATE, events, "Mass");
      else addCoins(s, pay, events);
      events.push({ type: "income", amount: pay, sourceId: d.id });
      return;
    }
    case "buyFloor": {
      const d = INDUSTRY_BY_ID.get(c.industryId);
      if (!d || d.id === FINALE_ID) return warn(events, "That floor can't be bought.");
      if (!s.industries[d.id].unlocked) return warn(events, `${d.name} is locked.`);
      if (!(c.mode === "max" || c.mode === 1 || c.mode === 10 || c.mode === 100)) return warn(events, "Unknown buy mode.");
      const { n, cost } = nextCost(s, d, c.mode);
      const mass = pricedInMass(s, d);
      const cash = mass ? s.resources.mass : s.currency;
      if (n <= 0) return warn(events, `Can't afford any ${d.name}.`);
      if (cost > cash) return warn(events, `Need ${mass ? `${formatNumber(cost - cash)} Mass` : formatMoney(cost - cash)} more to buy ${n} ${d.name}.`);
      if (mass) s.resources.mass = Math.max(0, cash - cost);
      else s.currency = Math.max(0, cash - cost);
      s.industries[d.id].owned += n;
      return;
    }
    case "assignBot": {
      const d = INDUSTRY_BY_ID.get(c.industryId);
      if (!d || d.id === FINALE_ID || !BOTS[c.bot]) return warn(events, "Bots can't go there.");
      const st = s.industries[d.id];
      if (!st.unlocked || st.owned < 1) return warn(events, `Own at least one ${d.name} first.`);
      if (st.bots[c.bot]) return warn(events, `${d.name} already has that bot.`);
      if (c.bot === "haul" && st.level < AUTO_LEVEL) return warn(events, `Work ${d.name} by hand to level ${AUTO_LEVEL} to unlock its Haul bot.`);
      if (c.bot !== "haul" && botSlotsUsed(s) >= botSlots(s)) return warn(events, "No free Feeder/Sorter slots.");
      const cost = botCost(s, d, c.bot);
      const mass = pricedInMass(s, d);
      const cash = mass ? s.resources.mass : s.currency;
      if (cost > cash) return warn(events, `Need ${mass ? `${formatNumber(cost - cash)} Mass` : formatMoney(cost - cash)} more for that bot.`);
      if (mass) s.resources.mass -= cost;
      else s.currency -= cost;
      st.bots[c.bot] = true;
      if (c.bot === "haul") {
        st.automated = true;
        st.tunedCeiling = ceiling(st.level);
        onAutomated(s, d, events);
      }
      return;
    }
    case "buyLegacyTool": {
      const legacy = LEGACY_TOOLS.find((t) => t.id === c.toolId);
      if (legacy) {
        const r = s.legacyTools[legacy.id] ?? 0;
        if (r >= LEGACY_MAX_RANK) return warn(events, `${legacy.name} is at full rank.`);
        const cost = legacyRankCost(r + 1);
        if (s.equity < cost) return warn(events, `Need ${cost} Equity.`);
        s.equity -= cost;
        s.legacyTools[legacy.id] = r + 1;
        return;
      }
      const sm = SMUGGLED_TOOLS.find((t) => t.id === c.toolId);
      if (!sm) return warn(events, "Unknown tool.");
      if (s.ngPlus.count < 1) return warn(events, "Smuggled Tools open in NG+.");
      if (hasSmuggled(s, sm.id)) return warn(events, `You already have ${sm.name}.`);
      if (s.equity < sm.cost) return warn(events, `Need ${sm.cost} Equity.`);
      s.equity -= sm.cost;
      s.ngPlus.smuggledTools[sm.id] = 1;
      return;
    }
    case "buyConstellation": {
      const n = NODE_BY_ID.get(c.nodeId);
      if (!n) return warn(events, "Unknown constellation node.");
      if (s.constellationNodes.includes(n.id)) return warn(events, "Already bought.");
      if (n.excludes && s.constellationNodes.includes(n.excludes)) return warn(events, "The other choice is already taken.");
      if (n.act > s.unlockedActs) return warn(events, "That Act isn't unlocked yet.");
      if (s.constellationPoints < n.cost) return warn(events, `Need ${n.cost} CP.`);
      s.constellationPoints -= n.cost;
      s.constellationNodes.push(n.id);
      return;
    }
    case "liquidateMarket": {
      const m = s.market;
      if (s.unlockedActs < 7) return warn(events, "The market opens in Act 7.");
      if (m.phase === "cooldown" || m.phase === "crash") return warn(events, "The market is resetting.");
      if (!(m.position > 0)) return warn(events, "No position to liquidate.");
      // The position was earned with the time-speed penalty already applied; it is not applied twice.
      const value = clamp(m.position * m.index, events, "Liquidation");
      addCoins(s, value, events);
      s.equity = clamp(s.equity + equityFor(value, EQUITY_BASE), events, "Equity");
      s.market = { ...m, position: 0, lastLiquidatedValue: value, phase: "cooldown", phaseStartedTick: s.tick };
      s.stats.liquidations++;
      events.push({ type: "income", amount: value, sourceId: "market" }, { type: "marketPhase", phase: "cooldown" });
      return;
    }
    case "claimAnomaly": {
      const a = s.anomalies.active.find((x) => x.id === c.anomalyId);
      if (!a) return warn(events, "That anomaly is gone.");
      claim(s, a, events);
      return;
    }
    case "compressAct": {
      if (!compressionOpen(s)) return warn(events, "Compression opens after Timeline Patent Licensing is automated.");
      if (!Number.isInteger(c.act) || c.act < 1 || c.act > 9) return warn(events, "Only Acts 1–9 can be compressed.");
      if (!s.clearedActs.includes(c.act)) return warn(events, `Act ${c.act} isn't cleared.`);
      if (s.compressedActs.includes(c.act)) return warn(events, `Act ${c.act} is already compressed.`);
      s.compressedActs.push(c.act);
      s.resources.mass = clamp(s.resources.mass + 10 * c.act, events, "Mass");
      events.push({ type: "milestone", id: `compressed_${c.act}` });
      return;
    }
    case "triggerUniversalLiquidation": {
      if (!finaleReady(s)) return warn(events, "Universal Liquidation needs every floor automated, Acts 1–9 compressed and 450 Mass.");
      const f = s.industries[FINALE_ID];
      f.unlocked = true;
      f.owned = 1;
      f.automated = true;
      f.bots.haul = true;
      s.finished = true;
      if (!s.clearedActs.includes(10)) s.clearedActs.push(10);
      s.equity = clamp(s.equity + FINALE_EQUITY, events, "Equity");
      s.stats.actReachedTick.finale = s.tick;
      events.push({ type: "milestone", id: "universal_liquidation" });
      return;
    }
    case "startNgPlus": {
      if (!s.finished) return warn(events, "NG+ opens after Universal Liquidation.");
      Object.assign(s, ngPlusReset(s, rng));
      events.push({ type: "milestone", id: `ng_plus_${s.ngPlus.count}` });
      return;
    }
    case "retuneFloor": {
      const d = INDUSTRY_BY_ID.get(c.industryId);
      if (!d || d.id === FINALE_ID) return warn(events, "That floor can't be tuned.");
      const st = s.industries[d.id];
      if (!st.automated) return warn(events, `${d.name} has no Haul bot to tune.`);
      const top = ceiling(st.level);
      if (st.tunedCeiling >= top) return warn(events, `${d.name} already runs at its ceiling.`);
      st.tunedCeiling = top;
      events.push({ type: "milestone", id: `retuned_${String(d.g).padStart(2, "0")}_${st.level}` });
      return;
    }
    case "buyFloorUpgrade": {
      const d = INDUSTRY_BY_ID.get(c.industryId);
      if (!d || d.id === FINALE_ID) return warn(events, "That floor has no upgrades.");
      if (!(c.track === "precision" || c.track === "yield" || c.track === "drive")) return warn(events, "Unknown upgrade.");
      const st = s.industries[d.id];
      if (upgradePoints(st) < 1) return warn(events, `Level ${d.name} up by hand to earn an upgrade point.`);
      st.upgrades[c.track] += 1;
      return;
    }
    case "setTimeScale": {
      if (!isTimeScale(c.scale)) return warn(events, "Time speed must be 1×, 2×, 5×, 10× or 100×.");
      s.timeScale = c.scale;
      return;
    }
    case "selectAct": {
      if (!Number.isInteger(c.act) || c.act < 1 || c.act > s.unlockedActs) return warn(events, "That Act isn't unlocked.");
      s.currentAct = c.act;
      return;
    }
    default:
      warn(events, `Unknown command type: ${String((c as { type?: unknown }).type)}`);
  }
}

function claim(s: UpSave, a: UpSave["anomalies"]["active"][number], events: UpEvent[]) {
  const amount = clamp(a.multiple * totalIncome(s) * speedPenalty(s.timeScale), events, "Anomaly payout");
  addCoins(s, amount, events);
  s.anomalies.active = s.anomalies.active.filter((x) => x.id !== a.id);
  s.stats.anomaliesClaimed++;
  events.push({ type: "income", amount, sourceId: a.id });
}

/** §8.5 NG+ matrix: what persists and what resets. */
function ngPlusReset(s: UpSave, rng: Rng): UpSave {
  const fresh = newSave(s.slotId, s.createdAt, rng.next() * 4294967296);
  const count = s.ngPlus.count + 1;
  return {
    ...fresh,
    lastSavedAt: s.lastSavedAt,
    tick: s.tick,
    equity: s.equity,
    legacyTools: { ...s.legacyTools },
    constellationNodes: [...s.constellationNodes],
    constellationPoints: s.constellationPoints,
    ngPlus: { count, smuggledTools: { ...s.ngPlus.smuggledTools }, modifiers: ["half_cost_acts_1_2", "wide_peak", "rare_anomaly_3pct"] },
    market: { ...newMarket(rng, true, s.tick) },
    anomalies: { nextSpawnTick: s.tick + Math.round(rng.range(90, 180) * TICK_HZ), active: [] },
    rngState: rng.state,
    stats: { ...fresh.stats, actReachedTick: { "1": s.tick } },
  };
}

// ---------------------------------------------------------------------------
// Milestones

function rungDone(s: UpSave, m: Milestone): boolean {
  const st = s.industries[m.target];
  switch (m.kind) {
    case "unlock": return st.unlocked;
    case "owned": return st.owned >= (m.n ?? 1) || st.automated;
    case "haul": return st.automated;
    case "slot": return ownedIndustries(s) >= INDUSTRY_BY_ID.get(m.target)!.g;
    case "trophy": return s.clearedActs.includes(Number(m.target));
    case "compress": return s.compressedActs.includes(Number(m.target));
    case "finale": return s.finished;
  }
}
export const nextMilestone = (s: UpSave): Milestone | null => MILESTONES[s.microMilestoneCursor] ?? null;

/**
 * Owned-count rungs on every floor, alongside the fixed ladder (§9.3): every 5 up to 50, every 10 up to 100,
 * then every 25, with no top. They keep the gap between micro-milestones short inside long Acts.
 */
export function ownedStepAfter(owned: number, act = 1): number {
  // Late Acts buy slowly (growth 1.13), so every unit there is a rung.
  if (act >= 8) return Math.floor(owned) + 1;
  if (owned < 50) return (Math.floor(owned / 5) + 1) * 5;
  if (owned < 100) return (Math.floor(owned / 10) + 1) * 10;
  return (Math.floor(owned / 25) + 1) * 25;
}
const stepsCrossed = (from: number, to: number, act: number) => {
  const out: number[] = [];
  for (let n = ownedStepAfter(from, act); n <= to && out.length < 50; n = ownedStepAfter(n, act)) out.push(n);
  return out;
};

/** The quickest owned rung to reach right now: floor, target count and seconds of current income it needs. */
export function quickGoal(s: UpSave): { d: IndustryDef; n: number; seconds: number } | null {
  let best: { d: IndustryDef; n: number; seconds: number } | null = null;
  const income = Math.max(1e-300, totalIncome(s));
  for (const d of FLOORS) {
    const st = s.industries[d.id];
    // Only floors in the focused Act: an old Act's cheap floor is never a meaningful goal late in the game.
    if (d.act !== s.currentAct || !st.unlocked || s.compressedActs.includes(d.act) || pricedInMass(s, d)) continue;
    const n = ownedStepAfter(st.owned, d.act);
    const need = Math.max(0, nextCost(s, d, (n - st.owned) as 1).cost - s.currency);
    const seconds = need / income;
    if (!best || seconds < best.seconds) best = { d, n, seconds };
  }
  return best;
}

// ---------------------------------------------------------------------------
// The step

interface StepOptions { offline: boolean }

export function step(save: UpSave, commands: UpCommand[], dtTicks: number): { save: UpSave; events: UpEvent[] } {
  return stepCore(save, commands, dtTicks, { offline: false });
}

function stepCore(save: UpSave, commands: UpCommand[], dtTicks: number, opt: StepOptions): { save: UpSave; events: UpEvent[] } {
  const s = cloneSave(save);
  const events: UpEvent[] = [];
  const rng = new Rng(s.rngState >>> 0);
  const dt = Math.max(0, Math.floor(Number.isFinite(dtTicks) ? dtTicks : 0));

  const ownedBefore = FLOORS.map((d) => s.industries[d.id].owned);
  // 1. Commands, in order received.
  for (const c of commands) {
    if (!c || typeof c !== "object" || !COMMAND_TYPES.includes((c as UpCommand).type)) {
      warn(events, `Rejected unknown command: ${JSON.stringify((c as { type?: unknown })?.type ?? null)}`);
      continue;
    }
    applyCommand(s, c, events, rng);
  }

  if (dt > 0) {
    const dtS = dt / TICK_HZ;
    s.tick += dt;
    const rateMult = opt.offline ? OFFLINE_RATE : 1;
    // Offline: meters reset first so income uses steady-state values (§15).
    if (opt.offline) {
      s.meters.hype = 0;
      s.meters.purity = 0;
      s.anomalies.active = [];
    }
    // 2–3. Income, reading prevTickRates for cross-floor terms.
    const rates: Record<string, number> = {};
    let coins = 0;
    let held = 0;
    let mass = 0;
    const holdingNow = !opt.offline && s.unlockedActs >= 7 && holding(s.market);
    for (const d of FLOORS) {
      const st = s.industries[d.id];
      if (!st.unlocked || st.owned <= 0) {
        rates[d.id] = 0;
        continue;
      }
      const t = floorTerms(s, d); // cross-floor terms inside read s.prevTickRates (still last tick's)
      const r = clamp(floorIncome(s, d, t), events, `${d.name} rate`);
      rates[d.id] = r;
      const earned = r * dtS * rateMult * (opt.offline ? 1 : speedPenalty(s.timeScale));
      if (d.produces) s.resources[d.produces] = clamp(s.resources[d.produces] + st.owned * dtS * rateMult, events, d.produces);
      if (s.compressedActs.includes(d.act)) mass += earned / MASS_RATE;
      else if (d.act === 7 && holdingNow) held += earned;
      else coins += earned;
    }
    if (coins > 0) {
      addCoins(s, coins, events);
      events.push({ type: "income", amount: coins, sourceId: "floors" });
    }
    if (held > 0) s.market.position = clamp(s.market.position + held, events, "Market position");
    if (mass > 0) s.resources.mass = clamp(s.resources.mass + mass, events, "Mass");

    // 4. Meters and market.
    if (!opt.offline) {
      if (s.tick - s.lastManualTick > 2 * TICK_HZ) {
        s.meters.hype *= 0.9 ** dtS;
        if (s.meters.hype < 0.02) s.meters.hype = 0;
      }
      s.meters.purity = Math.max(0, s.meters.purity - 0.02 * dtS);
      if (s.unlockedActs >= 7) {
        const r = stepMarket(s.market, dtS, s.tick, rng, s.ngPlus.count > 0);
        if (r.crashed) {
          const kept = r.market.position * (1 - crashLoss(s));
          addCoins(s, kept, events);
          r.market.position = 0;
          s.stats.crashes++;
        }
        s.market = r.market;
        for (const p of r.entered) events.push({ type: "marketPhase", phase: p });
      }
    }
    s.meters.power = powerSatisfaction(s).s;

    // 5. Anomalies (active play only).
    if (!opt.offline) {
      s.anomalies.active = s.anomalies.active.filter((a) => a.expiresTick > s.tick);
      if (s.tick >= s.anomalies.nextSpawnTick) {
        const rare = (s.ngPlus.count > 0 ? 0.03 : 0.01) * (1 + 0.05 * FLOORS.filter((d) => s.industries[d.id].bots.sorter).length);
        const x = rng.next();
        let multiple = 3;
        if (x < rare) multiple = 250;
        else {
          const y = (x - rare) / (1 - rare);
          let acc = 0;
          for (const row of ANOMALY_TABLE.slice(0, 3)) {
            acc += row.chance / (1 - ANOMALY_TABLE[3].chance);
            if (y < acc) {
              multiple = row.multiple;
              break;
            }
          }
        }
        const a = { id: `an_${s.tick}`, spawnTick: s.tick, multiple, expiresTick: s.tick + 12 * TICK_HZ };
        s.anomalies.active.push(a);
        s.anomalies.nextSpawnTick = s.tick + Math.round(rng.range(90, 180) * TICK_HZ);
        events.push({ type: "anomalySpawned", id: a.id });
        if (hasSmuggled(s, "smuggled_pocket_crane")) {
          const cycle = Math.floor(s.tick / (600 * TICK_HZ));
          if (s.craneWindow[0] !== cycle) s.craneWindow = [cycle, 0];
          if (s.craneWindow[1] < 2) {
            s.craneWindow = [cycle, s.craneWindow[1] + 1];
            claim(s, a, events);
          }
        }
      }
    }

    // 6. Settle rates for the next tick.
    for (const d of FLOORS) s.prevTickRates[d.id] = clamp(rates[d.id] ?? 0, events, "Rate");
    const total = totalIncome(s);
    if (total > s.peakIncomePerSec) s.peakIncomePerSec = total;
  }

  FLOORS.forEach((d, k) => {
    const now = s.industries[d.id].owned;
    if (now > ownedBefore[k]) for (const n of stepsCrossed(ownedBefore[k], now, d.act)) events.push({ type: "milestone", id: `own_${String(d.g).padStart(2, "0")}_${n}` });
  });
  while (s.microMilestoneCursor < MILESTONES.length && rungDone(s, MILESTONES[s.microMilestoneCursor])) {
    events.push({ type: "milestone", id: MILESTONES[s.microMilestoneCursor].id });
    s.microMilestoneCursor++;
  }
  s.rngState = rng.state;
  return { save: s, events };
}

// ---------------------------------------------------------------------------
// Offline (§15)

export interface OfflineReport { secondsAway: number; secondsCounted: number; earned: number; bestFloor: string | null; clockSkew: boolean }

/** Applies time away. `nowMs` is passed in so the engine stays pure. */
export function applyOffline(save: UpSave, nowMs: number): { save: UpSave; events: UpEvent[]; report: OfflineReport } {
  const last = Date.parse(save.lastSavedAt);
  const events: UpEvent[] = [];
  if (!Number.isFinite(last) || nowMs < last) {
    const s = cloneSave(save);
    s.lastSavedAt = new Date(nowMs).toISOString();
    warn(events, "The clock moved backwards; no offline time was added.");
    return { save: s, events, report: { secondsAway: 0, secondsCounted: 0, earned: 0, bestFloor: null, clockSkew: true } };
  }
  const away = (nowMs - last) / 1000;
  const counted = Math.min(away, offlineCapS(save));
  let s = save;
  const startCash = save.currency;
  const per: Record<string, number> = {};
  let left = Math.floor(counted);
  // Market and anomalies are frozen; hype and purity reset (handled in stepCore's offline branch).
  const frozenMarket = save.market;
  while (left > 0) {
    const chunk = Math.min(OFFLINE_STEP_S, left);
    const r = stepCore(s, [], chunk * TICK_HZ, { offline: true });
    for (const d of FLOORS) per[d.id] = (per[d.id] ?? 0) + (r.save.prevTickRates[d.id] ?? 0) * chunk * OFFLINE_RATE;
    s = r.save;
    events.push(...r.events.filter((e) => e.type !== "income"));
    left -= chunk;
  }
  s = cloneSave(s);
  s.market = { ...frozenMarket };
  s.lastSavedAt = new Date(nowMs).toISOString();
  s.stats.offlineSeconds += counted;
  let bestFloor: string | null = null;
  for (const d of FLOORS) if ((per[d.id] ?? 0) > 0 && (bestFloor === null || per[d.id] > per[bestFloor])) bestFloor = d.id; // FLOORS is in Act order, so ties go to the lower Act
  return { save: s, events, report: { secondsAway: away, secondsCounted: counted, earned: Math.max(0, s.currency - startCash), bestFloor, clockSkew: false } };
}

/** Convenience for views and the bot sim: every floor's live terms. */
export function floorView(s: UpSave, d: IndustryDef) {
  const t = floorTerms(s, d);
  return { ...t, income: floorIncome(s, d, t), next1: nextCost(s, d, 1), haulCost: botCost(s, d, "haul") };
}
