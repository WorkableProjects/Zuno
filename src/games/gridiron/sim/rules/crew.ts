/**
 * The seven officials as people. Each one stands where he really works, runs with the play no faster than a man his age can,
 * has his own things to watch, and sees only what nobody is standing in front of. A foul nobody could see is not called;
 * one right in front of the man whose job it is is called a shade sooner. Nothing in here is left to chance.
 */
import { clamp, dist, len, scale, sub, type V3 } from "../math";
import { YARD } from "../physics/units";
import type { FoulName } from "./fouls";

const far2 = (x: number, z: number) => Math.sqrt(x * x + z * z);

export const CREW_POSTS = ["ref", "umpire", "down", "line", "field", "side", "back"] as const;
export type CrewPost = (typeof CREW_POSTS)[number];
const W = (160 / 3) * YARD;
/** Metres downfield from the ball, where across, how close he keeps to the play, and how fast he can go. */
const WORK: Record<CrewPost, { down: number; across: number; keep: number; pace: number }> = {
  ref: { down: -12.5, across: W * 0.62, keep: 0.45, pace: 5.6 }, umpire: { down: -11.5, across: W * 0.38, keep: 0.5, pace: 5.6 },
  down: { down: 0, across: -0.6, keep: 0.95, pace: 6.4 }, line: { down: 0, across: W + 0.6, keep: 0.95, pace: 6.4 },
  field: { down: 18.3, across: W + 0.6, keep: 0.8, pace: 6.8 }, side: { down: 18.3, across: -0.6, keep: 0.8, pace: 6.8 }, back: { down: 23, across: W / 2, keep: 0.8, pace: 6.8 },
};
/** Whose foul it is. The others may still throw for it, but they were looking at something else. */
const JOB: Partial<Record<FoulName, readonly CrewPost[]>> = {
  "Offensive holding": ["ref", "umpire", "down", "line"], "Illegal use of hands": ["ref", "umpire"], "Chop block": ["ref", "umpire", "down", "line"], "Roughing the passer": ["ref"], "Intentional grounding": ["ref", "umpire"],
  "Defensive holding": ["field", "side", "back", "down", "line"], "Illegal contact": ["field", "side", "back", "down", "line"], "Defensive pass interference": ["field", "side", "back"], "Offensive pass interference": ["field", "side", "back"],
  "Ineligible man downfield": ["umpire", "down", "line"], "Hit on a defenseless receiver": ["field", "side", "back"], "Roughing the kicker": ["ref"], "Running into the kicker": ["ref"], "Kick catch interference": ["back", "field", "side"],
};
interface Body { id: number; com: V3 }
export interface Seen { /** 0 hidden to 1 perfect. */ view: number; by: number }

export class Crew {
  readonly at: V3[];
  constructor(private readonly losX: number) { this.at = CREW_POSTS.map((p) => [losX + WORK[p].down, 1.7, WORK[p].across]); }
  /** Everybody after the play for `dt` seconds. The deep ones back up ahead of it, the wings stay level, the two in the backfield trail. */
  run(dt: number, ball: V3) {
    const gone = ball[0] - this.losX;
    CREW_POSTS.forEach((p, i) => {
      const w = WORK[p], deep = w.down > 1, me = this.at[i];
      const x = clamp(deep ? this.losX + Math.max(w.down, gone + 6) : this.losX + w.down + Math.max(0, gone) * (p === "ref" || p === "umpire" ? 0.75 : w.keep), -2, 122 * YARD);
      const z = w.across < 0 || w.across > W ? w.across : w.across + (ball[2] - W / 2) * 0.4;
      const [dx, dz] = [x - me[0], z - me[2]], d = far2(dx, dz), k = d < 1e-6 ? 0 : Math.min(1, (w.pace * dt) / d);
      me[0] += dx * k; me[2] += dz * k;
    });
  }
  /** Who has the best look at `spot`, and how good it is. `in_`: the two men it is about, who do not hide themselves. */
  sees(name: FoulName, spot: V3, in_: readonly number[], bodies: readonly Body[]): Seen {
    let best: Seen = { view: 0, by: 0 };
    CREW_POSTS.forEach((p, i) => {
      const eye = this.at[i], d = sub(spot, eye), far = len(d), own = JOB[name]?.includes(p) ?? true;
      if (far < 0.5) { best = { view: 1, by: i }; return; }
      const u = scale(d, 1 / far);
      let clear = 1;
      for (const b of bodies) {
        if (in_.includes(b.id)) continue;
        const r = sub(b.com, eye), along = r[0] * u[0] + r[2] * u[2];
        if (along < 0.5 || along > far - 0.35) continue;
        const off = dist([r[0], 0, r[2]], [u[0] * along, 0, u[2] * along]);
        // Men stand between him and it, but seldom so well that nothing shows past them.
        if (off < 0.4) clear *= 0.5 + 0.5 * (off / 0.4);
      }
      const view = clear * clamp(1.12 - far / 46, 0.1, 1) * (own ? 1 : 0.55);
      if (view > best.view) best = { view, by: i };
    });
    return best;
  }
}
/** What a look is worth to a call: a little under even for a poor one, a little over for a good one, and nothing at all for none. */
export const callOf = (view: number): number => (view < 0.13 ? 0 : 0.86 + 0.13 * clamp((view - 0.13) / 0.7, 0, 1));
