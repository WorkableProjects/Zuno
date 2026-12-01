import type { MapDef } from "../../world/map";
import { LEGEND } from "./legend";
import { BROOKFIELD_HEARTH } from "./interiors";

/** Reedmarsh: fog and boardwalks; night-only kith (GAME_DESIGN §5). */
export const REEDMARSH: MapDef = {
  id: "reedmarsh",
  name: "Reedmarsh",
  music: "route",
  vista: "lantern-ford-dusk",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhhhhhh=hhh",
    "h~~~~~~~~ggg~~~~~~~~~ggg..=..h",
    "h~~~~~~~~ggg~~bbbbbbbggg..=..h",
    "h..ggg..bbbbbbb~~~~~b.....=..h",
    "h..ggg..b~~~~~~~~~~~b..r..=..h",
    "h..ggg..b~~ggggg~~~~bbbbbbb..h",
    "h.......b~~ggggg~~~~~~~~~~b..h",
    "h..S....b~~~~~~~~~~~~~~~~~b..h",
    "h.T.....bbbbbbbbbbbbb~~~~~b..h",
    "h...............ggg.b~~~~~b..h",
    "h..ggg.....r....ggg.bbbbbbb..h",
    "...ggg..........ggg.......*..h",
    "h.......T...............T....h",
    "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
  ],
  warps: [
    { at: [0, 11], to: "lantern-ford", spawn: [26, 15], facing: "left" },
    { at: [26, 0], to: "bellmere", spawn: [10, 16], facing: "up" },
  ],
  signs: [{ at: [3, 7], text: "Reedmarsh. Keep to the boardwalks. Lamps are lit at dusk for the Hummoth." }],
  objects: [],
  npcs: [
    { id: "marsh-angler", name: "Angler Wyn", sprite: "miller", at: [14, 9], facing: "down", dialogue: "rm.wyn", trainer: { id: "wyn", sight: 3 } },
    { id: "pim-3", name: "Pim", sprite: "pim", at: [26, 3], facing: "down", dialogue: "rm.pim", trainer: { id: "pim-3", sight: 4 } },
  ],
  items: [
    { at: [27, 11], item: "silver-knot", n: 1, flag: "area.reedmarsh.secret", hidden: true },
    { at: [11, 5], item: "wake-bell", n: 2, flag: "area.reedmarsh.item1" },
  ],
  spawns: [
    { zone: [[3, 3], [5, 5]], table: "reedmarsh", max: 1 },
    { zone: [[11, 5], [15, 6]], table: "reedmarsh", max: 1 },
    { zone: [[16, 9], [18, 11]], table: "reedmarsh", max: 1 },
    { zone: [[21, 1], [23, 2]], table: "reedmarsh", max: 1 },
  ],
  triggers: [],
  gates: [],
};

/** Bellmere: the bell-foundry town and the Hum Trial. */
export const BELLMERE: MapDef = {
  id: "bellmere",
  name: "Bellmere",
  music: "town",
  vista: "brookfield-dawn",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhh",
    "h..RRRRRRR...RRRRR...h",
    "h..eeeeeee...eeeee...h",
    "h..QQQDQQQ...WwDwW...h",
    "h.....=........=.....h",
    "h..L..=........=..L..h",
    "h.....==========.....h",
    ".x.........=.........h",
    "h.RRRRR....=...RRRRR.h",
    "h.eeeee....=...eeeee.h",
    "h.WwdwW....=...WwdwW.h",
    "h..........=.........h",
    "h..ggg.....=....S....h",
    "h..ggg.....=......T..h",
    "h..........=.........h",
    "h.T........=.........h",
    "h..........=.........h",
    "hhhhhhhhhh.=.hhhhhhhhh",
  ],
  warps: [
    { at: [10, 17], to: "reedmarsh", spawn: [26, 1], facing: "down" },
    { at: [11, 17], to: "reedmarsh", spawn: [26, 1], facing: "down" },
    { at: [6, 3], to: "waystone-3", spawn: [6, 12], facing: "up" },
    { at: [15, 3], to: "bellmere-hearth", spawn: [4, 6], facing: "up" },
    { at: [0, 7], to: "fernhollow", spawn: [24, 7], facing: "left" },
  ],
  signs: [{ at: [16, 12], text: "Bellmere. Mind the hour; the foundry kith ring it." }],
  objects: [],
  npcs: [
    { id: "founder", name: "Founder Cass", sprite: "miller", at: [8, 7], facing: "down", dialogue: "bm.cass", schedule: { day: { path: [[8, 7], [14, 7]] }, night: { path: [[8, 7]], hidden: true } } },
    { id: "bm-kid", name: "Lark", sprite: "kid", at: [4, 14], facing: "right", dialogue: "bm.lark" },
  ],
  items: [{ at: [19, 15], item: "hum-charm", n: 1, flag: "area.bellmere.secret", hidden: true }],
  spawns: [{ zone: [[3, 12], [5, 13]], table: "bellmere", max: 1 }],
  triggers: [],
  gates: [{ at: [1, 7], needs: "bloom" }],
};

export const BELLMERE_HEARTH: MapDef = {
  ...BROOKFIELD_HEARTH,
  id: "bellmere-hearth",
  name: "Bellmere Hearth",
  vista: "brookfield-dawn",
  warps: [{ at: [4, 7], to: "bellmere", spawn: [15, 4], facing: "down" }],
  npcs: [{ id: "keeper-bm", name: "Hearthkeeper Juno", sprite: "miller", at: [2, 2], facing: "down", dialogue: "hearth.keeper", icon: "heal" }],
};

/** Hum Trial: a silent foundry floor; a Hum kith wakes the old lift doors. */
export const WAYSTONE_3: MapDef = {
  id: "waystone-3",
  name: "Bellmere Waystone",
  music: "trial",
  vista: "brookfield-dawn",
  indoor: true,
  legend: LEGEND,
  ground: [
    "QQQQQQQQQQQQQ",
    "QFFFFFyFFFFFQ",
    "QFFFFFYFFFFFQ",
    "QFFFFFFFFFFFQ",
    "QQQQQQQQQQQQQ",
    "QFFFFFFFFFFFQ",
    "QFFFFFFFFFFFQ",
    "QFFFFFFFFFFFQ",
    "QQQQQQQQQQQQQ",
    "QFFFFFFFFFFFQ",
    "QFFSFFFFFFFFQ",
    "QFFFFFFFFFFFQ",
    "QFFFFFFFFFFFQ",
    "QQQQQQDQQQQQQ",
  ],
  warps: [{ at: [6, 13], to: "bellmere", spawn: [6, 4], facing: "down" }],
  signs: [{ at: [3, 10], text: "The lift doors sleep until something hums the right note." }],
  objects: [
    { at: [6, 1], id: "waystone", dialogue: "w3.waystone" },
    { at: [6, 2], id: "waystone-b", dialogue: "w3.waystone" },
  ],
  npcs: [
    { id: "bell-student-1", name: "Student Orrin", sprite: "kid", at: [9, 7], facing: "left", dialogue: "w3.orrin", trainer: { id: "bell-1", sight: 3 } },
    { id: "bell-student-2", name: "Student Mae", sprite: "pim", at: [3, 5], facing: "right", dialogue: "w3.mae", trainer: { id: "bell-2", sight: 3 } },
    { id: "hollis", name: "Hollis Bell", sprite: "bryn", at: [8, 2], facing: "down", dialogue: "w3.hollis", trainer: { id: "hollis-3", sight: 0 } },
  ],
  items: [],
  spawns: [],
  triggers: [],
  gates: [{ at: [6, 8], needs: "hum" }, { at: [6, 4], needs: "hum" }],
};
