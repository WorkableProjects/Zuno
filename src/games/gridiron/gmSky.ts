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
      if (r < 0.25) return D("drizzle", "Drizzle", { fall: 0.25 + 0.12 * k, wet: 0.4, fog: 0.2, cloud: 0.85 });
      if (r < 0.6) return D("rain", "Rain", { fall: 0.5 + 0.2 * k, wet: 0.62, fog: 0.24, cloud: 0.95, gust: 0.25 });
      if (r < 0.8) return D("downpour", "Downpour", { fall: 0.95, wet: 0.88, fog: 0.42, cloud: 1, gust: 0.3 });
      return D("storm", "Thunderstorm", { fall: 0.85, wet: 0.82, fog: 0.34, cloud: 1, gust: 0.55, thunder: true });
    case "Snow":
      if (r < 0.3) return D("flurries", "Flurries", { fall: 0.28, wet: 0.2, snow: 0.18 + 0.12 * k, fog: 0.12, cloud: 0.8, cold: 0.5 });
      if (r < 0.75) return D("snow", "Snow", { fall: 0.6 + 0.2 * k, wet: 0.32, snow: 0.45 + 0.2 * k, fog: 0.3, cloud: 1, cold: 0.65 });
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
  return r < (d.kind === "cloudy" ? 0.26 : 0.07) ? { from: 8 + 30 * (hashSeed(seed, "shower at") / 4294967296), long: 14 + 12 * (hashSeed(seed, "shower long") / 4294967296), fall: 0.3 + 0.35 * (hashSeed(seed, "shower hard") / 4294967296) } : null;
}
/** The same day after so many minutes of football. Clouds come and go, rain has its lulls, fog lifts, and the wind rises and drops. */
export function dayAt(d: Day, seed: number, week: number, minutes: number): Day {
  if (d.kind === "dome") return d;
  const slow = drift(seed, "slow sky", minutes / 13 + week), quick = drift(seed, "quick sky", minutes / 5), w = slow * 0.7 + quick * 0.3;
  const out: Day = { ...d, gust: clamp(d.gust * (0.55 + 0.9 * quick), 0, 1) };
  if (d.fall > 0) {
    // It never quite stops in a downpour. Drizzle and flurries do.
    const least = d.kind === "downpour" || d.kind === "blizzard" || d.kind === "storm" ? 0.5 : 0;
    out.fall = clamp(d.fall * Math.max(least, (w - 0.16) * 1.75), 0, 1);
    out.cloud = clamp(d.cloud - (1 - w) * 0.18, 0.55, 1);
    out.fog = clamp(d.fog * (0.45 + 0.8 * w), 0, 1);
    out.thunder = d.thunder && out.fall > 0.4;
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
    }
  }
  return out;
}
/** What the sky is doing now that it wasn't a little while ago, in a few words, or null. */
export function skyNews(d: Day, seed: number, week: number, minutes: number, before = 4): string | null {
  const [now, was] = [dayAt(d, seed, week, minutes), dayAt(d, seed, week, Math.max(0, minutes - before))];
  const white = d.kind === "snow" || d.kind === "flurries" || d.kind === "blizzard", it = white ? "snow" : "rain";
  if (now.fall > 0.06 && was.fall <= 0.06) return `The ${it} is ${minutes > before && !d.fall ? "moving in" : "back"}`;
  if (now.fall <= 0.04 && was.fall > 0.04) return `The ${it} has stopped`;
  if (now.fall > was.fall + 0.28) return `The ${it} is getting heavier`;
  if (d.kind === "fog" && now.fog < 0.35 && was.fog >= 0.35) return "The fog is lifting";
  if (!d.fall && now.cloud < 0.3 && was.cloud > 0.55) return "The clouds are breaking up";
  return null;
}

/** Rain keeps soaking the grass and snow keeps covering it. `minutes` is game time played. */
export function buildUp(d: Pick<Day, "fall" | "wet" | "snow" | "kind">, minutes: number): { wet: number; snow: number } {
  const white = d.kind === "flurries" || d.kind === "snow" || d.kind === "blizzard";
  return white ? { wet: d.wet, snow: clamp(d.snow + (d.fall * minutes) / 150, 0, 1) } : { wet: d.fall ? clamp(d.wet + (d.fall * minutes) / 190, 0, 1) : d.wet, snow: 0 };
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
