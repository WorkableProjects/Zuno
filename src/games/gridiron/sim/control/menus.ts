/** What can be changed at the line, and what each change does to the play. Plain edits of the plans, so they can be tested without the physics. */
import type { Btn } from "./pad";
import type { DefPlan, OffJob, PlayPlan, Pt } from "../plan/types";
import { routePts } from "../plan/build";

/** `way` keys are flicked or pushed on either stick, or pressed on the pad. */
export type Pick = Btn | "up" | "down" | "left" | "right" | "rup" | "rdown" | "rleft" | "rright";
export interface Option { key: Pick; text: string }
export interface Menu { id: MenuId; title: string; options: Option[]; /** Plays to choose from: which page, how many there are, and whether they are shown the other way round. */ page?: number; pages?: number; flipped?: boolean }
/** One page of plays that can be checked to: a formation, or a kind of defense. */
export interface Page<T> { name: string; plays: Array<{ name: string; plan: T }> }
/** The four plays of a page are on the face buttons; everything else in this menu is on the rest of the pad. */
export const FACES: Btn[] = ["cross", "circle", "square", "triangle"];
export function playMenu<T>(id: MenuId, title: string, from: Array<Page<T>>, page = 0, flipped = false): Menu {
  const p = from[page], turn = (by: number) => from[(page + by + from.length) % from.length].name;
  return {
    id, title: `${title}: ${p.name}`, page, pages: from.length, flipped,
    options: [
      ...p.plays.slice(0, 4).map((x, n) => ({ key: FACES[n] as Pick, text: x.name })),
      ...(from.length > 1 ? [{ key: "l1" as Pick, text: turn(-1) }, { key: "r1" as Pick, text: turn(1) }] : []),
      { key: "l2", text: flipped ? "Turn these back" : "Flip these" }, { key: "rright", text: "Flip the play you called" }, { key: "down", text: "Keep the call" },
    ],
  };
}
export type MenuId = "protect" | "adjust" | "who" | "route" | "audible" | "subs" | "coach" | "global" | "defadjust" | "keys" | "cover" | "defaudible" | "defroute" | "defcoach";

export const HOT: Array<Option & { route: string }> = [
  { key: "up", text: "Streak", route: "go" }, { key: "down", text: "Curl", route: "hitch" }, { key: "left", text: "Break left", route: "outL" }, { key: "right", text: "Break right", route: "outR" },
  { key: "rup", text: "Fade", route: "fade" }, { key: "rdown", text: "Comeback", route: "comeback" }, { key: "rleft", text: "Slant left", route: "slantL" }, { key: "rright", text: "Slant right", route: "slantR" },
  { key: "l2", text: "Stay in and block", route: "block" }, { key: "r2", text: "Chip, then release", route: "chip" },
];
const menu = (id: MenuId, title: string, ...o: Array<[Pick, string]>): Menu => ({ id, title, options: o.map(([key, text]) => ({ key, text })) });
export const PROTECT = menu("protect", "Pass protection", ["left", "Slide left"], ["right", "Slide right"], ["up", "Max protect"], ["down", "Everybody out"]);
export const ADJUST = menu("adjust", "Custom adjustments", ["cross", "All slants"], ["circle", "All curls"], ["square", "All streaks"], ["triangle", "Two deep, rest block"]);
export const COACH = menu("coach", "Pre-play", ["up", "Hurry up"], ["down", "Chew clock"], ["left", "Normal tempo"], ["right", "Flip the play"]);
export const GLOBAL = menu("global", "Global coverage", ["up", "Shade over the top"], ["down", "Shade underneath"], ["left", "Shade inside"], ["right", "Shade outside"]);
export const DEFADJUST = menu("defadjust", "Custom adjustments", ["up", "Back off"], ["down", "Press"], ["left", "Linebackers left"], ["right", "Linebackers right"], ["square", "Pinch linebackers"], ["triangle", "Spread linebackers"]);
export const KEYS = menu("keys", "Defensive keys", ["up", "Play pass"], ["down", "Play run"], ["left", "Go for the ball"], ["right", "No key"]);
export const DEFCOACH = menu("defcoach", "Pre-play", ["up", "Spread the line"], ["down", "Pinch the line"], ["left", "Everybody blitz"], ["right", "Back to the call"]);
export const DEFROUTE = menu("defroute", "Defensive hot route", ["down", "Blitz"], ["up", "Deep zone"], ["left", "Zone left"], ["right", "Zone right"], ["cross", "Hook zone"], ["circle", "Man up"], ["square", "QB spy"]);

const outside = (x: number): 1 | -1 => (x >= 0 ? 1 : -1);
/** A new route for one man from where he stands. */
export function hotRoute(at: Pt, route: string): OffJob {
  const s = outside(at.x), go = (...p: Array<[number, number]>): Pt[] => p.map(([x, y]) => ({ x: at.x + x, y: Math.max(at.y + 1, y) }));
  switch (route) {
    case "outL": return { do: "route", pts: go([0, 7], [-9, 7.6]) };
    case "outR": return { do: "route", pts: go([0, 7], [9, 7.6]) };
    case "slantL": return { do: "route", pts: go([0, 2.2], [-6, 6.5], [-14, 11]) };
    case "slantR": return { do: "route", pts: go([0, 2.2], [6, 6.5], [14, 11]) };
    case "fade": return { do: "route", pts: go([s * 1.5, 4], [s * 3, 14], [s * 3.4, 34]) };
    case "comeback": return { do: "route", pts: go([0, 13.5], [s * 3, 11.5]), sit: true };
    case "hitch": return { do: "route", pts: go([0, 6], [0, 5]), sit: true };
    case "block": return { do: "block", style: "pass" };
    case "chip": return { do: "route", chip: true, delay: 0, role: "checkdown", pts: go([s * 2, 1], [s * 5, 3]) };
    default: return { do: "route", pts: routePts("go", at, s) };
  }
}
/** Everyone who may catch a pass, left to right with the backs last: the order the buttons are given out in. */
export function targetsOf(plan: PlayPlan, jobs: OffJob[] = plan.players.map((p) => p.job)): number[] {
  const list = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((i) => i !== plan.passer && (i === 0 || i > 5) && (jobs[i].do === "route" || jobs[i].do === "fake"));
  const back = (i: number) => (plan.players[i].at.y < -3 ? 1 : 0);
  return list.sort((a, b) => back(a) - back(b) || plan.players[a].at.x - plan.players[b].at.x).slice(0, 5);
}

/**
 * The button of each man who may catch a pass, by where he lines up: the far left receiver is Square and the one inside him Triangle,
 * the far right one is Circle and the one inside him Cross. The tight end is L1 and the back R1. Nobody changes buttons in motion.
 */
export function buttonsOf(plan: PlayPlan): Map<number, Btn> {
  const out = new Map<number, Btn>(), men = [6, 7, 8, 9, 10].filter((i) => i !== plan.passer), x = (i: number) => plan.players[i].at.x;
  const role = (...r: string[]) => men.filter((i) => r.includes(plan.players[i].role)).sort((a, b) => x(a) - x(b));
  const wide = role("WR"), left = wide.filter((i) => x(i) < 0), right = wide.filter((i) => x(i) >= 0).reverse(), free = new Set<Btn>(["square", "triangle", "cross", "circle", "l1", "r1"]);
  const give = (i: number | undefined, b: Btn) => { if (i !== undefined && free.has(b)) { out.set(i, b); free.delete(b); } };
  give(left[0], "square"); give(left[1], "triangle"); give(right[0], "circle"); give(right[1], "cross");
  give(role("TE")[0], "l1");
  // The man deepest in the backfield is the runner; a fullback takes what is left.
  give([...role("RB"), ...role("FB")][0], "r1");
  // A third man on one side, a second tight end, somebody lined up at quarterback: the free button nearest to where he stands.
  const rest = [...men, 0].filter((i) => i !== plan.passer && !out.has(i)).sort((a, b) => x(a) - x(b));
  for (const i of rest) for (const b of (x(i) < 0 ? ["square", "triangle", "cross", "circle", "l1", "r1"] : ["circle", "cross", "triangle", "square", "l1", "r1"]) as Btn[]) if (free.has(b) && !out.has(i)) give(i, b);
  return out;
}

/** A change to the whole defense. Men who show one thing and play another drop the act. */
export function shiftDefense(d: DefPlan, how: string): void {
  const line = (r: string) => ["DE", "DT", "NT", "EDGE"].includes(r), mid = d.players.filter((p) => line(p.role)).reduce((n, p, _, a) => n + p.at.x / a.length, 0);
  for (const p of d.players) {
    const { job } = p, move = (x: number, y = 0) => { p.at = { x: p.at.x + x, y: Math.max(0.6, p.at.y + y) }; if (job.do === "rush") job.lane = { ...job.lane, x: job.lane.x + x * 0.7 }; };
    if (how === "lineL" || how === "lineR") { if (line(p.role)) move(how === "lineL" ? -0.9 : 0.9); }
    else if (how === "pinch" || how === "spread") { if (line(p.role)) move((p.at.x - mid) * (how === "pinch" ? -0.22 : 0.24)); }
    else if (how === "backL" || how === "backR") { if (p.role === "LB") move(how === "backL" ? -1.8 : 1.8); }
    else if (how === "backPinch" || how === "backSpread") { if (p.role === "LB") move(p.at.x * (how === "backPinch" ? -0.3 : 0.4)); }
    else if (how === "press" || how === "off") { if (job.do === "man" && ["CB", "NB"].includes(p.role)) { p.show = undefined; p.at = { x: p.at.x, y: how === "press" ? 1.2 : 8 }; job.press = how === "press"; } else if (["CB", "NB"].includes(p.role) && !(job.do === "zone" && job.deep)) p.at = { x: p.at.x, y: how === "press" ? 1.6 : 7 }; }
    else if (how === "over" || how === "under") { if (job.do === "zone") job.at = { x: job.at.x, y: Math.max(1.5, job.at.y + (how === "over" ? (job.deep ? 5 : 3) : job.deep ? -4 : -2.5)) }; else if (job.do === "man") p.at = { x: p.at.x, y: Math.max(1.2, p.at.y + (how === "over" ? 2.5 : -2.5)) }; }
    else if (how === "inside" || how === "outside") { if (job.do === "man") job.shade = how === "inside" ? "in" : "out"; else if (job.do === "zone") job.at = { ...job.at, x: job.at.x * (how === "inside" ? 0.85 : 1.15) }; }
    else if (how === "blitz") { if (p.role === "LB" || p.role === "SS") p.job = { do: "rush", lane: { x: p.at.x * 0.6, y: -6 } }; }
  }
}
/** A new job for one defender. */
export function hotDefender(d: DefPlan, i: number, how: string, near: number): void {
  const p = d.players[i], x = p.at.x;
  p.show = undefined;
  p.job = how === "blitz" ? { do: "rush", lane: { x: x * 0.6, y: -6 }, contain: Math.abs(x) > 5 }
    : how === "deep" ? { do: "zone", at: { x: x * 0.8, y: 17 }, w: 18, h: 12, deep: true }
    : how === "left" || how === "right" ? { do: "zone", at: { x: how === "left" ? -14 : 14, y: 4.5 }, w: 11, h: 7 }
    : how === "hook" ? { do: "zone", at: { x: Math.max(-6, Math.min(6, x)), y: 7 }, w: 9, h: 7 }
    : how === "spy" ? { do: "spy", on: 0 }
    : { do: "man", on: near };
}
