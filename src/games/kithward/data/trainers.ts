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
];
const byId = new Map(TRAINERS.map((t) => [t.id, t]));
export const trainerById = (id: string) => byId.get(id);
