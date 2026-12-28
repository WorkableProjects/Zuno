/** What can be changed at the line, and what each change does to the play. Plain edits of the plans, so they can be tested without the physics. */
import type { Btn } from "./pad";
import type { DefPlan, OffJob, PlayPlan, Pt } from "../plan/types";
import { routePts } from "../plan/build";

/** `way` keys are flicked or pushed on either stick, or pressed on the pad. */
export type Pick = Btn | "up" | "down" | "left" | "right" | "rup" | "rdown" | "rleft" | "rright";
export interface Option { key: Pick; text: string; /** A hot route: which one. */ route?: string }
export interface Menu { id: MenuId; title: string; options: Option[]; /** Plays to choose from: which page, how many there are, and whether they are shown the other way round. */ page?: number; pages?: number; flipped?: boolean; /** Hot routes come on two sheets: which one is up. */ leaf?: 0 | 1 }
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
export type MenuId = "protect" | "adjust" | "who" | "route" | "stem" | "audible" | "subs" | "coach" | "global" | "defadjust" | "keys" | "cover" | "defaudible" | "defroute" | "defcoach";

/** Every man has the hot routes of his place: a back, a tight end on the line, a man in the slot, a man out wide. */
export type HotKind = "back" | "end" | "slot" | "wide";
export function hotKind(plan: PlayPlan, i: number): HotKind {
  const { at, role } = plan.players[i];
  if (at.y < -2.5) return "back";
  if (role === "TE" && Math.abs(at.x) < 7) return "end";
  return plan.players.some((p, k) => k > 5 && k !== i && p.at.y > -2.5 && Math.sign(p.at.x) === Math.sign(at.x) && Math.abs(p.at.x) > Math.abs(at.x) + 1) ? "slot" : "wide";
}
/** Two sheets of eight for each: up, down, toward the ball, away from it on the left stick, and the same on the right. L2 blocks, R2 chips. */
const SHEETS: Record<HotKind, [Array<[string, string]>, Array<[string, string]>]> = {
  wide: [[["fade", "Fade"], ["hitch", "Curl"], ["in", "In"], ["out", "Out"], ["post", "Post"], ["comeback", "Comeback"], ["slant", "Slant"], ["corner", "Corner"]], [["sluggo", "Sluggo"], ["postsit", "Post sit"], ["over", "Deep over"], ["smoke", "Smoke screen"], ["smart", "Smart route"], ["return", "Return"], ["drag", "Drag"], ["stem", "Custom stem"]]],
  slot: [[["go", "Streak"], ["hitch", "Curl"], ["in", "In"], ["speedout", "Speed out"], ["post", "Post"], ["return", "Return"], ["slant", "Slant"], ["corner", "Corner"]], [["slotfade", "Slot fade"], ["short", "Short cross"], ["cross", "Deep cross"], ["flat", "Flat"], ["smart", "Smart route"], ["zig", "Zig"], ["drag", "Drag"], ["stem", "Custom stem"]]],
  end: [[["go", "Streak"], ["hitch", "Curl"], ["in", "In"], ["out", "Out"], ["post", "Post"], ["nod", "Stick nod"], ["slant", "Slant"], ["corner", "Corner"]], [["wheel", "Wheel"], ["zig", "Zig"], ["cross", "Deep cross"], ["return", "Return"], ["smart", "Smart route"], ["release", "Block and release"], ["drag", "Drag"], ["stem", "Custom stem"]]],
  back: [[["go", "Streak"], ["hitch", "Curl"], ["swingIn", "Swing"], ["flat", "Flat"], ["option", "Triple option"], ["release", "Block and release"], ["texas", "Texas"], ["wheel", "Wheel"]], [["post", "Post"], ["corner", "Corner"], ["in", "In"], ["out", "Out"], ["smart", "Smart route"], ["swingOut", "Swing wide"], ["over", "Across"], ["stem", "Custom stem"]]],
};
export function hotMenu(kind: HotKind, x: number, leaf: 0 | 1, title: string): Menu {
  // Toward the ball is to the right for a man on the left. A back in the middle counts as one on the right.
  const inward = x < 0 ? "right" : "left", outward = x < 0 ? "left" : "right", keys = ["up", "down", inward, outward, "rup", "rdown", `r${inward}`, `r${outward}`] as Pick[];
  return { id: "route", title, leaf, options: [...SHEETS[kind][leaf].map(([route, text], n) => ({ key: keys[n], text, route })), { key: "l2", text: "Pass block", route: "block" }, { key: "r2", text: "Chip and release", route: "chip" }, { key: "r1", text: leaf ? "First sheet" : "More routes" }] };
}
export const STEM: Menu = { id: "stem", title: "Custom stem", options: [{ key: "up", text: "A yard deeper" }, { key: "down", text: "A yard shorter" }, { key: "cross", text: "That's it" }] };
/** The same route with its break so many yards deeper or shallower. The break is the last turn he makes; what comes after moves with it. */
export function restem(job: OffJob, by: number): OffJob {
  if (job.do !== "route" || job.pts.length < 2) return job;
  const at = Math.max(0, job.pts.length - 2), was = job.pts[at].y, dy = Math.max(1.5, Math.min(34, was + by)) - was;
  return { ...job, pts: job.pts.map((p, n) => (n >= at || p.y > was - 2 ? { x: p.x, y: Math.max(1, p.y + dy) } : p)) };
}
/** Yards from the line to where he breaks. */
export const breakOf = (job: OffJob): number => (job.do === "route" && job.pts.length > 1 ? job.pts[job.pts.length - 2].y : 0);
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
    // By his place on the field: "in" is toward the ball.
    case "in": return { do: "route", pts: go([0, 10], [-s * 10, 10.6], [-s * 20, 10.8]) };
    case "out": return { do: "route", pts: go([0, 10], [s * 9, 10.4]) };
    case "speedout": return { do: "route", pts: go([0, 4.5], [s * 2.4, 6.2], [s * 9, 6.4]) };
    case "slant": return hotRoute(at, s > 0 ? "slantL" : "slantR");
    case "post": return { do: "route", pts: go([0, 11.5], [-s * 5, 21], [-s * 10, 36]) };
    case "corner": return { do: "route", pts: go([0, 11.5], [s * 7, 19], [s * 13, 26]) };
    case "drag": return { do: "route", pts: go([-s * 1.5, 2.2], [-s * 9, 3.6], [-s * 24, 4.4]) };
    case "short": return { do: "route", pts: go([0, 3], [-s * 8, 6], [-s * 22, 6.6]) };
    case "cross": return { do: "route", pts: go([0, 5], [-s * 9, 12.5], [-s * 25, 16]) };
    case "over": return { do: "route", pts: go([0, 9], [-s * 9, 16], [-s * 27, 19.5]) };
    case "zig": return { do: "route", pts: go([-s * 0.5, 4], [-s * 3.2, 5.6], [s * 1, 5.4], [s * 8, 5.8]) };
    case "return": return { do: "route", pts: go([-s * 4, 3.6], [-s * 6.5, 4.6], [-s * 1, 4.8], [s * 5, 5]) };
    case "nod": return { do: "route", pts: go([0, 5.5], [s * 1.8, 6.2], [s * 0.6, 9], [-s * 1.5, 30]) };
    case "sluggo": return { do: "route", pts: go([0, 3], [-s * 3.4, 6.4], [-s * 2.4, 10], [s * 0.5, 36]) };
    case "postsit": return { do: "route", pts: go([0, 10.5], [-s * 3.5, 15.5], [-s * 3.2, 14.4]), sit: true };
    case "slotfade": return { do: "route", pts: go([s * 1.5, 5], [s * 6, 15], [s * 8.5, 36]) };
    case "smoke": return { do: "route", pts: go([-s * 0.4, 0.4], [-s * 1.2, -0.6]), sit: true, role: "screen" };
    case "flat": return { do: "route", pts: go([s * 2, 1], [s * 8, 2.6], [s * 13, 3]) };
    case "swingIn": return { do: "route", role: "checkdown", pts: go([-s * 4, -0.6], [-s * 9, 0.4], [-s * 13, 3]) };
    case "swingOut": return { do: "route", role: "checkdown", pts: go([s * 4, -0.6], [s * 9, 0.4], [s * 13, 3]) };
    case "texas": return { do: "route", pts: go([s * 4.5, 2.4], [s * 5.4, 4], [-s * 2, 8], [-s * 8, 12]) };
    case "wheel": return { do: "route", pts: go([s * 4, 0.6], [s * 9.5, 2.4], [s * 12, 7], [s * 12.6, 32]) };
    case "option": return { do: "route", pts: go([0, 3], [s * 0.5, 6.2]), sit: true, vs: { man: go([0, 3], [s * 0.5, 6], [s * 8, 6.8]), zone: go([0, 3], [s * 0.5, 6.2]) } };
    case "release": return { do: "route", delay: 1.35, role: "checkdown", pts: go([s * 1.5, 1.5], [s * 4, 4]), sit: true };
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
