/** What time it is, and where the sun stands. A game takes about three hours, so an afternoon kickoff can end under the lights. */
import { clamp, hashSeed } from "./gmRandom";

export type Slot = "early" | "late" | "evening" | "night";
export interface Sun {
  /** Hours since midnight, local time. */
  hour: number;
  /** Degrees above the horizon. Below 0 it has set. */
  up: number;
  /** Which way it is, in field directions: x down the field, y up, z toward the main cameras. Length 1. */
  dir: [number, number, number];
  /** How much of each light there is: day, dusk, night. They add up to 1. */
  mix: [day: number, dusk: number, night: number];
}
/** How far north each city lies, degrees. */
const NORTH: Record<string, number> = {
  Buffalo: 43, Miami: 26, "New England": 42, "New York": 41, Baltimore: 39, Cincinnati: 39, Cleveland: 41, Pittsburgh: 40, Houston: 30, Indianapolis: 40, Jacksonville: 30, Tennessee: 36, Denver: 40, "Kansas City": 39, "Las Vegas": 36,
  "Los Angeles": 34, Dallas: 33, Philadelphia: 40, Washington: 39, Chicago: 42, Detroit: 42, "Green Bay": 44.5, Minnesota: 45, Atlanta: 34, Carolina: 35, "New Orleans": 30, "Tampa Bay": 28, Arizona: 33, "San Francisco": 37, Seattle: 47.5,
};
const RAD = Math.PI / 180;
const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

/** When the ball is kicked off. Big games are kept for the evening. */
export function kickoffAt(seed: number, week: number, round?: string | null): { slot: Slot; hour: number } {
  const roll = hashSeed(seed, "kickoff time") % 100, fine = hashSeed(seed, "kickoff minute", week) % 3;
  if (round === "BOWL") return { slot: "late", hour: 15.5 };
  if (round) return roll < 30 ? { slot: "late", hour: 15.1 + fine * 0.5 } : roll < 55 ? { slot: "evening", hour: 16.6 + fine * 0.3 } : { slot: "night", hour: 20.25 };
  if (roll < 42) return { slot: "early", hour: 13 + fine * 0.04 };
  if (roll < 64) return { slot: "late", hour: 16.08 + fine * 0.17 };
  if (roll < 74) return { slot: "evening", hour: 18.5 };
  return { slot: "night", hour: 20.25 + fine * 0.08 };
}
/** Real time gone after so many minutes of football (0 to 60 and beyond). */
export const hourOf = (kickoff: number, minutes: number): number => kickoff + (minutes / 60) * 2.9 + (minutes > 30 ? 0.22 : 0);

/** Where the sun is over one city's field in one week of the season. `axis` turns the field, so no two grounds take the light alike. */
export function sunAt(hour: number, week: number, city: string, id = 0): Sun {
  // The season opens in the second week of September; the playoffs are in January.
  const day = 251 + 7 * ((week > 0 ? week : 20) - 1);
  const tilt = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365) * RAD;
  const lat = (NORTH[city] ?? 38) * RAD;
  // Clocks go back in the ninth week.
  const h = (hour - (week > 0 && week < 9 ? 13.1 : 12.1)) * 15 * RAD;
  const up = Math.asin(Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(h));
  const south = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat) - Math.tan(tilt) * Math.cos(lat));
  const axis = ((hashSeed("field axis", id) % 61) - 30) * RAD;
  const a = south + axis, flat = Math.cos(up), deg = up / RAD;
  const night = 1 - smooth(-8, 1.5, deg), sunny = smooth(0.5, 12, deg);
  return { hour, up: deg, dir: [flat * Math.cos(a), Math.sin(up), flat * Math.sin(a)], mix: [sunny, Math.max(0, 1 - night - sunny), night] };
}
/** The part of the day the rest of the show goes by. */
export const partOf = (s: Sun): "day" | "dusk" | "night" => (s.mix[0] >= 0.5 ? "day" : s.mix[2] > 0.62 ? "night" : "dusk");
export const clockWords = (hour: number): string => { const m = Math.round(hour * 60), h = Math.floor(m / 60) % 24; return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
