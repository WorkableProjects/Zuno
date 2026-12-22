/** Broadcast settings, kept on this device. */
import { THEME_IDS, type ThemeSetting } from "./themes";

export type Level = "full" | "short" | "off";
export interface BroadcastSettings {
  /** How much of the show between plays: everything, the essentials, or only the scorebug. */
  level: Level;
  /** Keep the camera on the field: no replays or cards that hold up the next call. */
  quick: boolean;
  theme: ThemeSetting;
}
export const SETTINGS_KEY = "gridiron.broadcast";
export const DEFAULT_SETTINGS: BroadcastSettings = { level: "full", quick: false, theme: "auto" };

export function parseSettings(raw: string | null): BroadcastSettings {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<BroadcastSettings> | null;
    return {
      level: v?.level === "short" || v?.level === "off" ? v.level : "full",
      quick: v?.quick === true,
      theme: v?.theme && (THEME_IDS as string[]).includes(v.theme) ? v.theme : "auto",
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
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the choice lasts for this visit only */
  }
}
