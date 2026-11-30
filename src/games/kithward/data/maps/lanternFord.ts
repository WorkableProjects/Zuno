import type { MapDef } from "../../world/map";
import { LEGEND } from "./legend";

/** Lantern Ford: stilt houses on a river, the Tide Trial (GAME_DESIGN §5). */
export const LANTERN_FORD: MapDef = {
  id: "lantern-ford",
  name: "Lantern Ford",
  music: "town",
  vista: "lantern-ford-dusk",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    "h..RRRRR....L.....RRRRR...Th",
    "h..eeeee..........eeeee....h",
    "h..WwDwW..ggg.....WwdwW....h",
    "h...=.....ggg.......=......h",
    "h...=..S..ggg.......=..*...h",
    "h...=================......h",
    "sssssssssssbssssssssbsssssss",
    "bbbbbbbbbbbb~~~~~~~~b~~~~~~~",
    "~~~~~~~~~~~b~~~~~~~~b~~~~~~~",
    "nnnnnnnnnnnbnnnnnnnnbnnnnnnn",
    "h..........=........=......h",
    "h..L.......=...RRRRR=..ggg.h",
    "h....ggg...=...eeeee=..ggg.h",
    "h....ggg...=...QQDQQ=......h",
    "h...T......=====.====...T...",
    "h.......,..........,.....*.h",
    "hhhhhhhhhhhhhhhhhhhhhhhhhhhh",
  ],
  warps: [
    { at: [0, 8], to: "mill-run", spawn: [36, 6], facing: "left" },
    { at: [5, 3], to: "lantern-ford-hearth", spawn: [4, 6], facing: "up" },
    { at: [17, 14], to: "waystone-2", spawn: [6, 12], facing: "up" },
    { at: [27, 15], to: "reedmarsh", spawn: [1, 11], facing: "right" },
  ],
  signs: [{ at: [7, 5], text: "Lantern Ford. Boats slow for the koi." }],
  objects: [{ at: [20, 3], id: "reed-door", dialogue: "lf.reed-door" }],
  npcs: [
    { id: "boatwright", name: "Boatwright Ilse", sprite: "miller", at: [9, 11], facing: "down", dialogue: "lf.ilse", schedule: { day: { path: [[9, 11], [9, 12]] }, night: { path: [[6, 11]] } } },
    { id: "ford-kid", name: "Teo", sprite: "kid", at: [14, 4], facing: "down", dialogue: "lf.teo", schedule: { day: { path: [[14, 4], [16, 4], [16, 5]] }, night: { path: [[14, 4]], hidden: true } } },
    { id: "pim-2", name: "Pim", sprite: "pim", at: [22, 11], facing: "left", dialogue: "lf.pim", trainer: { id: "pim-2", sight: 4 } },
  ],
  items: [
    { at: [25, 16], item: "braided-knot", n: 1, flag: "area.lantern-ford.secret", hidden: true },
    { at: [2, 12], item: "dry-cloth", n: 2, flag: "area.lantern-ford.item1" },
  ],
  spawns: [
    { zone: [[10, 3], [12, 5]], table: "lantern-ford", max: 1 },
    { zone: [[5, 13], [7, 14]], table: "lantern-ford", max: 1 },
    { zone: [[23, 12], [25, 13]], table: "lantern-ford", max: 1 },
  ],
  triggers: [],
  gates: [],
};
