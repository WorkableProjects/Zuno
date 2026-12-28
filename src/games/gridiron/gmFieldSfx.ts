/**
 * What the field sounds like. `cuesFor` turns one play into a list of timed cues, worked out once before it runs;
 * `playCue` plays one of them: a recording for the big ones, synthesis for the small touches. The recorded physics says who hit whom and how hard; without it (the quick
 * model), the same cues are read off the script. Nothing here can change a play, and nothing asks for a clock:
 * gmAmbience.ts fires the cues from the playback time, so they follow speed, pause, skips and replays.
 *
 * The quarterback's count, and what the defense shouts when the ball is up, are recorded lines: gmShouts.ts.
 */
import { atTheLine } from "./gmOwnVoice";
import { caller, habit, snapCall } from "./gmCaller";
import type { Player } from "./gmTypes";
import { cadence, grunt, heckler, impact, pick, sing } from "./gmVoices";
import { yell } from "./gmShouts";
import { FELT, impactsOf } from "./sim/log/impacts";
import { clip, type Clip } from "./gmSamples";
import { noiseSrc } from "./gmSfx";
import type { PlayScript, PlaySpec } from "./gmTypes";
import { frameSize, PART_FLOATS, type PlayLog, type PlayLogEvent } from "./sim/log/playlog";

export type FieldCue =
  | "snap" | "pads" | "hit" | "turf" | "step" | "handoff" | "throw" | "spiral" | "catch" | "drop" | "tip" | "bounce"
  | "fumble" | "pile" | "kick" | "doink" | "sideline" | "count" | "grunt" | "boom" | "hut" | "ball";
export type CrowdCue = "cheer" | "groan" | "gasp" | "boo" | "roar" | "hush" | "swell" | "ohh";
export type CueName = FieldCue | CrowdCue | "whistle" | "horn";
export interface Cue {
  /** Seconds into the script. */
  t: number;
  name: CueName;
  /** 0 to 1. */
  power: number;
  /** Where on the field, yards. Absent for the crowd and the officials. */
  at?: [number, number];
  /** Seconds, for sounds that last as long as something on the field. */
  dur?: number;
}

const CROWD = new Set<CueName>(["cheer", "groan", "gasp", "boo", "roar", "hush", "swell", "ohh"]);
export const isCrowd = (n: CueName): n is CrowdCue => CROWD.has(n);

export interface PlayHeard {
  script: PlayScript;
  spec: PlaySpec;
  /** The side with the ball, 0 home. */
  poss: 0 | 1;
  neutral?: boolean;
  down: number;
  /** The recorded physics, when this script came from it. */
  log?: PlayLog | null;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const WIDE = 160 / 3;

/** The sounds of a play that is being played right now, one event at a time. `mine` is whether the home side is behind it. */
export function cueOf(e: PlayLogEvent, at: [number, number], homeBall: boolean): Cue[] {
  const c = (name: CueName, power: number, t = 0): Cue => (isCrowd(name) || name === "whistle" ? { t, name, power } : { t, name, power, at });
  switch (e.kind) {
    case "snap": return [c("hut", 0.9), c("snap", 0.7, 0.1), c("pads", 0.55, 0.3)];
    case "handoff": case "pitch": return [c("handoff", 0.6)];
    // Leather off a boot, and the breath seventy thousand people hold while it is up there.
    case "kick": return [c("kick", clamp(0.55 + (e.value ?? 20) / 60, 0.6, 1)), c("spiral", 0.5, 0.12), c("gasp", 0.35, 0.35)];
    case "break": return [c("pads", 0.7), c("swell", 0.35, 0.05)];
    case "pancake": return [c("hit", 0.75), c("turf", 0.7, 0.12), c("ohh", 0.5, 0.15)];
    case "recovery": return [c("pile", 0.8)];
    case "incomplete": return [c("bounce", 0.6)];
    case "throw": return [c("throw", clamp((e.value ?? 18) / 24, 0.5, 1)), c("spiral", clamp((e.value ?? 18) / 30, 0.3, 0.9), 0.08), c("ball", 0.6, 0.25)];
    case "kick": return [c("kick", 0.9)];
    case "catch": return [c("catch", 0.95), c(homeBall ? "cheer" : "groan", 0.5, 0.1)];
    case "drop": case "tip": return [c(e.kind, 0.6)];
    case "contact": return (e.value ?? 0) > 2.6 ? [c((e.value ?? 0) > 6 ? "hit" : "pads", clamp((e.value ?? 0) / 11, 0.2, 1))] : [];
    case "move": return e.move === "bighit" && e.clean ? [c("boom", 0.9), c("ohh", 0.7, 0.05)] : ["juke", "hurdle", "stiffarm", "truck", "spin"].includes(e.move ?? "") && e.clean ? [c("swell", 0.5)] : [];
    case "down": return [c("turf", 0.7)];
    case "fumble": return [c("fumble", 0.9), c("gasp", 0.9)];
    case "interception": return [c("catch", 0.8), c(homeBall ? "groan" : "roar", 0.9, 0.1)];
    case "sack": return [c(homeBall ? "groan" : "roar", 0.7)];
    case "touchdown": return [c(homeBall ? "roar" : "hush", 1)];
    case "whistle": return [c("whistle", 0.8, 0.1)];
    default: return [];
  }
}

/** What the stands make of a play somebody has just played himself, once it is known what it came to. A score, a sack and a takeaway have been heard already. */
export function verdict(spec: PlaySpec, poss: 0 | 1, down: number, neutral = false): Cue[] {
  const o = spec.outcome, ours = poss === 0, c = (name: CrowdCue, power: number, t = 0.1): Cue => ({ t, name, power });
  if (o.touchdown || o.defTouchdown || ["interception", "fumble", "sack", "kneel", "spike"].includes(o.kind)) return [];
  if (o.kind === "fg" || o.kind === "pat") return [neutral ? c(o.good ? "cheer" : "groan", 0.6) : ours ? c(o.good ? (o.kind === "pat" ? "cheer" : "roar") : "groan", o.kind === "pat" ? 0.6 : 0.95) : o.good ? c("hush", 0.6) : c("roar", 1)];
  if (o.kind === "penalty" || o.penalty) return neutral ? [] : [(o.penalty?.on === "off") === ours ? c("boo", 0.8) : c("cheer", 0.6)];
  if (spec.special) return (o.returnYards ?? 0) >= 25 ? [c(ours && !neutral ? "groan" : "roar", 0.8)] : [];
  if (neutral) return o.firstDown || o.yards >= 15 ? [c("cheer", 0.7)] : [];
  if (o.turnoverOnDowns) return [c(ours ? "groan" : "roar", 1)];
  if (o.yards >= 20) return [c(ours ? "roar" : "groan", 0.95)];
  if (o.firstDown) return ours ? [c("cheer", down >= 3 ? 1 : 0.85), c("swell", 0.7, 0.5)] : [c("groan", down >= 3 ? 0.8 : 0.45)];
  if (down >= 3) return [c(ours ? "groan" : "roar", ours ? 0.7 : 0.9)];
  if (o.yards <= -1) return [c(ours ? "groan" : "cheer", 0.6)];
  return !ours && (o.kind === "incomplete" || o.yards <= 2) ? [c("cheer", 0.5)] : ours && o.yards >= 7 ? [c("cheer", 0.5)] : [];
}

/** Every sound of one play, in order. Pure: the same play always gives the same list. */
export function cuesFor({ script: s, spec, poss, neutral = false, down, log }: PlayHeard): Cue[] {
  const out: Cue[] = [];
  const len = Math.max(0, (s.frames.length - 1) * s.dt);
  const frame = (t: number) => clamp(Math.round(t / s.dt), 0, s.frames.length - 1);
  const placeOf = (t: number, who?: number): [number, number] => {
    const f = s.frames[frame(t)];
    const i = who !== undefined && who >= 0 && who < 22 ? who * 2 : 44;
    return [f[i], f[i + 1]];
  };
  const add = (t: number, name: CueName, power: number, at?: [number, number], dur?: number) => void out.push({ t: clamp(t, 0, Math.max(0, len - 0.05)), name, power: clamp(power, 0, 1), at, dur });
  const holder = (t: number) => (s.ball[frame(t)] === "held" ? s.carrier[frame(t)] : -1);
  const first = (...kinds: string[]) => s.events.find((e) => kinds.includes(e.kind));
  const snapT = first("snap", "kick")?.t ?? 0;
  // The quarterback's count, timed so that the last word is the snap.
  if (!spec.special && snapT > 0.55) add(Math.max(0, snapT - 1.35), "count", 0.7, undefined, Math.min(1.35, snapT));

  // On the grass.
  if (log) {
    let flight = 0;
    for (const e of log.events) {
      const at = placeOf(e.t, e.who);
      const v = e.value ?? 0;
      switch (e.kind) {
        case "snap": add(e.t, "snap", 0.6, at); break;
        case "handoff": case "pitch": add(e.t, "handoff", 0.4, at); break;
        case "contact": {
          const h = holder(e.t);
          // The big ones have a sound of their own, below.
          if (h >= 0 && (h === e.who || h === e.by)) add(e.t, "hit", 0.3 + (v - 1) / 9, at);
          else add(e.t, "pads", 0.15 + v / 11, at);
          break;
        }
        case "break": add(e.t, "pads", 0.6, at); break;
        case "pancake": add(e.t, "hit", 0.6, at); add(e.t + 0.12, "turf", 0.6, at); break;
        case "down": add(e.t, "turf", holder(e.t) === e.who ? 0.75 : 0.35, at); break;
        case "throw": add(e.t, "throw", 0.3 + v / 45, at); flight = e.t; break;
        case "catch": case "interception": add(e.t, "catch", 0.35 + v / 45, at); break;
        case "drop": add(e.t, "drop", 0.5, at); break;
        case "tip": add(e.t, "tip", 0.6, at); break;
        case "incomplete": if (e.t - flight > 0.15) add(e.t, "bounce", 0.6, placeOf(e.t)); break;
        case "fumble": add(e.t, "fumble", 0.8, at); break;
        case "recovery": add(e.t, "pile", 0.7, at); break;
        case "kick": add(e.t, "kick", 0.4 + v / 50, at); break;
        case "nogood": if (offTheUpright(log, e.t, spec.dir)) add(e.t, "doink", 0.9, placeOf(e.t)); break;
      }
    }
    for (const x of impactsOf(log)) {
      if (x.power < 0.4 || x.kind === "grab" || x.kind === "breakup" || x.kind === "pick") continue;
      const body = x.kind !== "ankles" && x.kind !== "hurdle" && x.kind !== "stiffarm";
      if (body) add(x.t, "boom", x.power, placeOf(x.t, x.on ?? x.who));
      // The whole ground lets out the same breath, whoever it was.
      if (x.power >= FELT || !body) add(x.t + 0.1, "ohh", body ? x.power : x.power * 0.8);
    }
  } else {
    for (const e of s.events) {
      const at = e.at ?? placeOf(e.t);
      switch (e.kind) {
        case "snap": {
          add(e.t, "snap", 0.6, at);
          if (spec.off && spec.off.type !== "kneel" && spec.off.type !== "spike") [0.28, 0.36, 0.45, 0.62, 0.95].forEach((d, i) => add(e.t + d, "pads", 0.55 - i * 0.07, [at[0], at[1] + (i - 2) * 1.6]));
          break;
        }
        case "handoff": add(e.t, "handoff", 0.4, at); break;
        case "throw": add(e.t, "throw", 0.6, at); break;
        case "catch": case "interception": add(e.t, "catch", 0.6, at); break;
        case "incomplete":
          if (spec.outcome.deflected) add(e.t, "tip", 0.6, at);
          else if (spec.outcome.dropped) add(e.t, "drop", 0.5, at);
          add(e.t + 0.18, "bounce", 0.6, at);
          break;
        case "tackle": case "sack": {
          // Speed into the tackle stands in for the impact.
          const [a, b] = [placeOf(e.t - 0.4), placeOf(e.t - 0.1)];
          const v = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3;
          add(e.t - 0.08, "hit", (e.kind === "sack" ? 0.7 : 0.45) + v / 25, at);
          add(e.t + 0.08, "turf", 0.7, at);
          break;
        }
        case "pancake": add(e.t, "hit", 0.6, at); add(e.t + 0.12, "turf", 0.6, at); break;
        case "fumble": add(e.t, "fumble", 0.8, at); break;
        case "recovery": add(e.t, "pile", 0.7, at); break;
        case "kick": add(e.t, "kick", 0.8, at); break;
      }
    }
  }
  // A tackle always lands, even when the first touch was long before it.
  const end = first("tackle", "sack");
  if (end && !out.some((c) => c.name === "hit" && c.t > end.t - 0.45 && c.t <= end.t + 0.05)) add(end.t - 0.05, "hit", 0.55, placeOf(end.t));

  // A long ball is heard in the air.
  const thrown = first("throw");
  const landed = thrown && s.events.find((e) => e.t > thrown.t && ["catch", "interception", "incomplete"].includes(e.kind));
  const hang = thrown && landed ? landed.t - thrown.t : 0;
  if (thrown && hang > 1.2) add(thrown.t + 0.1, "spiral", clamp(hang / 3, 0.4, 1), placeOf(thrown.t + hang / 2), hang - 0.15);

  // The runner's feet, and the moment he breaks clear.
  let stride = 0;
  let clear = -1;
  for (let k = 2; k < s.frames.length; k++) {
    const c = s.carrier[k];
    if (s.ball[k] !== "held" || c < 0 || k * s.dt <= snapT) continue;
    const [f, g] = [s.frames[k], s.frames[k - 1]];
    const v = Math.hypot(f[c * 2] - g[c * 2], f[c * 2 + 1] - g[c * 2 + 1]) / s.dt;
    if (v < 3.5 || v > 14) continue;
    stride += v * s.dt;
    if (stride > 1.9) {
      stride = 0;
      add(k * s.dt, "step", 0.2 + v / 30, [f[c * 2], f[c * 2 + 1]]);
    }
    const gained = (f[44] - (spec.dir > 0 ? 10 + spec.los : 110 - spec.los)) * spec.dir;
    if (clear < 0 && !spec.special && c < 11 && gained > 15 && v > 7) clear = k * s.dt;
  }

  // Run or pushed out of bounds.
  const over = s.events.find((e) => e.kind === "whistle");
  if (over && !end && !first("incomplete", "touchdown", "kick") && holder(over.t - s.dt) >= 0) {
    const p = placeOf(over.t);
    if (p[1] < 1.5 || p[1] > WIDE - 1.5) add(over.t, "sideline", 0.6, p);
  }

  // The officials: pads first, then the whistle a beat later, as on a real field.
  const dead = s.events.filter((e) => ["whistle", "incomplete", "tackle", "sack", "touchdown"].includes(e.kind)).at(-1);
  if (dead) add(dead.t + (dead.kind === "tackle" || dead.kind === "sack" ? 0.26 : 0.04), "whistle", dead.kind === "incomplete" ? 0.6 : 1);

  crowdFor({ script: s, spec, poss, neutral, down }, { thrown: thrown?.t ?? -1, hang, clear }, add);
  // Stable order, so equal times keep the order they were written in.
  return out.sort((a, b) => a.t - b.t);
}

/** Missed off the post: the ball comes back towards the kicker, high off the ground. */
function offTheUpright(log: PlayLog, t: number, dir: 1 | -1): boolean {
  const size = frameSize(log.players.length);
  const last = log.frames - 1;
  const k = clamp(Math.round(t * log.hz), 0, last);
  const [a, b] = k + 2 <= last ? [k, k + 2] : [Math.max(0, k - 2), k];
  const ball = (f: number) => (f + 1) * size - PART_FLOATS;
  return log.data[ball(k) + 1] > 2.6 && (log.data[ball(b)] - log.data[ball(a)]) * dir < -0.005;
}

type Add = (t: number, name: CueName, power: number) => void;
/** What the stands make of it. The home crowd takes sides; on neutral ground half of it always likes what it saw. */
function crowdFor({ script: s, spec, poss, neutral, down }: PlayHeard, { thrown, hang, clear }: { thrown: number; hang: number; clear: number }, add: Add) {
  // What was seen on the field, not a later ruling.
  const o = spec.filmed ?? spec.outcome;
  const ours = poss === 0;
  /** Good or bad for the offense, 0 to 1. */
  const react = (t: number, good: boolean, power: number) => {
    if (neutral) add(t, "cheer", power * 0.8);
    else if (good === ours) add(t, "cheer", power);
    else add(t, "groan", power * 0.8);
  };
  const when = (...kinds: string[]) => s.events.filter((e) => kinds.includes(e.kind)).at(-1)?.t;
  const last = s.events.at(-1)?.t ?? 0;
  const late = down >= 3;
  if (hang > 1.4) add(thrown + 0.45, "gasp", clamp(hang / 3, 0.4, 0.9));
  if (clear >= 0) add(clear, ours || neutral ? "swell" : "gasp", 0.6);

  if (o.touchdown || o.defTouchdown) {
    const t = when("touchdown") ?? last;
    if (o.kind === "interception") react(when("interception") ?? t, false, 0.8);
    if (neutral || !!o.defTouchdown !== ours) {
      add(t, "horn", 1);
      add(t, "roar", neutral ? 0.85 : 1);
    } else add(t, "hush", 1);
    return;
  }
  if (o.kind === "fg" || o.kind === "pat" || o.kind === "twopoint") {
    const big = o.kind === "pat" ? 0.45 : 0.85;
    if (o.good && !ours && !neutral) add(last, "hush", o.kind === "pat" ? 0.4 : 0.7);
    else react(last, !!o.good, big);
    return;
  }
  if (o.kind === "penalty" || o.penalty) {
    const t = when("whistle", "tackle", "incomplete") ?? last;
    if (neutral) add(t, "groan", 0.4);
    else if ((o.penalty?.on === "off") === ours) add(t + 0.35, "boo", 0.7);
    else add(t + 0.35, "cheer", 0.4);
    return;
  }
  if (o.safety || o.kind === "safety") return react(when("sack", "tackle", "whistle") ?? last, false, 1);
  if (o.kind === "interception") return react(when("interception") ?? last, false, 0.95);
  if (o.kind === "fumble") {
    const loose = when("fumble");
    if (loose !== undefined) add(loose, "gasp", 0.8);
    return react(when("recovery") ?? last, !o.recoveredByDefense, 0.9);
  }
  if (o.kind === "sack") return react(when("sack") ?? last, false, late ? 0.95 : 0.8);
  if (o.kind === "incomplete" || o.turnoverOnDowns) return react(when("incomplete", "tackle", "whistle") ?? last, false, o.turnoverOnDowns ? 1 : late ? 0.8 : hang > 1.4 ? 0.55 : 0.35);
  if (spec.special) {
    if ((o.returnYards ?? 0) >= 35) react(when("tackle", "whistle") ?? last, false, 0.7);
    return;
  }
  if (o.kind === "kneel" || o.kind === "spike") return;
  if ((o.airYards ?? 0) >= 15) react(when("catch") ?? last, true, 0.7);
  const t = when("tackle", "whistle") ?? last;
  if (o.yards >= 20) react(t, true, 0.85);
  else if (o.firstDown) react(t, true, late ? 0.95 : 0.8);
  else if (late) react(t, false, 0.8);
  else if (o.yards <= -2) react(t, false, 0.45);
}

/**
 * Whether a cue is played. The crowd, the whistle and the horn belong to the live moment, not to its replay; a
 * replay keeps the big sounds only. At high speed the small ones would run together, so they go.
 */
export function heard(c: Cue, live: boolean, speed: number): boolean {
  if (!live) return !isCrowd(c.name) && c.name !== "whistle" && c.name !== "horn" && c.name !== "step" && c.power >= 0.3;
  if (speed >= 4) return c.name !== "step" && c.name !== "handoff" && !(c.name === "pads" && c.power < 0.6);
  if (speed >= 2) return c.name !== "step";
  return true;
}

export type View = "behind" | "side" | "replay";
/** Left to right as the camera sees it, and quieter away from the ball, where the camera looks. */
export function placed(at: [number, number] | undefined, ball: [number, number], view: View, dir: 1 | -1): { pan: number; near: number } {
  if (!at) return { pan: 0, near: 1 };
  const [dx, dy] = [at[0] - ball[0], at[1] - ball[1]];
  const across = view === "behind" ? dy * dir : view === "side" ? dx : dx * 0.5;
  return { pan: clamp(across / 26, -0.6, 0.6), near: 1 / (1 + Math.hypot(dx, dy) / 32) };
}

// ---------------------------------------------------------------------------
// Synthesis

/** Everything sounding on one output, so it can all be stopped at once. A voice lets go of its nodes when its last source ends. */
export class Rack {
  private live = new Set<AudioScheduledSourceNode>();
  voices = 0;
  constructor(readonly ac: BaseAudioContext, readonly out: AudioNode) {}

  /** A new voice: its own gain and place, gone when every source given to `run` has ended. */
  voice(level: number, pan = 0): Voice {
    const g = this.ac.createGain();
    g.gain.value = level;
    let tail: AudioNode = g;
    if (pan && this.ac.createStereoPanner) {
      tail = this.ac.createStereoPanner();
      (tail as StereoPannerNode).pan.value = pan;
      g.connect(tail);
    }
    tail.connect(this.out);
    this.voices++;
    let left = 0;
    return {
      ac: this.ac,
      out: g,
      run: (src, from, to, skip) => {
        left++;
        this.live.add(src);
        src.onended = () => {
          this.live.delete(src);
          src.disconnect();
          if (--left > 0) return;
          tail.disconnect();
          g.disconnect();
          this.voices--;
        };
        if (skip) (src as AudioBufferSourceNode).start(from, skip); else src.start(from);
        src.stop(to);
      },
    };
  }
  /** A recording, once. False when it has not loaded. */
  sample(name: Clip, level: number, pan = 0, wait = 0, rate = 1, from = 0, /** Seconds of it, when the file holds more than one sound. */ long = Infinity): boolean {
    const buffer = clip(this.ac, name);
    if (!buffer) return false;
    const v = this.voice(level, pan);
    const src = this.ac.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(v.out);
    const t = this.ac.currentTime + 0.006 + wait;
    v.run(src, t, t + Math.max(0.05, Math.min(long, buffer.duration - from)) / rate + 0.02, from);
    return true;
  }
  stop(at: number) {
    for (const s of this.live) s.stop(at);
  }
}
export interface Voice {
  ac: BaseAudioContext;
  out: GainNode;
  /** `skip` starts a recording that many seconds in. */
  run: (src: AudioScheduledSourceNode, from: number, to: number, skip?: number) => void;
}

const vary = (k: number) => 1 + (Math.random() * 2 - 1) * k;

/** A burst of filtered noise. */
export function burst(v: Voice, t: number, o: { f: number; to?: number; q?: number; type?: BiquadFilterType; peak: number; attack?: number; len: number }) {
  const n = noiseSrc(v.ac);
  const f = v.ac.createBiquadFilter();
  f.type = o.type ?? "bandpass";
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.len);
  const g = v.ac.createGain();
  const a = o.attack ?? 0.002;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, o.len));
  n.connect(f).connect(g).connect(v.out);
  v.run(n, t, t + o.len + 0.03);
}
/** A body with weight: a sine that falls in pitch. */
export function thump(v: Voice, t: number, from: number, to: number, len: number, peak: number) {
  const o = v.ac.createOscillator();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len * 0.7);
  const g = v.ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(v.out);
  v.run(o, t, t + len + 0.03);
}

/** Level of each cue before power and distance. */
const LEVEL: Partial<Record<FieldCue, number>> = {
  snap: 0.45, step: 0.17, handoff: 0.3, throw: 0.48, spiral: 0.24, catch: 0.85, drop: 0.45, tip: 0.5, bounce: 0.45,
  doink: 0.6, sideline: 0.4, boom: 1,
};

/** `p` is the pitch: below 1 in slow motion, where everything is also stretched to match. */
const DESIGNS: Partial<Record<FieldCue, (v: Voice, t: number, power: number, p: number, dur: number) => void>> = {
  // Leather into hands.
  snap: (v, t, _, p) => {
    burst(v, t, { f: 1500 * p, q: 0.9, peak: 0.8, len: 0.045 / p });
    thump(v, t, 210 * p, 110 * p, 0.06 / p, 0.4);
  },
  step: (v, t, _, p) => burst(v, t, { f: 380 * vary(0.25) * p, q: 0.8, type: "lowpass", peak: 0.9, len: 0.05 }),
  handoff: (v, t, _, p) => burst(v, t, { f: 900 * p, q: 1, peak: 0.7, len: 0.05 / p }),
  // Sleeve and fingers off the laces.
  throw: (v, t, power, p) => burst(v, t, { f: 700 * p, to: (1700 + power * 900) * p, q: 1, peak: 0.7, attack: 0.03, len: 0.13 / p }),
  // Air over a turning ball: a narrow band that flutters as the laces come round.
  spiral: (v, t, _, p, dur) => {
    const n = noiseSrc(v.ac);
    const f = v.ac.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 3.5;
    f.frequency.setValueAtTime(1500 * p, t);
    f.frequency.linearRampToValueAtTime(950 * p, t + dur);
    const turn = v.ac.createGain();
    turn.gain.value = 0.6;
    const lfo = v.ac.createOscillator();
    lfo.frequency.value = 10 * p;
    const depth = v.ac.createGain();
    depth.gain.value = 0.35;
    lfo.connect(depth).connect(turn.gain);
    const g = v.ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(f).connect(turn).connect(g).connect(v.out);
    v.run(n, t, t + dur + 0.02);
    v.run(lfo, t, t + dur + 0.02);
  },
  // Gloves: a flat slap with the ball's own hollow note.
  catch: (v, t, power, p) => {
    burst(v, t, { f: 1800 * vary(0.1) * p, q: 0.9, peak: 0.6 + power * 0.3, len: 0.05 / p });
    thump(v, t, 260 * p, 150 * p, 0.08 / p, 0.5);
  },
  drop: (v, t, _, p) => {
    burst(v, t, { f: 1500 * p, q: 1, peak: 0.6, len: 0.04 / p });
    thump(v, t + 0.3 / p, 170 * p, 120 * p, 0.08 / p, 0.45);
  },
  tip: (v, t, _, p) => {
    burst(v, t, { f: 2500 * vary(0.1) * p, q: 1.6, peak: 0.8, len: 0.03 / p });
    thump(v, t, 320 * p, 210 * p, 0.04 / p, 0.3);
  },
  // An odd-shaped ball never bounces evenly.
  bounce: (v, t, _, p) => {
    [0, 0.21, 0.36, 0.45].forEach((at, i) => {
      thump(v, t + (at * vary(0.12)) / p, (185 + (i % 2) * 40) * p, 120 * p, 0.09 / p, 0.8 * 0.55 ** i);
      burst(v, t + (at * vary(0.05)) / p, { f: 600 * p, q: 0.9, peak: 0.35 * 0.5 ** i, len: 0.04 / p });
    });
  },
  // Two hundred kilos stopping at once: a crack on top, the pads folding, and a floor you feel in the seat.
  boom: (v, t, power, p) => {
    thump(v, t, (96 + 20 * power) * p, 30, 0.34 + 0.34 * power, 0.55 + 0.4 * power);
    thump(v, t + 0.012, 190 * vary(0.1) * p, 70, 0.12, 0.5 * power);
    burst(v, t, { f: 3100 * vary(0.2) * p, q: 1.1, peak: 0.35 + 0.45 * power, len: 0.03 });
    burst(v, t + 0.006, { f: 420 * vary(0.2) * p, q: 0.7, type: "lowpass", peak: 0.5 + 0.4 * power, len: 0.16 + 0.12 * power });
    // Straps, buckles and a loose chin guard.
    for (let i = 0; i < 2 + Math.round(3 * power); i++) burst(v, t + 0.03 + 0.09 * Math.random(), { f: 2600 + 2600 * Math.random(), q: 4, peak: 0.12 * power, len: 0.03 });
  },
  // A hollow steel tube, struck.
  doink: (v, t, _, p) => {
    for (const [f, peak, len] of [[211, 0.4, 1.3], [447, 0.32, 1.1], [782, 0.22, 0.8], [1213, 0.12, 0.5]] as const) thump(v, t, f * p * 1.004, f * p, len / p, peak);
    burst(v, t, { f: 2200 * p, q: 2, peak: 0.5, len: 0.03 / p });
  },
  // Cleats scraping to a stop among the bench's gear.
  sideline: (v, t, _, p) => {
    for (let i = 0; i < 4; i++) burst(v, t + (i * 0.09 * vary(0.2)) / p, { f: 1500 * vary(0.3) * p, q: 0.8, peak: 0.45 - i * 0.08, attack: 0.012, len: 0.09 / p });
    burst(v, t + 0.22 / p, { f: 2700 * p, q: 5, peak: 0.3, len: 0.04 / p });
  },
};

/** The big sounds of the game are recordings. */
const RECORDED: Partial<Record<FieldCue, { clips: Clip[]; level: number; rate?: number }>> = {
  hit: { clips: ["hit1", "hit2", "hit3"], level: 0.5 },
  pads: { clips: ["hit1", "hit2", "hit3"], level: 0.24, rate: 1.25 },
  turf: { clips: ["turf1", "turf2"], level: 0.32 },
  pile: { clips: ["turf1", "turf2"], level: 0.26, rate: 0.85 },
  fumble: { clips: ["hit2", "hit3"], level: 0.4, rate: 1.1 },
  kick: { clips: ["kick"], level: 0.9 },
};

/** Most field voices at once. Beyond it only the big ones get through, and beyond half as many again, none. */
export const MAX_VOICES = 12;
/** Which quarterback is calling it. */
let voice = 0;
export const quarterback = (n: number, p?: Pick<Player, "id" | "cadence"> | null) => { voice = n; atTheLine(n); caller(p ?? { id: n }); };

/** What some of them do with their hands or a foot just before it comes. */
function body(rack: Rack, wait: number, near: number) {
  const how = habit();
  if (how === "none") return;
  const v = rack.voice((how === "clap" ? 0.2 : 0.3) * near, 0), t = rack.ac.currentTime + 0.006 + wait;
  if (how === "clap") for (const d of [0, 0.011, 0.023]) burst(v, t + d, { f: 1500 * vary(0.12), q: 0.9, peak: 0.5, len: 0.05 });
  else { thump(v, t, 95 * vary(0.1), 46, 0.12, 0.8); burst(v, t, { f: 420, q: 0.7, peak: 0.25, len: 0.05 }); }
}
/** Plays one field cue `wait` seconds from now. */
export function playCue(rack: Rack, name: FieldCue, power: number, o: { wait?: number; pan?: number; near?: number; pitch?: number; dur?: number } = {}): boolean {
  if (rack.voices >= MAX_VOICES * 1.5 || (rack.voices >= MAX_VOICES && power < 0.7)) return false;
  const p = o.pitch ?? 1;
  const real = RECORDED[name];
  if (real) {
    // The recording is one layer. What cracks, creaks and thuds round it is made new each time, so three clips never sound like three clips.
    const near = o.near ?? 1, blow = name === "hit" || name === "fumble";
    if (blow || (name === "pads" && power > 0.45)) impact(rack, blow ? power : power * 0.45, o.pan ?? 0, near, o.wait, p);
    if (blow && Math.random() < 0.25 + 0.5 * power) grunt(rack, power, o.pan ?? 0, near, (o.wait ?? 0) + 0.02, p);
    if (name === "kick") { const v = rack.voice(0.35 * near, o.pan), t = rack.ac.currentTime + 0.006 + (o.wait ?? 0); thump(v, t, 150 * vary(0.12) * p, 62, 0.13, 0.9); burst(v, t, { f: 1100 * vary(0.2) * p, q: 1.2, peak: 0.4, len: 0.03 }); }
    return rack.sample(pick(name, real.clips), real.level * (0.3 + 0.7 * power) * near * vary(0.12), o.pan, o.wait, p * vary(blow ? 0.17 : 0.13) * (real.rate ?? 1));
  }
  if (name === "count") {
    // Set him, and the word on which the ball moves. Without the recording it is a hum of a count.
    const dur = o.dur ?? 1, wait = o.wait ?? 0;
    if (snapCall(rack, { near: o.near, pan: o.pan, wait }, dur)) { body(rack, wait + Math.max(0, dur - 0.5), o.near ?? 1); return true; }
    if (yell(rack, "hut", { near: o.near, pan: o.pan, voice, say: "Hut!", wait: wait + Math.max(0, dur - 0.16) })) { if (dur > 0.75) yell(rack, "set", { near: o.near, pan: o.pan, voice, wait }); return true; }
    cadence(rack, o.near ?? 1, o.pan ?? 0, dur, o.wait);
    return true;
  }
  if (name === "hut" && snapCall(rack, { near: o.near, pan: o.pan, wait: o.wait }, 0)) return true;
  if (name === "hut") return yell(rack, "hut", { near: o.near, pan: o.pan, voice, say: "Hut!", wait: o.wait }) > 0;
  if (name === "ball") return Math.random() < 0.55 && yell(rack, "ball", { near: 0.6, pan: (o.pan ?? 0) * 0.5, wait: o.wait }) > 0;
  if (name === "grunt") { grunt(rack, power, o.pan ?? 0, o.near ?? 1, o.wait, p); return true; }
  const v = rack.voice(0.55 * (LEVEL[name] ?? 0) * (0.35 + 0.65 * power) * (o.near ?? 1), o.pan);
  DESIGNS[name]?.(v, rack.ac.currentTime + 0.006 + (o.wait ?? 0), power, p * vary(0.04), o.dur ?? 1);
  return true;
}

/** Each reaction is a recording; its level at full power, and where in the stands it sits. A hush is the bed falling away, not a sound. */
const SHOUTS: Record<Exclude<CrowdCue, "hush">, { clips: Clip[]; level: number }> = {
  cheer: { clips: ["cheer", "cheer2"], level: 0.24 },
  roar: { clips: ["roar"], level: 0.36 },
  swell: { clips: ["cheer2"], level: 0.16 },
  groan: { clips: ["groan"], level: 0.22 },
  gasp: { clips: ["gasp"], level: 0.12 },
  boo: { clips: ["boo"], level: 0.13 },
  ohh: { clips: ["gasp"], level: 0.17 },
};
/** What the other end of the ground is doing meanwhile. */
const FAR: Record<Exclude<CrowdCue, "hush">, Clip[]> = { cheer: ["cheer2", "cheer", "roar"], roar: ["cheer", "cheer2", "roar"], swell: ["cheer", "cheer2"], groan: ["gasp", "groan"], gasp: ["groan", "gasp"], boo: ["boo", "groan"], ohh: ["groan", "gasp"] };
export function shout(rack: Rack, name: CrowdCue, power: number, wait = 0) {
  if (name === "hush") return;
  const s = SHOUTS[name];
  // Two sections of the ground, each on a recording of its own or another part of the same one, a moment and a tone apart.
  const level = 1.35 * s.level * (0.35 + 0.65 * power), a = pick(name, s.clips), other = pick(`${name} far`, FAR[name]);
  rack.sample(a, level * (0.75 + 0.35 * Math.random()), -0.1 - Math.random() * 0.4, wait, 0.9 + Math.random() * 0.2, Math.random() * 0.25);
  rack.sample(other, level * (0.3 + 0.4 * Math.random()), 0.1 + Math.random() * 0.5, wait + 0.06 + Math.random() * 0.22, 0.86 + Math.random() * 0.26, Math.random() * 0.9);
  if (name === "ohh") {
    // Seventy thousand people wincing on one vowel: up, then down.
    const v = rack.voice(0.12 * (0.4 + 0.6 * power), 0), t = rack.ac.currentTime + 0.006 + wait, f = 168 * vary(0.08);
    sing(v, t, { at: 0, len: 0.26 + 0.12 * power, f, to: f * 1.22, vowel: "o", people: 6, peak: 0.8 });
    sing(v, t, { at: 0.24 + 0.1 * power, len: 0.5 + 0.35 * power, f: f * 1.2, to: f * 0.78, vowel: "o", people: 6, peak: 0.7 });
  }
  if (power > 0.6 && Math.random() < 0.6) heckler(rack, 1.2);
}
