/**
 * Gridiron's own interface sounds: the menus, the front office and the playbook.
 * While the game is mounted they stand in for every Zuno voice (registerSfxSet),
 * and they run on the same bus, so the sound-effects switch, mute and volume hold.
 * The stadium itself lives in gmSfx.ts.
 *
 * The palette is the building, not a synthesizer:
 * - leather: a low, dead thump with a soft scuff on top. A ball in the palm.
 * - cleat: a few tiny hard ticks, never evenly spaced.
 * - chalk: bright noise that sticks and slips as it drags across the board.
 * - buckle: thin metal with clashing overtones, in two quick stages.
 * - board: a clipboard's flat wooden clap.
 * - relay: the dry clack and short hum of an old scoreboard changing.
 * - pa: a struck bar heard through a stadium horn speaker.
 * - drum and brass: the marching band, saved for the days that deserve it.
 * Small sounds vary a little every time. Each cue is rate-limited.
 */
import { createSfxBus, openSfxVoice, type Sfx, type SfxSet } from "../../lib/sfx";
import type { BoardId } from "../../lib/soundboard";

export type GmUi =
  | "hover" | "press" | "confirm" | "back" | "tab" | "pick" | "toggleOn" | "toggleOff" | "step" | "blocked"
  | "sheetOpen" | "sheetClose" | "save" | "advance" | "sign" | "release" | "tradeYes" | "tradeNo" | "counter"
  | "pickIn" | "swap" | "lockIn" | "playSaved" | "news" | "message" | "enter" | "badge" | "upgrade" | "award" | "title" | "fired";

/** `p` shifts the pitch a little per play. `at` runs 0 to 1 with a slider. */
interface Hit { ac: BaseAudioContext; out: AudioNode; t: number; p: number; at: number }

const grains = new WeakMap<BaseAudioContext, AudioBuffer>();
/** One second of white noise, cached per context. */
function grain(ac: BaseAudioContext): AudioBuffer {
  let b = grains.get(ac);
  if (b) return b;
  b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  grains.set(ac, b);
  return b;
}
const rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

/** Noise through one filter, with a fast attack and an exponential tail. */
function scuff(h: Hit, at: number, len: number, freq: number, peak: number, o: { q?: number; type?: BiquadFilterType; to?: number; attack?: number } = {}): GainNode {
  const { ac, out, t, p } = h, s = t + at, a = o.attack ?? 0.001;
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = grain(ac);
  f.type = o.type ?? "bandpass";
  f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(freq * p, s);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to * p, s + a + len);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(peak, s + a);
  g.gain.exponentialRampToValueAtTime(0.0001, s + a + len);
  n.connect(f).connect(g).connect(out);
  n.start(s, Math.random() * 0.4);
  n.stop(s + a + len + 0.02);
  return g;
}

/** A struck object: one damped sine per [frequency, seconds of ring, level]. */
function strike(h: Hit, at: number, modes: ReadonlyArray<readonly [number, number, number]>, peak: number, drop = 1) {
  const { ac, out, t, p } = h, s = t + at;
  for (const [f, ring, lvl] of modes) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f * p, s);
    if (drop !== 1) o.frequency.exponentialRampToValueAtTime(f * p * drop, s + ring);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * lvl), s + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, s + ring);
    o.connect(g).connect(out);
    o.start(s);
    o.stop(s + ring + 0.02);
  }
}

const leather = (h: Hit, at: number, peak: number, size = 1) => {
  strike(h, at, [[168 / size, 0.07 * size, 1], [271 / size, 0.035 * size, 0.45]], peak, 0.62);
  scuff(h, at, 0.028 * size, 620, peak * 0.9, { type: "lowpass", q: 0.4 });
};
const cleat = (h: Hit, at: number, peak: number, n = 3) => {
  let s = at;
  for (let i = 0; i < n; i++) { scuff(h, s, 0.007, rnd(2300, 3900), peak * rnd(0.6, 1), { q: 2.2 }); s += rnd(0.006, 0.017); }
};
/** Drags chalk for `len` seconds. The stick catches and lets go, which is what makes it chalk and not hiss. */
const chalk = (h: Hit, at: number, len: number, peak: number, to = 1.25) => {
  const f = rnd(2700, 3300), s = h.t + at;
  const g = scuff(h, at, len, f, peak, { q: 1.6, to: f * to, attack: 0.006 });
  const slip = h.ac.createOscillator(), depth = h.ac.createGain();
  slip.type = "sawtooth";
  slip.frequency.setValueAtTime(rnd(85, 120), s);
  slip.frequency.linearRampToValueAtTime(rnd(120, 170), s + len);
  depth.gain.setValueAtTime(peak * 0.45, s);
  depth.gain.exponentialRampToValueAtTime(0.0001, s + len);
  slip.connect(depth).connect(g.gain);
  slip.start(s);
  slip.stop(s + len + 0.01);
  scuff(h, at, 0.006, 1900, peak * 1.6, { q: 1.2 });
};
const buckle = (h: Hit, at: number, peak: number, stages = 2) => {
  for (let i = 0; i < stages; i++) {
    const k = 1 - i * 0.17, s = at + i * rnd(0.034, 0.044);
    strike(h, s, [[2130 * k, 0.05, 0.5], [3470 * k, 0.034, 0.36], [5290 * k, 0.02, 0.22]], peak);
    scuff(h, s, 0.009, 4200 * k, peak * 0.8, { q: 0.9 });
  }
};
const board = (h: Hit, at: number, peak: number) => {
  strike(h, at, [[412, 0.045, 0.9], [883, 0.028, 0.6], [1530, 0.014, 0.35]], peak, 0.9);
  scuff(h, at, 0.018, 1250, peak * 1.1, { q: 0.5 });
};
const relay = (h: Hit, at: number, peak: number) => {
  scuff(h, at, 0.008, 1750, peak * 1.5, { q: 1.4 });
  strike(h, at, [[318, 0.022, 0.8], [1190, 0.012, 0.5]], peak);
  scuff(h, at + 0.011, 0.006, 2600, peak * 0.8, { q: 1.8 });
};
/** The hum under a lit scoreboard. */
const hum = (h: Hit, at: number, len: number, peak: number) => strike(h, at, [[120, len, 1], [240, len * 0.8, 0.5], [360, len * 0.6, 0.3]], peak);
/** Bar notes through a horn speaker: no low end, no air, a slight slap off the far stand. */
function pa(h: Hit, notes: ReadonlyArray<readonly [number, number]>, peak: number, ring = 0.55) {
  const { ac, out } = h;
  const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), slap = ac.createDelay(0.3), back = ac.createGain();
  hp.type = "highpass"; hp.frequency.value = 420;
  lp.type = "lowpass"; lp.frequency.value = 2900; lp.Q.value = 2.4;
  slap.delayTime.value = 0.135;
  back.gain.value = 0.26;
  hp.connect(lp).connect(out);
  lp.connect(slap).connect(back).connect(out);
  const horn: Hit = { ...h, out: hp };
  for (const [f, at] of notes) strike(horn, at, [[f, ring, 0.8], [f * 1.006, ring * 0.8, 0.35], [f * 3.98, ring * 0.22, 0.22], [f * 9.1, 0.03, 0.12]], peak);
}
const drum = (h: Hit, at: number, peak: number) => {
  strike(h, at, [[196, 0.07, 0.8], [331, 0.04, 0.4]], peak, 0.8);
  scuff(h, at, 0.075, 2400, peak * 0.9, { type: "highpass", q: 0.5 });
};
const bass = (h: Hit, at: number, peak: number) => { strike(h, at, [[88, 0.34, 1], [141, 0.14, 0.4]], peak, 0.55); scuff(h, at, 0.03, 420, peak * 0.6, { type: "lowpass" }); };
/** A section of low horns. The filter opens with the breath. */
function brass(h: Hit, notes: ReadonlyArray<number>, at: number, len: number, peak: number) {
  const { ac, out, t } = h, s = t + at;
  const lp = ac.createBiquadFilter(), g = ac.createGain();
  lp.type = "lowpass";
  lp.Q.value = 1.1;
  lp.frequency.setValueAtTime(420, s);
  lp.frequency.exponentialRampToValueAtTime(2300, s + 0.07);
  lp.frequency.exponentialRampToValueAtTime(900, s + len);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(peak / notes.length, s + 0.035);
  g.gain.setTargetAtTime(peak * 0.7 / notes.length, s + 0.09, 0.12);
  g.gain.setTargetAtTime(0.0001, s + len * 0.72, len * 0.09);
  lp.connect(g).connect(out);
  for (const f of notes) for (const d of [-7, 5]) {
    const o = ac.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.detune.value = d + rnd(-2, 2);
    o.connect(lp);
    o.start(s);
    o.stop(s + len + 0.1);
  }
}

// The band plays in B flat, as marching bands do.
const Bb2 = 116.54, F3 = 174.61, Bb3 = 233.08, C4 = 261.63, D4 = 293.66, Eb4 = 311.13, F4 = 349.23, Bb4 = 466.16;

const DESIGNS: Record<GmUi, (h: Hit) => void> = {
  // Under the fingers all day: 10 to 90 ms, quiet.
  hover: (h) => cleat(h, 0, 0.3, 2),
  press: (h) => leather(h, 0, 0.42),
  confirm: (h) => { leather(h, 0, 0.4, 1.15); buckle(h, 0.026, 0.13, 1); },
  back: (h) => { scuff(h, 0, 0.05, 1500, 0.2, { to: 480, attack: 0.012 }); leather(h, 0.036, 0.3, 1.3); },
  tab: (h) => { cleat(h, 0, 0.26, 4); board(h, 0.052, 0.2); },
  pick: (h) => { chalk(h, 0, 0.045, 0.24); },
  toggleOn: (h) => buckle(h, 0, 0.2),
  toggleOff: (h) => { scuff(h, 0, 0.03, 900, 0.22, { to: 1700, attack: 0.008 }); buckle({ ...h, p: h.p * 0.72 }, 0.024, 0.15, 1); },
  // A down marker's chain, one link at a time. Climbs a little as the slider does.
  step: (h) => strike({ ...h, p: h.p * (0.86 + h.at * 0.32) }, 0, [[1420, 0.018, 0.6], [2290, 0.012, 0.4], [640, 0.014, 0.5]], 0.24),
  // Shoulder into a blocking sled: it does not move.
  blocked: (h) => { leather(h, 0, 0.5, 1.7); scuff(h, 0.012, 0.1, 340, 0.4, { q: 1.4 }); leather(h, 0.115, 0.36, 1.9); strike(h, 0.115, [[517, 0.09, 0.2], [741, 0.06, 0.15]], 0.5); },
  // A binder swings open, and claps shut.
  sheetOpen: (h) => { scuff(h, 0, 0.085, 1100, 0.17, { to: 3000, attack: 0.03 }); buckle(h, 0.014, 0.1, 1); board(h, 0.082, 0.14); },
  sheetClose: (h) => { scuff(h, 0, 0.05, 2700, 0.14, { to: 900, attack: 0.014 }); board(h, 0.046, 0.28); },

  // Things that happened.
  // Filed: the drawer rolls in and the latch takes.
  save: (h) => { scuff(h, 0.03, 0.12, 520, 0.28, { to: 900, attack: 0.05, q: 1.1 }); board(h, 0.16, 0.3); buckle(h, 0.185, 0.16); },
  // The week turns over: the scoreboard clears, digit by digit, and settles.
  advance: (h) => {
    let s = 0;
    for (let i = 0; i < 7; i++) { relay(h, s, 0.17 + i * 0.012); s += 0.034 + i * 0.006 + rnd(0, 0.006); }
    relay(h, s + 0.03, 0.34);
    hum(h, s + 0.03, 0.34, 0.12);
    leather(h, s + 0.03, 0.34, 1.8);
  },
  // Pen across the contract, then a hand flat on the desk.
  sign: (h) => {
    chalk({ ...h, p: h.p * 0.72 }, 0, 0.09, 0.16, 1.5); chalk({ ...h, p: h.p * 0.72 }, 0.1, 0.06, 0.13, 0.7); chalk({ ...h, p: h.p * 0.72 }, 0.17, 0.14, 0.17, 1.4);
    board(h, 0.37, 0.4); leather(h, 0.37, 0.4, 1.4);
    brass(h, [Bb3, D4, F4], 0.42, 0.42, 0.3);
  },
  // The name plate comes off the locker and the door swings to.
  release: (h) => { buckle({ ...h, p: h.p * 0.8 }, 0, 0.15); scuff(h, 0.07, 0.16, 760, 0.18, { to: 300, attack: 0.05, q: 1.2 }); strike(h, 0.24, [[143, 0.2, 0.9], [387, 0.13, 0.35], [612, 0.09, 0.2]], 0.45, 0.86); },
  tradeYes: (h) => { leather(h, 0, 0.42, 1.2); leather({ ...h, p: h.p * 1.18 }, 0.085, 0.42, 1.2); board(h, 0.2, 0.42); brass(h, [F3, Bb3, F4], 0.22, 0.2, 0.26); brass(h, [Bb3, D4, Bb4], 0.4, 0.46, 0.32); },
  // The phone goes down on you.
  tradeNo: (h) => { strike(h, 0, [[231, 0.12, 0.9], [574, 0.07, 0.4], [1310, 0.03, 0.2]], 0.44, 0.9); relay(h, 0.055, 0.2); brass(h, [Eb4 / 2, Bb2], 0.15, 0.36, 0.26); },
  // Paper pushed back across the table.
  counter: (h) => { scuff(h, 0, 0.13, 2100, 0.2, { to: 3400, attack: 0.05, q: 0.7 }); board(h, 0.135, 0.26); chalk(h, 0.19, 0.05, 0.13); },
  // The card reaches the podium: the PA clears its throat.
  pickIn: (h) => { board(h, 0, 0.24); pa(h, [[698.5, 0.06], [587.3, 0.21], [932.3, 0.36]], 0.34, 0.6); },
  // Two helmets trade hooks.
  swap: (h) => { buckle(h, 0, 0.12, 1); scuff(h, 0.012, 0.07, 700, 0.18, { to: 1500, attack: 0.03 }); leather(h, 0.085, 0.4, 1.1); leather({ ...h, p: h.p * 0.84 }, 0.135, 0.34, 1.1); },
  // Break: one clap, everybody together.
  lockIn: (h) => { for (let i = 0; i < 3; i++) scuff(h, i * rnd(0.004, 0.009), 0.03, rnd(1000, 1700), 0.3, { q: 0.9 }); leather(h, 0.004, 0.4, 1.35); chalk(h, 0.06, 0.05, 0.12); },
  // The last arrow goes on the board and gets underlined.
  playSaved: (h) => { chalk(h, 0, 0.08, 0.19, 1.4); chalk(h, 0.11, 0.04, 0.16, 0.8); chalk(h, 0.17, 0.15, 0.2, 1.15); board(h, 0.345, 0.3); },
  // The wire: a burst of keys, then the desk's bell.
  news: (h) => { for (let i = 0, s = 0.2; i < 6; i++, s += rnd(0.03, 0.055)) relay({ ...h, p: h.p * rnd(0.95, 1.25) }, s, 0.13); pa(h, [[880, 0.52], [1174.7, 0.62]], 0.3, 0.5); },
  message: (h) => { relay(h, 0, 0.16); pa(h, [[784, 0.02]], 0.24, 0.3); },
  // Through the tunnel door and onto the concrete.
  enter: (h) => { buckle({ ...h, p: h.p * 0.6 }, 0, 0.16); strike(h, 0.07, [[104, 0.3, 0.8], [217, 0.16, 0.4]], 0.4, 0.8); cleat(h, 0.24, 0.26, 5); cleat(h, 0.42, 0.18, 5); },
  badge: (h) => { drum(h, 0, 0.2); drum(h, 0.09, 0.26); pa(h, [[466.2, 0.18], [587.3, 0.29], [698.5, 0.4], [932.3, 0.53]], 0.34, 0.8); },
  // The weight room: plates go on, one side then the other.
  upgrade: (h) => { [0, 0.13, 0.26].forEach((at, i) => { strike({ ...h, p: h.p * (1 + i * 0.12) }, at, [[486, 0.17, 0.5], [1127, 0.1, 0.35], [1893, 0.06, 0.2]], 0.34); leather(h, at, 0.3, 1.5); }); brass(h, [Bb3, F4], 0.4, 0.34, 0.26); },
  // Envelope, roll, and the band stands up.
  award: (h) => {
    scuff(h, 0, 0.1, 2300, 0.18, { to: 3800, attack: 0.03 });
    for (let i = 0; i < 9; i++) drum(h, 0.14 + i * 0.048, 0.07 + i * 0.018);
    bass(h, 0.6, 0.5);
    brass(h, [Bb3, D4, F4], 0.6, 0.22, 0.36); brass(h, [Bb3, Eb4, F4], 0.84, 0.18, 0.34); brass(h, [Bb2, Bb3, D4, Bb4], 1.04, 0.9, 0.44);
    drum(h, 1.04, 0.3);
  },
  // The whole band, for the one day that has earned it.
  title: (h) => {
    for (let i = 0; i < 12; i++) drum(h, i * 0.05, 0.06 + i * 0.016);
    const beat = 0.24, from = 0.64;
    ([[[F3, Bb3, D4], 0, 1], [[F3, Bb3, D4], 1, 0.5], [[F3, C4, Eb4], 1.5, 0.5], [[Bb3, D4, F4], 2, 1.6], [[Bb3, Eb4, C4 * 1.5], 4, 0.8], [[Bb2, F3, Bb3, D4, Bb4], 5, 5]] as const)
      .forEach(([notes, at, len]) => { brass(h, notes, from + at * beat, len * beat + 0.06, 0.48); drum(h, from + at * beat, 0.24); });
    [0, 2, 4, 5].forEach((b) => bass(h, from + b * beat, 0.5));
    scuff(h, from + 5 * beat, 1.1, 6200, 0.13, { type: "highpass", q: 0.5 });
    pa(h, [[932.3, from + 5.2 * beat], [1174.7, from + 5.7 * beat], [1396.9, from + 6.2 * beat]], 0.2, 1);
  },
  // Boxes packed, lights off, one switch at a time.
  fired: (h) => { [0, 0.3, 0.6].forEach((at) => relay({ ...h, p: h.p * 0.7 }, at, 0.3)); hum(h, 0, 0.6, 0.1); brass(h, [Bb2, F3, 277.18], 0.72, 1, 0.34); bass(h, 0.72, 0.4); },
};

export const GM_UI_NAMES = Object.keys(DESIGNS) as GmUi[];

/** Loudness per cue on the bus, set by rendering each one beside Zuno's own. */
const LEVEL: Partial<Record<GmUi, number>> = {};
const levelOf = (n: GmUi) => LEVEL[n] ?? 1;
/** Shortest gap between two plays of the same cue, in ms. The rest wait 70. */
const GAP: Partial<Record<GmUi, number>> = { hover: 45, step: 55, blocked: 260, save: 500, advance: 500, sign: 500, release: 400, tradeYes: 500, tradeNo: 500, pickIn: 300, news: 1500, message: 400, badge: 900, upgrade: 500, award: 1500, title: 4000, fired: 3000 };
/** How long a cue's voice stays connected, for the ones that ring on. */
const LONG: Partial<Record<GmUi, number>> = { title: 6000, award: 4500, fired: 4000 };
/** Cues that only say "you moved". They give way to anything that says what happened. */
const SOFT = new Set<GmUi>(["hover", "press", "confirm", "back", "tab", "pick", "sheetOpen", "sheetClose"]);
/** Played more than anything else, so these drift the most. */
const DRIFT = new Set<GmUi>([...SOFT, "toggleOn", "toggleOff", "step", "swap", "lockIn"]);

const lastAt = new Map<GmUi, number>();
let lastCue = -1e9;

/** Plays an interface cue. Silent when sound is off, muted or not unlocked yet. */
export function gmUi(name: GmUi, at = 0.5): void {
  const now = performance.now();
  if (now - (lastAt.get(name) ?? -1e9) < (GAP[name] ?? 70)) return;
  if (SOFT.has(name) && now - lastCue < 60) return;
  const drift = DRIFT.has(name) ? 0.07 : 0.02;
  const v = openSfxVoice(levelOf(name) * (DRIFT.has(name) ? rnd(0.86, 1.06) : 1), LONG[name] ?? 2500);
  if (!v) return;
  lastAt.set(name, now);
  lastCue = now;
  try {
    DESIGNS[name]({ ac: v.ac, out: v.out, t: v.ac.currentTime + 0.005, p: rnd(1 - drift, 1 + drift), at });
  } catch {
    /* sound is optional */
  }
}

/** Renders one cue into any audio context through the same master bus. For tests and tooling. */
export function renderGmUi(ac: BaseAudioContext, name: GmUi, gain = 1): void {
  const out = ac.createGain();
  out.gain.value = gain * levelOf(name);
  out.connect(createSfxBus(ac).input);
  DESIGNS[name]({ ac, out, t: 0.01, p: 1, at: 0.5 });
}

// ---------------------------------------------------------------------------
// Standing in for Zuno

/** A soundboard in a room inside Gridiron is also remapped to the building. */
const BOARD: Record<BoardId, GmUi> = {
  airhorn: "badge",
  drumroll: "advance",
  sadTrombone: "tradeNo",
  applause: "award",
  boing: "blocked",
  rimshot: "pickIn",
  win: "title",
  wrong: "blocked",
};

/** What each Zuno voice becomes in here. Anything not listed is a press. */
const FOR: Partial<Record<Sfx, GmUi>> = {
  hover: "hover", click: "press", back: "back", select: "pick", tick: "step", toggleOn: "toggleOn", toggleOff: "toggleOff",
  open: "sheetOpen", close: "sheetClose", dismiss: "sheetClose", slide: "tab", page: "tab", skip: "tab",
  navigate: "enter", welcome: "enter", achievement: "badge",
};
const TABS = ".gx-tabs button, .gx-sub button, [role=tab]";
const MAIN = ".gx-btn.is-main, .gx-act.is-main, .gp-go";
const CARD = ".gp-card-btn";

/** The cue for a Zuno voice, given the control it came from, or null to leave it alone. */
export function cueFor(name: Sfx, el?: Element): GmUi | null {
  if (name in BOARD) return BOARD[name as BoardId];
  // A chat message arriving uses Zuno's "open" with no control behind it, and so does a dialog. A dialog is on the page by then.
  if (name === "open" && !el && !document.querySelector("[role=dialog], dialog[open]")) return "message";
  if (el && (name === "click" || name === "select")) {
    if (el.matches(TABS)) return "tab";
    if (el.matches(CARD)) return "lockIn";
    if (el.matches(MAIN)) return "confirm";
  }
  return FOR[name] ?? "press";
}

export const gmUiSet: SfxSet = {
  hover: ".gx-tabs button, .gx-sub button, .gx-act, .gx-btn.is-main",
  play: (name, el) => {
    const cue = cueFor(name, el);
    if (!cue) return false;
    const s = cue === "step" ? (el as HTMLInputElement | undefined) : undefined;
    const lo = Number(s?.min || 0), hi = Number(s?.max || 100);
    gmUi(cue, s && hi > lo ? Math.max(0, Math.min(1, (Number(s.value) - lo) / (hi - lo))) : undefined);
    return true;
  },
};

const REFUSED = /^(Only (multi-year|players with|injured players)|There isn't enough salary|The franchise tag can only|You have already used the tag|He is (not injured|holding out|not available)|He's already on injured|A player on injured reserve cannot|Injured reserve requires)|roster is full\.|squad is full\.|would end his career\./;
/**
 * Roster moves answer with a sentence and nothing else, so the sentence says which cue fits.
 * Null for messages that have a cue of their own or need none.
 */
export function answerCue(message?: string): GmUi | null {
  if (!message) return null;
  if (REFUSED.test(message)) return "blocked";
  if (/^Released /.test(message)) return "release";
  if (/signed to the practice squad\.$|^Hired |is franchise-tagged /.test(message)) return "sign";
  if (/^Restructured |promoted to the active roster\.$|placed on injured reserve\.|will play through the /.test(message)) return "confirm";
  return null;
}

/** Scenes with a cue of their own. Trades, signings and picks sound when they happen; kickoff belongs to the stadium. */
const SCENES: Record<string, GmUi> = { title: "title", award: "award", hall: "award", ability: "badge", upgrade: "upgrade", hired: "sign", season: "enter", fired: "fired", "round-WC": "enter", "round-DIV": "enter", "round-CONF": "award", "round-BOWL": "title", crowned: "title" };
export const sceneCue = (id: string): GmUi | null => SCENES[id] ?? null;
