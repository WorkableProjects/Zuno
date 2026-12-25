/**
 * Where the camera is at any moment of a play. Everything here is a plain function of the play log and a time, so the same
 * play always looks the same, scrubbing works, and the ball can be proved to stay in the picture.
 */
import { frameSize, PART_FLOATS, type PlayLog, type PlayLogEvent } from "../sim/log/playlog";
import { PART_COUNT } from "../sim/physics/body";
import { clamp, FIELD, mix, smoothstep, type V3 } from "./look";

export interface Shot {
  eye: V3;
  target: V3;
  /** Vertical, in degrees. */
  fov: number;
}
export type CameraKind = "behind" | "sideline" | "all22" | "orbit" | "kickoff";

/** The ball must stay inside this share of the frame, from the middle to each edge. */
export const SAFE = 0.8;
const KEEP = 0.76;

export interface Track {
  hz: number;
  frames: number;
  seconds: number;
  /** Way the offense goes: +1 toward the right end zone. */
  dir: 1 | -1;
  /** Ball places, frame by frame. */
  ball: Float32Array;
  /** The same, smoothed forward and backward in time, so the camera starts moving a little before the ball does. */
  calm: Float32Array;
  slow: Float32Array;
  /** Middle of all players and how far they spread, smoothed: x, z, half length, half width. */
  crowd: Float32Array;
  /** Hips of every player each frame: x, y, z. */
  hips: Float32Array;
  players: number;
  events: PlayLogEvent[];
  /** How far the widest player on offense lines up from the ball. */
  wide: number;
  /** Where the play starts: x of the line, z of the ball. */
  start: [number, number];
}

function smoothOnce(src: Float32Array, stride: number, frames: number, half: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let c = 0; c < stride; c++) {
    let sum = 0;
    const get = (f: number) => src[clamp(f, 0, frames - 1) * stride + c];
    for (let f = -half; f <= half; f++) sum += get(f);
    for (let f = 0; f < frames; f++) {
      out[f * stride + c] = sum / (half * 2 + 1);
      sum += get(f + half + 1) - get(f - half);
    }
  }
  return out;
}
/** Three box passes come close to a bell curve and cost nothing. */
const calmly = (src: Float32Array, stride: number, frames: number, half: number) => {
  let a = src;
  for (let i = 0; i < 3; i++) a = smoothOnce(a, stride, frames, half);
  return a;
};

/** Reads a play log once. `spot` is the line of scrimmage and the ball's place across the field, when the log does not start there. Keep the result: every shot of that play comes from it. */
export function trackOf(log: PlayLog, dir?: 1 | -1, spot?: [number, number]): Track {
  const n = log.players.length;
  const size = frameSize(n);
  const { frames, hz } = log;
  const ball = new Float32Array(frames * 3);
  const box = new Float32Array(frames * 4);
  const hips = new Float32Array(frames * n * 3);
  for (let f = 0; f < frames; f++) {
    const o = f * size;
    const b = o + size - PART_FLOATS;
    ball.set([log.data[b], log.data[b + 1], log.data[b + 2]], f * 3);
    let [x0, x1, z0, z1] = [ball[f * 3], ball[f * 3], ball[f * 3 + 2], ball[f * 3 + 2]];
    for (let p = 0; p < n; p++) {
      const h = o + p * PART_COUNT * PART_FLOATS;
      const x = log.data[h];
      const z = log.data[h + 2];
      hips.set([x, log.data[h + 1], z], (f * n + p) * 3);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    box.set([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], f * 4);
  }
  // Which way the offense faces: where team 0 stands compared with team 1, otherwise where the ball ends up.
  let way = dir;
  if (!way) {
    const mean = [0, 0];
    const count = [0, 0];
    log.players.forEach((p, i) => {
      mean[p.team] += hips[i * 3];
      count[p.team]++;
    });
    const gap = count[0] && count[1] ? mean[1] / count[1] - mean[0] / count[0] : ball[(frames - 1) * 3] - ball[0];
    way = gap >= 0 ? 1 : -1;
  }
  let wide = 0;
  log.players.forEach((p, i) => {
    if (p.team === 0 && Math.abs(hips[i * 3] - ball[0]) < 12) wide = Math.max(wide, Math.abs(hips[i * 3 + 2] - ball[2]) + 1.5);
  });
  return {
    start: spot ?? [ball[0], ball[2]], wide, hz, frames, seconds: (frames - 1) / hz, dir: way, ball, hips, players: n, events: log.events,
    calm: calmly(ball, 3, frames, Math.round(hz * 0.14)), slow: calmly(ball, 3, frames, Math.round(hz * 0.45)), crowd: calmly(box, 4, frames, Math.round(hz * 0.4)),
  };
}

/** The same reading of a film that is still being made. The camera follows a moment behind, on a spring, because nobody knows what comes next. */
export function liveTrack(log: PlayLog, dir: 1 | -1, start: [number, number]): Track & { grow(): void } {
  const n = log.players.length, size = frameSize(n), room = Math.floor(log.data.length / size), { hz } = log;
  const k: Track & { grow(): void } = {
    start, wide: 0, hz, frames: 0, seconds: 0, dir, ball: new Float32Array(room * 3), hips: new Float32Array(room * n * 3), players: n, events: log.events,
    calm: new Float32Array(room * 3), slow: new Float32Array(room * 3), crowd: new Float32Array(room * 4),
    grow() {
      for (; k.frames < Math.min(room, log.frames); k.frames++) {
        const f = k.frames, o = f * size, b = o + size - PART_FLOATS, d = log.data;
        const box = [1e9, -1e9, 1e9, -1e9];
        for (let p = 0; p < n; p++) {
          const h = o + p * PART_COUNT * PART_FLOATS;
          for (let c = 0; c < 3; c++) k.hips[(f * n + p) * 3 + c] = d[h + c];
          box[0] = Math.min(box[0], d[h]); box[1] = Math.max(box[1], d[h]); box[2] = Math.min(box[2], d[h + 2]); box[3] = Math.max(box[3], d[h + 2]);
          if (!f && log.players[p].team === 0 && Math.abs(d[h] - d[b]) < 12) k.wide = Math.max(k.wide, Math.abs(d[h + 2] - d[b + 2]) + 1.5);
        }
        for (let c = 0; c < 3; c++) {
          const now = d[b + c];
          k.ball[f * 3 + c] = now;
          // Twice evened out: no jerk when he cuts, and hardly a step behind.
          const a = f ? k.calm[(f - 1) * 3 + c] : now, s = f ? k.slow[(f - 1) * 3 + c] : now;
          k.calm[f * 3 + c] = a + (now - a) * (1 - Math.exp(-1 / (hz * 0.11)));
          k.slow[f * 3 + c] = s + (k.calm[f * 3 + c] - s) * (1 - Math.exp(-1 / (hz * 0.24)));
        }
        const want = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2, (box[1] - box[0]) / 2, (box[3] - box[2]) / 2];
        for (let c = 0; c < 4; c++) { const w = f ? k.crowd[(f - 1) * 4 + c] : want[c]; k.crowd[f * 4 + c] = w + (want[c] - w) * (1 - Math.exp(-1 / (hz * 0.4))); }
      }
      k.seconds = Math.max(0, (k.frames - 1) / hz);
    },
  };
  k.grow();
  return k;
}

function sample(a: Float32Array, stride: number, k: Track, t: number): number[] {
  const f = clamp(t * k.hz, 0, k.frames - 1);
  const i = Math.min(k.frames - 1, Math.floor(f));
  const j = Math.min(k.frames - 1, i + 1);
  return Array.from({ length: stride }, (_, c) => mix(a[i * stride + c], a[j * stride + c], f - i));
}
export const ballAt = (k: Track, t: number) => sample(k.ball, 3, k, t) as V3;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const RAD = Math.PI / 180;

/** Where a point lands in the picture: -1 to 1 across and up. The third number is how far in front of the lens it is. */
export function project(s: Shot, p: V3, aspect: number): V3 {
  const f = unit(sub(s.target, s.eye));
  const r = unit(cross(f, Math.abs(f[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0]));
  const u = cross(r, f);
  const d = sub(p, s.eye);
  const z = dot(d, f);
  const h = Math.tan((s.fov * RAD) / 2);
  return [dot(d, r) / (z * h * aspect), dot(d, u) / (z * h), z];
}
export const isSafe = (s: Shot, p: V3, aspect: number, edge = SAFE) => {
  const [x, y, z] = project(s, p, aspect);
  return z > 0 && Math.abs(x) <= edge && Math.abs(y) <= edge;
};

/** Turns the camera just enough to bring a point back inside the safe area. Changes nothing when it is already there. */
export function holdBall(s: Shot, ball: V3, aspect: number, bottom = 0): Shot {
  const out = { ...s };
  const low = Math.max(-KEEP, -1 + bottom * 2 + 0.08);
  for (let i = 0; i < 12; i++) {
    const [x, y, z] = project(out, ball, aspect);
    if (z > 0 && Math.abs(x) <= KEEP && y <= KEEP && y >= low) return out;
    const f = unit(sub(out.target, out.eye));
    const far = Math.hypot(...sub(out.target, out.eye));
    if (z <= 0.05) {
      out.target = ball;
      continue;
    }
    const r = unit(cross(f, Math.abs(f[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0]));
    const u = cross(r, f);
    const h = Math.tan((out.fov * RAD) / 2);
    const a = Math.atan(x * h * aspect) - Math.atan(clamp(x, -KEEP, KEEP) * h * aspect);
    const b = Math.atan(y * h) - Math.atan(clamp(y, low, KEEP) * h);
    const dir = unit([0, 1, 2].map((c) => f[c] + r[c] * Math.tan(a * 1.03) + u[c] * Math.tan(b * 1.03)) as V3);
    out.target = [out.eye[0] + dir[0] * far, out.eye[1] + dir[1] * far, out.eye[2] + dir[2] * far];
  }
  return { ...out, target: ball };
}
/** Vertical angle that shows at least `across` degrees sideways, so a phone held upright still sees the play. */
export const fovFor = (tall: number, across: number, aspect: number) => clamp(Math.max(tall, (2 * Math.atan(Math.tan((across * RAD) / 2) / aspect)) / RAD), 8, 78);

export type Preset = "standard" | "wide" | "tight";
/** Metres back from the ball, metres up, and the least vertical angle. */
const BEHIND: Record<Preset, { back: number; high: number; fov: number }> = {
  // Standard stands where football games put it: well behind and above the passer with a long lens, the line across the middle
  // third, both safeties in the picture and the stands along the top.
  standard: { back: 22.5, high: 8.9, fov: 38 }, wide: { back: 29, high: 12, fov: 41 }, tight: { back: 15.5, high: 6.2, fov: 38 },
};
export interface CameraOptions {
  aspect: number;
  /** How the `behind` camera frames the play. */
  preset?: Preset;
  /** Share of the picture covered at the bottom by the scorebug, 0 to 1. The ball stays above it. */
  bottom?: number;
  /** Free camera: turned by hand, radians, and distance as a multiple. */
  yaw?: number;
  pitch?: number;
  zoom?: number;
  /** Somebody is playing: the camera of a football game. 0 is the usual place, 1 all the way back to see the whole play drawn out. */
  hands?: number;
  /** While playing: right behind the passer instead of the standard place. */
  tightHands?: boolean;
  /** Set for replays: closer to the action. */
  close?: boolean;
}

/**
 * While somebody plays. The far one is measured off a Madden picture with the play art up: its yard lines and hash marks only fit a
 * camera 22.4 m behind the line and 8 m up, looking 16.5 degrees down through a 52 degree lens. Usually it stands closer and lower, with the lens just wide enough for the widest receiver.
 */
const HANDS = { close: { back: 14, high: 5.3, fov: 48, down: 14.5 }, near: { back: 18, high: 6.4, fov: 45, down: 15 }, far: { back: 22.4, high: 8, fov: 52, down: 16.5 } };
/** How much of the picture its own scorebug covers there. */
const THEIR_BUG = 0.065;
/** How far up the picture the horizon sits, from the middle to the top edge. */
const HORIZON = 0.86;
/** Between plays: the same place the behind camera will stand for the next snap. */
export function waitShot(at: { losX: number; ballZ: number; dir: 1 | -1 }, o: CameraOptions): Shot {
  const { back, high, fov } = BEHIND[o.preset ?? "standard"];
  const tall = clamp(1.45 / o.aspect, 1, 1.75);
  const up = high * Math.sqrt(tall);
  const eye: V3 = [at.losX - at.dir * back * tall, up, at.ballZ];
  const angle = clamp(fovFor(fov, 60, o.aspect), fov, 75);
  return { eye, target: [eye[0] + at.dir * 20, up - 20 * Math.tan((angle * RAD) / 2) * (HORIZON + (o.bottom ?? 0) * 0.5), eye[2]], fov: angle };
}

/** The shot for one camera at one moment. */
export function shotAt(kind: CameraKind, k: Track, t: number, o: CameraOptions): Shot {
  const ball = ballAt(k, t);
  const calm = sample(k.calm, 3, k, t) as V3;
  const slow = sample(k.slow, 3, k, t) as V3;
  const { aspect } = o;
  const zoom = o.zoom ?? 1;
  let s: Shot;
  if (kind === "behind") {
    // The classic view: twelve yards or so behind the ball, looking up the field, so the offense always attacks up the screen.
    const far = clamp(o.hands ?? 0, 0, 1), own = (n: "back" | "high" | "fov" | "down") => mix(HANDS[o.tightHands ? "close" : "near"][n], HANDS.far[n], far);
    const { back, high, fov } = o.hands === undefined ? BEHIND[o.preset ?? "standard"] : { back: own("back"), high: own("high"), fov: own("fov") };
    const [start, spot] = k.start;
    const d = k.dir;
    const tall = clamp(1.45 / aspect, 1, 1.75);
    const gone = (slow[0] - start) * d;
    // It eases forward behind the play. A deep ball lifts and widens it instead of dragging it along.
    const away = clamp((calm[0] - slow[0]) * d, 0, 20);
    const deep = smoothstep(2.6, 9, calm[1]) + smoothstep(4, 16, away) * 0.5;
    const behind = back * tall * zoom * (1 + 0.12 * deep);
    // Backing up with a passer who drops: the close camera lets him come nearer before it gives way.
    const near = o.hands !== undefined && o.tightHands ? mix(3.6, 0, far) : 0;
    const along = Math.min((gone > 0 ? gone * 0.94 : Math.min(0, gone * 0.94 + near)) + away * 0.25, (ball[0] - start) * d + 1.5 + near, (calm[0] - start) * d + 1 + near) - behind;
    const up = high * Math.sqrt(tall) * zoom + 2.4 * deep;
    // Wide enough for the split receivers before the snap, a little closer once a runner has the ball.
    // The outside men may stand on the edge of the picture; the lens never goes so wide that the field bends.
    const angle = clamp(fovFor(fov, k.wide ? (2 * Math.atan((k.wide * (o.hands === undefined ? 0.86 : 1.06)) / (Math.hypot(back * tall, high) - 1))) / RAD : 64, aspect), fov, aspect < 1 ? 75 : fov + (o.hands === undefined ? 9 : mix(9, 3, far))) - 4 * smoothstep(2, 14, gone) * (1 - Math.min(1, deep)) + 4 * Math.min(1, deep);
    const eye: V3 = [start + d * along, up, spot + (slow[2] - spot) * 0.88];
    // Pitch comes from where the horizon should sit: near the top, so the grass fills the frame.
    const half = Math.tan((angle * RAD) / 2);
    const level = o.hands === undefined ? half * (HORIZON + (o.bottom ?? 0) * 0.5) : Math.tan(own("down") * RAD) + half * Math.max(0, (o.bottom ?? 0) - THEIR_BUG) * 0.7;
    s = { eye, target: [eye[0] + d * 20, up - 20 * level, eye[2] + (calm[2] - slow[2]) * 0.5], fov: angle };
  } else if (kind === "sideline") {
    // The game camera of a broadcast: high over the near sideline on a long lens. It trucks a little, leads the man who is
    // running, opens up for a ball in the air, and pushes in once somebody is wrapped up.
    const [cx, , hx] = sample(k.crowd, 4, k, t);
    const ahead = sample(k.slow, 3, k, t + 0.45) as V3;
    const lead = clamp((ahead[0] - slow[0]) * 1.7, -5.5, 5.5);
    const eye: V3 = [mix(FIELD.midX, slow[0], 0.87), 17.5, FIELD.wide + 27];
    const still = 1 - smoothstep(0.6, 3.5, Math.abs(ahead[0] - slow[0]) + Math.abs(ahead[2] - slow[2]));
    const set = 1 - smoothstep(1.5, 7, Math.abs(slow[0] - k.start[0]));
    const air = smoothstep(2.6, 7, calm[1]);
    // Before the snap: the whole formation and the safeties. After it: the ball, with room to run into.
    const focus: V3 = [mix(calm[0] + lead, clamp(cx + k.dir * 2.5, calm[0] - 8, calm[0] + 8), 0.35 + 0.35 * set), 0.9 + clamp(calm[1] - 2, 0, 10) * 0.35, mix(slow[2], calm[2], 0.5) - 1];
    const far = Math.hypot(...sub(focus, eye));
    const open = clamp(hx * 0.66 + 7.5, o.close ? 5.5 : 12, 19);
    const half = (mix(open, o.close ? 5.5 : 9.5, still * (1 - set) * (1 - air)) + 2.5 * air) * zoom;
    s = { eye, target: focus, fov: fovFor(10, (2 * Math.atan(half / far)) / RAD, aspect) };
    if (aspect < 1) s.fov = Math.min(s.fov, 44);
  } else if (kind === "all22") {
    const [cx, cz, hx, hz] = sample(k.crowd, 4, k, t);
    const eye: V3 = [mix(FIELD.midX, cx, 0.85), 27, FIELD.wide + 27.5];
    const target: V3 = [cx, 0, cz];
    const far = Math.hypot(...sub(target, eye));
    const across = (2 * Math.atan(((hx + 4) * 1.12) / far)) / RAD;
    const tall = (2 * Math.atan((((hz + 3) * eye[1]) / far + 1.5) / (far - Math.min(hz, 20) * 0.7))) / RAD;
    s = { eye, target, fov: fovFor(Math.max(14, tall * 1.15), across, aspect) };
  } else if (kind === "kickoff") {
    // Starts behind the kicker and climbs after the ball.
    const d = k.dir;
    const start = k.ball[0];
    const gone = Math.max(0, (slow[0] - start) * d);
    const eye: V3 = [start + d * Math.min(gone * 0.72 - 15, (ball[0] - start) * d - 9), 5.5 + Math.min(12, gone * 0.24), mix(k.ball[2], slow[2], 0.7)];
    s = { eye, target: [calm[0] + d * 6, 1 + calm[1] * 0.55, calm[2]], fov: fovFor(38, 46, aspect) };
  } else {
    const yaw = o.yaw ?? 0.3;
    const pitch = clamp(o.pitch ?? 0.2, -0.12, 1.5);
    const far = (o.close ? 7 : 10) * zoom * Math.max(1, 1.2 / aspect);
    const at: V3 = [calm[0], clamp(calm[1] * 0.75, 0.85, 8), calm[2]];
    const eye: V3 = [at[0] + Math.sin(yaw) * Math.cos(pitch) * far, Math.max(0.35, at[1] + Math.sin(pitch) * far), at[2] + Math.cos(yaw) * Math.cos(pitch) * far];
    s = { eye, target: at, fov: 34 };
  }
  s.eye = keepClear(s.eye);
  return holdBall(s, ball, aspect, o.bottom);
}
/** Waiting for a kick, and bringing it back: behind the man who has it coming, looking up the field at them. `d` is the way he will run. */
export function returnShot(man: { x: number; z: number }, d: 1 | -1, k: Track, t: number, aspect: number, bottom = 0): Shot {
  const eye: V3 = keepClear([man.x - d * 15.5, 6.3, mix(FIELD.midZ, man.z, 0.86)]);
  return holdBall({ eye, target: [eye[0] + d * 20, eye[1] - 20 * Math.tan(14 * RAD), eye[2]], fov: aspect < 1 ? 70 : 50 }, ballAt(k, t), aspect, bottom);
}
/** Keeps an eye point out of the wall and the seats: low cameras stay on the grass, higher ones may lean over the front rows. */
export function keepClear(e: V3): V3 {
  const lift = smoothstep(3, 18, e[1]);
  const x = 9.5 + lift * 14;
  const z = 8.5 + lift * 19;
  return [clamp(e[0], -x, FIELD.long + x), Math.max(0.3, e[1]), clamp(e[2], -z, FIELD.wide + z)];
}

export const blendShots = (a: Shot, b: Shot, u: number): Shot => ({
  eye: a.eye.map((v, i) => mix(v, b.eye[i], u)) as V3, target: a.target.map((v, i) => mix(v, b.target[i], u)) as V3, fov: mix(a.fov, b.fov, u),
});

/** One camera and when it takes over. */
export interface Cut {
  at: number;
  kind: CameraKind;
  options?: Omit<CameraOptions, "aspect">;
  /** Seconds to glide from the camera before. 0 or left out is a straight cut. */
  glide?: number;
}
/** Plays a list of cuts, sorted by time. The ball stays safe during glides too. */
export function cut(cuts: Cut[], k: Track, t: number, aspect: number, bottom = 0): Shot {
  let i = 0;
  while (i + 1 < cuts.length && cuts[i + 1].at <= t) i++;
  const c = cuts[i];
  const now = shotAt(c.kind, k, t, { bottom, ...c.options, aspect });
  const before = cuts[i - 1];
  if (!before || !c.glide || t - c.at >= c.glide) return now;
  const was = shotAt(before.kind, k, t, { bottom, ...before.options, aspect });
  return holdBall(blendShots(was, now, smoothstep(0, 1, (t - c.at) / c.glide)), ballAt(k, t), aspect, bottom);
}

export interface ReplayAngle {
  kind: "orbit";
  options: Omit<CameraOptions, "aspect">;
  /** What the replay is about, and the part of the play to show. */
  event: PlayLogEvent | null;
  from: number;
  to: number;
  /** Playback speed around the moment itself. */
  speed: number;
  score: number;
}
const MATTERS: Partial<Record<PlayLogEvent["kind"], number>> = { catch: 5, drop: 4, break: 3.5, contact: 2, down: 1.5, grip: 1, throw: 1 };

/** Finds the moment worth seeing again and the angle that shows it best: nobody in the way, action across the picture, not staring into the wall. */
export function bestAngle(k: Track, moment?: number): ReplayAngle {
  let event: PlayLogEvent | null = null;
  let worth = -1;
  for (const e of k.events) {
    const w = (MATTERS[e.kind] ?? 0) + (e.kind === "contact" ? Math.min(4, (e.value ?? 0) * 0.5) : 0);
    if (w > worth) [worth, event] = [w, e];
  }
  const t = moment ?? event?.t ?? k.seconds / 2;
  const at = ballAt(k, t);
  const before = ballAt(k, Math.max(0, t - 0.35));
  const after = ballAt(k, Math.min(k.seconds, t + 0.35));
  const move = unit([after[0] - before[0], 0, after[2] - before[2]]);
  let best: ReplayAngle | null = null;
  for (let i = 0; i < 24; i++) for (const pitch of [0.1, 0.24, 0.5]) {
    const yaw = (i / 24) * Math.PI * 2;
    const away: V3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    let score = 1 - Math.abs(away[0] * move[0] + away[2] * move[2]) * 0.55 - pitch * 0.35;
    // The television side reads best: play keeps going the way viewers saw it.
    score += Math.cos(yaw) * 0.18;
    const eye: V3 = [at[0] + away[0] * 7, Math.max(0.35, at[1] * 0.75 + away[1] * 7), at[2] + away[2] * 7];
    const kept = keepClear(eye);
    score -= Math.hypot(eye[0] - kept[0], eye[2] - kept[2]) * 0.6;
    for (const dt of [-0.4, 0, 0.4]) {
      const f = Math.round(clamp((t + dt) * k.hz, 0, k.frames - 1));
      const b = ballAt(k, f / k.hz);
      for (let p = 0; p < k.players; p++) {
        const q = (f * k.players + p) * 3;
        const d: V3 = [k.hips[q] - b[0], 0, k.hips[q + 2] - b[2]];
        const toward = d[0] * Math.sin(yaw) + d[2] * Math.cos(yaw);
        if (toward < 0.7 || toward > 8) continue;
        const wide = Math.hypot(d[0] - Math.sin(yaw) * toward, d[2] - Math.cos(yaw) * toward);
        // How high the sight line passes over him.
        const over = b[1] + Math.tan(pitch) * toward - k.hips[q + 1];
        if (wide < 0.6 && over < 0.95) score -= 0.55 * (1 - wide / 0.6) * (dt ? 0.6 : 1);
      }
    }
    if (!best || score > best.score) best = { kind: "orbit", options: { yaw, pitch, zoom: 1, close: true }, event, from: Math.max(0, t - 1.6), to: Math.min(k.seconds, t + 1.3), speed: 0.35, score };
  }
  return best!;
}
