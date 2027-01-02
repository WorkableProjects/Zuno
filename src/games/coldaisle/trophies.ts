/**
 * Cold Aisle's 199 earnable trophies, decided from the save.
 * The 200th (ca-platinum) is awarded by Zuno once every id here is earned.
 * Everything read from tables is passed in through TrophyFacts so this file stays pure and needs no data import.
 */
import type { FeatFlag, GameState, SkillId, SkillLevel, StepId } from "./types";

export interface TrophyFacts {
  partIds: readonly string[];
  plotIds: readonly string[];
  eraOneHardware: readonly string[];
  continents: number;
  skills: readonly SkillId[];
}

/** 40 things are bought in bulk (types.ts, HardwareDef.rank 1..40). */
const HARDWARE_KINDS = 40;
const HOUR = 3600;
const DAY = 24 * HOUR;
const TEN_MINUTES = 10 * 60;
/** The 14 steps that can be automated. reinvest never can. */
const AUTOMATED_STEPS: readonly StepId[] = [
  "market", "design", "gather", "clean", "buy", "assemble", "rack",
  "power", "train", "evaluate", "tune", "compress", "serve", "operate",
];

const has = (s: GameState, flag: FeatFlag): boolean => s.feats.flags[flag] === true;
const count = (s: GameState, key: keyof GameState["feats"]["count"]): number => s.feats.count[key];
const best = (s: GameState, key: keyof GameState["feats"]["best"]): number => s.feats.best[key];
const won = (s: GameState, id: keyof GameState["feats"]["missables"]): boolean => s.feats.missables[id] === "won";
const skill = (s: GameState, id: SkillId, level: SkillLevel): boolean => s.feats.bestSkill[id] >= level;
const allOwned = (owned: readonly string[], needed: readonly string[]): boolean =>
  needed.length > 0 && needed.every((id) => owned.includes(id));

export const CA_TROPHIES: Record<string, (s: GameState, f: TrophyFacts) => boolean> = {
  // Firsts and early loop
  "ca-hello-world": (s) => s.lifetime.tokens >= 1,
  "ca-it-guessed-a-letter": (s) => count(s, "predictions") >= 1,
  "ca-desk-job": (s, f) => f.eraOneHardware.reduce((total, id) => total + (s.hardware[id] ?? 0), 0) >= 10,
  "ca-fan-noise": (s) => count(s, "throttles") >= 1,
  "ca-tripped-breaker": (s) => count(s, "breakerTrips") >= 1,
  "ca-paying-customer": (s) => count(s, "apiCustomers") >= 1,
  "ca-loss-going-down": (s) => count(s, "trainingRuns") >= 1,
  "ca-batch-of-one": (s) => has(s, "batching"),

  // Eras, ending at Orbit
  "ca-out-of-the-bedroom": (s) => best(s, "era") >= 2,
  "ca-closet-case": (s) => best(s, "era") >= 3,
  "ca-room-for-racks": (s) => best(s, "era") >= 4,
  "ca-caged-in": (s) => best(s, "era") >= 5,
  "ca-hall-pass": (s) => best(s, "era") >= 6,
  "ca-water-works": (s) => best(s, "era") >= 7,
  "ca-own-the-meter": (s) => best(s, "era") >= 8,
  "ca-more-than-one-roof": (s) => best(s, "era") >= 9,
  "ca-low-orbit": (s) => best(s, "era") >= 10,
  "ca-past-the-map": (s) => has(s, "lastHardware") || best(s, "hardwareRank") >= HARDWARE_KINDS,

  // Tokens made
  "ca-a-thousand-words": (s) => s.lifetime.tokens >= 1e3,
  "ca-million-token-club": (s) => s.lifetime.tokens >= 1e6,
  "ca-billion-served": (s) => s.lifetime.tokens >= 1e9,
  "ca-trillion-talk": (s) => s.lifetime.tokens >= 1e12,
  "ca-quadrillion-quips": (s) => s.lifetime.tokens >= 1e15,
  "ca-numbers-need-names": (s) => s.lifetime.tokens >= 1e18,
  "ca-scientific-notation": (s) => s.lifetime.tokens >= 1e30,
  "ca-the-counter-gave-up": (s) => s.lifetime.tokens >= 1e42,

  // Money earned
  "ca-ramen-money": (s) => s.lifetime.money >= 1e3,
  "ca-seed-round": (s) => s.lifetime.money >= 1e6,
  "ca-unicorn": (s) => s.lifetime.money >= 1e9,
  "ca-bigger-than-a-count": (s) => s.lifetime.money >= 1e12,
  "ca-money-is-a-rounding": (s) => s.lifetime.money >= 1e30,

  // Buildings, cooling and plots
  "ca-row-of-twelve": (s) => best(s, "rackRow") >= 12,
  "ca-cable-management": (s) => best(s, "fibreRacks") >= 50,
  "ca-hot-aisle-cold-aisl": (s) => has(s, "containedAisle"),
  "ca-liquid-assets": (s) => best(s, "coolantLoops") >= 25,
  "ca-pue-1-2": (s) => s.feats.bestPue !== null && s.feats.bestPue <= 1.2,
  "ca-pue-1-05": (s) => s.feats.bestPue !== null && s.feats.bestPue <= 1.05,
  "ca-full-plate": (s) => best(s, "oneHardwareOwned") >= 100,
  "ca-stacked": (s) => best(s, "oneHardwareOwned") >= 300,
  "ca-nothing-idle": (s) => best(s, "highUtilS") >= TEN_MINUTES,
  "ca-redundant": (s) => count(s, "outagesSurvivedOnBackup") >= 1,
  "ca-new-wall-who-dis": (s) => best(s, "plots") >= 1,
  "ca-good-neighbours": (s) => best(s, "plots") >= 10,
  "ca-sprawl": (s) => best(s, "plots") >= 25,
  "ca-zoning-board-nightm": (s) => best(s, "plots") >= 60,
  "ca-all-of-it": (s, f) => allOwned(s.plots, f.plotIds),
  "ca-second-home": (s) => best(s, "campuses") >= 2,
  "ca-every-time-zone": (s, f) => f.continents > 0 && best(s, "continents") >= f.continents,

  // Models and skills unlocked: level I is enough, level V has its own trophies below
  "ca-autocomplete": (s) => has(s, "shippedBigram"),
  "ca-chatty": (s) => has(s, "shippedChat"),
  "ca-attention-paid": (s) => has(s, "attention"),
  "ca-long-memory": (s) => best(s, "contextTokens") >= 1_000_000,
  "ca-image-gen-ready": (s) => skill(s, "imageGen", 1),
  "ca-say-it-back": (s) => skill(s, "voice", 1),
  "ca-moving-pictures": (s) => skill(s, "video", 1),
  "ca-think-first": (s) => skill(s, "reasoning", 1),
  "ca-has-tools": (s) => skill(s, "agents", 1),
  "ca-world-builder": (s) => skill(s, "worldModels", 1),

  // Image generation
  "ca-pure-noise": (s) => count(s, "fullDenoises") >= 1,
  "ca-six-fingers": (s) => has(s, "sixFingers"),
  "ca-five-fingers": (s) => has(s, "fiveFingers"),
  "ca-gallery-wall": (s) => s.feats.gallery.length >= 25,
  "ca-fifty-steps": (s) => best(s, "denoiseSteps") >= 50,
  "ca-one-step-wonder": (s) => has(s, "oneStep"),

  // Skill tree
  "ca-first-branch": (s) => count(s, "nodesBought") >= 1,
  "ca-specialist": (s) => best(s, "branchesDone") >= 1,
  "ca-double-major": (s) => best(s, "branchesDone") >= 2,
  "ca-full-ride": (s) => best(s, "branchesDone") >= 4,
  "ca-know-it-all": (s) => has(s, "allNodes"),
  "ca-keystone": (s) => count(s, "keystonesBought") >= 1,
  "ca-no-regrets": (s) => count(s, "respecs") >= 1,

  // Releases, weights and automation
  "ca-version-two": (s) => s.resets.releases >= 1,
  "ca-point-releases": (s) => s.resets.releases >= 5,
  "ca-model-zoo": (s) => s.resets.releases >= 25,
  "ca-deprecated": (s) => s.resets.releases >= 100,
  "ca-open-weights": (s) => best(s, "weightsBanked") >= 1_000,
  "ca-heavyweight": (s) => best(s, "weightsBanked") >= 1_000_000,
  "ca-set-and-forget": (s) => count(s, "autoBuyersHired") >= 1,
  "ca-lights-out": (s) => has(s, "hallAutomated"),
  "ca-while-you-were-out": (s) => count(s, "offlineCollects") >= 1,
  "ca-night-shift": (s) => count(s, "fullCapCollects") >= 1,

  // Market, incidents and contracts
  "ca-perfect-batch": (s) => count(s, "perfectSurges") >= 1,
  "ca-firefighter": (s) => count(s, "incidentsFixedByHand") >= 25,
  "ca-good-call": (s) => count(s, "forecastsWon") >= 10,
  "ca-speedrun": (s) => won(s, "speedrun"),
  "ca-turn-it-off-and-on": (s) => best(s, "serverRestarts") >= 10,
  "ca-touch-grass": (s) => has(s, "window"),
  "ca-ask-it-anything": (s) => has(s, "whoAreYou"),
  "ca-it-says-sorry": (s) => count(s, "wrongAnswersCaught") >= 10,
  "ca-first-contract": (s) => count(s, "enterpriseSigned") >= 1,
  "ca-five-nines": (s) => best(s, "fiveNinesS") >= HOUR,
  "ca-rate-limited": (s) => s.lifetime.requestsRejected >= 1_000,
  "ca-household-name": (s) => s.lifetime.requestsServed >= 1_000_000_000,
  "ca-sunny-side": (s) => count(s, "solarFields") >= 1,
  "ca-split-the-atom": (s) => count(s, "reactors") >= 1,
  "ca-off-the-grid": (s) => has(s, "offGrid"),
  "ca-lights-on": (s) => count(s, "dayCycles") >= 1,
  "ca-tour-guide": (s) => new Set(s.feats.visited).size >= HARDWARE_KINDS,
  "ca-centurion": (s) => s.clock.playedS >= 100 * HOUR,

  // The bench and hardware
  "ca-first-screwdriver": (s) => count(s, "serversAssembled") >= 1,
  "ca-it-posts": (s) => count(s, "firstTryBoots") >= 1,
  "ca-three-short-beeps": (s) => count(s, "missingPartBoots") >= 1,
  "ca-wrong-socket": (s) => count(s, "wrongSocketTries") >= 1,
  "ca-paste-master": (s) => count(s, "perfectPastes") >= 10,
  "ca-magic-smoke": (s) => count(s, "partsBurned") >= 1,
  "ca-silent-night": (s) => has(s, "silentBuild"),
  "ca-overclocker": (s) => count(s, "stableOverclocks") >= 1,
  "ca-edge-of-stable": (s) => best(s, "topClockS") >= HOUR,
  "ca-clean-build": (s) => has(s, "cleanCables"),
  "ca-spaghetti-code": (s) => has(s, "crossedCables"),
  "ca-blueprint": (s) => count(s, "blueprintsSaved") >= 1,
  "ca-copy-paste": (s) => best(s, "builtFromBlueprint") >= 100,
  "ca-parts-hoarder": (s, f) => allOwned(s.feats.partsOwned, f.partIds),
  "ca-flagship": (s) => has(s, "flagship"),
  "ca-used-but-not-abused": (s) => count(s, "usedBought") >= 1,
  "ca-read-the-label": (s) => count(s, "fakesSpotted") >= 1,
  "ca-full-slots": (s) => has(s, "fullEightCard"),
  "ca-under-water": (s) => has(s, "liquidSled"),
  "ca-deep-bath": (s) => has(s, "immersionTank"),

  // Model size and intelligence
  "ca-one-million": (s) => best(s, "pM") >= 1,
  "ca-billionaire-brain": (s) => best(s, "pM") >= 1_000,
  "ca-trillion-club": (s) => best(s, "pM") >= 1_000_000,
  "ca-too-big-to-fit": (s) => count(s, "oversizeStarts") >= 1,
  "ca-shrink-ray": (s) => has(s, "losslessHalving"),
  "ca-small-but-mighty": (s) => has(s, "smallButMighty"),
  "ca-sharp-as-a-tack": (s) => best(s, "ii") >= 25,
  "ca-honor-roll": (s) => best(s, "ii") >= 75,
  "ca-genius-grant": (s) => best(s, "ii") >= 100,
  "ca-off-the-chart": (s) => best(s, "ii") >= 150,

  // Skills at V
  "ca-good-talker": (s) => skill(s, "chat", 5),
  "ca-ships-on-friday": (s) => skill(s, "code", 5),
  "ca-look-no-hands": (s) => skill(s, "computerUse", 5),
  "ca-read-the-whole-pdf": (s) => skill(s, "files", 5),
  "ca-twenty-twenty": (s) => skill(s, "vision", 5),
  "ca-art-department": (s) => skill(s, "imageGen", 5),
  "ca-golden-voice": (s) => skill(s, "voice", 5),
  "ca-directors-cut": (s) => skill(s, "video", 5),
  "ca-show-your-work": (s) => skill(s, "reasoning", 5),
  "ca-carry-the-one": (s) => skill(s, "math", 5),
  "ca-cite-your-sources": (s) => skill(s, "webSearch", 5),
  "ca-never-forgets": (s) => skill(s, "memory", 5),
  "ca-polyglot": (s) => skill(s, "translation", 5),
  "ca-peer-review": (s) => skill(s, "science", 5),
  "ca-hands-on": (s) => skill(s, "robotics", 5),
  "ca-team-player": (s) => best(s, "agentsOnOneJob") >= 100,
  "ca-do-no-harm": (s) => skill(s, "safety", 5),
  "ca-renaissance-model": (s) => has(s, "allSkillsThree"),
  "ca-jack-of-all-trades": (s, f) => f.skills.length > 0 && f.skills.every((id) => skill(s, id, 5)),

  // Data, training and contracts
  "ca-data-miner": (s) => s.lifetime.dataTB >= 1,
  "ca-garbage-in": (s) => has(s, "unfilteredRun"),
  "ca-squeaky-clean": (s) => has(s, "cleanRun"),
  "ca-fair-and-square": (s) => has(s, "licensedRun"),
  "ca-benchmarked": (s) => count(s, "leaderboardTops") >= 1,
  "ca-overfit": (s) => has(s, "overfit"),
  "ca-early-stopping": (s) => has(s, "earlyStop"),
  "ca-no-sleep": (s) => best(s, "trainingRunS") >= DAY,
  "ca-checkpoint-saved": (s) => count(s, "runsRecovered") >= 1,
  "ca-contract-killer": (s) => s.lifetime.contractsDone >= 500,
  "ca-paradigm-shift": (s) => s.resets.paradigms >= 1,

  // Secrets
  "ca-first-words": (s) => won(s, "firstWords"),
  "ca-the-cat": (s) => has(s, "cat"),
  "ca-seven-of-them": (s) => s.secrets.notes.length >= 7,
  "ca-cheat-thermostat": (s) => has(s, "cheatCode"),
  "ca-3-am-thoughts": (s) => has(s, "threeAm"),
  "ca-duck-debugger": (s) => has(s, "duck"),
  "ca-the-basement": (s) => has(s, "basement"),
  "ca-old-friend": (s) => has(s, "laptopInOrbit"),
  "ca-hello-again": (s) => has(s, "rememberFirstWords"),
  "ca-blue-screen": (s) => has(s, "blueScreen"),
  "ca-forty-two": (s) => has(s, "fortyTwo"),
  "ca-please-and-thank-yo": (s) => count(s, "politeWords") >= 100,
  "ca-do-you-dream": (s) => has(s, "idleWatch") || (s.secrets.watchingS !== null && s.secrets.watchingS >= TEN_MINUTES),
  "ca-haunted-rack": (s) => has(s, "hauntedRack"),
  "ca-signal-from-orbit": (s) => has(s, "orbitSignal"),
  "ca-the-other-lab": (s) => has(s, "rivalCampus"),
  "ca-pixel-perfect": (s) => has(s, "pixelPicture"),
  "ca-morse-rack": (s) => has(s, "morseRack"),
  "ca-zero-days": (s) => count(s, "ransomwareRestores") >= 1,
  "ca-meta": (s) => has(s, "manualRun"),

  // Missables: one chance per save, true only when won
  "ca-day-one-believer": (s) => won(s, "dayOneBeliever"),
  "ca-no-burnouts": (s) => won(s, "noBurnouts"),
  "ca-first-try": (s) => won(s, "firstTry"),
  "ca-bootstrapped": (s) => won(s, "bootstrapped"),
  "ca-honest-machine": (s) => won(s, "honestMachine"),
  "ca-by-hand": (s) => won(s, "byHand"),
  "ca-the-original": (s) => won(s, "theOriginal"),
  "ca-the-offer": (s) => won(s, "theOffer"),
  "ca-founding-data": (s) => won(s, "foundingData"),
  "ca-blackout-hero": (s) => won(s, "blackoutHero"),
  "ca-one-shot-launch": (s) => won(s, "oneShotLaunch"),
  "ca-secret-keeper": (s) => won(s, "secretKeeper"),
  "ca-deadline-legend": (s) => won(s, "deadlineLegend"),
  "ca-green-from-day-one": (s) => won(s, "greenFromDayOne"),

  // Late game and completion
  "ca-moonshot": (s) => has(s, "moonHall"),
  "ca-dyson-draft": (s) => has(s, "sunRing"),
  "ca-million-servers": (s) => best(s, "serversAtOnce") >= 1_000_000,
  "ca-ten-dot-oh": (s) => s.resets.families >= 10,
  "ca-all-systems": (s) => AUTOMATED_STEPS.every((step) => s.automation[step].unlocked && s.automation[step].on),
  "ca-full-circle": (s) => s.carried.finishedBefore,
};

/** Every trophy id whose rule is true. A rule that throws counts as not earned. */
export const caEarned = (s: GameState, f: TrophyFacts): string[] => {
  const earned: string[] = [];
  for (const id of Object.keys(CA_TROPHIES)) {
    try {
      if (CA_TROPHIES[id](s, f)) earned.push(id);
    } catch {
      // A save or table this rule cannot read does not earn it.
    }
  }
  return earned;
};
