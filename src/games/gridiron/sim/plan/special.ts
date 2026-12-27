/**
 * Special teams plays: punts, field goals, extra points and kickoffs, and what the other side does about them. One format
 * for the built-in ones and the coach's own. The physics, the card art, the play maker and the picker all read it.
 * Positions use the same frame as every other play: yards from the ball, y toward the end zone the kick goes to.
 */
import type { DefPlan, DefPlanPlayer, Exchange, OffJob, OffRole, PlanIssue, PlayPlan, Pt } from "./types";

export type SpecialUse = "punt" | "fg" | "pat" | "kickoff" | "puntret" | "kickret" | "fgblock";
export const USES: readonly SpecialUse[] = ["punt", "puntret", "fg", "pat", "fgblock", "kickoff", "kickret"];
export const USE_NAME: Record<SpecialUse, string> = { punt: "Punt", puntret: "Punt return", fg: "Field goal", pat: "Extra point", fgblock: "Kick block", kickoff: "Kickoff", kickret: "Kick return" };
/** The side that kicks. The others answer it. */
export const kicks = (u: SpecialUse) => u === "punt" || u === "fg" || u === "pat" || u === "kickoff";
export const placed = (u: SpecialUse) => u === "fg" || u === "pat";

export type SpecialJob =
  | { do: "kick" }
  /** Kneels and puts the ball down. */
  | { do: "hold" }
  /** Blocks until the ball is gone, then runs down his lane. */
  | { do: "protect"; lane?: number; /** Lets his man go and leaves before the ball is kicked. */ early?: boolean }
  /** Goes the moment he may: through these points, then to the ball, `lane` yards to one side of it until he is close. */
  | { do: "cover"; lane?: number; pts?: Pt[]; /** Stays in his lane so nothing gets outside him. */ contain?: boolean }
  /** Comes after the kick through this spot. */
  | { do: "rush"; lane: Pt }
  /** Stays on one man of the kicking team, by index. */
  | { do: "jam"; on: number }
  /** Sets up here and blocks for the return. Drawn against where the returner waits; it moves with the ball. */
  | { do: "wall"; at: Pt }
  /** Stays home and watches for a fake. */
  | { do: "stay" }
  /** Fields the kick and runs through these points, drawn against where he waits. */
  | { do: "return"; pts: Pt[] }
  /** Fakes: a receiver, the man who runs, and the man who throws. */
  | { do: "route"; pts: Pt[] }
  | { do: "carry"; pts: Pt[] }
  | { do: "throw"; depth: number; roll?: -1 | 1 };
export type SpecialDo = SpecialJob["do"];

export interface SpecialMan { at: Pt; job: SpecialJob }
export type Boot = "deep" | "high" | "corner" | "short" | "squib" | "onside";
/** Where the kick goes: how, and to which side (0 is wherever the kicker likes). */
/** How the ball turns. `back` sits down where it lands, `roll` runs on, `knuckle` wobbles and is hard to catch. */
export type Spin = "spiral" | "back" | "roll" | "knuckle";
export interface Aim {
  kind: Boot;
  way: -1 | 0 | 1;
  /** Drawn by hand: where it comes down (yards from the middle of the field and past the ball), the angle it leaves at in degrees, and how it bends, -1 left to 1 right. */
  to?: Pt;
  /** Aimed by hand for this snap: nobody moves it back inside the field. */
  own?: boolean;
  loft?: number;
  curve?: number;
  spin?: Spin;
  /** The punter runs this way first and kicks on the move. */
  run?: -1 | 1;
}
/** Never kicked at all. The ball is snapped to `snapTo`, who may give it to someone, and then it is run or thrown. */
export interface Fake { snapTo: number; passer: number | null; reads: number[]; give?: { to: number; at: number; kind: "handoff" | "pitch" } }
/** Something between the returner and another man: a real reverse, a pretend one, or a toss across the field. */
export interface Swap { to: number; kind: "reverse" | "fake" | "lateral" }

export interface SpecialPlan {
  id: string;
  name: string;
  use: SpecialUse;
  /**
   * Eleven men. Kicking from scrimmage: 0 the kicker, 1 to 5 the line from left to right with the snapper in the middle,
   * 6 and 7 the ends, 8 the up man (punt) or left wing, 9 and 10 the gunners (punt), 9 the right wing and 10 the holder
   * (place kicks). Kickoffs: 0 the kicker, then left to right. Returns: 0 the first returner.
   */
  players: SpecialMan[];
  aim?: Aim;
  fake?: Fake;
  swap?: Swap;
  /** What the returner does under pressure. Left out, he decides. */
  field?: "fair" | "run";
}

const cent = (v: number) => Math.round(v * 100) / 100;
const pt = (x: number, y: number): Pt => ({ x: cent(x), y: cent(y) });
const man = (x: number, y: number, job: SpecialJob): SpecialMan => ({ at: pt(x, y), job });
const change = (p: SpecialMan[], more: Record<number, Partial<SpecialMan>>): SpecialMan[] => p.map((m, i) => (more[i] ? { ...m, ...more[i] } : m));

// ---------------------------------------------------------------------------
// The formations everything starts from

const PUNT: SpecialMan[] = [
  man(0.4, -14.5, { do: "kick" }),
  ...[-3, -1.5, 0, 1.5, 3].map((x) => man(x, x ? -0.9 : -0.55, { do: "protect" })),
  man(-4.5, -1, { do: "protect" }), man(4.5, -1, { do: "protect" }), man(1.4, -5.5, { do: "protect" }),
  man(-17, -0.8, { do: "cover" }), man(17, -0.8, { do: "cover" }),
];
// Right-footed: he comes from the left, and the holder kneels on the other side of the ball, out of his way.
const PLACE: SpecialMan[] = [
  man(-1.8, -9.6, { do: "kick" }),
  ...[-2.3, -1.1, 0, 1.1, 2.3].map((x) => man(x, x ? -0.8 : -0.55, { do: "protect" })),
  man(-3.5, -0.8, { do: "protect" }), man(3.5, -0.8, { do: "protect" }), man(-4.7, -1.5, { do: "protect" }), man(4.7, -1.5, { do: "protect" }),
  man(0.8, -7.1, { do: "hold" }),
];
// The current rules: coverage and blockers line up close together and nobody moves until the ball comes down.
const KICKOFF: SpecialMan[] = [man(-2.2, -7, { do: "kick" }), ...[-21, -16.5, -12, -7.5, -3, 3, 7.5, 12, 16.5, 21].map((x) => man(x, 25, { do: "cover" }))];
const ONSIDE: SpecialMan[] = [man(-1.5, -6, { do: "kick" }), ...[-19, -10, -4, 3, 6, 9, 12, 15, 18, 21].map((x) => man(x, -1.2, { do: "cover" }))];

const PUNT_RET: SpecialMan[] = [
  man(0, 46, { do: "return", pts: [pt(1, 38), pt(0, 28)] }),
  ...[-5.2, -3.2, -1.2, 1.2, 3.2, 5.2].map((x, i) => man(x, 0.9, i % 2 ? { do: "wall", at: pt(x * 1.7, 33) } : { do: "rush", lane: pt(x * 0.55, -4) })),
  man(-3, 5, { do: "wall", at: pt(-4, 36) }), man(3, 5, { do: "wall", at: pt(4, 36) }),
  man(-17, 1.4, { do: "jam", on: 9 }), man(17, 1.4, { do: "jam", on: 10 }),
];
const KICK_RET: SpecialMan[] = [
  man(-5, 62, { do: "return", pts: [pt(-2, 52), pt(0, 40)] }),
  ...[-20, -14.5, -9, -3.5, 3.5, 9, 14.5, 20].map((x) => man(x, 30.6, { do: "wall", at: pt(x * 0.62 - 2, 45) })),
  man(-8, 34, { do: "wall", at: pt(-6, 49) }), man(9, 61, { do: "return", pts: [pt(5, 51), pt(3, 40)] }),
];
const HANDS: SpecialMan[] = [
  man(0, 42, { do: "return", pts: [pt(0, 32)] }),
  ...[-16, -8, -2, 4, 8, 12, 16, 20].map((x) => man(x, 10.8 + (Math.abs(x) % 5) * 0.4, { do: "wall", at: pt(x, 14) })),
  man(10, 17, { do: "wall", at: pt(10, 18) }), man(2, 19, { do: "wall", at: pt(2, 20) }),
];
const BLOCK: SpecialMan[] = [...[0.3, -0.9, 1.6, -2.4, 3, -3.9, 4.4, -5.6, 6].map((x) => man(x, 0.85, { do: "rush", lane: pt(x * 0.55, -4) })), man(-2.5, 5, { do: "stay" }), man(3, 6, { do: "stay" })];

export const BASE: Record<SpecialUse, SpecialMan[]> = { punt: PUNT, fg: PLACE, pat: PLACE, kickoff: KICKOFF, puntret: PUNT_RET, kickret: KICK_RET, fgblock: BLOCK };

// ---------------------------------------------------------------------------
// The built-in book

export interface SpecialDef { plan: SpecialPlan; tagline: string; /** How often a coach goes to it, against the others. */ weight: number }
const book: SpecialDef[] = [];
const add = (use: SpecialUse, id: string, name: string, tagline: string, weight: number, players: SpecialMan[], more: Partial<SpecialPlan> = {}) => book.push({ plan: { id: `st-${use}-${id}`, name, use, players, ...more }, tagline, weight });

add("punt", "standard", "Standard punt", "Protect first, two gunners outside.", 10, PUNT);
add("punt", "max", "Max protect", "Nine men block. Slower getting down the field.", 1, change(PUNT, { 9: { at: pt(-6, -1.6), job: { do: "protect" } }, 10: { at: pt(6, -1.6), job: { do: "protect" } }, 8: { at: pt(1.6, -4.6) } }));
add("punt", "left", "Punt to the left", "Pins the returner against his left sideline.", 3, PUNT, { aim: { kind: "deep", way: -1 } });
add("punt", "right", "Punt to the right", "Pins the returner against the other sideline.", 3, PUNT, { aim: { kind: "deep", way: 1 } });
add("punt", "high", "High and short", "Hang it up there so the coverage arrives with it.", 3, change(PUNT, { 6: { job: { do: "cover" } }, 7: { job: { do: "cover" } } }), { aim: { kind: "high", way: 0 } });
add("punt", "corner", "Coffin corner", "Out of bounds, as close to the goal line as he can.", 1, PUNT, { aim: { kind: "corner", way: 1 } });
add("punt", "four", "Four gunners", "Four men race down the field. Thin up front.", 1, change(PUNT, { 6: { at: pt(-13, -0.8), job: { do: "cover" } }, 7: { at: pt(13, -0.8), job: { do: "cover" } } }));
add("punt", "fake-run", "Fake: up man runs", "A direct snap to the up man, straight behind the guard.", 0.12, change(PUNT, { 0: { job: { do: "kick" } }, 8: { at: pt(1.4, -4.5), job: { do: "carry", pts: [pt(2.2, -1), pt(2.4, 4)] } } }), { fake: { snapTo: 8, passer: null, reads: [] } });
add("punt", "fake-sweep", "Fake: punter keeps it", "He takes two steps like a punt and goes round the end.", 0.08, change(PUNT, { 0: { job: { do: "carry", pts: [pt(2.5, -11), pt(5.6, -3), pt(6, 4)] } }, 7: { job: { do: "protect" } } }), { fake: { snapTo: 0, passer: null, reads: [] } });
add("punt", "fake-pass", "Fake: punter throws", "The right end slips out behind the rush. The gunner clears out.", 0.15, change(PUNT, { 0: { job: { do: "throw", depth: 13, roll: 1 } }, 7: { job: { do: "route", pts: [pt(5, 3), pt(11, 7)] } }, 10: { at: pt(17, -1.4), job: { do: "route", pts: [pt(17, 18)] } }, 9: { at: pt(-17, -1.4) }, 6: { job: { do: "route", pts: [pt(-3, 5), pt(4, 11)] } } }), { fake: { snapTo: 0, passer: 0, reads: [7, 6, 10] } });
add("punt", "fake-up", "Fake: up man throws", "The snap goes to the up man, who lobs it to the end before anybody turns round.", 0.08, change(PUNT, { 8: { at: pt(1.4, -5.5), job: { do: "throw", depth: 7 } }, 7: { job: { do: "route", pts: [pt(5, 3), pt(9, 9)] } }, 6: { job: { do: "route", pts: [pt(-5, 3), pt(-9, 6)] } }, 9: { at: pt(-17, -1.4), job: { do: "route", pts: [pt(-17, 18)] } }, 10: { at: pt(17, -1.4), job: { do: "route", pts: [pt(17, 18)] } } }), { fake: { snapTo: 8, passer: 8, reads: [7, 6] } });

for (const use of ["fg", "pat"] as const) {
  const rare = use === "pat" ? 0.4 : 1;
  add(use, "standard", use === "fg" ? "Standard field goal" : "Standard extra point", "Nine men shoulder to shoulder.", 12, PLACE);
  add(use, "tight", "Tight wings", "The wings tuck in to stop a push up the middle.", 1, change(PLACE, { 8: { at: pt(-4.3, -1.3) }, 9: { at: pt(4.3, -1.3) } }));
  add(use, "fake-pass", "Fake: holder throws", "He stands up and throws to an end running for the corner.", 0.1 * rare, change(PLACE, { 10: { job: { do: "throw", depth: 8 } }, 7: { job: { do: "route", pts: [pt(5, 3), pt(11, 14)] } }, 6: { job: { do: "route", pts: [pt(-4, 3), pt(3, 9), pt(12, 10)] } } }), { fake: { snapTo: 10, passer: 10, reads: [7, 6] } });
  add(use, "fake-run", "Fake: holder keeps it", "Up off his knee and round the right side.", 0.1 * rare, change(PLACE, { 10: { job: { do: "carry", pts: [pt(5, -5), pt(8, -1), pt(9, 4)] } } }), { fake: { snapTo: 10, passer: null, reads: [] } });
  add(use, "fake-toss", "Fake: toss to the kicker", "The holder flips it back and the kicker runs left.", 0.03 * rare, change(PLACE, { 10: { job: { do: "stay" } }, 0: { job: { do: "carry", pts: [pt(-6, -8.6), pt(-9, -3), pt(-10, 3)] } } }), { fake: { snapTo: 10, passer: null, reads: [], give: { to: 0, at: 0.9, kind: "pitch" } } });
}

add("kickoff", "deep", "Deep middle", "As far as he can hit it.", 8, KICKOFF);
add("kickoff", "corner", "Deep corner", "Into the corner, so half the field is out of play.", 3, change(KICKOFF, Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [i, { job: { do: "cover" as const, lane: cent(KICKOFF[i].at.x * 0.4 - 1) } }]))), { aim: { kind: "corner", way: 1 } });
add("kickoff", "short", "Short of the goal line", "No touchback. Make them bring it out.", 2, KICKOFF, { aim: { kind: "short", way: 0 } });
add("kickoff", "cross", "Crossing lanes", "The inside men trade lanes on the way down.", 1, change(KICKOFF, { 4: { job: { do: "cover", lane: 1.4 } }, 5: { job: { do: "cover", lane: 3.4 } }, 6: { job: { do: "cover", lane: -3.4 } }, 7: { job: { do: "cover", lane: -1.4 } } }));
add("kickoff", "squib", "Squib kick", "Low and bouncing. Hard to field and it takes time off the clock.", 0.5, KICKOFF, { aim: { kind: "squib", way: 0 } });
add("kickoff", "onside", "Onside kick", "Ten yards and a scramble. If it fails they start near midfield.", 0, ONSIDE, { aim: { kind: "onside", way: 1 } });

add("puntret", "middle", "Middle return", "Three rush, the rest set up in front of the returner.", 8, PUNT_RET);
add("puntret", "wall", "Wall right", "Everybody forms a wall down the right side. The returner gets behind it.", 4, change(PUNT_RET, { 0: { job: { do: "return", pts: [pt(3, 40), pt(9, 31), pt(15, 18)] } }, 2: { job: { do: "wall", at: pt(11, 24) } }, 4: { job: { do: "wall", at: pt(12, 29) } }, 6: { job: { do: "wall", at: pt(13, 34) } }, 7: { job: { do: "wall", at: pt(12, 38) } }, 8: { job: { do: "wall", at: pt(10, 19) } } }));
add("puntret", "double", "Double the gunners", "Two men on each gunner give him time to catch it.", 2, change(PUNT_RET, { 7: { at: pt(-15.4, 2.4), job: { do: "jam", on: 9 } }, 8: { at: pt(15.4, 2.4), job: { do: "jam", on: 10 } } }));
add("puntret", "block", "Punt block", "Eight men come. Nobody is left to block for a return.", 1.4, change(PUNT_RET, { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, { job: { do: "rush" as const, lane: pt([-5.2, -3.2, -1.2, 1.2, 3.2, 5.2][i - 1] * 0.5, -7.5) } }])), 7: { at: pt(-6.6, 1), job: { do: "rush", lane: pt(-2, -8) } }, 8: { at: pt(6.6, 1), job: { do: "rush", lane: pt(2.6, -8) } } }));
add("puntret", "overload", "Overload right", "Five on one side of the snapper. Someone comes free.", 1, change(PUNT_RET, { 1: { at: pt(-3.2, 0.9), job: { do: "wall", at: pt(-6, 33) } }, 2: { at: pt(-0.9, 0.9), job: { do: "rush", lane: pt(-0.8, -7.5) } }, 3: { at: pt(0.8, 0.9), job: { do: "rush", lane: pt(1.2, -7.5) } }, 4: { at: pt(2.3, 0.9), job: { do: "rush", lane: pt(1.8, -7.5) } }, 5: { at: pt(3.8, 0.9), job: { do: "rush", lane: pt(2.2, -8) } }, 6: { at: pt(5.4, 0.9), job: { do: "rush", lane: pt(2.6, -8) } } }));
add("puntret", "safe", "Punt safe", "Stay home and watch for the fake.", 1.4, change(PUNT_RET, { 2: { job: { do: "stay" } }, 5: { job: { do: "stay" } }, 7: { at: pt(-6, 4.5), job: { do: "stay" } }, 8: { at: pt(6, 4.5), job: { do: "stay" } } }));
add("puntret", "reverse", "Reverse", "He starts right and hands it to a man coming back the other way.", 0.4, change(PUNT_RET, { 0: { job: { do: "return", pts: [pt(4, 41), pt(8, 37)] } }, 7: { at: pt(9, 24), job: { do: "carry", pts: [pt(8, 38), pt(-4, 38), pt(-12, 26)] } }, 2: { job: { do: "wall", at: pt(-12, 30) } }, 4: { job: { do: "wall", at: pt(-11, 25) } } }), { swap: { to: 7, kind: "reverse" } });

add("kickret", "middle", "Middle return", "Double teams inside and a lead blocker.", 8, KICK_RET);
add("kickret", "wall", "Wall right", "The front line folds back into a wall down the right side.", 3, change(KICK_RET, { 0: { job: { do: "return", pts: [pt(6, 57), pt(14, 50), pt(16, 34)] } }, 4: { job: { do: "wall", at: pt(8, 47) } }, 5: { job: { do: "wall", at: pt(11, 43) } }, 6: { job: { do: "wall", at: pt(13, 39) } }, 7: { job: { do: "wall", at: pt(19, 41) } }, 8: { job: { do: "wall", at: pt(20, 36) } }, 9: { job: { do: "wall", at: pt(7, 52) } }, 10: { job: { do: "return", pts: [pt(14, 55), pt(18, 49), pt(20, 34)] } } }));
add("kickret", "wedge", "Three-man lead", "Three men shoulder to shoulder in front of him.", 2, change(KICK_RET, { 4: { job: { do: "wall", at: pt(-5, 51) } }, 5: { job: { do: "wall", at: pt(2, 51) } }, 9: { job: { do: "wall", at: pt(-1.5, 52) } } }));
add("kickret", "reverse", "Reverse", "The two returners cross and one gives it to the other.", 0.4, change(KICK_RET, { 0: { at: pt(-2, 62), job: { do: "return", pts: [pt(2, 58), pt(4, 56)] } }, 10: { at: pt(12, 60), job: { do: "carry", pts: [pt(4, 58), pt(-10, 52), pt(-17, 38)] } }, 1: { job: { do: "wall", at: pt(-20, 40) } }, 2: { job: { do: "wall", at: pt(-14, 42) } }, 3: { job: { do: "wall", at: pt(-11, 45) } } }), { swap: { to: 10, kind: "reverse" } });
add("kickret", "fake", "Fake reverse", "The same look. He keeps it.", 0.8, change(KICK_RET, { 0: { at: pt(-2, 62), job: { do: "return", pts: [pt(2, 58), pt(9, 51), pt(14, 38)] } }, 10: { at: pt(12, 60), job: { do: "carry", pts: [pt(4, 58), pt(-10, 52), pt(-14, 46)] } } }), { swap: { to: 10, kind: "fake" } });
add("kickret", "lateral", "Throwback", "Draw everyone to one side and throw it back across the field.", 0.1, change(KICK_RET, { 0: { at: pt(-2, 62), job: { do: "return", pts: [pt(-12, 56), pt(-15, 52)] } }, 10: { at: pt(9, 62), job: { do: "carry", pts: [pt(13, 60), pt(18, 40)] } }, 6: { job: { do: "wall", at: pt(12, 48) } }, 7: { job: { do: "wall", at: pt(16, 44) } }, 8: { job: { do: "wall", at: pt(20, 42) } } }), { swap: { to: 10, kind: "lateral" } });
add("kickret", "hands", "Hands team", "Sure hands up front for an onside kick.", 0, HANDS);

add("fgblock", "standard", "Edge and middle", "Nine men come. Two stay back.", 8, BLOCK);
add("fgblock", "middle", "Middle push", "Drive the snapper and guards backward and get hands up.", 3, change(BLOCK, Object.fromEntries([-0.55, 0.55, -1.6, 1.6, -2.7, 2.7, -4, 4, 5.6].map((x, i) => [i, { at: pt(x, 0.85), job: { do: "rush" as const, lane: pt(x * 0.3, -5) } }]))));
add("fgblock", "edge", "Off the edge", "Fast men dive from outside while the middle holds.", 3, change(BLOCK, { 7: { at: pt(-6.4, 0.85), job: { do: "rush", lane: pt(-1.3, -4.4) } }, 8: { at: pt(6.4, 0.85), job: { do: "rush", lane: pt(1.7, -4.4) } }, 5: { at: pt(-5.3, 0.9), job: { do: "rush", lane: pt(-2.6, -4) } }, 6: { at: pt(5.3, 0.9), job: { do: "rush", lane: pt(2.6, -4) } } }));
add("fgblock", "safe", "Watch for the fake", "Six rush. The rest cover the ends and wings.", 1.5, change(BLOCK, { 7: { at: pt(-6.5, 2.5), job: { do: "jam", on: 6 } }, 8: { at: pt(6.5, 2.5), job: { do: "jam", on: 7 } }, 5: { at: pt(-5, 4), job: { do: "stay" } }, 9: { at: pt(-4, 7) }, 10: { at: pt(4, 7) } }));

// ---------------------------------------------------------------------------
// The rest of the book: ways to line up crossed with what the kick, the rush or the return is meant to do. Coaches lean on
// the plays above; the light weights here keep these as change-ups. Kicks aimed by hand are left to the player.

type Edit = Record<number, Partial<SpecialMan>>;
const each = (ids: number[], f: (i: number, n: number) => Partial<SpecialMan>): Edit => Object.fromEntries(ids.map((i, n) => [i, f(i, n)]));
const go = { do: "cover" } as const;

const PUNT_SETS: Array<[string, string, string, Edit]> = [
  ["spread", "Spread", "wide splits up front so the blockers can release", each([1, 2, 4, 5, 6, 7], (_, n) => ({ at: pt([-4.2, -2.1, 2.1, 4.2, -6.4, 6.4][n], n > 3 ? -1 : -0.9) }))],
  ["shield", "Shield", "three men in a wall in front of the punter", { 6: { at: pt(-1.6, -7), job: { do: "protect" } }, 8: { at: pt(0.2, -7.2) }, 1: { at: pt(-4.4, -0.8), job: go }, 5: { at: pt(4.4, -0.8), job: go }, 7: { at: pt(6.4, -0.9), job: go }, 9: { at: pt(-9, -0.8) } }],
  ["over", "Gunners right", "both gunners race down the same side", { 9: { at: pt(13, -1.7) } }],
  ["tight", "Tight gunners", "the gunners start in close and are hard to jam", { 9: { at: pt(-8.5, -0.8) }, 10: { at: pt(8.5, -0.8) } }],
];
const PUNT_KICKS: Array<[string, string, string, Aim, number]> = [
  ["mid", "deep", "Kicked down the middle", { kind: "deep", way: 0 }, 0.35], ["left", "left", "Kicked to the left", { kind: "deep", way: -1 }, 0.25], ["right", "right", "Kicked to the right", { kind: "deep", way: 1 }, 0.25], ["high", "sky", "Hung up high", { kind: "high", way: 0 }, 0.3],
  ["coffinl", "coffin left", "Aimed at the left corner", { kind: "corner", way: -1 }, 0.2],
  ["back", "backspin", "It checks up where it lands", { kind: "deep", way: 0, to: pt(3, 39), loft: 56, spin: "back" }, 0], ["knuckle", "knuckler", "It wobbles all the way down", { kind: "deep", way: 0, to: pt(0, 41), loft: 45, spin: "knuckle" }, 0],
  ["hook", "hook right", "It bends away from the returner", { kind: "deep", way: 1, to: pt(17, 40), loft: 48, curve: 0.9, spin: "spiral" }, 0],
  ["rugbyr", "rugby right", "The punter runs right and rolls it", { kind: "deep", way: 1, to: pt(14, 31), loft: 30, spin: "roll", run: 1 }, 0], ["rugbyl", "rugby left", "The punter runs left and rolls it", { kind: "deep", way: -1, to: pt(-14, 31), loft: 30, spin: "roll", run: -1 }, 0],
];
for (const [a, name, how, edit] of PUNT_SETS) for (const [b, word, what, aim, w] of PUNT_KICKS) add("punt", `${a}-${b}`, `${name}, ${word}`, `${what}, with ${how}.`, w, change(PUNT, edit), { aim });
const jet = (x: number): SpecialJob => ({ do: "route", pts: [pt(x, 18)] });
add("punt", "fake-reverse", "Fake: up man sweeps", "A direct snap to the up man, who runs wide right.", 0.05, change(PUNT, { 0: { job: { do: "kick" } }, 8: { at: pt(1.4, -5.2), job: { do: "carry", pts: [pt(5, -4.6), pt(8, -1), pt(9, 5)] } } }), { fake: { snapTo: 8, passer: null, reads: [] } });
add("punt", "fake-counter", "Fake: up man cuts back", "He takes the snap, steps right and slips out the left side.", 0.05, change(PUNT, { 0: { job: { do: "kick" } }, 8: { at: pt(1.4, -4.8), job: { do: "carry", pts: [pt(1.8, -3.6), pt(-1.8, -1.8), pt(-2.4, 4)] } } }), { fake: { snapTo: 8, passer: null, reads: [] } });
add("punt", "fake-gunner", "Fake: throw to the gunner", "One on one outside, and nobody expects the ball.", 0.08, change(PUNT, { 0: { job: { do: "throw", depth: 12 } }, 9: { at: pt(-17, -1.4), job: { do: "route", pts: [pt(-17, 7), pt(-15.5, 6.4)] } }, 10: { at: pt(17, -1.4), job: jet(17) }, 7: { job: { do: "route", pts: [pt(5, 4), pt(9, 6)] } } }), { fake: { snapTo: 0, passer: 0, reads: [9, 7, 10] } });
add("punt", "fake-bomb", "Fake: go deep", "The gunner runs by his man and the punter lets it fly.", 0.03, change(PUNT, { 0: { job: { do: "throw", depth: 13 } }, 10: { at: pt(17, -1.4), job: { do: "route", pts: [pt(17.4, 10), pt(17, 32)] } }, 9: { at: pt(-17, -1.4), job: jet(-17) }, 6: { job: { do: "route", pts: [pt(-4, 4), pt(-7, 7)] } } }), { fake: { snapTo: 0, passer: 0, reads: [10, 6, 9] } });

const PLACE_SETS: Array<[string, string, string, Edit]> = [
  ["wide", "Wide wings", "The wings line up wide to stretch the edge rush.", { 8: { at: pt(-5.4, -1.7) }, 9: { at: pt(5.4, -1.7) } }],
  ["strong", "Extra man right", "A wing crosses over to help on the side they overload.", { 8: { at: pt(6, -1.8) } }],
  ["left", "Extra man left", "A wing crosses over to help on the left.", { 9: { at: pt(-6, -1.8) } }],
  ["squeeze", "Foot to foot", "The whole line closes its gaps.", each([1, 2, 4, 5, 6, 7, 8, 9], (_, n) => ({ at: pt([-2.05, -1, 1, 2.05, -3.1, 3.1, -4.1, 4.1][n], n > 5 ? -1.45 : -0.8) }))],
  ["deepwings", "Deep wings", "The wings drop back to catch anyone who dives inside.", { 8: { at: pt(-4.5, -2.4) }, 9: { at: pt(4.5, -2.4) } }],
];
for (const use of ["fg", "pat"] as const) {
  for (const [id, name, what, edit] of PLACE_SETS) add(use, id, name, what, 0.5, change(PLACE, edit));
  add(use, "fake-sprint", "Fake: holder rolls out", "He takes off to the right with two men to throw to.", 0.05, change(PLACE, { 10: { job: { do: "throw", depth: 7, roll: 1 } }, 7: { job: { do: "route", pts: [pt(4.6, 3), pt(12, 5)] } }, 9: { job: { do: "route", pts: [pt(6, 4), pt(9, 14)] } } }), { fake: { snapTo: 10, passer: 10, reads: [7, 9] } });
  add(use, "fake-wing", "Fake: wing in the flat", "A wing slips outside while everyone crashes in.", 0.05, change(PLACE, { 10: { job: { do: "throw", depth: 8 } }, 8: { job: { do: "route", pts: [pt(-7, 0.5), pt(-13, 4)] } }, 6: { job: { do: "route", pts: [pt(-4, 5), pt(-8, 14)] } } }), { fake: { snapTo: 10, passer: 10, reads: [8, 6] } });
  add(use, "fake-left", "Fake: holder goes left", "Up and around the short side.", 0.04, change(PLACE, { 10: { job: { do: "carry", pts: [pt(-3, -6), pt(-7, -2), pt(-8, 4)] } } }), { fake: { snapTo: 10, passer: null, reads: [] } });
  add(use, "fake-middle", "Fake: straight ahead", "He takes it right behind the snapper.", 0.03, change(PLACE, { 10: { job: { do: "carry", pts: [pt(0.6, -4), pt(0.8, 0), pt(0.8, 5)] } } }), { fake: { snapTo: 10, passer: null, reads: [] } });
}

const lanesOf = (f: (x: number, i: number) => number): Edit => each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (i) => ({ job: { do: "cover", lane: cent(f(KICKOFF[i].at.x, i)) } }));
const KO_SETS: Array<[string, string, string, Edit]> = [
  ["fold", "Fold", "the outside men fold in behind the first wave", lanesOf((x) => (Math.abs(x) > 14 ? x * 0.45 : x * 0.8))],
  ["contain", "Contain", "the two outside men stay wide and turn him back in", { 1: { job: { do: "cover", contain: true } }, 2: { job: { do: "cover", contain: true } }, 9: { job: { do: "cover", contain: true } }, 10: { job: { do: "cover", contain: true } } }],
  ["squeeze", "Squeeze", "everyone narrows the field on the way down", lanesOf((x) => x * 0.5)],
  ["twist", "Twist", "neighbors trade lanes to lose their blockers", lanesOf((x, i) => (i % 2 ? x + 4 : x - 4))],
  ["fast", "Fast middle", "the four inside men run straight at the ball", { 4: { job: { do: "cover", lane: -1.5 } }, 5: { job: { do: "cover", lane: -0.5 } }, 6: { job: { do: "cover", lane: 0.5 } }, 7: { job: { do: "cover", lane: 1.5 } } }],
];
const KO_KICKS: Array<[string, string, string, Aim, number]> = [
  ["deep", "deep", "Kicked as far as it will go", { kind: "deep", way: 0 }, 0.4], ["cl", "corner left", "Kicked to the left corner", { kind: "corner", way: -1 }, 0.3], ["cr", "corner right", "Kicked to the right corner", { kind: "corner", way: 1 }, 0.3], ["short", "short", "Dropped short of the goal line", { kind: "short", way: 0 }, 0.25],
  ["hang", "high hang", "High enough for everyone to get there", { kind: "deep", way: 0, to: pt(0, 61), loft: 55, spin: "back" }, 0], ["drive", "line drive", "Low, fast and bouncing", { kind: "deep", way: -1, to: pt(-8, 50), loft: 27, spin: "roll" }, 0], ["hook", "hook right", "It starts at one man and ends at nobody", { kind: "deep", way: 1, to: pt(16, 58), loft: 45, curve: 0.9, spin: "roll" }, 0], ["knuckle", "knuckler", "It dances on the way down", { kind: "deep", way: 0, to: pt(0, 57), loft: 44, spin: "knuckle" }, 0],
];
for (const [a, name, how, edit] of KO_SETS) for (const [b, word, what, aim, w] of KO_KICKS) add("kickoff", `${a}-${b}`, `${name}, ${word}`, `${what} while ${how}.`, w, change(KICKOFF, edit), { aim });
add("kickoff", "onside-left", "Onside kick left", "The same scramble, on the other side.", 0, ONSIDE.map((m) => (m.job.do === "kick" ? m : man(-m.at.x, m.at.y, m.job))), { aim: { kind: "onside", way: -1 } });
add("kickoff", "squib-left", "Squib left", "Along the ground to the left.", 0.2, KICKOFF, { aim: { kind: "squib", way: -1 } });
add("kickoff", "squib-right", "Squib right", "Along the ground to the right.", 0.2, KICKOFF, { aim: { kind: "squib", way: 1 } });

const PR_PATHS: Array<[string, string, string, Pt[], number]> = [
  ["left", "left", "He takes it up the left side", [pt(-4, 40), pt(-10, 31), pt(-15, 18)], -10], ["right", "right", "He takes it up the right side", [pt(4, 40), pt(10, 31), pt(15, 18)], 10], ["mid", "middle", "He goes straight up the middle", [pt(0, 38), pt(0, 26)], 0],
  ["cutl", "cut back left", "He starts right and cuts back", [pt(5, 41), pt(2, 34), pt(-9, 24)], -7], ["cutr", "cut back right", "He starts left and cuts back", [pt(-5, 41), pt(-2, 34), pt(9, 24)], 7],
];
const LINE6 = [-5.2, -3.2, -1.2, 1.2, 3.2, 5.2];
const PR_SETS: Array<[string, string, string, (x: number) => Edit, number]> = [
  ["hold", "Hold up", "everyone blocks and nobody rushes", (x) => ({ ...each([1, 2, 3, 4, 5, 6], (_, n) => ({ job: { do: "wall", at: pt(x + LINE6[n] * 1.5, 31) } })), 7: { job: { do: "wall", at: pt(x - 3, 37) } }, 8: { job: { do: "wall", at: pt(x + 3, 37) } } }), 0.5],
  ["four", "Four rush", "four go after the punter", (x) => ({ ...each([1, 3, 4, 6], (i) => ({ job: { do: "rush", lane: pt(LINE6[i - 1] * 0.5, -6) } })), 2: { job: { do: "wall", at: pt(x - 4, 31) } }, 5: { job: { do: "wall", at: pt(x + 4, 31) } }, 7: { job: { do: "wall", at: pt(x - 2.5, 36) } }, 8: { job: { do: "wall", at: pt(x + 2.5, 36) } } }), 0.5],
  ["vice", "Vice", "two men on each gunner", (x) => ({ 7: { at: pt(-15.4, 2.4), job: { do: "jam", on: 9 } }, 8: { at: pt(15.4, 2.4), job: { do: "jam", on: 10 } }, ...each([2, 4, 6], (_, n) => ({ job: { do: "wall", at: pt(x + (n - 1) * 4, 33) } })) }), 0.4],
  ["middle6", "Middle push", "three men shove the snapper back into the punter", (x) => ({ ...each([2, 3, 4], (_, n) => ({ at: pt((n - 1) * 1.3, 0.9), job: { do: "rush", lane: pt((n - 1) * 0.6, -6) } })), 1: { job: { do: "wall", at: pt(x - 5, 32) } }, 5: { job: { do: "wall", at: pt(x + 2, 32) } }, 6: { job: { do: "wall", at: pt(x + 5, 32) } } }), 0.4],
  ["edges", "Edge rush", "two fast men come off the ends", (x) => ({ 1: { at: pt(-6.6, 0.9), job: { do: "rush", lane: pt(-2, -8) } }, 6: { at: pt(6.6, 0.9), job: { do: "rush", lane: pt(2.6, -8) } }, ...each([2, 3, 4, 5], (_, n) => ({ job: { do: "wall", at: pt(x + (n - 1.5) * 4, 32) } })) }), 0.4],
];
for (const [a, name, how, edit, w] of PR_SETS) for (const [b, word, what, pts, x] of PR_PATHS) add("puntret", `${a}-${b}`, `${name}, ${word}`, `${what} while ${how}.`, w / 2, change(PUNT_RET, { ...edit(x), 0: { job: { do: "return", pts } } }));
add("puntret", "fair", "Fair catch", "Catch it and take the ball there.", 0.3, PUNT_RET, { field: "fair" });

const FRONT8 = KICK_RET.slice(1, 9).map((m) => m.at.x);
const KR_PATHS: Array<[string, string, string, Pt[], number]> = [
  ["left", "left", "Up the left side", [pt(-9, 56), pt(-15, 48), pt(-17, 34)], -12], ["right", "right", "Up the right side", [pt(3, 56), pt(12, 48), pt(16, 34)], 11], ["mid", "middle", "Straight ahead", [pt(-1, 52), pt(0, 38)], 0],
  ["seaml", "left seam", "Between the numbers and the hash on the left", [pt(-5, 53), pt(-7, 38)], -6], ["seamr", "right seam", "Between the numbers and the hash on the right", [pt(3, 53), pt(7, 38)], 6],
];
const KR_SETS: Array<[string, string, string, (x: number) => Edit]> = [
  ["double", "Double teams", "pairs of blockers move two men out of the way", (x) => each([1, 2, 3, 4, 5, 6, 7, 8], (_, n) => ({ job: { do: "wall", at: pt(x * 0.6 + [-13, -11.4, -4, -2.2, 2.2, 4, 11.4, 13][n], 43 + (n % 2) * 1.4) } }))],
  ["trap", "Trap", "one man is let through and hit from the side", (x) => ({ ...each([1, 2, 3, 6, 7, 8], (_, n) => ({ job: { do: "wall", at: pt(x * 0.5 + [FRONT8[0], FRONT8[1], FRONT8[2], FRONT8[5], FRONT8[6], FRONT8[7]][n] * 0.7, 43) } })), 4: { job: { do: "wall", at: pt(x + 3, 47) } }, 5: { job: { do: "wall", at: pt(x - 3, 47) } } })],
  ["convoy", "Convoy", "four blockers drop back and run in front of him", (x) => each([3, 4, 5, 6, 9], (_, n) => ({ job: { do: "wall", at: pt(x * 0.7 + (n - 2) * 2.6, 51 - Math.abs(n - 2) * 0.8) } }))],
  ["spread", "Spread", "blockers stay wide and open the middle", (x) => each([1, 2, 3, 4, 5, 6, 7, 8], (_, n) => ({ job: { do: "wall", at: pt(FRONT8[n] * 0.95 + x * 0.15, 40) } }))],
];
for (const [a, name, how, edit] of KR_SETS) for (const [b, word, what, pts, x] of KR_PATHS) add("kickret", `${a}-${b}`, `${name}, ${word}`, `${what} while ${how}.`, 0.25, change(KICK_RET, { ...edit(x), 0: { job: { do: "return", pts } } }));

const BLOCKS: Array<[string, string, string, Edit]> = [
  ["left", "Overload left", "Six men on the left of the snapper. Somebody is unblocked.", each([0, 1, 2, 3, 4, 5, 6, 7, 8], (_, n) => { const x = [-0.6, 0.6, -1.6, -2.6, 1.8, -3.7, 3.2, -4.9, -6.1][n]; return { at: pt(x, 0.85), job: { do: "rush", lane: pt(x * 0.45, -4.6) } }; })],
  ["right", "Overload right", "Six men on the right of the snapper. Somebody is unblocked.", each([0, 1, 2, 3, 4, 5, 6, 7, 8], (_, n) => { const x = [0.6, -0.6, 1.6, 2.6, -1.8, 3.7, -3.2, 4.9, 6.1][n]; return { at: pt(x, 0.85), job: { do: "rush", lane: pt(x * 0.45, -4.6) } }; })],
  ["ten", "Ten men", "One man stays home. Everybody else goes.", { 9: { at: pt(-0.4, 2.2), job: { do: "rush", lane: pt(-0.2, -5) } } }],
  ["jump", "Hands up", "The inside men stop short and jump.", each([0, 1, 2, 3], (_, n) => ({ job: { do: "rush", lane: pt([0.3, -0.9, 1.6, -2.4][n], -1.4) } }))],
  ["aim", "Two on the guard", "Two men drive the same guard back into the kicker's path.", { 2: { at: pt(1.4, 0.85), job: { do: "rush", lane: pt(0.6, -5.4) } }, 4: { at: pt(2.4, 0.85), job: { do: "rush", lane: pt(0.9, -5.4) } } }],
  ["contain", "Ends stay home", "The middle pushes while both ends watch for the holder to run.", { 7: { at: pt(-6.2, 1.2), job: { do: "stay" } }, 8: { at: pt(6.2, 1.2), job: { do: "stay" } } }],
  ["cross", "Cross rush", "The men over the ends trade places at the snap.", { 5: { job: { do: "rush", lane: pt(-0.8, -4.8) } }, 7: { job: { do: "rush", lane: pt(-3.2, -4) } }, 6: { job: { do: "rush", lane: pt(0.8, -4.8) } }, 8: { job: { do: "rush", lane: pt(3.2, -4) } } }],
  ["back", "Man deep", "One man goes deep to bring back a short one.", { 10: { at: pt(0, 36), job: { do: "stay" } } }],
];
for (const [id, name, what, edit] of BLOCKS) add("fgblock", id, name, what, 0.4, change(BLOCK, edit));

export const SPECIAL_BOOK: readonly SpecialDef[] = book;
const byUse = new Map<SpecialUse, SpecialDef[]>();
const byId = new Map(book.map((d) => [d.plan.id, d.plan]));
export const bookFor = (use: SpecialUse): SpecialDef[] => { let l = byUse.get(use); if (!l) byUse.set(use, (l = book.filter((d) => d.plan.use === use))); return l; };
export const specialById = (id: string): SpecialPlan | undefined => byId.get(id);
export const standard = (use: SpecialUse, onside = false): SpecialPlan => specialById(onside ? (use === "kickoff" ? "st-kickoff-onside" : "st-kickret-hands") : bookFor(use)[0].plan.id)!;

// ---------------------------------------------------------------------------
// Changing one

const mapPts = (j: SpecialJob, f: (p: Pt) => Pt): SpecialJob => {
  if (j.do === "rush") return { ...j, lane: f(j.lane) };
  if (j.do === "wall") return { ...j, at: f(j.at) };
  if (j.do === "return" || j.do === "route" || j.do === "carry") return { ...j, pts: j.pts.map(f) };
  if (j.do === "cover") return { ...j, ...(j.pts ? { pts: j.pts.map(f) } : {}) };
  return j;
};

/** Left and right traded. A right-footed kicker still comes from the left. */
export function flipSpecial(p: SpecialPlan): SpecialPlan {
  const m = (q: Pt): Pt => pt(-q.x || 0, q.y);
  const turn = (j: SpecialJob): SpecialJob => {
    const k = mapPts(j, m);
    if ((k.do === "cover" || k.do === "protect") && k.lane !== undefined) return { ...k, lane: -k.lane };
    if (k.do === "throw" && k.roll) return { ...k, roll: -k.roll as -1 | 1 };
    if (k.do === "jam") return { ...k, on: swapSide(k.on, p.use === "puntret" ? "punt" : "fg") };
    return k;
  };
  const from = p.players.map((_, i) => (kicks(p.use) ? swapSide(i, p.use) : i));
  const fixed = (i: number) => placed(p.use) && (i === 0 || i === 10);
  const players = p.players.map((x, i): SpecialMan => (fixed(i) ? { at: x.at, job: turn(x.job) } : { at: m(p.players[from[i]].at), job: turn(p.players[from[i]].job) }));
  const id = (i: number) => from[i];
  return {
    ...p, players, ...(p.aim ? { aim: { ...p.aim, way: (-p.aim.way || 0) as Aim["way"], ...(p.aim.to ? { to: { x: -p.aim.to.x || 0, y: p.aim.to.y } } : {}), ...(p.aim.curve ? { curve: -p.aim.curve } : {}), ...(p.aim.run ? { run: (-p.aim.run) as -1 | 1 } : {}) } } : {}),
    ...(p.fake ? { fake: { ...p.fake, snapTo: id(p.fake.snapTo), passer: p.fake.passer === null ? null : id(p.fake.passer), reads: p.fake.reads.map(id), ...(p.fake.give ? { give: { ...p.fake.give, to: id(p.fake.give.to) } } : {}) } } : {}),
  };
}
/** Who plays the same spot on the other side. */
function swapSide(i: number, use: SpecialUse): number {
  if (use === "kickoff") return i === 0 ? 0 : 11 - i;
  if (i >= 1 && i <= 5) return 6 - i;
  if (i === 6 || i === 7) return 13 - i;
  if (use === "punt") return i === 9 || i === 10 ? 19 - i : i;
  return i === 8 || i === 9 ? 17 - i : i;
}

/** Everyone kept inside the sidelines when the ball is on a hash. `ballY` is yards from the kicking team's left sideline. */
export function fitSpecial(p: SpecialPlan, ballY: number): SpecialPlan {
  const f = (q: Pt): Pt => pt(Math.min(51.9 - ballY, Math.max(1.4 - ballY, q.x)), q.y);
  return { ...p, players: p.players.map((x) => ({ at: f(x.at), job: mapPts(x.job, f) })) };
}

// ---------------------------------------------------------------------------
// What the rest of the game reads

const ROLES: OffRole[] = ["QB", "LT", "LG", "C", "RG", "RT", "TE", "TE", "FB", "WR", "WR"];
const isLine = (i: number) => i >= 1 && i <= 5;

/** The kicking side on the format of every other play. A fake comes back as the run or pass it really is. */
export function playOf(p: SpecialPlan): PlayPlan {
  const side = p.aim?.way || 1;
  const f = p.fake;
  const place = placed(p.use);
  const job = (m: SpecialMan, i: number): OffJob => {
    const j = m.job;
    if (!f) return { do: "block", style: "pass" };
    if (j.do === "route" || j.do === "carry") return { do: j.do, pts: j.pts };
    if (j.do === "throw") return { do: "pass", depth: j.depth, ...(j.roll ? { roll: j.roll } : {}) };
    if (j.do === "cover" && !isLine(i)) return { do: "route", pts: j.pts?.length ? j.pts : [pt(m.at.x, 14)], role: "clear" };
    // The kicker goes through the motions.
    if (j.do === "kick" && place && f.passer !== null) return { do: "block", style: "pass" };
    if (j.do === "kick") return { do: "fake", pts: [pt(place ? -0.3 : m.at.x, m.at.y + 2.4)] };
    if (j.do === "hold" || j.do === "stay") return { do: "fake", pts: [pt(m.at.x + 0.3, m.at.y)] };
    return { do: "block", style: f.passer === null ? "run" : "pass" };
  };
  const exchanges: Exchange[] = f?.give ? [{ kind: f.give.kind, from: f.snapTo, to: f.give.to, at: f.give.at }] : [];
  const throws = f && f.passer !== null;
  return {
    id: p.id, name: p.name, formation: USE_NAME[p.use], personnel: "11", kind: throws ? "pass" : "run", side: side === -1 ? -1 : 1, snapTo: f ? f.snapTo : place ? 10 : 0,
    passer: f ? f.passer : null, reads: throws ? f.reads : [], timing: throws ? (place ? 1.1 : 1.4) : 0, exchanges, ...(f ? { trick: 0.7 } : {}),
    players: p.players.map((m, i) => ({ role: ROLES[i], at: m.at, job: job(m, i) })),
  };
}
/** The other side, as a defense: what it does if the kick turns out to be a fake. */
export function defenseOf(p: SpecialPlan): DefPlan {
  return {
    name: p.name, pkg: "", call: "", shell: "",
    players: p.players.map((m): DefPlanPlayer => {
      const j = m.job;
      const deep = m.at.y > 15;
      // They come for a kick, hands up, and need a moment to see that the ball is still there.
      if (j.do === "rush") return { role: "LB", at: m.at, job: { do: "rush", lane: j.lane, ...(p.use === "fgblock" ? { delay: 0.2 } : {}) } };
      if (j.do === "jam") return { role: "CB", at: m.at, job: { do: "man", on: j.on } };
      return { role: deep ? "FS" : "LB", at: m.at, job: { do: "zone", at: deep ? pt(0, Math.min(24, m.at.y)) : pt(m.at.x, Math.max(5, Math.min(9, m.at.y + 4))), w: deep ? 30 : 10, h: deep ? 14 : 9, ...(deep ? { deep: true } : {}) } };
    }),
  };
}

/** How a play leans, for the quick simulation and the cards. Everything is 0 for the standard one. */
export interface Lean { rush: number; protect: number; cover: number; wall: number; watch: number }
const count = (p: SpecialPlan, k: SpecialDo) => p.players.filter((m) => m.job.do === k).length;
export function leanOf(p: SpecialPlan): Lean {
  const base = standard(p.use, p.aim?.kind === "onside" || p.id === "st-kickret-hands");
  const d = (k: SpecialDo) => count(p, k) - count(base, k);
  return { rush: d("rush"), protect: d("protect"), cover: d("cover"), wall: d("wall") + d("jam"), watch: count(p, "stay") + (p.use === "fgblock" ? count(p, "jam") : 0) };
}

// ---------------------------------------------------------------------------
// Words and rules

const LINE = ["Left tackle", "Left guard", "Long snapper", "Right guard", "Right tackle"];
export function manName(p: Pick<SpecialPlan, "use" | "players">, i: number): string {
  if (p.use === "punt") return ["Punter", ...LINE, "Left end", "Right end", "Up man", "Left gunner", "Right gunner"][i];
  if (placed(p.use)) return ["Kicker", ...LINE, "Left end", "Right end", "Left wing", "Right wing", "Holder"][i];
  if (p.use === "kickoff") return i === 0 ? "Kicker" : `Coverage ${i}`;
  if (p.use === "fgblock") return p.players[i].job.do === "rush" ? `Rusher ${i + 1}` : `Safety ${i + 1}`;
  if (i === 0) return "Returner";
  return p.use === "kickret" && i === 10 ? "Second returner" : `Blocker ${i}`;
}
export const manMark = (p: Pick<SpecialPlan, "use">, i: number): string => (p.use === "punt" ? "P     EEUGG"[i] : placed(p.use) ? "K     EEWWH"[i] : i === 0 ? (p.use === "kickoff" ? "K" : p.use === "fgblock" ? "" : "R") : i === 10 && p.use === "kickret" ? "R" : "").trim();

export function jobWords(p: SpecialPlan, i: number): string {
  const j = p.players[i].job;
  switch (j.do) {
    case "kick": return p.fake ? "Pretends to kick" : p.aim?.to ? "Puts it where it is drawn" : { deep: "Kicks it deep", high: "Kicks it high and short", corner: "Aims for the corner", short: "Lands it short of the goal line", squib: "Kicks it low", onside: "Kicks it ten yards" }[p.aim?.kind ?? "deep"];
    case "hold": return "Holds";
    case "protect": return p.fake || placed(p.use) ? "Blocks" : "Blocks, then covers";
    case "cover": return "Covers the kick";
    case "rush": return "Goes for the block";
    case "jam": return `Stays on the ${manName({ use: p.use === "puntret" ? "punt" : p.use === "kickret" ? "kickoff" : "fg", players: BASE.punt }, j.on).toLowerCase()}`;
    case "wall": return "Blocks for the return";
    case "stay": return p.fake ? "Stays put" : "Watches for a fake";
    case "return": return p.swap ? { reverse: "Fields it and hands it off", fake: "Fields it, fakes the reverse and keeps it", lateral: "Fields it and throws it back" }[p.swap.kind] : "Fields it and returns it";
    case "route": return "Runs a route";
    case "carry": return kicks(p.use) ? "Runs with it" : p.swap?.kind === "fake" ? "Fakes the reverse" : "Gets the ball and returns it";
    default: return j.roll ? "Rolls out and throws" : "Throws";
  }
}
export function specialText(p: SpecialPlan): string {
  const n = (k: SpecialDo, one: string, many = one) => { const c = count(p, k); return c ? `${c} ${c === 1 ? one : many}` : ""; };
  const parts = p.fake ? [`Fake ${USE_NAME[p.use].toLowerCase()}`, `${manName(p, p.fake.passer ?? p.fake.give?.to ?? p.fake.snapTo).toLowerCase()} ${p.fake.passer === null ? "runs" : "throws"}`]
    : kicks(p.use) ? [jobWords(p, 0), n("protect", "blocks", "block"), n("cover", "goes at once", "go at once")] : [n("rush", "rushes", "rush"), n("jam", "on the gunners"), n("wall", "blocks for the return", "block for the return"), n("stay", "stays home", "stay home"), p.swap ? { reverse: "a reverse", fake: "a fake reverse", lateral: "a throwback" }[p.swap.kind] : ""];
  return `${parts.filter(Boolean).join(", ")}.`;
}

/** What breaks the rules, in plain words. */
export function checkSpecial(p: SpecialPlan): PlanIssue[] {
  const out: PlanIssue[] = [];
  const say = (code: string, message: string, who?: number, fix?: string) => out.push({ code, message, who, fix });
  const ps = p.players;
  if (ps.length !== 11) { say("count", `You need 11 players. This play has ${ps.length}.`); return out; }
  for (let i = 0; i < 11; i++) for (let k = i + 1; k < 11; k++) {
    const [a, b] = [ps[i].at, ps[k].at];
    if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < 0.64) { say("overlap", `The ${manName(p, i).toLowerCase()} and the ${manName(p, k).toLowerCase()} are standing in the same place.`, k, "Move one of them."); i = 11; break; }
  }
  if (p.use === "punt" || placed(p.use)) {
    ps.forEach((m, i) => { if (m.at.y > -0.3) say("over", `The ${manName(p, i).toLowerCase()} is over the line.`, i, "Move him back behind it."); });
    const line = ps.map((_, i) => i).filter((i) => i > 0 && ps[i].at.y > -1.1);
    if (line.length < 7) say("line", `Only ${line.length} players are on the line. The rules ask for at least seven.`, undefined, "Move an end or a gunner up to the line.");
    if (p.use === "punt" && !p.fake && ps[0].at.y > -9) say("depth", "The punter is too close. The rush would be on him before he got it away.", 0, "Move him back to about 14 yards.");
    if (placed(p.use) && !p.fake) {
      const h = ps[10].at;
      if (Math.abs(h.x - 0.8) > 1.2 || Math.abs(h.y + 7.1) > 1) say("hold", "The holder has to kneel seven yards behind the snapper.", 10, "Put him back.");
      const k = ps[0].at;
      if ((k.x + 1.8) ** 2 + (k.y + 9.6) ** 2 > 2.5) say("steps", "The kicker's steps do not reach the ball from there.", 0, "Put him back.");
    }
    const f = p.fake;
    if (f) {
      const edge = [line.reduce((a, b) => (ps[b].at.x < ps[a].at.x ? b : a), line[0]), line.reduce((a, b) => (ps[b].at.x > ps[a].at.x ? b : a), line[0])];
      if (f.passer !== null && !f.reads.length) say("noreads", "Somebody has to be open for the pass.", undefined, "Give an end, a wing or a gunner a route.");
      for (const r of f.reads) {
        if (isLine(r)) say("lineman", `The ${manName(p, r).toLowerCase()} is a lineman and cannot catch a pass.`, r, "Throw to someone else.");
        else if (ps[r].at.y > -1.1 && !edge.includes(r)) say("covered", `The ${manName(p, r).toLowerCase()} has a man outside him on the line, so he may not catch a pass.`, r, "Move him a step back off the line.");
        else if (r === f.passer) say("selfthrow", "He cannot throw it to himself.", r);
      }
      const runs = f.passer ?? f.give?.to ?? f.snapTo;
      if (isLine(f.snapTo) || isLine(runs)) say("lineball", "A lineman cannot take the ball.", isLine(f.snapTo) ? f.snapTo : runs);
      if (f.passer !== null && f.passer !== (f.give?.to ?? f.snapTo)) say("nothrow", `The ${manName(p, f.passer).toLowerCase()} never gets the ball to throw it.`, f.passer);
    }
  } else if (p.use === "kickoff") {
    if (ps[0].at.y > -2) say("steps", "The kicker needs a run-up.", 0, "Move him back.");
    if (p.aim?.kind === "onside") ps.forEach((m, i) => { if (i && m.at.y > -0.3) say("over", "Everyone has to be behind the ball on an onside kick.", i, "Move him back."); });
    else if (ps.some((m, i) => i > 0 && Math.abs(m.at.y - 25) > 0.6)) say("restrain", "Everyone but the kicker lines up on their 40, 25 yards ahead of the ball.", ps.findIndex((m, i) => i > 0 && Math.abs(m.at.y - 25) > 0.6), "Line them up.");
  } else {
    ps.forEach((m, i) => { if (m.at.y < 0.4) say("offside", `The ${manName(p, i).toLowerCase()} is over the line.`, i, "Move him back."); });
    if (p.use !== "fgblock" && !ps.some((m) => m.job.do === "return")) say("noreturn", "Nobody is back to field the kick.", 0, "Send someone back.");
    if (p.use === "kickret" && ps.filter((m) => m.at.y > 25).length > 3) {
      const front = ps.filter((m) => m.at.y >= 29.9 && m.at.y <= 35.1).length;
      if (ps.some((m) => m.at.y < 29.9)) say("restrain", "Blockers wait between their 30 and 35.", ps.findIndex((m) => m.at.y < 29.9), "Move them back.");
      else if (front < 7) say("setup", `Only ${front} men are in the setup zone. The rules ask for at least seven between the 30 and 35.`, undefined, "Bring blockers up.");
    }
    if (p.swap && (p.swap.to === 0 || !ps[p.swap.to])) say("swap", "Choose who gets the ball from the returner.", 0);
  }
  return out;
}
