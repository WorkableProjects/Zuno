/**
 * Tidewater 5.0 kitchen: cook fish from the bucket into meals (pantry items), eat them for timed buffs,
 * and turn spare fish into bait. Junk is sold on the spot in Tidewater, so bait is made from fish.
 */
import { BAIT, RARITIES, buffById, type FishShape, type Rarity } from "./twData";
import { applyBuff, catchValue, gameMinutes, speciesById, activeBuffs, type Catch, type TwSave } from "./twEngine";

export interface FishNeed {
  n: number;
  /** inclusive rarity range (defaults: any) */
  min?: Rarity;
  max?: Rarity;
  shapes?: FishShape[];
  /** human label of what counts */
  label: string;
}
export interface Recipe {
  id: string;
  name: string;
  need: FishNeed;
  /** BUFFS id applied when the meal is eaten */
  buff: string;
  /** game minutes the buff lasts */
  minutes: number;
  note: string;
}
export interface BaitCraft {
  id: string;
  name: string;
  need: FishNeed;
  bait: string;
  qty: number;
}

export const RECIPES: Recipe[] = [
  { id: "chowder", name: "Angler's Chowder", need: { n: 3, max: "common", label: "3 common fish" }, buff: "angler_chowder", minutes: 60, note: "+10% bite rate for 60 game minutes." },
  { id: "stew", name: "Lucky Stew", need: { n: 2, min: "uncommon", max: "uncommon", label: "2 uncommon fish" }, buff: "lucky_stew", minutes: 90, note: "+8 luck for 90 game minutes." },
  { id: "broth", name: "Steady Broth", need: { n: 2, max: "uncommon", shapes: ["round", "flat", "puffer"], label: "2 round, flat or puffer fish (up to uncommon)" }, buff: "steady_broth", minutes: 90, note: "+6 control for 90 game minutes." },
  { id: "fillet", name: "Hearty Fillet", need: { n: 1, min: "rare", max: "rare", label: "1 rare fish" }, buff: "hearty_chowder", minutes: 120, note: "+6 power for 2 game hours." },
  { id: "tea", name: "Scholar's Tea", need: { n: 2, max: "rare", shapes: ["eel", "squid"], label: "2 eel or squid fish (up to rare)" }, buff: "scholar_tea", minutes: 120, note: "+15% XP for 2 game hours." },
  { id: "pie", name: "Merchant's Pie", need: { n: 1, min: "epic", label: "1 epic or better fish" }, buff: "merchant_pie", minutes: 180, note: "+10% sell price for 3 game hours." },
  { id: "roll", name: "Bright Bait Roll", need: { n: 2, max: "uncommon", shapes: ["long", "koi", "ray"], label: "2 long, koi or ray fish (up to uncommon)" }, buff: "bright_bait_roll", minutes: 90, note: "+10% bite rate for 90 game minutes." },
];
export const recipeById = (id: string) => RECIPES.find((r) => r.id === id);

export const BAIT_CRAFTS: BaitCraft[] = [
  { id: "c_worm", name: "Chum worms", need: { n: 1, max: "common", label: "1 common fish" }, bait: "worm", qty: 5 },
  { id: "c_shrimp", name: "Fish-head shrimp", need: { n: 2, max: "common", label: "2 common fish" }, bait: "shrimp", qty: 6 },
  { id: "c_squid", name: "Squid strips", need: { n: 2, max: "rare", shapes: ["squid"], label: "2 squid fish" }, bait: "squidbait", qty: 5 },
  { id: "c_glow", name: "Glowgrub paste", need: { n: 1, min: "rare", max: "epic", label: "1 rare or epic fish" }, bait: "glowgrub", qty: 5 },
];
export const baitCraftById = (id: string) => BAIT_CRAFTS.find((r) => r.id === id);

const ri = (r: Rarity) => RARITIES.indexOf(r);

export function matches(c: Catch, need: FishNeed): boolean {
  const sp = speciesById(c.species);
  if (!sp) return false;
  if (need.min && ri(c.rarity) < ri(need.min)) return false;
  if (need.max && ri(c.rarity) > ri(need.max)) return false;
  if (need.shapes && !need.shapes.includes(sp.shape)) return false;
  return true;
}

/** The fish that would be used: the cheapest matching ones in the bucket, so prized catches stay put. */
export function pickFish(s: TwSave, need: FishNeed): Catch[] {
  return s.bucket
    .filter((c) => matches(c, need))
    .map((c) => ({ c, v: catchValue(s, c) }))
    .sort((a, b) => a.v - b.v)
    .slice(0, need.n)
    .map((x) => x.c);
}
export const canMake = (s: TwSave, need: FishNeed): boolean => pickFish(s, need).length >= need.n;

function consume(s: TwSave, fish: Catch[]) {
  const ids = new Set(fish.map((c) => c.uid));
  s.bucket = s.bucket.filter((c) => !ids.has(c.uid));
}

type Res = { ok: true } | { ok: false; error: string };

/** Cooks a recipe: removes the fish from the bucket, adds the meal to the pantry. */
export function cook(s: TwSave, id: string): Res {
  const r = recipeById(id);
  if (!r) return { ok: false, error: "Unknown recipe." };
  const fish = pickFish(s, r.need);
  if (fish.length < r.need.n) return { ok: false, error: `Needs ${r.need.label} in the bucket.` };
  consume(s, fish);
  s.pantry[r.id] = (s.pantry[r.id] ?? 0) + 1;
  return { ok: true };
}

/** Eats a meal from the pantry and starts its buff. */
export function eat(s: TwSave, id: string): Res {
  const r = recipeById(id);
  if (!r || (s.pantry[id] ?? 0) < 1) return { ok: false, error: "You don't have that meal." };
  if (!applyBuff(s, r.buff, r.minutes)) return { ok: false, error: "That meal has gone off." };
  s.pantry[id]--;
  if (s.pantry[id] <= 0) delete s.pantry[id];
  return { ok: true };
}

/** Turns fish into bait of an existing bait id. */
export function craftBait(s: TwSave, id: string): Res {
  const r = baitCraftById(id);
  if (!r || !BAIT.some((b) => b.id === r.bait)) return { ok: false, error: "Unknown craft." };
  const fish = pickFish(s, r.need);
  if (fish.length < r.need.n) return { ok: false, error: `Needs ${r.need.label} in the bucket.` };
  consume(s, fish);
  s.bait[r.bait] = (s.bait[r.bait] ?? 0) + r.qty;
  return { ok: true };
}

/** Active buffs with minutes left, for display. */
export function buffTimers(s: TwSave): Array<{ id: string; label: string; pct: number; effect: string; minutesLeft: number }> {
  const now = gameMinutes(s);
  return activeBuffs(s).map((b) => {
    const d = buffById(b.id)!;
    return { id: b.id, label: d.label, pct: d.pct, effect: d.effect, minutesLeft: Math.max(0, b.until - now) };
  });
}
export const minutesLabel = (m: number): string => (m >= 60 ? `${Math.floor(m / 60)}h ${Math.round(m % 60)}m` : `${Math.round(m)}m`);
