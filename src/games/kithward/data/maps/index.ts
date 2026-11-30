import type { MapDef } from "../../world/map";
import { BROOKFIELD } from "./brookfield";
import { BROOKFIELD_HEARTH, LANTERN_FORD_HEARTH, WAYSTONE_1, WAYSTONE_2 } from "./interiors";
import { LANTERN_FORD } from "./lanternFord";
import { FERNHOLLOW, GLOAMCAVE, SALTREACH, SALTREACH_HEARTH, WAYSTONE_4, CINDERTOP, WAYSTONE_5 } from "./west";
import { BELLMERE, BELLMERE_HEARTH, REEDMARSH, WAYSTONE_3 } from "./north";
import { MILL_RUN } from "./millRun";

export const MAPS: MapDef[] = [BROOKFIELD, MILL_RUN, BROOKFIELD_HEARTH, WAYSTONE_1, LANTERN_FORD, LANTERN_FORD_HEARTH, WAYSTONE_2, REEDMARSH, BELLMERE, BELLMERE_HEARTH, WAYSTONE_3, FERNHOLLOW, GLOAMCAVE, SALTREACH, SALTREACH_HEARTH, WAYSTONE_4, CINDERTOP, WAYSTONE_5];
const byId = new Map(MAPS.map((m) => [m.id, m]));
export const mapById = (id: string): MapDef | undefined => byId.get(id);
export const hasMap = (id: string): boolean => byId.has(id);
