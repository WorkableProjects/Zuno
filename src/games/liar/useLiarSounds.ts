import { useSoundOnChange } from "../../lib/useGameSounds";
import type { Sfx } from "../../lib/sfx";
import type { Vote } from "./liarEngine";

/** How the room did on a revealed turn. Null when nobody cast a vote. */
export type LiarOutcome = "caught" | "fooled" | null;

/**
 * The room caught the liar when more than half of the votes cast (abstentions do not count)
 * picked the lie. Anything else means the storyteller fooled the room.
 */
export function revealOutcome(votes: Record<string, Vote> | null | undefined, lieIndex: number | null | undefined, storytellerId?: string | null): LiarOutcome {
  if (!votes || lieIndex === null || lieIndex === undefined) return null;
  let cast = 0;
  let right = 0;
  for (const [id, v] of Object.entries(votes)) {
    if (id === storytellerId || v === "abstain") continue;
    cast++;
    if (v === lieIndex) right++;
  }
  if (cast === 0) return null;
  return right * 2 > cast ? "caught" : "fooled";
}

export interface LiarSoundExtras {
  /** Seconds left on a discussion timer. Ticks on each of the last 5 seconds. Null when there is no timer. */
  secondsLeft?: number | null;
  /** Result of the revealed turn. Adds a sting to the reveal. */
  outcome?: LiarOutcome;
}

/** The sound for one change in what the table shows. Exported so tests can read the mapping. */
export function pickLiarSound(prev: string, next: string): Sfx | null {
  const [p0, v0, z0, s0, t0, o0] = prev.split("|");
  const [p1, v1, z1, s1, t1, o1] = next.split("|");
  if (z0 !== z1) return "pause";
  if (p1 !== p0) {
    if (p1 === "reveal") return o1 === "caught" ? "correct" : o1 === "fooled" ? "wrong" : "reveal";
    return p1 === "discuss" ? "reveal" : p1 === "vote" ? "select" : p1 === "done" ? "win" : p1 === "prep" ? "turn" : null;
  }
  // The outcome can arrive a beat after the phase flips, so it also counts on its own.
  if (o1 !== o0 && (o1 === "caught" || o1 === "fooled")) return o1 === "caught" ? "correct" : "wrong";
  if (s1 !== s0) return "turn";
  if (Number(v1) > Number(v0)) return "vote";
  if (t1 !== t0 && t1 !== "-") return t1 === "0" ? "timeUp" : "tick";
  return null;
}

/** Sounds for a LIAR game: phase changes, votes coming in, the last seconds of a timer, and who won the turn. */
export function useLiarSounds(phase: string, votes: number, paused: boolean, storyteller: string | null, extras: LiarSoundExtras = {}): void {
  const t = extras.secondsLeft;
  const tick = typeof t === "number" && t >= 0 && t <= 5 && phase === "discuss" && !paused ? String(t) : "-";
  useSoundOnChange(`${phase}|${votes}|${paused}|${storyteller}|${tick}|${extras.outcome ?? "-"}`, pickLiarSound);
}
