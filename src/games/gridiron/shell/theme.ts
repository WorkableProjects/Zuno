/** Turns a club's two colours into the tones the menus use. Every tone keeps text readable on it, for any club. */
import type { CSSProperties } from "react";
import type { Team } from "../gmTypes";

export const INK = "#0C0F0D";
export const TEXT = "#F2F4F1";
export const TEXT_DIM = "#A5ACA8";
export const GOOD = "#2EE27A";
export const WARN = "#FAD63C";
export const BAD = "#FF5A52";
export const NEWS = "#D6303F";

type Rgb = [number, number, number];
export const rgbOf = (hex: string): Rgb => {
  const h = hex.replace("#", "");
  const s = h.length === 3 ? h.replace(/./g, "$&$&") : h;
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) || 0) as Rgb;
};
const hexOf = (c: Rgb) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: string, b: string, t: number): string => {
  const x = rgbOf(a), y = rgbOf(b);
  return hexOf([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Rgb);
};
export const luminance = (hex: string): number => {
  const [r, g, b] = rgbOf(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string): number => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const saturation = (hex: string) => { const c = rgbOf(hex); const hi = Math.max(...c); return hi === 0 ? 0 : (hi - Math.min(...c)) / hi; };
/** Walks a colour toward another until the test passes. */
const until = (from: string, to: string, ok: (c: string) => boolean): string => {
  for (let i = 0; i <= 40; i++) { const c = mix(from, to, i / 40); if (ok(c)) return c; }
  return to;
};

export interface Tones {
  /** The club's own hue, taken down to near-black: the far end of the ground. */
  deep: string;
  /** One step up from deep, for raised slabs. */
  raise: string;
  /** Solid club colour that always carries white text. */
  solid: string;
  /** Bright version for numbers, lines and icons on the dark ground. */
  bright: string;
  /** For bars, rings and rules, which need less contrast than text and so keep more of the hue. */
  line: string;
  /** Second club colour, readable on the dark ground. */
  trim: string;
  /** Text colour to put on `trim`. */
  onTrim: string;
}

export function teamTones(colors: readonly [string, string]): Tones {
  const [a, b] = colors;
  // Clubs whose first colour is nearly black or grey lean on the second one, so their menus still have a hue.
  const hue = luminance(a) < 0.02 || saturation(a) < 0.3 ? (saturation(b) >= 0.3 ? mix(a, b, 0.45) : a) : a;
  const deep = until(mix(hue, INK, 0.3), INK, (c) => luminance(c) <= 0.024);
  const raise = until(mix(hue, INK, 0.1), INK, (c) => luminance(c) <= 0.05);
  const solid = until(luminance(a) < 0.012 ? mix(a, b, 0.35) : a, INK, (c) => contrast(c, TEXT) >= 4.6);
  const bright = until(hue, TEXT, (c) => contrast(c, raise) >= 4.6 && contrast(c, INK) >= 4.6);
  const line = until(hue, TEXT, (c) => contrast(c, raise) >= 3.1 && contrast(c, INK) >= 3.1);
  const trim = until(b, TEXT, (c) => contrast(c, raise) >= 4.6 && contrast(c, INK) >= 4.6);
  return { deep, raise, solid, bright, line, trim, onTrim: contrast(trim, INK) >= contrast(trim, TEXT) ? INK : TEXT };
}

const cache = new Map<string, Tones>();
export function tonesOf(t: Pick<Team, "colors">): Tones {
  const k = t.colors.join();
  let v = cache.get(k);
  if (!v) cache.set(k, (v = teamTones(t.colors)));
  return v;
}

/** Custom properties for anything drawn in a club's colours. */
export function teamVars(t: Pick<Team, "colors">): CSSProperties {
  const x = tonesOf(t);
  return { "--t-deep": x.deep, "--t-raise": x.raise, "--t-solid": x.solid, "--t-bright": x.bright, "--t-line": x.line, "--t-trim": x.trim, "--t-ontrim": x.onTrim, "--t1": t.colors[0], "--t2": t.colors[1] } as CSSProperties;
}
