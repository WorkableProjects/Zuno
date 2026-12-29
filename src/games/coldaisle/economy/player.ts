/**
 * A simulated player for tuning the curve. It is not the game's engine and nothing in the game loads it: it plays the formulas of this
 * folder with coarse steps, greedy but at human speed, in sessions with time away between them. Its times are simulated, never measured play.
 */
import { clamp, next, rngState } from "../sim/math";
import type { CoolingKind, EraId, FeatureId, LimitId, PartTier, PowerKind, SkillId, SkillLevel } from "../types";
import { addOf, emptyFold, fold, mulOf, type Fold } from "./effects";
import {
  DOLLARS_PER_TF_S, FEATURES_BY_ERA, GATE_II, GATE_PM, HARDWARE_ROWS, LAST_PM, TRAIN_SHARE, dataNeedTB, demandTF, firstRank, gateOpen, iiToSell, trainNeedTF,
} from "./eras";
import {
  CAMPUS_BUDGET, COOLING, COOLING_KINDS, PLOT_BUDGET, POWER, POWER_KINDS, START_SPACE, brownout, coolingW, plantCost, pue, roomThrottle, runningCost, supplyW,
} from "./facility";
import { HARDWARE_BUDGET, eraMult, hardwareCompute, hardwareCost, toNextDouble, type HardwareBudget } from "./hardware";
import { shareOf, tightest, type Limits } from "./limits";
import {
  CONTRACT, CONTRACT_COMPUTE_SHARE, SAFETY_TEST_SHARE, START_TRUST, SURGE, TRUST_MOVES, TRUST_WANTED, bestPrice, handServe, moveTrust, sell, trustDemand, trustFades,
} from "./market";
import {
  AGENTS_BY_LEVEL, REGATHER, SKILL_ERA, SKILL_IDS, bestStop, cleanSeconds, contextTokens, dataQuality, gatherRate, intelligence, progressAt, sizeSpeed, skillDemand, skillNeed,
} from "./model";
import {
  OFFLINE_RATE, PARADIGMS, RELEASE_START_S, RESEARCH_BONUS_S, RESEARCH_BUDGET, START_MONEY, canRelaunch, canRelease, families, insightsGain, insightsMult,
  paidOffline, patentsGain, patentsMult, researchPerS, weightsGain, weightsMult,
} from "./progress";
import { TIER_ERA, clusterSize, effectiveServers, serverComputeTF, serverPrice } from "./server";
import { checkpointTB, largestTrainable, serveSync, syncNeed, trainGB } from "./size";
import { GROUPS, TILE_BUDGET, TREE_TILES } from "./tree";

export interface PlayerOptions {
  readonly seed?: number;
  /** Hours of a day in which the player is at the game: [from, to]. */
  readonly day?: readonly (readonly [number, number])[];
  /** Stop after this many hours of wall time. */
  readonly maxHours?: number;
  /** Seconds between two looks once the first two hours are over. Those are looked at every second. */
  readonly step?: number;
  readonly trace?: boolean;
}
export interface Gap {
  readonly seconds: number;
  readonly atActiveS: number;
  readonly era: EraId;
  readonly limit: LimitId;
}
export interface Milestone {
  readonly what: string;
  readonly hours: number;
  readonly activeHours: number;
}
export interface Sample {
  readonly hours: number;
  readonly activeHours: number;
  readonly era: EraId;
  readonly dollarsPerS: number;
  readonly money: number;
  readonly tokens: number;
  readonly ii: number;
  readonly pM: number;
  readonly rank: number;
  readonly tightest: LimitId;
  readonly releases: number;
  readonly tiles: number;
  readonly levels: number;
}
export interface PlayerReport {
  readonly finished: boolean;
  /** Wall time, time that counts (played and paid time away), time played. */
  readonly hours: number;
  readonly countedHours: number;
  readonly activeHours: number;
  readonly firstPurchaseS: number;
  readonly firstBootS: number;
  /** When each era was first reached: played seconds, and counted hours. */
  readonly eraActiveS: Partial<Record<EraId, number>>;
  readonly eraHours: Partial<Record<EraId, number>>;
  /** Compute for training in TF, with its bonuses, when each era was first reached. GATE_BUILT should be near it. */
  readonly eraTF: Partial<Record<EraId, number>>;
  readonly releaseHours: readonly number[];
  readonly relaunchHours: readonly number[];
  readonly paradigmHours: readonly number[];
  /** Played time between two purchases, tiles, finished runs or eras. */
  readonly longestGapFirstHour: Gap;
  readonly longestGapLater: Gap;
  /** Share of played time in which each limit was the tightest, and the counted hour it first was. */
  readonly tightestShare: Record<LimitId, number>;
  readonly tightestAt: Partial<Record<LimitId, number>>;
  readonly trophies: readonly Milestone[];
  readonly missing: readonly string[];
  readonly highest: { readonly value: number; readonly what: string };
  readonly samples: readonly Sample[];
}

const H = 3_600;
/** Three sessions of two hours. */
export const USUAL_DAY: readonly (readonly [number, number])[] = [[7, 9], [14, 16], [20, 22]];
/** A stock this full gets more built. */
const FULL = 0.95;
const LIMITS: readonly LimitId[] = ["intelligence", "compute", "memory", "storage", "bandwidth", "data", "power", "cooling", "space", "trust"];
const ALL_LEVELS = SKILL_IDS.length * 5;

interface Job {
  kind: "model" | "skill" | "safety";
  pM: number;
  need: number;
  done: number;
  stop: number;
  skill: SkillId | null;
  startS: number;
}

export function play(options: PlayerOptions = {}): PlayerReport {
  const rng = rngState(options.seed ?? 1);
  const day = options.day ?? USUAL_DAY;
  const maxS = (options.maxHours ?? 700) * H;
  const slowStep = options.step ?? 5;

  // ── State ──
  let wall = 0;
  let active = 0;
  let counted = 0;
  let money = START_MONEY;
  let lifeMoney = START_MONEY;
  let tokens = 0;
  let requests = 0;
  let rp = 0;
  let era: EraId = 1;
  let bestEra: EraId = 1;
  let units = new Array<number>(HARDWARE_ROWS + 1).fill(0);
  let power: Partial<Record<PowerKind, number>> = {};
  let cooling: Partial<Record<CoolingKind, number>> = {};
  let plots = 0;
  let campuses = 1;
  let fleet = { tier: 0, count: 0 };
  /** Best server tier built by hand; hand-built servers survive every reset. */
  let handTier = 0;
  let bench = { tier: 0, leftS: 0 };
  let dataTB = 1e-6;
  let mostTB = 0;
  let clean = 0.5;
  let model = { pM: 0.001, dq: 1, progress: 0.6 };
  let plan: { pM: number; clean: number } | null = null;
  let cleaningS = 0;
  let job: Job | null = null;
  const skills = {} as Record<SkillId, SkillLevel>;
  for (const s of SKILL_IDS) skills[s] = 0;
  let levels = 0;
  let trust = START_TRUST;
  const tiles = new Set<number>([0]);
  const features = new Set<FeatureId>();
  const research = new Set<number>();
  let weights = 0;
  let patents = 0;
  let insights = 0;
  let releases = 0;
  let relaunches = 0;
  let paradigms = 0;
  let contracts = 0;
  let contract: { leftTF: number; pay: number } | null = null;
  let contractInS = 300;
  let surgeInS = 400;
  let surgeS = 0;
  let longRunS = 0;
  let serversBest = 0;
  let bestPue = 9;
  let oneRow = 0;
  let bestLoops = 0;
  let bestIi = 0;
  let bestPlots = 0;
  let lastHardware = false;
  let lastResetS = 0;
  let effects: Fold = emptyFold();
  let effectsDirty = true;
  let dirty = false;

  // ── Notes for the report ──
  let firstPurchase = -1;
  let firstBoot = -1;
  let lastBuyS = 0;
  const eraActiveS: Partial<Record<EraId, number>> = { 1: 0 };
  const eraHours: Partial<Record<EraId, number>> = { 1: 0 };
  const eraTF: Partial<Record<EraId, number>> = {};
  const releaseHours: number[] = [];
  const relaunchHours: number[] = [];
  const paradigmHours: number[] = [];
  let gapFirst: Gap = { seconds: 0, atActiveS: 0, era: 1, limit: "compute" };
  let gapLater: Gap = gapFirst;
  const tight = {} as Record<LimitId, number>;
  const traceShare = {} as Record<LimitId, number>;
  const traceAvg = {} as Record<LimitId, number>;
  const traceMax = {} as Record<LimitId, number>;
  const tracePress = {} as Record<LimitId, number>;
  for (const l of LIMITS) {
    tight[l] = 0;
    traceShare[l] = 0;
    traceAvg[l] = 0;
    traceMax[l] = 0;
    tracePress[l] = 0;
  }
  const tightAt: Partial<Record<LimitId, number>> = {};
  const samples: Sample[] = [];
  let nextSampleS = 0;
  let highest = { value: 0, what: "" };
  const see = (value: number, what: string): void => {
    if (value > highest.value) highest = { value, what };
  };

  const open = (f: FeatureId | null): boolean => f === null || features.has(f);
  const noteBuy = (): void => {
    const gap: Gap = { seconds: active - lastBuyS, atActiveS: lastBuyS, era, limit: now.tight };
    if (active <= H) {
      if (gap.seconds > gapFirst.seconds) gapFirst = gap;
    } else if (gap.seconds > gapLater.seconds) gapLater = gap;
    lastBuyS = active;
    dirty = true;
  };
  const pay = (cost: number): boolean => {
    if (cost > money) return false;
    money -= cost;
    if (firstPurchase < 0) firstPurchase = active;
    see(cost, "price paid");
    return true;
  };
  const earn = (dollars: number): void => {
    money += dollars;
    lifeMoney += dollars;
  };

  // ── What the company does at this moment ──
  const allEffects = (): Fold => {
    const f = emptyFold();
    for (const i of tiles) fold(f, TILE_BUDGET[i].effects);
    for (const i of research) fold(f, RESEARCH_BUDGET[i].effects);
    for (let i = 0; i < Math.min(paradigms, PARADIGMS.length); i++) fold(f, PARADIGMS[i].effects);
    return f;
  };
  const together = (): number => clusterSize(1, open("clusterNetwork") ? 0.7 : 0);
  /** The bulk type a server tier is measured against. */
  const like = (tier: number): HardwareBudget => HARDWARE_BUDGET[firstRank(TIER_ERA[tier - 1]) - 1];
  const machines = () => {
    // The old computer that came with the desk.
    let compute = 1;
    let memory = 0.0012;
    let storage = 2e-5;
    let bandwidth = 0.0002;
    let watts = 150;
    let room = 1;
    for (let r = 1; r <= HARDWARE_ROWS; r++) {
      const n = units[r];
      if (!n) continue;
      const h = HARDWARE_BUDGET[r - 1];
      compute += hardwareCompute(r, n);
      memory += h.memoryGB * n;
      storage += h.storageTB * n;
      bandwidth += h.bandwidth * n;
      watts += h.watts * n;
      room += h.space * n;
    }
    if (handTier > 0) compute += serverComputeTF(handTier as PartTier);
    if (fleet.count > 0) {
      const bulk = like(fleet.tier);
      compute += serverComputeTF(fleet.tier as PartTier) * effectiveServers(fleet.count, together());
      memory += bulk.memoryGB * 2 * fleet.count;
      storage += bulk.storageTB * 2 * fleet.count;
      bandwidth += bulk.bandwidth * 2 * fleet.count;
      watts += bulk.watts * 1.9 * fleet.count;
      room += fleet.count;
    }
    return { compute, memory, storage, bandwidth, watts, room };
  };
  const space = (): number => {
    let s = START_SPACE;
    for (let i = 0; i < plots; i++) s += PLOT_BUDGET[i].space;
    return s * mulOf(effects, "space");
  };
  const derive = () => {
    if (effectsDirty) {
      effects = allEffects();
      effectsDirty = false;
    }
    const f = effects;
    const m = machines();
    const coolMult = mulOf(f, "cooling");
    const heat = m.watts * mulOf(f, "heat");
    const cool = coolingW(cooling, coolMult);
    const p = pue(heat, cooling, coolMult);
    const drawPerW = mulOf(f, "power") * p;
    const draw = m.watts * drawPerW;
    const supply = supplyW(power, mulOf(f, "powerSupply"));
    const company =
      eraMult(era) * weightsMult(weights) * patentsMult(patents) * insightsMult(insights) * mulOf(f, "compute") * mulOf(f, "clock") * mulOf(f, "hardwareOutput");
    const memory = m.memory * mulOf(f, "memory");
    const bandwidth = m.bandwidth * mulOf(f, "bandwidth");
    const compute = m.compute * company * brownout(draw, supply) * roomThrottle(heat, cool);
    const ii = intelligence(model.pM, model.dq, model.progress, addOf(f, "iiBonus"));
    const sync = clamp(bandwidth / serveSync(model.pM), 0.3, 1);
    const serving = compute * (job ? 1 - TRAIN_SHARE : 1) * sizeSpeed(model.pM) * mulOf(f, "serveSpeed") * sync;
    const linked = job?.kind === "model" ? clamp(bandwidth / syncNeed(job.pM), 0.2, 1) : 1;
    const trainTF = compute * mulOf(f, "trainSpeed") * TRAIN_SHARE * linked;
    const pull = trustDemand(trust, era) * skillDemand(levels) * mulOf(f, "demand");
    const demand = demandTF(ii) * pull * (surgeS > 0 ? SURGE.demand : 1);
    const free = serving * (contract ? 1 - CONTRACT_COMPUTE_SHARE : 1);
    const sales = sell(free, demand, bestPrice(free, demand), era, mulOf(f, "tokenPrice"));
    const income = sales.dollarsPerS * (1 - runningCost(p, mulOf(f, "tokenCost")));
    const design = job?.pM || plan?.pM || 0;
    const storage = m.storage * mulOf(f, "storage");
    const limits: Limits = {
      intelligence: { used: iiToSell(serving / Math.max(1e-9, pull)), cap: Math.max(0.5, ii) },
      compute: { used: Math.min(serving, demand), cap: serving },
      memory: { used: trainGB(design), cap: memory },
      storage: { used: Math.max(dataTB, plan ? dataNeedTB(plan.pM) : 0) + checkpointTB(Math.max(design, model.pM)), cap: storage },
      bandwidth: { used: Math.max(serveSync(model.pM), syncNeed(design)), cap: bandwidth },
      data: { used: plan ? dataNeedTB(plan.pM) : 0, cap: dataTB },
      power: { used: draw, cap: supply },
      cooling: { used: heat, cap: cool },
      space: { used: m.room, cap: space() },
      trust: { used: TRUST_WANTED[era - 1], cap: Math.max(1, trust) },
    };
    return {
      compute, serving, trainTF, demand, ii, memory, heat, cool, draw, supply, pue: p, limits, tight: tightest(limits), income, tokensPerS: sales.tokensPerS,
      requestsPerS: sales.requestsPerS, perTF: income / Math.max(1e-12, compute), company, room: m.room, space: limits.space.cap,
      heatPerW: mulOf(f, "heat"), drawPerW, rp: researchPerS(ii, mulOf(f, "researchRate")),
    };
  };
  let now = derive();
  const refresh = (): void => {
    if (dirty || effectsDirty) {
      now = derive();
      dirty = false;
    }
  };

  // ── Buying ──
  /** Builds the cheapest watts that are open, up to ten with one press, until `extraW` more would fit with some to spare. */
  const build = (what: "power" | "cooling", extraW = 0): boolean => {
    const table: Readonly<Record<string, { era: EraId; feature: FeatureId | null; baseCost: number; watts: number }>> = what === "power" ? POWER : COOLING;
    const owned: Record<string, number | undefined> = what === "power" ? power : cooling;
    const cost = mulOf(effects, "buildCost");
    let best = "";
    let bestPer = Infinity;
    for (const k of what === "power" ? POWER_KINDS : COOLING_KINDS) {
      const b = table[k];
      if (k === "battery" || b.era > era || !open(b.feature)) continue;
      const per = plantCost(b, owned[k] ?? 0, 1, cost) / b.watts;
      if (per < bestPer) {
        bestPer = per;
        best = k;
      }
    }
    let did = false;
    for (let i = 0; i < 10; i++) {
      const use = what === "power" ? (now.draw + extraW * now.drawPerW) / now.supply : (now.heat + extraW * now.heatPerW) / now.cool;
      if (use < 0.75 || !pay(plantCost(table[best], owned[best] ?? 0, 1, cost))) break;
      owned[best] = (owned[best] ?? 0) + 1;
      did = true;
      now = derive();
    }
    bestLoops = Math.max(bestLoops, cooling.coolantLoop ?? 0);
    if (did) noteBuy();
    return did;
  };

  const buySpace = (): boolean => {
    if (plots >= PLOT_BUDGET.length) return false;
    const p = PLOT_BUDGET[plots];
    if (p.era > era || (p.era >= 6 && !open("campuses")) || (p.era >= 10 && !open("orbitLaunch"))) return false;
    const campus = p.campus >= campuses ? CAMPUS_BUDGET[p.campus].price : 0;
    if (!pay((p.price + campus) * mulOf(effects, "buildCost"))) return false;
    campuses = Math.max(campuses, p.campus + 1);
    plots++;
    bestPlots = Math.max(bestPlots, plots);
    noteBuy();
    return true;
  };

  /** A type counts for more when it carries what the plan is short of. */
  const wanted = (h: HardwareBudget): number => {
    const l = now.limits;
    let w = units[h.rank] === 0 ? 3 : 1;
    if (h.role === "accelerator" && shareOf(l.memory) > 1) w *= 4;
    if (h.role === "storage" && shareOf(l.storage) > 1) w *= 4;
    if (h.role === "network" && shareOf(l.bandwidth) > 1) w *= 4;
    return w;
  };
  let blocked: HardwareBudget | null = null;
  /** One buy of bulk hardware: the one with the least waiting and payback together. */
  const buyHardware = (): boolean => {
    const top = firstRank(era) + 3;
    const costMult = mulOf(effects, "hardwareCost");
    let best = 0;
    let count = 0;
    let bestCost = 0;
    let bestScore = Infinity;
    let small = 0;
    let smallScore = Infinity;
    // Below the last 15 types nothing is worth a look.
    for (let r = Math.max(1, top - 14); r <= top; r++) {
      const h = HARDWARE_BUDGET[r - 1];
      const n = units[r];
      const toDouble = toNextDouble(n) ?? 10;
      for (const c of [1, Math.min(10, toDouble), toDouble]) {
        const cost = hardwareCost(r, n, c, costMult);
        const gain = (hardwareCompute(r, n + c) - hardwareCompute(r, n)) * now.company * now.perTF * wanted(h);
        const score = Math.max(0, cost - money) / Math.max(1e-9, now.income) + cost / Math.max(1e-12, gain);
        if (score < bestScore) {
          bestScore = score;
          best = r;
          count = c;
          bestCost = cost;
        }
        if (c === 1 && cost < money * 0.1 && score < smallScore) {
          smallScore = score;
          small = r;
        }
      }
    }
    if (bestCost > money) {
      // While saving for the best one, something small that hardly slows it down. Nobody sits still for an hour.
      if (!small || active - lastBuyS < 60) return false;
      best = small;
      count = 1;
    }
    const h = HARDWARE_BUDGET[best - 1];
    const fits = Math.min(
      Math.floor((now.space - now.room) / h.space),
      Math.floor((now.supply - now.draw) / (h.watts * now.drawPerW)),
      Math.floor((now.cool - now.heat) / (h.watts * now.heatPerW)),
    );
    if (fits <= 0) {
      blocked = h;
      return false;
    }
    count = Math.min(count, fits);
    if (!pay(hardwareCost(best, units[best], count, costMult))) return false;
    units[best] += count;
    oneRow = Math.max(oneRow, units[best]);
    if (best === HARDWARE_ROWS) lastHardware = true;
    noteBuy();
    return true;
  };

  /** The plan waits for memory, storage or bandwidth: buys the type that brings the most of it for the money. */
  const buyShort = (): boolean => {
    const l = now.limits;
    const id = (["storage", "memory", "bandwidth"] as const).find((k) => shareOf(l[k]) > 1);
    if (!id || (!plan && id !== "storage")) return false;
    const costMult = mulOf(effects, "hardwareCost");
    const gives = (h: HardwareBudget): number => (id === "storage" ? h.storageTB : id === "memory" ? h.memoryGB : h.bandwidth);
    let best = 0;
    let bestPer = Infinity;
    for (let r = Math.max(1, firstRank(era) - 4); r <= firstRank(era) + 3; r++) {
      const h = HARDWARE_BUDGET[r - 1];
      // Floor counts as much as money: a tenth of the cash weighs like a tenth of the room.
      const per = (hardwareCost(r, units[r], 1, costMult) / money + h.space / now.space) / gives(h);
      if (per < bestPer) {
        bestPer = per;
        best = r;
      }
    }
    const h = HARDWARE_BUDGET[best - 1];
    if (hardwareCost(best, units[best], 1, costMult) > money) return false;
    if (now.space - now.room < h.space || now.supply - now.draw < h.watts * now.drawPerW || now.cool - now.heat < h.watts * now.heatPerW) return makeRoom(h);
    pay(hardwareCost(best, units[best], 1, costMult));
    units[best]++;
    oneRow = Math.max(oneRow, units[best]);
    noteBuy();
    return true;
  };

  const buyServers = (): boolean => {
    let tier = 0;
    for (let t = 1; t <= 8; t++) if (TIER_ERA[t - 1] <= era) tier = t;
    if (tier > handTier && pay(serverPrice(tier as PartTier))) {
      // Fitting ten parts and booting takes a while, the first time longest.
      bench = { tier, leftS: handTier === 0 ? 100 : 75 };
      noteBuy();
      return true;
    }
    if (handTier < 2 || handTier < tier || !open("blueprints")) return false;
    if (fleet.tier < handTier) {
      fleet = { tier: handTier, count: 0 };
      dirty = true;
      refresh();
    }
    const cost = serverPrice(handTier as PartTier) * 10;
    const gain = serverComputeTF(handTier as PartTier) * (effectiveServers(fleet.count + 10, together()) - effectiveServers(fleet.count, together())) * now.company * now.perTF;
    const watts = like(handTier).watts * 19;
    if (cost / Math.max(1e-12, gain) > 1_800 || now.space - now.room < 10) return false;
    if (now.supply - now.draw < watts * now.drawPerW || now.cool - now.heat < watts * now.heatPerW || !pay(cost)) return false;
    fleet.count += 10;
    serversBest = Math.max(serversBest, fleet.count);
    noteBuy();
    return true;
  };

  const owns = (inside: FeatureId | null, branch: string, distance: number): boolean => {
    for (const i of tiles) {
      const o = TILE_BUDGET[i];
      if (o.inside === inside && o.branch === branch && o.distance === distance) return true;
    }
    return false;
  };
  const forSale = (i: number): boolean => {
    const t = TILE_BUDGET[i];
    if (tiles.has(i) || t.era > bestEra) return false;
    if (t.inside === null) return t.distance === 1 || owns(null, t.branch, t.distance - 1);
    if (!features.has(t.inside)) return false;
    const group = GROUPS.find((g) => g.feature === t.inside);
    return t.distance === (group?.distance ?? 0) + 1 || owns(t.inside, t.branch, t.distance - 1);
  };
  /** Tile index, or TILE_BUDGET.length + research index; -1 when nothing is for sale. */
  let wish = -1;
  let wishKey = "";
  const buyTree = (): boolean => {
    const key = `${tiles.size}.${research.size}.${era}.${bestEra}`;
    if (key !== wishKey) {
      wishKey = key;
      wish = -1;
      let least = Infinity;
      for (let i = 1; i < TILE_BUDGET.length; i++) {
        if (!forSale(i)) continue;
        // Groups open features, so they go first.
        const cost = TILE_BUDGET[i].cost * (TILE_BUDGET[i].kind === "group" ? 0.25 : 1);
        if (cost < least) {
          least = cost;
          wish = i;
        }
      }
      const r = RESEARCH_BUDGET.findIndex((_, i) => !research.has(i));
      // II is worth more than a tenth of anything else.
      if (r >= 0 && RESEARCH_BUDGET[r].era <= era && RESEARCH_BUDGET[r].cost * 0.4 < least) wish = TILE_BUDGET.length + r;
    }
    if (wish < 0) return false;
    const isTile = wish < TILE_BUDGET.length;
    const cost = isTile ? TILE_BUDGET[wish].cost : RESEARCH_BUDGET[wish - TILE_BUDGET.length].cost;
    if (rp < cost) return false;
    rp -= cost;
    if (isTile) {
      tiles.add(wish);
      const f = TILE_BUDGET[wish].feature;
      if (f) features.add(f);
    } else research.add(wish - TILE_BUDGET.length);
    effectsDirty = true;
    noteBuy();
    return true;
  };

  // ── The model ──
  const start = (kind: Job["kind"], need: number, pM = 0, stop = 1, skill: SkillId | null = null): void => {
    job = { kind, pM, need, done: 0, stop, skill, startS: counted };
    dirty = true;
  };
  const dataSpeed = (): number => mulOf(effects, "dataRate") * (dataTB < mostTB ? REGATHER : 1);
  /** As clean as the next gate asks for with this size, and a little more. */
  const cleanGoal = (pM: number): number => {
    if (era === 1) return 0.5;
    if (era === 10) return 0.97;
    const quality = (GATE_II[era] + 1 - addOf(effects, "iiBonus")) / intelligence(pM, 1, 1, 0);
    return clamp(quality - 0.5, 0.6, 0.97);
  };
  /** Chooses the next size when the model is too dull for the machines, waits for memory and data, cleans, trains. */
  const buildModel = (): void => {
    if (job) return;
    if (plan) {
      const l = now.limits;
      const needTB = dataNeedTB(plan.pM);
      if (shareOf(l.memory) > 1 || shareOf(l.storage) > 1 || shareOf(l.bandwidth) > 1 || dataTB < needTB) return;
      if (clean < plan.clean) {
        if (cleaningS <= 0) cleaningS = cleanSeconds(needTB / gatherRate(era, "crawl", dataSpeed()), clean, plan.clean);
        return;
      }
      start("model", trainNeedTF(plan.pM), plan.pM, bestStop(next(rng)));
      return;
    }
    const gate = era < 10 ? { pM: GATE_PM[era], ii: GATE_II[era] } : null;
    if (trust * 0.97 < now.limits.trust.used && model.pM >= 1) {
      start("safety", trainNeedTF(model.pM) * SAFETY_TEST_SHARE);
      return;
    }
    let least = Infinity;
    let pickSkill: SkillId | null = null;
    for (const s of SKILL_IDS) {
      if (skills[s] >= 5 || SKILL_ERA[s] > era) continue;
      const n = skillNeed(s, skills[s] + 1);
      if (n.ii <= now.ii && n.compute < least) {
        least = n.compute;
        pickSkill = s;
      }
    }
    // A level that is done within a quarter of an hour goes first, the long ones wait until no better model is in sight.
    const seconds = least / Math.max(1e-9, now.trainTF);
    if (pickSkill && seconds < 900) {
      start("skill", least, 0, 1, pickSkill);
      return;
    }
    const goal = gate ? gate.pM : Math.min(LAST_PM, model.pM * 3);
    const fits = largestTrainable(now.memory);
    if (shareOf(now.limits.intelligence) > 0.92 || fits >= goal || (era === 1 && active > 240)) {
      const pM = Math.min(goal, Math.max(model.pM * 4, fits * 0.8));
      if (pM > model.pM * 1.5 || (pM === goal && pM > model.pM)) plan = { pM, clean: cleanGoal(Math.max(pM, goal)) };
      // Big enough but not clever enough: cleaner data and a bit more size.
      else if (gate && now.ii < gate.ii) plan = { pM: model.pM * 1.5, clean: 0.97 };
      if (plan) {
        cleaningS = 0;
        dirty = true;
        return;
      }
    }
    if (pickSkill) start("skill", least, 0, 1, pickSkill);
  };
  const finish = (j: Job): void => {
    job = null;
    if (j.kind === "model") {
      model = { pM: j.pM, dq: dataQuality(clean, dataTB, j.pM), progress: progressAt(j.stop * 0.97, j.stop) };
      longRunS = Math.max(longRunS, counted - j.startS);
      rp += now.rp * RESEARCH_BONUS_S.training;
      plan = null;
    } else if (j.skill) {
      skills[j.skill] = (skills[j.skill] + 1) as SkillLevel;
      levels++;
    } else trust = moveTrust(trust, TRUST_MOVES.safetyTest * mulOf(effects, "trust"));
    noteBuy();
  };
  const checkEra = (): void => {
    refresh();
    while (era < 10 && gateOpen((era + 1) as EraId, model.pM, now.ii)) {
      era = (era + 1) as EraId;
      if (era > bestEra) {
        bestEra = era;
        eraActiveS[era] = active;
        eraHours[era] = counted / H;
        eraTF[era] = now.compute * mulOf(effects, "trainSpeed");
      }
      for (const [f, e] of Object.entries(FEATURES_BY_ERA) as [FeatureId, EraId][]) if (e <= era) features.add(f);
      noteBuy();
      refresh();
    }
  };

  // ── Resets ──
  const reset = (company: boolean): void => {
    lastResetS = active;
    money = company ? START_MONEY : Math.max(START_MONEY, now.income * RELEASE_START_S);
    units = new Array<number>(HARDWARE_ROWS + 1).fill(0);
    fleet = { tier: 0, count: 0 };
    contract = null;
    if (company) {
      era = 1;
      plots = 0;
      campuses = 1;
      power = {};
      cooling = {};
      model = { pM: 0.001, dq: 1, progress: 0.6 };
      plan = null;
      dataTB = 1e-6;
      clean = 0.5;
      job = null;
      cleaningS = 0;
    }
    effectsDirty = true;
    noteBuy();
    refresh();
  };
  const resets = (): void => {
    if (bestEra < 4 || active - lastResetS < 1_200 || job?.kind === "model") return;
    const gain = weightsGain(tokens, weights, mulOf(effects, "weightsGain"));
    const newPatents = patentsGain(lifeMoney, patents);
    const newInsights = insightsGain(era, now.ii);
    if (paradigms === 0 && newInsights > 0) {
      insights += newInsights;
      paradigms++;
      paradigmHours.push(counted / H);
      weights += gain;
      patents += newPatents;
      reset(true);
    } else if (paradigms === 0 && era < 10 && canRelaunch(era, newPatents, patents) && patentsMult(patents + newPatents) > patentsMult(patents) * 1.6) {
      patents += newPatents;
      relaunches++;
      relaunchHours.push(counted / H);
      reset(true);
    } else if (canRelease(gain, weights)) {
      // Once the Weights would grow by a quarter, or at the end when only the count is missing.
      const collecting = lastHardware && releases < 100;
      if (gain > weights * 0.25 || collecting) {
        weights += gain;
        releases++;
        releaseHours.push(counted / H);
        reset(false);
      }
    }
  };

  // ── Trophies that depend on numbers ──
  const goals: [string, () => boolean][] = [
    ...[1e3, 1e6, 1e9, 1e12, 1e15, 1e18, 1e30, 1e42].map((n): [string, () => boolean] => [`${n.toExponential(0)} tokens`, () => tokens >= n]),
    ...[1e3, 1e6, 1e9, 1e12, 1e30].map((n): [string, () => boolean] => [`$${n.toExponential(0)}`, () => lifeMoney >= n]),
    ["Orbit (era 10)", () => bestEra === 10],
    ["Last hardware type", () => lastHardware],
    ["300 of one type", () => oneRow >= 300],
    ["25 coolant loops", () => bestLoops >= 25],
    ["PUE 1.05", () => bestPue <= 1.05],
    ["All plots and campuses", () => bestPlots >= PLOT_BUDGET.length],
    ["1,000,000 pM", () => model.pM >= 1e6],
    ["II 150", () => bestIi >= 150],
    ["All skills at V", () => levels === ALL_LEVELS],
    ["1M context", () => contextTokens(era, skills.memory, mulOf(effects, "contextLength")) >= 1_000_000],
    ["100 agents on a job", () => AGENTS_BY_LEVEL[skills.agents] >= 100],
    ["All 193 tiles", () => tiles.size === TREE_TILES],
    ["100 releases", () => releases >= 100],
    ["1M Weights", () => weights >= 1e6],
    ["10 model families", () => families(releases, relaunches, paradigms) >= 10],
    ["First paradigm shift", () => paradigms > 0],
    ["500 contracts", () => contracts >= 500],
    ["1B requests", () => requests >= 1e9],
    ["1M servers at once", () => serversBest >= 1e6],
    ["1 TB of data", () => dataTB >= 1],
    ["24 hour training run", () => longRunS >= 24 * H],
    ["100 hours played", () => active >= 100 * H],
  ];
  const trophies: Milestone[] = [];
  let waiting = goals;
  const checkGoals = (): void => {
    waiting = waiting.filter(([what, test]) => {
      if (!test()) return true;
      trophies.push({ what, hours: counted / H, activeHours: active / H });
      return false;
    });
  };
  /** Things bought for their trophy only, once they cost next to nothing. */
  const collect = (): void => {
    const spare = (cost: number): boolean => cost * 20 < money;
    if (plots < PLOT_BUDGET.length && spare(PLOT_BUDGET[plots].price)) buySpace();
    if (oneRow < 300 && units[1] < 300 && now.space - now.room > 400 && spare(hardwareCost(1, units[1], 300 - units[1]))) {
      pay(hardwareCost(1, units[1], 300 - units[1]));
      units[1] = 300;
      oneRow = 300;
      noteBuy();
    }
    const plant = (kind: CoolingKind): void => {
      const cost = plantCost(COOLING[kind], cooling[kind] ?? 0, 1);
      if (!open(COOLING[kind].feature) || COOLING[kind].era > era || !spare(cost) || !pay(cost)) return;
      cooling[kind] = (cooling[kind] ?? 0) + 1;
      noteBuy();
    };
    if (bestLoops < 25) {
      plant("coolantLoop");
      bestLoops = Math.max(bestLoops, cooling.coolantLoop ?? 0);
    }
    if (bestPue > 1.05) plant(era === 10 ? "radiator" : "immersion");
    if (serversBest < 1e6 && era === 10 && now.space - now.room > 1.05e6 && spare(1e6 * serverPrice(1))) {
      // A million of the cheapest, switched on for a moment.
      pay(1e6 * serverPrice(1));
      serversBest = 1e6;
      noteBuy();
    }
  };

  // ── Time ──
  const flow = (dt: number, rate: number): void => {
    earn(now.income * dt * rate);
    tokens += now.tokensPerS * dt * rate;
    requests += now.requestsPerS * dt * rate;
    rp += now.rp * dt;
    if (era > 1) trust = trustFades(trust, dt);
    see(tokens, "tokens ever made");
    see(lifeMoney, "dollars ever earned");
    if (plan && !job) {
      if (dataTB < dataNeedTB(plan.pM) && shareOf(now.limits.storage) <= 1) {
        const raw = Math.min(gatherRate(era, "crawl", dataSpeed()) * dt, dataNeedTB(plan.pM) * 1.001 - dataTB);
        clean = (clean * dataTB + 0.5 * raw) / (dataTB + raw);
        dataTB += raw;
        mostTB = Math.max(mostTB, dataTB);
        dirty = true;
      } else if (cleaningS > 0) {
        cleaningS -= dt;
        if (cleaningS <= 0) {
          clean = plan.clean;
          dirty = true;
        }
      }
    }
    if (job) {
      job.done += (now.trainTF * dt) / job.need;
      if (job.done >= job.stop) finish(job);
    }
  };
  const market = (dt: number): void => {
    if (era === 1) return;
    if (surgeS > 0) {
      surgeS -= dt;
      if (surgeS <= 0) dirty = true;
    } else {
      surgeInS -= dt;
      if (surgeInS <= 0) {
        surgeS = SURGE.lastsS;
        surgeInS = (SURGE.everyS[0] + SURGE.everyS[1]) / 2;
        dirty = true;
      }
    }
    if (contract) {
      contract.leftTF -= now.serving * CONTRACT_COMPUTE_SHARE * dt;
      if (contract.leftTF > 0) return;
      earn(contract.pay);
      contracts++;
      rp += now.rp * RESEARCH_BONUS_S.contract;
      trust = moveTrust(trust, (contracts % 4 === 0 ? TRUST_MOVES.enterprise : TRUST_MOVES.contract) * mulOf(effects, "trust"));
      contract = null;
      contractInS = 240;
      dirty = true;
    } else {
      contractInS -= dt;
      if (contractInS > 0) return;
      const c = contracts % 4 === 3 && open("enterprise") ? CONTRACT.enterprise : CONTRACT.normal;
      const work = now.serving * CONTRACT_COMPUTE_SHARE * c.workS[0];
      contract = { leftTF: work, pay: work * DOLLARS_PER_TF_S * c.payMultiple * mulOf(effects, "contractPay") };
      dirty = true;
    }
  };
  /** Makes room for a machine that does not fit. When no plot is left, old machines go out. */
  const makeRoom = (h: HardwareBudget): boolean => {
    if (now.supply - now.draw < h.watts * now.drawPerW && build("power", h.watts)) return true;
    if (now.cool - now.heat < h.watts * now.heatPerW && build("cooling", h.watts)) return true;
    if (now.space - now.room >= h.space) return false;
    if (buySpace()) return true;
    const old = units.findIndex((n, r) => n > 0 && r < firstRank(era));
    if (old < 0) return false;
    units[old] = 0;
    dirty = true;
    return true;
  };
  const look = (dt: number): void => {
    // The first minutes are played by hand: a prompt every three seconds.
    if (active > 10 && active < 900 && bestEra === 1) {
      earn((handServe(now.income) * dt) / 3);
      tokens += dt / 3;
    }
    if (bench.leftS > 0) {
      bench.leftS -= dt;
      if (bench.leftS <= 0) {
        handTier = bench.tier;
        if (firstBoot < 0) firstBoot = active;
        dirty = true;
      }
    }
    market(dt);
    checkEra();
    const presses = clamp(Math.floor(dt / 1.5), 1, 6);
    for (let i = 0; i < presses && bench.leftS <= 0; i++) {
      refresh();
      blocked = null;
      if (buyTree()) continue;
      if (now.draw / now.supply > FULL && build("power")) continue;
      if (now.heat / now.cool > FULL && build("cooling")) continue;
      if (now.room / now.space > FULL && buySpace()) continue;
      if (active > 60 && buyServers()) continue;
      if (buyShort()) continue;
      if (buyHardware() || (blocked && makeRoom(blocked))) continue;
      break;
    }
    refresh();
    buildModel();
    if (era >= 7) collect();
    bestIi = Math.max(bestIi, now.ii);
    if (now.heat > 1e5) bestPue = Math.min(bestPue, now.pue);
    if (now.limits.compute.cap > 0) see(now.serving, "TF");
    resets();
    refresh();
  };
  const sample = (): void => {
    if (counted < nextSampleS) return;
    nextSampleS = counted + (counted < 2 * H ? 600 : counted < 24 * H ? 2 * H : 12 * H);
    let rank = 0;
    for (let r = 1; r <= HARDWARE_ROWS; r++) if (units[r]) rank = r;
    samples.push({
      hours: counted / H, activeHours: active / H, era, dollarsPerS: now.income, money: lifeMoney, tokens, ii: now.ii, pM: model.pM, rank, tightest: now.tight,
      releases, tiles: tiles.size, levels,
    });
  };

  const dbg = (options as { debug?: number }).debug;
  while (wall < maxS && waiting.length) {
    for (let s = 0; s < day.length && waiting.length; s++) {
      const [from, to] = day[s];
      const end = active + (to - from) * H;
      while (active < end && waiting.length) {
        const dt = active < 2 * H ? 1 : Math.min(slowStep, end - active);
        active += dt;
        wall += dt;
        counted += dt;
        flow(dt, 1);
        refresh();
        if (options.trace) {
          for (const l of LIMITS) {
            const sh = shareOf(now.limits[l]);
            traceAvg[l] += sh * dt;
            traceMax[l] = Math.max(traceMax[l], sh);
          }
          traceShare[now.tight] += dt;
        }
        tight[now.tight] += dt;
        tightAt[now.tight] ??= counted / H;
        look(dt);
        sample();
        checkGoals();
        if (dbg && active > dbg * H) { console.log(JSON.stringify({ era, units: units.join(), plots, power, cooling, fleet, handTier, plan, job, clean, dataTB, model, money, rp, trust, now, tiles: tiles.size, research: research.size })); return null as never; }
      }
      if (!waiting.length) break;
      const awayS = ((s + 1 < day.length ? day[s + 1][0] : 24 + day[0][0]) - to) * H;
      const paid = paidOffline(awayS, addOf(effects, "offlineHours"));
      surgeS = 0;
      dirty = true;
      // In slices, so that a run that ends in the night gives its compute back and the next planned step begins.
      const slices = 32;
      for (let k = 0; k < slices; k++) {
        refresh();
        flow(paid / slices, OFFLINE_RATE);
        counted += paid / slices;
        checkEra();
        buildModel();
      }
      wall += awayS;
    }
  }

  for (const l of LIMITS) tight[l] /= Math.max(1, active);
  if (options.trace) {
    for (const l of LIMITS) {
      console.log(`${l.padStart(12)} avg ${(traceAvg[l] / Math.max(1, active)).toFixed(3)} max ${traceMax[l].toFixed(2)} tight ${((traceShare[l] / Math.max(1, active)) * 100).toFixed(1)}%`);
    }
  }
  return {
    finished: waiting.length === 0,
    hours: wall / H,
    countedHours: counted / H,
    activeHours: active / H,
    firstPurchaseS: firstPurchase,
    firstBootS: firstBoot,
    eraActiveS,
    eraHours,
    eraTF,
    releaseHours,
    relaunchHours,
    paradigmHours,
    longestGapFirstHour: gapFirst,
    longestGapLater: gapLater,
    tightestShare: tight,
    tightestAt: tightAt,
    trophies,
    missing: waiting.map(([w]) => w),
    highest,
    samples,
  };
}

/** For the script, which bundles this file alone. */
export { rowCompute } from "./eras";
export { TREE_COST } from "./tree";
