/** Broadcast settings, kept on this device. */
import { NETWORK_IDS, type NetworkSetting } from "./networks/networks";
import { GUESTS, STATION_IDS, type StationSetting } from "./networks/stations";

export type Level = "full" | "short" | "off";
export interface BroadcastSettings {
  /** How much of the show between plays: everything, the essentials, or only the scorebug. */
  level: Level;
  /** Keep the camera on the field: no replays or cards that hold up the next call. */
  quick: boolean;
  /** Channels with a booth of their own: whether anybody talks (only when asked to), and whether the voices have the right of way over the effects. */
  commentary: boolean; booth: "both" | "voices";
  /** Which network has the game. Its seasonal dress is not a choice. */
  network: NetworkSetting;
  /** NFL mode: the station, or whoever really has the game. */
  station: StationSetting;
  /** How the field is drawn. */
  field: "3d" | "2d";
  camera: "behind" | "sideline" | "all22";
  zoom: "standard" | "wide" | "tight";
  /** Whether the coach is asked about these, or the staff takes care of them. */
  callKicks: boolean;
  callFlags: boolean;
  /** Rings and badges for players with abilities. */
  stars: boolean;
  /** Speed trails, tags and measured numbers on replays. */
  tracking: boolean;
  /** Pop-ups from the rest of the league between plays: all of them, a few, or none. */
  around: "all" | "less" | "off";
  /** Big hits: the clock catches, the camera is knocked and the picture flashes. */
  impact: boolean;
  /** Who moves the players: you, on a PS5 controller, or your team, with you as the coach. `auto` plays when a controller is connected. */
  control: "auto" | "play" | "coach";
  /** How hard the games you coach or play yourself are: as the league is set, or `HARDER` times that. */
  difficulty: "regular" | "hard";
  /** Which side of the ball is yours in a franchise game, and what happens to the rest of it. */
  part: "both" | "offense" | "defense"; rest: "ahead" | "watch";
  /** The camera while you play: right behind the passer, or the standard one further back. */
  playCam: "close" | "standard";
  /** The buttons that matter right now, along the top while you play. */
  hints: boolean;
  /** Kicking: a meter each for accuracy and power, or one bar for both. */
  kickMeter: "multi" | "classic";
}
export const SETTINGS_KEY = "gridiron.broadcast";
export const DEFAULT_SETTINGS: BroadcastSettings = { level: "full", commentary: false, booth: "both", difficulty: "regular", kickMeter: "multi", quick: false, network: "auto", station: "auto", field: "3d", camera: "behind", zoom: "standard", callKicks: true, callFlags: true, stars: true, tracking: true, around: "all", impact: true, control: "auto", part: "both", rest: "ahead", playCam: "close", hints: true };

export function parseSettings(raw: string | null): BroadcastSettings {
  try {
    const v = JSON.parse(raw ?? "null") as (Partial<BroadcastSettings> & { v?: number }) | null;
    return {
      level: v?.level === "short" || v?.level === "off" ? v.level : "full",
      quick: v?.quick === true,
      difficulty: v?.difficulty === "hard" ? "hard" : "regular",
      commentary: v?.commentary === true,
      booth: v?.booth === "voices" ? "voices" : "both",
      network: v?.network && ([...NETWORK_IDS, ...GUESTS] as string[]).includes(v.network) ? v.network : "auto",
      station: v?.station && (STATION_IDS as string[]).includes(v.station) ? v.station : "auto",
      field: v?.field === "2d" ? "2d" : "3d",
      camera: v?.camera === "sideline" || v?.camera === "all22" ? v.camera : "behind",
      zoom: v?.zoom === "wide" || v?.zoom === "tight" ? v.zoom : "standard",
      callKicks: v?.callKicks !== false,
      callFlags: v?.callFlags !== false,
      stars: v?.stars !== false,
      tracking: v?.tracking !== false,
      around: v?.around === "less" || v?.around === "off" ? v.around : "all",
      impact: v?.impact !== false,
      control: v?.control === "play" || v?.control === "coach" ? v.control : "auto",
      part: v?.part === "offense" || v?.part === "defense" ? v.part : "both",
      rest: v?.rest === "watch" ? "watch" : "ahead",
      playCam: v?.playCam === "standard" ? "standard" : "close",
      hints: v?.hints !== false,
      kickMeter: v?.kickMeter === "classic" ? "classic" : "multi",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function loadSettings(): BroadcastSettings {
  try {
    return parseSettings(window.localStorage.getItem(SETTINGS_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveSettings(s: BroadcastSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, v: 3 }));
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}
