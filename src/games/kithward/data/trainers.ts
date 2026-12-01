/** Trainers and Wardens (CONTENT_GUIDE "NPCs and Trainers"). */
export interface TrainerDef {
  id: string;
  name: string;
  ai: "trainer" | "warden";
  party: Array<{ species: string; level: number; moves?: string[] }>;
  reward: number;
  /** Dialogue played after you win. */
  won?: string;
  /** Trial seal number awarded (Wardens). */
  seal?: number;
}
export const TRAINERS: TrainerDef[] = [
  { id: "pim-1", name: "Pim", ai: "trainer", party: [{ species: "pebbit", level: 5 }], reward: 200, won: "mr.pim.won" },
  { id: "bryn-1", name: "Elder Bryn", ai: "warden", party: [{ species: "sodwump", level: 10 }, { species: "pebbit", level: 10 }], reward: 600, won: "w1.bryn.won", seal: 1 },
  { id: "pim-2", name: "Pim", ai: "trainer", party: [{ species: "pebbit", level: 9 }, { species: "thistuft", level: 9 }], reward: 400, won: "lf.pim.won" },
  { id: "ford-1", name: "Student Pell", ai: "trainer", party: [{ species: "fogsnout", level: 15 }, { species: "rillet", level: 15 }], reward: 450 },
  { id: "ford-2", name: "Student Rhia", ai: "trainer", party: [{ species: "hummoth", level: 15 }, { species: "fogsnout", level: 16 }], reward: 450 },
  { id: "ama-2", name: "Ama Reed", ai: "warden", party: [{ species: "fogsnout", level: 16 }, { species: "weirling", level: 17 }], reward: 1200, won: "w2.ama.won", seal: 2 },
  { id: "wyn", name: "Angler Wyn", ai: "trainer", party: [{ species: "fogsnout", level: 18 }, { species: "glimmerkoi", level: 17 }], reward: 500 },
  { id: "pim-3", name: "Pim", ai: "trainer", party: [{ species: "cairnback", level: 19 }, { species: "galeburr", level: 19 }], reward: 700, won: "rm.pim.won" },
  { id: "bell-1", name: "Student Orrin", ai: "trainer", party: [{ species: "rookrattle", level: 20 }, { species: "hummoth", level: 20 }], reward: 600 },
  { id: "bell-2", name: "Student Mae", ai: "trainer", party: [{ species: "belfry", level: 20 }, { species: "thistuft", level: 20 }], reward: 600 },
  { id: "hollis-3", name: "Hollis Bell", ai: "warden", party: [{ species: "rookrattle", level: 20 }, { species: "belfry", level: 21 }], reward: 1800, won: "w3.hollis.won", seal: 3 },
  { id: "bel", name: "Forager Bel", ai: "trainer", party: [{ species: "quillamp", level: 22 }, { species: "thistuft", level: 22 }], reward: 700 },
  { id: "dov", name: "Miner Dov", ai: "trainer", party: [{ species: "cairnback", level: 24 }, { species: "pebbit", level: 24 }], reward: 800 },
  { id: "salt-1", name: "Deckhand Ivo", ai: "trainer", party: [{ species: "cairnback", level: 26 }, { species: "weirling", level: 25 }], reward: 800 },
  { id: "salt-2", name: "Deckhand Suri", ai: "trainer", party: [{ species: "sodwump", level: 26 }, { species: "kestrill", level: 26 }], reward: 800 },
  { id: "sefa-4", name: "Captain Sefa", ai: "warden", party: [{ species: "cairnback", level: 29 }, { species: "ashwick", level: 28 }, { species: "sodwump", level: 28 }], reward: 2400, won: "w4.sefa.won", seal: 4 },
  { id: "oma", name: "Hiker Oma", ai: "trainer", party: [{ species: "kestrill", level: 30 }, { species: "ashwick", level: 30 }], reward: 900 },
  { id: "emberhulk", name: "Emberhulk", ai: "warden", party: [{ species: "emberhulk", level: 40 }], reward: 0, won: "ct.hulk.won" },
  { id: "guild-1", name: "Surveyor Hale", ai: "trainer", party: [{ species: "glimmerkoi", level: 32 }, { species: "rookrattle", level: 32 }], reward: 1000 },
  { id: "guild-2", name: "Surveyor Tamsin", ai: "trainer", party: [{ species: "burrhound", level: 33 }, { species: "quillamp", level: 32 }], reward: 1000 },
  { id: "odile-5", name: "Odile Marsh", ai: "warden", party: [{ species: "galeburr", level: 34 }, { species: "belfry", level: 34 }, { species: "cairnback", level: 35 }], reward: 4000, won: "w5.odile.won", seal: 5 },
];
TRAINERS.push({ id: "hollowheart", name: "Hollow Heart", ai: "warden", party: [{ species: "hollowheart", level: 40 }], reward: 0, won: "skyrest.hollow.won" });

/** Post-game rematches (GAME_DESIGN §9): each Warden again at +10 levels (capped at 40). */
export const REMATCH_OF = ["bryn-1", "ama-2", "hollis-3", "sefa-4", "odile-5"];
for (const id of REMATCH_OF) {
  const t = TRAINERS.find((x) => x.id === id)!;
  TRAINERS.push({ ...t, id: `${id}-re`, party: t.party.map((p) => ({ ...p, level: Math.min(40, p.level + 10) })), reward: t.reward * 2, won: "rematch.won", seal: undefined });
}
const byId = new Map(TRAINERS.map((t) => [t.id, t]));
export const trainerById = (id: string) => byId.get(id);
