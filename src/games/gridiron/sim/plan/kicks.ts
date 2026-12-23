/** Puts the two special teams plays of a kick on the same plan format as every other snap. */
import type { KickKind, SimPlayer } from "../play/football";
import { defenseOf, fitSpecial, playOf, standard, type SpecialPlan } from "./special";
import type { DefPlan, PlayPlan } from "./types";

/** Eleven men who came out for a kick. Whoever was told to watch for a fake is ready for one; the rest believe it for a moment. */
export function surprise(dfn: SimPlayer[], ret: SpecialPlan) {
  dfn.forEach((d, i) => {
    const ready = ret.players[i].job.do === "stay" || (ret.use === "fgblock" && ret.players[i].job.do === "jam");
    d.fx = { ...d.fx, reaction: (d.fx?.reaction ?? 1) * (ready ? 1.05 : 2), biteOnFakes: (d.fx?.biteOnFakes ?? 1) * (ready ? 0.9 : 1.6) };
  });
}
export interface KickPlans { kick: SpecialPlan; ret: SpecialPlan }
/** Without a play named, each side runs its standard one. */
export function buildKick(kind: KickKind, side: -1 | 1 = 1, called: Partial<KickPlans> = {}, ballY = 160 / 6): { plan: PlayPlan; def: DefPlan; sp: KickPlans } {
  const onside = kind === "onside";
  const use = onside ? "kickoff" : kind;
  const kick = fitSpecial(called.kick ?? standard(use, onside), ballY);
  const ret = fitSpecial(called.ret ?? standard(kind === "punt" ? "puntret" : use === "kickoff" ? "kickret" : "fgblock", onside), ballY);
  return { plan: { ...playOf(kick), side: kick.aim?.way || side }, def: defenseOf(ret), sp: { kick, ret } };
}
