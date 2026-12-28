/** God Mode while a game is on: set the score, the clock, the ball and the sky between plays, and play on from there. */
import type { GameState } from "./gmEngine";
import { quarterSecs } from "./gmRules";
import type { Weather } from "./gmTypes";

export interface GamePatch { score?: [number, number]; quarter?: number; clock?: number; poss?: 0 | 1; ballOn?: number; down?: number; dist?: number; timeouts?: [number, number]; weather?: Weather }
export const SKIES: Weather[] = ["Clear", "Rain", "Snow", "Wind", "Dome"];
const whole = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : lo);
/** Why the game can't be changed at this moment, if it can't. */
export function gameLocked(g: GameState): string | null {
  if (g.phase === "final") return "The game is over.";
  if (g.phase !== "play") return "Wait for the next snap from scrimmage.";
  if (g.ot) return "Overtime plays out by itself.";
  return g.review ? "Wait for the review." : null;
}
/** Another sky over a game that is on. Not under a roof, and not once it is over. */
export function setSky(g: GameState, sky: Weather): string | null {
  if (g.home.dome || g.weather === "Dome") return "This stadium has a roof.";
  if (g.phase === "final") return "The game is over.";
  if (!SKIES.includes(sky) || sky === "Dome") return "There is no such weather.";
  g.weather = sky;
  return null;
}
/** Changes the game in place, keeping its own books straight. Returns why not, or null. */
export function setGame(g: GameState, x: GamePatch): string | null {
  const no = gameLocked(g);
  if (no) return no;
  if (x.score) for (const s of [0, 1] as const) {
    const want = whole(x.score[s], 0, 99);
    let diff = want - g.score[s];
    g.score[s] = want;
    // The box score by quarters has to add up to it, and no quarter can go below nothing.
    for (let q = Math.min(g.quarter, g.qScores[s].length) - 1; q >= 0 && diff; q--) { const now = g.qScores[s][q], next = Math.max(0, now + diff); diff -= next - now; g.qScores[s][q] = next; }
  }
  if (x.quarter !== undefined) g.quarter = whole(x.quarter, 1, 4);
  if (x.clock !== undefined || x.quarter !== undefined) { g.clock = whole(x.clock ?? g.clock, 1, quarterSecs(g.rules)); g.warned = g.clock <= 120; g.running = false; g.runoff = 0; }
  if (x.timeouts) g.timeouts = [whole(x.timeouts[0], 0, 3), whole(x.timeouts[1], 0, 3)];
  if (x.weather && SKIES.includes(x.weather)) g.weather = x.weather;
  const turned = x.poss !== undefined && x.poss !== g.poss, moved = turned || (x.ballOn !== undefined && x.ballOn !== g.ballOn);
  if (moved) {
    const last = g.drives[g.drives.length - 1];
    if (turned) {
      if (last && !last.result) { last.result = "Turnover"; last.yards = g.ballOn - last.start; }
      g.poss = x.poss!;
    }
    g.ballOn = whole(x.ballOn ?? 100 - g.ballOn, 1, 99);
    if (turned) g.drives.push({ team: g.poss, start: g.ballOn, plays: 0, yards: 0, result: "", quarter: g.quarter, startClock: g.clock });
    g.running = false;
  }
  if (x.down !== undefined) g.down = whole(x.down, 1, 4);
  else if (turned) g.down = 1;
  if (x.dist !== undefined || moved) g.dist = whole(x.dist ?? 10, 1, 100 - g.ballOn);
  g.dist = Math.min(g.dist, 100 - g.ballOn);
  return null;
}
