import type { MapDef, NpcDef } from "../../world/map";
import { LEGEND } from "./legend";
import { BROOKFIELD_HEARTH } from "./interiors";

/** Fernhollow Wood: big ferns, shafts of light, Bloom and Gale kith. Reached through Bellmere's bramble. */
export const FERNHOLLOW: MapDef = {
  id: "fernhollow",
  name: "Fernhollow Wood",
  music: "route",
  vista: "brookfield-dawn",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhhhhhh",
    "hT.T.ggg.T..T.T...ggg.T.Th",
    "h..T.ggg....T....Tggg....h",
    "hT.......T.....T.........h",
    "h...T.....ggggg.....T..T.h",
    "h.T.......ggggg..*.......h",
    "h......S..ggggg....T.....h",
    "..........................",
    "hT...T.........T.....T...h",
    "h..ggg...T..r.....ggg..T.h",
    "h..ggg........T...ggg....h",
    "hT.....T...*......T....T.h",
    "h...T......=.T.......T...h",
    "hhhhhhhhhhh=hhhhhhhhhhhhhh",
  ],
  warps: [
    { at: [25, 7], to: "bellmere", spawn: [2, 7], facing: "right" },
    { at: [0, 7], to: "gloamcave", spawn: [18, 7], facing: "left" },
    { at: [11, 13], to: "saltreach", spawn: [11, 1], facing: "down" },
  ],
  signs: [{ at: [7, 6], text: "Fernhollow. West: the old mine (bring a light). South: Saltreach and the sea." }],
  objects: [],
  npcs: [{ id: "forager", name: "Forager Bel", sprite: "miller", at: [14, 7], facing: "down", dialogue: "fh.bel", trainer: { id: "bel", sight: 3 } }],
  items: [{ at: [17, 5], item: "bloom-charm", n: 1, flag: "area.fernhollow.secret", hidden: true }, { at: [11, 11], item: "feast", n: 1, flag: "area.fernhollow.item1" }],
  spawns: [
    { zone: [[5, 1], [7, 2]], table: "fernhollow", max: 1 },
    { zone: [[10, 4], [14, 6]], table: "fernhollow", max: 1 },
    { zone: [[18, 1], [20, 2]], table: "fernhollow", max: 1 },
    { zone: [[3, 9], [5, 10]], table: "fernhollow", max: 1 },
  ],
  triggers: [],
  gates: [],
};

/** Gloamcave: old mine with glow moss. An Ember kith lights the way in. */
export const GLOAMCAVE: MapDef = {
  id: "gloamcave",
  name: "Gloamcave",
  music: "route",
  vista: "lantern-ford-dusk",
  legend: LEGEND,
  ground: [
    "QQQQQQQQQQQQQQQQQQQQ",
    "QFFFFggQQQQFFFFFFFFQ",
    "QFFFFggQQQQFFrFFggFQ",
    "QFFFFFFFFFFFFFFFggFQ",
    "QQQFFQQQQFFFFQQQQFFQ",
    "QFFFFFFFQFFFFQFFFFFQ",
    "QFggFFFFQFFrFQFFFFFQ",
    "QFggFFFFFFFFFFFFFkFF",
    "QFFFFrFFQQQQFFFFFFFQ",
    "QQQFFQQQQFFFFFFggFFQ",
    "QFFFFFFFFFFFFFFggFFQ",
    "QFFFFFFFFFFrFFFFFFFQ",
    "QFFFF*FFFFFFFFFFFFFQ",
    "QQQQQQQQQQQQQQQQQQQQ",
  ],
  warps: [{ at: [19, 7], to: "fernhollow", spawn: [1, 7], facing: "right" }],
  signs: [],
  objects: [],
  npcs: [{ id: "miner", name: "Miner Dov", sprite: "miller", at: [10, 10], facing: "left", dialogue: "gc.dov", trainer: { id: "dov", sight: 4 } }],
  items: [{ at: [5, 12], item: "stone-charm", n: 1, flag: "area.gloamcave.secret", hidden: true }, { at: [2, 1], item: "silver-knot", n: 1, flag: "area.gloamcave.item1" }],
  spawns: [
    { zone: [[5, 1], [6, 2]], table: "gloamcave", max: 1 },
    { zone: [[16, 2], [17, 3]], table: "gloamcave", max: 1 },
    { zone: [[2, 6], [3, 7]], table: "gloamcave", max: 1 },
    { zone: [[15, 9], [16, 10]], table: "gloamcave", max: 1 },
  ],
  triggers: [],
  gates: [{ at: [17, 7], needs: "ember" }],
};

/** Saltreach: cliff harbour town and the Stone Trial. */
export const SALTREACH: MapDef = {
  id: "saltreach",
  name: "Saltreach",
  music: "town",
  vista: "lantern-ford-dusk",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhh=hhhhhhhhhh",
    "h..........=.........h",
    "h..RRRRR...=..RRRRR..h",
    "h..eeeee...=..eeeee..h",
    "h..QQDQQ...=..WwDwW..h",
    "h....=.....=....=....h",
    "h....===========.....h",
    "h..L.......=.....S...h",
    "h..........=.........h",
    "h.ggg..T...=...T.....h",
    "h.ggg......=......*..h",
    "ssssssssssssssssssssss",
    "~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~",
  ],
  warps: [
    { at: [11, 0], to: "fernhollow", spawn: [11, 12], facing: "up" },
    { at: [5, 4], to: "waystone-4", spawn: [6, 12], facing: "up" },
    { at: [16, 4], to: "saltreach-hearth", spawn: [4, 6], facing: "up" },
  ],
  signs: [{ at: [17, 7], text: "Saltreach. The cliff path to Cindertop opens to those who can glide." }],
  objects: [],
  npcs: [{ id: "harbour", name: "Harbourmaster Fen", sprite: "miller", at: [8, 8], facing: "down", dialogue: "sr.fen", schedule: { day: { path: [[8, 8], [14, 8]] }, night: { path: [[8, 8]], hidden: true } } }],
  items: [{ at: [19, 10], item: "tide-charm", n: 1, flag: "area.saltreach.secret", hidden: true }],
  spawns: [{ zone: [[2, 9], [4, 10]], table: "saltreach", max: 1 }],
  triggers: [],
  gates: [],
};

export const SALTREACH_HEARTH: MapDef = {
  ...BROOKFIELD_HEARTH,
  id: "saltreach-hearth",
  name: "Saltreach Hearth",
  vista: "lantern-ford-dusk",
  warps: [{ at: [4, 7], to: "saltreach", spawn: [16, 5], facing: "down" }],
  npcs: [{ id: "keeper-sr", name: "Hearthkeeper Brine", sprite: "miller", at: [2, 2], facing: "down", dialogue: "hearth.keeper", icon: "heal" }],
};

/** Builds a Trial hall: two wall rows with one gated gap each, two students, the Warden by the stone. */
export function trialRoom(o: { id: string; name: string; town: string; townSpawn: [number, number]; needs: string; plaque: string; students: NpcDef[]; warden: NpcDef; vista: string }): MapDef {
  return {
    id: o.id,
    name: o.name,
    music: "trial",
    vista: o.vista,
    indoor: true,
    legend: LEGEND,
    ground: ["QQQQQQQQQQQQQ", "QFFFFFyFFFFFQ", "QFFFFFYFFFFFQ", "QFFFFFFFFFFFQ", "QQQQQQQQQQQQQ", "QFFFFFFFFFFFQ", "QFFFFFFFFFFFQ", "QFFFFFFFFFFFQ", "QQQQQQQQQQQQQ", "QFFFFFFFFFFFQ", "QFFSFFFFFFFFQ", "QFFFFFFFFFFFQ", "QFFFFFFFFFFFQ", "QQQQQQDQQQQQQ"],
    warps: [{ at: [6, 13], to: o.town, spawn: o.townSpawn, facing: "down" }],
    signs: [{ at: [3, 10], text: o.plaque }],
    objects: [{ at: [6, 1], id: "waystone", dialogue: `${o.id}.stone` }, { at: [6, 2], id: "waystone-b", dialogue: `${o.id}.stone` }],
    npcs: [...o.students, o.warden],
    items: [],
    spawns: [],
    triggers: [],
    gates: [{ at: [6, 8], needs: o.needs }, { at: [6, 4], needs: o.needs }],
  };
}

export const WAYSTONE_4 = trialRoom({
  id: "waystone-4", name: "Saltreach Waystone", town: "saltreach", townSpawn: [5, 5], needs: "stone", vista: "lantern-ford-dusk",
  plaque: "Fallen stone blocks the stair. Only stone moves stone.",
  students: [
    { id: "salt-student-1", name: "Deckhand Ivo", sprite: "kid", at: [9, 7], facing: "left", dialogue: "w4.ivo", trainer: { id: "salt-1", sight: 3 } },
    { id: "salt-student-2", name: "Deckhand Suri", sprite: "pim", at: [3, 5], facing: "right", dialogue: "w4.suri", trainer: { id: "salt-2", sight: 3 } },
  ],
  warden: { id: "sefa", name: "Captain Sefa", sprite: "bryn", at: [8, 2], facing: "down", dialogue: "w4.sefa", trainer: { id: "sefa-4", sight: 0 } },
});
