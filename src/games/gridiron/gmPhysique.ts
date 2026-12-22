/**
 * Height and weight. Values are derived from the player id, position and archetype only, so an older save that never
 * stored them gets the same body on every load.
 */
import { hashSeed, mulberry32 } from "./gmRandom";
import type { Player, Pos } from "./gmTypes";

/** Position average: [height in inches, weight in pounds, height spread, weight spread]. */
const SIZE: Record<Pos, [number, number, number, number]> = {
  QB: [75, 220, 3, 16], RB: [70, 212, 3, 14], FB: [73, 245, 2, 12], WR: [73, 200, 3, 15], TE: [77, 251, 2, 12],
  OT: [78, 314, 2, 16], OG: [76, 314, 2, 16], C: [75, 302, 2, 12], DE: [76, 268, 2, 16], DT: [75, 308, 2, 18],
  OLB: [75, 244, 2, 12], MLB: [74, 241, 2, 11], CB: [71, 193, 2, 10], FS: [72, 200, 2, 10], SS: [72, 209, 2, 10],
  K: [72, 196, 3, 15], P: [74, 212, 3, 15], LS: [74, 242, 2, 12],
};

/** Archetype offsets: [inches, pounds]. */
const BUILD: Record<string, [number, number]> = {
  "Pocket Passer": [1, 5], Scrambler: [-1, -6], Gunslinger: [0, 4],
  "Power Back": [0, 14], "Elusive Back": [-1, -12], "Receiving Back": [0, -6],
  "Blocking FB": [0, 8], "Utility FB": [0, -6],
  "Deep Threat": [0, -6], "Possession WR": [1, 12], Slot: [-2, -10],
  "Vertical TE": [0, -8], "Blocking TE": [0, 12],
  "Pass Protector": [1, -6], "Road Grader": [0, 10], Technician: [0, -6],
  "Edge Rusher": [0, -8], "Run Stopper": [0, 14], "Nose Tackle": [-1, 20], "Interior Rusher": [1, -14],
  "Coverage LB": [0, -10], Thumper: [0, 9], "Slot CB": [-1, -5], "Box Safety": [0, 8], "Center Fielder": [0, -4],
};

export const HEIGHT_RANGE: [number, number] = [66, 82];
export const WEIGHT_RANGE: [number, number] = [165, 370];

export function physiqueFor(id: number, pos: Pos, archetype: string): { heightIn: number; weightLb: number } {
  const r = mulberry32(hashSeed("physique", id));
  const [h, w, hs, ws] = SIZE[pos];
  const [dh, dw] = BUILD[archetype] ?? [0, 0];
  const bell = () => r() + r() - 1; // -1..1, peaked in the middle
  const th = bell();
  const height = Math.round(h + dh + th * hs);
  // Taller players are a little heavier.
  const weight = Math.round(w + dw + (bell() * 0.8 + th * 0.4) * ws);
  return {
    heightIn: Math.min(HEIGHT_RANGE[1], Math.max(HEIGHT_RANGE[0], height)),
    weightLb: Math.min(WEIGHT_RANGE[1], Math.max(WEIGHT_RANGE[0], weight)),
  };
}

type Sized = Pick<Player, "id" | "pos" | "archetype" | "heightIn" | "weightLb">;
export const heightOf = (p: Sized): number => p.heightIn ?? physiqueFor(p.id, p.pos, p.archetype).heightIn;
export const weightOf = (p: Sized): number => p.weightLb ?? physiqueFor(p.id, p.pos, p.archetype).weightLb;
export const heightText = (inches: number): string => `${Math.floor(inches / 12)}'${inches % 12}"`;
