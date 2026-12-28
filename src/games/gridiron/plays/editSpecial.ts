/** Every change the play maker can make to a special teams play, each as a new play. */
import { BASE, checkSpecial, flipSpecial, kicks, placed, type Aim, type SpecialDo, type SpecialJob, type SpecialMan, type SpecialPlan, type SpecialUse, type Swap } from "../sim/plan/special";
import type { PlanIssue, Pt } from "../sim/plan/types";
import { drawnKick, LOFT } from "../sim/play/flight";
import { MAX_WAY, SPAN } from "./specialData";

export { flipSpecial };
const tenth = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const inBounds = (p: Pt): Pt => ({ x: tenth(clamp(p.x, -25, 25)), y: tenth(clamp(p.y, SPAN.back + 1, SPAN.far)) });
const put = (p: SpecialPlan, i: number, f: (m: SpecialMan) => SpecialMan): SpecialPlan => ({ ...p, players: p.players.map((m, k) => (k === i ? f(m) : m)) });
export const setMan = (p: SpecialPlan, i: number, job: SpecialJob): SpecialPlan => put(p, i, (m) => ({ ...m, job }));

/** His own side of the ball, and the line a kickoff has to be covered from. */
export function moveTo(p: SpecialPlan, i: number, to: Pt): SpecialPlan {
  const q = inBounds(to);
  if (p.use === "kickoff" && i > 0) return put(p, i, (m) => ({ ...m, at: { x: q.x, y: p.aim?.kind === "onside" ? Math.min(-0.6, q.y) : 25 } }));
  const y = kicks(p.use) ? Math.min(-0.4, q.y) : Math.max(p.use === "kickret" && p.players.filter((m) => m.at.y > 25).length > 3 ? 30 : 0.7, q.y);
  return put(p, i, (m) => ({ ...m, at: { x: q.x, y } }));
}
export function setWay(p: SpecialPlan, i: number, pts: Pt[]): SpecialPlan {
  const j = p.players[i].job;
  const way = pts.slice(0, MAX_WAY).map(inBounds);
  if (j.do === "cover") return setMan(p, i, { do: "cover", ...(j.lane !== undefined ? { lane: j.lane } : {}), ...(way.length ? { pts: way } : {}) });
  if ((j.do === "return" || j.do === "route" || j.do === "carry") && way.length) return setMan(p, i, { ...j, pts: way });
  return p;
}
export function moveSpot(p: SpecialPlan, i: number, to: Pt): SpecialPlan {
  const j = p.players[i].job;
  const at = inBounds(to);
  return j.do === "wall" ? setMan(p, i, { do: "wall", at }) : j.do === "rush" ? setMan(p, i, { do: "rush", lane: at }) : p;
}

export const JOB_NAME: Record<SpecialDo, string> = { kick: "Kick", hold: "Hold", protect: "Block", cover: "Cover the kick", rush: "Rush", jam: "Stay on a man", wall: "Block for the return", stay: "Watch for a fake", return: "Return it", route: "Run a route", carry: "Run with it", throw: "Throw it" };
/** What this man may be told to do. */
export function jobsFor(p: SpecialPlan, i: number): SpecialDo[] {
  const line = i >= 1 && i <= 5;
  switch (p.use) {
    case "kickoff": return i === 0 ? ["kick"] : ["cover"];
    case "punt": return p.fake ? (line ? ["protect"] : i === 0 ? ["kick", "carry", "throw", "route"] : ["protect", "cover", "route", "carry", "throw"]) : i === 0 ? ["kick"] : ["protect", "cover"];
    case "fg": case "pat": return p.fake ? (line ? ["protect"] : i === 0 ? ["kick", "carry", "route"] : i === 10 ? ["stay", "carry", "throw"] : ["protect", "route", "carry"]) : i === 0 ? ["kick"] : i === 10 ? ["hold"] : ["protect"];
    case "fgblock": return ["rush", "jam", "stay"];
    case "kickret": return ["wall", "return", ...(p.swap?.to === i ? (["carry"] as const) : [])];
    default: return ["return", "wall", "rush", "jam", "stay", ...(p.swap?.to === i ? (["carry"] as const) : [])];
  }
}
export function giveJob(p: SpecialPlan, i: number, k: SpecialDo): SpecialPlan {
  const at = p.players[i].at;
  if (p.players[i].job.do === k) return p;
  const out = Math.sign(at.x) || 1;
  const home = p.players.find((m) => m.job.do === "return")?.at ?? { x: 0, y: 46 };
  const job: SpecialJob = k === "kick" || k === "hold" || k === "stay" ? { do: k }
    : k === "protect" || k === "cover" ? { do: k }
    : k === "rush" ? { do: "rush", lane: { x: tenth(at.x * 0.5), y: p.use === "puntret" ? -7 : -4 } }
    : k === "jam" ? { do: "jam", on: p.use === "puntret" ? (at.x < 0 ? 9 : 10) : at.x < 0 ? 6 : 7 }
    : k === "wall" ? { do: "wall", at: inBounds({ x: at.x * 0.7, y: home.y - 12 }) }
    : k === "return" ? { do: "return", pts: [inBounds({ x: at.x, y: Math.max(8, at.y - 9) }), inBounds({ x: at.x * 0.6, y: Math.max(4, at.y - 20) })] }
    : k === "throw" ? { do: "throw", depth: tenth(Math.max(5, -at.y - 1)) }
    : k === "carry" ? { do: "carry", pts: kicks(p.use) ? [inBounds({ x: at.x + out * 3, y: -1.5 }), inBounds({ x: at.x + out * 4, y: 5 })] : [inBounds({ x: home.x + 2, y: home.y - 5 }), inBounds({ x: home.x - 10, y: home.y - 16 })] }
    : { do: "route", pts: [inBounds({ x: at.x + out * 0.5, y: 4 }), inBounds({ x: at.x + out * 4, y: 9 })] };
  return fixFake(setMan(p, i, job));
}

/** Keeps the fake in step with who carries, who throws and who is out on a route. */
function fixFake(p: SpecialPlan): SpecialPlan {
  if (!p.fake) return p;
  const who = (k: SpecialDo) => p.players.findIndex((m) => m.job.do === k);
  const passer = who("throw");
  const runner = who("carry");
  const routes = p.players.flatMap((m, i) => (m.job.do === "route" ? [i] : []));
  const end = passer >= 0 ? passer : runner >= 0 ? runner : p.fake.give?.to ?? p.fake.snapTo;
  const snapTo = placed(p.use) ? 10 : end === 0 || end === 8 ? end : p.fake.snapTo === 8 ? 8 : 0;
  return {
    ...p, fake: {
      snapTo, passer: passer >= 0 ? passer : null,
      reads: passer >= 0 ? [...p.fake.reads.filter((r) => routes.includes(r)), ...routes.filter((r) => !p.fake!.reads.includes(r))] : [],
      ...(end !== snapTo ? { give: p.fake.give?.to === end ? p.fake.give : { to: end, at: 0.9, kind: Math.abs(p.players[end].at.x - p.players[snapTo].at.x) > 3 ? "pitch" as const : "handoff" as const } } : {}),
    },
  };
}
/** Turns a kick into a fake, one kind into another, or back into a kick. The formation stays as it is. */
export function setFake(p: SpecialPlan, kind: "none" | "run" | "pass"): SpecialPlan {
  const place = placed(p.use);
  const base = BASE[p.use];
  const calm = p.players.map((m, i): SpecialMan => (["route", "carry", "throw", "stay"].includes(m.job.do) ? { ...m, job: base[i].job } : m));
  if (kind === "none") { const { fake: _f, ...rest } = p; return { ...rest, players: calm }; }
  const next: SpecialPlan = { ...p, players: calm, fake: { snapTo: place ? 10 : 0, passer: null, reads: [] } };
  if (kind === "run") return giveJob({ ...next, fake: { snapTo: place ? 10 : 8, passer: null, reads: [] } }, place ? 10 : 8, "carry");
  const pts: Pt[] = [{ x: 5, y: 3 }, { x: 11, y: 7 }];
  const men = next.players.map((m, i): SpecialMan => (i === 7 ? { ...m, job: { do: "route", pts } } : i === 6 ? { ...m, job: { do: "route", pts: [{ x: -3, y: 5 }, { x: 4, y: 11 }] } } : !place && i >= 9 ? { ...m, at: { ...m.at, y: Math.min(m.at.y, -1.4) } } : m));
  return giveJob({ ...next, players: men }, place ? 10 : 0, "throw");
}
export const setRead = (p: SpecialPlan, k: number, by: number): SpecialPlan => {
  if (!p.fake) return p;
  const r = [...p.fake.reads];
  [r[k], r[k + by]] = [r[k + by], r[k]];
  return { ...p, fake: { ...p.fake, reads: r } };
};

export const setAim = (p: SpecialPlan, change: Partial<Aim>): SpecialPlan => {
  // Picking a kick from the list drops the drawing.
  const { to: _to, loft: _loft, curve: _curve, spin: _spin, run: _run, ...plain } = p.aim ?? { kind: "deep", way: 0 };
  const aim: Aim = { ...plain, ...change };
  if ((aim.kind === "corner" || aim.kind === "onside") && !aim.way) aim.way = 1;
  const was = p.aim?.kind === "onside";
  const is = aim.kind === "onside";
  // An onside kick lines up on the ball; every other kickoff lines up on the far 40.
  const players = p.use === "kickoff" && was !== is ? p.players.map((m, i) => (i ? { ...m, at: { x: m.at.x, y: is ? -1.2 : 25 } } : m)) : p.players;
  return { ...p, players, aim };
};
/** The kick by hand. Starts from what the chosen one does, and knows which side that is for the men who cover it. */
export function drawKick(p: SpecialPlan, change: Partial<Pick<Aim, "to" | "loft" | "curve" | "spin">> & { run?: -1 | 0 | 1 }, /** As far as his leg may be asked to go, yards. */ far = SPAN.far): SpecialPlan {
  const base = p.aim?.kind === "onside" ? setAim(p, { kind: "deep", way: 0 }) : p;
  const now = drawnKick(base);
  if (!now) return p;
  const to = change.to ?? now.to;
  const at = { x: tenth(clamp(to.x, -26, 26)), y: tenth(clamp(to.y, p.use === "punt" ? 15 : 20, far)) };
  const curve = Math.round((change.curve ?? now.curve) * 100) / 100;
  const kind = base.aim?.kind === "high" || base.aim?.kind === "squib" ? "deep" : (base.aim?.kind ?? "deep");
  return { ...base, aim: { kind, way: at.x < -8 ? -1 : at.x > 8 ? 1 : 0, to: at, loft: Math.round(clamp(change.loft ?? now.loft, LOFT.min, LOFT.max)), ...(curve ? { curve } : {}), ...((change.spin ?? base.aim?.spin) ? { spin: change.spin ?? base.aim!.spin } : {}), ...((change.run ?? base.aim?.run) && p.use === "punt" ? { run: (change.run ?? base.aim!.run) as -1 | 1 } : {}) } };
}
export function setSwap(p: SpecialPlan, kind: Swap["kind"] | null, to = p.swap?.to ?? (p.use === "kickret" ? 10 : 7)): SpecialPlan {
  const back = p.swap && (!kind || to !== p.swap.to) && p.players[p.swap.to].job.do === "carry" ? setMan(p, p.swap.to, BASE[p.use][p.swap.to].job) : p;
  if (!kind) { const { swap: _s, ...rest } = back; return rest; }
  const next = { ...back, swap: { to, kind } };
  return next.players[to].job.do === "carry" ? next : giveJob(next, to, "carry");
}

/** One press that puts a broken rule right, where there is an obvious way. */
export function repairSpecial(p: SpecialPlan, issue: PlanIssue): { label: string; plan: SpecialPlan } | null {
  const base = BASE[p.use];
  const sound = (label: string, plan: SpecialPlan) => (checkSpecial(plan).length < checkSpecial(p).length ? { label, plan } : null);
  const reset = (i: number) => put(p, i, (m) => ({ ...m, at: base[i].at }));
  switch (issue.code) {
    case "restrain": return p.use === "kickoff" ? sound("Line them up", { ...p, players: p.players.map((m, i) => (i ? { ...m, at: { x: m.at.x, y: 25 } } : m)) }) : sound("Move them back", { ...p, players: p.players.map((m) => (m.at.y < 30 ? { ...m, at: { x: m.at.x, y: 30.6 } } : m)) });
    case "setup": return sound("Bring blockers up", { ...p, players: p.players.map((m, i) => (i >= 1 && i <= 8 && (m.at.y > 35 || m.at.y < 30) ? { ...m, at: { x: m.at.x, y: 30.6 } } : m)) });
    case "line": return sound("Move the ends up", { ...p, players: p.players.map((m, i) => ((i >= 1 && i <= 7) || (p.use === "punt" && i >= 9) ? { ...m, at: { x: m.at.x, y: -0.9 } } : m)) });
    case "covered": return issue.who === undefined ? null : sound("Uncover him", { ...p, players: p.players.map((m, i) => (i !== issue.who && Math.sign(m.at.x) === Math.sign(p.players[issue.who!].at.x) && Math.abs(m.at.x) > Math.abs(p.players[issue.who!].at.x) ? { ...m, at: { x: m.at.x, y: -1.4 } } : m)) }) ?? sound("Move him back", put(p, issue.who, (m) => ({ ...m, at: { x: m.at.x, y: -1.4 } })));
    case "noreturn": return sound("Send the returner back", put(p, 0, () => base[0]));
    case "noreads": return sound("Give the end a route", giveJob(p, 7, "route"));
    case "steps": case "hold": case "depth": case "over": case "offside": case "overlap": return issue.who === undefined ? null : sound("Put him back", reset(issue.who));
    default: return null;
  }
}
export const USES_OF: Record<"kicking" | "returning", SpecialUse[]> = { kicking: ["punt", "fg", "pat", "kickoff"], returning: ["puntret", "kickret", "fgblock"] };
