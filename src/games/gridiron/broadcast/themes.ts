/**
 * Broadcast packages. A theme changes colour, trim, wipes, sound and the marks on the field, never where
 * information sits. Dates are real: the season opens on the Thursday after Labor Day and the rest follows.
 */
import { BOWL, LEVEL } from "../gmWords";
import { dayAt, dayOf } from "../gmSky";
import type { ScheduledGame, Weather } from "../gmTypes";
import { CONF_NAMES } from "../gmLeague";
import { clamp, hashSeed } from "../gmRandom";
import type { StingSpec } from "../gmSfx";
import { dress, type NetworkId } from "./networks/networks";
import { STATIONS, tune, type Station } from "./networks/stations";

export type ThemeId = "regular" | "halloween" | "thanksgiving" | "christmas" | "stpatricks" | "july4" | "wildcard" | "divisional" | "conference" | "bowl";
export type ThemeSetting = "auto" | ThemeId;
export const THEME_IDS: ThemeId[] = ["regular", "halloween", "thanksgiving", "christmas", "stpatricks", "july4", "wildcard", "divisional", "conference", "bowl"];
/** Packages for a day of the year, which dress everything down to the timeouts. */
export const HOLIDAYS: ReadonlySet<ThemeId> = new Set<ThemeId>(["halloween", "thanksgiving", "christmas", "stpatricks", "july4"]);
/** What a holiday says when the broadcast opens. */
export const GREETING: Partial<Record<ThemeId, [string, string]>> = {
  halloween: ["Halloween", "Costumes in the stands and nothing friendly on the field."], thanksgiving: ["Happy Thanksgiving", "Football first. Then dinner."], christmas: ["Merry Christmas", "One present each, and somebody goes home without it."],
  stpatricks: ["Happy St. Patrick's Day", "Everybody is a little bit green tonight."], july4: ["Happy Fourth of July", "Football, and then the fireworks. Or during."],
};
export type WipeKind = "fireworks" | "yards" | "fog" | "leaves" | "frost" | "clover" | "shards" | "metal" | "foil";
export type Conf = 0 | 1;

export interface Theme {
  id: ThemeId;
  /** The network it is dressed for. */
  net: NetworkId;
  /** Which conference a championship is for. */
  conf?: Conf;
  /** NFL mode: the station that carries the game, over the show of `net`. */
  tv?: Station;
  name: string;
  /** Scorebug body and show boards. */
  plate: string;
  plateInk: string;
  plateSoft: string;
  /** Clock and down plates. */
  ink: string;
  inkText: string;
  inkSoft: string;
  /** The thin line under the bar. */
  line: string;
  lineText: string;
  /** Package colours. `trim` never carries text; `flag` is a slab for text in `flagText`. */
  trim: string;
  trim2: string;
  flag: string;
  flagText: string;
  wipe: WipeKind;
  shape: "bar" | "bowl";
  sting: StingSpec;
}

const BASE = { plate: "#E6E7E3", plateInk: "#0C0F0D", plateSoft: "#4A504C", ink: "#0C0F0D", inkText: "#F4F5F1", inkSoft: "#AEB4AF", line: "#D3D5CF", lineText: "#1D221F", shape: "bar" as const };
const DARK = { plate: "#1A1E1C", plateInk: "#F2F4F1", plateSoft: "#AEB5B0", ink: "#050706", inkText: "#F4F5F1", inkSoft: "#A5ACA8", line: "#0F1211", lineText: "#D5D9D5", shape: "bar" as const };

const THEMES: Record<ThemeId, Omit<Theme, "net">> = {
  regular: { ...BASE, id: "regular", name: "Regular season", trim: "#0C0F0D", trim2: "#A9ADA6", flag: "#0C0F0D", flagText: "#F4F5F1", wipe: "yards", sting: { voice: "brass", root: 196, notes: [[0, 0, 0.16], [7, 0.16, 0.16], [12, 0.32, 0.5]] } },
  halloween: { ...DARK, id: "halloween", name: "Halloween", plate: "#1B1512", plateInk: "#F6EDE6", plateSoft: "#C9B5A6", ink: "#0A0706", line: "#0F0B09", lineText: "#E7D3C4", trim: "#E2600F", trim2: "#5B2A12", flag: "#E2600F", flagText: "#140A05", wipe: "fog", sting: { voice: "organ", root: 146.8, notes: [[0, 0, 0.3], [6, 0.22, 0.3], [3, 0.44, 0.7], [-1, 0.44, 0.7]] } },
  thanksgiving: { ...BASE, id: "thanksgiving", name: "Thanksgiving", plate: "#EDE4D0", plateInk: "#26180D", plateSoft: "#5F4B38", ink: "#2A1A10", inkText: "#F8EFDF", inkSoft: "#D3BFA2", line: "#DCCBA8", lineText: "#2C1C10", trim: "#B4622D", trim2: "#D9A441", flag: "#8E4720", flagText: "#FDF4E3", wipe: "leaves", sting: { voice: "brass", root: 174.6, notes: [[0, 0, 0.2], [4, 0.18, 0.2], [7, 0.36, 0.2], [12, 0.54, 0.6], [4, 0.54, 0.6]] } },
  christmas: { ...BASE, id: "christmas", name: "Christmas", plate: "#ECEFEA", plateInk: "#10251B", plateSoft: "#46564D", ink: "#12382A", inkText: "#F5F8F4", inkSoft: "#BBD0C4", line: "#0F2E22", lineText: "#E3EEE7", trim: "#A5202B", trim2: "#E9D9A6", flag: "#A5202B", flagText: "#FFF6F1", wipe: "frost", sting: { voice: "bell", root: 523.3, notes: [[4, 0, 0.4], [4, 0.18, 0.4], [4, 0.36, 0.5], [7, 0.62, 0.4], [0, 0.8, 0.9]] } },
  stpatricks: { ...BASE, id: "stpatricks", name: "St. Patrick's Day", plate: "#E9EDE2", plateInk: "#0C2114", plateSoft: "#44564A", ink: "#0B3B22", inkText: "#F4F8F0", inkSoft: "#B4D0BE", line: "#D5DDC9", lineText: "#12301F", trim: "#1E8A45", trim2: "#B08D3C", flag: "#137038", flagText: "#F6FBF2", wipe: "clover", sting: { voice: "strings", root: 293.7, notes: [[0, 0, 0.14], [2, 0.12, 0.14], [4, 0.24, 0.14], [7, 0.36, 0.14], [9, 0.48, 0.14], [12, 0.6, 0.5]] } },
  july4: { ...BASE, id: "july4", name: "4th of July", plate: "#EEF0F4", plateInk: "#0E1A38", plateSoft: "#45506E", ink: "#101F4A", inkText: "#F5F7FC", inkSoft: "#BAC5E6", line: "#0C1838", lineText: "#E3E8F6", trim: "#C4232F", trim2: "#2B4FB5", flag: "#B3202E", flagText: "#FFF6F1", wipe: "fireworks", sting: { voice: "brass", root: 233.1, notes: [[0, 0, 0.16], [0, 0.18, 0.1], [4, 0.3, 0.16], [7, 0.46, 0.2], [12, 0.66, 0.7], [4, 0.66, 0.7]] } },
  wildcard: { ...DARK, id: "wildcard", name: "Wild Card", trim: "#D7DBD6", trim2: "#5C635F", flag: "#E6E7E3", flagText: "#0C0F0D", wipe: "shards", sting: { voice: "brass", root: 164.8, notes: [[0, 0, 0.14], [0, 0.16, 0.14], [7, 0.32, 0.2], [10, 0.52, 0.6]] } },
  divisional: { ...DARK, id: "divisional", name: "Divisional", plate: "#1B2027", plateInk: "#F1F4F6", plateSoft: "#AFB7C0", ink: "#07090C", line: "#101419", lineText: "#D4DAE0", trim: "#C9CFD6", trim2: "#4D5966", flag: "#C9CFD6", flagText: "#0C1015", wipe: "shards", sting: { voice: "brass", root: 164.8, notes: [[0, 0, 0.14], [3, 0.16, 0.14], [7, 0.32, 0.2], [12, 0.52, 0.7], [3, 0.52, 0.7]] } },
  conference: { ...DARK, id: "conference", name: "Conference championship", trim: "#D8A07C", trim2: "#7A3F26", flag: "#8A4527", flagText: "#FFF5EE", wipe: "metal", sting: { voice: "brass", root: 146.8, notes: [[0, 0, 0.3], [7, 0.26, 0.3], [12, 0.52, 0.3], [16, 0.78, 0.9], [7, 0.78, 0.9]] } },
  bowl: { ...DARK, id: "bowl", get name() { return BOWL; }, plate: "#15130D", plateInk: "#F8F1DC", plateSoft: "#CDBF98", ink: "#080704", inkText: "#FBF4DF", inkSoft: "#CDBF98", line: "#0D0B06", lineText: "#EADDB8", trim: "#D9B65B", trim2: "#7D6221", flag: "#D9B65B", flagText: "#17120A", wipe: "foil", shape: "bowl", sting: { voice: "brass", root: 130.8, notes: [[0, 0, 0.36], [7, 0.3, 0.36], [12, 0.6, 0.36], [16, 0.9, 0.3], [19, 1.15, 1.3], [12, 1.15, 1.3], [7, 1.15, 1.3]] } },
};

/** The conference games are cast in the conference's own metal: copper for the American side, blued steel for the National. */
const CONF_TINT: Record<Conf, Partial<Theme>> = {
  0: { get name() { return `${CONF_NAMES[0]} championship`; }, plate: "#2A1A13", plateInk: "#FBEDE4", plateSoft: "#D5B6A3", ink: "#120A07", line: "#1A100B", lineText: "#EBD3C5", trim: "#D8A07C", trim2: "#7A3F26", flag: "#8A4527", flagText: "#FFF5EE" },
  1: { get name() { return `${CONF_NAMES[1]} championship`; }, plate: "#15222B", plateInk: "#EAF3F8", plateSoft: "#A9C0CD", ink: "#080F14", line: "#0D171E", lineText: "#CFE0EA", trim: "#9CC0D3", trim2: "#33596E", flag: "#2C5F78", flagText: "#F2FAFE" },
};

const worn = new Map<string, Theme>();
export function getTheme(id: ThemeId, conf: Conf = 0, network: NetworkId = "zuno", tv?: Station): Theme {
  const net = tv ? STATIONS[tv].skin : network, key = `${BOWL}${id}${conf}${net}${tv ?? ""}`;
  let t = worn.get(key);
  if (!t) {
    t = dress({ net, ...(id === "conference" ? { ...THEMES.conference, ...CONF_TINT[conf] } : THEMES[id]) }, net);
    if (tv) t = { ...tune(t, tv), conf };
    // Names change with the league, so a look is only kept for the league it was made for.
    worn.set(key, t);
  }
  return t;
}
/** What the settings list calls a package. */
export const themeName = (id: ThemeId) => THEMES[id].name;

// ---------------------------------------------------------------------------
// Calendar. All dates are plain UTC midnights, so no time zone can move a holiday.

const DAY = 86400000;
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const plus = (d: Date, days: number) => new Date(d.getTime() + days * DAY);
/** First `weekday` (0 = Sunday) on or after the date. */
const onOrAfter = (d: Date, weekday: number) => plus(d, (weekday - d.getUTCDay() + 7) % 7);

export const laborDay = (year: number) => onOrAfter(utc(year, 9, 1), 1);
export const thanksgiving = (year: number) => plus(onOrAfter(utc(year, 11, 1), 4), 21);
/** The Thursday that opens a week of the season. Week 1 is kickoff night, the Thursday after Labor Day; week 22 is the Zuno Bowl. */
export const gameDate = (year: number, week: number): Date => plus(laborDay(year), 3 + (week - 1) * 7);
/** True when a week (Thursday to Wednesday) contains the date. */
export function weekHas(year: number, week: number, date: Date): boolean {
  const from = gameDate(year, week).getTime();
  return date.getTime() >= from && date.getTime() < from + 7 * DAY;
}
/** The day shown on screen: Sunday, or the holiday itself for Thanksgiving and Christmas. */
export function airDate(year: number, week: number): Date {
  for (const d of [thanksgiving(year), utc(year, 12, 25)]) if (weekHas(year, week, d)) return d;
  return plus(gameDate(year, week), 3);
}
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dateText = (d: Date) => `${DOW[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;

export interface ThemePick {
  year: number;
  week: number;
  round?: ScheduledGame["round"];
  conf?: Conf;
  setting?: ThemeSetting;
  net?: NetworkId;
  tv?: Station;
  /** The device's own date, for St. Patrick's Day and the 4th of July, which fall outside the season. */
  today?: Date;
}
export function pickThemeId({ year, week, round, setting = "auto", today }: ThemePick): ThemeId {
  if (setting !== "auto") return setting;
  // The Zuno Bowl is never dressed as anything else.
  if (round === "BOWL") return "bowl";
  if (today && today.getMonth() === 2 && today.getDate() === 17) return "stpatricks";
  if (today && today.getMonth() === 6 && today.getDate() === 4) return "july4";
  if (round === "CONF") return "conference";
  if (round === "DIV") return "divisional";
  if (round === "WC") return "wildcard";
  if (weekHas(year, week, utc(year, 10, 31))) return "halloween";
  if (weekHas(year, week, thanksgiving(year))) return "thanksgiving";
  if (weekHas(year, week, utc(year, 12, 25))) return "christmas";
  return "regular";
}
export const themeFor = (p: ThemePick): Theme => getTheme(pickThemeId(p), p.conf ?? 0, p.net, p.tv);

export const roundName = (g: Pick<ScheduledGame, "round" | "week" | "special">, conf: Conf = 0): string =>
  g.special ?? (LEVEL !== "pro" && g.round ? (g.round === "BOWL" ? BOWL : g.round === "CONF" ? "Semifinal" : g.round === "DIV" ? "Quarterfinal" : "First round") :
  g.round === "BOWL" ? BOWL : g.round === "CONF" ? `${CONF_NAMES[conf]} championship` : g.round === "DIV" ? "Divisional round" : g.round === "WC" ? "Wild Card round" : `Week ${g.week}`);

// ---------------------------------------------------------------------------
// Weather. The engine knows the kind of weather; the reading that goes with it is fixed by the game's seed.

export interface Conditions {
  kind: Weather;
  /** "Rain, 52°" */
  text: string;
  temp: number | null;
  wind: { mph: number; deg: number } | null;
}
/** `minutes`: how much football has been played, since the weather moves through its levels during a game. */
export function conditions(kind: Weather, seed: number, week: number, minutes = 0): Conditions {
  if (kind === "Dome") return { kind, text: "Indoors", temp: null, wind: null };
  const roll = (tag: string) => hashSeed(seed, tag, week) / 4294967296;
  const base = week >= 19 ? 34 : 74 - Math.min(18, week) * 2;
  let temp = Math.round(kind === "Snow" ? 19 + roll("temp") * 12 : kind === "Rain" ? Math.max(38, base - 6) + roll("temp") * 10 : base - 6 + roll("temp") * 14);
  const day = dayOf(kind, seed, week);
  if (day.kind === "heat") temp = 88 + Math.round(roll("temp") * 9);
  if (day.kind === "cold") temp = 14 + Math.round(roll("temp") * 14);
  if (day.kind === "blizzard") temp = 8 + Math.round(roll("temp") * 10);
  const now = dayAt(day, seed, week, minutes), blow = kind === "Wind" ? 1 + clamp((now.gust - day.gust) * 0.9, -0.5, 0.6) : 1 + (now.gust - day.gust) * 0.8;
  const mph = Math.max(1, Math.round((kind === "Wind" ? 6 + roll("mph") * 4 : 1 + roll("mph") * 4) * blow));
  const label = kind === "Wind" ? `${now.kind === "gale" ? "Gusty" : "Wind"} ${mph} mph` : now.label.replace("Clear and cold", "Clear");
  return { kind, text: `${label}, ${temp}°`, temp, wind: { mph, deg: Math.round(roll("deg") * 359) } };
}

// ---------------------------------------------------------------------------
// The field

export interface FieldMarks {
  theme: ThemeId;
  /** What is painted at midfield: the home club's own mark, or the package's. */
  midfield: "home" | "bowl" | "conference" | "round";
  /** A small painted ornament beside the 25-yard numbers, or none. */
  ornament: "none" | "pumpkin" | "leaf" | "snowflake" | "clover" | "firework" | "star" | "trophy";
  /** Words along the sideline borders, or null for none. */
  borderText: string | null;
  /** Paint. `paint` is safe on turf #2F6B3A and #2A6134; `edge` outlines it. */
  paint: string;
  edge: string;
  /** Trim lines around both end zones. */
  endZoneTrim: string;
  numbers: string;
  numbersEdge: string;
  scrimmage: string;
  lineToGain: string;
  /** Down and distance painted beside the ball. */
  downPlate: string;
  downText: string;
}
/** Paint for the 3D field. The line to gain is the same yellow in every package. */
export function fieldMarks(t: Theme): FieldMarks {
  const ornament = ({ regular: "none", halloween: "pumpkin", thanksgiving: "leaf", christmas: "snowflake", stpatricks: "clover", july4: "firework", wildcard: "star", divisional: "star", conference: "star", bowl: "trophy" } as const)[t.id];
  const paint = ({ regular: "#F4F5F1", halloween: "#FF9A4D", thanksgiving: "#F2CF86", christmas: "#FFFFFF", stpatricks: "#D9F2C4", july4: "#FFFFFF", wildcard: "#E6E7E3", divisional: "#DDE3EA", conference: "", bowl: "#F2D584" } as const)[t.id] || (t.trim2 === "#33596E" ? "#C6E2F0" : "#F1C3A4");
  return {
    theme: t.id,
    midfield: t.id === "bowl" ? "bowl" : t.id === "conference" ? "conference" : t.id === "wildcard" || t.id === "divisional" ? "round" : "home",
    ornament,
    borderText: t.id === "regular" ? null : t.name,
    paint,
    edge: t.id === "regular" ? "#0C0F0D" : t.trim2,
    endZoneTrim: t.id === "regular" ? "#F4F5F1" : paint,
    numbers: "#F4F5F1",
    numbersEdge: t.id === "regular" ? "#1D3F25" : t.trim2,
    scrimmage: "#5096FF",
    lineToGain: "#FAD63C",
    downPlate: t.ink,
    downText: t.inkText,
  };
}
/** Whose show is on: a station of NFL mode, or one of the game's own networks. */
export const showOf = (t: Theme): NetworkId | Station => t.tv ?? t.net;
