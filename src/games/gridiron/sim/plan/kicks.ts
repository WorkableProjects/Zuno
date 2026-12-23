/** Special teams alignments, on the same plan format as every other play. */
import type { DefPlan, OffRole, PlayPlan, Pt } from "./types";
import type { KickKind } from "../play/football";

const pt = (x: number, y: number): Pt => ({ x, y });

/** Kicker first, long snapper second, then nine others; the returner is the first man on the other side. */
export function buildKick(kind: KickKind, side: -1 | 1 = 1): { plan: PlayPlan; def: DefPlan } {
  const off: Pt[] = [];
  const def: Pt[] = [];
  if (kind === "punt") {
    off.push(pt(0.4, -14.5), pt(0, -0.55));
    for (const x of [-1.5, 1.5, -3.0, 3.0]) off.push(pt(x, -0.9));
    off.push(pt(-4.5, -1.7), pt(4.5, -1.7), pt(1.4, -5.5), pt(-17, -0.8), pt(17, -0.8));
    def.push(pt(0, 46));
    for (const x of [-5.2, -3.2, -1.2, 1.2, 3.2, 5.2]) def.push(pt(x, 0.9));
    def.push(pt(-3, 5), pt(3, 5), pt(-17, 1.4), pt(17, 1.4));
  } else if (kind === "fg" || kind === "pat") {
    // Right-footed: he comes from the left, and the holder kneels on the other side of the ball, out of his way.
    off.push(pt(-1.8, -9.6), pt(0, -0.55));
    for (const x of [-1.1, 1.1, -2.3, 2.3, -3.5, 3.5]) off.push(pt(x, -0.8));
    off.push(pt(-4.7, -1.5), pt(4.7, -1.5), pt(0.8, -7.1));
    for (const x of [0.3, -0.9, 1.6, -2.4, 3, -3.9, 4.4, -5.6, 6]) def.push(pt(x, 0.85));
    def.push(pt(-2.5, 5), pt(3, 6));
  } else if (kind === "kickoff") {
    // The current rules: coverage and blockers line up close together and nobody moves until the ball comes down.
    off.push(pt(-2.2, -7), pt(-21, 25));
    for (const x of [-16.5, -12, -7.5, -3, 3, 7.5, 12, 16.5, 21]) off.push(pt(x, 25));
    def.push(pt(-5, 62));
    for (const x of [-20, -14.5, -9, -3.5, 3.5, 9, 14.5, 20]) def.push(pt(x, 30.6));
    def.push(pt(-8, 34), pt(9, 61));
  } else {
    off.push(pt(-1.5, -6), pt(-19, -1.2));
    for (const x of [-4, 3, 6, 9, 12, 15, 18, 21, -10]) off.push(pt(x, -1.2));
    def.push(pt(0, 42));
    for (const x of [-16, -8, -2, 4, 8, 12, 16, 20]) def.push(pt(x, 10.8 + (Math.abs(x) % 5) * 0.4));
    def.push(pt(10, 17), pt(2, 19));
  }
  const roles: OffRole[] = ["QB", "C", "LG", "RG", "LT", "RT", "TE", "TE", "FB", "WR", "WR"];
  const holder = kind === "fg" || kind === "pat" ? 10 : 0;
  return {
    plan: {
      id: kind, name: kind, formation: kind, personnel: "", kind: "run", side, snapTo: holder, passer: null, reads: [], timing: 0, exchanges: [],
      players: off.map((at, i) => ({ role: roles[i], at, job: { do: "block", style: "pass" } })),
    },
    def: { name: kind, pkg: "", call: "", shell: "", players: def.map((at) => ({ role: "LB", at, job: { do: "rush", lane: pt(at.x * 0.7, -4) } })) },
  };
}
