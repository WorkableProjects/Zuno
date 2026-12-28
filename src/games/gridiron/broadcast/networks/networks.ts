/**
 * The networks that carry the games. Each one is a package of its own: another kind of scorebug, other type, other ways of
 * moving, covering the picture and celebrating. The season (a holiday, a playoff round) is a layer that every network wears in
 * its own style, so ten networks and ten seasons make a hundred broadcasts. The coach may pick the network, never the season.
 */
import { hashSeed } from "../../gmRandom";
import type { Theme, ThemeId } from "../themes";

export type NetworkId = "zuno" | "prime" | "classic" | "one" | "vision" | "press" | "arcade" | "chalk" | "varsity" | "gala";
/** Or one of the three channels that carry any game there is (`GUESTS` in stations.ts). */
export type NetworkSetting = "auto" | NetworkId | "tw" | "sc" | "colossus";
export const NETWORK_IDS: NetworkId[] = ["zuno", "prime", "classic", "one", "vision", "press", "arcade", "chalk", "varsity", "gala"];
export interface Network {
  id: NetworkId;
  name: string;
  /** What the settings say about it. */
  about: string;
  /** Pixels its scorebug covers at the bottom of the picture. */
  covered: number;
  /** Its scorebug hangs at the top, and moves down when the controls open. */
  top?: boolean;
}
export const NETWORKS: Record<NetworkId, Network> = {
  zuno: { id: "zuno", name: "Zuno Sports", about: "The big leaning bar, low and centred", covered: 122 },
  prime: { id: "prime", name: "Zuno Prime", about: "A glass ribbon across the whole picture, lit by the drive", covered: 104 },
  classic: { id: "classic", name: "Zuno Classic", about: "Chunky, beveled and loud, up in the corner", covered: 26, top: true },
  one: { id: "one", name: "Zuno One", about: "A round clock with folding wings", covered: 128 },
  vision: { id: "vision", name: "Zuno Vision", about: "The stadium's own LED board, hanging from the top", covered: 26, top: true },
  press: { id: "press", name: "Zuno Press", about: "A newspaper with ink still wet, and an extra edition for every touchdown", covered: 128 },
  arcade: { id: "arcade", name: "Zuno Arcade", about: "Two players, one timer, hearts for timeouts. Insert coin", covered: 26, top: true },
  chalk: { id: "chalk", name: "Zuno Chalk", about: "The coach's own blackboard, drawn by hand as it happens", covered: 132 },
  varsity: { id: "varsity", name: "Zuno Varsity", about: "Felt pennants, stitched letters and a leather ball", covered: 136 },
  gala: { id: "gala", name: "Zuno Gala", about: "Black tie: gold lines, fans of light and a curtain", covered: 132 },
};

/** Every game gets another network than the week before, in an order of its own each season. */
export function pickNetwork(p: { seed: number; year: number; week: number; setting?: NetworkSetting }): NetworkId {
  if (p.setting && (NETWORK_IDS as string[]).includes(p.setting)) return p.setting as NetworkId;
  const n = NETWORK_IDS.length;
  // A whole round of ten before any comes back, and never the same one twice in a row across two rounds.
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

/** The season's two colours for a dark ground, the one that already reads first: gold before a red bleached to pink. */
const pair = (t: Theme, bg: string, least: number): [string, string] => {
  const list = [t.trim, t.trim2].sort((a, b) => Number(contrast(b, bg) >= least) - Number(contrast(a, bg) >= least));
  return [glowOn(list[0], bg, least), glowOn(list[1], bg, 3)];
};

const DAYS: ReadonlySet<ThemeId> = new Set<ThemeId>(["halloween", "thanksgiving", "christmas", "stpatricks", "july4"]);
/** The season's theme, worn by a network: its own surfaces, tinted by the day. */
export function dress(t: Theme, net: NetworkId): Theme {
  if (net === "zuno") return { ...t, net };
  const day = t.id !== "regular";
  const holiday = DAYS.has(t.id);
  if (net === "prime") {
    const plate = day ? blend("#0A0F1F", holiday ? t.ink : t.plate, 0.45) : "#0A0F1F";
    const [trim, trim2] = day ? pair(t, plate, 3.6) : ["#5FE3FF", "#9C7BFF"];
    return { ...t, net, shape: "bar", plate, plateInk: "#F3F7FF", plateSoft: "#AEBCD6", ink: blend(plate, "#000000", 0.5), inkText: "#F3F7FF", inkSoft: "#AEBCD6", line: blend(plate, "#000000", 0.3), lineText: "#E4ECFB", trim, trim2, flag: blend(plate, trim, 0.2), flagText: "#FFFFFF" };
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
  if (net === "press") {
    const plate = day ? blend("#F4ECDA", t.trim, 0.07) : "#F4ECDA";
    let trim = day ? t.trim : "#B3261E";
    for (let i = 0; i < 12 && contrast(trim, plate) < 4.6; i++) trim = blend(trim, "#000000", 0.14);
    return { ...t, net, shape: "bar", plate, plateInk: "#1B1714", plateSoft: "#574D42", ink: day ? blend("#1B1714", t.trim, 0.12) : "#1B1714", inkText: "#F7F0E1", inkSoft: "#CDC1AB", line: blend(plate, "#8C7B5E", 0.18), lineText: "#241E19", trim, trim2: "#8C7B5E", flag: trim, flagText: inkOn(trim) };
  }
  if (net === "arcade") {
    const plate = day ? blend("#1B1547", t.trim, holiday ? 0.24 : 0.14) : "#1B1547";
    const [trim, trim2] = day ? pair(t, plate, 5) : ["#FFE14D", "#FF6BAE"];
    return { ...t, net, shape: "bar", plate, plateInk: "#FFFFFF", plateSoft: "#CFC8F2", ink: blend(plate, "#000000", 0.55), inkText: "#FFFFFF", inkSoft: "#CFC8F2", line: blend(plate, "#000000", 0.3), lineText: "#FFFFFF", trim, trim2, flag: trim, flagText: inkOn(trim) };
  }
  if (net === "chalk") {
    const plate = day ? blend(blend("#25423A", t.ink, 0.4), t.trim, 0.1) : "#25423A";
    const [trim, trim2] = day ? pair(t, plate, 5) : ["#FFE27A", "#9AD8FF"];
    return { ...t, net, shape: "bar", plate, plateInk: "#F6F4EA", plateSoft: "#D2D9D0", ink: blend(plate, "#000000", 0.35), inkText: "#F6F4EA", inkSoft: "#D2D9D0", line: blend(plate, "#000000", 0.2), lineText: "#F6F4EA", trim, trim2, flag: trim, flagText: inkOn(trim) };
  }
  if (net === "varsity") {
    let ink = day ? blend(t.trim, "#0C1222", 0.55) : "#1D2A4D";
    for (let i = 0; i < 10 && contrast(ink, "#FFF9EA") < 8; i++) ink = blend(ink, "#000000", 0.16);
    const [trim, trim2] = day ? pair(t, ink, 3.4) : ["#E5AE2B", "#B5402F"];
    return { ...t, net, shape: "bar", plate: "#F1E8D2", plateInk: "#1C1A17", plateSoft: "#514A3E", ink, inkText: "#FFF9EA", inkSoft: "#DDD3BD", line: blend(ink, "#000000", 0.25), lineText: "#FFF9EA", trim, trim2, flag: trim, flagText: inkOn(trim) };
  }
  if (net === "gala") {
    const plate = day ? blend("#100E0C", t.trim, 0.12) : "#100E0C";
    const trim = glowOn(day ? blend("#E6C274", pair(t, plate, 4)[0], holiday ? 0.34 : 0.26) : "#E6C274", plate, 6);
    return { ...t, net, shape: "bar", plate, plateInk: "#F8F1E1", plateSoft: "#C9BDA3", ink: blend(plate, "#000000", 0.5), inkText: "#F8F1E1", inkSoft: "#C9BDA3", line: blend(plate, "#FFFFFF", 0.06), lineText: "#F8F1E1", trim, trim2: "#F7E8C2", flag: trim, flagText: inkOn(trim) };
  }
  const plate = "#07090B";
  const [trim, trim2] = day ? pair(t, plate, 4.6) : ["#FFB21A", "#36D17C"];
  return { ...t, net, shape: "bar", plate, plateInk: "#F5F1E6", plateSoft: "#B9B4A6", ink: "#020304", inkText: "#F5F1E6", inkSoft: "#B9B4A6", line: "#0D1013", lineText: trim, trim, trim2, flag: "#0D1013", flagText: trim };
}
