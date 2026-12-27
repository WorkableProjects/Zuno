/** The five scenes that decide whether physics-driven football works, plus a full 22-man collision for timing. */
import { add, atan2, clamp, len, norm, qAxis, qRot, scale, smooth, sub, turn, type V3 } from "../math";
import { P, type Build, type Intent, type PlayerBody } from "./body";
import { chase, Stage, type Brain, type Spawn } from "./stage";
import type { JoltModule } from "./world";

export const BUILDS: Record<"QB" | "RB" | "WR" | "OL" | "DL" | "LB" | "CB", Build> = {
  QB: { heightIn: 76, weightLb: 222, speed: 0.4, strength: 0.45, agility: 0.5 },
  RB: { heightIn: 70, weightLb: 214, speed: 0.85, strength: 0.6, agility: 0.85 },
  WR: { heightIn: 73, weightLb: 198, speed: 0.92, strength: 0.4, agility: 0.88 },
  OL: { heightIn: 77, weightLb: 315, speed: 0.1, strength: 0.9, agility: 0.3 },
  DL: { heightIn: 75, weightLb: 300, speed: 0.25, strength: 0.88, agility: 0.4 },
  LB: { heightIn: 74, weightLb: 238, speed: 0.65, strength: 0.72, agility: 0.65 },
  CB: { heightIn: 71, weightLb: 194, speed: 0.92, strength: 0.4, agility: 0.92 },
};

export interface SceneInfo {
  id: "run" | "tackle" | "broken" | "block" | "catch" | "pile" | "lines";
  name: string;
  about: string;
  seconds: number;
}
export const SCENES: SceneInfo[] = [
  { id: "run", name: "Run and cut", about: "Sprint, a hard cut each way, then stop. Nobody touches him, so he has to stay up on his own.", seconds: 6.5 },
  { id: "tackle", name: "Tackle", about: "A linebacker chases down a runner. No script decides if he goes down.", seconds: 7 },
  { id: "broken", name: "Mismatch", about: "The same tackle, but a 180 lb corner tries it on a 260 lb back. Press New try: some he brings down, some he bounces off.", seconds: 7 },
  { id: "block", name: "Block", about: "A 315 lb guard drives a 238 lb linebacker. Size and leverage decide who moves.", seconds: 4 },
  { id: "catch", name: "Throw and catch", about: "A real spiral to a receiver on the run, then a corner arrives to hit him.", seconds: 9 },
  { id: "pile", name: "Five-man pile", about: "Four defenders meet one runner.", seconds: 7 },
  { id: "lines", name: "All 22", about: "Both full lines collide at once. This is the timing test.", seconds: 6 },
];

const to = (x: number, z: number): number => atan2(x, z);
/** Run through a list of points, slowing into sharp corners so the feet can make the turn. */
const away = (p: PlayerBody, points: Array<[number, number]>, state: { i: number }, speed: number): [number, number] | null => {
  while (state.i < points.length) {
    const [x, z] = points[state.i];
    const dx = x - p.com[0];
    const dz = z - p.com[2];
    const d = Math.sqrt(dx * dx + dz * dz);
    const next = points[state.i + 1];
    let corner = 0;
    if (next) {
      const nx = next[0] - x;
      const nz = next[1] - z;
      const c = (dx * nx + dz * nz) / Math.max(1e-6, d * Math.sqrt(nx * nx + nz * nz));
      corner = speed * clamp(0.62 + 0.38 * c, 0.35, 1);
    }
    const past = d < 3 && dx * p.comVel[0] + dz * p.comVel[2] < 0;
    if (d > 0.7 && !past) {
      const v = Math.min(speed, Math.sqrt(corner * corner + 2 * 6.5 * Math.max(0, d - 0.5)));
      return [(dx / d) * v, (dz / d) * v];
    }
    state.i++;
  }
  return null;
};
const vary = (s: () => number, b: Build): Build => ({
  ...b,
  weightLb: b.weightLb + Math.round((s() - 0.5) * 16),
  strength: clamp(b.strength + (s() - 0.5) * 0.16, 0, 1),
  speed: clamp(b.speed + (s() - 0.5) * 0.1, 0, 1),
});

export function buildScene(J: JoltModule, id: SceneInfo["id"], seed = 1, tune: { [K in keyof typeof BUILDS]?: Partial<Build> } = {}): Stage {
  const b = (k: keyof typeof BUILDS): Build => ({ ...BUILDS[k], ...tune[k] });
  const z0 = 24;
  if (id === "broken") return buildScene(J, "tackle", seed, { RB: { weightLb: 260, strength: 0.95 }, LB: { weightLb: 180, strength: 0.3 }, ...tune });
  if (id === "run") {
    const s = new Stage(J, [{ team: 0, num: 22, build: b("RB"), at: [20, z0], yaw: to(1, 0) }], seed, [20, 0.2, z0]);
    const p = s.players[0];
    s.ball.give(p, false);
    const jig = (s.rand() - 0.5) * 2;
    const path: Array<[number, number]> = [[31, z0 + jig * 0.4], [36, z0 + 6], [42, z0 - 3 + jig], [51, z0 - 3]];
    const st = { i: 0 };
    s.brains[0] = (_s, me) => {
      if (_s.t < 0.5) return { vel: [0, 0], arms: "carry", crouch: 0.35, face: to(1, 0) };
      const v = away(me, path, st, me.topSpeed);
      return v ? { vel: v, arms: "carry" } : { vel: [0, 0], arms: "carry", crouch: 0.2 };
    };
    return s;
  }
  if (id === "tackle") {
    const probe = new Stage(J, [
      { team: 0, num: 22, build: b("RB"), at: [20, z0], yaw: to(1, 0) },
      { team: 1, num: 54, build: b("LB"), at: [33, z0 + 5], yaw: to(-1, -0.3) },
    ], seed, [20, 0.2, z0]);
    const s = probe;
    s.ball.give(s.players[0], false);
    const goal: [number, number] = [70, z0 - 3 + s.rand() * 4];
    s.brains[0] = (_s, me) => ({ vel: s.t < 0.3 ? [0, 0] : away(me, [goal], { i: 0 }, me.topSpeed) ?? [0, 0], arms: "carry" });
    const go = chase(0);
    const wait = 0.35 + s.rand() * 0.25;
    s.brains[1] = (_s, me) => (s.t < wait ? { vel: [0, 0], crouch: 0.4, arms: "ready" } : go(s, me));
    return s;
  }
  if (id === "block") {
    const s = new Stage(J, [
      { team: 0, num: 66, build: b("OL"), at: [30, z0], yaw: to(1, 0) },
      { team: 1, num: 54, build: b("LB"), at: [31.6, z0 + (seed % 5) * 0.03], yaw: to(-1, 0) },
    ], seed, [24, 0.2, z0 + 8]);
    s.brains[0] = block(1, 0.3);
    s.brains[1] = block(0, 0.3);
    return s;
  }
  if (id === "catch") {
    const s = new Stage(J, [
      { team: 0, num: 12, build: b("QB"), at: [20, z0], yaw: to(1, 0) },
      { team: 0, num: 81, build: b("WR"), at: [25, z0 - 11], yaw: to(1, 0) },
      { team: 1, num: 24, build: b("CB"), at: [56, z0 - 1], yaw: to(-1, 0) },
    ], seed, [20, 1.2, z0]);
    const [qb, wr] = s.players;
    s.ball.give(qb, false);
    const breakAt = 36 + (s.rand() - 0.5) * 3;
    const route: Array<[number, number]> = [[breakAt, z0 - 11], [breakAt + 16, z0 + 1]];
    const st = { i: 0 };
    const err: V3 = [(s.rand() - 0.5) * 1.1, (s.rand() - 0.5) * 0.7, (s.rand() - 0.5) * 1.1];
    const arm = 22 + s.rand() * 4;
    let caught = -1;
    // He starts his motion when the receiver makes his break, so the ball is in the air early.
    let broke = -1;
    s.brains[0] = (_s, me) => {
      const look = sub(wr.com, me.com);
      const face = to(look[0], look[2]);
      if (broke < 0 && st.i > 0) broke = s.t;
      if (s.t < 0.9) return { vel: [-3.2, 0], face, arms: "ready" };
      const since = broke < 0 ? -1 : s.t - broke;
      if (since < 0.45) return { vel: [0, 0], face: face + (since > 0.05 ? 0.35 : 0), arms: since > 0.05 ? "cock" : "ready" };
      if (s.ball.holder === me) {
        s.catcher = wr;
        // Lead him: he will be further along the route by the time it gets there.
        const dir = norm([route[1][0] - wr.com[0], 0, route[1][1] - wr.com[2]], [1, 0, 0]);
        s.throwTo((t) => [wr.com[0] + dir[0] * wr.topSpeed * 0.8 * t, 1.45, wr.com[2] + dir[2] * wr.topSpeed * 0.8 * t], arm, err);
      }
      return { vel: [0.8, 0], face, arms: since < 0.95 ? "follow" : "ready" };
    };
    s.brains[1] = (_s, me) => {
      if (s.t < 0.35) return { vel: [0, 0], crouch: 0.25 };
      if (s.ball.holder === me) {
        if (caught < 0) caught = s.t;
        return { vel: [me.topSpeed, 0.8], arms: "carry" };
      }
      if (s.ball.mode === "air") {
        const m = s.meet(me);
        if (m) return track(me, m.at, m.t, s.w.vel(s.ball.body));
      }
      if (s.whistleAt >= 0) return { vel: [0, 0] };
      const v = away(me, route, st, me.topSpeed * 0.9);
      return { vel: v ?? [me.topSpeed * 0.6, 0] };
    };
    const hit = chase(1);
    s.brains[2] = (_s, me) => (caught < 0 ? { vel: [0, 0], crouch: 0.35, arms: "ready", face: to(wr.com[0] - me.com[0], wr.com[2] - me.com[2]) } : hit(s, me));
    return s;
  }
  if (id === "pile") {
    const s = new Stage(J, [
      { team: 0, num: 22, build: b("RB"), at: [20, z0], yaw: to(1, 0) },
      { team: 1, num: 97, build: b("DL"), at: [29.5, z0 + 0.5], yaw: to(-1, 0) },
      { team: 1, num: 54, build: b("LB"), at: [29.6, z0 - 3.2], yaw: to(-1, 0.3) },
      { team: 1, num: 52, build: b("LB"), at: [29.8, z0 + 4.2], yaw: to(-1, -0.3) },
      { team: 1, num: 33, build: b("CB"), at: [31.5, z0 - 0.8], yaw: to(-1, 0) },
    ], seed, [20, 0.2, z0]);
    s.ball.give(s.players[0], false);
    const goal: [number, number] = [70, z0 + (s.rand() - 0.5) * 3];
    s.brains[0] = (_s, me) => ({ vel: s.t < 0.3 ? [0, 0] : away(me, [goal], { i: 0 }, me.topSpeed) ?? [0, 0], arms: "carry", crouch: s.holding(1) ? 0.5 : 0 });
    for (let i = 1; i < 5; i++) {
      const go = chase(0, 0.92);
      const wait = 0.25 + i * 0.08;
      s.brains[i] = (_s, me) => (s.t < wait ? { vel: [0, 0], crouch: 0.4, arms: "ready" } : go(s, me));
    }
    return s;
  }
  // Eleven against eleven, all arriving at once.
  const spawns: Spawn[] = [];
  const kinds: Array<[keyof typeof BUILDS, keyof typeof BUILDS]> = [["WR", "CB"], ["OL", "DL"], ["OL", "DL"], ["OL", "DL"], ["OL", "DL"], ["OL", "LB"], ["OL", "LB"], ["RB", "LB"], ["RB", "LB"], ["WR", "CB"], ["QB", "CB"]];
  const pre = rand(seed);
  for (const team of [0, 1] as const) kinds.forEach((k, i) => spawns.push({
    team, num: (team ? 50 : 10) + i, build: vary(pre, b(k[team])),
    at: [team ? 38 : 30, z0 + (i - 5) * 1.35 + (pre() - 0.5) * 0.3], yaw: to(team ? -1 : 1, 0),
  }));
  const s = new Stage(J, spawns, seed, [34, 0.2, z0 + 12]);
  for (let i = 0; i < 22; i++) s.brains[i] = block(i < 11 ? i + 11 : i - 11, 0.4);
  return s;
}

const rand = (seed: number) => {
  let a = seed * 7919 + 13;
  return () => {
    a = (Math.imul(a, 1103515245) + 12345) >>> 0;
    return (a >>> 8) / 16777216;
  };
};

/** Go to where the ball will be, slow into it and put both hands there. */
export function track(me: PlayerBody, at: V3, t: number, coming: V3): Intent {
  const dx = at[0] - me.com[0];
  const dz = at[2] - me.com[2];
  const d = Math.sqrt(dx * dx + dz * dz);
  // Arrive with the ball a little in front of the chest, not on top of it.
  const need = Math.max(0, d - 0.3) / Math.max(0.08, t);
  const v = Math.min(me.topSpeed, need);
  const go = norm([dx, 0, dz], [1, 0, 0]);
  const reaching = t < 0.52;
  const span = 0.075;
  const out: Intent = { vel: [go[0] * v, go[2] * v], arms: "run", look: add(at, scale(coming, -t)) };
  if (!reaching) return out;
  // A good throw goes right through the middle of him. He meets it out in front, at the end of his arms, before it gets there.
  const chest = me.part(P.chest), rel = sub(coming, me.comVel), off = sub(sub(at, scale(me.comVel, t)), chest);
  const a = rel[0] * rel[0] + rel[1] * rel[1] + rel[2] * rel[2], b = off[0] * rel[0] + off[1] * rel[1] + off[2] * rel[2], c = off[0] * off[0] + off[1] * off[1] + off[2] * off[2] - (0.46 * me.k) ** 2;
  if (a > 1 && b * b > a * c) {
    const sooner = Math.max(-t, (-b - Math.sqrt(b * b - a * c)) / a);
    if (sooner < 0) { at = add(at, scale(coming, sooner)); t += sooner; }
  }
  // Turn the chest toward the ball as it comes in.
  const toBall = to(at[0] - me.part(P.chest)[0], at[2] - me.part(P.chest)[2]);
  out.face = me.yaw + clamp(turn(me.yaw, toBall), -1.15, 1.15);
  // Palms either side of the ball's path, so it flies in between them.
  let right: V3 = norm([-coming[2], 0, coming[0]], [0, 0, 1]);
  const mine = qRot(qAxis([0, 1, 0], me.yaw), [-1, 0, 0]);
  if (right[0] * mine[0] + right[2] * mine[2] < 0) right = scale(right, -1);
  const ready = smooth((0.52 - t) / 0.24);
  const from = add(me.part(P.chest), scale(norm(sub(sub(at, scale(me.comVel, t)), me.part(P.chest))), 0.4));
  // Where the ball will be as seen from his moving body, so the hands are already there when it comes.
  const p = add(from, scale(sub(sub(at, scale(me.comVel, t)), from), ready));
  out.handVel = me.comVel;
  out.handR = add(p, scale(right, span));
  out.handL = add(p, scale(right, -span));
  return out;
}

/** Fire out low, get both hands on his chest and keep the feet going. */
export function block(on: number, delay: number): Brain {
  return (s, me) => {
    const him = s.players[on];
    if (s.t < delay) return { vel: [0, 0], crouch: 0.7, arms: "ready" };
    if (him.down) return { vel: [0, 0], crouch: 0.3, arms: "ready" };
    const d: V3 = [him.com[0] - me.com[0], 0, him.com[2] - me.com[2]];
    const gap = len(d);
    const go = norm(d, [1, 0, 0]);
    const v = gap > 1.4 ? me.topSpeed * 0.75 : 2 + 2.6 * me.build.strength;
    const out: Intent = { vel: [go[0] * v, go[2] * v], face: to(go[0], go[2]), crouch: 0.55 + 0.2 * me.build.strength, lean: gap < 1.4 ? 0.12 + 0.12 * me.build.strength : 0, arms: "ready", look: him.part(P.head) };
    if (gap < 1.5) {
      const chest = him.part(P.chest);
      const left: V3 = [go[2], 0, -go[0]];
      out.handL = add(chest, add(scale(left, 0.13), scale(go, -0.1)));
      out.handR = add(chest, add(scale(left, -0.13), scale(go, -0.1)));
      out.handVel = him.comVel;
    }
    return out;
  };
}
