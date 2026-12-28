/**
 * Who carries a real NFL game (NFL mode only). A station has its own scorebug and colours. Everything around it (cards, wipes,
 * replays, music) is the show of one of this game's own networks, worn in the station's colours.
 */
import { hashSeed } from "../../gmRandom";
import type { Slot } from "../../gmSun";
import type { ScheduledGame } from "../../gmTypes";
import type { Theme, ThemeId } from "../themes";
import { blend, contrast, type NetworkId } from "./networks";

export type Station = "d3" | "cbs" | "fox" | "nbc" | "tnf" | "espn" | "nfln" | "netflix" | "yt" | "tw" | "sc" | "colossus" | "hs" | "college";
export type StationSetting = "auto" | Station;
/** The ones an NFL game can be on. High school and college have a show each, and it is never a choice. */
export const STATION_IDS: Station[] = ["d3", "cbs", "fox", "nbc", "tnf", "espn", "nfln", "netflix", "yt", "tw", "sc", "colossus"];
/** The ones that are not tied to a league: any game can be on them. */
export const GUESTS: Station[] = ["tw", "sc", "colossus"];
interface Look { name: string; about: string; /** The show it borrows. */ skin: NetworkId; covered: number; plate: string; ink: string; trim: string; trim2: string; /** It hangs at the top. */ top?: boolean }
export const STATIONS: Record<Station, Look> = {
  d3: { name: "3D", about: "Metal, depth and letters that stand around you. No real station has it", skin: "prime", covered: 132, plate: "#E3E7EB", ink: "#0B0E11", trim: "#A9F3FF", trim2: "#FFFFFF" },
  cbs: { name: "CBS", about: "Two team blocks either side of a navy clock", skin: "prime", covered: 108, plate: "#0A1E4A", ink: "#040B1E", trim: "#5FA8FF", trim2: "#FFFFFF" },
  fox: { name: "Fox", about: "No box at all: big logos and big numbers over the grass", skin: "prime", covered: 122, plate: "#12233B", ink: "#081223", trim: "#FFC93C", trim2: "#58A6FF" },
  nbc: { name: "NBC", about: "Brushed metal wings on a round clock", skin: "prime", covered: 118, plate: "#1A1F26", ink: "#0A0D11", trim: "#F2C14E", trim2: "#C9D3DE" },
  tnf: { name: "Prime Video", about: "Slanted plates around the Thursday night clock", skin: "prime", covered: 106, plate: "#101B2E", ink: "#070D18", trim: "#37C7FF", trim2: "#EAF4FF" },
  espn: { name: "ESPN", about: "One long black strip, lit along the bottom", skin: "prime", covered: 96, plate: "#121314", ink: "#060606", trim: "#FF4438", trim2: "#FFFFFF" },
  nfln: { name: "NFL Network", about: "Flat colour from end to end, down in the last block", skin: "prime", covered: 94, plate: "#0B1B36", ink: "#050D1C", trim: "#FFFFFF", trim2: "#E0314B" },
  netflix: { name: "Netflix", about: "A bridge over the field, with the play clock at its crown", skin: "prime", covered: 128, plate: "#1A1416", ink: "#0A0607", trim: "#FF3B46", trim2: "#FFFFFF" },
  yt: { name: "YouTube", about: "A white strip over a black one", skin: "one", covered: 118, plate: "#FFFFFF", ink: "#0F0F0F", trim: "#FF0033", trim2: "#101318" },
  tw: { name: "Twitch", about: "A live stream: hype that boils over, two people talking and a meter that moves with them", skin: "prime", covered: 26, plate: "#18181B", ink: "#0E0E10", trim: "#00F593", trim2: "#BF94FF", top: true },
  sc: { name: "SportsCenter", about: "The studio desk: brushed metal from edge to edge, placards that turn and a rail under them", skin: "prime", covered: 118, plate: "#2B303A", ink: "#0D0F14", trim: "#FF5A6E", trim2: "#D4D8DF" },
  colossus: { name: "Colossus", about: "Two giants of stone hold up the score, and the fire between them is the game", skin: "prime", covered: 172, plate: "#2A211A", ink: "#120D09", trim: "#FFA23A", trim2: "#F2DEB4" },
  hs: { name: "Channel 8", about: "The hometown's own channel: a painted board, amber bulbs and one camera on a ladder", skin: "prime", covered: 112, plate: "#14231B", ink: "#0A120E", trim: "#FFB22E", trim2: "#F3EBD6" },
  college: { name: "Zuno Saturday", about: "Navy and gold, the band behind it, and forty thousand people holding up cards", skin: "prime", covered: 126, plate: "#101B3C", ink: "#080E22", trim: "#E9B949", trim2: "#F6F0E0" },
};

/** Where the game would really be shown. The visitors' conference decides Sunday afternoon; the rest is by the day and the hour. */
export function pickStation(p: { seed: number; year: number; game: Pick<ScheduledGame, "week" | "round" | "id">; slot: Slot; awayConf: 0 | 1; theme: ThemeId; setting?: StationSetting }): Station {
  if (p.setting && p.setting !== "auto") return p.setting;
  const roll = hashSeed(p.seed, "station", p.year, p.game.id) % 100;
  // The Super Bowl goes round four of them: CBS had 2023's season, then Fox, NBC and ESPN.
  if (p.game.round === "BOWL") return (["cbs", "fox", "nbc", "espn"] as const)[(((p.year - 2023) % 4) + 4) % 4];
  if (p.game.round === "CONF") return p.awayConf === 0 ? "cbs" : "fox";
  if (p.game.round) return p.slot === "night" ? (roll < 50 ? "nbc" : roll < 80 ? "espn" : "tnf") : p.awayConf === 0 ? "cbs" : "fox";
  if (p.theme === "christmas") return roll < 70 ? "netflix" : "nbc";
  if (p.theme === "thanksgiving") return p.slot === "night" || p.slot === "evening" ? "nbc" : p.awayConf === 0 ? "cbs" : "fox";
  if (p.slot === "night") return p.game.week === 1 && roll < 20 ? "yt" : roll < 38 ? "nbc" : roll < 70 ? "espn" : "tnf";
  if (p.slot === "evening") return roll < 60 ? "nfln" : "yt";
  if (p.slot === "early" && roll < 9) return "nfln";
  return p.awayConf === 0 ? "cbs" : "fox";
}

const inkOn = (bg: string) => (contrast(bg, "#0A0D12") > contrast(bg, "#FFFFFF") ? "#0A0D12" : "#FFFFFF");
/** The borrowed show in the station's colours. A holiday or a playoff round keeps its own, over the station's plate. */
export function tune(t: Theme, tv: Station): Theme {
  const l = STATIONS[tv];
  if (t.id !== "regular") return { ...t, tv };
  const dark = contrast(l.plate, "#FFFFFF") > 4.5, plateInk = dark ? "#FFFFFF" : "#0F0F0F";
  return { ...t, tv, plate: l.plate, plateInk, plateSoft: blend(plateInk, l.plate, 0.28), ink: l.ink, inkText: "#FFFFFF", inkSoft: "#C3CAD4", line: dark ? blend(l.plate, "#000000", 0.3) : "#ECEFF2", lineText: plateInk, trim: l.trim, trim2: l.trim2, flag: l.trim, flagText: inkOn(l.trim) };
}
/** The mark of a playoff round, from the league's own set. */
export const roundMark = (id: ThemeId, conf: 0 | 1): string | null => {
  const file = id === "bowl" ? "bowl" : id === "conference" ? (conf ? "nfc" : "afc") : id === "divisional" || id === "wildcard" ? "playoffs" : null;
  return file && `${import.meta.env?.BASE_URL ?? "/"}nfl/${file}.webp`;
};
