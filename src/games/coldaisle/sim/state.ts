import type { GameState, FeatBest, FeatCounter, FeatFlag, FeatState, MissableId, SkillId, StepId } from "../types";
import { rngState } from "./math";
import { createDefaultEnginesState, createDefaultRoomLayout } from "./schema";
import { START_MONEY } from "../economy/progress";
import { SKILL_IDS } from "../economy/model";
import { FIRST_CUSTOMER } from "../data";

const COUNTERS: readonly FeatCounter[] = ["predictions","throttles","breakerTrips","apiCustomers","trainingRuns","serversAssembled","firstTryBoots","missingPartBoots","wrongSocketTries","perfectPastes","partsBurned","stableOverclocks","blueprintsSaved","usedBought","fakesSpotted","oversizeStarts","leaderboardTops","runsRecovered","outagesSurvivedOnBackup","nodesBought","keystonesBought","respecs","autoBuyersHired","offlineCollects","fullCapCollects","perfectSurges","incidentsFixedByHand","forecastsWon","wrongAnswersCaught","enterpriseSigned","politeWords","ransomwareRestores","fullDenoises","solarFields","reactors","dayCycles"];
const BESTS: readonly FeatBest[] = ["era","hardwareRank","oneHardwareOwned","serversAtOnce","rackRow","fibreRacks","coolantLoops","highUtilS","fiveNinesS","plots","campuses","continents","contextTokens","denoiseSteps","branchesDone","weightsBanked","serverRestarts","topClockS","builtFromBlueprint","pM","ii","trainingRunS","agentsOnOneJob"];
const MISSES: readonly MissableId[] = ["speedrun","firstWords","dayOneBeliever","noBurnouts","firstTry","bootstrapped","honestMachine","byHand","theOriginal","theOffer","foundingData","blackoutHero","oneShotLaunch","secretKeeper","deadlineLegend","greenFromDayOne"];
const STEPS: readonly StepId[] = ["market","design","gather","clean","buy","assemble","rack","power","train","evaluate","tune","compress","serve","operate","reinvest"];
const flags: readonly FeatFlag[] = [];
export function emptyFeats(): FeatState {
  const count = Object.fromEntries(COUNTERS.map((id) => [id, 0])) as Record<FeatCounter, number>;
  const best = Object.fromEntries(BESTS.map((id) => [id, 0])) as Record<FeatBest, number>;
  const bestSkill = Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, 0>;
  const missables = Object.fromEntries(MISSES.map((id) => [id, "open"])) as Record<MissableId, "open">;
  return { count, best, bestPue: null, streakS: { highUtil: 0, fiveNines: 0 }, bestSkill, flags: Object.fromEntries(flags.map((f) => [f, true])), missables, eraAtS: { 1: 0 }, partsOwned: [], visited: [], gallery: [] };
}

export function createState(seed: number, options: { finishedBefore?: boolean; trophies?: string[] } = {}): GameState {
  const skills = Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, 0>;
  const automation = Object.fromEntries(STEPS.map((id) => [id, { unlocked: false, on: false }])) as GameState["automation"];
  return {
    version: 1, seed, rng: rngState(seed), clock: { tick: 0, playedS: 0, day: 0, days: 0 }, era: 1, money: START_MONEY, researchPoints: 0,
    lifetime: { tokens: 0, money: START_MONEY, requestsServed: 0, requestsRejected: 0, dataTB: 0, contractsDone: 0 }, nextUid: 2,
    inventory: [], usedMarket: [], servers: [], benchUid: null, blueprints: [], fleet: [], hardware: {}, plots: [],
    campuses: [{ id: "home", containedAisles: 0, coolantLoops: 0, fibreRacks: 0, floor: [], lamps: [] }],
    power: { sources: {}, storedJ: 0, outageS: 0 }, cooling: { units: {}, roomC: 22 }, datasets: [],
    model: { name: "", family: 1, version: 1, pM: 0.001, precision: 16, dataQuality: 0.5, progress: 0.6, researchII: 0, skills, targetSkills: [], tuning: { helpfulness: 0.5, honesty: 0.8, caution: 0.5, warmth: 0.5 }, contextTokens: 16, personality: "", firstWords: null, deployed: false, safetyTested: false },
    training: null, market: { price: 1, demand: 0, queue: 0, offers: [{ uid: 1, templateId: FIRST_CUSTOMER.id, enterprise: false, ii: FIRST_CUSTOMER.ii, skills: [...FIRST_CUSTOMER.skills], requests: FIRST_CUSTOMER.requests, served: 0, pay: FIRST_CUSTOMER.pay, dueS: FIRST_CUSTOMER.deadlineS, status: "offered" }], active: [], rivalII: 0, answer: null }, trust: { score: 10, uptime: 1 }, incidents: [], surge: null, surgeInS: 300, forecast: null,
    automation, tree: { owned: [], respecReady: false }, features: [], research: [], resets: { weights: 0, patents: 0, insights: 0, releases: 0, relaunches: 0, paradigms: 0, families: 1 },
    story: { choices: {}, loanOwed: 0, firstCustomer: null, finished: false }, secrets: { notes: [], codex: [], watchingS: null }, feats: emptyFeats(),
    carried: { finishedBefore: options.finishedBefore ?? false, trophies: options.trophies ?? [] }, offline: { last: null }, settings: { notation: "short", confirmResets: true },
    roomLayout: createDefaultRoomLayout(false),
    engines: createDefaultEnginesState(),
    godMode: { used: false, speed: 1 },
  };
}
