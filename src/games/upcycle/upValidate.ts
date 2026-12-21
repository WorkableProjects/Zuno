/**
 * validateUpSave (PLAN.md §14 repair policy). Hand-written, pure, no dependencies.
 * Returns { ok, save, warnings } for a loadable (possibly repaired) save, or { ok: false, errors }.
 * It never executes anything from the input and never half-writes: it builds a fresh save and copies
 * checked values onto it.
 */
import { CONSTELLATION, FLOORS, INDUSTRIES, INDUSTRY_BY_ID, LEGACY_MAX_RANK, LEGACY_TOOLS, MILESTONES, RESOURCE_IDS, RETIRED_IDS, SMUGGLED_TOOLS } from "./upData";
import { UPCYCLE_SAVE_VERSION, newSave } from "./upEngine";
import { AUTO_LEVEL, ceiling, levelFor } from "./upEconomy";
import { seedFromString } from "./upRng";
import type { UpSave } from "./upTypes";

export type LoadOutcome = { ok: true; save: UpSave; warnings: string[] } | { ok: false; errors: string[] };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const MAX = Number.MAX_VALUE;
const PHASES = ["accumulate", "hype", "peak", "crash", "cooldown"] as const;

/** Maps a possibly retired id to its current id, or null to drop it. */
function resolveId(id: string, known: (x: string) => boolean, warnings: string[], what: string): string | null {
  if (known(id)) return id;
  if (Object.prototype.hasOwnProperty.call(RETIRED_IDS, id)) {
    const to = RETIRED_IDS[id];
    if (to && known(to)) {
      warnings.push(`Renamed ${what} ${id} to ${to}.`);
      return to;
    }
    warnings.push(`Dropped retired ${what} ${id}.`);
    return null;
  }
  warnings.push(`Dropped unknown ${what} ${id}.`);
  return null;
}

export function validateUpSave(raw: unknown): LoadOutcome {
  if (!isObj(raw) || !("saveVersion" in raw)) return { ok: false, errors: ["This isn't an UPCYCLE save (no save version)."] };
  if (typeof raw.saveVersion !== "number" || !Number.isFinite(raw.saveVersion)) return { ok: false, errors: ["The save version is damaged."] };
  if (raw.saveVersion > UPCYCLE_SAVE_VERSION) return { ok: false, errors: ["This save was made by a newer version of UPCYCLE. Update the game to load it."] };
  const r = migrateSave(raw);
  const w: string[] = [];
  const fromVersion = raw.saveVersion as number;
  if (fromVersion < UPCYCLE_SAVE_VERSION) w.push(`Upgraded from save format ${fromVersion} to ${UPCYCLE_SAVE_VERSION}: floors got levels matching what they own.`);

  /** Number repair: NaN/Infinity/non-numeric -> default; negative -> 0; > MAX -> MAX; optional floor. */
  const num = (x: unknown, def: number, label: string, opts: { int?: boolean; lo?: number; hi?: number } = {}): number => {
    if (x === undefined) return def;
    if (typeof x !== "number" || Number.isNaN(x)) {
      w.push(`${label} was not a number; reset to ${def}.`);
      return def;
    }
    let v = x;
    if (!Number.isFinite(v)) {
      if (v === Infinity) {
        w.push(`${label} was infinite; clamped.`);
        v = MAX;
      } else {
        w.push(`${label} was negative infinity; reset to ${def}.`);
        return def;
      }
    }
    const lo = opts.lo ?? 0;
    if (v < lo) {
      w.push(`${label} was below ${lo}; clamped.`);
      v = lo;
    }
    if (opts.hi !== undefined && v > opts.hi) {
      w.push(`${label} was above ${opts.hi}; clamped.`);
      v = opts.hi;
    }
    if (opts.int && !Number.isInteger(v)) {
      w.push(`${label} was not a whole number; rounded down.`);
      v = Math.floor(v);
    }
    return v;
  };

  const createdAt = typeof r.createdAt === "string" && Number.isFinite(Date.parse(r.createdAt)) ? r.createdAt : new Date(0).toISOString();
  if (createdAt !== r.createdAt) w.push("The creation date was missing or invalid.");
  const slot = r.slotId === 1 || r.slotId === 2 || r.slotId === 3 ? r.slotId : 1;
  if (slot !== r.slotId) w.push("The slot number was invalid; set to 1.");
  const s = newSave(slot, createdAt);
  s.lastSavedAt = typeof r.lastSavedAt === "string" && Number.isFinite(Date.parse(r.lastSavedAt)) ? r.lastSavedAt : createdAt;
  s.tick = num(r.tick, 0, "Tick", { int: true });
  s.currency = num(r.currency, 0, "Cash");
  s.lifetimeEarnings = num(r.lifetimeEarnings, 0, "Lifetime earnings");
  s.peakIncomePerSec = num(r.peakIncomePerSec, 0, "Peak income");
  s.equity = num(r.equity, 0, "Equity", { int: true });
  s.constellationPoints = num(r.constellationPoints, 0, "Constellation points", { int: true });
  s.microMilestoneCursor = num(r.microMilestoneCursor, 0, "Milestone cursor", { int: true, hi: MILESTONES.length });
  s.finished = r.finished === true;
  s.timeScale = [1, 2, 5, 10, 100].includes(r.timeScale as number) ? (r.timeScale as number) : 1;
  if (r.timeScale !== undefined && s.timeScale !== r.timeScale) w.push("The time speed was invalid; set to 1×.");

  // Industries.
  if (isObj(r.industries)) {
    for (const [rawId, v] of Object.entries(r.industries)) {
      const id = resolveId(rawId, (x) => INDUSTRY_BY_ID.has(x), w, "industry");
      if (!id || !isObj(v)) continue;
      const st = s.industries[id];
      const name = INDUSTRY_BY_ID.get(id)!.name;
      st.owned = num(v.owned, 0, `${name} owned`, { int: true });
      st.unlocked = v.unlocked === true || st.unlocked;
      const bots = isObj(v.bots) ? v.bots : {};
      st.bots = { haul: bots.haul === true, feeder: bots.feeder === true, sorter: bots.sorter === true };
      st.automated = v.automated === true;
      st.streak = num(v.streak, 0, `${name} streak`, { int: true });
      st.bestQuality = num(v.bestQuality, 0, `${name} best quality`, { hi: 1 });
      if (st.owned > 0 && !st.unlocked) {
        st.unlocked = true;
        w.push(`${name} was owned but locked; unlocked it.`);
      }
      if (st.automated && !st.bots.haul) {
        st.automated = false;
        w.push(`${name} was marked automated without a Haul bot; cleared.`);
      }
      if (st.bots.haul && !st.automated) st.automated = true;
      // Phase 6 manual progression (format 2). A format-1 save gets enough levels that nothing it owns goes idle.
      if (fromVersion < 2) {
        st.level = Math.max(levelFor(st.owned), st.automated ? AUTO_LEVEL : 0);
        st.xp = 0;
        st.tunedCeiling = st.automated ? ceiling(st.level) : 0;
      } else {
        st.level = num(v.level, 0, `${name} level`, { int: true, hi: 10000 });
        st.xp = num(v.xp, 0, `${name} XP`);
        st.tunedCeiling = num(v.tunedCeiling, st.automated ? ceiling(st.level) : 0, `${name} tuned ceiling`, { int: true });
        if (st.automated && st.tunedCeiling === 0) {
          st.tunedCeiling = ceiling(st.level);
          w.push(`${name} was automated with no tuned ceiling; tuned it to its level.`);
        }
        if (st.tunedCeiling > ceiling(st.level)) {
          st.tunedCeiling = ceiling(st.level);
          w.push(`${name} was tuned above its ceiling; clamped.`);
        }
      }
      const up = isObj(v.upgrades) ? v.upgrades : {};
      st.upgrades = { precision: num(up.precision, 0, `${name} Precision`, { int: true }), yield: num(up.yield, 0, `${name} Yield`, { int: true }), drive: num(up.drive, 0, `${name} Drive`, { int: true }) };
      const spent = st.upgrades.precision + st.upgrades.yield + st.upgrades.drive;
      if (spent > st.level) {
        st.upgrades = { precision: 0, yield: 0, drive: 0 };
        w.push(`${name} had more upgrades than levels; refunded them.`);
      }
    }
  } else w.push("The industries were missing; started fresh.");

  // Resources.
  if (isObj(r.resources)) for (const id of RESOURCE_IDS) s.resources[id] = num(r.resources[id], 0, `Resource ${id}`);
  if (isObj(r.meters)) {
    s.meters.hype = num(r.meters.hype, 0, "Hype", { hi: 10 });
    s.meters.purity = num(r.meters.purity, 0, "Purity", { hi: 1 });
    s.meters.power = num(r.meters.power, 1, "Power", { hi: 1 });
    s.meters.heat = num(r.meters.heat, 0, "Heat", { hi: 100 });
  }

  // Acts.
  s.unlockedActs = num(r.unlockedActs, 1, "Unlocked Acts", { int: true, lo: 1, hi: 10 });
  const cleared = Array.isArray(r.clearedActs) ? r.clearedActs.filter((a): a is number => Number.isInteger(a) && a >= 1 && a <= 10) : [];
  s.clearedActs = [...new Set(cleared.filter((a) => a <= s.unlockedActs))];
  if (s.clearedActs.length !== (Array.isArray(r.clearedActs) ? r.clearedActs.length : 0)) w.push("Some cleared Acts weren't unlocked; removed them.");
  const cur = num(r.currentAct, 1, "Current Act", { int: true, lo: 1, hi: 10 });
  s.currentAct = cur;
  if (cur > s.unlockedActs) {
    s.currentAct = s.unlockedActs;
    w.push("The current Act wasn't unlocked; moved to the highest unlocked Act.");
  }
  s.compressedActs = Array.isArray(r.compressedActs) ? [...new Set(r.compressedActs.filter((a): a is number => Number.isInteger(a) && a >= 1 && a <= 9 && s.clearedActs.includes(a)))] : [];

  // Legacy, constellation, NG+.
  if (isObj(r.legacyTools)) {
    for (const [rawId, v] of Object.entries(r.legacyTools)) {
      const id = resolveId(rawId, (x) => LEGACY_TOOLS.some((t) => t.id === x), w, "legacy tool");
      if (id) s.legacyTools[id] = num(v, 0, `Legacy ${id}`, { int: true, hi: LEGACY_MAX_RANK });
    }
  }
  if (Array.isArray(r.constellationNodes)) {
    for (const x of r.constellationNodes) {
      if (typeof x !== "string") continue;
      const id = resolveId(x, (y) => CONSTELLATION.some((n) => n.id === y), w, "constellation node");
      if (id && !s.constellationNodes.includes(id)) s.constellationNodes.push(id);
    }
  }
  if (isObj(r.ngPlus)) {
    s.ngPlus.count = num(r.ngPlus.count, 0, "NG+ count", { int: true });
    if (isObj(r.ngPlus.smuggledTools)) for (const [rawId, v] of Object.entries(r.ngPlus.smuggledTools)) {
      const id = resolveId(rawId, (x) => SMUGGLED_TOOLS.some((t) => t.id === x), w, "smuggled tool");
      if (id) s.ngPlus.smuggledTools[id] = num(v, 0, `Smuggled ${id}`, { int: true, hi: 1 });
    }
    s.ngPlus.modifiers = Array.isArray(r.ngPlus.modifiers) ? r.ngPlus.modifiers.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
  }

  // Market.
  if (isObj(r.market)) {
    const m = r.market;
    s.market.phase = PHASES.includes(m.phase as (typeof PHASES)[number]) ? (m.phase as (typeof PHASES)[number]) : "accumulate";
    s.market.index = num(m.index, 1, "Market index", { lo: 1, hi: 100 });
    s.market.peakTarget = num(m.peakTarget, 3, "Market peak", { lo: 1.5, hi: 10 });
    s.market.position = num(m.position, 0, "Market position");
    s.market.lastLiquidatedValue = num(m.lastLiquidatedValue, 0, "Last liquidation");
    s.market.phaseStartedTick = num(m.phaseStartedTick, 0, "Market phase tick", { int: true });
  }
  if (isObj(r.anomalies)) {
    s.anomalies.nextSpawnTick = num(r.anomalies.nextSpawnTick, s.anomalies.nextSpawnTick, "Next anomaly", { int: true });
    s.anomalies.active = Array.isArray(r.anomalies.active)
      ? r.anomalies.active.filter(isObj).filter((a) => typeof a.id === "string" && [3, 10, 50, 250].includes(a.multiple as number) && typeof a.expiresTick === "number" && typeof a.spawnTick === "number").map((a) => ({ id: String(a.id).slice(0, 40), spawnTick: a.spawnTick as number, multiple: a.multiple as number, expiresTick: a.expiresTick as number }))
      : [];
  }

  // RNG.
  if (typeof r.rngState === "number" && Number.isInteger(r.rngState) && r.rngState >= 0 && r.rngState <= 0xffffffff) s.rngState = r.rngState;
  else {
    s.rngState = seedFromString(createdAt);
    w.push("The random seed was missing or invalid; reseeded from the creation date.");
  }

  // Bookkeeping (best effort, defaults are always safe).
  s.lastManualTick = typeof r.lastManualTick === "number" && Number.isFinite(r.lastManualTick) ? r.lastManualTick : -1e9;
  const numMap = (x: unknown) => (isObj(x) ? Object.fromEntries(Object.entries(x).filter(([k, v]) => INDUSTRY_BY_ID.has(k) && typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX)) as Record<string, number> : {});
  s.lastActionTick = numMap(r.lastActionTick);
  s.locks = numMap(r.locks);
  s.prevTickRates = numMap(r.prevTickRates);
  if (isObj(r.stats)) {
    const st = r.stats;
    s.stats.manualActions = num(st.manualActions, 0, "Manual actions", { int: true });
    s.stats.anomaliesClaimed = num(st.anomaliesClaimed, 0, "Anomalies claimed", { int: true });
    s.stats.liquidations = num(st.liquidations, 0, "Liquidations", { int: true });
    s.stats.crashes = num(st.crashes, 0, "Crashes", { int: true });
    s.stats.offlineSeconds = num(st.offlineSeconds, 0, "Offline seconds");
    if (isObj(st.actReachedTick)) s.stats.actReachedTick = Object.fromEntries(Object.entries(st.actReachedTick).filter(([k, v]) => /^(10|[1-9]|finale)$/.test(k) && typeof v === "number" && Number.isFinite(v) && v >= 0)) as Record<string, number>;
  }

  // Cross-field consistency: unlock the floors the cleared Acts imply.
  for (const d of FLOORS) {
    const st = s.industries[d.id];
    if (st.automated) {
      const next = INDUSTRIES[d.g];
      if (next && next.act === d.act) st.unlocked = true;
    }
  }
  for (const a of s.clearedActs) if (a < 10) s.industries[INDUSTRIES[5 * a].id].unlocked = true;
  return { ok: true, save: s, warnings: w };
}

/** Upgrades older save formats in place on a copy. Save format 1 is the first release, so this is identity for now. */
export function migrateSave(raw: Record<string, unknown>): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(raw, (_k, v) => (typeof v === "number" && !Number.isFinite(v) ? (Number.isNaN(v) ? "NaN" : v > 0 ? "Infinity" : "-Infinity") : v))) as Record<string, unknown>;
  // JSON can't hold NaN/Infinity, so they were stringified above; turn them back into numbers for the repair rules.
  const revive = (x: unknown): unknown => {
    if (x === "NaN") return NaN;
    if (x === "Infinity") return Infinity;
    if (x === "-Infinity") return -Infinity;
    if (Array.isArray(x)) return x.map(revive);
    if (isObj(x)) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, revive(v)]));
    return x;
  };
  return revive(copy) as Record<string, unknown>;
}
