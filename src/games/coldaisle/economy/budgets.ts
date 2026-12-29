/** The one table the data author copies from. Ids, names, texts, icons and hexagon places are theirs, the numbers are not. */
import { CAMPUS_BUDGET, COOLING, PLOT_BUDGET, POWER } from "./facility";
import { HARDWARE_BUDGET } from "./hardware";
import { CONTRACT_BUDGET } from "./market";
import { SKILL_IDS, skillNeed } from "./model";
import { RESEARCH_BUDGET } from "./progress";
import { PART_BUDGET } from "./server";
import { GROUPS, KEYSTONES, TILE_BUDGET } from "./tree";

export const BUDGETS = {
  /** 40 rows, rank 1 to 40. */
  hardware: HARDWARE_BUDGET,
  /** 80 rows, slot x tier: price for value, standard, premium; stats at the standard price. */
  parts: PART_BUDGET,
  power: POWER,
  cooling: COOLING,
  /** 80 plots and 10 campuses in order. */
  plots: PLOT_BUDGET,
  campuses: CAMPUS_BUDGET,
  /** Skill x level I to V. */
  skills: SKILL_IDS.map((id) => ({ id, levels: [1, 2, 3, 4, 5].map((l) => skillNeed(id, l)) })),
  contracts: CONTRACT_BUDGET,
  /** 40 rows, four an era. */
  research: RESEARCH_BUDGET,
  /** 193 rows, and when each feature group goes on sale. */
  tiles: TILE_BUDGET,
  groups: GROUPS,
  keystones: KEYSTONES,
} as const;
