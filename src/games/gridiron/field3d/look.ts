/** What the stadium needs to know about a team, and the small helpers every part of the field shares. */
import type { LogoSpec } from "../gmTypes";
import { YARD } from "../sim/physics/units";

export type Quality = "low" | "medium" | "high";
export type TimeOfDay = "day" | "dusk" | "night";
export type V3 = [number, number, number];

/** A `Team` from the game fits this as it is. */
export interface StadiumTeam {
  id?: number;
  city: string;
  name: string;
  abbr: string;
  colors: [string, string];
  logo: LogoSpec;
  uniform?: import("./uniforms").Uniform;
  /** NFL mode: a real club, and which of its uniforms it has on today. */
  nfl?: boolean;
  wear?: number;
  market?: "Small" | "Medium" | "Large";
  /** A school: wider hash marks, and in high school a running track round the field and the band behind the end zone. */
  level?: "hs" | "college";
  /** A stadium somebody designed for them: see gmStadium. */
  arena?: Partial<import("../gmStadium").StadiumDesign>;
}

/** The playing field in metres: x runs down it, z across it. */
export const FIELD = { long: 120 * YARD, wide: (160 / 3) * YARD, midX: 60 * YARD, midZ: (80 / 3) * YARD } as const;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** How bright a colour looks, 0 to 1. */
export function brightness(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [brightness(a), brightness(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** The colour for letters on `ground`: the team's own if it reads, otherwise off-white or ink. */
export function readable(ground: string, wanted: string): string {
  if (contrast(ground, wanted) >= 3) return wanted;
  return contrast(ground, "#F2F3EF") >= contrast(ground, "#0C0F0D") ? "#F2F3EF" : "#0C0F0D";
}

/** On the ball: 1 for a white stripe round each end, as schools and colleges play with. The league's own ball has none. */
export const STRIPES = { value: 0 };

/** How deep snow lies and how wet everything is, 0 to 1 each: read by whatever is out in it (stands, benches, seats, visors, fans). */
export const LYING = { value: 0 }, DRENCHED = { value: 0 };
/** How much of a blizzard it is, 0 to 1: the far stands lose their colour in it. */
export const WHITEOUT = { value: 0 };
