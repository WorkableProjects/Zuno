/** Where every screen lives. A route is a screen id with an optional argument after a colon, such as "recap:2027". */
import { BOWL } from "../gmWords";
import type { Career } from "../gmTypes";
import type { SchoolLevel } from "../gmWords";

export type Section = "gameday" | "playoffs" | "week" | "roster" | "league" | "coach" | "god";
export const SECTIONS: Array<[Section, string]> = [["gameday", "Gameday"], ["playoffs", "Playoffs"], ["week", "Week"], ["roster", "Roster"], ["league", "League"], ["coach", "Coach"], ["god", "God"]];
/** The field is drawn. It stays on the books through the offseason that follows, until the next schedule replaces it. */
export const playoffsSet = (c: Pick<Career, "schedule">) => c.schedule.some((g) => g.round);
/** Screens that belong to the pros, and the ones a school has instead. */
const PRO_ONLY = new Set(["contracts", "trades", "fa", "draft", "owner", "hof"]), SCHOOL_ONLY = new Set(["recruits", "transfers"]);
/** Where an address leads at the level you coach. Nothing that still asks for a pro screen lands on one. */
export function routeAt(level: SchoolLevel | undefined, raw: string): string {
  if (!level) return raw;
  const { id, arg } = parseRoute(raw);
  if (id === "trades") return arg ? `team:${arg}` : "roster";
  if (id === "fa") return level === "college" ? "transfers" : "recruits";
  return ({ draft: "recruits", contracts: "squad", owner: "coach", hof: "history", ...(level === "college" ? { bracket: "league" } : { transfers: "recruits" }) } as Record<string, string>)[id] ?? raw;
}
/** Tabs on show now: Playoffs only once the field is set, God only with God Mode on. */
export const visibleSections = (god = false, playoffs = false) => SECTIONS.filter(([id]) => (id !== "god" || god) && (id !== "playoffs" || playoffs));

export interface ScreenDef { section: Section; title: string; /** Shorter label for the sub-navigation. */ nav?: string; hidden?: boolean }
export const SCREENS: Record<string, ScreenDef> = {
  gameday: { section: "gameday", title: "Gameday", nav: "Matchup" },
  weekrecap: { section: "gameday", title: "Weekly recap", nav: "Weekly recap" },
  playoffs: { section: "playoffs", title: "Playoffs", nav: "Bracket" },
  playoffgames: { section: "playoffs", title: "Playoff games", nav: "Games" },
  road: { section: "playoffs", get title() { return `Path to the ${BOWL}`; }, nav: "Path" },
  playoffleaders: { section: "playoffs", title: "Playoff leaders", nav: "Leaders" },
  week: { section: "week", title: "This week", nav: "This week" },
  press: { section: "week", title: "Press room", hidden: true },
  camp: { section: "week", title: "Camp battles", nav: "Camp" },
  practice: { section: "week", title: "Practice", nav: "Practice" },
  plan: { section: "week", title: "Game plan", nav: "Game plan" },
  roster: { section: "roster", title: "Roster", nav: "Overview" },
  squad: { section: "roster", title: "Full roster", nav: "Players" },
  depth: { section: "roster", title: "Depth chart", nav: "Depth chart" },
  specialists: { section: "roster", title: "Special teams", nav: "Special teams" },
  upgrade: { section: "roster", title: "Upgrades", nav: "Upgrades" },
  contracts: { section: "roster", title: "Contracts and cap", nav: "Contracts" },
  injuries: { section: "roster", title: "Injuries", nav: "Injuries" },
  trades: { section: "roster", title: "Trade table", nav: "Trades" },
  fa: { section: "roster", title: "Free agency", nav: "Free agency" },
  draft: { section: "roster", title: "Scouting and draft", nav: "Draft" },
  recruits: { section: "roster", title: "Recruiting", nav: "Recruiting" },
  transfers: { section: "roster", title: "Transfers", nav: "Transfers" },
  team: { section: "league", title: "Another team", hidden: true },
  schemes: { section: "roster", title: "Schemes", nav: "Schemes" },
  league: { section: "league", title: "Standings", nav: "Standings" },
  bracket: { section: "league", title: "Playoff picture", nav: "Playoff picture" },
  scores: { section: "league", title: "Scores", nav: "Scores" },
  schedules: { section: "league", title: "Schedules", nav: "Schedules" },
  leaders: { section: "league", title: "Stat leaders", nav: "Leaders" },
  awards: { section: "league", title: "Awards", nav: "Awards" },
  history: { section: "league", title: "Seasons and trophies", nav: "Seasons" },
  hof: { section: "league", title: "Hall of Fame", nav: "Hall of Fame" },
  leagues: { section: "league", title: "The three leagues", nav: "Other leagues" },
  crews: { section: "league", title: "Officials", nav: "Officials" },
  records: { section: "league", title: "Records", nav: "Records" },
  recap: { section: "league", title: "Season recap", hidden: true },
  coach: { section: "coach", title: "Coach's office", nav: "Office" },
  creator: { section: "coach", title: "Coach creator", nav: "Creator" },
  coachbook: { section: "coach", title: "Your career", nav: "Your career" },
  jobs: { section: "coach", title: "Job offers", nav: "Job offers" },
  owner: { section: "coach", title: "Owner's office", nav: "Owner" },
  stadium: { section: "coach", title: "Stadium", nav: "Stadium" },
  staff: { section: "coach", title: "Staff", nav: "Staff" },
  auto: { section: "coach", title: "Who does what", nav: "Jobs" },
  playbook: { section: "coach", title: "Playbook", nav: "Playbook" },
  rules: { section: "coach", title: "Rules and options", nav: "Rules" },
  god: { section: "god", title: "God Mode", nav: "God Mode" },
};
/** Names used before the rewrite, kept so nothing that still asks for them lands on a blank screen. */
const OLD: Record<string, string> = { hub: "gameday", cap: "contracts", standings: "league" };

export interface Route { id: string; arg?: string }
export function parseRoute(raw: string): Route {
  const [head, ...rest] = raw.split(":");
  const id = OLD[head] ?? head;
  return { id: SCREENS[id] ? id : "gameday", arg: rest.length ? rest.join(":") : undefined };
}
export const sectionOf = (id: string): Section => SCREENS[id]?.section ?? "gameday";
export const sectionIndex = (s: Section) => SECTIONS.findIndex(([x]) => x === s);
export const screensIn = (s: Section) => Object.entries(SCREENS).filter(([, d]) => d.section === s && !d.hidden);
/** Screens a list may offer now. Once the field is set the playoff picture gives way to the bracket. */
export const screenOffered = (id: string, playoffs: boolean, at?: { level?: SchoolLevel; ladder?: unknown }) => !SCREENS[id].hidden && !(at?.level ? PRO_ONLY.has(id) || (at.level === "hs" && id === "transfers") || (at.level === "college" && id === "bracket") : SCHOOL_ONLY.has(id)) && !(at && !at.ladder && ["leagues", "coachbook", "jobs"].includes(id)) && (SCREENS[id].section === "playoffs" ? playoffs : id !== "bracket" || !playoffs);
/** The section reached with Q (-1) or E (+1). It stops at both ends. */
export const stepSection = (s: Section, dir: 1 | -1, god = false, playoffs = false): Section => {
  const visible = visibleSections(god, playoffs);
  const at = visible.findIndex(([id]) => id === s);
  return visible[Math.max(0, Math.min(visible.length - 1, at + dir))][0];
};
/** Which way the panels travel between two routes: 1 right, -1 left, 0 same place. */
export function travel(from: string, to: string): number {
  const a = sectionIndex(sectionOf(from)), b = sectionIndex(sectionOf(to));
  if (a !== b) return Math.sign(b - a);
  const list = Object.keys(SCREENS);
  return Math.sign(list.indexOf(to) - list.indexOf(from));
}
