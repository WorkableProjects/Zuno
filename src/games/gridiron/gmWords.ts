/** What the league calls its conferences and its last game. One career is on screen at a time, and it says which league it is. */
export type LeagueMode = "nfl" | undefined;
/** A school league a coach can work in. Left out, the career is in the pros. */
export type SchoolLevel = "hs" | "college";
export type Level = SchoolLevel | "pro";
const CONFS: Record<"zuno" | "nfl" | "hs", readonly [string, string]> = { zuno: ["American Conference", "National Conference"], nfl: ["AFC", "NFC"], hs: ["North Region", "South Region"] };
const DIVS = ["East", "North", "South", "West"] as const, DISTRICTS = ["District 1", "District 2", "District 3", "District 4"] as const;
export const bowlOf = (c: { mode?: LeagueMode; level?: SchoolLevel }): string => (c.level === "hs" ? "State Championship" : c.level === "college" ? "National Championship" : c.mode === "nfl" ? "Super Bowl" : "Zuno Bowl");
/** What the winners of it are called, as it stands in the trophy room. */
export const championsOf = (c: { mode?: LeagueMode; level?: SchoolLevel }): string => (c.level === "hs" ? "State champions" : c.level === "college" ? "National champions" : `${bowlOf(c)} champions`);
/** Any name of the big game, as it stands in saved trophies and goals. */
export const BIG_GAME = /(Zuno|Super) Bowl|^(State|National) champions/;
/** Who decides whether you keep your job. */
export const bossOf = (c: { level?: SchoolLevel }): string => (c.level === "hs" ? "The principal" : c.level === "college" ? "The athletic director" : "The owner");
export const LEVEL_NAME: Record<Level, string> = { hs: "High school", college: "College", pro: "The pros" };
export const CLASSES = ["Freshman", "Sophomore", "Junior", "Senior"] as const;
export const classOf = (yrs: number): string => CLASSES[Math.max(0, Math.min(3, yrs))];
export let CONF_NAMES: readonly [string, string] = CONFS.zuno;
export let DIV_NAMES: readonly [string, string, string, string] = DIVS;
export let BOWL = "Zuno Bowl";
/** Which level is on screen, for words that change with it. */
export let LEVEL: Level = "pro";
/** Called whenever a career comes on screen. Everything that prints these names reads them afresh. */
export function speak(mode: LeagueMode, level?: SchoolLevel, conference = "") {
  LEVEL = level ?? "pro";
  CONF_NAMES = level === "hs" ? CONFS.hs : level === "college" ? [`${conference} Conference`, "The rest of the country"] : CONFS[mode ?? "zuno"];
  DIV_NAMES = level === "hs" ? DISTRICTS : DIVS;
  BOWL = bowlOf({ mode, level });
}
/** A division by its full name: the AFC East, North Region District 2, or simply a college conference. */
export const groupName = (t: { conf: 0 | 1; div: 0 | 1 | 2 | 3 }): string => (LEVEL === "college" ? CONF_NAMES[t.conf] : `${CONF_NAMES[t.conf]} ${DIV_NAMES[t.div]}`);
