import type { MapDef } from "../../world/map";
import { LEGEND } from "./legend";

export const MILL_RUN: MapDef = {
  id: "mill-run",
  name: "Mill Run",
  music: "route",
  vista: "brookfield-dawn",
  legend: LEGEND,
  ground: [
    "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
    "h..ggggg....T....hhh.....gggggg....T...h",
    "h..ggggg.........hhh.....gggggg........h",
    "h..ggggg..r..........,...gggggg..r.....h",
    "h.....S................................h",
    "h............hh...............hh......~~",
    "=====================================~~~",
    "h...................................S.~~",
    "h..T......ggggg.......ggggggg.........~~",
    "h.........ggggg..hhh..ggggggg..r......~~",
    "h.........ggggg..hhh..ggggggg.........~~",
    "ssssssssbsssssssssssssssssssssssssssss~~",
    "~~~~~~~~b~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "nnnnnnnnbnnnnnnnnnnnnnnnnnnnnnnnnnnnnn~~",
    "h.....T..........hh.............*.....hh",
    "hhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhh",
  ],
  warps: [{ at: [0, 6], to: "brookfield", spawn: [22, 7], facing: "left" }, { at: [39, 6], to: "lantern-ford", spawn: [1, 8], facing: "right" }],
  signs: [
    { at: [6, 4], text: "Mill Run. Kith graze the long grass. Walk into one to meet it." },
    { at: [36, 7], text: "Lantern Ford lies past the ford. The water runs deep: a Tide kith could find the way." },
  ],
  objects: [],
  npcs: [
    { id: "pim", name: "Pim", sprite: "pim", at: [18, 6], facing: "left", dialogue: "mr.pim", trainer: { id: "pim-1", sight: 4 }, requires: "story.starter" },
  ],
  items: [
    { at: [33, 3], item: "plain-knot", n: 2, flag: "area.mill-run.item1" },
    { at: [32, 14], item: "verve-tonic", n: 1, flag: "area.mill-run.secret", hidden: true },
  ],
  spawns: [
    { zone: [[3, 1], [7, 3]], table: "mill-run", max: 1 },
    { zone: [[25, 1], [30, 3]], table: "mill-run", max: 1 },
    { zone: [[10, 8], [14, 10]], table: "mill-run", max: 1 },
    { zone: [[22, 8], [28, 10]], table: "mill-run", max: 1 },
  ],
  triggers: [],
  gates: [{ at: [37, 6], needs: "tide" }, { at: [38, 6], needs: "tide" }, { at: [39, 6], needs: "tide" }],
};
