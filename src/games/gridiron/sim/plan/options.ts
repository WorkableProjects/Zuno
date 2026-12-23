/**
 * Option, RPO and quarterback runs. The quarterback reads one defender on the field: the end on a read option, the box on
 * an RPO, the pitch man on a speed option. The line blocks the run every time.
 */
import type { OffCall } from "../../gmTypes";
import { LINE_X } from "./build";
import { base } from "./tricks";
import type { OffJob, PlanPlayer, PlayPlan, Pt } from "./types";

const pt = (x: number, y: number): Pt => ({ x, y });
const route = (pts: Pt[], more: Partial<Extract<OffJob, { do: "route" }>> = {}): OffJob => ({ do: "route", pts, ...more });
const carry = (...pts: Pt[]): OffJob => ({ do: "carry", pts });
const fake = (...pts: Pt[]): OffJob => ({ do: "fake", pts });
const runBlock = (p: PlanPlayer[], by: number) => { for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "run", to: pt(LINE_X[i - 1] + by, 2.6) }; };

export interface OptionDef {
  id: string;
  /** The core play the coordinator prices it as. */
  like: string;
  name: string;
  tagline: string;
  call: OffCall;
  plan: PlayPlan;
}

function make(id: string, like: string, name: string, tagline: string, type: OffCall["type"], concept: string, gap: OffCall["gap"], edit: Parameters<typeof base>[6]): OptionDef {
  const kind = type === "run" ? "run" : "pass";
  return { id, like, name, tagline, call: { formation: "Shotgun", personnel: "11", type, concept, ...(gap ? { gap } : {}), side: 1 }, plan: base(id, name, "Shotgun", "11", kind, 0, edit) };
}

/** Quarterback fakes the handoff and hands the defense's eyes to the back. */
const meshFake = (p: PlanPlayer[]) => {
  p[0].job = fake(pt(0.3, -4.9));
  p[6].job = fake(pt(0.2, -4.4), pt(1.6, 0));
};

export const OPTION_PLAYS: OptionDef[] = [
  make("read-keep", "counter", "Read Keep", "The quarterback reads the end: hand it off inside, or keep it around him.", "run", "Read Keep", "C", (p) => {
    runBlock(p, -1.2);
    p[6].job = fake(pt(0.4, -4.6), pt(-2.4, -1), pt(-3, 3));
    p[0].job = carry(pt(0.8, -5), pt(4.8, -3.4), pt(6.4, 1), pt(7, 7));
    p[10].job = { do: "block", style: "lead", to: pt(6, 0.5), then: [pt(7.5, 5)] };
    return { exchanges: [{ kind: "fake", from: 0, to: 6, at: 0.45, read: "end" }], passer: null, reads: [], timing: 0 };
  }),
  make("speed-option", "toss-sweep", "Speed Option", "Quarterback attacks the end, then pitches or keeps, whichever the end gives up.", "run", "Speed Option", "D", (p) => {
    runBlock(p, 1.8);
    p[0].job = carry(pt(2.6, -4.4), pt(5.4, -2.8));
    p[0].next = fake(pt(7, 1));
    p[6].at = pt(-1.7, -5.2);
    p[6].job = carry(pt(1.5, -6.6), pt(6, -5.6), pt(11, -2), pt(13, 6));
    p[10].job = { do: "block", style: "run", to: pt(6.5, 3) };
    return { exchanges: [{ kind: "pitch", from: 0, to: 6, at: 1.0, read: "pitch" }], passer: null, reads: [], timing: 0 };
  }),
  make("qb-draw", "draw", "QB Draw", "Everyone looks like a pass, then the quarterback runs up the middle.", "run", "QB Draw", "A", (p) => {
    for (let i = 1; i <= 5; i++) p[i].job = { do: "block", style: "pass" };
    p[6].job = { do: "block", style: "lead", to: pt(1, -2), then: [pt(1.4, 5)] };
    p[0].job = carry(pt(0, -6.4), pt(0.5, -2.5), pt(0.9, 2), pt(1.4, 8));
    p[7].job = route([pt(-15.5, 12), pt(-15.5, 24)]);
    p[8].job = route([pt(15.5, 12), pt(15.5, 24)]);
    p[9].job = route([pt(8.5, 8), pt(14, 14)]);
    p[10].job = route([pt(5, 8), pt(10, 14)]);
    return { exchanges: [], passer: null, reads: [], timing: 0 };
  }),
  make("rpo-glance", "slant-flat", "RPO Glance", "Hand it off against a light box, or throw the slant behind a heavy one.", "short", "RPO Glance", undefined, (p) => {
    runBlock(p, 0.5);
    meshFake(p);
    p[0].next = { do: "pass", depth: 5.2 };
    p[8].job = route([pt(15.5, 3), pt(9, 10)], { role: "primary" });
    p[7].job = route([pt(-15.5, 6), pt(-15, 5)], { sit: true });
    p[9].job = route([pt(13, 1), pt(18, 2)]);
    return { exchanges: [{ kind: "fake", from: 0, to: 6, at: 0.3, read: "box" }], passer: 0, reads: [8, 7, 9], timing: 1.0 };
  }),
  make("rpo-bubble", "wr-bubble", "RPO Bubble", "Inside zone if they are light, the bubble to the slot if they load up.", "screen", "RPO Bubble", undefined, (p) => {
    runBlock(p, -0.8);
    meshFake(p);
    p[0].next = { do: "pass", depth: 5 };
    p[9].job = route([pt(9.8, -2.6), pt(13.5, -1.6)], { role: "screen" });
    return { exchanges: [{ kind: "fake", from: 0, to: 6, at: 0.3, read: "box" }], passer: 0, reads: [9], timing: 0.8 };
  }),
  make("rpo-stick", "stick", "RPO Stick", "Inside run or the stick route, depending on how many men are in the box.", "short", "RPO Stick", undefined, (p) => {
    runBlock(p, -0.6);
    meshFake(p);
    p[0].next = { do: "pass", depth: 5.4 };
    p[10].job = route([pt(5, 5), pt(5.4, 4.4)], { sit: true, role: "primary" });
    p[9].job = route([pt(10, 1), pt(17, 2.5)]);
    p[8].job = route([pt(15.5, 14), pt(15.5, 24)]);
    p[7].job = route([pt(-15.5, 5), pt(-11, 8)]);
    return { exchanges: [{ kind: "fake", from: 0, to: 6, at: 0.3, read: "box" }], passer: 0, reads: [10, 9, 7], timing: 1.0 };
  }),
];
