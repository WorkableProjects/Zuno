import type { MapDef } from "../../world/map";
import { BROOKFIELD } from "./brookfield";
import { BROOKFIELD_HEARTH, WAYSTONE_1 } from "./interiors";
import { MILL_RUN } from "./millRun";

export const MAPS: MapDef[] = [BROOKFIELD, MILL_RUN, BROOKFIELD_HEARTH, WAYSTONE_1];
const byId = new Map(MAPS.map((m) => [m.id, m]));
export const mapById = (id: string): MapDef | undefined => byId.get(id);
export const hasMap = (id: string): boolean => byId.has(id);
