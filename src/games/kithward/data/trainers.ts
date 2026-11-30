/** Trainers and Wardens (CONTENT_GUIDE "NPCs and Trainers"). */
export interface TrainerDef {
  id: string;
  name: string;
  ai: "trainer" | "warden";
  party: Array<{ species: string; level: number; moves?: string[] }>;
  reward: number;
}
export const TRAINERS: TrainerDef[] = [
  { id: "pim-1", name: "Pim", ai: "trainer", party: [{ species: "pebbit", level: 5 }], reward: 200 },
  { id: "bryn-1", name: "Elder Bryn", ai: "warden", party: [{ species: "sodwump", level: 10 }, { species: "pebbit", level: 10 }], reward: 600 },
];
const byId = new Map(TRAINERS.map((t) => [t.id, t]));
export const trainerById = (id: string) => byId.get(id);
