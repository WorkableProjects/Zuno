/** What each side wears: home in colours, visitors in white. */
import type { TeamLook } from "./playerView";

const lum = (hex: string) => {
  const v = parseInt(hex.slice(1), 16);
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((v >> 16) & 255) + 0.7152 * f((v >> 8) & 255) + 0.0722 * f(v & 255);
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** `want` if it can be read on `on`, otherwise black or white. */
export const readable = (on: string, want: string) => (contrast(on, want) >= 2.6 ? want : contrast(on, "#FFFFFF") >= contrast(on, "#101410") ? "#F4F5F1" : "#101410");

export function kitOf(colors: [string, string], away: boolean): TeamLook {
  const [a, b] = colors;
  return away
    ? { colors, away: true, jersey: "#E9EAE5", pants: a, helmet: a, stripe: readable(a, b), number: readable("#E9EAE5", a) }
    : { colors, jersey: a, pants: readable(a, "#D8DAD4"), helmet: a, stripe: readable(a, b), number: readable(a, b) };
}
