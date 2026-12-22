/**
 * What the field sounds like. `cuesFor` turns one play into a list of timed cues, worked out once before it runs;
 * `playCue` synthesizes one of them. The recorded physics says who hit whom and how hard; without it (the quick
 * model), the same cues are read off the script. Nothing here can change a play, and nothing asks for a clock:
 * gmAmbience.ts fires the cues from the playback time, so they follow speed, pause, skips and replays.
 *
 * There is no quarterback cadence: synthesized shouts sounded like a machine, so the line is left to the pads.
 */
import { noiseSrc } from "./gmSfx";
import type { PlayScript, PlaySpec } from "./gmTypes";
import { frameSize, PART_FLOATS, type PlayLog } from "./sim/log/playlog";

export type FieldCue =
  | "snap" | "pads" | "hit" | "turf" | "step" | "handoff" | "throw" | "spiral" | "catch" | "drop" | "tip" | "bounce"
  | "fumble" | "pile" | "kick" | "doink" | "sideline";
export type CrowdCue = "cheer" | "groan" | "gasp" | "boo" | "roar" | "hush" | "swell";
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

const CROWD = new Set<CueName>(["cheer", "groan", "gasp", "boo", "roar", "hush", "swell"]);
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
  else if (o.firstDown) react(t, true, late ? 0.75 : 0.5);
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
      run: (src, from, to) => {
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
        src.start(from);
        src.stop(to);
      },
    };
  }
  stop(at: number) {
    for (const s of this.live) s.stop(at);
  }
}
export interface Voice {
  ac: BaseAudioContext;
  out: GainNode;
  run: (src: AudioScheduledSourceNode, from: number, to: number) => void;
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
const LEVEL: Record<FieldCue, number> = {
  snap: 0.45, pads: 0.42, hit: 0.95, turf: 0.5, step: 0.12, handoff: 0.2, throw: 0.3, spiral: 0.16, catch: 0.6, drop: 0.45, tip: 0.5, bounce: 0.45,
  fumble: 0.7, pile: 0.5, kick: 0.9, doink: 0.6, sideline: 0.4,
};

/** `p` is the pitch: below 1 in slow motion, where everything is also stretched to match. */
const DESIGNS: Record<FieldCue, (v: Voice, t: number, power: number, p: number, dur: number) => void> = {
  // Leather into hands.
  snap: (v, t, _, p) => {
    burst(v, t, { f: 1500 * p, q: 0.9, peak: 0.8, len: 0.045 / p });
    thump(v, t, 210 * p, 110 * p, 0.06 / p, 0.4);
  },
  // Shoulder pads: a plastic clack over a short dull knock.
  pads: (v, t, power, p) => {
    burst(v, t, { f: (750 + Math.random() * 600) * p, q: 1.3, peak: 0.75, len: 0.06 / p });
    burst(v, t + 0.004, { f: (2300 + Math.random() * 900) * p, q: 3, peak: 0.35, len: 0.025 / p });
    if (power > 0.4) thump(v, t, 130 * p, 70 * p, 0.09 / p, 0.4);
  },
  // Three ways to be tackled: helmet and pads, a deep thud, or a wrap that drags.
  hit: (v, t, power, p) => {
    const kind = Math.floor(Math.random() * 3);
    thump(v, t, (kind === 1 ? 115 : 140) * vary(0.1) * p, 46 * p, (0.16 + power * 0.1) / p, 0.9);
    burst(v, t, { f: (kind === 0 ? 1500 : 950) * vary(0.15) * p, q: 1.1, peak: 0.45 + power * 0.4, len: (0.06 + power * 0.03) / p });
    if (kind === 0) burst(v, t + 0.006, { f: 3000 * vary(0.12) * p, q: 4, peak: 0.4 * power, len: 0.03 / p });
    if (kind === 2) burst(v, t + 0.05, { f: 700 * p, to: 350 * p, q: 0.8, peak: 0.35, attack: 0.02, len: 0.18 / p });
    if (power > 0.75) burst(v, t, { f: 260 * p, q: 0.7, type: "lowpass", peak: 0.7, len: 0.2 / p });
  },
  turf: (v, t, _, p) => {
    burst(v, t, { f: 260 * p, q: 0.7, type: "lowpass", peak: 0.95, len: 0.14 / p });
    burst(v, t + 0.03, { f: 1700 * vary(0.2) * p, to: 900 * p, q: 0.7, peak: 0.14, attack: 0.02, len: 0.17 / p });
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
  // The ball pops out, then everyone goes after it.
  fumble: (v, t, _, p) => {
    burst(v, t, { f: 1300 * p, q: 1, peak: 0.8, len: 0.06 / p });
    thump(v, t, 190 * p, 90 * p, 0.12 / p, 0.7);
    for (let i = 1; i < 6; i++) burst(v, t + (i * 0.11 * vary(0.3)) / p, { f: (500 + Math.random() * 900) * p, q: 0.8, peak: 0.3, attack: 0.01, len: 0.09 / p });
  },
  pile: (v, t, _, p) => {
    for (let i = 0; i < 4; i++) {
      burst(v, t + (i * 0.09 * vary(0.3)) / p, { f: (700 + Math.random() * 500) * p, q: 1.2, peak: 0.6 - i * 0.1, len: 0.07 / p });
      thump(v, t + (i * 0.09) / p, 110 * p, 60 * p, 0.12 / p, 0.5 - i * 0.08);
    }
  },
  kick: (v, t, power, p) => {
    thump(v, t, 175 * p, 58 * p, 0.17 / p, 0.95);
    burst(v, t, { f: 1000 * p, q: 0.8, peak: 0.5 + power * 0.3, len: 0.05 / p });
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

/** Most field voices at once. Beyond it only the big ones get through, and beyond half as many again, none. */
export const MAX_VOICES = 12;

/** Plays one field cue `wait` seconds from now. */
export function playCue(rack: Rack, name: FieldCue, power: number, o: { wait?: number; pan?: number; near?: number; pitch?: number; dur?: number } = {}): boolean {
  if (rack.voices >= MAX_VOICES * 1.5 || (rack.voices >= MAX_VOICES && power < 0.7)) return false;
  const p = o.pitch ?? 1;
  const v = rack.voice(LEVEL[name] * (0.35 + 0.65 * power) * (o.near ?? 1), o.pan);
  DESIGNS[name](v, rack.ac.currentTime + 0.006 + (o.wait ?? 0), power, p * vary(0.04), o.dur ?? 1);
  return true;
}

interface Shout {
  /** [frequency at the start, at the end, sharpness, level] of each formant */
  vowels: Array<[number, number, number, number]>;
  attack: number;
  hold: number;
  fall: number;
  /** Throats: the pitch they start and end on, and how much of them is heard through the breath. */
  pitch: [number, number];
  voiced: number;
  level: number;
}
/** Crowd reactions differ in vowel, in where the pitch goes and in how they start and stop, not just in loudness. */
const SHOUTS: Record<CrowdCue, Shout> = {
  cheer: { vowels: [[620, 820, 1.2, 0.9], [1150, 1500, 1.4, 0.75], [2500, 2900, 1.8, 0.4]], attack: 0.22, hold: 0.9, fall: 1.5, pitch: [230, 300], voiced: 0.2, level: 0.5 },
  roar: { vowels: [[420, 640, 0.8, 1], [1000, 1450, 1, 0.9], [2400, 3000, 1.2, 0.5]], attack: 0.18, hold: 2.6, fall: 2.8, pitch: [220, 320], voiced: 0.18, level: 0.8 },
  swell: { vowels: [[480, 850, 1.1, 0.9], [1000, 1700, 1.3, 0.7]], attack: 1.3, hold: 0.3, fall: 1.2, pitch: [200, 330], voiced: 0.2, level: 0.42 },
  groan: { vowels: [[560, 340, 2.4, 1], [900, 620, 2.6, 0.55]], attack: 0.16, hold: 0.35, fall: 1.1, pitch: [190, 115], voiced: 0.45, level: 0.5 },
  gasp: { vowels: [[900, 1500, 1.6, 0.7], [2100, 3100, 1.4, 0.8]], attack: 0.2, hold: 0.04, fall: 0.22, pitch: [260, 330], voiced: 0.06, level: 0.42 },
  boo: { vowels: [[310, 290, 3.2, 1], [680, 620, 3.4, 0.4]], attack: 0.45, hold: 1.3, fall: 0.9, pitch: [165, 145], voiced: 0.7, level: 0.5 },
  // The visitors' few, high in one corner.
  hush: { vowels: [[1100, 1300, 1.8, 0.7], [2400, 2700, 2, 0.4]], attack: 0.4, hold: 0.8, fall: 1.4, pitch: [260, 300], voiced: 0.12, level: 0.16 },
};

export function shout(rack: Rack, name: CrowdCue, power: number, wait = 0) {
  const s = SHOUTS[name];
  const v = rack.voice(s.level * (0.4 + 0.6 * power), name === "hush" ? 0.5 : 0);
  const { ac } = rack;
  const t = ac.currentTime + 0.01 + wait;
  const hold = s.hold * (0.7 + 0.5 * power);
  const end = t + s.attack + hold + s.fall;
  const env = ac.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(1, t + s.attack);
  env.gain.setValueAtTime(1, t + s.attack + hold);
  env.gain.exponentialRampToValueAtTime(0.001, end);
  env.connect(v.out);
  const throats = ac.createGain();
  throats.gain.value = s.voiced;
  for (const [a, b, q, level] of s.vowels) {
    const f = ac.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(a * vary(0.06), t);
    f.frequency.linearRampToValueAtTime(b * vary(0.06), t + s.attack + hold);
    const g = ac.createGain();
    g.gain.value = level;
    f.connect(g).connect(env);
    throats.connect(f);
    const n = noiseSrc(ac);
    n.connect(f);
    v.run(n, t, end);
  }
  for (let i = 0; i < 5; i++) {
    const o = ac.createOscillator();
    o.type = "sawtooth";
    const k = vary(0.16);
    o.frequency.setValueAtTime(s.pitch[0] * k, t);
    o.frequency.linearRampToValueAtTime(s.pitch[1] * k * vary(0.05), end);
    const g = ac.createGain();
    g.gain.value = 0.2;
    o.connect(g).connect(throats);
    v.run(o, t + i * 0.02, end);
  }
}
