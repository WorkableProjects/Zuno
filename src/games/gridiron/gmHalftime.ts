/** What a staff changes at halftime, from how the first half went. Watched and simulated games use the same rules. */
import type { GameState } from "./gmEngine";
import { clamp } from "./gmRandom";
import type { Coverage, GamePlan, Team } from "./gmTypes";

export const HALFTIME_LABELS = { passRatio: "Pass ratio", aggression: "4th-down aggression", blitz: "Blitz frequency", tempo: "Tempo" } as const;
export type HalftimePlan = Pick<GamePlan, keyof typeof HALFTIME_LABELS> & { coverage: Coverage };
export const halftimePlan = (t: Team): HalftimePlan => ({ passRatio: t.plan.passRatio, aggression: t.plan.aggression, blitz: t.plan.blitz, tempo: t.plan.tempo, coverage: t.coverage });
/** What differs, in the words the second-half card uses. */
export const halftimeChanges = (was: HalftimePlan, t: Team): string[] => [
  ...(Object.keys(HALFTIME_LABELS) as Array<keyof typeof HALFTIME_LABELS>).filter((k) => t.plan[k] !== was[k]).map((k) => `${HALFTIME_LABELS[k]} ${was[k]} → ${t.plan[k]}`),
  ...(t.coverage !== was.coverage ? [`Coverage ${was.coverage} → ${t.coverage}`] : []),
];

/** Adjusts this game's copy of the club (never the saved plan) and returns what changed. */
export function computerHalftime(g: GameState, side: 0 | 1): string[] {
  const t = side === 0 ? g.home : g.away;
  const was = halftimePlan(t);
  const half = (teamId: number) => {
    const s = { rAtt: 0, rYds: 0, pAtt: 0, pCmp: 0, pYds: 0, pInt: 0, sacked: 0 };
    for (const [id, line] of Object.entries(g.stats)) if (g.players[Number(id)]?.teamId === teamId) for (const k of Object.keys(s) as Array<keyof typeof s>) s[k] += line[k];
    const drops = s.pAtt + s.sacked;
    return { ...s, drops, carry: s.rAtt >= 6 ? s.rYds / s.rAtt : null, pass: drops >= 8 ? s.pYds / drops : null };
  };
  const us = half(t.id);
  const them = half((side === 0 ? g.away : g.home).id);
  const lead = g.score[side] - g.score[1 - side];
  let { passRatio, aggression, blitz, tempo } = t.plan;

  // The scoreboard: chase it when behind, sit on it when ahead.
  if (lead <= -10) { passRatio += 10; tempo += 12; aggression += 12; }
  else if (lead <= -4) { tempo += 6; aggression += 5; }
  else if (lead >= 10) { passRatio -= 8; tempo -= 12; aggression -= 8; }
  // Our offense: lean on whatever is working.
  if (us.carry !== null && us.carry >= 4.8 && (us.pass ?? 0) < 7) passRatio -= 8;
  else if (us.pass !== null && us.pass >= 7 && (us.carry ?? 4) < 3.8) passRatio += 8;
  if (us.pInt >= 2) passRatio -= 6;
  // Their offense: cover what is hurting, rush a passer who has had all day.
  if (them.pass !== null && them.pass >= 8) { t.coverage = "Cover 2"; blitz -= 10; }
  else if (them.carry !== null && them.carry >= 5) t.coverage = "Cover 3";
  else if (them.drops >= 10 && them.pCmp / them.pAtt >= 0.7) t.coverage = "Cover 1";
  if (them.drops >= 10 && them.sacked === 0 && (them.pass ?? 0) < 8) blitz += 12;

  Object.assign(t.plan, { passRatio: clamp(passRatio, 0, 100), aggression: clamp(aggression, 0, 100), blitz: clamp(blitz, 0, 100), tempo: clamp(tempo, 0, 100) });
  return halftimeChanges(was, t);
}

/** For games nobody watches: both staffs go in at the half and adjust. */
export function bothHalftimes(g: GameState) {
  computerHalftime(g, 0);
  computerHalftime(g, 1);
}
