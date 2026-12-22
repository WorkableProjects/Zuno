/** Bigger moves for the play editor: whole alignments, double moves, and tricks added to any play in one tap. */
import { LINE_X, checkPlan } from "../sim/plan/build";
import type { OffJob, PlanPlayer, PlayPlan, Pt } from "../sim/plan/types";
import { spotAt } from "./art";
import { addExchange, addFake, addLateral, endWith, giveRoutes, isLine, moveMan, onField, repair, setJob, setMotion, setRoute, setSnap, settleKind } from "./editPlan";

const pt = (x: number, y: number): Pt => ({ x, y });
const ON = -0.75;
const OFF = -1.9;

/** Mends whatever a big change broke, one rule at a time, the way the coach could by hand. */
export function mend(plan: PlayPlan): PlayPlan {
  let p = plan;
  for (let k = 0; k < 8; k++) {
    const fix = checkPlan(p).map((i) => repair(p, i)).find(Boolean);
    if (!fix) break;
    p = fix.plan;
  }
  return p;
}

// ---------------------------------------------------------------------------
// Where everyone lines up

export interface Look { id: string; name: string; note: string; spots: Pt[]; line?: number[] }
/** Spots for the receivers and tight ends in order. The first three always leave a legal line. */
export const LOOKS: Look[] = [
  { id: "doubles", name: "Two by two", note: "Two receivers each side", spots: [pt(-15.5, ON), pt(15.5, ON), pt(8.5, OFF), pt(-8.5, OFF)] },
  { id: "trips", name: "Trips", note: "Three to one side", spots: [pt(-15.5, ON), pt(15.5, OFF), pt(11.5, ON), pt(7.5, OFF)] },
  { id: "bunch", name: "Bunch", note: "Three packed together", spots: [pt(-15.5, ON), pt(10.8, OFF), pt(9.2, ON), pt(7.6, OFF)] },
  { id: "stack", name: "Stacks", note: "One behind the other, both sides", spots: [pt(-13, ON), pt(13, ON), pt(13, -2.8), pt(-13, -2.8)] },
  { id: "wide", name: "Wide splits", note: "As far apart as the field allows", spots: [pt(-20, ON), pt(20, ON), pt(12.5, OFF), pt(-12.5, OFF)] },
  { id: "tight", name: "Tight", note: "Everyone next to the line", spots: [pt(-5, ON), pt(5, ON), pt(7, OFF), pt(-7, OFF)] },
  { id: "gate", name: "Swinging gate", note: "The line moves out by the sideline", spots: [pt(-15.4, ON), pt(12.5, ON), pt(-11.4, -3.6), pt(-7.4, -2.4)], line: [-13.6, -12, 0, -10.4, -8.8] },
  { id: "emory", name: "Split tackles", note: "Tackles out wide, three men left inside", spots: [pt(-13.8, ON), pt(13.8, ON), pt(9.8, -2.2), pt(-9.8, -2.2)], line: [-11.8, -1.6, 0, 1.6, 11.8] },
];
/** Moves everyone to a new look. Routes, exchanges and jobs come along. */
export function lineUp(plan: PlayPlan, id: string): PlayPlan {
  const look = LOOKS.find((l) => l.id === id);
  if (!look) return plan;
  let p = plan;
  for (let i = 1; i <= 5; i++) p = moveMan(p, i, pt((look.line ?? LINE_X)[i - 1], i === 3 ? -0.55 : ON));
  let n = 0;
  for (let i = 7; i <= 10; i++) {
    if (p.players[i].role === "FB" || n >= look.spots.length) continue;
    // Whoever has the snap stays behind the center.
    if (i === p.snapTo) continue;
    p = moveMan(setMotion(p, i, null), i, look.spots[n++]);
  }
  return mend(settleKind(p));
}

// ---------------------------------------------------------------------------
// Double moves and the rest of the route tree: [yards downfield, yards toward the middle]

export const MOVES: Array<{ id: string; name: string; path: Array<[number, number]>; sit?: boolean }> = [
  { id: "sluggo", name: "Slant and go", path: [[3, 0], [6.5, 3], [30, 4]] },
  { id: "out-up", name: "Out and up", path: [[6, 0], [6.8, -3.4], [30, -5]] },
  { id: "stop-go", name: "Stop and go", path: [[8, 0], [6.8, 0.4], [30, -0.5]] },
  { id: "post-corner", name: "Post corner", path: [[9, 0], [13, 3], [24, -6]] },
  { id: "corner-post", name: "Corner post", path: [[9, 0], [13, -3], [28, 7]] },
  { id: "comeback", name: "Comeback", path: [[14, 0], [11.5, -3]], sit: true },
  { id: "whip", name: "Whip", path: [[4, 3], [4.6, 3.4], [5, -6]] },
  { id: "over", name: "Deep over", path: [[8, 2], [15, 12], [18, 26]] },
  { id: "angle", name: "Angle", path: [[2, -4], [3, -4.4], [8, 5]] },
  { id: "jerk", name: "Jerk", path: [[4.5, 5], [4.8, 5.4], [5.2, -3]] },
];
export function setMove(plan: PlayPlan, i: number, id: string): PlayPlan {
  const m = MOVES.find((x) => x.id === id);
  if (!m || isLine(i)) return plan;
  const from = spotAt(plan.players[i]);
  const side = Math.abs(from.x) > 2.5 ? (from.x > 0 ? 1 : -1) : plan.side;
  return setJob(plan, i, { do: "route", pts: m.path.map(([up, inn]) => onField(pt(from.x - side * inn, up))), ...(m.sit ? { sit: true } : {}) });
}

// ---------------------------------------------------------------------------
// Tricks

/** The same play with the ball back in the quarterback's hands and nothing up anyone's sleeve. */
function plain(plan: PlayPlan): PlayPlan {
  const used = new Set(plan.exchanges.flatMap((e) => [e.from, e.to]));
  const at0 = plan.snapTo === 0 ? plan.players[0].at : pt(0, -5);
  const players = plan.players.map((p, i): PlanPlayer => {
    if (i === 0) return { ...p, at: at0, motion: undefined, job: { do: "pass", depth: 7 }, next: undefined };
    if (i === plan.snapTo) return { ...p, at: pt(-1.7, -5.2), motion: undefined, job: { do: "block", style: "pass" }, next: undefined };
    if (isLine(i) || !(used.has(i) || p.job.do === "carry" || p.job.do === "fake")) return p;
    return { ...p, motion: undefined, job: p.next?.do === "route" ? p.next : { do: "block", style: p.role === "WR" ? "stalk" : "pass" }, next: undefined };
  });
  return endWith({ ...plan, players, exchanges: [], snapTo: 0, passer: 0, reads: plan.reads.filter((r) => r !== 0) }, "throw");
}
/** Receivers on one side, the widest first. */
const wideOn = (plan: PlayPlan, side: -1 | 1) => [7, 8, 9, 10].filter((i) => plan.players[i].role === "WR" && Math.sign(spotAt(plan.players[i]).x) === side).sort((a, b) => Math.abs(spotAt(plan.players[b]).x) - Math.abs(spotAt(plan.players[a]).x));
const wide = (plan: PlayPlan, side: -1 | 1) => wideOn(plan, side)[0] ?? wideOn(plan, side === 1 ? -1 : 1)[0] ?? 7;
const other = (plan: PlayPlan, not: number[]) => [7, 8, 9, 10].find((i) => !not.includes(i) && plan.players[i].role === "WR") ?? [6, 7, 8, 9, 10].find((i) => !not.includes(i))!;
/** A man who can go in motion without leaving the line short: one who is already off it, if there is one. */
const mover = (plan: PlayPlan) => [...wideOn(plan, -1).reverse(), ...wideOn(plan, 1).reverse()].find((i) => spotAt(plan.players[i]).y < -1.1) ?? wide(plan, -1);
const gun = (plan: PlayPlan): PlayPlan => (plan.players[0].at.y > -3 ? moveMan(plan, 0, pt(0, -5)) : plan);
const reverse = (plan: PlayPlan) => { const p = addExchange(plain(plan), 6); return addExchange(p, wide(p, 1), "handoff"); };

export interface TrickKit { id: string; name: string; note: string; make: (plan: PlayPlan) => PlayPlan }
export const TRICK_KIT: TrickKit[] = [
  { id: "flea", name: "Flea flicker", note: "Hand it off, get it back, throw deep", make: (p) => addExchange(addExchange(plain(p), 6), 0) },
  { id: "reverse", name: "Reverse", note: "Back to a receiver coming the other way", make: (p) => endWith(reverse(p), "run") },
  { id: "double-reverse", name: "Double reverse", note: "One more handoff, one more change of direction", make: (p) => { const r = reverse(p); return endWith(addExchange(r, other(r, r.exchanges.flatMap((e) => [e.from, e.to])), "handoff"), "run"); } },
  { id: "reverse-pass", name: "Reverse pass", note: "The receiver pulls up and throws", make: (p) => endWith(reverse(p), "throw") },
  { id: "back-pass", name: "Halfback pass", note: "Pitch to the back, who throws", make: (p) => endWith(addExchange(plain(p), 6, "pitch"), "throw") },
  { id: "double-pass", name: "Double pass", note: "Backward to a receiver, who throws", make: (p) => { const b = gun(plain(p)); return endWith(addExchange(b, wideOn(b, 1).at(-1) ?? wide(b, 1), "pitch"), "throw"); } },
  { id: "qb-catch", name: "Throw to the quarterback", note: "Pitch it, then he sneaks out for the pass", make: (p) => {
    const t = endWith(addExchange(gun(plain(p)), 6, "pitch"), "throw");
    const s = setRoute(t, 0, "wheel");
    return { ...s, reads: [0, ...s.reads.filter((r) => r !== 0)] };
  } },
  { id: "jet", name: "Jet sweep", note: "A receiver takes it at full speed", make: (p) => { const b = gun(plain(p)); const w = mover(b); return endWith(addExchange(setMotion(b, w, "jet"), w, "handoff"), "run"); } },
  { id: "jet-fake", name: "Fake the jet", note: "Show the sweep, then throw", make: (p) => { const b = gun(plain(p)); const w = mover(b); return addFake(setMotion(b, w, "jet"), w); } },
  { id: "wildcat", name: "Direct snap", note: "The back takes the snap himself", make: (p) => {
    const s = setSnap(plain(p), 6);
    return endWith({ ...s, players: s.players.map((m, i) => (i === 0 ? { ...m, at: pt(-11, OFF), job: { do: "block", style: "stalk" } as OffJob } : m)) }, "run");
  } },
  { id: "hook-ladder", name: "Hook and ladder", note: "Catch it, then flip it to a man running by", make: (p) => { const b = giveRoutes(plain(p)); return addLateral(b, other(b, [b.reads[0]])); } },
  { id: "laterals", name: "Keep it alive", note: "Three laterals after the catch", make: (p) => {
    let b = giveRoutes(plain(p));
    const used = [b.reads[0]];
    for (let k = 0; k < 3; k++) { const to = other(b, used); if (to === undefined) break; b = addLateral(b, to); used.push(to); }
    return b;
  } },
];
/** Puts a trick into this play. Formation and the routes of men who are not part of it stay as drawn. */
export const addTrick = (plan: PlayPlan, id: string): PlayPlan => { const t = TRICK_KIT.find((x) => x.id === id); return t ? mend(settleKind(t.make(plan))) : plan; };
