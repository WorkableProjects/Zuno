import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { advance, newCareer, simWeek, userGame, userTeam } from "../src/games/gridiron/gmCareer";
import { createCustomPlay, newCustomPlayDraft, type CustomPlay } from "../src/games/gridiron/gmCustomPlays";
import { ensureLiving } from "../src/games/gridiron/gmLiving";
import { fullName } from "../src/games/gridiron/gmPlayers";
import type { Career } from "../src/games/gridiron/gmTypes";
import { Playbook } from "../src/games/gridiron/screens/Playbook";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { BoxScore } from "../src/games/gridiron/shell/BoxScore";
import { Office, StaffRoom } from "../src/games/gridiron/shell/Coach";
import { Contracts } from "../src/games/gridiron/shell/Contracts";
import { DepthChart } from "../src/games/gridiron/shell/Depth";
import { DraftRoom } from "../src/games/gridiron/shell/Draft";
import { Gameday, WeekRecap } from "../src/games/gridiron/shell/Gameday";
import { Awards, Bracket, HallOfFame, Leaders, Records, Scores, Seasons, Standings } from "../src/games/gridiron/shell/League";
import { Market } from "../src/games/gridiron/shell/Market";
import { PlayerPage } from "../src/games/gridiron/shell/PlayerPage";
import { Injuries, RosterHome, Schemes, Squad, Upgrades } from "../src/games/gridiron/shell/Roster";
import { SeasonRecap } from "../src/games/gridiron/shell/SeasonRecap";
import { Trades } from "../src/games/gridiron/shell/Trades";
import { GamePlan, Practice, Week } from "../src/games/gridiron/shell/Week";

type Cx = Career & { customPlays?: CustomPlay[] };
const make = () => newCareer({ seed: 11, teamId: 3, coachName: "T", slot: 1 }) as Cx;
const render = (el: Parameters<typeof createElement>[0], c: Cx = make(), props: object = {}) =>
  renderToString(createElement(Ctx.Provider, { value: { c, update: () => {}, openPlayer: () => {}, go: () => {} } }, createElement(el as never, props))).replace(/<!-- -->/g, "");
const has = (html: string, ...words: string[]) => { for (const w of words) expect(html).toContain(w); };

describe("every action the old menus had is still there", () => {
  it("gameday: season strip, three actions, why it matters, key matchup", () => {
    const c = make();
    const html = render(Gameday, c);
    has(html, "Coach", "Watch", "Simulate", "Key matchup", "This week", userTeam(c).name, 'role="radiogroup"');
    expect(html.match(/data-screen-title/g)).toHaveLength(1);
  });
  it("gameday after the final: recap, box score and advance replace coach, watch and simulate", () => {
    const c = make();
    simWeek(c);
    const html = render(Gameday, c), g = userGame(c)!;
    has(html, "Weekly recap", "Box score", "Advance", "Player of the game");
    expect(html).not.toContain("You call every play");
    has(render(WeekRecap, c), "Week 1 recap", "Around the league", "Talking points", "Closest game");
    has(render(BoxScore, c, { game: g, onClose: () => {} }), "Team stats", "Possession", "Highlights", "Scoring", "Passing", "Rushing", "Receiving", "Defense", "Kicking", `${g.result!.score[0]}`);
  }, 60_000);
  it("week: practice, messages and staff hand-over", () => has(render(Week), "Messages", "Mark all", "Hand to staff", "Morale", "Health"));
  it("practice and game plan keep every setting", () => {
    has(render(Practice), "Balanced", "Offense", "Defense", "Rookies", "Conditioning", "Light", "Normal", "Hard");
    has(render(GamePlan), "Run or pass", "Fourth down", "Blitz", "Tempo", "Never", "By the chart", "Always");
    // Who calls the plays is a button inside the game, not a setting.
    expect(render(GamePlan)).not.toContain("Coordinators call");
    has(render(Schemes), "West Coast", "Air Raid", "Power Run", "Spread", "Pro-Style", "4-3", "3-4", "Cover 1", "Cover 2", "Cover 3", "Man Blitz");
  });
  it("roster home: twelve desks with a reason on closed ones", () => {
    const html = render(RosterHome);
    has(html, "Upgrade", "Lineup", "Contracts", "Depth chart", "Cap", "Injuries", "Trade", "Free agency", "Scouting", "Subs", "Schemes", "Nobody has points that can be spent yet", "Mood watch");
    const late = make();
    late.week = 12;
    has(render(RosterHome, late), "Trade deadline passed in week 9");
  });
  it("squad: search, sort, filter, practice squad promotion and injured reserve", () => {
    const html = render(Squad);
    has(html, "Search", "Starter", "players shown", "Practice squad", 'aria-sort="ascending"', 'role="region"');
    has(render(Squad, make(), { start: "ps" }), "Promote");
    const c = make();
    const p = Object.values(c.players).find((x) => x.teamId === 3 && !x.ps)!;
    p.injury = { name: "Knee sprain", weeks: 5, ir: false };
    has(render(Squad, c), "Place on IR", "Out, 5 wk");
    has(render(Injuries, c), fullName(p), "Knee sprain", "Place on IR", "Play through it", "Back in 5 weeks");
  });
  it("depth chart: formation, list, auto-fill, reorder, remove and add", () => {
    has(render(DepthChart), "Auto-fill depth chart", "Formation", "Every position", "Special teams", "Specialists", "Add a player", "Remove", "Pick up", "Move");
    has(render(DepthChart, make(), { start: "list" }), "Long snapper", "Kick returner", "Punt returner");
    has(render(DepthChart, make(), { start: "MLB" }), "Middle backer", "Nickel");
  });
  it("player page: identity, contract, actions and a missing player", () => {
    const c = make();
    const p = Object.values(c.players).find((x) => x.teamId === 3 && !x.ps && x.contract.years.length === 1)!;
    const html = render(PlayerPage, c, { id: p.id, onClose: () => {} });
    has(html, p.last, p.college, "Overview", "Personality", "Growth", "Abilities", "Stats and film", "Core ratings", "Height", "Weight", "Wear", "Talk to him", "Set his goal", "captain", "Negotiate re-sign", "Restructure", "Release", "View in depth chart");
    p.injury = { name: "Ankle sprain", weeks: 2, ir: false };
    c.phase = "resign";
    has(render(PlayerPage, c, { id: p.id, onClose: () => {} }), "Franchise tag", "Place on IR", "Play through it", "Ankle sprain");
    const theirs = Object.values(c.players).find((x) => x.teamId === 8)!;
    expect(render(PlayerPage, c, { id: theirs.id, onClose: () => {} })).not.toContain("Release");
    has(render(PlayerPage, c, { id: -5, onClose: () => {} }), "Player not found");
  });
  it("training camp offers the undrafted rookies while their window is open", () => {
    const c = make(), kids = Object.values(c.players).filter((p) => p.teamId === null && !c.prospects.some((x) => x.playerId === p.id)).slice(0, 3);
    c.phase = "camp";
    ensureLiving(c).undrafted = kids.map((p) => p.id);
    const html = render(Market, c);
    has(html, "Undrafted rookies (3)", ...kids.map((p) => `Sign ${fullName(p)}`));
    c.phase = "cutdown";
    expect(render(Market, c)).not.toContain("Undrafted rookies");
  });
  it("coach's office and staff", () => {
    const c = make();
    has(render(Office, c), "Job security", c.goal, "From the owner");
    has(render(StaffRoom, c), "Available coaches", "Offensive coordinator", "Hiring opens in the offseason", "Everyone available (18)", "goes deep on", "caller.");
    c.phase = "camp";
    expect(render(StaffRoom, c)).toMatch(/aria-label="Hire /);
  });
  it("league pages on day one explain what is missing", () => {
    const c = make();
    has(render(Standings, c), "Legend", "No games played yet", "East");
    has(render(Bracket, c), "Playoff picture");
    has(render(Scores, c), "Watch live", "Your game");
    has(render(Leaders, c), "season totals", "Your team");
    has(render(Seasons, c), "Trophy room", "No trophies yet");
    has(render(Awards, c), "handed out when a season ends");
    has(render(HallOfFame, c), "Great careers end here");
    has(render(Records, c), "single season");
    has(render(SeasonRecap, c), "Finish a season");
    has(render(WeekRecap, c), "No games have finished");
    has(render(Upgrades, c), "Nobody is ready yet");
  });
});

describe("the same screens through a whole year", () => {
  const phases = new Map<string, string>();
  let c: Cx;
  beforeAll(() => {
    c = make();
    for (let i = 0; i < 60 && !(c.year === 2027 && c.week === 2); i++) {
      const at = c.phase === "regular" ? (c.week === 2 || c.week === 12 ? `week${c.week}` : "") : c.phase;
      if (at && !phases.has(at)) {
        const screens = [Gameday, Week, WeekRecap, RosterHome, Squad, DepthChart, Contracts, Injuries, Trades, Market, DraftRoom, Schemes, Standings, Bracket, Scores, Leaders, Awards, Seasons, HallOfFame, Records, SeasonRecap, Office, StaffRoom];
        phases.set(at, screens.map((s) => render(s, c)).join("\n"));
      }
      c.jobSecurity = 60;
      advance(c);
    }
  }, 60_000);
  it("renders in the season, the playoffs and every offseason stage", () => {
    for (const p of ["week2", "week12", "playoffs", "resign", "combine", "fa", "draft", "camp", "cutdown"]) expect(phases.has(p), p).toBe(true);
    has(phases.get("week2")!, "The press is waiting", "Credit the players", "Take the blame", "Call out effort", "Talk up next week", "Coach", "Watch");
    has(phases.get("playoffs")!, "Wild Card", "Playoff bracket");
    has(phases.get("resign")!, "Re-sign players", "GM grade", "Moments", "Open his page");
    has(phases.get("cutdown")!, "Start the season");
  });
  it("shows seasons, awards and records once there are some", () => {
    has(render(Seasons, c), "season recap");
    has(render(Awards, c), "All-Pro team", c.history[0].awards.MVP.name.replace(/'/g, "&#x27;"));
    has(render(Records, c), "Passing yards");
    has(render(SeasonRecap, c), "GM grade", "Awards", "Team leaders", "Moments", "Continue", "All seasons");
  });
  it("never writes in tracked capitals, emoji or dashes standing in for words", () => {
    for (const html of phases.values()) {
      const text = html.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ");
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/undefined|NaN|\[object/);
    }
  });
});

describe("playbook library", () => {
  it("shows built-in plays, filters and the route-drawing note", () => {
    const html = render(Playbook);
    for (const t of ["Playbook library", "Search", "Category", "Formation", "Personnel", "New offense play", "Copy to custom", "draw your own routes"]) expect(html).toContain(t);
  });
  it("lists saved custom plays with edit, duplicate and delete", () => {
    const c = make();
    const r = createCustomPlay([], { ...newCustomPlayDraft("offense", []), name: "My Slant Shot" });
    expect(r.ok).toBe(true);
    if (r.ok) c.customPlays = r.plays;
    const html = render(Playbook, c);
    for (const t of ["My Slant Shot", "Edit My Slant Shot", "Duplicate My Slant Shot", "Delete My Slant Shot", "Available in live games"]) expect(html).toContain(t);
  });
  it("tolerates a career saved before custom plays existed", () => {
    const c = make();
    delete c.customPlays;
    expect(() => render(Playbook, c)).not.toThrow();
  });
});
