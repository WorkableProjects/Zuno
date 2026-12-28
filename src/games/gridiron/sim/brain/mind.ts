/**
 * What smart football players do without being told, and what a team learns about the other one while the game goes on. Nobody
 * here knows a play call or a button: only where people are, and what they have done so far today.
 */
import { clamp, cos, PI, sin, type V3 } from "../math";

const far2 = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** What everybody on the other sideline has noticed by now. */
export interface Habits {
  /** The man most throws go to, as an index into the eleven, and what share of them, 0 to 1. */
  favorite?: { who: number; share: number };
  /** The move the ball carriers keep using. */
  tell?: string;
}
export interface Seen { targets: ReadonlyArray<number>; moves: ReadonlyArray<string | undefined> }
/** The last twenty throws and ten runs with a move in them. It takes a few before anybody calls it a habit. */
export function habitsOf(s: Seen, onField: readonly number[]): Habits {
  const out: Habits = {}, throws = s.targets.slice(-20), moves = s.moves.filter((m): m is string => !!m).slice(-10);
  if (throws.length >= 6) {
    const n = new Map<number, number>();
    for (const id of throws) n.set(id, (n.get(id) ?? 0) + 1);
    const [id, most] = [...n].sort((a, b) => b[1] - a[1])[0], who = onField.indexOf(id), share = most / throws.length;
    if (who >= 6 && share > 0.3) out.favorite = { who, share };
  }
  for (const m of new Set(moves)) if (moves.filter((x) => x === m).length >= 3) out.tell = m;
  return out;
}

interface Man { com: V3; comVel: V3 }
const flatFar = (a: V3, x: number, z: number) => far2(a[0] - x, a[2] - z);
/**
 * The hole in a zone, seen by a receiver who has run his route: the nearest grass no defender is on or drifting to, with
 * nobody between it and the passer. Null when where he stands is as good as anywhere.
 */
export function softSpot(me: Man, passer: V3, defenders: readonly Man[], line: number, wide: number): V3 | null {
  const worth = (x: number, z: number) => {
    let near = 9, lane = 9;
    const [px, pz] = [x - passer[0], z - passer[2]], l = far2(px, pz) || 1;
    for (const d of defenders) {
      near = Math.min(near, flatFar(d.com, x - d.comVel[0] * 0.35, z - d.comVel[2] * 0.35));
      const [ax, az] = [d.com[0] - passer[0], d.com[2] - passer[2]], along = (ax * px + az * pz) / l;
      if (along > 1 && along < l - 0.5) lane = Math.min(lane, Math.abs(ax * pz - az * px) / l);
    }
    return Math.min(near, 5) + 0.7 * Math.min(lane, 2.5);
  };
  const here = worth(me.com[0], me.com[2]);
  let best = here + 0.55, spot: V3 | null = null;
  for (let k = 0; k < 10; k++) for (const r of [1.6, 3.4]) {
    const a = (k / 10) * PI * 2, x = me.com[0] + cos(a) * r, z = me.com[2] + sin(a) * r;
    if (z < 1.6 || z > wide - 1.6 || x < line + 1.5) continue;
    const v = worth(x, z) - r * 0.16;
    if (v > best) { best = v; spot = [x, 0, z]; }
  }
  return spot;
}

/** Whose man this is when two zones could both take him: 0 when he is mine, up to 1 when a teammate is on him already. */
export function takenBy(me: Man, mine: V3, at: V3, mates: ReadonlyArray<{ man: Man; home: V3 }>): number {
  const [d, h] = [flatFar(me.com, at[0], at[2]), flatFar(mine, at[0], at[2])];
  let taken = 0;
  for (const m of mates) {
    const closer = clamp((d - flatFar(m.man.com, at[0], at[2]) - 0.6) / 2.5, 0, 1), nearer = clamp((h - flatFar(m.home, at[0], at[2]) + 1) / 4, 0, 1);
    taken = Math.max(taken, closer * nearer);
  }
  return taken;
}
/**
 * Two men in coverage whose receivers cross close together: fighting through the traffic loses a step, so they trade. True when the
 * trade leaves both of them nearer to a man, by enough that it is worth saying out loud.
 */
export function trades(a: Man, b: Man, his: Man, theirs: Man): boolean {
  if (flatFar(his.com, theirs.com[0], theirs.com[2]) > 2.6) return false;
  const soon = (m: Man) => [m.com[0] + m.comVel[0] * 0.45, m.com[2] + m.comVel[2] * 0.45] as const;
  const [p, q] = [soon(his), soon(theirs)];
  const now = flatFar(a.com, p[0], p[1]) + flatFar(b.com, q[0], q[1]), then = flatFar(a.com, q[0], q[1]) + flatFar(b.com, p[0], p[1]);
  return then < now - 1.5;
}
/** A move everybody has seen three times already works less often. */
export const stale = (move: string, h: Habits | undefined): number => (h?.tell === move ? 0.76 : 1);
