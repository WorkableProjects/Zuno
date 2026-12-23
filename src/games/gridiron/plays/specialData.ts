/** Reads special teams plays from saves and files: anything that is not a sound one comes back as null. */
import { BASE, kicks, USES, type Boot, type Fake, type SpecialJob, type SpecialMan, type SpecialPlan, type SpecialUse } from "../sim/plan/special";
import type { Pt } from "../sim/plan/types";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100 : null);
const idx = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10 ? v : null);
export const MAX_WAY = 6;
/** Kicks use far more of the field than other plays: up to the goal line behind the returner. */
export const SPAN = { x: 26, back: -20, far: 72 };
const pt = (v: unknown): Pt | null => {
  if (!isRec(v)) return null;
  const x = num(v.x, -SPAN.x, SPAN.x);
  const y = num(v.y, SPAN.back, SPAN.far);
  return x === null || y === null ? null : { x, y };
};
const pts = (v: unknown): Pt[] => (Array.isArray(v) ? v.slice(0, MAX_WAY).map(pt).filter((p): p is Pt => !!p) : []);
const BOOTS: readonly Boot[] = ["deep", "high", "corner", "short", "squib", "onside"];

function job(v: unknown): SpecialJob | null {
  if (!isRec(v)) return null;
  const p = pts(v.pts);
  const lane = num(v.lane, -26, 26);
  switch (v.do) {
    case "kick": case "hold": case "stay": return { do: v.do };
    case "protect": return { do: "protect", ...(lane !== null ? { lane } : {}), ...(v.early === true ? { early: true } : {}) };
    case "cover": return { do: "cover", ...(lane !== null ? { lane } : {}), ...(p.length ? { pts: p } : {}), ...(v.contain === true ? { contain: true } : {}) };
    case "rush": { const l = pt(v.lane); return l && { do: "rush", lane: l }; }
    case "wall": { const at = pt(v.at); return at && { do: "wall", at }; }
    case "jam": { const on = idx(v.on); return on === null ? null : { do: "jam", on }; }
    case "return": case "route": case "carry": return p.length ? { do: v.do, pts: p } : null;
    case "throw": return { do: "throw", depth: num(v.depth, 2, 16) ?? 8, ...(v.roll === 1 || v.roll === -1 ? { roll: v.roll } : {}) };
    default: return null;
  }
}

export function readSpecial(v: unknown): SpecialPlan | null {
  if (!isRec(v) || !Array.isArray(v.players) || v.players.length !== 11) return null;
  const use = USES.find((u) => u === v.use) as SpecialUse | undefined;
  if (!use) return null;
  const players: SpecialMan[] = [];
  for (const raw of v.players) {
    const at = isRec(raw) ? pt(raw.at) : null;
    const j = isRec(raw) ? job(raw.job) : null;
    if (!at || !j) return null;
    players.push({ at, job: j });
  }
  const text = (x: unknown, max: number, or: string) => (typeof x === "string" && x.trim() ? x.replace(/\s+/g, " ").trim().slice(0, max) : or);
  const out: SpecialPlan = { id: text(v.id, 64, `custom-st-${use}`), name: text(v.name, 40, "Special"), use, players };
  if (isRec(v.aim)) {
    const kind = BOOTS.find((b) => b === (v.aim as Rec).kind);
    const way = (v.aim as Rec).way;
    if (kind && kicks(use)) {
      const a = v.aim as Rec;
      const to = kind !== "onside" && (use === "punt" || use === "kickoff") ? pt(a.to) : null;
      const [loft, curve] = [num(a.loft, 18, 68), num(a.curve, -1, 1)];
      out.aim = { kind, way: way === 1 || way === -1 ? way : 0, ...(to ? { to, ...(loft !== null ? { loft } : {}), ...(curve ? { curve } : {}), ...(a.spin === "spiral" || a.spin === "back" || a.spin === "roll" || a.spin === "knuckle" ? { spin: a.spin } : {}), ...(use === "punt" && (a.run === 1 || a.run === -1) ? { run: a.run } : {}) } : {}) };
    }
  }
  if (isRec(v.fake) && kicks(use) && use !== "kickoff") {
    const f = v.fake;
    const snapTo = idx(f.snapTo);
    const passer = f.passer === null ? null : idx(f.passer);
    if (snapTo === null || !Array.isArray(f.reads)) return null;
    const fake: Fake = { snapTo, passer, reads: [...new Set(f.reads.map(idx).filter((i): i is number => i !== null))] };
    if (isRec(f.give)) {
      const to = idx(f.give.to);
      if (to !== null) fake.give = { to, at: num(f.give.at, 0.3, 3) ?? 0.9, kind: f.give.kind === "pitch" ? "pitch" : "handoff" };
    }
    out.fake = fake;
  }
  if (isRec(v.swap) && !kicks(use)) {
    const to = idx(v.swap.to);
    const kind = (["reverse", "fake", "lateral"] as const).find((k) => k === (v.swap as Rec).kind);
    if (to && kind) out.swap = { to, kind };
  }
  if (use === "puntret" && (v.field === "fair" || v.field === "run")) out.field = v.field;
  // The man who kicks is always the first one: without him there is no kick.
  if (kicks(use) && !out.fake && out.players[0].job.do !== "kick") out.players[0] = { ...out.players[0], job: { do: "kick" } };
  if ((use === "fg" || use === "pat") && !out.fake && out.players[10].job.do !== "hold") out.players[10] = BASE.fg[10];
  return out;
}
