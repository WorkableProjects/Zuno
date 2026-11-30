import type { KithSpecies } from "./types";

/** Vertical-slice roster (GAME_DESIGN §10, §14). Ids are permanent. Ripening targets arrive in Phase 2. */
export const KITH: KithSpecies[] = [
  {
    id: "cindle", name: "Cindle", family: "wick", affinities: ["ember"], rarity: "uncommon",
    base: { hp: 44, atk: 60, grd: 40, wit: 56, spi: 40, spd: 48, verve: 30 },
    growth: "medium", expYield: 62, traits: ["kindling", "steady-wick"],
    learnset: [{ level: 1, move: "tackle" }, { level: 1, move: "glare" }, { level: 4, move: "scorch-paw" }, { level: 7, move: "wickflare" }, { level: 11, move: "soot-puff" }],
    tutor: ["brace"], wants: ["curious", "hungry"], curiousOf: "tide", taste: "sweet", habitat: [],
    size: { heightCm: 24, weightKg: 1.2 }, sprites: { front: "cindle", back: "cindle", overworld: "cindle" },
    personality: "Fussy and brave. Gutters when nervous.", role: "striker",
    fieldbook: "Cindle gutter when they're nervous. Mill families leave a lit stub on the sill so lost ones find the way home.",
    designNote: "Habit of a hearth candle left burning. Shape: cylinder with a wick tuft.",
  },
  {
    id: "mossbun", name: "Mossbun", family: "frond", affinities: ["bloom"], rarity: "uncommon",
    base: { hp: 56, atk: 46, grd: 60, wit: 36, spi: 52, spd: 34, verve: 34 },
    growth: "medium", expYield: 62, traits: ["thick-moss", "deep-roots"],
    learnset: [{ level: 1, move: "tackle" }, { level: 1, move: "brace" }, { level: 4, move: "leaf-nip" }, { level: 7, move: "frond-shield" }, { level: 11, move: "glare" }],
    tutor: [], wants: ["weary", "hungry"], taste: "bitter", habitat: [],
    size: { heightCm: 30, weightKg: 4.5 }, sprites: { front: "mossbun", back: "mossbun", overworld: "mossbun" },
    personality: "Shy and stubborn. Freezes into a mossy stone when watched.", role: "bulwark",
    fieldbook: "Mossbun sit so still on field walls that sheep graze them. Their ears turn toward running water.",
    designNote: "Habit of an old dry-stone wall. Shape: dome with two fern ears.",
  },
  {
    id: "rillet", name: "Rillet", family: "rill", affinities: ["tide"], rarity: "uncommon",
    base: { hp: 48, atk: 44, grd: 46, wit: 58, spi: 48, spd: 44, verve: 30 },
    growth: "medium", expYield: 62, traits: ["light-step", "rain-coat"],
    learnset: [{ level: 1, move: "tackle" }, { level: 1, move: "glare" }, { level: 4, move: "splash-jab" }, { level: 7, move: "ripple-step" }, { level: 11, move: "brace" }],
    tutor: [], wants: ["curious", "weary"], curiousOf: "bloom", taste: "salty", habitat: [],
    size: { heightCm: 36, weightKg: 3 }, sprites: { front: "rillet", back: "rillet", overworld: "rillet" },
    personality: "Playful. Never walks where it can slide.", role: "weaver",
    fieldbook: "Rillet keep the mill-race clear by sliding down it all day. A dry Rillet sulks until someone splashes it.",
    designNote: "Habit of a stream riffle. Shape: teardrop with a ripple tail.",
  },
  {
    id: "pebbit", name: "Pebbit", family: "cairn", affinities: ["stone"], rarity: "common",
    base: { hp: 48, atk: 44, grd: 64, wit: 26, spi: 44, spd: 28, verve: 28 },
    growth: "medium", expYield: 50, traits: ["shell", "heavy-sleeper"],
    learnset: [{ level: 1, move: "tackle" }, { level: 3, move: "curl-up" }, { level: 6, move: "pebble-toss" }, { level: 10, move: "brace" }],
    tutor: [], wants: ["weary", "curious"], curiousOf: "ember", taste: "salty", habitat: ["mill-run"],
    size: { heightCm: 12, weightKg: 2.1 }, sprites: { front: "pebbit", back: "pebbit", overworld: "pebbit" },
    personality: "Timid. Curls into a stone at loud noises.", role: "bulwark",
    fieldbook: "Pebbit curl up in the stream bed and let the water roll them smooth. A warm stone on the bank is often one asleep.",
    designNote: "Habit of a streambed pebble. Shape: sphere with beetle legs.",
  },
  {
    id: "sodwump", name: "Sodwump", family: "sod", affinities: ["stone", "bloom"], rarity: "common",
    base: { hp: 64, atk: 42, grd: 52, wit: 46, spi: 50, spd: 22, verve: 34 },
    growth: "slow", expYield: 58, traits: ["deep-roots", "heavy-sleeper"],
    learnset: [{ level: 1, move: "tackle" }, { level: 3, move: "leaf-nip" }, { level: 5, move: "spore-nap" }, { level: 8, move: "sod-slam" }],
    tutor: [], wants: ["hungry", "weary"], taste: "sweet", habitat: ["mill-run"],
    size: { heightCm: 40, weightKg: 18 }, sprites: { front: "sodwump", back: "sodwump", overworld: "sodwump" },
    personality: "Lazy. Grows mushrooms when it naps.", role: "support",
    fieldbook: "Sodwump nap in the same hollow for a season. Farmers plough around them and pick the mushrooms.",
    designNote: "Habit of a fallow field corner. Shape: low lumpy slab with a mushroom cap.",
  },
];

const byId = new Map(KITH.map((k) => [k.id, k]));
export const speciesById = (id: string): KithSpecies | undefined => byId.get(id);
export const hasSpecies = (id: string): boolean => byId.has(id);
export const STARTERS = ["cindle", "mossbun", "rillet"] as const;
