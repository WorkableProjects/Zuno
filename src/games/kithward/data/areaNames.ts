/** Display names for every area id (used before a map module is loaded, e.g. on slot cards). */
const NAMES: Record<string, string> = {
  brookfield: "Brookfield",
  "mill-run": "Mill Run",
  "brookfield-hearth": "Brookfield Hearth",
  "waystone-1": "Brookfield Waystone",
};
export const areaName = (id: string): string => NAMES[id] ?? "Hollowvale";
