/** What each side wears: every club's own design, home or away. */
import type { StadiumTeam } from "./look";
import type { TeamLook } from "./playerView";
import { inkHex, uniformOf } from "./uniforms";

export { readable } from "./look";

export function kitOf(team: Pick<StadiumTeam, "abbr" | "name" | "colors">, away: boolean): TeamLook {
  const uni = uniformOf(team);
  const kit = away ? uni.away : uni.home;
  const { colors } = team;
  const hex = (i: Parameters<typeof inkHex>[0]) => inkHex(i, colors);
  return { colors, away, uni, kit, jersey: hex(kit.jersey[0]), pants: hex(kit.pants[0]), helmet: hex(uni.shell[0]), stripe: hex(kit.jersey[1]), number: hex(kit.number) };
}

const light = (hex: string) => { const f = (i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); };
const apart = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Both sides of one game. The home club wears what it likes; when the visitors' road kit is too close to it, they bring the other one. */
export function kitsFor(home: Parameters<typeof kitOf>[0], away: Parameters<typeof kitOf>[0]): [TeamLook, TeamLook] {
  const h = kitOf(home, false);
  const [road, other] = [kitOf(away, true), kitOf(away, false)];
  return [h, apart(h.jersey, road.jersey) >= 2 || apart(h.jersey, road.jersey) >= apart(h.jersey, other.jersey) ? road : other];
}
