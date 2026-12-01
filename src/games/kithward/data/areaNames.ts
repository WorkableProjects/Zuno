/** Display names for every area id (used before a map module is loaded, e.g. on slot cards). */
const NAMES: Record<string, string> = {
  brookfield: "Brookfield",
  "mill-run": "Mill Run",
  "brookfield-hearth": "Brookfield Hearth",
  "waystone-1": "Brookfield Waystone",
  "lantern-ford": "Lantern Ford",
  "lantern-ford-hearth": "Lantern Ford Hearth",
  "waystone-2": "Lantern Ford Waystone",
  reedmarsh: "Reedmarsh",
  cindertop: "Cindertop Ridge",
  skyrest: "Skyrest Ruins",
  fernhollow: "Fernhollow Wood",
  gloamcave: "Gloamcave",
  saltreach: "Saltreach",
  "saltreach-hearth": "Saltreach Hearth",
  "waystone-4": "Saltreach Waystone",
  bellmere: "Bellmere",
  "bellmere-hearth": "Bellmere Hearth",
  "waystone-3": "Bellmere Waystone",
};
export const areaName = (id: string): string => NAMES[id] ?? "Hollowvale";
