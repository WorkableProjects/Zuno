/** Playing ahead to a moment that matters. Every step on the way is the same one the Advance button takes. */
import { autoAdvance } from "./gmAuto";
import { isFired, lastWeek, OFFSEASON, PHASE_LABEL, TRADE_DEADLINE_WEEK } from "./gmCareer";
import { currentPick } from "./gmDraft";
import type { Career, Phase } from "./gmTypes";

export interface Moment { id: string; name: string; about: string; year: number; /** Steps away, roughly, for the order. */ far: number }
const ROUNDS: ReadonlyArray<[number, string, string]> = [
  [19, "Wild card round", "The first games of the playoffs."], [20, "Divisional round", "Eight clubs left."],
  [21, "Conference championships", "Four clubs left, two tickets."], [22, "The big game", "One game for the title."],
];
const ABOUT: Partial<Record<Phase, string>> = {
  resign: "The season is over. Your own players' contracts come first.", combine: "Prospects run, jump and talk.", fa: "The market opens.",
  draft: "Your first pick of the draft is still to come.", camp: "Rookies and young players work on their game.", cutdown: "The last roster cuts before the season.",
};
export const here = (c: Career): string => (c.phase === "regular" || c.phase === "preseason" ? `w${c.week}` : c.phase === "playoffs" ? `r${c.week}` : c.phase);
/** A year from its first week to the last cuts, as the calendar runs. */
function calendar(c: Career): Array<Omit<Moment, "year" | "far">> {
  const last = lastWeek(c);
  return [
    ...Array.from({ length: last }, (_, i) => i + 1).map((w) => ({ id: `w${w}`, name: w === 1 ? "Season opener" : w === TRADE_DEADLINE_WEEK && last > w ? "Trade deadline" : w === last ? "Last week of the season" : `Week ${w}`, about: w === TRADE_DEADLINE_WEEK && last > w ? `Week ${w}, the last one with trades.` : w === 1 ? "Week 1." : w === last ? `Week ${w}. Playoff places are settled.` : "" })),
    ...ROUNDS.map(([w, name, about]) => ({ id: `r${w}`, name, about })),
    ...OFFSEASON.map((p) => ({ id: p, name: PHASE_LABEL[p], about: ABOUT[p] ?? "" })),
  ];
}
/** Everything ahead, nearest first, for the next twelve months. */
export function moments(c: Career): Moment[] {
  const all = calendar(c), at = all.findIndex((m) => m.id === here(c));
  // The calendar year turns when the season starts again.
  return all.map((_, i) => { const k = at + 1 + i; return { ...all[k % all.length], year: c.year + (k >= all.length ? 1 : 0), far: i + 1 }; }).slice(0, all.length - 1).filter((m) => m.year === c.year || !isWeek(m));
}
export const isWeek = (m: Moment): boolean => /^Week /.test(m.name);

export interface Trip { arrived: boolean; steps: number; stopped?: "fired" | "asked"; message: string }
/** Goes there a step at a time. `breathe` lets the screen draw and says whether to go on. */
export async function aheadTo(c: Career, id: string, breathe: (c: Career) => Promise<boolean>): Promise<Trip> {
  let message = "", steps = 0;
  for (; steps < 80; ) {
    if (isFired(c)) return { arrived: false, steps, stopped: "fired", message: "You were let go on the way." };
    message = autoAdvance(c);
    steps++;
    if (here(c) === id) return { arrived: true, steps, message };
    if (!(await breathe(c))) return { arrived: false, steps, stopped: "asked", message };
  }
  return { arrived: false, steps, message };
}
/** What goes by on the way, said before you go. */
export function onTheWay(c: Career, id: string): string[] {
  const list = moments(c), to = list.findIndex((m) => m.id === id), pass = [here(c), ...list.slice(0, to).map((m) => m.id)], out: string[] = [];
  const games = c.schedule.filter((g) => !g.result && !g.round && (g.home === c.userTeam || g.away === c.userTeam) && pass.includes(`w${g.week}`)).length;
  if (games) out.push(`${games} of your games ${games === 1 ? "is" : "are"} played without you.`);
  if (pass.includes("resign")) out.push("Expiring contracts that you have not renewed run out.");
  if (pass.includes("fa")) out.push("Free agents sign with other clubs.");
  if (pass.includes("draft") && (c.phase !== "draft" || currentPick(c))) out.push("Your staff make your draft picks.");
  if (pass.includes("cutdown")) out.push("Your roster is cut down for you.");
  return out;
}
