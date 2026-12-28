/**
 * Trick plays, written in the same format as everything else. They only work when the defense believes the first part,
 * so each one says how much it leans on surprise.
 */
import type { OffCall } from "../../gmTypes";
import { align, LINE_X, rolesFor } from "./build";
import type { Exchange, OffJob, PlanPlayer, PlayPlan, Pt } from "./types";

const pt = (x: number, y: number): Pt => ({ x, y });
const route = (pts: Pt[], more: Partial<Extract<OffJob, { do: "route" }>> = {}): OffJob => ({ do: "route", pts, ...more });
const carry = (...pts: Pt[]): OffJob => ({ do: "carry", pts });
const fake = (...pts: Pt[]): OffJob => ({ do: "fake", pts });
const pass = (depth: number, roll?: -1 | 1): OffJob => ({ do: "pass", depth, roll });
const stalk: OffJob = { do: "block", style: "stalk" };
const protect: OffJob = { do: "block", style: "pass" };

export interface TrickDef {
  id: string;
  name: string;
  tagline: string;
  /** What a coordinator should wait for before calling it. */
  setup: string;
  tags: string[];
  call: OffCall;
  /** Which ordinary look it copies. */
  copies: "run" | "outside run" | "quick pass" | "pass" | "punt" | "field goal" | "spike" | "kneel";
  plan: PlayPlan;
}

export function base(id: string, name: string, formation: string, personnel: string, kind: PlayPlan["kind"], trick: number, edit: (p: PlanPlayer[], at: Pt[]) => { exchanges: Exchange[]; passer: number | null; reads: number[]; timing: number; snapTo?: number }): PlayPlan {
  const roles = rolesFor(personnel);
  const at = align(formation, personnel, 1);
  const run = kind === "run";
  const players: PlanPlayer[] = roles.map((role, i) => ({ role, at: at[i], job: i <= 5 ? (run ? { do: "block", style: "run", to: pt(at[i].x + 0.6, 3) } : protect) : stalk }));
  const e = edit(players, at);
  return { id, name, formation, personnel, kind, players, exchanges: e.exchanges, snapTo: e.snapTo ?? 0, passer: e.passer, reads: e.reads, timing: e.timing, ...(trick ? { trick } : {}), side: 1 };
}
const call = (formation: string, personnel: string, type: OffCall["type"], concept: string, gap?: OffCall["gap"]): OffCall => ({ formation, personnel, type, concept, gap, side: 1 }) as OffCall;

// With 11 personnel: 0 quarterback, 1-5 line, 6 back, 7 split end (left), 8 flanker (right), 9 slot (right), 10 tight end (right).
export const TRICKS: TrickDef[] = [
  {
    id: "flea-flicker", name: "Flea Flicker", tagline: "Hand it off, get it back, and throw over everyone who came up to stop the run.", setup: "Run it well first.", tags: ["neutral"], copies: "run",
    call: call("Singleback", "11", "playaction", "Flea Flicker"),
    plan: base("flea-flicker", "Flea Flicker", "Singleback", "11", "trick", 0.8, (p) => {
      p[0].job = fake(pt(0.2, -3.4));
      p[0].next = pass(7.2);
      p[6].job = carry(pt(0.9, -3.6), pt(1.4, -2.6));
      p[6].next = protect;
      p[7].job = route([pt(-14.5, 12), pt(-8, 32)]);
      p[8].job = route([pt(15.5, 10), pt(16.5, 34)]);
      p[9].job = route([pt(8.5, 9), pt(-2, 13)]);
      p[10].job = protect;
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.45 }, { kind: "pitch", from: 6, to: 0, at: 1.4 }], passer: 0, reads: [7, 8, 9], timing: 2.7 };
    }),
  },
  {
    id: "reverse", name: "Reverse", tagline: "Start one way, give it to a receiver coming back the other.", setup: "Needs a defense that chases outside runs.", tags: ["neutral"], copies: "outside run",
    call: call("Singleback", "11", "run", "Reverse", "D"),
    plan: base("reverse", "Reverse", "Singleback", "11", "run", 0.7, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 1.8, 3) };
      p[0].job = fake(pt(0.3, -3.6));
      p[0].next = { do: "block", style: "lead", to: pt(-8, -2), then: [pt(-11, 3)] };
      p[6].job = carry(pt(1.0, -3.8), pt(5.4, -4.4));
      p[6].next = fake(pt(12, -3));
      p[9].job = carry(pt(6.2, -5.4), pt(-3, -5.6), pt(-11.5, -1.4), pt(-13.5, 6));
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.4 }, { kind: "handoff", from: 6, to: 9, at: 0.95 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "double-reverse", name: "Double Reverse", tagline: "Three handoffs, three directions. Hard to chase once it gets going.", setup: "Only after the plain reverse has worked.", tags: ["neutral"], copies: "outside run",
    call: call("Shotgun", "10", "run", "Double Reverse", "D"),
    plan: base("double-reverse", "Double Reverse", "Shotgun", "10", "run", 0.2, (p) => {
      p[0].job = fake(pt(0.1, -5));
      p[0].next = fake(pt(-1.4, -3.4));
      // Both slots line up close, so the ball changes hands three times before the rush can get there.
      for (let i = 1; i <= 5; i++) p[i].job = protect;
      p[6].job = carry(pt(0.7, -4.6), pt(3, -4.4));
      p[6].next = fake(pt(6, -3.2), pt(9, -1));
      p[9].at = pt(6.2, -2.2);
      p[9].motion = { kind: "short", path: [pt(5.2, -3.4)], live: true };
      p[9].job = carry(pt(4, -5.4), pt(-4, -5.2));
      p[9].next = fake(pt(-12, -3));
      p[10].at = pt(-7.4, -5);
      p[10].job = carry(pt(-3.4, -5.8), pt(3, -6.4), pt(8.5, -4.4), pt(12.5, -0.4), pt(14, 6));
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.3 }, { kind: "handoff", from: 6, to: 9, at: 0.7 }, { kind: "handoff", from: 9, to: 10, at: 1.2 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "end-around", name: "End Around", tagline: "The split end comes across the backfield and takes it going the other way.", setup: "Good against a crashing edge.", tags: ["neutral"], copies: "run",
    call: call("Shotgun", "11", "run", "End Around", "D"),
    plan: base("end-around", "End Around", "Shotgun", "11", "run", 0.45, (p) => {
      p[0].job = fake(pt(0.2, -5.2));
      p[0].next = fake(pt(-4, -7));
      p[6].job = fake(pt(-0.4, -4.4), pt(-1.4, 0));
      p[7].job = carry(pt(-6, -5.2), pt(0.9, -6.1), pt(9, -3.2), pt(12, 2));
      p[7].at = pt(-9.5, -0.75);
      p[10].job = { do: "block", style: "run", to: pt(6.2, 2.5) };
      return { exchanges: [{ kind: "handoff", from: 0, to: 7, at: 0.8 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "jet-sweep", name: "Jet Sweep", tagline: "The slot is at full speed before the snap and gets the ball as he passes.", setup: "Any time. It stretches the edge.", tags: ["neutral", "red-zone"], copies: "outside run",
    call: call("Shotgun", "11", "run", "Jet Sweep", "D"),
    plan: base("jet-sweep", "Jet Sweep", "Shotgun", "11", "run", 0.25, (p) => {
      p[7].at = pt(-9.5, -1.7);
      p[8].at = pt(15.5, -0.75);
      p[10].at = pt(4.9, -0.75);
      p[7].motion = { kind: "jet", path: [pt(-3.6, -3.7)], live: true };
      p[7].job = carry(pt(0.7, -4.0), pt(6.5, -2.6), pt(10, 1.5), pt(11, 7));
      p[0].at = pt(0, -4.8);
      p[0].job = fake(pt(0, -4.9));
      p[0].next = fake(pt(-3, -6.5));
      p[6].job = { do: "block", style: "lead", to: pt(6.5, -1.4), then: [pt(9.5, 4)] };
      p[6].at = pt(2.2, -4.9);
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 2, 3) };
      return { exchanges: [{ kind: "handoff", from: 0, to: 7, at: 0.45 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "jet-touch-pass", name: "Jet Touch Pass", tagline: "Same look as the sweep, but a soft forward flip. If it hits the ground it is only an incompletion.", setup: "Safer than the handoff on a wet day.", tags: ["neutral"], copies: "outside run",
    call: call("Shotgun", "11", "screen", "Jet Touch Pass"),
    plan: base("jet-touch-pass", "Jet Touch Pass", "Shotgun", "11", "trick", 0.25, (p) => {
      p[7].at = pt(-9.5, -1.7);
      p[8].at = pt(15.5, -0.75);
      p[7].motion = { kind: "jet", path: [pt(-3.6, -3.1)], live: true };
      p[7].job = route([pt(1.5, -3.2), pt(7.5, -2.2), pt(10.5, 2.5)], { role: "screen" });
      p[6].at = pt(2.2, -5);
      p[6].job = { do: "block", style: "lead", to: pt(6.5, -1.4), then: [pt(9.5, 4)] };
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 2, 2) };
      p[0].job = pass(5.2);
      return { exchanges: [], passer: 0, reads: [7], timing: 0.3 };
    }),
  },
  {
    id: "halfback-pass", name: "Halfback Pass", tagline: "It looks like a sweep until the runner pulls up and throws.", setup: "Best when the safeties are filling hard.", tags: ["neutral"], copies: "outside run",
    call: call("I-Form", "21", "playaction", "Halfback Pass"),
    plan: base("halfback-pass", "Halfback Pass", "I-Form", "21", "trick", 0.85, (p) => {
      p[0].job = fake(pt(0.4, -3));
      p[0].next = protect;
      p[6].job = carry(pt(4, -6.4), pt(6.6, -5.8));
      p[6].next = pass(5.6, 1);
      p[7].job = route([pt(-12, 9), pt(4, 17)]);
      p[8].job = route([pt(15.5, 4), pt(17, 30)], { delay: 0.55 });
      p[9].job = route([pt(6, 4), pt(12, 9)], { delay: 0.6 });
      // Offset, so the toss does not have to go through him.
      p[10].at = pt(2.6, -3.7);
      p[10].job = { do: "block", style: "lead", to: pt(5.8, -3), then: [pt(7, 0)] };
      return { exchanges: [{ kind: "pitch", from: 0, to: 6, at: 0.45 }], passer: 6, reads: [8, 9, 7], timing: 2.3 };
    }),
  },
  {
    id: "double-pass", name: "Double Pass", tagline: "A backward pass to the flanker, who throws the real one.", setup: "Works off quick screens.", tags: ["neutral"], copies: "quick pass",
    call: call("Shotgun", "10", "playaction", "Double Pass"),
    plan: base("double-pass", "Double Pass", "Shotgun", "10", "trick", 0.9, (p) => {
      p[0].at = pt(0, -5);
      p[0].job = pass(5.2);
      p[0].next = protect;
      p[8].at = pt(12.5, -1.7);
      p[9].at = pt(8.5, -0.75);
      p[8].job = carry(pt(11.6, -6.4), pt(11.2, -6.8));
      p[8].next = pass(7);
      p[9].job = route([pt(10.5, 3), pt(14, 26)], { delay: 0.5 });
      p[7].job = route([pt(-14, 14), pt(-4, 24)]);
      p[10].job = route([pt(-7, 8), pt(6, 14)]);
      return { exchanges: [{ kind: "pitch", from: 0, to: 8, at: 0.75 }], passer: 8, reads: [9, 7, 10], timing: 2.8 };
    }),
  },
  {
    id: "quarterback-throwback", name: "Philly Special", tagline: "Direct snap, a pitch to the end coming round, and he throws it to the quarterback nobody covered.", setup: "Goal line and fourth down.", tags: ["goal-line", "red-zone"], copies: "run",
    call: call("Shotgun", "11", "playaction", "Quarterback Throwback"),
    plan: base("quarterback-throwback", "Philly Special", "Shotgun", "11", "trick", 0.95, (p) => {
      p[0].at = pt(4.4, -4.6);
      p[0].job = route([pt(5.4, -2.6), pt(9.5, 4), pt(10.5, 9)], { delay: 0.7 });
      p[6].at = pt(0, -5);
      p[6].job = carry(pt(-3.4, -4.6));
      p[6].next = protect;
      p[7].at = pt(-9.5, -1.7);
      p[7].job = carry(pt(-6.4, -5.6), pt(-1.4, -6.2));
      p[7].next = pass(6.2, 1);
      p[8].at = pt(15.5, -0.75);
      p[9].at = pt(8.5, -1.7);
      p[9].job = route([pt(6, 5), pt(-6, 8)]);
      p[8].job = route([pt(14, 6), pt(3, 11)]);
      return { exchanges: [{ kind: "pitch", from: 6, to: 7, at: 0.75 }], passer: 7, reads: [0, 8, 9], timing: 2.0, snapTo: 6 };
    }),
  },
  {
    id: "hook-and-ladder", name: "Hook and Ladder", tagline: "A short curl, then a lateral to a man already running.", setup: "Long yardage, or the last play of a half.", tags: ["long-yardage", "two-minute"], copies: "pass",
    call: call("Shotgun", "10", "medium", "Hook and Ladder"),
    plan: base("hook-and-ladder", "Hook and Ladder", "Shotgun", "10", "trick", 0.6, (p) => {
      p[0].job = pass(7);
      p[8].job = route([pt(15.5, 11), pt(14, 9.6)], { sit: true, role: "primary" });
      p[9].job = route([pt(8.5, 5), pt(12.5, 7.6), pt(18, 9.4)], { delay: 0.35 });
      p[7].job = route([pt(-15.5, 14), pt(-14, 28)]);
      p[10].job = route([pt(-8.5, 7), pt(3, 9)]);
      p[6].job = protect;
      return { exchanges: [{ kind: "lateral", from: 8, to: 9, at: 0.15, afterCatch: true }], passer: 0, reads: [8, 10], timing: 1.75 };
    }),
  },
  {
    id: "statue-of-liberty", name: "Statue of Liberty", tagline: "The quarterback shows pass, hides the ball and hands it behind his back.", setup: "Punishes a pass rush.", tags: ["long-yardage", "goal-line"], copies: "pass",
    call: call("Shotgun", "11", "run", "Statue of Liberty", "C"),
    plan: base("statue-of-liberty", "Statue of Liberty", "Shotgun", "11", "run", 0.6, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = protect;
      p[0].job = pass(6.4);
      p[0].next = fake(pt(2, -7));
      p[6].at = pt(1.7, -5.2);
      p[6].job = carry(pt(1.2, -6.6), pt(-1.2, -6.4), pt(-6.6, -2.4), pt(-8, 4));
      p[7].job = route([pt(-14, 10), pt(-8, 18)]);
      p[8].job = route([pt(15.5, 9), pt(15.5, 18)]);
      p[9].job = route([pt(8.5, 10), pt(10, 20)]);
      p[10].job = route([pt(5, 6), pt(12, 8)]);
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 1.3 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "hidden-handoff", name: "Hidden Handoff", tagline: "Everyone goes right. One small back stays, takes it late and slips out left.", setup: "Once a season.", tags: ["short-yardage"], copies: "run",
    call: call("I-Form", "21", "run", "Hidden Handoff", "C"),
    plan: base("hidden-handoff", "Hidden Handoff", "I-Form", "21", "run", 0.9, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 2.4, 2.5) };
      p[0].job = fake(pt(-0.3, -2.4));
      p[0].next = fake(pt(7, -4.4));
      p[6].job = fake(pt(2.4, -4), pt(8, -1.5));
      p[10].at = pt(-0.9, -3.4);
      p[10].job = carry(pt(-1.1, -2.7), pt(-5.8, -1.4), pt(-7.2, 5));
      p[7].job = stalk;
      return { exchanges: [{ kind: "handoff", from: 0, to: 10, at: 0.95 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "fake-spike", name: "Fake Spike", tagline: "Sell the spike, then throw it to the corner while they stand up.", setup: "Clock running, inside the final minute.", tags: ["two-minute", "red-zone"], copies: "spike",
    call: call("Shotgun", "10", "deep", "Fake Spike"),
    plan: base("fake-spike", "Fake Spike", "Shotgun", "10", "trick", 0.85, (p) => {
      p[0].job = pass(5.6);
      p[7].job = route([pt(-15.5, 7), pt(-19, 17)], { delay: 0.4 });
      p[8].job = route([pt(15.5, 8), pt(19, 18)], { delay: 0.4 });
      p[9].job = route([pt(8.5, 6), pt(3, 14)], { delay: 0.3 });
      p[10].job = route([pt(-8.5, 6), pt(-9, 5)], { sit: true });
      p[6].job = protect;
      return { exchanges: [], passer: 0, reads: [8, 7, 9, 10], timing: 1.5 };
    }),
  },
  {
    id: "last-gasp-laterals", name: "Last-Play Laterals", tagline: "Complete it short, then keep it alive until someone is tackled.", setup: "No time left and nothing to lose.", tags: ["two-minute"], copies: "pass",
    call: call("Shotgun", "10", "medium", "Laterals"),
    plan: base("last-gasp-laterals", "Last-Play Laterals", "Shotgun", "10", "trick", 0.2, (p) => {
      p[0].job = pass(7);
      p[9].job = route([pt(8.5, 12), pt(6, 14)], { sit: true, role: "primary" });
      p[8].job = route([pt(14, 7), pt(12, 10)], { sit: true });
      p[7].job = route([pt(-13, 9), pt(-4, 10)]);
      p[10].job = route([pt(-8.5, 7), pt(2, 9)]);
      p[6].job = route([pt(2, 1), pt(4, 6)], { delay: 0.5 });
      return {
        exchanges: [{ kind: "lateral", from: 9, to: 8, at: 0.8, afterCatch: true }, { kind: "lateral", from: 8, to: 6, at: 1.2, afterCatch: true }, { kind: "lateral", from: 6, to: 10, at: 1.2, afterCatch: true }, { kind: "lateral", from: 10, to: 7, at: 1.2, afterCatch: true }],
        passer: 0, reads: [9, 8, 10], timing: 1.8,
      };
    }),
  },
  {
    id: "fake-punt", name: "Fake Punt", tagline: "The up-back takes the snap and runs behind the tackle.", setup: "Fourth and short, defense setting up a return.", tags: ["short-yardage"], copies: "punt",
    call: call("Goal Line", "22", "run", "Fake Punt", "B"),
    plan: base("fake-punt", "Fake Punt", "Goal Line", "22", "run", 0.8, (p) => {
      p[0].at = pt(0.4, -13.5);
      p[0].job = fake(pt(0.4, -12));
      p[10].at = pt(1.5, -5);
      p[10].job = carry(pt(2.4, -2), pt(2.6, 1), pt(3, 6));
      p[6].at = pt(-1.6, -5);
      p[6].job = { do: "block", style: "lead", to: pt(2.4, 0.5), then: [pt(2.6, 5)] };
      p[7].at = pt(-16, -1.7);
      return { exchanges: [], passer: null, reads: [], timing: 0, snapTo: 10 };
    }),
  },
  {
    id: "fake-field-goal", name: "Fake Field Goal", tagline: "The holder stands up and throws to a tight end leaking out.", setup: "When a kick is expected and three points are not enough.", tags: ["red-zone"], copies: "field goal",
    call: call("Goal Line", "22", "playaction", "Fake Field Goal"),
    plan: base("fake-field-goal", "Fake Field Goal", "Goal Line", "22", "trick", 0.85, (p) => {
      p[0].at = pt(0.3, -7);
      p[0].job = pass(6.6, 1);
      p[6].at = pt(-2, -8.8);
      p[6].job = protect;
      p[7].at = pt(-9, -1.7);
      p[7].job = stalk;
      p[8].job = route([pt(5.5, 1), pt(11, 7)], { delay: 0.5 });
      p[9].job = route([pt(-5, 3), pt(2, 12)], { delay: 0.3 });
      p[10].at = pt(5.6, -1.7);
      p[10].job = route([pt(9, -0.5), pt(13, 3)], { delay: 0.7, role: "checkdown" });
      return { exchanges: [], passer: 0, reads: [8, 9, 10], timing: 1.3 };
    }),
  },
  {
    id: "shovel-pass", name: "Shovel Pass", tagline: "Shows a drop back, then flips it forward to the back under the rush.", setup: "Punishes a pass rush.", tags: ["long-yardage"], copies: "pass",
    call: call("Shotgun", "11", "screen", "Shovel Pass"),
    plan: base("shovel-pass", "Shovel Pass", "Shotgun", "11", "trick", 0.5, (p) => {
      p[0].job = pass(6.8);
      p[6].job = route([pt(1.2, -4.6), pt(0.4, -3.6), pt(1.6, 4)], { role: "screen", delay: 0.5 });
      p[7].job = route([pt(-15.5, 16), pt(-15, 30)]);
      p[8].job = route([pt(15.5, 16), pt(15, 30)]);
      p[9].job = route([pt(8.5, 12), pt(12, 20)]);
      p[10].job = route([pt(5, 8), pt(8, 16)]);
      return { exchanges: [], passer: 0, reads: [6], timing: 1.1 };
    }),
  },
  {
    id: "reverse-flicker", name: "Reverse Flea Flicker", tagline: "A reverse that ends with a pitch back to the quarterback and a deep throw.", setup: "Only after the run has worked.", tags: ["neutral"], copies: "run",
    call: call("Shotgun", "11", "playaction", "Reverse Flicker"),
    plan: base("reverse-flicker", "Reverse Flea Flicker", "Shotgun", "11", "trick", 0.9, (p) => {
      p[0].job = fake(pt(0.1, -5));
      p[0].next = pass(8);
      p[6].job = carry(pt(0.7, -4.6), pt(3, -4.4));
      p[6].next = protect;
      p[9].at = pt(6.6, -2.2);
      p[9].motion = { kind: "short", path: [pt(5.4, -3.4)], live: true };
      p[9].job = carry(pt(4, -5.4), pt(-0.6, -5.8));
      p[9].next = protect;
      p[7].job = route([pt(-14.5, 12), pt(-7, 24)]);
      p[8].job = route([pt(15.5, 13), pt(13.5, 11.5)], { sit: true });
      p[10].job = route([pt(5, 8), pt(-4, 14)]);
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.3 }, { kind: "handoff", from: 6, to: 9, at: 0.7 }, { kind: "pitch", from: 9, to: 0, at: 1.4 }], passer: 0, reads: [7, 8, 10], timing: 2.5 };
    }),
  },
  // College ball: odd formations, direct snaps and more hands on the ball than anyone can follow.
  {
    id: "wildcat-sweep", name: "Wildcat Sweep", tagline: "Quarterback splits out, the back takes the snap and follows everyone around the edge.", setup: "Gives you an extra blocker any time the run is working.", tags: ["neutral", "red-zone"], copies: "run",
    call: call("Shotgun", "11", "run", "Wildcat Sweep", "D"),
    plan: base("wildcat-sweep", "Wildcat Sweep", "Shotgun", "11", "run", 0.4, (p) => {
      p[0].at = pt(-11, -1.9);
      p[0].job = stalk;
      p[6].at = pt(0, -5);
      p[6].job = carry(pt(3, -4.4), pt(8, -2.2), pt(10.5, 1), pt(11.5, 7));
      p[9].at = pt(2.2, -3.6);
      p[9].job = { do: "block", style: "lead", to: pt(8, -1), then: [pt(11, 4)] };
      p[10].job = { do: "block", style: "run", to: pt(6.4, 2.6) };
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 2, 3) };
      return { exchanges: [], passer: null, reads: [], timing: 0, snapTo: 6 };
    }),
  },
  {
    id: "wildcat-jump-pass", name: "Jump Pass", tagline: "The back takes the snap, charges the line and lobs it over the pile to a tight end.", setup: "Goal line, once they have to stop the run.", tags: ["goal-line", "short-yardage"], copies: "run",
    call: call("Shotgun", "12", "playaction", "Jump Pass"),
    plan: base("wildcat-jump-pass", "Jump Pass", "Shotgun", "12", "trick", 0.8, (p) => {
      p[0].at = pt(-9, -1.9);
      p[0].job = stalk;
      p[6].at = pt(0, -5);
      p[6].job = pass(2.8);
      p[7].job = stalk;
      p[9].job = route([pt(5.4, 1), pt(4.4, 6), pt(5, 10)], { delay: 0.35, role: "primary" });
      p[10].job = route([pt(-5.2, 1.5), pt(-9, 6)], { delay: 0.3 });
      p[8].job = route([pt(13, 5), pt(15, 9)]);
      return { exchanges: [], passer: 6, reads: [9, 10, 8], timing: 1.0, snapTo: 6 };
    }),
  },
  {
    id: "reverse-pass", name: "Reverse Pass", tagline: "The reverse everyone chases, until the receiver pulls up and throws it deep.", setup: "After they have chased the edge.", tags: ["neutral"], copies: "outside run",
    call: call("Singleback", "11", "playaction", "Reverse Pass"),
    plan: base("reverse-pass", "Reverse Pass", "Singleback", "11", "trick", 0.9, (p) => {
      p[0].job = fake(pt(0.3, -3.6));
      p[0].next = { do: "block", style: "lead", to: pt(-6, -4), then: [pt(-8, -2)] };
      p[6].job = carry(pt(1.0, -3.8), pt(4.8, -4.6));
      p[6].next = fake(pt(11, -3));
      p[9].job = carry(pt(5.8, -5.6), pt(-1.5, -6.4));
      p[9].next = pass(6.6, -1);
      p[7].job = route([pt(-14, 5), pt(-15, 21)], { delay: 0.9 });
      p[8].job = route([pt(14, 12), pt(-2, 20)]);
      p[10].job = route([pt(3, 3), pt(-8, 7)], { delay: 0.7, role: "primary" });
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.4 }, { kind: "handoff", from: 6, to: 9, at: 0.95 }], passer: 9, reads: [10, 7, 8], timing: 2.3 };
    }),
  },
  {
    id: "boomerang", name: "Boomerang", tagline: "Out to the slot, straight back to the quarterback, then over the top of everyone who ran after it.", setup: "Works off quick screens.", tags: ["neutral"], copies: "quick pass",
    call: call("Shotgun", "10", "playaction", "Boomerang"),
    plan: base("boomerang", "Boomerang", "Shotgun", "10", "trick", 0.9, (p) => {
      p[0].at = pt(0, -5);
      p[0].job = fake(pt(-0.4, -6.4));
      p[0].next = pass(7.6);
      p[9].at = pt(7.4, -2.2);
      p[9].job = carry(pt(6.6, -5.6), pt(6.1, -5.8));
      p[9].next = protect;
      p[8].job = route([pt(15.5, 4), pt(16.5, 32)], { delay: 0.5 });
      p[7].job = route([pt(-14, 14), pt(-4, 28)]);
      p[10].job = route([pt(-8, 9), pt(4, 13)]);
      p[6].job = protect;
      return { exchanges: [{ kind: "pitch", from: 0, to: 9, at: 0.6 }, { kind: "pitch", from: 9, to: 0, at: 1.75 }], passer: 0, reads: [8, 7, 10], timing: 3.1 };
    }),
  },
  {
    id: "swinging-gate", name: "Swinging Gate", tagline: "Four linemen line up out by the sideline with a receiver behind them. Only the center is left at home.", setup: "When they have not had time to line up against it.", tags: ["neutral", "red-zone"], copies: "quick pass",
    call: call("Shotgun", "10", "screen", "Swinging Gate"),
    plan: base("swinging-gate", "Swinging Gate", "Shotgun", "10", "trick", 0.6, (p) => {
      [-13.6, -12, 0, -10.4, -8.8].forEach((x, k) => {
        p[k + 1].at = pt(x, k === 2 ? -0.55 : -0.75);
        p[k + 1].job = k === 2 ? protect : { do: "block", style: "screen", to: pt(x + 0.4, 1.4), then: [pt(x + 0.8, 7)] };
      });
      p[7].at = pt(-15.4, -0.75);
      p[7].job = stalk;
      p[8].at = pt(12.5, -0.75);
      p[8].job = route([pt(12.5, 4), pt(6, 10)]);
      p[9].at = pt(-11.4, -3.6);
      p[9].job = route([pt(-11.2, -3.8), pt(-10.8, 1), pt(-10.4, 8)], { role: "screen" });
      p[10].at = pt(-7.4, -2.4);
      p[10].job = { do: "block", style: "lead", to: pt(-8.6, 0.6), then: [pt(-9, 6)] };
      p[6].at = pt(1.9, -4.4);
      p[6].job = protect;
      return { exchanges: [], passer: 0, reads: [9, 8], timing: 0.45 };
    }),
  },
  {
    id: "emory-henry", name: "Emory and Henry", tagline: "Tackles split wide with receivers around them. Three men block, and nobody knows who can catch it.", setup: "An odd look for a drive that needs one.", tags: ["neutral", "long-yardage"], copies: "quick pass",
    call: call("Shotgun", "10", "short", "Emory and Henry"),
    plan: base("emory-henry", "Emory and Henry", "Shotgun", "10", "trick", 0.45, (p) => {
      p[1].at = pt(-11.8, -0.75);
      p[5].at = pt(11.8, -0.75);
      p[1].job = { do: "block", style: "screen", to: pt(-11.4, 1.2), then: [pt(-10.8, 5)] };
      p[5].job = { do: "block", style: "screen", to: pt(11.4, 1.2), then: [pt(10.8, 5)] };
      p[7].at = pt(-13.8, -0.75);
      p[8].at = pt(13.8, -0.75);
      p[9].at = pt(9.8, -2.2);
      p[10].at = pt(-9.8, -2.2);
      p[7].job = route([pt(-14.5, 10), pt(-13.8, 24)]);
      p[8].job = route([pt(14.5, 6), pt(8, 12)]);
      p[9].job = route([pt(9.4, 3), pt(3, 6.5)], { role: "primary" });
      p[10].job = route([pt(-9.4, 5), pt(-9.2, 4.6)], { sit: true });
      p[6].job = protect;
      return { exchanges: [], passer: 0, reads: [9, 10, 8, 7], timing: 1.15 };
    }),
  },
  {
    id: "starburst", name: "Starburst", tagline: "Three men cross in the backfield. One dives into the line without the ball, and the pitch goes wide behind him.", setup: "Run it up the middle first.", tags: ["neutral", "short-yardage"], copies: "run",
    call: call("I-Form", "21", "run", "Starburst", "D"),
    plan: base("starburst", "Starburst", "I-Form", "21", "run", 0.05, (p) => {
      p[0].job = fake(pt(-0.2, -3.2));
      p[0].next = fake(pt(-6, -5));
      p[10].job = fake(pt(-0.7, -2.6), pt(-1.6, 0.6));
      p[6].job = carry(pt(4.2, -6.4), pt(8, -3.4), pt(10.4, 1), pt(11.4, 7));
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 1.6, 3) };
      p[9].job = { do: "block", style: "run", to: pt(6.8, 2.6) };
      return { exchanges: [{ kind: "fake", from: 0, to: 10, at: 0.35 }, { kind: "pitch", from: 0, to: 6, at: 0.7 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "throwback-screen", name: "Throwback Screen", tagline: "Everyone flows right with the quarterback, and the back slips out left with two linemen.", setup: "Punishes a defense that chases.", tags: ["long-yardage", "neutral"], copies: "pass",
    call: call("Shotgun", "11", "screen", "Throwback Screen"),
    plan: base("throwback-screen", "Throwback Screen", "Shotgun", "11", "trick", 0.55, (p) => {
      p[0].job = pass(7.4, 1);
      p[6].job = route([pt(-2.6, -4.6), pt(-7, -3.4), pt(-8.6, -2.6)], { role: "screen", delay: 0.55, sit: true });
      p[1].job = { do: "block", style: "screen", to: pt(-7.6, -0.6), then: [pt(-9, 6)] };
      p[2].job = { do: "block", style: "screen", to: pt(-5.6, -0.6), then: [pt(-6, 6)] };
      p[7].job = route([pt(-15, 12), pt(-9, 24)], { role: "clear" });
      p[8].job = route([pt(15.5, 10), pt(18, 12)]);
      p[9].job = route([pt(8.5, 6), pt(15, 7)]);
      p[10].job = protect;
      return { exchanges: [], passer: 0, reads: [6], timing: 1.7 };
    }),
  },
  {
    id: "drag-and-pitch", name: "Drag and Pitch", tagline: "A short drag with the back trailing him, and a flip as the tackle comes.", setup: "Long yardage, when they rally to short throws.", tags: ["long-yardage", "two-minute"], copies: "pass",
    call: call("Shotgun", "11", "short", "Drag and Pitch"),
    plan: base("drag-and-pitch", "Drag and Pitch", "Shotgun", "11", "trick", 0.6, (p) => {
      p[0].job = pass(6.4);
      p[9].job = route([pt(6.5, 3.4), pt(-9, 5)], { role: "primary" });
      p[6].job = route([pt(1, -1), pt(-3, 1.2), pt(-13, 2.6)], { delay: 0.3 });
      p[7].job = route([pt(-15.5, 14), pt(-15, 28)], { role: "clear" });
      p[8].job = route([pt(15.5, 12), pt(8, 16)]);
      p[10].job = route([pt(5, 9), pt(9, 13)]);
      return { exchanges: [{ kind: "lateral", from: 9, to: 6, at: 0.35, afterCatch: true }], passer: 0, reads: [9, 8], timing: 1.3 };
    }),
  },
  {
    id: "fake-kneel", name: "Fake Kneel", tagline: "Everyone relaxes for the kneel-down. Then two receivers take off.", setup: "The end of a half, when they think it is over.", tags: ["two-minute"], copies: "kneel",
    call: call("Shotgun", "10", "deep", "Fake Kneel"),
    plan: base("fake-kneel", "Fake Kneel", "Shotgun", "10", "trick", 0.95, (p) => {
      p[0].job = pass(5.4);
      p[7].job = route([pt(-15, 4), pt(-12, 34)], { delay: 0.7 });
      p[8].job = route([pt(15, 4), pt(9, 34)], { delay: 0.7 });
      p[9].job = route([pt(8.5, 5), pt(-3, 16)], { delay: 0.6 });
      p[10].job = route([pt(-8, 4), pt(-7, 4.4)], { delay: 0.6, sit: true });
      p[6].job = protect;
      return { exchanges: [], passer: 0, reads: [8, 7, 9, 10], timing: 2.4 };
    }),
  },
  {
    id: "fake-punt-pass", name: "Punter Pass", tagline: "The punter catches the snap, looks up and throws to the end nobody blocked.", setup: "Fourth down, when they turn to set up the return.", tags: ["short-yardage"], copies: "punt",
    call: call("Goal Line", "22", "playaction", "Punter Pass"),
    plan: base("fake-punt-pass", "Punter Pass", "Goal Line", "22", "trick", 0.85, (p) => {
      p[0].at = pt(0.2, -11);
      p[0].job = pass(10.6, 1);
      p[6].at = pt(-1.8, -5);
      p[6].job = protect;
      p[10].at = pt(1.8, -5);
      p[10].job = protect;
      p[7].at = pt(-15, -1.7);
      p[7].job = route([pt(-15, 8), pt(-9, 13)]);
      p[8].job = route([pt(6, 1.5), pt(13, 6)], { delay: 0.6, role: "primary" });
      p[9].job = route([pt(-4, 4), pt(3, 9)], { delay: 0.4 });
      return { exchanges: [], passer: 0, reads: [8, 9, 7], timing: 1.6 };
    }),
  },
  {
    id: "triple-pitch", name: "Double Pitch", tagline: "Quarterback runs the option and pitches it, and the back has a second pitch in his pocket.", setup: "Needs a defense that chases outside runs.", tags: ["neutral"], copies: "outside run",
    call: call("Shotgun", "10", "run", "Double Pitch", "D"),
    plan: base("triple-pitch", "Double Pitch", "Shotgun", "10", "run", 0.3, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 1.9, 2.8) };
      p[0].job = carry(pt(2.4, -4.6), pt(4.8, -3.2));
      p[0].next = fake(pt(6.6, 0.5));
      p[6].at = pt(-1.7, -5.4);
      p[6].job = carry(pt(1.4, -6.6), pt(6, -5.4), pt(9.5, -2.6));
      p[6].next = { do: "block", style: "lead", to: pt(10.5, 0), then: [pt(12, 5)] };
      p[9].at = pt(6.6, -2.4);
      p[9].job = carry(pt(8.4, -6), pt(13, -5), pt(16, -0.6), pt(17, 7));
      p[8].job = { do: "block", style: "stalk" };
      p[10].at = pt(5, -1.9);
      p[10].job = { do: "block", style: "lead", to: pt(8, 0), then: [pt(12, 4)] };
      return { exchanges: [{ kind: "pitch", from: 0, to: 6, at: 0.75 }, { kind: "pitch", from: 6, to: 9, at: 1.5 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "double-fake-keep", name: "Double Fake Keeper", tagline: "Fake the jet sweep, fake the dive, and the quarterback walks out the back door.", setup: "After the jet sweep and the run have both been shown.", tags: ["neutral", "red-zone"], copies: "outside run",
    call: call("Shotgun", "11", "run", "Double Fake Keeper", "D"),
    plan: base("double-fake-keep", "Double Fake Keeper", "Shotgun", "11", "run", 0.65, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + 1.4, 2.8) };
      p[7].at = pt(-9.5, -1.7);
      p[8].at = pt(15.5, -0.75);
      p[10].at = pt(4.9, -0.75);
      p[7].motion = { kind: "jet", path: [pt(-3.6, -3.7)], live: true };
      p[7].job = fake(pt(0.8, -4), pt(9, -2.4));
      p[6].at = pt(1.7, -5.3);
      p[6].job = fake(pt(0.6, -4.4), pt(1.8, 0));
      p[1].job = { do: "block", style: "run", to: pt(-5.4, 2) };
      p[0].at = pt(0, -4.9);
      p[0].job = carry(pt(-0.8, -5.6), pt(-5.4, -4), pt(-8, 0.8), pt(-9, 7));
      return { exchanges: [{ kind: "fake", from: 0, to: 7, at: 0.3 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "screen-and-go", name: "Screen and Go", tagline: "Everybody blocks for the screen, and the man who is blocking for it runs by the corner.", setup: "After a screen or two outside.", tags: ["neutral"], copies: "quick pass",
    call: call("Shotgun", "10", "playaction", "Screen and Go"),
    plan: base("screen-and-go", "Screen and Go", "Shotgun", "10", "trick", 0.6, (p) => {
      p[0].at = pt(0, -5); p[0].job = pass(6.4, 1); p[6].job = protect;
      p[8].at = pt(13.5, -1.7); p[9].at = pt(8.6, -0.75);
      p[8].job = route([pt(12, -2.6), pt(11, -3)], { sit: true });
      p[9].job = route([pt(11.4, 1.2), pt(12.4, 2.4), pt(13, 28)], { delay: 0.35, role: "primary" });
      p[7].job = route([pt(-14, 12), pt(-3, 18)]); p[10].job = route([pt(-7, 8), pt(4, 10)]);
      return { exchanges: [], passer: 0, reads: [9, 7, 10, 8], timing: 2.5 };
    }),
  },
  {
    id: "double-screen-back", name: "Double Screen", tagline: "Show the screen left, turn, and throw the real one right.", setup: "Against a defense that reads the quarterback's eyes.", tags: ["long-yardage"], copies: "quick pass",
    call: call("Shotgun", "11", "playaction", "Double Screen"),
    plan: base("double-screen-back", "Double Screen", "Shotgun", "11", "trick", 0.5, (p) => {
      p[0].at = pt(0, -5); p[0].job = pass(7.4);
      p[7].job = route([pt(-12, -2.2), pt(-10.6, -2.8)], { sit: true });
      p[6].at = pt(1.6, -5.2); p[6].job = route([pt(4, -5.4), pt(8.6, -4.2)], { delay: 1, role: "primary", sit: true });
      p[8].job = stalk; p[9].job = route([pt(8.5, 10), pt(-1, 20)]); p[10].job = protect;
      return { exchanges: [], passer: 0, reads: [6, 7], timing: 1.9 };
    }),
  },
  {
    id: "jet-pass", name: "Jet Pass", tagline: "The jet man takes it at full speed, pulls up and throws it over the corner who came up.", setup: "After the jet sweep has hurt them.", tags: ["neutral", "red-zone"], copies: "outside run",
    call: call("Shotgun", "11", "playaction", "Jet Pass"),
    plan: base("jet-pass", "Jet Pass", "Shotgun", "11", "trick", 0.8, (p) => {
      p[0].at = pt(0, -4.9); p[0].job = fake(pt(-0.6, -5.4)); p[0].next = protect;
      p[7].at = pt(-9.5, -1.7); p[7].motion = { kind: "jet", path: [pt(-3.6, -3.7)], live: true };
      p[7].job = carry(pt(1, -4.6), pt(5.6, -6)); p[7].next = pass(6.6, 1);
      p[6].at = pt(1.7, -5.3); p[6].job = protect;
      p[8].at = pt(15.5, -0.75); p[10].at = pt(4.9, -0.75);
      p[8].job = route([pt(14.4, 4), pt(14, 26)], { delay: 0.35, role: "primary" }); p[9].job = route([pt(8.5, 6), pt(15, 9)], { delay: 0.3 });
      p[10].job = protect;
      return { exchanges: [{ kind: "handoff", from: 0, to: 7, at: 0.35 }], passer: 7, reads: [8, 9], timing: 2.4 };
    }),
  },
  {
    id: "wheel-back-pass", name: "Toss Pass", tagline: "The toss goes wide, the tight end stops blocking, and the back throws it to him.", setup: "Near the goal line, once they fly up at the toss.", tags: ["red-zone", "goal-line"], copies: "outside run",
    call: call("I-Form", "21", "playaction", "Toss Pass"),
    plan: base("wheel-back-pass", "Toss Pass", "I-Form", "21", "trick", 0.85, (p) => {
      p[0].job = fake(pt(-0.6, -3)); p[0].next = protect;
      p[6].job = carry(pt(4.6, -6.8), pt(7.4, -6)); p[6].next = pass(6.2, 1);
      p[9].job = route([pt(5, 1), pt(8, 8), pt(11, 14)], { delay: 0.6, role: "primary" }); p[10].job = protect;
      p[8].job = route([pt(15, 9), pt(11, 20)], { delay: 0.3 }); p[7].job = route([pt(-14, 12), pt(-2, 20)]);
      return { exchanges: [{ kind: "pitch", from: 0, to: 6, at: 0.5 }], passer: 6, reads: [9, 8, 7], timing: 2.4 };
    }),
  },
  {
    id: "counter-reverse", name: "Counter Reverse", tagline: "A run left, and the split end takes it off the back coming right.", setup: "Needs ends who chase from behind.", tags: ["neutral"], copies: "run",
    call: call("Singleback", "11", "run", "Counter Reverse", "D"),
    plan: base("counter-reverse", "Counter Reverse", "Singleback", "11", "run", 0.7, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] - 1, 2.6) };
      p[0].job = fake(pt(-0.4, -3)); p[6].job = carry(pt(-1.2, -4.4), pt(-3.4, -4)); p[6].next = fake(pt(-6, 0));
      p[8].at = pt(15.2, -0.75); p[10].at = pt(4.9, -0.75);
      p[7].at = pt(-12, -1.7); p[7].job = carry(pt(-8, -5.6), pt(-3.2, -5.8), pt(6, -5), pt(12, -1), pt(14, 7));
      p[8].job = stalk; p[9].job = stalk; p[10].job = { do: "block", style: "lead", to: pt(8, 0), then: [pt(12, 5)] };
      return { exchanges: [{ kind: "handoff", from: 0, to: 6, at: 0.5 }, { kind: "handoff", from: 6, to: 7, at: 1.35 }], passer: null, reads: [], timing: 0 };
    }),
  },
  {
    id: "wildcat-reverse", name: "Wildcat Reverse", tagline: "Snap to the back, a fake to nobody, and the flanker comes round with it.", setup: "After the wildcat sweep.", tags: ["neutral", "short-yardage"], copies: "outside run",
    call: call("Shotgun", "11", "run", "Wildcat Reverse", "D"),
    plan: base("wildcat-reverse", "Wildcat Reverse", "Shotgun", "11", "run", 0.65, (p) => {
      for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] - 1.6, 2.6) };
      p[0].at = pt(-15, -1.7); p[0].job = stalk;
      p[6].at = pt(0, -4.9); p[6].job = carry(pt(2.4, -5), pt(4.4, -4.6)); p[6].next = fake(pt(8, -1));
      p[7].at = pt(-9, -0.75); p[7].job = stalk; p[10].at = pt(4.9, -0.75);
      p[8].at = pt(14, -1.7); p[8].job = carry(pt(9, -5.8), pt(3.8, -6.2), pt(-6, -5), pt(-11, -1), pt(-13, 7));
      p[9].job = stalk; p[10].job = { do: "block", style: "run", to: pt(5.6, 2) };
      return { exchanges: [{ kind: "handoff", from: 6, to: 8, at: 1.1 }], passer: null, reads: [], timing: 0, snapTo: 6 };
    }),
  },
  {
    id: "wildcat-throwback", name: "Wildcat Throwback", tagline: "The back takes the snap and throws to the quarterback they left alone out wide.", setup: "After they have seen the wildcat run.", tags: ["red-zone"], copies: "run",
    call: call("Shotgun", "11", "playaction", "Wildcat Throwback"),
    plan: base("wildcat-throwback", "Wildcat Throwback", "Shotgun", "11", "trick", 0.8, (p) => {
      p[10].at = pt(4.9, -0.75); p[0].at = pt(-14, -3.2); p[0].job = route([pt(-13, 3), pt(-12.5, 22)], { delay: 0.8, role: "primary" });
      p[6].at = pt(0, -4.9); p[6].job = pass(6.4, 1);
      p[7].at = pt(-8.5, -0.75); p[7].job = route([pt(-7, 8), pt(6, 12)]);
      p[8].job = route([pt(15, 10), pt(10, 18)]); p[9].job = route([pt(9, 4), pt(15, 5)]); p[10].job = protect;
      return { exchanges: [], passer: 6, reads: [0, 7, 9, 8], timing: 2.4, snapTo: 6 };
    }),
  },
  {
    id: "end-around-flicker", name: "End Around Flicker", tagline: "The end takes it around, pitches it back to the quarterback, and it goes deep.", setup: "After an end around that worked.", tags: ["neutral"], copies: "outside run",
    call: call("Shotgun", "11", "playaction", "End Around Flicker"),
    plan: base("end-around-flicker", "End Around Flicker", "Shotgun", "11", "trick", 0.85, (p) => {
      p[0].at = pt(0, -5); p[0].job = fake(pt(0.2, -5.6)); p[0].next = pass(8);
      p[7].at = pt(-9, -1.7); p[7].job = carry(pt(-3, -5.2), pt(1.4, -5.8), pt(3.4, -5.6)); p[7].next = protect;
      p[6].at = pt(1.8, -5.4); p[6].job = protect;
      p[8].at = pt(15.2, -0.75); p[10].at = pt(4.9, -0.75); p[10].job = protect;
      p[8].job = route([pt(15, 12), pt(9, 34)], { delay: 0.2, role: "primary" }); p[9].job = route([pt(8.5, 10), pt(-6, 22)]);
      return { exchanges: [{ kind: "handoff", from: 0, to: 7, at: 0.8 }, { kind: "pitch", from: 7, to: 0, at: 1.5 }], passer: 0, reads: [8, 9], timing: 2.9 };
    }),
  },
  {
    id: "sprint-throwback", name: "Sprint Throwback", tagline: "Everybody sprints right, and it comes all the way back to the tight end on the left.", setup: "Once they chase the rollout.", tags: ["neutral", "red-zone"], copies: "pass",
    call: call("Shotgun", "11", "playaction", "Sprint Throwback"),
    plan: base("sprint-throwback", "Sprint Throwback", "Shotgun", "11", "trick", 0.55, (p) => {
      p[0].at = pt(0, -5); p[0].job = pass(6.8, 1);
      p[10].at = pt(-4.9, -0.75); p[7].at = pt(-14, -1.7); p[8].at = pt(15, -0.75); p[10].job = route([pt(-5, 1), pt(-10, 7), pt(-13, 18)], { delay: 1, role: "primary" });
      p[6].job = protect; p[7].job = route([pt(-9, 9), pt(6, 14)]); p[8].job = route([pt(15, 11), pt(17, 11)]); p[9].job = route([pt(9, 3), pt(15.5, 4)]);
      return { exchanges: [], passer: 0, reads: [10, 8, 9, 7], timing: 2.8 };
    }),
  },
];

export const trickById = (id: string | undefined) => TRICKS.find((t) => t.id === id);
