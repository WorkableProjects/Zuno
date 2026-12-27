/**
 * Who has the ball. One rule book for every play animation: the ball is always held, in the air, loose or dead,
 * and it can only move between those states in the ways listed here. After a catch the only ways out are a tackle,
 * a score, out of bounds (all "dead") or a recorded fumble ("loose").
 */
import type { BallState, PlayScript, PlaySpec } from "./gmTypes";

export type { BallState };

const FIELD_W = 53.33;
/** Lateral hash positions, yards from the sideline (NFL hashes sit 70 ft 9 in from each sideline). */
export const HASH_NEAR = 23.58;
export const HASH_FAR = FIELD_W - HASH_NEAR;

/** The lower the level, the wider the marks: thirds of the field in high school, twenty yards in from each side in college. */
export const HASHES = { pro: HASH_NEAR, college: 20, hs: FIELD_W / 3 } as const;
export type Level = keyof typeof HASHES;
let near: number = HASH_NEAR;
/** The field this game is played on. */
export const setHashes = (level: Level = "pro") => { near = HASHES[level]; };

/** Height of a carried ball, yards. */
export const CARRY_H = 1.1;
/** Height of a ball resting on the turf, yards. */
export const GROUND_H = 0.1;
/** Ball centre to carrier centre, yards, toward the end zone he is attacking. */
export const CARRY_OFFSET = 0.25;

/** Every allowed change, and the recorded event that must explain it. `null` means no event is needed. */
export const BALL_CHANGES: Record<BallState, Partial<Record<BallState, Array<PlayScript["events"][number]["kind"]>>>> = {
  dead: { air: ["snap", "kick"], held: ["snap"] },
  held: {
    held: ["handoff"],
    air: ["throw", "kick", "incomplete"], // a spike is a throw into the turf
    loose: ["fumble"],
    dead: ["tackle", "sack", "touchdown", "whistle"],
  },
  air: { held: ["snap", "catch", "interception", "whistle"], dead: ["incomplete", "whistle", "touchdown"], loose: ["fumble"] },
  loose: { held: ["recovery"], dead: ["whistle", "touchdown", "recovery"] },
};

/** Move the ball in to the nearest hash mark, as the officials do. */
export const toHash = (y: number): number => Math.min(FIELD_W - near, Math.max(near, y));

/**
 * Where across the field the next snap starts, in the next offense's own frame.
 * A side's frame mirrors when possession changes, but not when the teams swap ends between quarters.
 */
export function nextBallY(prev: { spec: PlaySpec; script: PlayScript } | null, next: Pick<PlaySpec, "offTeam" | "special">): number {
  const mid = FIELD_W / 2;
  // Tries and free kicks may be placed anywhere between the hashes; teams use the middle.
  if (!prev || (next.special && next.special !== "punt" && next.special !== "fg")) return mid;
  const o = prev.spec.outcome;
  const p = prev.spec;
  if (p.special && p.special !== "punt" && p.special !== "kickoff" && p.special !== "onside" && p.special !== "fg") return mid;
  if (o.touchback || o.touchdown || o.defTouchdown || o.safety) return mid;
  const y = toHash(prev.script.spotY);
  return p.offTeam === next.offTeam ? y : FIELD_W - y;
}

export interface BallFault {
  t: number;
  rule: "transition" | "carrier-gap" | "carrier-speed" | "carrier-change";
  text: string;
}

/** Check a finished script against the ball rules. An empty list means the ball behaved. */
export function auditBall(s: PlayScript): BallFault[] {
  const out: BallFault[] = [];
  // A snap is recorded when it leaves the center, up to 0.8 s before a deep punter has it.
  const near = (t: number, kinds: string[]) => s.events.some((e) => kinds.includes(e.kind) && e.t > t - s.dt * (e.kind === "snap" ? 9 : 1.5) && e.t < t + s.dt * 1.5);
  let caught = false;
  for (let i = 0; i < s.frames.length; i++) {
    const t = i * s.dt;
    const f = s.frames[i];
    const c = s.carrier[i];
    const st = s.ball[i];
    if (st === "held" && c < 0) out.push({ t, rule: "carrier-gap", text: "held by nobody" });
    if (c >= 0) {
      const gap = Math.hypot(f[44] - f[c * 2], f[45] - f[c * 2 + 1]);
      if (gap > 1) out.push({ t, rule: "carrier-gap", text: `${gap.toFixed(2)} yards from the carrier` });
    }
    if (i === 0) continue;
    const pc = s.carrier[i - 1];
    const ps = s.ball[i - 1];
    if (ps !== st || (st === "held" && pc !== c)) {
      const need = BALL_CHANGES[ps][st];
      if (!need) out.push({ t, rule: "transition", text: `${ps} to ${st} is not allowed` });
      else if (!near(t, need)) out.push({ t, rule: "transition", text: `${ps} to ${st} without ${need.join(" or ")}` });
    }
    if (caught && pc >= 0 && c !== pc && !near(t, ["fumble"])) out.push({ t, rule: "carrier-change", text: `carrier ${pc} became ${c} with no fumble` });
    if (c >= 0 && c === pc) {
      const p = s.frames[i - 1];
      const ball = Math.hypot(f[44] - p[44], f[45] - p[45]);
      const man = Math.hypot(f[c * 2] - p[c * 2], f[c * 2 + 1] - p[c * 2 + 1]);
      if (ball > man + 0.01) out.push({ t, rule: "carrier-speed", text: `ball moved ${ball.toFixed(2)}, carrier ${man.toFixed(2)}` });
    }
    if (st === "held" && ps === "air" && !near(t, ["snap"])) caught = true;
    if (st === "loose") caught = false;
  }
  return out;
}
