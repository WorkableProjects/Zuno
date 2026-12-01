import type { Affinity } from "../data/types";
import type { KwSave } from "../state/save";

/**
 * Weather (Phase 3 extra). Deterministic per area and day (4 phases = 1 day), so it never needs saving.
 * Battles inherit it: rain helps Tide and dampens Ember, sun the reverse; fog lowers accuracy; wind helps Gale.
 */
export type Weather = "clear" | "rain" | "sun" | "fog" | "wind";
const TABLE: Record<string, Weather[]> = {
  brookfield: ["clear", "clear", "rain", "sun"],
  "mill-run": ["clear", "rain", "sun", "wind"],
  "lantern-ford": ["rain", "clear", "fog", "rain"],
  reedmarsh: ["fog", "fog", "rain", "clear"],
  bellmere: ["clear", "wind", "rain", "clear"],
  fernhollow: ["sun", "clear", "rain", "clear"],
  saltreach: ["wind", "rain", "clear", "fog"],
  cindertop: ["sun", "sun", "wind", "clear"],
};
export function weatherFor(s: KwSave, area = s.area): Weather {
  const t = TABLE[area];
  if (!t) return "clear";
  const day = Math.floor(s.phaseSteps / 2400);
  let h = 0;
  for (const c of area) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return t[(day + h) % t.length];
}
export function weatherMult(w: Weather, aff: Affinity | "none"): number {
  if (w === "rain") return aff === "tide" ? 1.2 : aff === "ember" ? 0.8 : 1;
  if (w === "sun") return aff === "ember" ? 1.2 : aff === "tide" ? 0.8 : 1;
  if (w === "wind") return aff === "gale" ? 1.2 : 1;
  return 1;
}
export const weatherAcc = (w: Weather): number => (w === "fog" ? 0.9 : 1);
export const WEATHER_TEXT: Record<Weather, string> = { clear: "Clear", rain: "Rain: Tide moves stronger, Ember weaker", sun: "Sun: Ember moves stronger, Tide weaker", fog: "Fog: every move is a little less accurate", wind: "Wind: Gale moves stronger" };
