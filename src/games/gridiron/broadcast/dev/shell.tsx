/**
 * Dev page: the real game with a career already in the playoffs. It overwrites save slot 1 of the dev server's own origin.
 *   ?round=WC|DIV|CONF|BOWL|OVER   how far the season has gone (OVER is the day after Zuno Bowl)
 *   ?who=alive|out|missed|bye|bowl|champion   which club is yours   ?teams=8|12|14   ?seed=   ?done=1 plays this week's other games
 *   ?nfl=1 the NFL instead of the Zuno league   ?mins=5 minutes a quarter
 */
import { createRoot } from "react-dom/client";
import "../../../../styles/tokens.css";
import "../../../../styles/base.css";
import "../../../../styles/themes.css";
import "../../../../styles/a11y.css";
import { blankGridironFile } from "../../../../game-files/schema/gridiron";
import { advance, newCareer, simWeek } from "../../gmCareer";
import { DEFAULT_RULES } from "../../gmRules";
import { saveCareer } from "../../gmSave";
import { firstJobs, openingFor, openProLadder, startLow } from "../../ladder/jobs";
import { GridironPlay } from "../../GridironPlay";
import { loadNfl, nflLeague } from "../../nfl/league";
import { bracketOf, eventOf, standingOf, teamsLeft } from "../../shell/bracket";

const low = (level: "hs" | "college") => { const o = { seed: Number(q.get("seed") ?? 7), slot: 1, coachName: "Dutch", pro: "zuno" as const, level }; return startLow({ ...o, team: firstJobs(openingFor(o).ladder!, level)[0] }); };
const q = new URLSearchParams(location.search);
const want = q.get("round") ?? "WC", who = q.get("who") ?? "alive";
const real = q.has("nfl") ? nflLeague(await loadNfl(), Number(q.get("seed") ?? 7)) : null;
const c = q.get("level") ? low(q.get("level") as "hs") : newCareer({ ...(real ? { league: real } : {}), seed: Number(q.get("seed") ?? 7), teamId: 2, coachName: "Dutch", slot: 1, rules: { ...DEFAULT_RULES, playoffTeams: Number(q.get("teams") ?? 14), quarterMinutes: Number(q.get("mins") ?? DEFAULT_RULES.quarterMinutes) } });
// ?god=1: the first week, with God Mode on.
// ?level=hs|college: a coach at a school. ?go=recruits and so on opens nothing by itself: use the tabs.
if (q.has("ladder")) openProLadder(c, "zuno");
const early = q.has("god") || q.has("week");
if (q.has("god")) c.god = { ...(c.god ?? {}), on: true } as typeof c.god;
for (let i = 1; i < Number(q.get("week") ?? 1); i++) advance(c);
while (!early && c.phase === "regular" || (!early && c.phase === "playoffs" && eventOf(c) !== want)) advance(c);
const b = early ? null! : bracketOf(c)!, left = b ? teamsLeft(c, b) : [], all = c.teams.map((t) => t.id);
const picks: Record<string, () => number | undefined> = {
  alive: () => left.find((id) => c.schedule.some((g) => g.week === c.week && g.round && !g.result && (g.home === id || g.away === id))) ?? left[0],
  bowl: () => left[0],
  champion: () => all.find((id) => standingOf(c, id, b).state === "champion"),
  out: () => all.filter((id) => standingOf(c, id, b).state === "out").pop(),
  missed: () => all.find((id) => !b.seeds[id]),
  bye: () => all.find((id) => b.seeds[id] === 1),
};
const pick = b && !q.get("phase") ? picks[who]?.() : undefined;
if (pick !== undefined) c.userTeam = pick;
if (q.has("camp")) c.phase = "camp";
// ?phase=fa|draft: the season is played and the calendar moved on to there.
if (q.get("phase")) for (let i = 0; i < 60 && c.phase !== q.get("phase"); i++) advance(c);
if (q.has("done")) simWeek(c, true);
await saveCareer(c);
createRoot(document.getElementById("root")!).render(<GridironPlay file={blankGridironFile()} onExit={() => undefined} />);
document.title = "ready";
