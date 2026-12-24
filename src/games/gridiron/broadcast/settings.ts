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
}
export const SETTINGS_KEY = "gridiron.broadcast";
export const DEFAULT_SETTINGS: BroadcastSettings = { level: "full", quick: false, network: "auto", station: "auto", field: "3d", camera: "behind", zoom: "standard", quality: "high", callKicks: true, callFlags: true, stars: true, tracking: true };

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
      // High unless somebody chose otherwise. Files from before that carry the old default, automatic, which nobody chose.
      quality: v?.quality === "medium" || v?.quality === "low" || (v?.quality === "auto" && (v.v ?? 1) >= 2) ? v.quality : "high",
      callKicks: v?.callKicks !== false,
      callFlags: v?.callFlags !== false,
      stars: v?.stars !== false,
      tracking: v?.tracking !== false,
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
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, v: 2 }));
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}
