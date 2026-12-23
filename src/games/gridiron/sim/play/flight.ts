/** How a kick flies when the coach draws it: solved with the same air the real ball meets, so the drawing and the snap agree. */
import { atan2, clamp, cos, sin, sub, type V3 } from "../math";
import { forecast } from "../physics/ball";
import { YARD } from "../physics/units";
import type { Aim, SpecialPlan } from "../plan/special";

export const LOFT = { min: 18, max: 68 };
/** What each ordinary kick amounts to, as a drawing: where it lands, how steeply it leaves, and no bend. */
const USUAL: Record<"punt" | "kickoff", Partial<Record<Aim["kind"], { x: number; y: number; loft: number }>>> = {
  punt: { deep: { x: 15, y: 42, loft: 48 }, high: { x: 11, y: 36, loft: 57 }, corner: { x: 27, y: 45, loft: 50 } },
  kickoff: { deep: { x: 15, y: 65, loft: 44 }, corner: { x: 20, y: 62, loft: 44 }, short: { x: 15, y: 58, loft: 44 }, squib: { x: 12, y: 40, loft: 27 }, high: { x: 12, y: 58, loft: 52 } },
};
export interface Drawn { to: { x: number; y: number }; loft: number; curve: number }
/** The kick as numbers, whether the coach drew it or picked it from the list. Null for kicks that have no such thing. */
export function drawnKick(p: Pick<SpecialPlan, "use" | "aim" | "fake">): Drawn | null {
  if ((p.use !== "punt" && p.use !== "kickoff") || p.fake) return null;
  const aim = p.aim ?? { kind: "deep", way: 0 };
  const u = USUAL[p.use][aim.kind];
  if (!u && !aim.to) return null;
  return { to: aim.to ?? { x: aim.way * u!.x, y: u!.y }, loft: aim.loft ?? u?.loft ?? 48, curve: aim.curve ?? 0 };
}

/** Sideways pull of a ball struck off centre, for `forecast` and for the ball itself. At most about nine yards on a long kick. */
export const bendOf = (curve: number) => clamp(curve, -1, 1) * 0.1;
export const legSpeed = { punt: (pow: number) => 21.4 + 4.6 * pow, kickoff: (pow: number) => 30.4 + 4.2 * pow };
/** A punt spirals; a kickoff tumbles end over end and meets more air. */
export const broadOf = (use: "punt" | "kickoff") => (use === "punt" ? 0.01 : 0.6);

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
    forecast(from, vel, wind, 8, (t, p) => {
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

/** The whole flight in yards from the ball, x to the side and h up, for drawing. `pow` is the kicker's leg, 0 to 1. */
export function kickTrack(p: Pick<SpecialPlan, "use" | "aim" | "fake">, pow = 0.6): { pts: Array<{ x: number; y: number; h: number }>; hang: number; top: number; reached: boolean; land: { x: number; y: number } } | null {
  const k = drawnKick(p);
  if (!k || p.aim?.kind === "onside") return null;
  const use = p.use as "punt" | "kickoff";
  const from: V3 = use === "punt" ? [-11.5 * YARD, 0.45, 0] : [0, 0.26, 0];
  const l = launch(from, [k.to.y * YARD, 0, k.to.x * YARD], k.loft, k.curve, legSpeed[use](pow), broadOf(use));
  const pts = [{ x: 0, y: from[0] / YARD, h: from[1] / YARD }];
  let n = 0;
  forecast(from, l.vel, [0, 0, 0], l.hang, (_t, q) => {
    if (++n % 8 === 0) pts.push({ x: q[2] / YARD, y: q[0] / YARD, h: q[1] / YARD });
    return false;
  }, broadOf(use), bendOf(k.curve));
  const land = { x: l.land[2] / YARD, y: l.land[0] / YARD };
  pts.push({ ...land, h: 0 });
  return { pts, hang: l.hang, top: Math.max(...pts.map((q) => q.h)), reached: l.reached, land };
}
