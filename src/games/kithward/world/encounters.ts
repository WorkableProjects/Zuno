import { encounterById, type EncounterTable } from "../data/encounters";
import type { Dir, Phase } from "../data/types";
import { randInt, weighted, type Rng } from "../engine/rng";
import { holds } from "./dialogue";
import type { KwSave } from "../state/save";
import type { LoadedMap } from "./map";
import type { WanderRt } from "./world";

/**
 * Visible wanderers (GAME_DESIGN §6). Up to 4 on screen, each inside its spawn zone on tall grass, with a simple
 * behaviour. Pure: the World calls these with its own seeded RNG.
 */
export const MAX_WANDERERS = 4;
const BEHAVIOURS: WanderRt["behaviour"][] = ["graze", "graze", "patrol", "curious", "flee"];

export function tableEntries(t: EncounterTable, phase: Phase, s: KwSave) {
  return t.entries.filter((e) => (!e.time || e.time.includes(phase)) && (!e.after || holds(s, e.after)));
}

/** Rolls a kith from a table; `rareBoost` multiplies the weight of entries under 5% (rustling patches use ×3). */
export function rollEntry(t: EncounterTable, phase: Phase, s: KwSave, rng: Rng, rareBoost = 1): { species: string; level: number } | null {
  const list = tableEntries(t, phase, s);
  if (!list.length) return null;
  const total = list.reduce((a, e) => a + e.weight, 0);
  const e = weighted(rng, list.map((x) => ({ ...x, weight: x.weight / total < 0.05 ? x.weight * rareBoost : x.weight })));
  return { species: e.kith, level: randInt(rng, e.levels[0], e.levels[1]) };
}

/** Tops up each zone to its max; returns new wanderers placed on free tall-grass tiles. */
export function spawnWanderers(m: LoadedMap, existing: WanderRt[], phase: Phase, s: KwSave, rng: Rng, occupied: (x: number, y: number) => boolean, nextId: () => number): WanderRt[] {
  const out: WanderRt[] = [];
  if (m.def.indoor) return out;
  m.def.spawns.forEach((sp, zone) => {
    const table = encounterById(sp.table);
    if (!table) return;
    let have = existing.filter((w) => w.zone === zone).length;
    while (have < sp.max && existing.length + out.length < MAX_WANDERERS) {
      const tiles: Array<[number, number]> = [];
      for (let y = sp.zone[0][1]; y <= sp.zone[1][1]; y++)
        for (let x = sp.zone[0][0]; x <= sp.zone[1][0]; x++) if (m.tile(x, y)?.rustle && !occupied(x, y) && !out.some((w) => w.x === x && w.y === y)) tiles.push([x, y]);
      if (!tiles.length) return;
      const [x, y] = tiles[Math.floor(rng() * tiles.length)];
      const kith = rollEntry(table, phase, s, rng);
      if (!kith) return;
      const partner = rng() < table.pair ? rollEntry(table, phase, s, rng) ?? undefined : undefined;
      const facing: Dir = rng() < 0.5 ? "left" : "right";
      out.push({ id: nextId(), species: kith.species, level: kith.level, partner, zone, x, y, facing, move: null, steps: 0, wait: randInt(rng, 30, 120), behaviour: BEHAVIOURS[Math.floor(rng() * BEHAVIOURS.length)], alerted: 0 });
      have++;
    }
  });
  return out;
}

/** Inside the wanderer's zone (one tile of slack for curious approaches). */
export function inZone(m: LoadedMap, w: WanderRt, x: number, y: number, slack = 0): boolean {
  const z = m.def.spawns[w.zone]?.zone;
  if (!z) return false;
  return x >= z[0][0] - slack && x <= z[1][0] + slack && y >= z[0][1] - slack && y <= z[1][1] + slack;
}
