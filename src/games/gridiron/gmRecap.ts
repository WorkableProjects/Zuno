/** 5.0: season recap. Pure: turns a finished season into a GM grade, stat leaders and a few memorable moments. */
import { bowlOf } from "./gmWords";
import { leaders, payroll } from "./gmCareer";
import type { Career, SeasonRecap, SeasonRecord, StatLine } from "./gmTypes";
import { fullName } from "./gmPlayers";

/** Minimum score for each grade, ascending. Score is 0 to 100. */
const CUTS: Array<[number, string]> = [[90, "A+"], [80, "A"], [72, "B+"], [64, "B"], [56, "C+"], [48, "C"], [36, "D"], [0, "F"]];

export function gradeFromScore(score: number): string {
  for (const [min, g] of CUTS) if (score >= min) return g;
  return "F";
}

const FINISH_POINTS: Array<[RegExp, number]> = [
  [/^Won the (State|National) Championship/, 30], [/(state|national) final$/, 24], [/semifinal$/, 18], [/quarterfinal$/, 13], [/^Won the .*Bowl$/, 12], [/^Lost the .*Bowl$/, 7],
  [/^Won the (Zuno|Super) Bowl/, 30], [/(Zuno|Super) Bowl$/, 25], [/Conference championship$/, 20], [/Divisional round$/, 15], [/Wild Card round$/, 10], [/^Playoffs/, 10],
];
export const finishPoints = (finish: string) => FINISH_POINTS.find(([r]) => r.test(finish))?.[1] ?? 0;

/** How far a season went, in one word. */
export const finishWord = (finish: string): "title" | "final" | "semi" | "in" | "out" => (/^Won the (Zuno|Super|State|National) /.test(finish) ? "title" : /(final|(Zuno|Super) Bowl)$/.test(finish) && !/(semi|quarter)final$/.test(finish) ? "final" : /semifinal$|Conference championship$/.test(finish) ? "semi" : /quarterfinal$|round$|^Playoffs|Bowl$/.test(finish) ? "in" : "out");
export function goalMet(goal: string, wins: number, champ: boolean, playoffs: boolean): boolean {
  if (/^Win the (Zuno|Super|State|National)/.test(goal)) return champ;
  if (goal.startsWith("Make the playoffs")) return playoffs;
  if (goal.startsWith("Finish .500")) return wins >= 9;
  const n = /win (\d+) games/i.exec(goal);
  return wins >= (n ? Number(n[1]) : 6);
}

export interface GradeInput { w: number; l: number; t: number; finish: string; goalMet: boolean; capSpace: number; jobDelta: number }

/** Win rate up to 50, playoff finish up to 30, goal 8, cap health 5, job security 7. */
export function gradeScore(i: GradeInput): number {
  const gp = i.w + i.l + i.t || 1;
  const wins = ((i.w + i.t / 2) / gp) * 50;
  const cap = i.capSpace < 0 ? -5 : i.capSpace > 5 ? 5 : 2;
  return Math.max(0, Math.min(100, wins + finishPoints(i.finish) + (i.goalMet ? 8 : -4) + cap + (i.jobDelta / 18) * 7 + 4));
}

const LEADER_STATS: Array<[keyof StatLine, string]> = [["pYds", "Passing yards"], ["rYds", "Rushing yards"], ["recYds", "Receiving yards"], ["sck", "Sacks"], ["dInt", "Interceptions"]];

const AWARD_LABEL: Record<string, string> = { MVP: "MVP", OPOY: "Offensive Player of the Year", DPOY: "Defensive Player of the Year", ROTY: "Rookie of the Year", COY: "Coach of the Year" };

function winStreak(c: Career): number {
  let best = 0, cur = 0;
  for (const g of c.schedule.filter((x) => !x.round && x.result && (x.home === c.userTeam || x.away === c.userTeam)).sort((a, b) => a.week - b.week)) {
    const mine = g.home === c.userTeam ? g.result!.score[0] : g.result!.score[1];
    const theirs = g.home === c.userTeam ? g.result!.score[1] : g.result!.score[0];
    cur = mine > theirs ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

export function buildRecap(c: Career, record: SeasonRecord): SeasonRecap {
  const [w, l, t] = record.userRecord;
  const champ = record.champion === c.userTeam;
  const playoffs = c.level ? finishWord(record.userFinish) !== "out" && !/Bowl$/.test(record.userFinish) : record.userFinish !== "Missed the playoffs";
  const met = goalMet(c.goal, w, champ, playoffs);
  const jobDelta = met ? 15 : -18;
  const space = Math.round((c.cap - payroll(c, c.userTeam)) * 10) / 10;
  const gmGrade = gradeFromScore(gradeScore({ w, l, t, finish: record.userFinish, goalMet: met, capSpace: space, jobDelta }));
  const live = record.year === c.year;
  const leadersOut: SeasonRecap["leaders"] = [];
  if (live) {
    for (const [key, stat] of LEADER_STATS) {
      const top = leaders(c, key, 1, c.userTeam)[0];
      if (top) leadersOut.push({ stat, playerId: top.p.id, name: fullName(top.p), value: top.v });
    }
  }
  const moments: string[] = [];
  const streak = live ? winStreak(c) : 0;
  if (streak >= 3) moments.push(`Won ${streak} straight games, your longest run of the year.`);
  if (live) {
    let big: { diff: number; text: string } | null = null;
    for (const g of c.schedule) {
      if (!g.result || (g.home !== c.userTeam && g.away !== c.userTeam)) continue;
      const home = g.home === c.userTeam;
      const mine = home ? g.result.score[0] : g.result.score[1];
      const theirs = home ? g.result.score[1] : g.result.score[0];
      if (mine - theirs > (big?.diff ?? 0)) big = { diff: mine - theirs, text: `Biggest win: ${mine}-${theirs} over the ${c.teams[home ? g.away : g.home].name}${g.round ? " in the playoffs" : ` in week ${g.week}`}.` };
    }
    if (big) moments.push(big.text);
  }
  moments.push(champ ? `Won the ${bowlOf(c)}.` : `Season ended: ${record.userFinish.charAt(0).toLowerCase()}${record.userFinish.slice(1)}.`);
  for (const [k, a] of Object.entries(record.awards)) {
    if (a.teamId === c.userTeam && a.name !== "—") moments.push(`${a.name} won ${AWARD_LABEL[k] ?? k}.`);
  }
  const mineAllPro = record.allPro.filter((id) => c.players[id]?.teamId === c.userTeam).length;
  if (mineAllPro) moments.push(`${mineAllPro} of your players made the ${c.level === "hs" ? "All-State" : c.level ? "All-American" : "All-Pro"} team.`);
  for (const [k, r] of Object.entries(c.records)) if (r.year === record.year) moments.push(`New ${c.level ? "school" : "franchise"} record: ${k}, ${r.value} by ${r.name}.`);
  if (moments.length < 3) moments.push(`Finished ${w}-${l}${t ? `-${t}` : ""}.`);
  return { ...record, gmGrade, leaders: leadersOut, moments: moments.slice(0, 6) };
}
