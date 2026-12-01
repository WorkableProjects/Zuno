import type { MapDef } from "../../world/map";
import { LEGEND } from "./legend";

export const BROOKFIELD: MapDef = {
  id: "brookfield",
  name: "Brookfield",
  music: "town",
  vista: "brookfield-dawn",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhhhh",
    "hT.RRRR..RRRRRR...RRRRTh",
    "h..eeee..eeeeee...eeee.h",
    "h..WdwW..WwwDwW...WwdW.h",
    "h*..=..,....=...*...=.*h",
    "h...=.S.....=.......=..h",
    "h...=.......=.......=..h",
    "h=======================",
    "hMMMM..,..........,....h",
    "hMMMM....L......L.....Th",
    "hMMMM......=...........h",
    "sssssABssssbssssssssssss",
    "~~~~~CE~~~~b~~~~~~~~~~~~",
    "nnnnnnnnnnnbnnnnnnnnnnnn",
    "h..........=.y..RRRRR..h",
    "h..........=.Y..eeeee..h",
    "h.T........=....QQDQQ..h",
    "hhhhhhhhhhh========hhhhh",
  ],
  warps: [
    { at: [12, 3], to: "brookfield-hearth", spawn: [4, 6], facing: "up" },
    { at: [23, 7], to: "mill-run", spawn: [1, 6], facing: "right" },
    { at: [18, 16], to: "waystone-1", spawn: [5, 10], facing: "up" },
  ],
  signs: [
    { at: [6, 5], text: "Brookfield. Mill village. Mind the wheel." },
  ],
  objects: [
    { at: [4, 3], id: "home-door", dialogue: "bf.home-door" },
    { at: [20, 3], id: "bryn-door", dialogue: "bf.bryn-door" },
    { at: [13, 14], id: "waystone", dialogue: "bf.waystone" },
    { at: [13, 15], id: "waystone-b", dialogue: "bf.waystone" },
  ],
  npcs: [
    {
      id: "bryn", name: "Elder Bryn", sprite: "bryn", at: [12, 8], facing: "down", dialogue: "bf.bryn",
      schedule: { day: { path: [[12, 8], [15, 8]] }, dusk: { path: [[19, 4], [20, 4]] }, night: { path: [[20, 4]], hidden: true } },
    },
    {
      id: "miller", name: "Miller Tam", sprite: "miller", at: [6, 10], facing: "left", dialogue: "bf.miller",
      schedule: { dawn: { path: [[6, 10], [9, 10]] }, dusk: { path: [[8, 6], [8, 8]] }, night: { path: [[8, 6]] } },
    },
    { id: "kid", name: "Nell", sprite: "kid", at: [16, 5], facing: "down", dialogue: "bf.kid", schedule: { day: { path: [[16, 5], [18, 5], [18, 6], [16, 6]] }, night: { path: [[16, 5]], hidden: true } } },
  ],
  items: [{ at: [22, 10], item: "sweet-snack", n: 1, flag: "area.brookfield.item1", hidden: true }],
  spawns: [],
  triggers: [{ at: [4, 4], dialogue: "bf.intro", unless: "story.starter" }],
  gates: [],
};
