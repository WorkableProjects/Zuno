/** What the league calls its conferences and its last game. One career is on screen at a time, and it says which league it is. */
export type LeagueMode = "nfl" | undefined;
const CONFS: Record<"zuno" | "nfl", readonly [string, string]> = { zuno: ["American Conference", "National Conference"], nfl: ["AFC", "NFC"] };
export const bowlOf = (c: { mode?: LeagueMode }): string => (c.mode === "nfl" ? "Super Bowl" : "Zuno Bowl");
/** Either name of the big game, as it stands in saved trophies and goals. */
export const BIG_GAME = /(Zuno|Super) Bowl/;
export let CONF_NAMES: readonly [string, string] = CONFS.zuno;
export let BOWL = "Zuno Bowl";
/** Called whenever a career comes on screen. Everything that prints these names reads them afresh. */
export function speak(mode: LeagueMode) {
  CONF_NAMES = CONFS[mode ?? "zuno"];
  BOWL = bowlOf({ mode });
}
