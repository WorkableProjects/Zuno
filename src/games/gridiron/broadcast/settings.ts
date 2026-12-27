/** Broadcast settings, kept on this device. */
import { NETWORK_IDS, type NetworkSetting } from "./networks/networks";
import { STATION_IDS, type StationSetting } from "./networks/stations";

export type Level = "full" | "short" | "off";
export interface BroadcastSettings {
  /** How much of the show between plays: everything, the essentials, or only the scorebug. */
  level: Level;
  /** Keep the camera on the field: no replays or cards that hold up the next call. */
  quick: boolean;
  /** Which network has the game. Its seasonal dress is not a choice. */
  network: NetworkSetting;
  /** NFL mode: the station, or whoever really has the game. */
  station: StationSetting;
  /** How the field is drawn. */
  field: "3d" | "2d";
  camera: "behind" | "sideline" | "all22";
  zoom: "standard" | "wide" | "tight";
  quality: "auto" | "high" | "medium" | "low";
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
  /** The camera while you play: right behind the passer, or the standard one further back. */
  playCam: "close" | "standard";
  /** The buttons that matter right now, along the top while you play. */
  hints: boolean;
}
export const SETTINGS_KEY = "gridiron.broadcast";
export const DEFAULT_SETTINGS: BroadcastSettings = { level: "full", quick: false, network: "auto", station: "auto", field: "3d", camera: "behind", zoom: "standard", quality: "auto", callKicks: true, callFlags: true, stars: true, tracking: true, around: "all", impact: true, control: "auto", playCam: "close", hints: true };

export function parseSettings(raw: string | null): BroadcastSettings {
  try {
    const v = JSON.parse(raw ?? "null") as (Partial<BroadcastSettings> & { v?: number }) | null;
    return {
      level: v?.level === "short" || v?.level === "off" ? v.level : "full",
      quick: v?.quick === true,
      network: v?.network && (NETWORK_IDS as string[]).includes(v.network) ? v.network : "auto",
      station: v?.station && (STATION_IDS as string[]).includes(v.station) ? v.station : "auto",
      field: v?.field === "2d" ? "2d" : "3d",
      camera: v?.camera === "sideline" || v?.camera === "all22" ? v.camera : "behind",
      zoom: v?.zoom === "wide" || v?.zoom === "tight" ? v.zoom : "standard",
      // For a short while (v 2) high was the default, so a "high" from then was not chosen by anybody.
      quality: v?.quality === "medium" || v?.quality === "low" || (v?.quality === "high" && v.v !== 2) ? v.quality : "auto",
      callKicks: v?.callKicks !== false,
      callFlags: v?.callFlags !== false,
      stars: v?.stars !== false,
      tracking: v?.tracking !== false,
      around: v?.around === "less" || v?.around === "off" ? v.around : "all",
      impact: v?.impact !== false,
      control: v?.control === "play" || v?.control === "coach" ? v.control : "auto",
      playCam: v?.playCam === "standard" ? "standard" : "close",
      hints: v?.hints !== false,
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
