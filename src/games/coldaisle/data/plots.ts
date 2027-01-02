/**
 * Campuses and plots for Release 0.1: the home campus and all plots for eras 1 and 2.
 * Prices, spaces and campus assignments come from economy/facility.ts.
 */
import { CAMPUS_BUDGET, PLOT_BUDGET } from "../economy/facility";
import type { CampusDef, PlotDef } from "../types";

const home = CAMPUS_BUDGET[0];

export const CAMPUSES: readonly CampusDef[] = [
  {
    id: "spare-room",
    name: "Spare Room",
    body: home.body,
    continent: home.continent,
    era: home.era,
    price: home.price,
  },
];

const earlyPlots = PLOT_BUDGET.filter((p) => p.era <= 2);

const PLOT_COORDS: readonly { readonly x: number; readonly z: number }[] = [
  { x: 1, z: 0 },
  { x: 2, z: 0 },
  { x: 0, z: 1 },
  { x: 1, z: 1 },
  { x: 2, z: 1 },
  { x: 0, z: 2 },
  { x: 1, z: 2 },
];

export const PLOTS: readonly PlotDef[] = earlyPlots.map((p, i) => ({
  id: `plot-${i + 1}`,
  campus: "spare-room",
  price: p.price,
  x: PLOT_COORDS[i].x,
  z: PLOT_COORDS[i].z,
  space: p.space,
  needs: i === 0 ? null : `plot-${i}`,
}));
