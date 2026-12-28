/** What each side wears: every club's own design, home or away. */
import type { StadiumTeam } from "./look";
import type { TeamLook } from "./playerView";
import { setsOf } from "../nfl/uniforms";
import { inkHex, closetOf, uniformOf } from "./uniforms";

export { readable } from "./look";

export function kitOf(team: Pick<StadiumTeam, "abbr" | "name" | "colors" | "uniform" | "nfl" | "wear">, away: boolean): TeamLook {
  // A real club puts on a whole set, helmet and all: the one laid out for today, or home and road.
  const sets = team.nfl && !team.uniform ? setsOf(team.abbr) : null;
  const own = sets ? sets[team.wear ?? (away ? 1 : 0)] ?? sets[0] : uniformOf(team), alt = sets ? undefined : ((team.wear ?? 0) >= 2 ? closetOf(team)[team.wear! - 2] : undefined);
  const uni = alt ? { ...own, shell: alt.shell, paint: alt.paint } : own;
  const kit = alt ? alt.kit : away ? uni.away : uni.home;
  const { colors } = team;
  const hex = (i: Parameters<typeof inkHex>[0]) => inkHex(i, colors);
  return { colors, away, uni, kit, club: team.name, jersey: hex(kit.jersey[0]), pants: hex(kit.pants[0]), helmet: hex(uni.shell[0]), stripe: hex(kit.jersey[1]), number: hex(kit.number) };
}

const light = (hex: string) => { const f = (i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
const apart = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Both sides of one game. The home club wears what it likes; when the visitors' road kit is too close to it, somebody brings the other one. */
export function kitsFor(home: Parameters<typeof kitOf>[0], away: Parameters<typeof kitOf>[0]): [TeamLook, TeamLook] {
  const pairs = ([[false, true], [false, false], [true, false], [true, true]] as const).map(([h, a]): [TeamLook, TeamLook] => [kitOf(home, h), kitOf(away, a)]);
  const far = ([h, a]: [TeamLook, TeamLook]) => apart(h.jersey, a.jersey);
  return pairs.find((p) => far(p) >= 2) ?? pairs.reduce((a, b) => (far(b) > far(a) ? b : a));
}
