/**
 * What the day is really like. The rules only know rain, snow, wind and clear; this says which kind of each, and how much,
 * from the game's own seed. The picture, the sound, the scorebug and the physics all read the same answer.
 */
import { clamp, hashSeed } from "./gmRandom";
import type { Weather } from "./gmTypes";

export type SkyKind = "sunny" | "cloudy" | "heat" | "cold" | "fog" | "drizzle" | "rain" | "downpour" | "storm" | "flurries" | "snow" | "blizzard" | "breezy" | "gale" | "dome";
export interface Day {
  kind: SkyKind;
  label: string;
  /** Falling now, 0 to 1. */
  fall: number;
  /** On the grass at kickoff, 0 to 1. */
  wet: number;
  snow: number;
  /** How much of the far stand is hidden, 0 to 1. */
  fog: number;
  /** Cloud cover, 0 to 1. */
  cloud: number;
  /** How far the wind rises and drops from its usual strength, 0 to 1. */
  gust: number;
  /** 0 is a mild day, 1 is brutal. */
  cold: number;
  heat: number;
  /** Lightning in the distance. */
  thunder: boolean;
}
const D = (kind: SkyKind, label: string, m: Partial<Day> = {}): Day => ({ kind, label, fall: 0, wet: 0, snow: 0, fog: 0, cloud: 0.25, gust: 0.15, cold: 0, heat: 0, thunder: false, ...m });

export function dayOf(sky: Weather, seed: number, week: number): Day {
  const roll = (tag: string) => hashSeed(seed, tag, week) / 4294967296;
  const r = roll("kind of day");
  const k = roll("how much of it");
  const late = week >= 12 || week === 0;
  switch (sky) {
    case "Dome": return D("dome", "Indoors", { cloud: 0, gust: 0 });
    case "Rain":
      if (r < 0.14) return D("drizzle", "Drizzle", { fall: 0.25 + 0.12 * k, wet: 0.4, fog: 0.2, cloud: 0.85 });
      if (r < 0.55) return D("rain", "Rain", { fall: 0.5 + 0.2 * k, wet: 0.62, fog: 0.24, cloud: 0.95, gust: 0.25 });
      if (r < 0.77) return D("downpour", "Downpour", { fall: 0.95, wet: 0.88, fog: 0.42, cloud: 1, gust: 0.3 });
      return D("storm", "Thunderstorm", { fall: 0.85, wet: 0.82, fog: 0.34, cloud: 1, gust: 0.55, thunder: true });
    case "Snow":
      if (r < 0.18) return D("flurries", "Flurries", { fall: 0.28, wet: 0.2, snow: 0.18 + 0.12 * k, fog: 0.12, cloud: 0.8, cold: 0.5 });
      if (r < 0.68) return D("snow", "Snow", { fall: 0.6 + 0.2 * k, wet: 0.32, snow: 0.45 + 0.2 * k, fog: 0.3, cloud: 1, cold: 0.65 });
      return D("blizzard", "Blizzard", { fall: 1, wet: 0.35, snow: 0.75 + 0.15 * k, fog: 0.52, cloud: 1, gust: 0.6, cold: 0.95 });
    case "Wind": return r < 0.6 ? D("breezy", "Windy", { gust: 0.4, cloud: 0.45 }) : D("gale", "Strong gusts", { gust: 0.95, cloud: 0.7 });
    default:
      if (late && r < 0.34) return D("cold", "Clear and cold", { cold: 0.45 + 0.35 * k, cloud: 0.15 });
      if (!late && week <= 4 && r < 0.3) return D("heat", "Hot", { heat: 0.5 + 0.5 * k, cloud: 0.1 });
      if (r < 0.62) return D("sunny", "Clear", { cloud: 0.2 + 0.2 * k });
      if (r < 0.9) return D("cloudy", "Cloudy", { cloud: 0.75, fog: 0.05 });
      return D("fog", "Fog", { fog: 0.62 + 0.2 * k, wet: 0.2, cloud: 0.9, gust: 0.05 });
  }
}

/** The recordings of weather there are, one for each kind (public/sounds/gridiron/sky-*.mp3). */
export const SKY_SOUNDS = ["drizzle", "rain", "downpour", "storm", "flurries", "snow", "blizzard", "breezy", "gale", "dust"] as const;
export type SkySound = (typeof SKY_SOUNDS)[number];
/** What this weather sounds like and how much of it there is, 0 to 1, or null when there is nothing to hear. */
export function soundOf(d: Pick<Day, "kind" | "fall" | "gust">, dusty: boolean): { sky: SkySound; much: number } | null {
  if (d.kind === "breezy" || d.kind === "gale") return { sky: dusty ? "dust" : d.kind, much: clamp(0.35 + 0.65 * d.gust, 0, 1) };
  // A shower over a fair day is as much rain as it is.
  if ((d.kind === "sunny" || d.kind === "cloudy") && d.fall > 0.03) return { sky: d.fall < 0.4 ? "drizzle" : "rain", much: clamp(d.fall, 0.15, 1) };
  return (SKY_SOUNDS as readonly string[]).includes(d.kind) && d.fall > 0.03 ? { sky: d.kind as SkySound, much: clamp(d.fall, 0.15, 1) } : null;
}

/** A slow, smooth wander between 0 and 1. The same for the same game on every machine. */
function drift(seed: number, tag: string, at: number): number {
  const i = Math.floor(at), u = at - i, a = hashSeed(seed, tag, i) / 4294967296, b = hashSeed(seed, tag, i + 1) / 4294967296;
  return a + (b - a) * u * u * (3 - 2 * u);
}
const hill = (x: number) => (x <= 0 || x >= 1 ? 0 : 16 * x * x * (1 - x) * (1 - x));
/** Some fair days turn: a shower comes over. From which minute of football, for how long, and how hard. */
export function showerOf(d: Pick<Day, "kind">, seed: number, week: number): { from: number; long: number; fall: number } | null {
  if (d.kind !== "sunny" && d.kind !== "cloudy") return null;
  const r = hashSeed(seed, "shower", week) / 4294967296;
  return r < (d.kind === "cloudy" ? 0.12 : 0.04) ? { from: 8 + 30 * (hashSeed(seed, "shower at") / 4294967296), long: 14 + 12 * (hashSeed(seed, "shower long") / 4294967296), fall: 0.3 + 0.35 * (hashSeed(seed, "shower hard") / 4294967296) } : null;
}
/**
 * What each city can get, against an ordinary place: snow, rain, wind, and whether the wind there picks up dust.
 * It does not snow in Miami, and there is no dust in Buffalo.
 */
const CLIMATE: Record<string, readonly [snow: number, rain: number, wind: number, dust?: 1]> = {
  Buffalo: [2.6, 1, 1.4], "Green Bay": [2.3, 0.9, 1], Minnesota: [2.4, 0.8, 1], Cleveland: [2, 1.1, 1.3], Detroit: [1.9, 1, 1], Chicago: [1.8, 1, 1.8], Denver: [1.9, 0.5, 1.2], "New England": [1.8, 1, 1.4], Pittsburgh: [1.6, 1.1, 0.8],
  Indianapolis: [1.3, 1, 1], "Kansas City": [1.2, 0.9, 1.4], "New York": [1.1, 1, 1.4], Cincinnati: [1.1, 1.1, 0.8], Philadelphia: [1, 1, 1], Washington: [0.6, 1, 0.8], Baltimore: [0.7, 1, 0.9], Tennessee: [0.3, 1.2, 0.8], Carolina: [0.15, 1.1, 0.7],
  Seattle: [0.25, 2.1, 0.8], Atlanta: [0.08, 1.2, 0.6], "San Francisco": [0, 1, 1.6], Dallas: [0.1, 0.7, 1.4, 1], Arizona: [0, 0.25, 1.3, 1], "Las Vegas": [0, 0.2, 1.7, 1], "Los Angeles": [0, 0.4, 0.7],
  Houston: [0, 1.3, 0.9], Miami: [0, 1.6, 1], "Tampa Bay": [0, 1.5, 0.9], Jacksonville: [0, 1.4, 1], "New Orleans": [0, 1.5, 0.8],
};
export const climateOf = (city: string): readonly [number, number, number, 1?] => CLIMATE[city] ?? [1, 1, 1];

type Family = "rain" | "snow" | "wind";
const FAMILY: Partial<Record<SkyKind, Family>> = { drizzle: "rain", rain: "rain", downpour: "rain", storm: "rain", flurries: "snow", snow: "snow", blizzard: "snow", breezy: "wind", gale: "wind" };
/** The levels of each kind of weather, from a break in it to the worst of it. */
export const levelOf = (family: Family, hard: number): SkyKind =>
  family === "rain" ? (hard < 0.4 ? "drizzle" : hard < 0.76 ? "rain" : "downpour") : family === "snow" ? (hard < 0.42 ? "flurries" : hard < 0.8 ? "snow" : "blizzard") : hard < 0.62 ? "breezy" : "gale";

/** Where the weather is heading: how hard it blows or falls at the start and at the end. Once in a while it blows over for good. */
export function pathOf(d: Pick<Day, "kind" | "fall" | "gust">, seed: number, week: number): { from: number; to: number; over: number | null } {
  const roll = (tag: string) => hashSeed(seed, tag, week) / 4294967296, from = FAMILY[d.kind] === "wind" ? d.gust : d.fall, way = roll("which way"), far = roll("how far");
  // More days get worse or better than stay as they are, and light snow can end as a blizzard.
  const to = way < 0.42 ? from + (1 - from) * (0.35 + 0.65 * far) : way < 0.8 ? from * (0.75 - 0.75 * far) : from;
  return { from, to, over: roll("blows over") < 0.06 ? 18 + 26 * roll("blows over at") : null };
}
/** The same day after so many minutes of football. It stays the same weather and moves between the levels of it; clouds come and go, and fog lifts. */
export function dayAt(d: Day, seed: number, week: number, minutes: number): Day {
  if (d.kind === "dome") return d;
  const slow = drift(seed, "slow sky", minutes / 13 + week), quick = drift(seed, "quick sky", minutes / 5), w = slow * 0.7 + quick * 0.3, family = FAMILY[d.kind];
  const out: Day = { ...d, gust: clamp(d.gust * (0.55 + 0.9 * quick), 0, 1) };
  if (family) {
    const p = pathOf(d, seed, week), u = clamp(minutes / 52, 0, 1), swing = (w - 0.5) * 0.62 * Math.min(1, minutes / 7);
    let hard = clamp(p.from + (p.to - p.from) * u * u * (3 - 2 * u) + swing, 0, 1);
    const gone = p.over === null ? 0 : clamp((minutes - p.over) / 9, 0, 1);
    hard *= 1 - gone;
    out.kind = levelOf(family, hard);
    if (family === "wind") {
      out.gust = hard;
      out.cloud = clamp(d.cloud + (w - 0.5) * 0.4, 0.05, 0.95);
    } else {
      out.fall = hard < 0.05 ? 0 : hard;
      out.cloud = clamp((0.72 + 0.28 * Math.min(1, hard * 1.6)) * (1 - gone * 0.7), 0.15, 1);
      out.fog = family === "snow" ? 0.06 + 0.46 * hard : 0.1 + 0.32 * hard;
      out.gust = clamp(d.gust * 0.5 + (family === "snow" ? 0.55 : 0.4) * hard * hard + (quick - 0.5) * 0.2, 0, 1);
      out.thunder = (d.thunder || (family === "rain" && d.kind === "downpour" && hashSeed(seed, "it turns to thunder", week) % 3 === 0)) && hard > 0.62;
      if (out.thunder) out.kind = "storm";
    }
    out.label = NAMES[out.kind] ?? d.label;
    if (family !== "wind" && out.fall === 0) out.label = gone ? "Clearing" : "Cloudy";
  } else if (d.kind === "fog") {
    out.fog = clamp(d.fog * (1 - (minutes / 60) * 0.75) * (0.85 + 0.3 * w), 0, 1);
    out.cloud = clamp(d.cloud - (minutes / 60) * 0.35, 0.3, 1);
  } else {
    out.cloud = clamp(d.cloud + (w - 0.5) * (d.kind === "cloudy" ? 0.45 : 0.62), 0.02, 0.95);
    const s = showerOf(d, seed, week);
    if (s) {
      const x = (minutes - s.from) / s.long;
      // The sky closes before the first drop and opens after the last one.
      out.cloud = Math.max(out.cloud, 0.95 * hill((minutes - s.from + s.long * 0.35) / (s.long * 1.7)) ** 0.5);
      out.fall = s.fall * hill(x);
      const soaked = clamp(x, 0, 1) * s.fall * 0.95;
      out.wet = clamp(soaked - Math.max(0, minutes - s.from - s.long) / 60, 0, 1);
      if (out.fall > 0.05) out.label = "Showers";
    }
  }
  return out;
}
const NAMES: Partial<Record<SkyKind, string>> = { drizzle: "Drizzle", rain: "Rain", downpour: "Downpour", storm: "Thunderstorm", flurries: "Flurries", snow: "Snow", blizzard: "Blizzard", breezy: "Windy", gale: "Strong gusts" };
const RANK: Partial<Record<SkyKind, number>> = { drizzle: 1, rain: 2, downpour: 3, storm: 3, flurries: 1, snow: 2, blizzard: 3, breezy: 1, gale: 2 };

/** What the sky is doing now that it wasn't a little while ago, in a few words, or null. `dusty` where the ground blows away. */
export function skyNews(d: Day, seed: number, week: number, minutes: number, before = 4, dusty = false): string | null {
  const [now, was] = [dayAt(d, seed, week, minutes), dayAt(d, seed, week, Math.max(0, minutes - before))];
  const family = FAMILY[d.kind], it = family === "snow" ? "snow" : "rain", up = (RANK[now.kind] ?? 0) - (RANK[was.kind] ?? 0);
  if (family === "wind") {
    if (up > 0) return dusty ? "Dust is blowing hard across the field now" : "The wind is really picking up";
    return up < 0 ? (dusty ? "The dust is settling" : "The wind is dying down") : null;
  }
  if (now.fall > 0.06 && was.fall <= 0.06) return `The ${it} is ${minutes > before && !d.fall ? "moving in" : "back"}`;
  if (now.fall <= 0.04 && was.fall > 0.04) return `The ${it} has stopped`;
  if (now.thunder && !was.thunder) return "That is thunder";
  if (up > 0) return now.kind === "blizzard" ? "This is a blizzard now" : now.kind === "downpour" ? "It is pouring now" : `The ${it} is getting heavier`;
  if (up < 0) return `The ${it} is letting up`;
  if (d.kind === "fog" && now.fog < 0.35 && was.fog >= 0.35) return "The fog is lifting";
  if (!d.fall && now.cloud < 0.3 && was.cloud > 0.55) return "The clouds are breaking up";
  return null;
}

/** Rain keeps soaking the grass and snow keeps covering it, as hard as it really fell. `minutes` is game time played. */
export function buildUp(d: Day, seed: number, week: number, minutes: number): { wet: number; snow: number } {
  let fell = 0;
  for (let m = 1; m < minutes; m += 2) fell += dayAt(d, seed, week, m).fall * Math.min(2, minutes - m + 1);
  if (FAMILY[d.kind] === "snow") return { wet: d.wet, snow: clamp(d.snow + fell / 90, 0, 1) };
  return { wet: d.fall ? clamp(d.wet + fell / 115, 0, 1) : d.wet, snow: 0 };
}
/** How strong the wind is on one snap, against its usual strength. Gusty days swing between a lull and a blast. */
export const gustAt = (d: Pick<Day, "gust">, seed: number): number => {
  const u = hashSeed(seed, "gust") / 4294967296;
  return 1 + d.gust * (u < 0.5 ? -0.75 * (1 - 2 * u) : 1.1 * (2 * u - 1));
};
/** What it means for the football, in a few words, or null on an ordinary day. */
export const dayNote = (d: Day): string | null => ({
  drizzle: "The ball is getting slick.", rain: "Wet ball, slower cuts.", downpour: "Hard to hold on to anything. Run the ball.", storm: "Wet, gusty and loud.", flurries: "A dusting. Footing is a little loose.", snow: "Cuts are risky and kicks come up short.",
  blizzard: "Nobody can see far, stop or cut.", breezy: "Deep throws and kicks will drift.", gale: "The wind changes from snap to snap.", cold: "A hard ball. It stings and does not carry.", heat: "Legs will go late in the game.", fog: "Deep throws are hard to find.",
} as Partial<Record<SkyKind, string>>)[d.kind] ?? null;
