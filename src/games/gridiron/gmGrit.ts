/** How a quarterback runs: whether he takes what is there and gets down, or goes looking for more. */
import type { Persona, Player } from "./gmTypes";

const TYPE: Record<string, number> = { Scrambler: 0.62, Gunslinger: 0.56, "Field General": 0.4, "Pocket Passer": 0.3 };
const NATURE: Partial<Record<Persona, number>> = {
  Fiery: 0.12, Grinder: 0.08, "Chip on his shoulder": 0.12, "Short fuse": 0.12, "Big game": 0.06, Showman: 0.08, Leader: 0.05,
  Quiet: -0.05, Mentor: -0.06, Mercenary: -0.1, Perfectionist: -0.08, "Film junkie": -0.06, Homebody: -0.05,
};
/**
 * 0 gets down as soon as the grass runs out, 1 fights for every yard. His type says most of it, then his size, strength and
 * legs, then his nature (`nature` is how much personalities count in this league). `sore` is 0 to 1: a beaten-up man looks after himself.
 */
export function gritOf(p: Pick<Player, "archetype" | "attrs" | "persona">, weightLb: number, nature = 1, sore = 0): number {
  const a = p.attrs;
  const body = (a.str - 60) / 110 + (weightLb - 220) / 160 + (a.spd - 74) / 130 + (a.bcv - 60) / 200;
  const self = (p.persona ?? []).reduce((n, x) => n + (NATURE[x] ?? 0), 0);
  return Math.min(1, Math.max(0, (TYPE[p.archetype] ?? 0.45) + Math.min(0.32, Math.max(-0.2, body)) + self * Math.min(1.5, nature) - 0.25 * sore));
}
