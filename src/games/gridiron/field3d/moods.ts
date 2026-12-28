/**
 * What men do in the seconds after a whistle, worked out from what has just happened to them: a hand for the one on the ground, a look at
 * the hands that dropped it, a word for the man across, an arm for the first down. Nobody is told to act: each does what fits what he did.
 */
import { hashSeed, mulberry32 } from "../gmRandom";
import type { PlayLog, PlayLogEvent } from "../sim/log/playlog";
import type { Act } from "./life";

/** `by` stands him beside somebody, that far away; `at` only turns him toward somebody. */
export interface Mood { act: Act; by?: number; far?: number; at?: number }
export interface After { events: readonly PlayLogEvent[]; /** Where everybody was when it ended. */ spots: ReadonlyArray<{ x: number; z: number }>; /** 1 when the offense goes toward more x. */ dir: 1 | -1; /** Yards it made, and yards it needed. */ gained: number; needed: number | null; passer: number; seed: number }
export function moodsAfter(a: After): Map<number, Mood> {
  const out = new Map<number, Mood>(), r = mulberry32(hashSeed("mood", a.seed)), chance = (p: number) => r() < p, put = (i: number | undefined, m: Mood) => { if (i !== undefined && i >= 0 && i < a.spots.length && !out.has(i)) out.set(i, m); };
  const last = (...k: PlayLogEvent["kind"][]) => [...a.events].reverse().find((e) => k.includes(e.kind)), gap = (i: number, j: number) => Math.hypot(a.spots[i].x - a.spots[j].x, a.spots[i].z - a.spots[j].z);
  const near = (i: number, from: number, to: number, n: number, reach: number) => a.spots.map((_, j) => j).filter((j) => j >= from && j < to && j !== i && !out.has(j) && gap(i, j) < reach).sort((x, y) => gap(i, x) - gap(i, y)).slice(0, n);
  const down = last("down", "sack", "out"), drop = last("drop"), swat = last("tip"), inc = last("incomplete"), pick = last("interception"), catcher = last("catch")?.who, sack = a.events.some((e) => e.kind === "sack");
  if (a.events.some((e) => e.kind === "touchdown" || e.kind === "kick")) return out;
  if (pick?.who !== undefined) {
    put(a.passer, { act: chance(0.5) ? "crown" : "slump" });
    for (const j of near(pick.who, 11, 22, 3, 14)) put(j, { act: "point", at: pick.who });
    return out;
  }
  if (sack) {
    // Nobody lets a quarterback get up alone, and somebody up front knows whose man it was.
    const two = near(a.passer, 0, 6, 2, 12);
    for (const j of two) put(j, { act: "grab", by: a.passer, far: 0.95 });
    put(near(a.passer, 0, 6, 1, 14)[0], { act: "palms" });
    return out;
  }
  if (inc || drop) {
    const meant = drop?.who ?? inc?.who, foe = swat?.who !== undefined && swat.who >= 11 ? swat.who : meant !== undefined ? near(meant, 11, 22, 1, 4)[0] : undefined;
    if (drop?.who !== undefined && drop.who < 11) { put(drop.who, { act: chance(0.55) ? "slump" : "crown" }); put(a.passer, { act: "clap", at: drop.who }); }
    else {
      if (foe !== undefined) put(foe, { act: chance(0.5) ? "wide" : "shake", ...(meant !== undefined ? { at: meant } : {}) });
      if (meant !== undefined && meant < 11) put(meant, foe !== undefined && gap(meant, foe) < 3 && chance(0.4) ? { act: "plead" } : { act: "palms", at: a.passer });
      put(a.passer, { act: chance(0.4) ? "shrug" : "tap", ...(meant !== undefined ? { at: meant } : {}) });
    }
    return out;
  }
  const man = down?.who !== undefined && down.who < 11 ? down.who : catcher;
  if (man === undefined || man >= 11) return out;
  const foe = down?.by !== undefined && down.by >= 11 ? down.by : near(man, 11, 22, 1, 3)[0];
  const made = a.needed !== null && a.gained >= a.needed;
  if (made) { put(man, { act: "first" }); for (const j of near(man, 0, 11, 1, 9)) put(j, { act: "tap", by: man, far: 1.05 }); if (chance(0.5)) put(a.passer, { act: "fist" }); }
  else if (a.gained <= 1 && foe !== undefined) { put(foe, { act: chance(0.5) ? "fist" : "pound" }); for (const j of near(foe, 11, 22, 2, 7)) put(j, { act: "clap", by: foe, far: 1.2 }); if (chance(0.5)) put(man, { act: "slam" }); }
  // A hand up: from one of his own, or, more often than people think, from the man who put him there.
  if (foe !== undefined && !out.has(foe) && chance(0.45)) put(foe, { act: "grab", by: man, far: 0.95 });
  else if (!made) put(near(man, 0, 11, 1, 8)[0], { act: "grab", by: man, far: 0.95 });
  // Two who have been at each other all day still are.
  if (chance(0.35)) for (let i = 6; i < 11; i++) { const j = out.has(i) ? undefined : near(i, 11, 22, 1, 3.2)[0]; if (j !== undefined) { put(i, { act: "talk", by: j, far: 1.1 }); put(j, { act: "talk", by: i, far: 1.1 }); break; } }
  if (chance(0.3)) put(near(man, 0, 6, 1, 30)[0], { act: "hips" });
  return out;
}
/** The same, read off the film of a play. */
export function moodsOf(log: PlayLog, dir: 1 | -1, passer: number, needed: number | null, size: number, stride: number): Map<number, Mood> {
  const end = (log.frames - 1) * size, d = log.data, spots = log.players.map((_, i) => ({ x: d[end + i * stride], z: d[end + i * stride + 2] })), ball0 = d[size - 7], down = [...log.events].reverse().find((e) => e.kind === "down" || e.kind === "out"), at = down?.who !== undefined ? spots[down.who]?.x : undefined;
  const gained = at === undefined ? 0 : ((at - ball0) * dir) / 0.9144;
  return moodsAfter({ events: log.events, spots, dir, gained, needed, passer, seed: Math.round(Math.abs(d[end] * 1000)) + log.frames });
}
