/** Plain words for plans: who is who, what each man does, and one sentence for a whole play. */
import { ROUTES, type RouteName } from "../gmRoutes";
import { routePts } from "../sim/plan/build";
import type { DefPlan, OffJob, PlayPlan, Pt } from "../sim/plan/types";
import { ballTo } from "./planData";

const LINE = ["Left tackle", "Left guard", "Center", "Right guard", "Right tackle"];
const WIDE = ["Split end", "Flanker", "Slot receiver", "Second slot"];

/** What a coach calls the man at an index. */
export function spotName(plan: PlayPlan, i: number): string {
  const p = plan.players[i];
  if (i === 0) return "Quarterback";
  if (i <= 5) return LINE[i - 1];
  if (p.role === "RB") return "Running back";
  if (p.role === "FB") return "Fullback";
  const same = plan.players.map((x, k) => (x.role === p.role ? k : -1)).filter((k) => k >= 6);
  const n = same.indexOf(i);
  return p.role === "TE" ? (n ? "Second tight end" : "Tight end") : (WIDE[n] ?? "Receiver");
}
/** One or two letters for the marker on the card. */
export function spotMark(plan: PlayPlan, i: number): string {
  const r = plan.players[i].role;
  if (r !== "WR") return r === "QB" ? "Q" : r === "RB" ? "R" : r === "FB" ? "F" : r === "TE" ? "Y" : "";
  return ["X", "Z", "S", "H"][plan.players.slice(6, i).filter((p) => p.role === "WR").length] ?? "W";
}

export const ROUTE_LABEL: Partial<Record<RouteName, string>> = {
  go: "Go", seam: "Seam", post: "Post", corner: "Corner", dig: "Dig", curl: "Curl", out: "Out", slant: "Slant", hitch: "Hitch", drag: "Drag", flat: "Flat", wheel: "Wheel", bubble: "Bubble",
};
const near = (a: Pt[], b: Pt[]) => a.length === b.length && a.every((p, i) => Math.abs(p.x - b[i].x) < 0.6 && Math.abs(p.y - b[i].y) < 0.6);
/** The library route a man is running, if it is one. */
export function routeName(at: Pt, pts: Pt[]): RouteName | null {
  for (const n of Object.keys(ROUTE_LABEL) as RouteName[]) if (ROUTES[n] && (near(pts, routePts(n, at, 1)) || near(pts, routePts(n, at, -1)))) return n;
  return null;
}

export function jobText(plan: PlayPlan, i: number, job: OffJob = plan.players[i].job): string {
  switch (job.do) {
    case "pass": return job.roll ? "Rolls out and throws" : "Drops back and throws";
    case "carry": return "Takes the ball and runs";
    case "fake": return i === 0 ? "Turns to the exchange" : "Fakes the run";
    case "block": return { pass: "Pass blocks", run: "Run blocks", pull: "Pulls and leads", lead: "Leads through the hole", screen: "Lets his man go, then leads the screen", stalk: "Blocks his cornerback" }[job.style];
    default: {
      const n = routeName(plan.players[i].motion?.path.at(-1) ?? plan.players[i].at, job.pts);
      return `${n ? `${ROUTE_LABEL[n]} route` : "Drawn route"}, ${Math.max(0, Math.round(Math.max(...job.pts.map((p) => p.y))))} yards`;
    }
  }
}

const side = (x: number) => (Math.abs(x) < 1 ? "up the middle" : x < 0 ? "to the left" : "to the right");

/** One sentence a screen reader (or a new coach) can follow. */
export function planText(plan: PlayPlan): string {
  const parts: string[] = [];
  plan.players.forEach((p, i) => {
    if (p.motion) parts.push(`${spotName(plan, i)} goes in motion`);
  });
  for (const e of [...plan.exchanges].filter((x) => !x.afterCatch).sort((a, b) => a.at - b.at)) {
    const to = spotName(plan, e.to).toLowerCase();
    parts.push(e.read === "pitch" ? `pitch to the ${to} or keep it` : e.read ? `read the ${e.read === "end" ? "end" : "box"}, then hand it to the ${to} or ${plan.passer === null ? "keep it" : "throw"}` : e.kind === "fake" ? `fake to the ${to}` : `${e.kind === "handoff" ? "handoff" : "pitch"} to the ${to}`);
  }
  if (plan.passer !== null) {
    const r = plan.reads.slice(0, 2).map((i) => `the ${spotName(plan, i).toLowerCase()} (${jobText(plan, i, plan.players[i].job.do === "route" ? plan.players[i].job : (plan.players[i].next ?? plan.players[i].job)).toLowerCase()})`);
    parts.push(`${plan.passer === 0 ? "pass" : `${spotName(plan, plan.passer).toLowerCase()} throws`} to ${r.join(", then ")}`);
    if (plan.exchanges.some((e) => e.afterCatch)) parts.push("lateral after the catch");
  } else {
    const who = ballTo(plan);
    const j = plan.players[who].job;
    const end = "pts" in j ? j.pts[j.pts.length - 1].x : 0;
    parts.push(`${spotName(plan, who).toLowerCase()} runs ${side(end)}`);
  }
  const s = parts.join(", ");
  return `${s[0].toUpperCase()}${s.slice(1)}.`;
}

const DEF_NAME: Record<string, string> = { DE: "Defensive end", DT: "Defensive tackle", NT: "Nose tackle", EDGE: "Edge rusher", LB: "Linebacker", CB: "Cornerback", NB: "Nickel back", FS: "Free safety", SS: "Strong safety" };
export function defName(plan: DefPlan, i: number): string {
  const r = plan.players[i].role;
  const same = plan.players.map((p, k) => (p.role === r ? k : -1)).filter((k) => k >= 0).sort((a, b) => plan.players[a].at.x - plan.players[b].at.x);
  return same.length > 1 ? `${DEF_NAME[r]} ${same.indexOf(i) + 1}` : DEF_NAME[r];
}
export function defJobText(plan: DefPlan, i: number, off?: PlayPlan): string {
  const j = plan.players[i].job;
  if (j.do === "rush") return `${j.delay && j.delay >= 0.4 ? "Waits, then rushes" : "Rushes"}${j.contain ? " and keeps the edge" : ""}`;
  if (j.do === "man") return `Covers the ${off ? spotName(off, j.on).toLowerCase() : "receiver"}${j.press ? ", pressed" : ""}${j.shade ? `, ${j.shade}side` : ""}`;
  if (j.do === "spy") return `Spies the ${off ? spotName(off, j.on).toLowerCase() : "quarterback"}`;
  return j.deep ? "Deep zone" : "Underneath zone";
}
export function defText(plan: DefPlan): string {
  const n = (k: string) => plan.players.filter((p) => p.job.do === k).length;
  const list = [`${n("rush")} rush`, n("man") ? `${n("man")} in man coverage` : "", n("zone") ? `${n("zone")} in zones` : "", n("spy") ? `${n("spy")} spying` : ""].filter(Boolean);
  return `${list.join(", ")}.`;
}
