/**
 * The networks that carry the games. Each one is a package of its own: another kind of scorebug, other type, other ways of
 * moving, covering the picture and celebrating. The season (a holiday, a playoff round) is a layer that every network wears in
 * its own style, so five networks and ten seasons make fifty broadcasts. The coach may pick the network, never the season.
 */
import { hashSeed } from "../../gmRandom";
import type { Theme, ThemeId } from "../themes";

export type NetworkId = "zuno" | "prime" | "classic" | "one" | "vision";
export type NetworkSetting = "auto" | NetworkId;
export const NETWORK_IDS: NetworkId[] = ["zuno", "prime", "classic", "one", "vision"];
export interface Network {
  id: NetworkId;
  name: string;
  /** What the settings say about it. */
  about: string;
  /** Pixels its scorebug covers at the bottom of the picture. */
  covered: number;
}
export const NETWORKS: Record<NetworkId, Network> = {
  zuno: { id: "zuno", name: "Zuno Sports", about: "The big leaning bar, low and centred", covered: 122 },
  prime: { id: "prime", name: "Zuno Prime", about: "A glass ribbon across the whole picture, lit by the drive", covered: 104 },
  classic: { id: "classic", name: "Zuno Classic", about: "Chunky, beveled and loud, up in the corner", covered: 26 },
  one: { id: "one", name: "Zuno One", about: "A round clock with folding wings", covered: 128 },
  vision: { id: "vision", name: "Zuno Vision", about: "The stadium's own LED board, hanging from the top", covered: 26 },
};

/** Every game gets another network than the week before, in an order of its own each season. */
export function pickNetwork(p: { seed: number; year: number; week: number; setting?: NetworkSetting }): NetworkId {
  if (p.setting && p.setting !== "auto") return p.setting;
  const n = NETWORK_IDS.length;
  // A whole round of five before any comes back, and never the same one twice in a row across two rounds.
  const order = (round: number) => NETWORK_IDS.map((id, i) => ({ id, k: hashSeed(p.seed, "network", p.year, round, i) })).sort((a, b) => a.k - b.k).map((x) => x.id);
  const round = Math.floor(p.week / n);
  const list = order(round);
  const before = round > 0 ? order(round - 1)[n - 1] : null;
  if (list[0] === before) [list[0], list[1]] = [list[1], list[0]];
  return list[((p.week % n) + n) % n];
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `t` of the way from one colour to another. */
export function blend(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
const light = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => { const u = v / 255; return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const inkOn = (bg: string) => (contrast(bg, "#0A0D12") > contrast(bg, "#FFFFFF") ? "#0A0D12" : "#FFFFFF");
/** Brighter until it reads on `bg`. */
const glowOn = (c: string, bg: string, least = 5) => { let out = c; for (let i = 0; i < 12 && contrast(out, bg) < least; i++) out = blend(out, "#FFFFFF", 0.16); return out; };

const DAYS: ReadonlySet<ThemeId> = new Set<ThemeId>(["halloween", "thanksgiving", "christmas", "stpatricks", "july4"]);
/** The season's theme, worn by a network: its own surfaces, tinted by the day. */
export function dress(t: Theme, net: NetworkId): Theme {
  if (net === "zuno") return { ...t, net };
  const day = t.id !== "regular";
  const holiday = DAYS.has(t.id);
  if (net === "prime") {
    const plate = day ? blend("#0A0F1F", holiday ? t.ink : t.plate, 0.45) : "#0A0F1F";
    const trim = glowOn(day ? t.trim : "#5FE3FF", plate, 3.6);
    return { ...t, net, shape: "bar", plate, plateInk: "#F3F7FF", plateSoft: "#AEBCD6", ink: blend(plate, "#000000", 0.5), inkText: "#F3F7FF", inkSoft: "#AEBCD6", line: blend(plate, "#000000", 0.3), lineText: "#E4ECFB", trim, trim2: day ? glowOn(t.trim2, plate, 3) : "#9C7BFF", flag: blend(plate, trim, 0.2), flagText: "#FFFFFF" };
  }
  if (net === "classic") {
    const flag = day ? (contrast(t.trim, "#FFFFFF") >= 4.5 ? t.trim : blend(t.trim, "#000000", 0.45)) : "#B3151F";
    const ink = day ? blend(t.ink, "#10183C", holiday ? 0.1 : 0.5) : "#141E55";
    const plate = day ? blend("#D3D7DE", t.trim, 0.16) : "#D3D7DE";
    return { ...t, net, shape: "bar", plate, plateInk: "#0B0E1C", plateSoft: "#363D52", ink, inkText: "#FFFFFF", inkSoft: "#D3DAF0", line: blend(ink, "#000000", 0.35), lineText: "#FFFFFF", trim: day ? glowOn(t.trim2, ink, 3.2) : "#FFC629", trim2: flag, flag, flagText: inkOn(flag) };
  }
  if (net === "one") {
    const dark = !holiday && day;
    const trim = day ? t.trim : "#FF4B33";
    const plate = dark ? blend(t.plate, "#101318", 0.4) : "#FFFFFF";
    return { ...t, net, shape: "bar", plate, plateInk: dark ? "#F6F8FA" : "#101318", plateSoft: dark ? "#B7C0C9" : "#4C5661", ink: "#101318", inkText: "#FFFFFF", inkSoft: "#B9C1CB", line: dark ? "#0B0D11" : "#EEF1F4", lineText: dark ? "#E6EAEE" : "#1C222A", trim, trim2: day ? t.trim2 : "#FFB02E", flag: trim, flagText: inkOn(trim) };
  }
  const plate = "#07090B";
  const trim = glowOn(day ? t.trim : "#FFB21A", plate, 4.6);
  return { ...t, net, shape: "bar", plate, plateInk: "#F5F1E6", plateSoft: "#B9B4A6", ink: "#020304", inkText: "#F5F1E6", inkSoft: "#B9B4A6", line: "#0D1013", lineText: trim, trim, trim2: day ? glowOn(t.trim2, plate, 3.2) : "#36D17C", flag: "#0D1013", flagText: trim };
}
