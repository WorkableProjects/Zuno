import { BALANCE } from "../data/balance";
import { speciesById } from "../data/kith";
import { moveById } from "../data/moves";
import type { BaseStats, KithSpecies, StatKey, StatusId } from "../data/types";
import { pick, randInt, type Rng } from "../engine/rng";

/** One kith the player (or a foe) has. Stored in saves; ids reference data tables. */
export interface KithInstance {
  uid: string;
  species: string;
  nick?: string;
  level: number;
  exp: number;
  hp: number;
  verve: number;
  status?: StatusId | null;
  moves: string[];
  trait: string;
  /** 0–20, shown as stars. */
  bloom: number;
  trinket?: string;
  lamplit: boolean;
  metAt: string;
}

export const MAX_LEVEL = 40;

export function statAt(base: number, level: number, bloom: number): number {
  return Math.floor(((base * level) / 50) * (1 + bloom / 100)) + 5;
}
export function hpAt(base: number, level: number): number {
  return Math.floor((base * 2 * level) / 100) + level + 10;
}

export type Stats = Record<StatKey, number> & { verve: number };

export function statsOf(k: Pick<KithInstance, "species" | "level" | "bloom">): Stats {
  const sp = speciesById(k.species);
  const b: BaseStats = sp?.base ?? { hp: 40, atk: 40, grd: 40, wit: 40, spi: 40, spd: 40, verve: 20 };
  return {
    hp: hpAt(b.hp, k.level),
    atk: statAt(b.atk, k.level, k.bloom),
    grd: statAt(b.grd, k.level, k.bloom),
    wit: statAt(b.wit, k.level, k.bloom),
    spi: statAt(b.spi, k.level, k.bloom),
    spd: statAt(b.spd, k.level, k.bloom),
    verve: b.verve,
  };
}

export const bloomStars = (bloom: number): number => Math.min(4, Math.floor(bloom / 5));

/** EXP needed to go from level L to L+1 (medium curve), scaled by growth. */
export function expToNext(level: number, growth: KithSpecies["growth"] = "medium"): number {
  const raw = Math.floor(0.8 * level ** 3) - Math.floor(0.8 * (level - 1) ** 3) + 10;
  return Math.floor(raw * BALANCE.exp.growth[growth]);
}

/** The newest up-to-4 moves learnable at a level. */
export function movesAt(sp: KithSpecies, level: number): string[] {
  const known = sp.learnset.filter((l) => l.level <= level && moveById(l.move)).map((l) => l.move);
  return [...new Set(known)].slice(-4);
}

export function createKith(speciesId: string, level: number, rng: Rng, uid: string, metAt: string, opts: { lamplit?: boolean; trait?: string } = {}): KithInstance {
  const sp = speciesById(speciesId);
  if (!sp) throw new Error(`Unknown kith ${speciesId}`);
  const bloom = randInt(rng, 0, 20);
  const k: KithInstance = {
    uid,
    species: sp.id,
    level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(level))),
    exp: 0,
    hp: 0,
    verve: 0,
    status: null,
    moves: movesAt(sp, level),
    trait: opts.trait && sp.traits.includes(opts.trait) ? opts.trait : pick(rng, sp.traits),
    bloom,
    lamplit: opts.lamplit ?? rng() < BALANCE.lamplitOdds,
    metAt,
  };
  const st = statsOf(k);
  k.hp = st.hp;
  k.verve = st.verve;
  return k;
}

export const displayName = (k: KithInstance): string => k.nick || speciesById(k.species)?.name || "Kith";

export function heal(k: KithInstance): void {
  const st = statsOf(k);
  k.hp = st.hp;
  k.verve = st.verve;
  k.status = null;
}

export interface LevelUp {
  uid: string;
  from: number;
  to: number;
  before: Stats;
  after: Stats;
  learned: string[];
  /** Moves it could learn but its 4 slots were full. */
  pending: string[];
}

/** Adds EXP, levelling up as needed. HP grows by the same amount as max HP. */
export function gainExp(k: KithInstance, amount: number): LevelUp | null {
  const sp = speciesById(k.species);
  if (!sp || amount <= 0 || k.level >= MAX_LEVEL) return null;
  const from = k.level;
  const before = statsOf(k);
  const learned: string[] = [];
  const pending: string[] = [];
  k.exp += Math.floor(amount);
  while (k.level < MAX_LEVEL && k.exp >= expToNext(k.level, sp.growth)) {
    k.exp -= expToNext(k.level, sp.growth);
    k.level++;
    for (const l of sp.learnset) {
      if (l.level !== k.level || k.moves.includes(l.move) || !moveById(l.move)) continue;
      if (k.moves.length < 4) {
        k.moves.push(l.move);
        learned.push(l.move);
      } else pending.push(l.move);
    }
  }
  if (k.level >= MAX_LEVEL) k.exp = 0;
  if (k.level === from) return null;
  const after = statsOf(k);
  k.hp = Math.min(after.hp, k.hp + (after.hp - before.hp));
  return { uid: k.uid, from, to: k.level, before, after, learned, pending };
}
