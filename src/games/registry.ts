import type { BackgroundPreset, GameFile, ValidationResult } from "../game-files/schema/common";
import { HEADBANDS_TYPE, eligibleIdentities, validateHeadbands, type HeadbandsFile } from "../game-files/schema/headbands";
import { LIAR_TYPE, validateLiar, type LiarFile } from "../game-files/schema/liar";
import { ITEM_IDS, RPG_TYPE, formatCoins, itemInfo, validateRpg, type RpgFile } from "../game-files/schema/rpg";
import { BLACKJACK_TYPE, DRAWIT_TYPE, FEUD_TYPE, validateBlackjack, validateDrawIt, validateFeud, type BlackjackFile, type DrawItFile, type FeudFile } from "../game-files/schema/party";
import { GRIDIRON_TYPE, validateGridiron, type GridironFile } from "../game-files/schema/gridiron";
import { TIDEWATER_TYPE, validateTidewater, type TidewaterFile } from "../game-files/schema/tidewater";
import { KITHWARD_TYPE, validateKithward, type KithwardFile } from "../game-files/schema/kithward";
import { UPCYCLE_TYPE, validateUpcycle, type UpcycleFile } from "../game-files/schema/upcycle";
import { COLDAISLE_TYPE, validateColdAisle, type ColdAisleFile } from "../game-files/schema/coldaisle";
import { JEOPARDY_TYPE, countClues, validateJeopardy, type JeopardyFile } from "../game-files/schema/jeopardy";

/**
 * Everything the shell needs to know about a game engine. The dashboard only
 * reads these common fields and never looks inside a game's content.
 * Screens for hosting and building are mapped per game type in app/App.tsx.
 */
export interface GameEngine {
  gameType: string;
  title: string;
  description: string;
  schemaVersions: readonly number[];
  hasBuilder: boolean;
  /** An AI prompt guide exists for building this game's file (builder hub offers it). */
  aiGuide?: boolean;
  appearance: { accentColor: string; backgroundPreset: BackgroundPreset };
  /** In-game display font (self-hosted, lazy loaded by games/gameFont.ts). Omitted games use the shell display face. */
  font?: { id: string; family: string };
  /** The lettering of its logo, where that differs from the font inside the game. */
  titleFont?: { id: string; family: string };
  validate: (raw: Record<string, unknown>) => ValidationResult<GameFile>;
  /** Decorative scene drawn behind the dashboard for this engine. */
  artwork: "board" | "cards" | "statements" | "hands" | "deck" | "sketch" | "survey" | null;
  /** Runs only in online lobbies. The dashboard offers Host lobby and Join instead of Load. */
  onlineOnly?: boolean;
  /** Library grouping: single-player games or games for a group. Defaults to "party". */
  players?: "solo" | "party";
  /** A sample in public/samples that the importer can load. */
  sampleFile: string;
  /** What a game file holds, for the import screen. */
  fileHolds: string;
  /** Builder heading, such as "Build a Jeopardy game". */
  buildTitle: string;
  /** One line for the recent-games tile, such as "5 categories · 25 clues". */
  summarize: (file: GameFile) => string;
  /** Numbers shown in the import preview. */
  stats: (file: GameFile) => Array<[string, string | number]>;
  /** Names listed under the import preview, such as category titles. Null keeps the content private. */
  listing: (file: GameFile) => { label: string; items: string[] } | null;
}

const engines: GameEngine[] = [
  {
    gameType: JEOPARDY_TYPE,
    title: "Jeopardy",
    description: "Categories, clues and point values on one board. Load a game file, name your teams and run the round from this screen.",
    schemaVersions: [1],
    hasBuilder: true,
    aiGuide: true,
    appearance: { accentColor: "#79B8FF", backgroundPreset: "spotlight" },
    font: { id: "anton", family: "Anton" },
    validate: validateJeopardy as GameEngine["validate"],
    artwork: "board",
    sampleFile: "science-review.zuno.json",
    fileHolds: "the categories, clues and answers",
    buildTitle: "Build a Jeopardy game",
    summarize: (f) => {
      const file = f as JeopardyFile;
      const cats = file.content.categories.length;
      return `${cats} ${cats === 1 ? "category" : "categories"} · ${countClues(file)} clues`;
    },
    stats: (f) => {
      const file = f as JeopardyFile;
      return [
        ["Categories", file.content.categories.length],
        ["Clues", countClues(file)],
        ["Final round", file.content.finalJeopardy.enabled ? "Yes" : "No"],
      ];
    },
    listing: (f) => ({ label: "Categories", items: (f as JeopardyFile).content.categories.map((c) => c.title) }),
  },
  {
    gameType: HEADBANDS_TYPE,
    title: "Headbands",
    description: "Everyone holds a secret identity they can't see. Ask the group yes-or-no questions and work out who, or what, you are.",
    schemaVersions: [1],
    hasBuilder: true,
    aiGuide: true,
    appearance: { accentColor: "#FFB454", backgroundPreset: "tide" },
    font: { id: "fredoka", family: "Fredoka" },
    validate: validateHeadbands as GameEngine["validate"],
    artwork: "cards",
    sampleFile: "everyday-things.zuno.json",
    fileHolds: "the deck of identities players guess",
    buildTitle: "Build a Headbands deck",
    summarize: (f) => {
      const n = (f as HeadbandsFile).content.identities.length;
      return `${n} ${n === 1 ? "identity" : "identities"}`;
    },
    stats: (f) => {
      const file = f as HeadbandsFile;
      return [
        ["Text identities", eligibleIdentities(file, "text").length],
        ["Image identities", eligibleIdentities(file, "image").length],
        ["Players", `2 to ${file.settings.maxPlayers}`],
      ];
    },
    // The host may play too, so the preview never lists the deck.
    listing: () => null,
  },
  {
    gameType: LIAR_TYPE,
    title: "LIAR",
    description: "Two truths and a lie. Each storyteller shares three statements with follow-up questions, the group investigates, then everyone votes on the lie.",
    schemaVersions: [1],
    hasBuilder: true,
    appearance: { accentColor: "#FF6B8B", backgroundPreset: "aurora" },
    font: { id: "special-elite", family: "Special Elite" },
    validate: validateLiar as GameEngine["validate"],
    artwork: "statements",
    sampleFile: "liar-prompts.zuno.json",
    fileHolds: "optional question prompts and default settings",
    buildTitle: "Build a LIAR deck",
    summarize: (f) => {
      const n = (f as LiarFile).content.questionPrompts.length;
      return `${n} question ${n === 1 ? "prompt" : "prompts"}`;
    },
    stats: (f) => {
      const file = f as LiarFile;
      return [
        ["Question prompts", file.content.questionPrompts.length],
        ["Players", `${file.settings.minPlayers} to ${file.settings.maxPlayers}`],
        ["Scoring", file.settings.scoringEnabled ? "On" : "Off"],
      ];
    },
    listing: () => null,
  },
  {
    gameType: RPG_TYPE,
    title: "Rock Paper Gamble",
    description: "Rock paper scissors duels with money on the line. Challenge a rival, let everyone else bet on the winner, and take the whole pot.",
    schemaVersions: [1],
    hasBuilder: true,
    appearance: { accentColor: "#7C3AED", backgroundPreset: "vegas" },
    font: { id: "bungee", family: "Bungee" },
    validate: validateRpg as GameEngine["validate"],
    artwork: "hands",
    sampleFile: "rock-paper-gamble.zuno.json",
    fileHolds: "the starting money and the timers",
    buildTitle: "Build a Rock Paper Gamble game",
    summarize: (f) => {
      const file = f as RpgFile;
      return `${formatCoins(file.settings.startingMoney)} each · up to ${file.settings.maxPlayers} players`;
    },
    stats: (f) => {
      const file = f as RpgFile;
      return [
        ["Starting money", formatCoins(file.settings.startingMoney)],
        ["Players", `2 to ${file.settings.maxPlayers}`],
        ["Round timer", `${file.settings.roundSeconds}s`],
        ["Item shop", file.settings.items ? `${ITEM_IDS.length} items` : "Off"],
      ];
    },
    listing: (f) => {
      const file = f as RpgFile;
      return file.settings.items ? { label: "Shop items", items: ITEM_IDS.map((id) => `${itemInfo(id).name} · ${formatCoins(file.settings.itemCosts[id])}`) } : null;
    },
  },
  {
    gameType: BLACKJACK_TYPE,
    title: "Blackjack",
    description: "Everyone plays against the dealer. Bet, hit, stand, double or split, and finish with the most chips.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#16A34A", backgroundPreset: "vegas" },
    font: { id: "playfair-display", family: "Playfair Display" },
    validate: validateBlackjack as GameEngine["validate"],
    artwork: "deck",
    sampleFile: "blackjack.zuno.json",
    fileHolds: "house rules and default settings",
    buildTitle: "Build a Blackjack game",
    summarize: (f) => {
      const s = (f as BlackjackFile).settings;
      return `${s.decks} deck${s.decks === 1 ? "" : "s"} · pays ${s.blackjackPays}`;
    },
    stats: (f) => {
      const s = (f as BlackjackFile).settings;
      return [
        ["Decks", s.decks],
        ["Pays", s.blackjackPays],
        ["Dealer soft 17", s.dealerHitsSoft17 ? "Hits" : "Stands"],
      ];
    },
    listing: () => null,
  },
  {
    gameType: DRAWIT_TYPE,
    title: "Draw It",
    description: "One player draws a secret word while everyone watches it appear live and races to guess. Faster guesses score more.",
    schemaVersions: [1],
    hasBuilder: true,
    appearance: { accentColor: "#F59E0B", backgroundPreset: "aurora" },
    font: { id: "caveat", family: "Caveat" },
    validate: validateDrawIt as GameEngine["validate"],
    artwork: "sketch",
    sampleFile: "party-words.zuno.json",
    fileHolds: "a word pack and default settings",
    buildTitle: "Build a Draw It game",
    summarize: (f) => {
      const n = (f as DrawItFile).content.words.length;
      return n ? `${n} words` : "Built-in words";
    },
    stats: (f) => {
      const file = f as DrawItFile;
      return [
        ["Words", file.content.words.length || "Built-in"],
        ["Rounds", file.settings.rounds],
        ["Seconds to draw", file.settings.drawSeconds],
      ];
    },
    listing: () => null,
  },
  {
    gameType: FEUD_TYPE,
    title: "Survey Feud",
    description: "Everyone writes a survey with answers and points. Each survey becomes a round, hosted by its author, while everyone else guesses the board.",
    schemaVersions: [1],
    hasBuilder: true,
    appearance: { accentColor: "#2563EB", backgroundPreset: "spotlight" },
    font: { id: "alfa-slab-one", family: "Alfa Slab One" },
    validate: validateFeud as GameEngine["validate"],
    artwork: "survey",
    sampleFile: "feud-survey.zuno.json",
    fileHolds: "survey questions with points and default settings",
    buildTitle: "Build a Survey Feud game",
    summarize: (f) => {
      const n = (f as FeudFile).content.questions.length;
      return `${n} question${n === 1 ? "" : "s"}`;
    },
    stats: (f) => {
      const file = f as FeudFile;
      return [
        ["Questions", file.content.questions.length],
        ["Strikes", file.settings.strikes],
      ];
    },
    listing: () => null,
  },
  {
    gameType: GRIDIRON_TYPE,
    title: "Gridiron GM",
    description: "Run a pro football franchise as GM and head coach. Draft, sign and trade, set the depth chart, then call plays as every snap plays out live on the field. Or live one quarterback's life on the Road to Glory.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#4C6BFF", backgroundPreset: "tide" },
    font: { id: "graduate", family: "Graduate" },
    titleFont: { id: "saira", family: "Saira Variable" },
    validate: validateGridiron as GameEngine["validate"],
    artwork: null,
    players: "solo",
    sampleFile: "gridiron-league.zuno.json",
    fileHolds: "a custom league or a saved career",
    buildTitle: "Build a Gridiron league",
    summarize: (f) => {
      const file = f as GridironFile;
      const k = file.content.career as { year?: number } | null;
      return k ? `Saved career · ${k.year ?? ""}` : file.content.league ? "Custom league · 32 teams" : "Default league · 32 teams";
    },
    stats: (f) => {
      const file = f as GridironFile;
      return [
        ["Teams", 32],
        ["League", file.content.league ? "Custom" : "Default"],
        ["Saved career", file.content.career ? "Yes" : "No"],
      ];
    },
    listing: (f) => {
      const t = (f as GridironFile).content.league?.teams;
      return t ? { label: "Teams", items: t.map((x) => `${x.city} ${x.name}`) } : null;
    },
  },
  {
    gameType: TIDEWATER_TYPE,
    title: "Tidewater",
    description: "A 2D fishing adventure. Cast, hook and reel across five big waters, build custom rods, enchant them, hatch pets, gear up and fill your Fishdex.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#2FB8C6", backgroundPreset: "tide" },
    font: { id: "fredoka", family: "Fredoka" },
    validate: validateTidewater as GameEngine["validate"],
    artwork: null,
    players: "solo",
    sampleFile: "tidewater.zuno.json",
    fileHolds: "a saved angler",
    buildTitle: "Tidewater save",
    summarize: (f) => {
      const k = (f as TidewaterFile).content.save as { name?: string; level?: number } | null;
      return k ? `Saved angler · ${k.name ?? ""} · Lv ${k.level ?? 1}` : "Three save slots";
    },
    stats: (f) => {
      const k = (f as TidewaterFile).content.save as { level?: number; day?: number; dex?: Record<string, unknown> } | null;
      return [
        ["Saved angler", k ? "Yes" : "No"],
        ["Level", k?.level ?? "-"],
        ["Fishdex", k?.dex ? Object.keys(k.dex).length : 0],
      ];
    },
    listing: () => null,
  },
  {
    gameType: KITHWARD_TYPE,
    title: "Kithward",
    description: "A solo creature-befriending RPG. Walk the river valley of Hollowvale, meet each wild kith's Want in 2-on-2 battles to earn its Accord, and relight the Waystones.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#F2A23A", backgroundPreset: "horizon" },
    font: { id: "kithward-pixel", family: "Kithward Pixel" },
    validate: validateKithward as GameEngine["validate"],
    artwork: null,
    players: "solo",
    sampleFile: "kithward.zuno.json",
    fileHolds: "a saved apprentice",
    buildTitle: "Kithward save",
    summarize: (f) => {
      const k = (f as KithwardFile).content.save as { name?: string; seals?: number } | null;
      return k ? `Saved apprentice · ${k.name ?? ""} · ${k.seals ?? 0} seals` : "Three save slots";
    },
    stats: (f) => {
      const k = (f as KithwardFile).content.save as { seals?: number; party?: unknown[]; fieldbook?: Record<string, unknown> } | null;
      return [
        ["Saved apprentice", k ? "Yes" : "No"],
        ["Seals", k?.seals ?? "-"],
        ["Fieldbook", k?.fieldbook ? Object.keys(k.fieldbook).length : 0],
      ];
    },
    listing: () => null,
  },
  {
    gameType: UPCYCLE_TYPE,
    title: "UPCYCLE",
    description: "Start with a bent penny in a rainy alley and climb 50 industries across 10 Acts to the edge of space. Automate every floor, ride the market bubbles, and liquidate the entire universe.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#C8955A", backgroundPreset: "horizon" },
    font: { id: "alfa-slab-one", family: "Alfa Slab One" },
    validate: validateUpcycle as GameEngine["validate"],
    artwork: null,
    players: "solo",
    sampleFile: "upcycle.zuno.json",
    fileHolds: "a saved run",
    buildTitle: "UPCYCLE save",
    summarize: (f) => {
      const k = (f as UpcycleFile).content.save as { unlockedActs?: number } | null;
      return k ? `Saved run · Act ${k.unlockedActs ?? 1}` : "Three save slots";
    },
    stats: (f) => {
      const k = (f as UpcycleFile).content.save as { unlockedActs?: number; clearedActs?: unknown[]; equity?: number } | null;
      return [
        ["Saved run", k ? "Yes" : "No"],
        ["Act", k?.unlockedActs ?? "-"],
        ["Equity", k?.equity ?? 0],
      ];
    },
    listing: () => null,
  },
  {
    gameType: COLDAISLE_TYPE,
    title: "Cold Aisle",
    description: "Build servers part by part, grow one model, and expand a daylight machine room from a single desk to a ring round the sun.",
    schemaVersions: [1],
    hasBuilder: false,
    appearance: { accentColor: "#2F7FD1", backgroundPreset: "horizon" },
    font: { id: "saira", family: "Saira Variable" },
    validate: validateColdAisle as GameEngine["validate"],
    artwork: null,
    players: "solo",
    sampleFile: "coldaisle.zuno.json",
    fileHolds: "a saved machine room",
    buildTitle: "Cold Aisle save",
    summarize: (f) => {
      const s = (f as ColdAisleFile).content.save as { era?: number; model?: { name?: string } } | null;
      return s ? `Saved room · Era ${s.era ?? 1}${s.model?.name ? ` · ${s.model.name}` : ""}` : "Three save slots";
    },
    stats: (f) => {
      const s = (f as ColdAisleFile).content.save as { era?: number; servers?: unknown[]; plots?: unknown[] } | null;
      return [
        ["Saved room", s ? "Yes" : "No"],
        ["Era", s?.era ?? "-"],
        ["Servers", Array.isArray(s?.servers) ? s.servers.length : 0],
      ];
    },
    listing: () => null,
  },
];

export function listEngines(): GameEngine[] {
  return engines;
}

export const isSoloGame = (gameType: string): boolean => getEngine(gameType)?.players === "solo";

export function getEngine(gameType: string): GameEngine | undefined {
  return engines.find((e) => e.gameType === gameType);
}

/** A readable name for any game type, including ones this version cannot run. */
export function gameTypeName(gameType: string): string {
  const known = getEngine(gameType);
  if (known) return known.title;
  const clean = gameType.replace(/[^a-z0-9 _-]/gi, "").slice(0, 40);
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : "another game";
}
