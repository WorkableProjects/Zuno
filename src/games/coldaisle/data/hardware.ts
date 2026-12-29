/**
 * Bulk hardware table for Release 0.1: ranks 1 to 8 (eras 1 and 2).
 * Every numeric field is copied straight from economy/hardware.ts (HARDWARE_BUDGET).
 */
import { HARDWARE_BUDGET } from "../economy/hardware";
import type { HardwareDef } from "../types";

const META: readonly { readonly id: string; readonly name: string; readonly flavour: string }[] = [
  { id: "hw-01", name: "Used Desk Tower", flavour: "A scratched office box pressed into service on the spare desk." },
  { id: "hw-02", name: "Drive Caddie Stack", flavour: "Four external enclosures taped side by side for extra text room." },
  { id: "hw-03", name: "Bench Switch Box", flavour: "A noisy desktop switch that keeps early boxes talking fast." },
  { id: "hw-04", name: "Riser Compute Rig", flavour: "An open metal frame carrying one card on a stiff ribbon cable." },
  { id: "hw-05", name: "Garage Tower Pair", flavour: "Twin shop towers linked across the workbench with short leads." },
  { id: "hw-06", name: "Cold Shelf Array", flavour: "A painted steel shelf packed with spinning backup drives." },
  { id: "hw-07", name: "Wall Trunk Switch", flavour: "A rack-width copper switch bolted straight to the garage studs." },
  { id: "hw-08", name: "Open Card Frame", flavour: "A sturdy aluminum tray built to feed bigger cards cool air." },
];

export const HARDWARE: readonly HardwareDef[] = HARDWARE_BUDGET.slice(0, 8).map((row, i) => ({
  id: META[i].id,
  name: META[i].name,
  flavour: META[i].flavour,
  era: row.era,
  rank: row.rank,
  baseCost: row.baseCost,
  compute: row.compute,
  watts: row.watts,
  memoryGB: row.memoryGB,
  storageTB: row.storageTB,
  bandwidth: row.bandwidth,
  space: row.space,
}));
