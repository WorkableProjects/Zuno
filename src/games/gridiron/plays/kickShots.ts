/** Kicks worth having a name for. Each is only a starting point for the controls. */
import { drawKick } from "./editSpecial";
import type { Aim, SpecialPlan } from "../sim/plan/special";

export interface Shot { id: string; name: string; what: string; aim: Required<Pick<Aim, "to" | "loft">> & { curve?: number; spin?: Aim["spin"]; run?: -1 | 0 | 1 } }
export const SHOTS: Record<"punt" | "kickoff", Shot[]> = {
  punt: [
    { id: "boom", name: "Boomer", what: "All the distance he has", aim: { to: { x: 0, y: 48 }, loft: 46, spin: "spiral" } },
    { id: "sky", name: "Sky kick", what: "Straight up, no return", aim: { to: { x: 6, y: 35 }, loft: 62, spin: "spiral" } },
    { id: "coffin", name: "Coffin corner", what: "Out of bounds by the pylon", aim: { to: { x: 25.5, y: 42 }, loft: 50, spin: "spiral" } },
    { id: "check", name: "Check-up", what: "Backspin, stops where it lands", aim: { to: { x: 4, y: 38 }, loft: 56, spin: "back" } },
    { id: "rugby", name: "Rugby roll", what: "On the run, low and bouncing", aim: { to: { x: 14, y: 30 }, loft: 30, spin: "roll", run: 1 } },
    { id: "banana", name: "Banana", what: "Hooks away from the returner", aim: { to: { x: 17, y: 40 }, loft: 48, curve: 0.9, spin: "spiral" } },
    { id: "knuckle", name: "Knuckler", what: "Wobbles, hard to catch", aim: { to: { x: 0, y: 40 }, loft: 45, spin: "knuckle" } },
  ],
  kickoff: [
    { id: "boom", name: "Through the end zone", what: "Touchback", aim: { to: { x: 0, y: 71 }, loft: 45, spin: "roll" } },
    { id: "hang", name: "Hang it up", what: "Down at the goal line with the coverage", aim: { to: { x: 0, y: 61 }, loft: 55, spin: "back" } },
    { id: "corner", name: "Deep corner", what: "Half the field is gone", aim: { to: { x: 21, y: 61 }, loft: 46, spin: "roll" } },
    { id: "drive", name: "Line drive", what: "Gets there fast and runs on", aim: { to: { x: -8, y: 50 }, loft: 27, spin: "roll" } },
    { id: "banana", name: "Banana", what: "Starts at one man, ends at nobody", aim: { to: { x: 16, y: 58 }, loft: 45, curve: 0.9, spin: "roll" } },
    { id: "knuckle", name: "Knuckler", what: "Wobbles, hard to catch", aim: { to: { x: 0, y: 57 }, loft: 44, spin: "knuckle" } },
    { id: "squib", name: "Squib", what: "Bounces along the ground", aim: { to: { x: 5, y: 32 }, loft: 20, spin: "roll" } },
  ],
};
/** The shot this kick still is, if nobody has touched it. */
export const shotOf = (p: SpecialPlan): string | null => {
  const l = p.use === "punt" || p.use === "kickoff" ? SHOTS[p.use] : [];
  return l.find((s) => p.aim?.to && JSON.stringify(applyShot(p, s).aim) === JSON.stringify(p.aim))?.id ?? null;
};
export const applyShot = (p: SpecialPlan, s: Shot): SpecialPlan => drawKick({ ...p, aim: { kind: "deep", way: 0 } }, { ...s.aim, curve: s.aim.curve ?? 0, run: s.aim.run ?? 0 });
