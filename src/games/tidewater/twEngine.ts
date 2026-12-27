/**
 * Tidewater rules. Pure functions over a plain JSON save, so the whole game state can be stored, exported
 * and validated. UI code calls these and then saves. Random rolls take an rng so tests can be deterministic.
 */
import { reportEvent } from "../../lib/achievements";
import { ARCHIVE_LEGEND_ID, archiveTravelBlock, onArchiveLegend, rollNote, speciesGateOk } from "./twArchive";
import {
  COSMETIC_COLORS,
  BAIT, BIOMES, BOATS, EGGS, ENCHANTS, ENCHANT_RARITY, FEATS, FISH_MODS, AUTO_MAX_STARS, AUTO_SPEEDS, HUGE_MULT, HUGE_ODDS, MAX_TRAIT_TIER, PET_TRAITS, LEGACY, MACHINE_MAX_PETS, MACHINE_PER_PET, PET_STORAGE, REBIRTH_BONUS, REBIRTH_LEVEL, SHINY_ODDS, UPGRADES, VARIANT_MULT, GEAR, GEAR_SETS, JUNK, MAX_LEVEL, MINUTES_PER_CAST, PARTS, PERKS, PETS, PET_MAX_LEVEL, RARITIES, RARITY_MULT, RARITY_WEIGHT, SPECIES, ZERO_STATS,
  FESTIVAL_FROM_DAY, MASTERY_MAX_TIER, MASTERY_PERKS, MASTERY_THRESHOLDS, MASTERY_XP, SEASON_DAYS, SEASON_MODS, STORM_RARE_MULT, WEATHER_BITE_PCT, buffById,
  petXpFor, xpForLevel, type Biome, type EggDef, type PetVariant, type GearSlot, type Junk, type PartSlot, type PetBonus, type Rarity, type RodStats, type Species, type TimeOfDay, type Weather,
} from "./twData";

export type Rng = () => number;

export interface Rod {
  id: string;
  name: string;
  color: string;
  parts: Record<PartSlot, string>;
  enchants: Record<string, number>;
  catches: number;
}
export interface Pet {
  uid: string;
  def: string;
  name: string;
  level: number;
  xp: number;
  variant: PetVariant;
  /** 1 in thousands from an egg: drawn larger, bonus ×4 */
  huge?: boolean;
  /** rolled at the pet enchant machine */
  trait?: { id: string; tier: number };
}
export interface Catch {
  uid: string;
  species: string;
  weight: number;
  rarity: Rarity;
  /** 1 to 3 stars: 3 = perfect catch */
  stars: number;
  day: number;
  biome: string;
  /** mutation ids from FISH_MODS; several can stack */
  mods?: string[];
  /** v5 single modifier, migrated into `mods` */
  mod?: string;
  /** caught with Ultra fish (2x): sells for 23% less */
  ultra?: boolean;
  /** caught with Usain (3x): sells for 40% less */
  usain?: boolean;
}
export interface DexEntry {
  count: number;
  best: number;
  firstDay: number;
  /** modifiers found on this species */
  mods?: string[];
}
export interface Quest {
  id: string;
  kind: "species" | "rarity" | "biome" | "weight";
  target: string;
  need: number;
  have: number;
  coins: number;
  glass: number;
  done: boolean;
}
export interface Tournament {
  /** 5.0: set for a season festival (cosmetic rewards only) */
  festival?: Season;
  biome: string;
  castsLeft: number;
  score: number;
  best: number;
  rivals: Array<{ name: string; score: number }>;
  fee: number;
}
export interface TwStats {
  casts: number;
  catches: number;
  perfect: number;
  snapped: number;
  escaped: number;
  missed: number;
  coinsEarned: number;
  treasure: number;
  heaviest: number;
  tourneyWins: number;
  hatched: number;
  enchantRolls: number;
  machineWins: number;
  huges: number;
  traitRolls: number;
  mods: number;
  autoCatches: number;
}
export interface TwSettings {
  sfx: boolean;
  autoJunk: boolean;
  /** auto-sell catches whose rarity index is below this (0 = off, 6 = everything) */
  autoSell: number;
  /** "hold" = hold to reel; "tap" = tap to reel */
  reelMode: "hold" | "tap";
  /** 0.6 to 1.4: scales how fast tension moves */
  assist: number;
}

export interface TwSave {
  version: 1;
  saveVersion: number;
  slot: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  nextId: number;
  level: number;
  xp: number;
  coins: number;
  glass: number;
  perkPoints: number;
  perks: Record<string, number>;
  rods: Rod[];
  activeRod: string;
  ownedParts: string[];
  gear: string[];
  equipped: Partial<Record<GearSlot, string>>;
  bait: Record<string, number>;
  activeBait: string | null;
  pets: Pet[];
  /** pets fishing with you, up to petSlots() */
  activePets: string[];
  eggs: string[];
  boat: number;
  biome: string;
  visited: string[];
  day: number;
  minute: number;
  weather: Weather;
  bucket: Catch[];
  bucketCap: number;
  dex: Record<string, DexEntry>;
  aquarium: Catch[];
  aquariumSlots: number;
  aquariumDay: number;
  stats: TwStats;
  feats: string[];
  quests: Quest[];
  questDay: number;
  market: { day: number; mult: Record<string, number>; hot: string };
  tournament: Tournament | null;
  log: string[];
  settings: TwSettings;
  /** harbour upgrades (coins), kept through rebirth */
  upgrades: Record<string, number>;
  /** legacy tree (pearls), never resets */
  legacy: Record<string, number>;
  pearls: number;
  rebirths: number;
  /** 5.0: per-rod mastery, keyed by rod id. */
  rodMastery: Record<string, { xp: number; tier: number }>;
  /** 5.0: cooked meals and crafted items waiting to be used, keyed by recipe id. */
  pantry: Record<string, number>;
  /** 5.0: active timed buffs from meals. `until` is in game minutes since day 1 (day*1440+minute). */
  buffs: Array<{ id: string; until: number }>;
  /** 5.0: collection rewards already claimed (ids). */
  collections: string[];
  /** 5.0: mounted record fish (catch uids copied in). */
  trophies: Catch[];
  /** 5.0: equipped angler title id, or null. */
  title: string | null;
  /** 5.0: cosmetics unlocked by festivals: "color:#hex" and "title:id". Optional so older saves load. */
  cosmetics?: string[];
  /** 5.0: festivals already played, as `${season}:${year}`. */
  festivalsDone?: string[];
  /** 5.0: Sunken Archive progress. */
  archive: { notes: string[]; unlocked: boolean; legendaryCaught: boolean };
}

export const TW_SAVE_VERSION = 7;

/** 5.0: season from the day counter: four seasons of 7 days. */
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];
export const seasonOf = (day: number): Season => SEASONS[Math.floor((Math.max(1, day) - 1) / 7) % 4];
/** Days left in the current season, counting today (7..1). */
export const seasonDaysLeft = (day: number): number => SEASON_DAYS - ((Math.max(1, day) - 1) % SEASON_DAYS);
/** Which year of the 28-day cycle (1-based). */
export const seasonYear = (day: number): number => Math.floor((Math.max(1, day) - 1) / (SEASON_DAYS * 4)) + 1;
/** Market price multiplier for a species this season. */
export const seasonPrice = (day: number, sp: Species): number => SEASON_MODS[seasonOf(day)].price[sp.shape] ?? 1;
/** Roll-weight multiplier for a species this season. */
export const seasonWeight = (day: number, sp: Species): number => SEASON_MODS[seasonOf(day)].fish[sp.shape] ?? 1;

// ---------------------------------------------------------------------------
// Lookups

export const speciesById = (id: string): Species | undefined => SPECIES.find((x) => x.id === id);
export const biomeById = (id: string): Biome => BIOMES.find((b) => b.id === id) ?? BIOMES[0];
export const partById = (id: string) => PARTS.find((p) => p.id === id);
export const gearById = (id: string) => GEAR.find((g) => g.id === id);
export const petDef = (id: string) => PETS.find((p) => p.id === id);
export const enchantById = (id: string) => ENCHANTS.find((e) => e.id === id);
export const baitById = (id: string) => BAIT.find((b) => b.id === id);
export const junkById = (id: string) => JUNK.find((j) => j.id === id);
export const perk = (s: TwSave, id: string) => s.perks[id] ?? 0;

export function activeRod(s: TwSave): Rod {
  return s.rods.find((r) => r.id === s.activeRod) ?? s.rods[0];
}
export function activePet(s: TwSave): Pet | null {
  return s.pets.find((p) => p.uid === s.activePets[0]) ?? null;
}
export function activePetList(s: TwSave): Pet[] {
  return s.activePets.map((id) => s.pets.find((p) => p.uid === id)).filter((p): p is Pet => !!p);
}
export const upg = (s: TwSave, id: string) => s.upgrades[id] ?? 0;
export const leg = (s: TwSave, id: string) => s.legacy[id] ?? 0;
export const petSlots = (s: TwSave) => 1 + upg(s, "petslots") + leg(s, "bond");

export function timeOfDay(minute: number): TimeOfDay {
  const h = Math.floor(minute / 60) % 24;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "dusk";
  return "night";
}
export function clock(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = Math.floor(minute % 60);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const uid = (s: TwSave, p: string) => `${p}${s.nextId++}`;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
function logLine(s: TwSave, line: string) {
  s.log.push(`Day ${s.day} · ${line}`);
  if (s.log.length > 120) s.log.splice(0, s.log.length - 120);
}

// ---------------------------------------------------------------------------
// New game

export function newSave(name: string, slot: number, rng: Rng = Math.random): TwSave {
  const s: TwSave = {
    version: 1,
    saveVersion: TW_SAVE_VERSION,
    slot,
    name: name.trim().slice(0, 24) || "Angler",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    nextId: 1,
    level: 1,
    xp: 0,
    coins: 100,
    glass: 0,
    perkPoints: 0,
    perks: {},
    rods: [],
    activeRod: "",
    ownedParts: ["b_willow", "r_tin", "l_cotton", "h_bent"],
    gear: [],
    equipped: {},
    bait: { worm: 20 },
    activeBait: "worm",
    pets: [],
    activePets: [],
    eggs: [],
    boat: 0,
    biome: "pond",
    visited: ["pond"],
    day: 1,
    minute: 6 * 60,
    weather: "clear",
    bucket: [],
    bucketCap: 20,
    dex: {},
    aquarium: [],
    aquariumSlots: 3,
    aquariumDay: 1,
    stats: { casts: 0, catches: 0, perfect: 0, snapped: 0, escaped: 0, missed: 0, coinsEarned: 0, treasure: 0, heaviest: 0, tourneyWins: 0, hatched: 0, enchantRolls: 0, machineWins: 0, huges: 0, traitRolls: 0, mods: 0, autoCatches: 0 },
    feats: [],
    quests: [],
    questDay: 0,
    market: { day: 0, mult: {}, hot: "" },
    tournament: null,
    log: [],
    settings: { sfx: true, autoJunk: true, autoSell: 0, reelMode: "hold", assist: 1 },
    upgrades: {},
    legacy: {},
    pearls: 0,
    rebirths: 0,
    rodMastery: {},
    pantry: {},
    buffs: [],
    collections: [],
    trophies: [],
    title: null,
    archive: { notes: [], unlocked: false, legendaryCaught: false },
  };
  const rod: Rod = { id: uid(s, "rod"), name: "Starter Rod", color: "#a27a4b", parts: { blank: "b_willow", reel: "r_tin", line: "l_cotton", hook: "h_bent" }, enchants: {}, catches: 0 };
  s.rods.push(rod);
  s.activeRod = rod.id;
  refreshDaily(s, rng);
  logLine(s, `${s.name} arrives in Tidewater with a willow rod and a can of worms.`);
  return s;
}

// ---------------------------------------------------------------------------
// Stats

export interface Totals extends RodStats {
  xp: number;
  coins: number;
  zone: number;
  bite: number;
  treasure: number;
  weight: number;
  glass: number;
}

function add(t: RodStats & { xp?: number; coins?: number }, x: Partial<RodStats> & { xp?: number; coins?: number }) {
  const o = t as unknown as Record<string, number>;
  for (const [k, v] of Object.entries(x)) o[k] = (o[k] ?? 0) + (v ?? 0);
}

export function rodOnlyStats(rod: Rod): RodStats {
  const t: RodStats = { ...ZERO_STATS };
  for (const id of Object.values(rod.parts)) {
    const p = partById(id);
    if (p) add(t, p.stats);
  }
  for (const [id, lv] of Object.entries(rod.enchants)) {
    const e = enchantById(id);
    if (e?.stats && lv > 0) add(t, e.stats(lv));
  }
  const tough = rod.enchants.tough ?? 0;
  t.strength = Math.round(t.strength * (1 + tough * 0.2));
  return t;
}

export function setCounts(s: TwSave): Record<string, number> {
  const c: Record<string, number> = {};
  for (const id of Object.values(s.equipped)) {
    const g = id ? gearById(id) : undefined;
    if (g?.set) c[g.set] = (c[g.set] ?? 0) + 1;
  }
  return c;
}

export function petPower(p: Pet): number {
  const d = petDef(p.def);
  return d ? d.per * p.level * VARIANT_MULT[p.variant ?? "normal"] * (p.huge ? HUGE_MULT : 1) : 0;
}
export const traitById = (id: string) => PET_TRAITS.find((x) => x.id === id);
/** The trait's own bonus, in percent. Huge pets double it. */
export function traitPower(p: Pet): number {
  const tr = p.trait ? traitById(p.trait.id) : undefined;
  return tr ? tr.per * p.trait!.tier * (p.huge ? 2 : 1) : 0;
}
export function petBonus(s: TwSave, kind: PetBonus): number {
  return activePetList(s).reduce((a, p) => a + (petDef(p.def)?.bonus === kind ? petPower(p) : 0) + (p.trait && traitById(p.trait.id)?.bonus === kind ? traitPower(p) : 0), 0);
}

// ---------------------------------------------------------------------------
// 5.0 Rod mastery and buffs

export const masteryTierFor = (xp: number): number => MASTERY_THRESHOLDS.filter((n) => xp >= n).length;
export function masteryOf(s: TwSave, rodId: string): { xp: number; tier: number } {
  const m = s.rodMastery[rodId];
  return { xp: m?.xp ?? 0, tier: Math.min(MASTERY_MAX_TIER, m?.tier ?? 0) };
}
/** Progress to the next tier: `need` is 0 at max tier. */
export function masteryProgress(s: TwSave, rodId: string): { xp: number; tier: number; from: number; next: number; frac: number } {
  const { xp, tier } = masteryOf(s, rodId);
  const from = tier === 0 ? 0 : MASTERY_THRESHOLDS[tier - 1];
  const next = tier >= MASTERY_MAX_TIER ? from : MASTERY_THRESHOLDS[tier];
  return { xp, tier, from, next, frac: tier >= MASTERY_MAX_TIER ? 1 : clamp((xp - from) / (next - from), 0, 1) };
}
/** Sum of the perks a rod has unlocked. */
export function masteryPerks(s: TwSave, rodId: string): { stats: Partial<RodStats>; bucket: number; echoReady: boolean } {
  const tier = masteryOf(s, rodId).tier;
  const stats: Partial<RodStats> = {};
  let bucket = 0;
  let echoReady = false;
  for (const p of MASTERY_PERKS) {
    if (p.tier > tier) continue;
    if (p.stats) add(stats as RodStats, p.stats);
    bucket += p.bucket ?? 0;
    echoReady ||= !!p.echoReady;
  }
  return { stats, bucket, echoReady };
}
/** Bucket capacity including the active rod's mastery perk. */
export const bucketLimit = (s: TwSave): number => s.bucketCap + masteryPerks(s, s.activeRod).bucket;
/** Adds mastery XP to a rod. Returns a message when a tier is reached. */
export function addMasteryXp(s: TwSave, rodId: string, amount: number): string | null {
  const cur = masteryOf(s, rodId);
  const xp = round2(cur.xp + amount);
  const tier = masteryTierFor(xp);
  s.rodMastery[rodId] = { xp, tier };
  if (tier > cur.tier) {
    const rod = s.rods.find((r) => r.id === rodId);
    const perk = MASTERY_PERKS.find((p) => p.tier === tier);
    const msg = `${rod?.name ?? "Your rod"} reached mastery tier ${tier}${perk ? `: ${perk.label}` : ""}.`;
    logLine(s, msg);
    return msg;
  }
  return null;
}

/** Current time in game minutes since day 1 began. */
export const gameMinutes = (s: TwSave): number => s.day * 1440 + s.minute;
export function activeBuffs(s: TwSave): Array<{ id: string; until: number }> {
  const now = gameMinutes(s);
  return s.buffs.filter((b) => b.until > now && !!buffById(b.id));
}
/** Starts (or refreshes, keeping the longer timer) a buff. Returns false for an unknown id. */
export function applyBuff(s: TwSave, id: string, durationMinutes: number): boolean {
  if (!buffById(id) || !(durationMinutes > 0)) return false;
  const until = gameMinutes(s) + durationMinutes;
  const cur = s.buffs.find((b) => b.id === id);
  if (cur) cur.until = Math.max(cur.until, until);
  else s.buffs.push({ id, until });
  return true;
}

/** Every bonus that applies right now, with the active rod, gear, perks, pet, bait and weather. */
export function totals(s: TwSave): Totals {
  const t = { ...rodOnlyStats(activeRod(s)), xp: 0, coins: 0, zone: 0, bite: 0, treasure: 0, weight: 0, glass: 0 } as Totals;
  for (const id of Object.values(s.equipped)) {
    const g = id ? gearById(id) : undefined;
    if (g) add(t, g.stats);
  }
  for (const [set, n] of Object.entries(setCounts(s))) {
    const def = GEAR_SETS[set];
    if (!def) continue;
    if (n >= 2) add(t, def.twoStats);
    if (n >= 4 && (set !== "storm" || s.weather === "storm")) add(t, def.fourStats);
  }
  const bait = s.activeBait && (s.bait[s.activeBait] ?? 0) > 0 ? baitById(s.activeBait) : undefined;
  if (bait) {
    const fits = !bait.biomes || bait.biomes.includes(s.biome);
    t.lure += fits ? bait.lure : Math.round(bait.lure / 2);
    t.luck += fits ? bait.luck : Math.round(bait.luck / 2);
  }
  t.power += perk(s, "strongarm") * 2;
  t.luck += perk(s, "trophy") * 2;
  if (["rain", "storm", "snow"].includes(s.weather)) t.luck += perk(s, "weathered") * 4;
  t.lure += perk(s, "patience") * 3;
  t.xp += perk(s, "student") * 5;
  t.coins += perk(s, "haggle") * 4;
  t.zone = perk(s, "steady") * 3 + petBonus(s, "tension");
  t.luck += Math.round(petBonus(s, "luck") / 2);
  t.xp += petBonus(s, "xp");
  t.coins += petBonus(s, "coins");
  t.bite = petBonus(s, "bite");
  t.treasure = petBonus(s, "treasure") + perk(s, "salvager") * 10;
  t.weight = petBonus(s, "weight");
  t.glass = petBonus(s, "glass") + perk(s, "glassfinder") * 8 + leg(s, "glasswork") * 15;
  t.bite += WEATHER_BITE_PCT[s.weather] ?? 0;
  const ms = masteryPerks(s, s.activeRod);
  add(t, ms.stats);
  for (const b of activeBuffs(s)) {
    const d = buffById(b.id);
    if (d) (t as unknown as Record<string, number>)[d.effect] += d.pct;
  }
  const life = s.rebirths * REBIRTH_BONUS;
  t.coins += upg(s, "coins") * 5 + leg(s, "tidesoul") * 6 + life;
  t.xp += upg(s, "xp") * 5 + leg(s, "memory") * 6 + life;
  t.luck += leg(s, "keeneye") * 2;
  return t;
}

// ---------------------------------------------------------------------------
// Rolling a catch

export type Hooked = { kind: "fish"; species: Species; weight: number } | { kind: "junk"; junk: Junk };

export function eligibleSpecies(s: TwSave, biomeId = s.biome, rng: Rng = Math.random): Species[] {
  const tod = timeOfDay(s.minute);
  const tides = activeRod(s).enchants.tides ?? 0;
  return SPECIES.filter((sp) => {
    if (sp.biome !== biomeId) return false;
    if (!speciesGateOk(s, sp)) return false;
    if (sp.times && !sp.times.includes(tod)) return false;
    if (sp.weather && !sp.weather.includes(s.weather) && !(tides > 0 && rng() < tides * 0.1)) return false;
    return true;
  });
}

export function rarityWeights(luck: number, abyssal: boolean): Record<Rarity, number> {
  const w = {} as Record<Rarity, number>;
  RARITIES.forEach((r, i) => {
    // Luck lifts the upper tiers more than the lower ones, and trims commons.
    const lift = i === 0 ? Math.max(0.35, 1 - luck * 0.006) : 1 + luck * 0.02 * i;
    w[r] = RARITY_WEIGHT[r] * lift * (abyssal && r === "mythic" ? 2 : 1);
  });
  return w;
}

export function rollHook(s: TwSave, rng: Rng = Math.random): Hooked {
  const t = totals(s);
  const rod = activeRod(s);
  const magnet = rod.enchants.magnet ?? 0;
  const junkChance = clamp(0.1 - t.luck * 0.0008, 0.02, 0.1);
  if (rng() < junkChance) {
    const treasureBoost = 1 + magnet * 0.5 + t.treasure / 100;
    const pool = JUNK.map((j) => ({ j, w: j.kind === "treasure" ? (j.value > 300 ? 0.4 : j.value > 100 ? 1.2 : 3) * treasureBoost : 10 }));
    return { kind: "junk", junk: pick(pool.map((p) => [p.j, p.w] as const), rng) };
  }
  const list = eligibleSpecies(s, s.biome, rng);
  const weights = rarityWeights(t.luck, (rod.enchants.abyssal ?? 0) > 0);
  const storm = s.weather === "storm";
  const species = pick(list.map((sp) => [sp, weights[sp.rarity] * (sp.scarce ?? 1) * seasonWeight(s.day, sp) * (storm && RARITIES.indexOf(sp.rarity) >= 3 ? STORM_RARE_MULT : 1)] as const), rng);
  const giant = (rod.enchants.giant ?? 0) * 0.08 + t.weight / 100;
  // Weights skew small; luck nudges them up.
  const r = Math.pow(rng(), 1.8 - clamp(t.luck * 0.006, 0, 0.8));
  const weight = round2((species.minW + (species.maxW - species.minW) * r) * (1 + giant));
  return { kind: "fish", species, weight };
}

function pick<T>(pairs: ReadonlyArray<readonly [T, number]>, rng: Rng): T {
  const total = pairs.reduce((a, [, w]) => a + w, 0);
  let x = rng() * total;
  for (const [v, w] of pairs) {
    x -= w;
    if (x <= 0) return v;
  }
  return pairs[pairs.length - 1][0];
}
const round2 = (x: number) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------
// The fight: numbers the reel minigame plays with.

export interface FightParams {
  /** tension per second while reeling */
  pull: number;
  /** tension decay per second while not reeling */
  slack: number;
  /** safe zone [lo, hi] of 0..1 tension */
  zoneLo: number;
  zoneHi: number;
  /** line distance closed per second while in the zone (distance starts at 1) */
  reel: number;
  /** how often (per second) the fish surges */
  surge: number;
  /** strength of a surge */
  surgePower: number;
  /** seconds the fish needs to tire before it stops surging */
  stamina: number;
  /** above 1 the line will likely snap */
  heft: number;
  /** hook window in ms */
  hookMs: number;
  /** average seconds until a bite */
  biteSec: number;
}

export function fightParams(s: TwSave, hooked: Hooked): FightParams {
  const t = totals(s);
  const rod = activeRod(s);
  const assist = clamp(s.settings.assist, 0.6, 1.4);
  const biteSec = clamp(7 * (1 - (t.lure * 1.2 + t.bite + (rod.enchants.lure ?? 0) * 8) / 100), 1.2, 9);
  const hookMs = 650 + perk(s, "quickset") * 80;
  if (hooked.kind === "junk") return { pull: 0.35, slack: 0.5, zoneLo: 0.25, zoneHi: 0.8, reel: 0.35, surge: 0, surgePower: 0, stamina: 1, heft: 0.1, hookMs, biteSec };
  const sp = hooked.species;
  const heft = (hooked.weight * (0.6 + sp.fight * 0.08)) / Math.max(1, t.strength * 2.2);
  const mult = RARITY_MULT[sp.rarity];
  const width = clamp(0.24 + t.control * 0.0045 + t.zone / 100 - sp.fight * 0.012, 0.12, 0.62);
  const center = 0.55;
  const frost = rod.enchants.frost ?? 0;
  return {
    pull: clamp((0.45 + sp.fight * 0.05 + Math.min(heft, 2) * 0.25) / assist, 0.35, 1.4),
    slack: clamp(0.55 - sp.fight * 0.02, 0.3, 0.6) * (1 / assist),
    zoneLo: clamp(center - width / 2, 0.08, 0.6),
    zoneHi: clamp(center + width / 2, 0.4, 0.92),
    reel: clamp((0.1 + t.power * 0.006) / (0.7 + Math.log10(1 + hooked.weight) * 0.35 + mult * 0.05), 0.04, 0.6) * assist,
    surge: clamp(0.25 + sp.fight * 0.09, 0.2, 1.3),
    surgePower: clamp(0.08 + sp.fight * 0.025 + Math.min(heft, 2) * 0.08, 0.06, 0.45),
    stamina: Math.max(1.5, (2 + sp.fight * 0.9 + mult * 0.6) * (1 - frost * 0.12)),
    heft,
    hookMs,
    biteSec,
  };
}

// ---------------------------------------------------------------------------
// Time, weather, daily refresh

export function advanceTime(s: TwSave, minutes: number, rng: Rng = Math.random): string[] {
  const notes: string[] = [];
  const before = Math.floor(s.minute / 360);
  s.minute += minutes;
  while (s.minute >= 24 * 60) {
    s.minute -= 24 * 60;
    s.day++;
    notes.push(...refreshDaily(s, rng));
  }
  if (s.buffs.length) {
    const now = gameMinutes(s);
    for (const b of s.buffs.filter((x) => x.until <= now || !buffById(x.id))) notes.push(`${buffById(b.id)?.label ?? "A buff"} wore off.`);
    s.buffs = s.buffs.filter((x) => x.until > now && !!buffById(x.id));
  }
  if (Math.floor(s.minute / 360) !== before) {
    const b = biomeById(s.biome);
    const w = b.weathers[Math.floor(rng() * b.weathers.length)];
    if (w !== s.weather) {
      s.weather = w;
      notes.push(`The weather turns: ${w}.`);
    }
  }
  return notes;
}

export function refreshDaily(s: TwSave, rng: Rng = Math.random): string[] {
  const notes: string[] = [];
  if (s.market.day !== s.day) {
    const mult: Record<string, number> = {};
    for (const sp of SPECIES) mult[sp.id] = round2(0.75 + rng() * 0.6);
    const open = SPECIES.filter((sp) => biomeById(sp.biome).level <= s.level + 4 && sp.rarity !== "mythic");
    const hot = open[Math.floor(rng() * open.length)]?.id ?? "bluegill";
    mult[hot] = 2;
    s.market = { day: s.day, mult, hot };
  }
  if (s.questDay !== s.day) {
    s.quests = makeQuests(s, rng);
    s.questDay = s.day;
    notes.push("New bounties are posted on the dock board.");
  }
  const earned = aquariumIncome(s) * Math.max(0, s.day - s.aquariumDay);
  if (earned > 0) {
    s.coins += earned;
    s.stats.coinsEarned += earned;
    notes.push(`Your aquarium earned ${earned} coins.`);
  }
  s.aquariumDay = s.day;
  return notes;
}

export function aquariumIncome(s: TwSave): number {
  const per = s.aquarium.reduce((a, c) => a + catchValue(s, c, true) * 0.06, 0);
  return Math.round(per * (1 + perk(s, "curator") * 0.15));
}

export function makeQuests(s: TwSave, rng: Rng = Math.random): Quest[] {
  const open = BIOMES.filter((b) => b.level <= s.level && b.boat <= s.boat && !archiveTravelBlock(s, b.id));
  const fishes = SPECIES.filter((sp) => open.some((b) => b.id === sp.biome) && (sp.rarity === "common" || sp.rarity === "uncommon") && !sp.times && !sp.weather);
  const scale = 1 + s.level * 0.25;
  const out: Quest[] = [];
  const f = fishes[Math.floor(rng() * fishes.length)];
  if (f) out.push({ id: `q${s.day}a`, kind: "species", target: f.id, need: 3 + Math.floor(rng() * 4), have: 0, coins: Math.round(60 * scale), glass: 1, done: false });
  const b = open[Math.floor(rng() * open.length)];
  out.push({ id: `q${s.day}b`, kind: "biome", target: b.id, need: 6 + Math.floor(rng() * 6), have: 0, coins: Math.round(80 * scale), glass: 1, done: false });
  const rar: Rarity = s.level >= 20 ? "epic" : s.level >= 6 ? "rare" : "uncommon";
  out.push({ id: `q${s.day}c`, kind: "rarity", target: rar, need: 1 + (rng() < 0.4 ? 1 : 0), have: 0, coins: Math.round(150 * scale), glass: rar === "epic" ? 5 : 3, done: false });
  out.push({ id: `q${s.day}d`, kind: "weight", target: "kg", need: Math.round(10 * scale * scale), have: 0, coins: Math.round(120 * scale), glass: 2, done: false });
  return out;
}

export function questLabel(q: Quest): string {
  if (q.kind === "species") return `Catch ${q.need} ${speciesById(q.target)?.name ?? q.target}`;
  if (q.kind === "biome") return `Catch ${q.need} fish at ${biomeById(q.target).name}`;
  if (q.kind === "rarity") return `Catch ${q.need} ${q.target} or better fish`;
  return `Land ${q.need} kg of fish in total`;
}

// ---------------------------------------------------------------------------
// Value and rewards

export const modById = (id?: string) => (id ? FISH_MODS.find((m) => m.id === id) : undefined);
export const catchMods = (c: Catch): string[] => c.mods ?? (c.mod ? [c.mod] : []);
/** Combined value multiplier of every mutation on a catch. */
export const modValue = (ids: string[]) => ids.reduce((a, id) => a * (modById(id)?.value ?? 1), 1);

/** Rolls every mutation on its own (luck lifts each chance), so fish often carry two or three. */
export function rollMods(s: TwSave, rng: Rng = Math.random): string[] {
  const lift = 1 + totals(s).luck * 0.006;
  return FISH_MODS.filter((m) => rng() < Math.min(0.9, m.chance * lift)).map((m) => m.id);
}

export function catchValue(s: TwSave, c: Catch, base = false): number {
  const sp = speciesById(c.species);
  if (!sp) return 0;
  const starMult = 1 + (c.stars - 1) * 0.25;
  const raw = (sp.price * Math.max(c.weight, 0.05) * starMult * RARITY_MULT[sp.rarity] * 0.6 + 2) * modValue(catchMods(c)) * (c.usain ? AUTO_SPEEDS.usain.value : c.ultra ? AUTO_SPEEDS.ultra.value : 1);
  if (base) return Math.round(raw);
  const t = totals(s);
  const midas = activeRod(s).enchants.midas ?? 0;
  const market = (s.market.mult[sp.id] ?? 1) * seasonPrice(s.day, sp);
  return Math.max(1, Math.round(raw * market * (1 + (t.coins + midas * 10) / 100)));
}

export interface LandResult {
  catch: Catch | null;
  junk: Junk | null;
  coins: number;
  xp: number;
  glass: number;
  newSpecies: boolean;
  record: boolean;
  twin: boolean;
  levelUps: number;
  feats: string[];
  notes: string[];
  bucketFull: boolean;
}

export function xpFor(s: TwSave, sp: Species, weight: number, stars: number): number {
  const t = totals(s);
  const scholar = activeRod(s).enchants.scholar ?? 0;
  const base = 8 * RARITY_MULT[sp.rarity] * (1 + Math.log10(1 + weight) * 0.5) * (1 + (stars - 1) * 0.2);
  return Math.round(base * (1 + (t.xp + scholar * 15) / 100));
}

/** Call after the reel minigame succeeds. stars: 1..3 from how cleanly it was landed. */
export function landCatch(s: TwSave, hooked: Hooked, stars: number, rng: Rng = Math.random, auto = false, speed: "auto" | "ultra" | "usain" | boolean = "auto"): LandResult {
  const ultra = speed === true || speed === "ultra";
  const usain = speed === "usain";
  const res: LandResult = { catch: null, junk: null, coins: 0, xp: 0, glass: 0, newSpecies: false, record: false, twin: false, levelUps: 0, feats: [], notes: [], bucketFull: false };
  const rod = activeRod(s);
  consumeCast(s);
  if (hooked.kind === "junk") {
    const j = hooked.junk;
    res.junk = j;
    let coins = j.value;
    if (j.kind === "junk" && (rod.enchants.magnet ?? 0) > 0) coins += 5 * rod.enchants.magnet;
    if (j.kind === "treasure") {
      s.stats.treasure++;
      res.glass = j.value >= 250 ? 3 : 1;
      if (j.id === "chest") res.feats.push(...award(s, "treasure"));
      if (j.id === "chest" && rng() < 0.25) {
        const egg = EGGS.filter((e) => e.level <= s.level + 5).pop() ?? EGGS[0];
        s.eggs.push(egg.id);
        res.notes.push(`There's a ${egg.name} inside`);
      }
    }
    if (j.kind === "junk" && !s.settings.autoJunk) coins = 0;
    s.coins += coins;
    s.glass += res.glass;
    s.stats.coinsEarned += coins;
    res.coins = coins;
    res.xp = 2;
    res.levelUps = gainXp(s, 2);
    const jn = rollNote(s, rng, j.id === "bottle");
    if (jn) res.notes.push(`Inside the bottle: ${jn.title}. Read it in the Journal.`);
    res.notes.push(...advanceTime(s, MINUTES_PER_CAST, rng));
    return res;
  }
  const sp = hooked.species;
  const mods = rollMods(s, rng);
  const c: Catch = { uid: uid(s, "c"), species: sp.id, weight: hooked.weight, rarity: sp.rarity, stars: clamp(Math.round(stars), 1, auto ? AUTO_MAX_STARS : 3), day: s.day, biome: s.biome, ...(mods.length ? { mods } : {}), ...(ultra ? { ultra: true } : {}), ...(usain ? { usain: true } : {}) };
  if (auto) s.stats.autoCatches++;
  if (mods.length) {
    s.stats.mods += mods.length;
    const best = mods.reduce((a, id) => Math.max(a, FISH_MODS.findIndex((m) => m.id === id)), 0);
    if (best >= 25) logLine(s, `Landed a ${mods.map((id) => modById(id)!.name).join(" ")} ${sp.name}`);
  }
  res.catch = c;
  const dex = s.dex[sp.id];
  res.newSpecies = !dex;
  res.record = !!dex && c.weight > dex.best;
  const seenMods = [...(dex?.mods ?? [])];
  for (const id of mods) if (!seenMods.includes(id)) seenMods.push(id);
  s.dex[sp.id] = { count: (dex?.count ?? 0) + 1, best: Math.max(dex?.best ?? 0, c.weight), firstDay: dex?.firstDay ?? s.day, ...(seenMods.length ? { mods: seenMods } : {}) };
  s.stats.catches++;
  if (c.stars === 3) s.stats.perfect++;
  s.stats.heaviest = Math.max(s.stats.heaviest, c.weight);
  rod.catches++;
  const tierUp = addMasteryXp(s, rod.id, MASTERY_XP[sp.rarity]);
  if (tierUp) res.notes.push(tierUp);
  const t = totals(s);
  const glassBase = { common: 0, uncommon: 0, rare: 1, epic: 3, legendary: 8, mythic: 25 }[sp.rarity];
  res.glass = Math.round(glassBase * (1 + t.glass / 100)) + (res.newSpecies && glassBase === 0 ? 1 : 0);
  s.glass += res.glass;
  res.xp = Math.round(xpFor(s, sp, c.weight, c.stars) * (res.newSpecies ? 2 : 1) * mods.reduce((a, id) => a * (modById(id)?.xp ?? 1), 1));
  res.levelUps = gainXp(s, res.xp);
  feedPetPassive(s, Math.ceil(res.xp / 4));

  const caught = [c];
  const twin = rod.enchants.twin ?? 0;
  if (twin && rng() < twin * 0.06) {
    const c2: Catch = { ...c, uid: uid(s, "c"), weight: round2(c.weight * (0.6 + rng() * 0.4)) };
    caught.push(c2);
    s.dex[sp.id].count++;
    s.stats.catches++;
    res.twin = true;
  }
  for (const x of caught) {
    const sell = RARITIES.indexOf(x.rarity) < s.settings.autoSell;
    if (!sell && s.bucket.length < bucketLimit(s)) s.bucket.push(x);
    else {
      const v = catchValue(s, x);
      s.coins += v;
      s.stats.coinsEarned += v;
      res.coins += v;
      if (!sell) res.bucketFull = true;
    }
  }
  if (s.tournament) {
    s.tournament.score = round2(s.tournament.score + caught.reduce((a, x) => a + x.weight, 0));
    s.tournament.best = Math.max(s.tournament.best, c.weight);
  }
  // Quests
  for (const q of s.quests) {
    if (q.done) continue;
    for (const x of caught) {
      if (q.kind === "species" && q.target === x.species) q.have++;
      if (q.kind === "biome" && q.target === s.biome) q.have++;
      if (q.kind === "rarity" && RARITIES.indexOf(x.rarity) >= RARITIES.indexOf(q.target as Rarity)) q.have++;
      if (q.kind === "weight") q.have = round2(q.have + x.weight);
    }
    if (q.have >= q.need) {
      q.done = true;
      q.have = q.need;
      s.coins += q.coins;
      s.glass += q.glass;
      s.stats.coinsEarned += q.coins;
      res.notes.push(`Bounty complete: ${questLabel(q)} (+${q.coins} coins, +${q.glass} Sea Glass).`);
    }
  }
  // Feats
  const n = s.stats.catches;
  if (n >= 1) res.feats.push(...award(s, "first"));
  if (n >= 10) res.feats.push(...award(s, "ten"));
  // One chance per save: these look at how it began.
  if (n === 10 && s.stats.snapped === 0 && s.stats.autoCatches === 0) res.feats.push(...award(s, "clean"));
  if (n >= 100) res.feats.push(...award(s, "hundred"));
  if (n >= 1000) res.feats.push(...award(s, "thousand"));
  const ri = RARITIES.indexOf(sp.rarity);
  if (ri >= 2) res.feats.push(...award(s, "rare"));
  if (ri >= 3) res.feats.push(...award(s, "epic"));
  if (ri >= 4) res.feats.push(...award(s, "legend"));
  if (ri >= 5) res.feats.push(...award(s, "mythic"));
  const found = Object.keys(s.dex).length;
  if (found >= 25) res.feats.push(...award(s, "dex25"));
  if (found >= SPECIES.length) res.feats.push(...award(s, "dexall"));
  if (c.weight >= 100) res.feats.push(...award(s, "heavy"));
  if (s.stats.perfect >= 25) res.feats.push(...award(s, "perfect"));
  if (s.weather === "aurora") res.feats.push(...award(s, "aurora"));
  if (ri >= 4 && s.weather === "storm") res.feats.push(...award(s, "storm"));
  if (BIOMES.every((b) => rarestOf(b.id).some((id) => s.dex[id]))) res.feats.push(...award(s, "rarest"));
  if (ri >= 5) reportEvent("tidewater", "mythicCaught");
  if (sp.id === ARCHIVE_LEGEND_ID) res.notes.push(...onArchiveLegend(s));
  const note = rollNote(s, rng);
  if (note) res.notes.push(`A bottle snagged on the line: ${note.title}. Read it in the Journal.`);
  if (res.newSpecies) logLine(s, `Discovered the ${sp.name} (${c.weight} kg).`);
  if (ri >= 4) logLine(s, `Landed a ${sp.rarity} ${sp.name}`);
  res.notes.push(...advanceTime(s, MINUTES_PER_CAST, rng));
  return res;
}

/** A cast that ended without a fish still costs bait and time. */
export function failCast(s: TwSave, why: "snapped" | "escaped" | "missed", rng: Rng = Math.random): string[] {
  consumeCast(s);
  s.stats[why]++;
  return advanceTime(s, MINUTES_PER_CAST, rng);
}

function consumeCast(s: TwSave) {
  s.stats.casts++;
  if (s.activeBait && (s.bait[s.activeBait] ?? 0) > 0) {
    s.bait[s.activeBait]--;
    if (s.bait[s.activeBait] <= 0) {
      delete s.bait[s.activeBait];
      s.activeBait = Object.keys(s.bait)[0] ?? null;
    }
  }
  if (s.tournament) s.tournament.castsLeft--;
}

export function gainXp(s: TwSave, xp: number): number {
  let ups = 0;
  s.xp += xp;
  while (s.level < MAX_LEVEL && s.xp >= xpForLevel(s.level)) {
    s.xp -= xpForLevel(s.level);
    s.level++;
    s.perkPoints++;
    ups++;
    logLine(s, `Reached level ${s.level}.`);
  }
  if (s.level >= MAX_LEVEL) s.xp = Math.min(s.xp, xpForLevel(MAX_LEVEL));
  return ups;
}

/** The fish of the highest rarity that a location has. */
const rarest = new Map<string, string[]>();
export function rarestOf(biome: string): string[] {
  let out = rarest.get(biome);
  if (!out) {
    const here = SPECIES.filter((x) => x.biome === biome && x.id !== ARCHIVE_LEGEND_ID), top = Math.max(...here.map((x) => RARITIES.indexOf(x.rarity)));
    rarest.set(biome, (out = here.filter((x) => RARITIES.indexOf(x.rarity) === top).map((x) => x.id)));
  }
  return out;
}

export function award(s: TwSave, id: string): string[] {
  if (s.feats.includes(id)) return [];
  const f = FEATS.find((x) => x.id === id);
  if (!f) return [];
  s.feats.push(id);
  s.coins += f.reward;
  s.stats.coinsEarned += f.reward;
  logLine(s, `Trophy: ${f.name}.`);
  reportEvent("tidewater", `feat:${id}`);
  return [f.name];
}

// ---------------------------------------------------------------------------
// Bucket, market and aquarium

export function sellCatch(s: TwSave, uids: string[]): number {
  let total = 0;
  s.bucket = s.bucket.filter((c) => {
    if (!uids.includes(c.uid)) return true;
    total += catchValue(s, c);
    return false;
  });
  s.coins += total;
  s.stats.coinsEarned += total;
  return total;
}

export function toAquarium(s: TwSave, id: string): string | null {
  if (s.aquarium.length >= s.aquariumSlots) return "The aquarium is full. Buy another tank or release a fish.";
  const i = s.bucket.findIndex((c) => c.uid === id);
  if (i < 0) return "That fish isn't in your bucket.";
  s.aquarium.push(s.bucket.splice(i, 1)[0]);
  return null;
}
export function releaseFromAquarium(s: TwSave, id: string): void {
  s.aquarium = s.aquarium.filter((c) => c.uid !== id);
}
export const tankCost = (s: TwSave) => Math.round(1500 * Math.pow(1.8, s.aquariumSlots - 3));
export const bucketCost = (s: TwSave) => Math.round(400 * Math.pow(1.6, (s.bucketCap - 20) / 10));

// ---------------------------------------------------------------------------
// Shop

export const priceOf = (s: TwSave, base: number) => Math.round(base * (1 - perk(s, "bulk") * 0.05));

type Buy = { ok: true } | { ok: false; error: string };
function spend(s: TwSave, cost: number, level: number): Buy {
  if (s.level < level) return { ok: false, error: `Reach level ${level} first.` };
  if (s.coins < cost) return { ok: false, error: "Not enough coins." };
  s.coins -= cost;
  return { ok: true };
}

export function buyPart(s: TwSave, id: string): Buy {
  const p = partById(id);
  if (!p) return { ok: false, error: "Unknown part." };
  if (s.ownedParts.includes(id)) return { ok: false, error: "You already own that." };
  const r = spend(s, priceOf(s, p.cost), p.level);
  if (r.ok) s.ownedParts.push(id);
  return r;
}
export function buyGear(s: TwSave, id: string): Buy {
  const g = gearById(id);
  if (!g) return { ok: false, error: "Unknown item." };
  if (s.gear.includes(id)) return { ok: false, error: "You already own that." };
  const r = spend(s, priceOf(s, g.cost), g.level);
  if (r.ok) {
    s.gear.push(id);
    if (!s.equipped[g.slot]) s.equipped[g.slot] = id;
  }
  return r;
}
export function equipGear(s: TwSave, id: string | null, slot: GearSlot): void {
  if (id === null) delete s.equipped[slot];
  else if (s.gear.includes(id) && gearById(id)?.slot === slot) s.equipped[slot] = id;
}
export function buyBait(s: TwSave, id: string): Buy {
  const b = baitById(id);
  if (!b) return { ok: false, error: "Unknown bait." };
  const r = spend(s, priceOf(s, b.cost), b.level);
  if (r.ok) {
    s.bait[id] = (s.bait[id] ?? 0) + b.pack;
    if (!s.activeBait) s.activeBait = id;
  }
  return r;
}
export function buyBoat(s: TwSave, tier: number): Buy {
  const b = BOATS[tier];
  if (!b) return { ok: false, error: "Unknown boat." };
  if (s.boat >= tier) return { ok: false, error: "You already have this boat or better." };
  if (tier !== s.boat + 1) return { ok: false, error: `Buy the ${BOATS[s.boat + 1].name} first.` };
  const r = spend(s, priceOf(s, b.cost), b.level);
  if (r.ok) {
    s.boat = tier;
    logLine(s, `Bought a ${b.name}.`);
  }
  return r;
}
export function buyTank(s: TwSave): Buy {
  if (s.aquariumSlots >= 12) return { ok: false, error: "The aquarium is as big as it gets." };
  const r = spend(s, tankCost(s), 1);
  if (r.ok) s.aquariumSlots++;
  return r;
}
export function buyBucket(s: TwSave): Buy {
  if (s.bucketCap >= 100) return { ok: false, error: "Your bucket is as big as it gets." };
  const r = spend(s, bucketCost(s), 1);
  if (r.ok) s.bucketCap += 10;
  return r;
}

// ---------------------------------------------------------------------------
// Rod workshop

export const MAX_RODS = 8;
export const ROD_NAME_MAX = 24;

export function buildRod(s: TwSave, name: string, color: string, parts: Record<PartSlot, string>): Buy & { id?: string } {
  if (s.rods.length >= MAX_RODS) return { ok: false, error: `You can keep ${MAX_RODS} rods. Scrap one first.` };
  const check = validateParts(s, parts);
  if (check) return { ok: false, error: check };
  const cost = rodBuildCost(parts);
  if (s.coins < cost) return { ok: false, error: "Not enough coins." };
  s.coins -= cost;
  const rod: Rod = { id: uid(s, "rod"), name: cleanName(name) || "Custom Rod", color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#a27a4b", parts: { ...parts }, enchants: {}, catches: 0 };
  s.rods.push(rod);
  award(s, "crafter");
  logLine(s, `Built the ${rod.name}.`);
  return { ok: true, id: rod.id };
}
export function rodBuildCost(parts: Record<PartSlot, string>): number {
  return Math.round(Object.values(parts).reduce((a, id) => a + (partById(id)?.cost ?? 0), 0) * 0.05) + 20;
}
export function updateRod(s: TwSave, id: string, name: string, color: string, parts: Record<PartSlot, string>): Buy {
  const rod = s.rods.find((r) => r.id === id);
  if (!rod) return { ok: false, error: "Unknown rod." };
  const check = validateParts(s, parts);
  if (check) return { ok: false, error: check };
  rod.name = cleanName(name) || rod.name;
  if (/^#[0-9a-f]{6}$/i.test(color)) rod.color = color;
  rod.parts = { ...parts };
  return { ok: true };
}
export function scrapRod(s: TwSave, id: string): Buy {
  if (s.rods.length <= 1) return { ok: false, error: "Keep at least one rod." };
  const rod = s.rods.find((r) => r.id === id);
  if (!rod) return { ok: false, error: "Unknown rod." };
  const refund = Object.values(rod.enchants).reduce((a, lv) => a + lv * 2, 0);
  s.glass += refund;
  s.rods = s.rods.filter((r) => r.id !== id);
  if (s.activeRod === id) s.activeRod = s.rods[0].id;
  return { ok: true };
}
function validateParts(s: TwSave, parts: Record<PartSlot, string>): string | null {
  for (const slot of ["blank", "reel", "line", "hook"] as PartSlot[]) {
    const p = partById(parts[slot]);
    if (!p || p.slot !== slot) return `Pick a ${slot}.`;
    if (!s.ownedParts.includes(p.id)) return `You don't own the ${p.name}.`;
  }
  return null;
}
const cleanName = (n: string) => n.replace(/[<>{}]/g, "").trim().slice(0, ROD_NAME_MAX);

// ---------------------------------------------------------------------------
// Enchanting

export const enchantLuck = (s: TwSave) => upg(s, "enchantluck") * 0.1;
export const rollCost = (rod: Rod) => 4 + (enchantSlots(rod) - 1) * 3;

/** What the altar can roll onto this rod in place of `replace` (or an empty slot), with odds after luck. */
export function enchantPool(s: TwSave, rod: Rod, replace: string | null): Array<[string, number]> {
  const others = Object.keys(rod.enchants).filter((id) => id !== replace);
  const luck = enchantLuck(s);
  const list = ENCHANTS.filter((e) => e.level <= s.level && !others.includes(e.id) && !e.clash?.some((c) => others.includes(c)));
  const raw = list.map((e) => {
    const r = ENCHANT_RARITY[e.id] ?? "common";
    return [e.id, RARITY_WEIGHT[r] * (1 + luck * RARITIES.indexOf(r) * 1.5)] as [string, number];
  });
  const sum = raw.reduce((a, [, w]) => a + w, 0) || 1;
  return raw.map(([id, w]) => [id, w / sum]);
}

/**
 * Rolls a random enchantment into a slot. `replace` is the enchantment id in that slot, or null for an empty
 * slot. Costs Sea Glass. The level is random too: each step up is a coin flip that luck tilts.
 */
export function rollEnchant(s: TwSave, rodId: string, replace: string | null, rng: Rng = Math.random): { ok: true; id: string; level: number } | { ok: false; error: string } {
  const rod = s.rods.find((r) => r.id === rodId);
  if (!rod) return { ok: false, error: "Pick a rod." };
  if (replace && !rod.enchants[replace]) return { ok: false, error: "That slot is empty." };
  if (!replace && Object.keys(rod.enchants).length >= enchantSlots(rod)) return { ok: false, error: "Every slot is full. Pick one to reroll." };
  const pool = enchantPool(s, rod, replace);
  if (!pool.length) return { ok: false, error: "Nothing can be rolled here yet." };
  const cost = rollCost(rod);
  if (s.glass < cost) return { ok: false, error: `A roll costs ${cost} Sea Glass.` };
  s.glass -= cost;
  const id = pick(pool, rng);
  const e = enchantById(id)!;
  let level = 1;
  const up = Math.min(0.75, 0.32 + enchantLuck(s) * 0.25);
  while (level < e.max && rng() < up) level++;
  if (replace) delete rod.enchants[replace];
  rod.enchants[id] = level;
  s.stats.enchantRolls++;
  award(s, "enchanter");
  if (RARITIES.indexOf(ENCHANT_RARITY[id] ?? "common") >= 4) logLine(s, `Rolled ${e.name} ${level} on the ${rod.name}`);
  return { ok: true, id, level };
}

export function enchantSlots(rod: Rod): number {
  const lv = partById(rod.parts.blank)?.level ?? 1;
  return lv >= 40 ? 4 : lv >= 20 ? 3 : lv >= 8 ? 2 : 1;
}
export function disenchant(s: TwSave, rodId: string, id: string): void {
  const rod = s.rods.find((r) => r.id === rodId);
  if (!rod || !rod.enchants[id]) return;
  s.glass += rod.enchants[id];
  delete rod.enchants[id];
}

// ---------------------------------------------------------------------------
// Pets

/** Luck multiplier for eggs: each step lifts every rarity above common. */
export const eggLuck = (s: TwSave) => upg(s, "eggluck") * 0.12 + leg(s, "hatchery") * 0.15;
export const shinyOdds = (s: TwSave) => SHINY_ODDS * (1 + upg(s, "shiny") * 0.4);
export const hugeOdds = (s: TwSave) => HUGE_ODDS * (1 + upg(s, "shiny") * 0.25 + leg(s, "hatchery") * 0.2);
export const maxHatch = (s: TwSave) => [1, 3, 8][upg(s, "multihatch")] ?? 1;

/** Odds for each pet in an egg after luck, as fractions that add up to 1. */
export function eggOdds(s: TwSave, egg: EggDef): Array<[string, number]> {
  const luck = eggLuck(s);
  const raw = Object.entries(egg.table).map(([id, w]) => [id, w * (1 + luck * RARITIES.indexOf(petDef(id)?.rarity ?? "common"))] as [string, number]);
  const sum = raw.reduce((a, [, w]) => a + w, 0);
  return raw.map(([id, w]) => [id, w / sum]);
}

function rollPet(s: TwSave, egg: EggDef, rng: Rng): Pet {
  const defId = pick(eggOdds(s, egg), rng);
  const d = petDef(defId)!;
  const variant: PetVariant = rng() < shinyOdds(s) ? "shiny" : "normal";
  const huge = rng() < hugeOdds(s);
  const pet: Pet = { uid: uid(s, "pet"), def: d.id, name: huge ? `Huge ${d.name}` : d.name, level: 1, xp: 0, variant, ...(huge ? { huge: true } : {}) };
  s.pets.push(pet);
  s.stats.hatched++;
  if (huge) {
    s.stats.huges++;
    logLine(s, `Hatched a HUGE ${d.name}`);
  }
  if (s.activePets.length < petSlots(s)) s.activePets.push(pet.uid);
  award(s, "pet");
  if (variant === "shiny" || RARITIES.indexOf(d.rarity) >= 4) logLine(s, `Hatched a ${variant === "shiny" ? "shiny " : ""}${d.name}`);
  return pet;
}

/** Hatches an egg you already own (from a chest or tournament). */
export function hatch(s: TwSave, eggIndex: number, rng: Rng = Math.random): Pet | null {
  const egg = EGGS.find((e) => e.id === s.eggs[eggIndex]);
  if (!egg || s.pets.length >= PET_STORAGE) return null;
  s.eggs.splice(eggIndex, 1);
  return rollPet(s, egg, rng);
}

/** Buys and opens `count` eggs at once, PS99 style. Returns the pets, or an error. */
export function openEggs(s: TwSave, eggId: string, count: number, rng: Rng = Math.random): { ok: true; pets: Pet[] } | { ok: false; error: string } {
  const egg = EGGS.find((e) => e.id === eggId);
  if (!egg) return { ok: false, error: "Unknown egg." };
  const n = Math.max(1, Math.min(count, maxHatch(s)));
  if (s.level < egg.level) return { ok: false, error: `Reach level ${egg.level} first.` };
  if (s.pets.length + n > PET_STORAGE) return { ok: false, error: `Your pet house holds ${PET_STORAGE}. Release or combine some pets first.` };
  const cost = priceOf(s, egg.cost) * n;
  if (s.coins < cost) return { ok: false, error: "Not enough coins." };
  s.coins -= cost;
  const pets: Pet[] = [];
  for (let i = 0; i < n; i++) pets.push(rollPet(s, egg, rng));
  return { ok: true, pets };
}

export const machineChance = (s: TwSave, n: number) => Math.min(1, n * (MACHINE_PER_PET + upg(s, "machine") * 0.04));

/**
 * Golden and rainbow machines: feed 1 to 10 pets of the same kind (normal for golden, golden for rainbow).
 * Each pet adds to the chance; all of them are used up either way, and success gives one upgraded pet.
 */
export function useMachine(s: TwSave, uids: string[], rng: Rng = Math.random): { ok: true; success: boolean; pet: Pet | null } | { ok: false; error: string } {
  const pets = uids.map((id) => s.pets.find((p) => p.uid === id)).filter((p): p is Pet => !!p);
  if (!pets.length || pets.length !== uids.length) return { ok: false, error: "Pick some pets." };
  if (pets.length > MACHINE_MAX_PETS) return { ok: false, error: `Up to ${MACHINE_MAX_PETS} pets at a time.` };
  const def = pets[0].def;
  const from = pets[0].variant;
  if (from !== "normal" && from !== "golden") return { ok: false, error: "Only normal or golden pets go in a machine." };
  if (pets.some((p) => p.huge)) return { ok: false, error: "Huge pets are too big for the machine." };
  if (pets.some((p) => p.def !== def || p.variant !== from)) return { ok: false, error: "All pets must be the same kind and variant." };
  const chance = machineChance(s, pets.length);
  const level = Math.max(...pets.map((p) => p.level));
  const wasActive = pets.some((p) => s.activePets.includes(p.uid));
  s.pets = s.pets.filter((p) => !uids.includes(p.uid));
  s.activePets = s.activePets.filter((id) => !uids.includes(id));
  if (rng() >= chance) return { ok: true, success: false, pet: null };
  const d = petDef(def)!;
  const pet: Pet = { uid: uid(s, "pet"), def, name: d.name, level, xp: 0, variant: from === "normal" ? "golden" : "rainbow" };
  s.pets.push(pet);
  s.stats.machineWins++;
  if (wasActive || s.activePets.length < petSlots(s)) s.activePets.push(pet.uid);
  logLine(s, `Made a ${pet.variant} ${d.name}`);
  return { ok: true, success: true, pet };
}

export function releasePet(s: TwSave, petUid: string): number {
  const p = s.pets.find((x) => x.uid === petUid);
  if (!p) return 0;
  const coins = Math.round((40 * Math.pow(3, RARITIES.indexOf(petDef(p.def)?.rarity ?? "common")) * VARIANT_MULT[p.variant] + p.level * 10) * (p.huge ? 50 : 1));
  s.pets = s.pets.filter((x) => x.uid !== petUid);
  s.activePets = s.activePets.filter((id) => id !== petUid);
  s.coins += coins;
  return coins;
}

export function togglePet(s: TwSave, petUid: string): string | null {
  if (s.activePets.includes(petUid)) {
    s.activePets = s.activePets.filter((id) => id !== petUid);
    return null;
  }
  if (!s.pets.some((p) => p.uid === petUid)) return "Unknown pet.";
  if (s.activePets.length >= petSlots(s)) return `You can bring ${petSlots(s)} pet${petSlots(s) > 1 ? "s" : ""}. Unlock more slots in Upgrades.`;
  s.activePets.push(petUid);
  return null;
}

export function feedPet(s: TwSave, petUid: string, catchUids: string[]): number {
  const pet = s.pets.find((p) => p.uid === petUid);
  if (!pet) return 0;
  let xp = 0;
  s.bucket = s.bucket.filter((c) => {
    if (!catchUids.includes(c.uid)) return true;
    xp += Math.max(2, Math.round(catchValue(s, c, true) / 3));
    return false;
  });
  givePetXp(pet, xp);
  return xp;
}
function feedPetPassive(s: TwSave, xp: number) {
  for (const p of activePetList(s)) givePetXp(p, xp);
}
function givePetXp(p: Pet, xp: number) {
  p.xp += xp;
  while (p.level < PET_MAX_LEVEL && p.xp >= petXpFor(p.level)) {
    p.xp -= petXpFor(p.level);
    p.level++;
  }
  if (p.level >= PET_MAX_LEVEL) p.xp = 0;
}
export function renamePet(s: TwSave, petUid: string, name: string) {
  const p = s.pets.find((x) => x.uid === petUid);
  if (p) p.name = cleanName(name) || p.name;
}

// ---------------------------------------------------------------------------
// Skills

export function buyPerk(s: TwSave, id: string): Buy {
  const p = PERKS.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Unknown skill." };
  if (s.perkPoints < 1) return { ok: false, error: "No skill points. Level up to earn more." };
  if ((s.perks[id] ?? 0) >= p.max) return { ok: false, error: "Already maxed." };
  if (p.needs && (s.perks[p.needs] ?? 0) < 1) return { ok: false, error: `Learn ${PERKS.find((x) => x.id === p.needs)?.name} first.` };
  s.perkPoints--;
  s.perks[id] = (s.perks[id] ?? 0) + 1;
  return { ok: true };
}
export function respec(s: TwSave): Buy {
  const spent = Object.values(s.perks).reduce((a, b) => a + b, 0);
  if (!spent) return { ok: false, error: "Nothing to reset." };
  const cost = 50 * s.level;
  if (s.coins < cost) return { ok: false, error: `Resetting costs ${cost} coins.` };
  s.coins -= cost;
  s.perkPoints += spent;
  s.perks = {};
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Travel

export function canTravel(s: TwSave, id: string): string | null {
  const b = biomeById(id);
  if (s.level < b.level) return `Reach level ${b.level}.`;
  if (s.boat < b.boat) return `Needs a ${BOATS[b.boat].name}.`;
  const arc = archiveTravelBlock(s, id);
  if (arc) return arc;
  return null;
}
export const travelFee = (s: TwSave, id: string) => Math.round(biomeById(id).fee * (1 - perk(s, "scout") * 0.1));
export function travel(s: TwSave, id: string, rng: Rng = Math.random): Buy {
  if (s.biome === id) return { ok: false, error: "You're already here." };
  if (s.tournament) return { ok: false, error: "Finish the tournament first." };
  const why = canTravel(s, id);
  if (why) return { ok: false, error: why };
  const fee = travelFee(s, id);
  if (s.coins < fee) return { ok: false, error: `The trip costs ${fee} coins.` };
  s.coins -= fee;
  s.biome = id;
  if (!s.visited.includes(id)) s.visited.push(id);
  const b = biomeById(id);
  s.weather = b.weathers[Math.floor(rng() * b.weathers.length)];
  advanceTime(s, 60, rng);
  if (BIOMES.every((x) => s.visited.includes(x.id))) award(s, "allbiomes");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tournaments: ten casts, heaviest total wins.

const RIVALS = ["Marta Reel", "Old Finnegan", "Kip Bayliss", "Juno Waters", "Dex Harbor", "Ida Sato", "Bram Nettle", "Coral Vance"];
export const tourneyFee = (s: TwSave) => Math.round(50 + s.level * 30);
export function startTournament(s: TwSave, rng: Rng = Math.random, free = false): Buy {
  if (s.tournament) return { ok: false, error: "A tournament is already running." };
  const fee = free ? 0 : tourneyFee(s);
  if (s.coins < fee) return { ok: false, error: `Entry costs ${fee} coins.` };
  s.coins -= fee;
  // Rivals' totals are simulated from the biome's typical catch.
  const list = SPECIES.filter((sp) => sp.biome === s.biome && sp.rarity !== "mythic" && sp.rarity !== "legendary");
  const avg = list.reduce((a, sp) => a + (sp.minW + sp.maxW) / 2, 0) / Math.max(1, list.length);
  const names = [...RIVALS].sort(() => rng() - 0.5).slice(0, 4);
  s.tournament = { biome: s.biome, castsLeft: 10, score: 0, best: 0, fee, rivals: names.map((name, i) => ({ name, score: round2(avg * (2.2 + i * 0.9 + rng() * 2.2)) })) };
  return { ok: true };
}
/** Whether the season's festival is open today, and not yet played this year. */
export function festivalOpen(s: TwSave): boolean {
  const d = ((s.day - 1) % SEASON_DAYS) + 1;
  return d >= FESTIVAL_FROM_DAY && !s.tournament && !(s.festivalsDone ?? []).includes(`${seasonOf(s.day)}:${seasonYear(s.day)}`);
}
/** Unlocked festival rod colours. */
export const unlockedColors = (s: TwSave): string[] => (s.cosmetics ?? []).filter((c) => c.startsWith("color:")).map((c) => c.slice(6)).filter((c) => COSMETIC_COLORS.includes(c));
export const unlockedTitles = (s: TwSave): string[] => (s.cosmetics ?? []).filter((c) => c.startsWith("title:")).map((c) => c.slice(6));

/** A free, cosmetic-only tournament variant on the last days of a season. */
export function startFestival(s: TwSave, rng: Rng = Math.random): Buy {
  if (s.tournament) return { ok: false, error: "A tournament is already running." };
  if (!festivalOpen(s)) return { ok: false, error: "The festival isn't on today." };
  const r = startTournament(s, rng, true);
  if (!r.ok) return r;
  s.tournament!.festival = seasonOf(s.day);
  (s.festivalsDone ??= []).push(`${seasonOf(s.day)}:${seasonYear(s.day)}`);
  return { ok: true };
}

export interface TourneyResult {
  /** 5.0: set when this was a season festival: cosmetics only, no coins or glass */
  festival?: Season;
  cosmetics?: string[];
  place: number;
  coins: number;
  glass: number;
  egg: string | null;
}
export function finishTournament(s: TwSave): TourneyResult | null {
  const t = s.tournament;
  if (!t) return null;
  const place = 1 + t.rivals.filter((r) => r.score > t.score).length;
  if (t.festival) {
    const f = SEASON_MODS[t.festival].festival;
    const got: string[] = [];
    const grant = (id: string) => {
      s.cosmetics ??= [];
      if (!s.cosmetics.includes(id)) {
        s.cosmetics.push(id);
        got.push(id);
      }
    };
    if (place <= 3) grant(`color:${f.colors[0]}`);
    if (place === 1) {
      grant(`color:${f.colors[1]}`);
      grant(`title:${f.title.id}`);
    }
    logLine(s, `Finished #${place} in the ${f.name}.`);
    s.tournament = null;
    return { festival: t.festival, cosmetics: got, place, coins: 0, glass: 0, egg: null };
  }
  const prize = [0, t.fee * 6, t.fee * 3, t.fee * 1.5][place] ?? 0;
  const glass = [0, 10, 5, 2][place] ?? 0;
  const res: TourneyResult = { place, coins: Math.round(prize), glass, egg: null };
  s.coins += res.coins;
  s.glass += glass;
  s.stats.coinsEarned += res.coins;
  if (place === 1) {
    s.stats.tourneyWins++;
    award(s, "tourney");
    if (s.level < 10 && s.rebirths === 0) award(s, "upstart");
    const egg = EGGS.filter((e) => e.level <= s.level).pop();
    if (egg && s.stats.tourneyWins % 3 === 0) {
      s.eggs.push(egg.id);
      res.egg = egg.id;
    }
  }
  logLine(s, `Finished #${place} in the ${biomeById(t.biome).name} tournament.`);
  s.tournament = null;
  return res;
}

export function netWorth(s: TwSave): number {
  return s.coins + s.bucket.reduce((a, c) => a + catchValue(s, c), 0);
}

// ---------------------------------------------------------------------------
// Upgrades, rebirth and the legacy tree

export function buyUpgrade(s: TwSave, id: string): Buy {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return { ok: false, error: "Unknown upgrade." };
  const lv = upg(s, id);
  if (lv >= u.max) return { ok: false, error: "Already maxed." };
  const cost = u.cost(lv);
  if (s.coins < cost) return { ok: false, error: "Not enough coins." };
  s.coins -= cost;
  s.upgrades[id] = lv + 1;
  return { ok: true };
}

export const pearlsForRebirth = (s: TwSave) => Math.max(0, Math.floor((s.level - REBIRTH_LEVEL) / 5) + 3 + Math.floor(Object.keys(s.dex).length / 15));

/** Retire to the lighthouse: level, coins, skills and boat reset; rods, pets, gear, Fishdex, aquarium and upgrades stay. */
export function rebirth(s: TwSave, rng: Rng = Math.random): Buy & { pearls?: number } {
  if (s.level < REBIRTH_LEVEL) return { ok: false, error: `Reach level ${REBIRTH_LEVEL} to rebirth.` };
  if (s.tournament) return { ok: false, error: "Finish the tournament first." };
  const pearls = pearlsForRebirth(s);
  s.pearls += pearls;
  s.rebirths++;
  s.level = 1;
  s.xp = 0;
  s.perks = {};
  s.perkPoints = 0;
  s.coins = 100 + leg(s, "purse") * 500;
  if (!leg(s, "harbourmaster")) {
    s.boat = 0;
    s.biome = "pond";
  }
  s.questDay = 0;
  refreshDaily(s, rng);
  logLine(s, `Rebirth ${s.rebirths}: +${pearls} Pearls`);
  return { ok: true, pearls };
}

export function buyLegacy(s: TwSave, id: string): Buy {
  const p = LEGACY.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Unknown perk." };
  const lv = leg(s, id);
  if (lv >= p.max) return { ok: false, error: "Already maxed." };
  if (p.needs && leg(s, p.needs) < 1) return { ok: false, error: `Learn ${LEGACY.find((x) => x.id === p.needs)?.name} first.` };
  const cost = p.cost(lv);
  if (s.pearls < cost) return { ok: false, error: `Needs ${cost} Pearls.` };
  s.pearls -= cost;
  s.legacy[id] = lv + 1;
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Pet enchant machine: rolls a random trait and tier onto one pet for Sea Glass.

export const traitRollCost = (p: Pet) => 6 + RARITIES.indexOf(petDef(p.def)?.rarity ?? "common") * 3 + (p.huge ? 10 : 0);

export function traitOdds(s: TwSave): Array<[string, number]> {
  const luck = enchantLuck(s);
  const raw = PET_TRAITS.map((x) => [x.id, RARITY_WEIGHT[x.rarity] * (1 + luck * RARITIES.indexOf(x.rarity) * 1.5)] as [string, number]);
  const sum = raw.reduce((a, [, w]) => a + w, 0);
  return raw.map(([id, w]) => [id, w / sum]);
}

export function rollPetTrait(s: TwSave, petUid: string, rng: Rng = Math.random): { ok: true; id: string; tier: number } | { ok: false; error: string } {
  const p = s.pets.find((x) => x.uid === petUid);
  if (!p) return { ok: false, error: "Pick a pet." };
  const cost = traitRollCost(p);
  if (s.glass < cost) return { ok: false, error: `A roll costs ${cost} Sea Glass.` };
  s.glass -= cost;
  const id = pick(traitOdds(s), rng);
  let tier = 1;
  const up = Math.min(0.7, 0.3 + enchantLuck(s) * 0.25);
  while (tier < MAX_TRAIT_TIER && rng() < up) tier++;
  p.trait = { id, tier };
  s.stats.traitRolls++;
  if (traitById(id)!.rarity === "legendary" && tier === MAX_TRAIT_TIER) logLine(s, `${p.name} became ${traitById(id)!.name} III`);
  return { ok: true, id, tier };
}
