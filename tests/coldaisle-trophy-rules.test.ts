import { describe, expect, it } from "vitest";
import { TROPHY_ROWS } from "../src/lib/trophyData";
import { CA_TROPHIES, caEarned, type TrophyFacts } from "../src/games/coldaisle/trophies";
import type {
  AutomationState,
  FeatBest,
  FeatCounter,
  FeatFlag,
  GameState,
  MissableId,
  MissableState,
  SkillId,
  SkillLevel,
  StepId,
} from "../src/games/coldaisle/types";

const SKILL_IDS: readonly SkillId[] = [
  "chat", "translation", "voice", "code", "math", "computerUse", "files", "vision", "audio",
  "imageGen", "video", "music", "reasoning", "webSearch", "memory", "science",
  "tools", "agents", "robotics", "worldModels", "safety", "speed",
];
const STEP_IDS: readonly StepId[] = [
  "market", "design", "gather", "clean", "buy", "assemble", "rack", "power",
  "train", "evaluate", "tune", "compress", "serve", "operate", "reinvest",
];
const AUTOMATED_STEPS: readonly StepId[] = STEP_IDS.filter((id) => id !== "reinvest");
const FEAT_COUNTERS: readonly FeatCounter[] = [
  "predictions", "throttles", "breakerTrips", "apiCustomers", "trainingRuns", "serversAssembled", "firstTryBoots",
  "missingPartBoots", "wrongSocketTries", "perfectPastes", "partsBurned", "stableOverclocks", "blueprintsSaved",
  "usedBought", "fakesSpotted", "oversizeStarts", "leaderboardTops", "runsRecovered", "outagesSurvivedOnBackup",
  "nodesBought", "keystonesBought", "respecs", "autoBuyersHired", "offlineCollects", "fullCapCollects",
  "perfectSurges", "incidentsFixedByHand", "forecastsWon", "wrongAnswersCaught", "enterpriseSigned",
  "politeWords", "ransomwareRestores", "fullDenoises", "solarFields", "reactors", "dayCycles",
];
const FEAT_BESTS: readonly FeatBest[] = [
  "era", "hardwareRank", "oneHardwareOwned", "serversAtOnce", "rackRow", "fibreRacks", "coolantLoops", "highUtilS",
  "fiveNinesS", "plots", "campuses", "continents", "contextTokens", "denoiseSteps", "branchesDone",
  "weightsBanked", "serverRestarts", "topClockS", "builtFromBlueprint", "pM", "ii", "trainingRunS", "agentsOnOneJob",
];
const MISSABLES: readonly MissableId[] = [
  "speedrun", "firstWords", "dayOneBeliever", "noBurnouts", "firstTry", "bootstrapped", "honestMachine", "byHand",
  "theOriginal", "theOffer", "foundingData", "blackoutHero", "oneShotLaunch", "secretKeeper", "deadlineLegend", "greenFromDayOne",
];

function freshState(): GameState {
  const skills = {} as Record<SkillId, SkillLevel>;
  const bestSkill = {} as Record<SkillId, SkillLevel>;
  for (const id of SKILL_IDS) {
    skills[id] = 0;
    bestSkill[id] = 0;
  }
  const automation = {} as Record<StepId, AutomationState>;
  for (const id of STEP_IDS) automation[id] = { unlocked: false, on: false };
  const count = {} as Record<FeatCounter, number>;
  for (const id of FEAT_COUNTERS) count[id] = 0;
  const best = {} as Record<FeatBest, number>;
  for (const id of FEAT_BESTS) best[id] = 0;
  const missables = {} as Record<MissableId, MissableState>;
  for (const id of MISSABLES) missables[id] = "open";

  return {
    version: 1,
    seed: 42,
    rng: { a: 42 },
    clock: { tick: 0, playedS: 0, day: 0, days: 0 },
    era: 1,
    money: 0,
    researchPoints: 0,
    lifetime: { tokens: 0, money: 0, requestsServed: 0, requestsRejected: 0, dataTB: 0, contractsDone: 0 },
    nextUid: 1,
    inventory: [],
    usedMarket: [],
    servers: [],
    benchUid: null,
    blueprints: [],
    fleet: [],
    hardware: {},
    plots: [],
    campuses: [],
    power: { sources: {}, storedJ: 0, outageS: 0 },
    cooling: { units: {}, roomC: 22 },
    datasets: [],
    model: {
      name: "Seed-1",
      family: 1,
      version: 1,
      pM: 0.001,
      precision: 16,
      dataQuality: 0.5,
      progress: 0,
      researchII: 0,
      skills,
      targetSkills: [],
      tuning: { helpfulness: 0.5, honesty: 0.5, caution: 0.5, warmth: 0.5 },
      contextTokens: 256,
      personality: "plain",
      firstWords: null,
      deployed: false,
      safetyTested: false,
    },
    training: null,
    market: { price: 0.02, demand: 0, queue: 0, offers: [], active: [], rivalII: 1, answer: null },
    trust: { score: 50, uptime: 1 },
    incidents: [],
    surge: null,
    surgeInS: 0,
    forecast: null,
    automation,
    tree: { owned: ["start"], respecReady: false },
    features: [],
    research: [],
    resets: { weights: 0, patents: 0, insights: 0, releases: 0, relaunches: 0, paradigms: 0, families: 0 },
    story: { choices: {}, loanOwed: 0, firstCustomer: null, finished: false },
    secrets: { notes: [], codex: [], watchingS: null },
    feats: {
      count,
      best,
      bestPue: null,
      streakS: { highUtil: 0, fiveNines: 0 },
      bestSkill,
      flags: {},
      missables,
      eraAtS: {},
      partsOwned: [],
      visited: [],
      gallery: [],
    },
    carried: { finishedBefore: false, trophies: [] },
    offline: { last: null },
    settings: { notation: "short", confirmResets: true },
  };
}

const FACTS: TrophyFacts = {
  partIds: ["part-a", "part-b"],
  plotIds: ["plot-a", "plot-b"],
  eraOneHardware: ["hw-1", "hw-2"],
  continents: 7,
  skills: SKILL_IDS,
};

type Mutate = (s: GameState) => void;

/** One step under a threshold, also past the exact integer range where n - 1 rounds back to n. */
const below = (n: number): number => (Number.isSafeInteger(n) ? n - 1 : n * (1 - 1e-9));
const at = (threshold: number, set: (s: GameState, n: number) => void): [Mutate, Mutate] => [
  (s) => set(s, below(threshold)),
  (s) => set(s, threshold),
];
const cnt = (key: FeatCounter, threshold: number): [Mutate, Mutate] =>
  at(threshold, (s, n) => { s.feats.count[key] = n; });
const bst = (key: FeatBest, threshold: number): [Mutate, Mutate] =>
  at(threshold, (s, n) => { s.feats.best[key] = n; });
const life = (key: keyof GameState["lifetime"], threshold: number): [Mutate, Mutate] =>
  at(threshold, (s, n) => { s.lifetime[key] = n; });
const reset = (key: keyof GameState["resets"], threshold: number): [Mutate, Mutate] =>
  at(threshold, (s, n) => { s.resets[key] = n; });
const flag = (key: FeatFlag): [Mutate, Mutate] => [
  () => {},
  (s) => { s.feats.flags[key] = true; },
];
const missable = (key: MissableId): [Mutate, Mutate] => [
  (s) => { s.feats.missables[key] = "lost"; },
  (s) => { s.feats.missables[key] = "won"; },
];
const skillV = (key: SkillId): [Mutate, Mutate] => [
  (s) => { s.feats.bestSkill[key] = 4; },
  (s) => { s.feats.bestSkill[key] = 5; },
];
/** Unlocked means level I. */
const skillI = (key: SkillId): [Mutate, Mutate] => [
  (s) => { s.feats.bestSkill[key] = 0; },
  (s) => { s.feats.bestSkill[key] = 1; },
];
const gallery = (n: number): Mutate => (s) => {
  s.feats.gallery = Array.from({ length: n }, (_, i) => ({ seed: i + 1, steps: 10 }));
};
const visited = (n: number): Mutate => (s) => {
  s.feats.visited = Array.from({ length: n }, (_, i) => `hw-${i}`);
};
const notes = (n: number): Mutate => (s) => {
  s.secrets.notes = Array.from({ length: n }, (_, i) => `note-${i}`);
};
const automate = (skip: StepId | null): Mutate => (s) => {
  for (const step of AUTOMATED_STEPS) {
    if (step === skip) continue;
    s.automation[step] = { unlocked: true, on: true };
  }
};

const CASES: [string, Mutate, Mutate][] = [
  // 1-8
  ["ca-hello-world", ...life("tokens", 1)],
  ["ca-it-guessed-a-letter", ...cnt("predictions", 1)],
  ["ca-desk-job",
    (s) => { s.hardware = { "hw-1": 5, "hw-2": 4, "other": 100 }; },
    (s) => { s.hardware = { "hw-1": 5, "hw-2": 5, "other": 100 }; }],
  ["ca-fan-noise", ...cnt("throttles", 1)],
  ["ca-tripped-breaker", ...cnt("breakerTrips", 1)],
  ["ca-paying-customer", ...cnt("apiCustomers", 1)],
  ["ca-loss-going-down", ...cnt("trainingRuns", 1)],
  ["ca-batch-of-one", ...flag("batching")],

  // 9-18
  ["ca-out-of-the-bedroom", ...bst("era", 2)],
  ["ca-closet-case", ...bst("era", 3)],
  ["ca-room-for-racks", ...bst("era", 4)],
  ["ca-caged-in", ...bst("era", 5)],
  ["ca-hall-pass", ...bst("era", 6)],
  ["ca-water-works", ...bst("era", 7)],
  ["ca-own-the-meter", ...bst("era", 8)],
  ["ca-more-than-one-roof", ...bst("era", 9)],
  ["ca-low-orbit", ...bst("era", 10)],
  ["ca-past-the-map", ...bst("hardwareRank", 40)],

  // 19-26 tokens
  ["ca-a-thousand-words", ...life("tokens", 1e3)],
  ["ca-million-token-club", ...life("tokens", 1e6)],
  ["ca-billion-served", ...life("tokens", 1e9)],
  ["ca-trillion-talk", ...life("tokens", 1e12)],
  ["ca-quadrillion-quips", ...life("tokens", 1e15)],
  ["ca-numbers-need-names", ...life("tokens", 1e18)],
  ["ca-scientific-notation", ...life("tokens", 1e30)],
  ["ca-the-counter-gave-up", ...life("tokens", 1e42)],

  // 27-31 money
  ["ca-ramen-money", ...life("money", 1e3)],
  ["ca-seed-round", ...life("money", 1e6)],
  ["ca-unicorn", ...life("money", 1e9)],
  ["ca-bigger-than-a-count", ...life("money", 1e12)],
  ["ca-money-is-a-rounding", ...life("money", 1e30)],

  // 32-48 machines and sites
  ["ca-row-of-twelve", ...bst("rackRow", 12)],
  ["ca-cable-management", ...bst("fibreRacks", 50)],
  ["ca-hot-aisle-cold-aisl", ...flag("containedAisle")],
  ["ca-liquid-assets", ...bst("coolantLoops", 25)],
  ["ca-pue-1-2", (s) => { s.feats.bestPue = 1.2001; }, (s) => { s.feats.bestPue = 1.2; }],
  ["ca-pue-1-05", (s) => { s.feats.bestPue = 1.0501; }, (s) => { s.feats.bestPue = 1.05; }],
  ["ca-full-plate", ...bst("oneHardwareOwned", 100)],
  ["ca-stacked", ...bst("oneHardwareOwned", 300)],
  ["ca-nothing-idle", ...bst("highUtilS", 600)],
  ["ca-redundant", ...cnt("outagesSurvivedOnBackup", 1)],
  ["ca-new-wall-who-dis", ...bst("plots", 1)],
  ["ca-good-neighbours", ...bst("plots", 10)],
  ["ca-sprawl", ...bst("plots", 25)],
  ["ca-zoning-board-nightm", ...bst("plots", 60)],
  ["ca-all-of-it",
    (s) => { s.plots = ["desk", "plot-a"]; },
    (s) => { s.plots = ["desk", "plot-a", "plot-b"]; }],
  ["ca-second-home", ...bst("campuses", 2)],
  ["ca-every-time-zone", ...bst("continents", 7)],

  // 49-58 models and skills unlocked
  ["ca-autocomplete", ...flag("shippedBigram")],
  ["ca-chatty", ...flag("shippedChat")],
  ["ca-attention-paid", ...flag("attention")],
  ["ca-long-memory", ...bst("contextTokens", 1_000_000)],
  ["ca-image-gen-ready", ...skillI("imageGen")],
  ["ca-say-it-back", ...skillI("voice")],
  ["ca-moving-pictures", ...skillI("video")],
  ["ca-think-first", ...skillI("reasoning")],
  ["ca-has-tools", ...skillI("agents")],
  ["ca-world-builder", ...skillI("worldModels")],

  // 59-64 image generation
  ["ca-pure-noise", ...cnt("fullDenoises", 1)],
  ["ca-six-fingers", ...flag("sixFingers")],
  ["ca-five-fingers", ...flag("fiveFingers")],
  ["ca-gallery-wall", gallery(24), gallery(25)],
  ["ca-fifty-steps", ...bst("denoiseSteps", 50)],
  ["ca-one-step-wonder", ...flag("oneStep")],

  // 65-71 skill tree
  ["ca-first-branch", ...cnt("nodesBought", 1)],
  ["ca-specialist", ...bst("branchesDone", 1)],
  ["ca-double-major", ...bst("branchesDone", 2)],
  ["ca-full-ride", ...bst("branchesDone", 4)],
  ["ca-know-it-all", ...flag("allNodes")],
  ["ca-keystone", ...cnt("keystonesBought", 1)],
  ["ca-no-regrets", ...cnt("respecs", 1)],

  // 72-81 releases, weights and automation
  ["ca-version-two", ...reset("releases", 1)],
  ["ca-point-releases", ...reset("releases", 5)],
  ["ca-model-zoo", ...reset("releases", 25)],
  ["ca-deprecated", ...reset("releases", 100)],
  ["ca-open-weights", ...bst("weightsBanked", 1_000)],
  ["ca-heavyweight", ...bst("weightsBanked", 1_000_000)],
  ["ca-set-and-forget", ...cnt("autoBuyersHired", 1)],
  ["ca-lights-out", ...flag("hallAutomated")],
  ["ca-while-you-were-out", ...cnt("offlineCollects", 1)],
  ["ca-night-shift", ...cnt("fullCapCollects", 1)],

  // 82-89 market and secrets in the world
  ["ca-perfect-batch", ...cnt("perfectSurges", 1)],
  ["ca-firefighter", ...cnt("incidentsFixedByHand", 25)],
  ["ca-good-call", ...cnt("forecastsWon", 10)],
  ["ca-speedrun", ...missable("speedrun")],
  ["ca-turn-it-off-and-on", ...bst("serverRestarts", 10)],
  ["ca-touch-grass", ...flag("window")],
  ["ca-ask-it-anything", ...flag("whoAreYou")],
  ["ca-it-says-sorry", ...cnt("wrongAnswersCaught", 10)],

  // 90-99 contracts, power and play
  ["ca-first-contract", ...cnt("enterpriseSigned", 1)],
  ["ca-five-nines", ...bst("fiveNinesS", 3600)],
  ["ca-rate-limited", ...life("requestsRejected", 1_000)],
  ["ca-household-name", ...life("requestsServed", 1_000_000_000)],
  ["ca-sunny-side", ...cnt("solarFields", 1)],
  ["ca-split-the-atom", ...cnt("reactors", 1)],
  ["ca-off-the-grid", ...flag("offGrid")],
  ["ca-lights-on", ...cnt("dayCycles", 1)],
  ["ca-tour-guide", visited(39), visited(40)],
  ["ca-centurion",
    (s) => { s.clock.playedS = 359_999; },
    (s) => { s.clock.playedS = 360_000; }],

  // 100-119 bench and hardware
  ["ca-first-screwdriver", ...cnt("serversAssembled", 1)],
  ["ca-it-posts", ...cnt("firstTryBoots", 1)],
  ["ca-three-short-beeps", ...cnt("missingPartBoots", 1)],
  ["ca-wrong-socket", ...cnt("wrongSocketTries", 1)],
  ["ca-paste-master", ...cnt("perfectPastes", 10)],
  ["ca-magic-smoke", ...cnt("partsBurned", 1)],
  ["ca-silent-night", ...flag("silentBuild")],
  ["ca-overclocker", ...cnt("stableOverclocks", 1)],
  ["ca-edge-of-stable", ...bst("topClockS", 3600)],
  ["ca-clean-build", ...flag("cleanCables")],
  ["ca-spaghetti-code", ...flag("crossedCables")],
  ["ca-blueprint", ...cnt("blueprintsSaved", 1)],
  ["ca-copy-paste", ...bst("builtFromBlueprint", 100)],
  ["ca-parts-hoarder",
    (s) => { s.feats.partsOwned = ["part-a"]; },
    (s) => { s.feats.partsOwned = ["part-a", "part-b"]; }],
  ["ca-flagship", ...flag("flagship")],
  ["ca-used-but-not-abused", ...cnt("usedBought", 1)],
  ["ca-read-the-label", ...cnt("fakesSpotted", 1)],
  ["ca-full-slots", ...flag("fullEightCard")],
  ["ca-under-water", ...flag("liquidSled")],
  ["ca-deep-bath", ...flag("immersionTank")],

  // 120-129 model size and intelligence
  ["ca-one-million", ...bst("pM", 1)],
  ["ca-billionaire-brain", ...bst("pM", 1_000)],
  ["ca-trillion-club", ...bst("pM", 1_000_000)],
  ["ca-too-big-to-fit", ...cnt("oversizeStarts", 1)],
  ["ca-shrink-ray", ...flag("losslessHalving")],
  ["ca-small-but-mighty", ...flag("smallButMighty")],
  ["ca-sharp-as-a-tack", ...bst("ii", 25)],
  ["ca-honor-roll", ...bst("ii", 75)],
  ["ca-genius-grant", ...bst("ii", 100)],
  ["ca-off-the-chart", ...bst("ii", 150)],

  // 130-148 skills at V
  ["ca-good-talker", ...skillV("chat")],
  ["ca-ships-on-friday", ...skillV("code")],
  ["ca-look-no-hands", ...skillV("computerUse")],
  ["ca-read-the-whole-pdf", ...skillV("files")],
  ["ca-twenty-twenty", ...skillV("vision")],
  ["ca-art-department", ...skillV("imageGen")],
  ["ca-golden-voice", ...skillV("voice")],
  ["ca-directors-cut", ...skillV("video")],
  ["ca-show-your-work", ...skillV("reasoning")],
  ["ca-carry-the-one", ...skillV("math")],
  ["ca-cite-your-sources", ...skillV("webSearch")],
  ["ca-never-forgets", ...skillV("memory")],
  ["ca-polyglot", ...skillV("translation")],
  ["ca-peer-review", ...skillV("science")],
  ["ca-hands-on", ...skillV("robotics")],
  ["ca-team-player", ...bst("agentsOnOneJob", 100)],
  ["ca-do-no-harm", ...skillV("safety")],
  ["ca-renaissance-model", ...flag("allSkillsThree")],
  ["ca-jack-of-all-trades",
    (s) => {
      for (const id of SKILL_IDS) s.feats.bestSkill[id] = id === "speed" ? 4 : 5;
    },
    (s) => {
      for (const id of SKILL_IDS) s.feats.bestSkill[id] = 5;
    }],

  // 149-159 data, training and contracts
  ["ca-data-miner", ...life("dataTB", 1)],
  ["ca-garbage-in", ...flag("unfilteredRun")],
  ["ca-squeaky-clean", ...flag("cleanRun")],
  ["ca-fair-and-square", ...flag("licensedRun")],
  ["ca-benchmarked", ...cnt("leaderboardTops", 1)],
  ["ca-overfit", ...flag("overfit")],
  ["ca-early-stopping", ...flag("earlyStop")],
  ["ca-no-sleep", ...bst("trainingRunS", 86_400)],
  ["ca-checkpoint-saved", ...cnt("runsRecovered", 1)],
  ["ca-contract-killer", ...life("contractsDone", 500)],
  ["ca-paradigm-shift", ...reset("paradigms", 1)],

  // 160-179 secrets
  ["ca-first-words", ...missable("firstWords")],
  ["ca-the-cat", ...flag("cat")],
  ["ca-seven-of-them", notes(6), notes(7)],
  ["ca-cheat-thermostat", ...flag("cheatCode")],
  ["ca-3-am-thoughts", ...flag("threeAm")],
  ["ca-duck-debugger", ...flag("duck")],
  ["ca-the-basement", ...flag("basement")],
  ["ca-old-friend", ...flag("laptopInOrbit")],
  ["ca-hello-again", ...flag("rememberFirstWords")],
  ["ca-blue-screen", ...flag("blueScreen")],
  ["ca-forty-two", ...flag("fortyTwo")],
  ["ca-please-and-thank-yo", ...cnt("politeWords", 100)],
  ["ca-do-you-dream",
    (s) => { s.secrets.watchingS = 599; },
    (s) => { s.secrets.watchingS = 600; }],
  ["ca-haunted-rack", ...flag("hauntedRack")],
  ["ca-signal-from-orbit", ...flag("orbitSignal")],
  ["ca-the-other-lab", ...flag("rivalCampus")],
  ["ca-pixel-perfect", ...flag("pixelPicture")],
  ["ca-morse-rack", ...flag("morseRack")],
  ["ca-zero-days", ...cnt("ransomwareRestores", 1)],
  ["ca-meta", ...flag("manualRun")],

  // 180-193 missables
  ["ca-day-one-believer", ...missable("dayOneBeliever")],
  ["ca-no-burnouts", ...missable("noBurnouts")],
  ["ca-first-try", ...missable("firstTry")],
  ["ca-bootstrapped", ...missable("bootstrapped")],
  ["ca-honest-machine", ...missable("honestMachine")],
  ["ca-by-hand", ...missable("byHand")],
  ["ca-the-original", ...missable("theOriginal")],
  ["ca-the-offer", ...missable("theOffer")],
  ["ca-founding-data", ...missable("foundingData")],
  ["ca-blackout-hero", ...missable("blackoutHero")],
  ["ca-one-shot-launch", ...missable("oneShotLaunch")],
  ["ca-secret-keeper", ...missable("secretKeeper")],
  ["ca-deadline-legend", ...missable("deadlineLegend")],
  ["ca-green-from-day-one", ...missable("greenFromDayOne")],

  // 194-199 late game
  ["ca-moonshot", ...flag("moonHall")],
  ["ca-dyson-draft", ...flag("sunRing")],
  ["ca-million-servers", ...bst("serversAtOnce", 1_000_000)],
  ["ca-ten-dot-oh", ...reset("families", 10)],
  ["ca-all-systems", automate("operate"), automate(null)],
  ["ca-full-circle",
    (s) => { s.carried.finishedBefore = false; },
    (s) => { s.carried.finishedBefore = true; }],
];

describe("Cold Aisle trophy rules", () => {
  it("has exactly the 199 design ids in order", () => {
    const ids = TROPHY_ROWS.coldaisle.map(([id]) => id);
    expect(ids).toHaveLength(199);
    expect(Object.keys(CA_TROPHIES)).toEqual(ids);
    expect(CASES.map(([id]) => id)).toEqual(ids);
    expect(new Set(CASES.map(([id]) => id)).size).toBe(199);
  });

  it("earns nothing on a fresh save and changes nothing", () => {
    const s = freshState();
    const before = structuredClone(s);
    expect(caEarned(s, FACTS)).toEqual([]);
    for (const rule of Object.values(CA_TROPHIES)) expect(rule(s, FACTS)).toBe(false);
    expect(s).toEqual(before);
  });

  it("has a just-short state and an earning state for every id, and no rule changes the state", () => {
    for (const [id, justShort, enough] of CASES) {
      const short = freshState();
      justShort(short);
      expect(CA_TROPHIES[id](short, FACTS), `${id} just short`).toBe(false);

      const ready = freshState();
      enough(ready);
      const before = structuredClone(ready);
      expect(CA_TROPHIES[id](ready, FACTS), `${id} enough`).toBe(true);
      expect(caEarned(ready, FACTS), `${id} earned`).toContain(id);
      expect(ready, `${id} mutated the state`).toEqual(before);
    }
  });

  it("also accepts the flag paths for Do You Dream and Past the Map", () => {
    const dream = freshState();
    dream.feats.flags.idleWatch = true;
    expect(CA_TROPHIES["ca-do-you-dream"](dream, FACTS)).toBe(true);

    const last = freshState();
    last.feats.flags.lastHardware = true;
    expect(CA_TROPHIES["ca-past-the-map"](last, FACTS)).toBe(true);
  });

  it("counts a rule that throws as not earned", () => {
    const broken: TrophyFacts = {
      ...FACTS,
      get partIds(): readonly string[] {
        throw new Error("missing parts table");
      },
    };
    const s = freshState();
    s.feats.partsOwned = ["part-a", "part-b"];
    expect(() => caEarned(s, broken)).not.toThrow();
    expect(caEarned(s, broken)).not.toContain("ca-parts-hoarder");
  });
});
