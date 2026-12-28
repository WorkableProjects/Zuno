/** Special teams plays in the real engine, away from a game. */
import { mulberry32 } from "../gmRandom";
import { buildKick, surprise } from "../sim/plan/kicks";
import { defenseOf, kicks, placed, playOf, type SpecialPlan } from "../sim/plan/special";
import type { KickKind, PlayFacts, PlayInput, SimPlayer } from "../sim/play/football";
import type { PlayOutcome } from "../gmTypes";
import type { TestRun } from "./testPlay";

export interface SpecialSetup { mine: SpecialPlan; other: SpecialPlan }
const KICKING = (place: boolean, punt: boolean) => (place ? ["K", "LT", "LG", "LS", "RG", "RT", "TE", "TE", "TE", "FB", "QB"] : [punt ? "P" : "K", "LB", "LB", "LS", "LB", "LB", "TE", "TE", "SS", "CB", "CB"]);
const RETURNING = (place: boolean) => (place ? ["DL", "DL", "EDGE", "EDGE", "DL", "LB", "LB", "CB", "CB", "SS", "FS"] : ["PR", "LB", "LB", "SS", "FS", "TE", "TE", "CB", "CB", "CB", "WR"]);
export const LOS = { punt: 35, fg: 70, pat: 85, kickoff: 35 };

export function specialInput(s: SpecialSetup, seed: number, squad: (roles: string[], mine: boolean) => SimPlayer[]): PlayInput {
  const ours = kicks(s.mine.use);
  const [kick, ret] = ours ? [s.mine, s.other] : [s.other, s.mine];
  const place = placed(kick.use);
  const off = squad(KICKING(place, kick.use === "punt"), ours);
  const dfn = squad(RETURNING(place), !ours);
  const rand = mulberry32(seed);
  const los = kick.fake && kick.use === "pat" ? 98 : LOS[kick.use as keyof typeof LOS];
  const base = { seed, off, dfn, los, toGo: kick.fake ? 4 : 10, ballY: 80 / 3, weather: { wind: [0, 0, 0] as [number, number, number], wet: 0, snow: 0 } };
  if (kick.fake) {
    surprise(dfn, ret);
    return { ...base, plan: playOf(kick), def: defenseOf(ret) };
  }
  const kind: KickKind = kick.aim?.kind === "onside" ? "onside" : (kick.use as KickKind);
  const k = buildKick(kind, rand() < 0.5 ? 1 : -1, { kick, ret });
  return { ...base, plan: k.plan, def: k.def, kicks: k.sp, special: kind };
}

/** What the coach wants to know: yards of field for a punt or a kickoff, yards back for a return, good or not for a kick at the posts. */
export function judgeSpecial(s: SpecialSetup, o: PlayOutcome, f: PlayFacts): Omit<TestRun, "seed"> {
  const kick = kicks(s.mine.use) ? s.mine : s.other;
  const back = s.mine !== kick;
  const k = f.kick;
  const los = kick.fake && kick.use === "pat" ? 98 : LOS[kick.use as keyof typeof LOS];
  if (!k) {
    const y = o.kind === "interception" ? 0 : o.yards;
    const made = y >= (kick.use === "pat" ? 2 : 4) || !!o.touchdown;
    return { yards: y, caught: f.thrown ? !!f.caught && f.caught.complete !== false && f.caught.who < 11 : null, touchdown: !!o.touchdown, turnover: f.interceptor >= 11, wrong: made === !back ? null : back ? "They made the first down" : f.sack >= 11 ? "The rush got home before the throw" : f.thrown && o.kind === "incomplete" ? "Nobody caught it" : "Stopped short of the marker" };
  }
  if (k.good !== null) {
    const good = !!k.good;
    const why = k.blocked >= 11 ? "Blocked" : k.miss === "short" ? "Short" : k.miss === "post" ? "Off the post" : "Wide";
    return { yards: good ? 1 : 0, caught: good, touchdown: false, turnover: false, wrong: good === !back ? null : back ? "It was good" : why };
  }
  const start = k.touchback ? (kick.use === "punt" ? 80 : 65) : f.end === "touchdown" && f.carrier >= 11 ? 0 : Math.round(f.spot);
  const kept = f.carrier >= 0 && f.carrier < 11;
  const land = k.touchback ? start : Math.round(k.land || f.spot);
  if (back) {
    const y = kept ? 0 : k.fair || k.touchback || k.downed ? 0 : land - start;
    const got = k.blocked >= 11 ? null : kept ? "Fumbled away" : k.touchback ? "Touchback" : k.fair ? "Fair catch" : k.downed || k.returner < 0 ? "Nobody fielded it" : y < (kick.use === "punt" ? 5 : 15) ? "Tackled right away" : null;
    return { yards: y, caught: null, touchdown: start === 0 && !kept, turnover: kept, wrong: got };
  }
  const net = start - los;
  const wrong = k.blocked >= 11 ? "Blocked" : start === 0 && !kept ? "Returned for a touchdown" : kept ? null : kick.aim?.kind === "onside" ? "They recovered it" : k.touchback ? "Touchback" : land - start > (kick.use === "punt" ? 12 : 27) ? "A long return" : null;
  return { yards: net, caught: null, touchdown: false, turnover: false, wrong };
}
export const MEASURE: Record<SpecialPlan["use"], string> = { punt: "Net punt", kickoff: "Yards of field", fg: "Good", pat: "Good", fgblock: "Kicks stopped", puntret: "Return", kickret: "Return" };
