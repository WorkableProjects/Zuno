/** How a kick flies when the coach draws it: solved with the same air the real ball meets, so the drawing and the snap agree. */
import { atan2, clamp, cos, sin, sub, type V3 } from "../math";
import { past99 } from "../abilities/beyond";
import { forecast } from "../physics/ball";
import { YARD } from "../physics/units";
import type { Aim, SpecialPlan, Spin } from "../plan/special";

export const LOFT = { min: 18, max: 68 };
/** What each ordinary kick amounts to, as a drawing: where it lands, how steeply it leaves, and no bend. */
const USUAL: Record<"punt" | "kickoff", Partial<Record<Aim["kind"], { x: number; y: number; loft: number }>>> = {
  punt: { deep: { x: 15, y: 42, loft: 48 }, high: { x: 11, y: 36, loft: 57 }, corner: { x: 27, y: 45, loft: 50 } },
  kickoff: { deep: { x: 15, y: 65, loft: 44 }, corner: { x: 20, y: 62, loft: 44 }, short: { x: 15, y: 58, loft: 44 }, squib: { x: 12, y: 40, loft: 27 }, high: { x: 12, y: 58, loft: 52 } },
};
export interface Drawn { to: { x: number; y: number }; loft: number; curve: number; spin: Spin; run: -1 | 0 | 1 }
/** The kick as numbers, whether the coach drew it or picked it from the list. Null for kicks that have no such thing. */
export function drawnKick(p: Pick<SpecialPlan, "use" | "aim" | "fake">): Drawn | null {
  if ((p.use !== "punt" && p.use !== "kickoff") || p.fake) return null;
  const aim = p.aim ?? { kind: "deep", way: 0 };
  const u = USUAL[p.use][aim.kind];
  if (!u && !aim.to) return null;
  return { to: aim.to ?? { x: aim.way * u!.x, y: u!.y }, loft: aim.loft ?? u?.loft ?? 48, curve: aim.curve ?? 0, spin: aim.spin ?? (p.use === "punt" ? "spiral" : "roll"), run: (p.use === "punt" && aim.run) || 0 };
}

/** Sideways pull of a ball struck off centre, for `forecast` and for the ball itself. At most about nine yards on a long kick. */
export const bendOf = (curve: number) => clamp(curve, -1, 1) * 0.1;
export const legSpeed = { punt: (pow: number) => 21.4 + 4.6 * pow, kickoff: (pow: number) => 32.4 + 5.4 * pow };
/** A leg on the 0 to 1 scale that `legSpeed` takes, past 1 for a rating past 99: the same extra the real kick gets. */
export function legOf(kpw: number, use: "punt" | "kickoff"): number {
  const pow = clamp((kpw - 40) / 59, 0, 1), o = past99(kpw);
  if (!o) return pow;
  const [from, to] = [legSpeed[use](0), legSpeed[use](1)];
  return (to * (1 + 0.012 * o) - from) / (to - from);
}
/** A spiral slips through the air; a ball tumbling end over end meets far more of it. */
export const broadOf = (spin: Spin) => ({ spiral: 0.01, knuckle: 0.62, roll: 0.46, back: 0.46 })[spin];
/** How it turns in the air, for a ball flying downfield. Forward spin runs on after the bounce, backspin checks it. */
export const spinOf = (spin: Spin, vel: V3): V3 => {
  const s = 1 / Math.max(0.1, Math.sqrt(vel[0] * vel[0] + vel[1] * vel[1] + vel[2] * vel[2]));
  return spin === "spiral" ? [vel[0] * s * 45, vel[1] * s * 45, vel[2] * s * 45] : spin === "roll" ? [0, 0, -18] : spin === "back" ? [0, 0, 24] : [1.5, 0, -2];
};
/** Yards he runs to the side before a punt on the move. */
export const RUN_OUT = 6;
/** How far off line a field goal starts, as sideways for every metre forward. An average leg is good from 45 yards about four times in five, the best more than nine in ten. */
export const placeSpread = (acc: number) => 0.07 * (1.8 - acc);
/** How far off the mark it will usually be, in yards, for a kicker this accurate (0 to 1). */
export function kickSpread(k: Drawn, acc: number): number {
  return Math.max(1, (k.to.y + 11) * 0.042 * hardness(k) * (1.35 - acc));
}
/** The more he asks of the ball, the more there is to get wrong. */
export const hardness = (k: Drawn) => 1 + 0.45 * Math.abs(k.curve) + 0.012 * Math.max(0, Math.abs(k.loft - 48) - 8) + (k.spin === "knuckle" ? 0.35 : k.spin === "back" ? 0.12 : 0) + (k.run ? 0.3 : 0);

export interface Launch { vel: V3; /** Seconds in the air. */ hang: number; land: V3; /** False when his leg cannot get it there. */ reached: boolean }
/** The kick that leaves at this angle and comes down there. When his leg is not strong enough, the same kick as hard as he can. */
export function launch(from: V3, to: V3, loft: number, curve: number, top: number, broad: number, wind: V3 = [0, 0, 0]): Launch {
  const a = (clamp(loft, LOFT.min, LOFT.max) * 3.14159265) / 180;
  const want = sub(to, from);
  const far = Math.max(4, Math.sqrt(want[0] * want[0] + want[2] * want[2]));
  let way = atan2(want[2], want[0]);
  let speed = Math.min(top, Math.sqrt((far * 9.81) / Math.max(0.2, 2 * sin(a) * cos(a))) * 1.08);
  let out: Launch = { vel: [0, 0, 0], hang: 0, land: from, reached: false };
  for (let n = 0; n < 9; n++) {
    const vel: V3 = [speed * cos(a) * cos(way), speed * sin(a), speed * cos(a) * sin(way)];
    let land: V3 = from;
    let hang = 0;
    forecast(from, vel, wind, 60, (t, p) => {
      land = p;
      hang = t;
      return p[1] < 0.15 && t > 0.2;
    }, broad, bendOf(curve));
    const got = sub(land, from);
    const d = Math.sqrt(got[0] * got[0] + got[2] * got[2]);
    out = { vel, hang, land, reached: d > far - 1.2 };
    speed = Math.min(top, speed * Math.sqrt(far / Math.max(1, d)));
    way = clamp(way + atan2(want[2], want[0]) - atan2(got[2], got[0]), -1.2, 1.2);
  }
  return out;
}

const reaches = new Map<string, number>();
/** How far he can kick it, yards: what his leg really does with it, whatever that is. There is no other limit. */
export function reachOf(kpw: number, use: "punt" | "kickoff"): number {
  const key = `${use}${kpw}`;
  let r = reaches.get(key);
  if (r === undefined) {
    const l = launch([0, 0.3, 0], [5000, 0, 0], 45, 0, legSpeed[use](legOf(kpw, use)), broadOf(use === "punt" ? "spiral" : "roll"));
    reaches.set(key, (r = Math.max(25, Math.floor(l.land[0] / YARD) - (use === "punt" ? 12 : 0))));
  }
  return r;
}
/** The whole flight in yards from the ball, x to the side and h up, for drawing. `pow` is the kicker's leg, 0 to 1. */
export function kickTrack(p: Pick<SpecialPlan, "use" | "aim" | "fake">, pow = 0.6, wind: V3 = [0, 0, 0]): { pts: Array<{ x: number; y: number; h: number }>; hang: number; top: number; reached: boolean; land: { x: number; y: number } } | null {
  const k = drawnKick(p);
  if (!k || p.aim?.kind === "onside") return null;
  const use = p.use as "punt" | "kickoff";
  const from: V3 = use === "punt" ? [-11.5 * YARD, 0.45, k.run * RUN_OUT * YARD] : [0, 0.26, 0];
  const l = launch(from, [k.to.y * YARD, 0, k.to.x * YARD], k.loft, k.curve, legSpeed[use](pow), broadOf(k.spin), wind);
  const pts = [{ x: from[2] / YARD, y: from[0] / YARD, h: from[1] / YARD }];
  let n = 0;
  forecast(from, l.vel, wind, l.hang, (_t, q) => {
    if (++n % 8 === 0) pts.push({ x: q[2] / YARD, y: q[0] / YARD, h: q[1] / YARD });
    return false;
  }, broadOf(k.spin), bendOf(k.curve));
  const land = { x: l.land[2] / YARD, y: l.land[0] / YARD };
  pts.push({ ...land, h: 0 });
  return { pts, hang: l.hang, top: Math.max(...pts.map((q) => q.h)), reached: l.reached, land };
}
