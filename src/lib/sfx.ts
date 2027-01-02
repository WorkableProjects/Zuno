import { getVolume, isMuted, perceptualGain, subscribeMuted } from "./audio";

/**
 * Game and menu sound effects, synthesized live with Web Audio: no files to
 * load. Everything runs through one bus with a compressor and a short room
 * reverb so the sounds sit together. They follow the music's mute toggle and
 * volume, and nothing here can throw into the app.
 */
export type Sfx =
  | "hover"
  | "click"
  | "slide"
  | "shuffle"
  | "dismiss"
  | "page"
  | "found"
  | "back"
  | "select"
  | "navigate"
  | "open"
  | "close"
  | "toggleOn"
  | "toggleOff"
  | "correct"
  | "wrong"
  | "reveal"
  | "turn"
  | "join"
  | "vote"
  | "tick"
  | "timeUp"
  | "win"
  | "pause"
  | "skip"
  | "welcome"
  | "wake"
  | "rest"
  | "arrive"
  | "boot"
  | "tag"
  | "needle"
  | "airhorn"
  | "drumroll"
  | "sadTrombone"
  | "applause"
  | "boing"
  | "rimshot"
  | "launch"
  | "launchBlackjack"
  | "launchDrawit"
  | "launchJeopardy"
  | "launchHeadbands"
  | "launchLiar"
  | "launchRpg"
  | "launchFeud"
  | "launchGridiron"
  | "launchTidewater"
  | "launchKithward"
  | "launchUpcycle"
  | "launchColdAisle"
  | "themeDark"
  | "themeLight"
  | "themeVice"
  | "themeOcean"
  | "themeZunoSpecial"
  | "themeAnthropical"
  | "trophy"
  | "trophySilver"
  | "trophyGold"
  | "trophyEcho"
  | "trophyTick"
  | "trophyHalf"
  | "levelUp"
  | "platinum"
  | "secret"
  | "god"
  | "equip"
  | "unequip";

interface Bus {
  ac: BaseAudioContext;
  input: GainNode;
}

let bus: Bus | null = null;

/** A short stereo room: decorrelated noise with an exponential tail, darkened toward the end. */
function roomImpulse(ac: BaseAudioContext, seconds = 0.45): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      // One-pole low-pass whose cutoff falls over the tail: highs die first, like a real room.
      const a = 0.9 - 0.7 * (1 - k);
      lp = lp * a + (Math.random() * 2 - 1) * (1 - a);
      d[i] = lp * Math.pow(1 - k, 3.2) * 2.2;
    }
  }
  return buf;
}

/** Soft saturation curve: keeps the master strictly below full scale. */
function softClipCurve(): Float32Array {
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * 1.15) * 0.92;
  return c;
}

/**
 * The shared master bus: a light compressor, a short low-wet room, a gentle
 * high shelf to take the fizz off, and a soft clipper as a safety net.
 */
export function createSfxBus(ac: BaseAudioContext): Bus {
  const input = ac.createGain();
  const tone = ac.createBiquadFilter();
  tone.type = "highshelf";
  tone.frequency.value = 7000;
  tone.gain.value = -2.5;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 14;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  const verb = ac.createConvolver();
  verb.buffer = roomImpulse(ac);
  const wet = ac.createGain();
  wet.gain.value = 0.13;
  const clip = ac.createWaveShaper();
  clip.curve = softClipCurve() as Float32Array<ArrayBuffer>;
  const master = ac.createGain();
  master.gain.value = 0.9;
  input.connect(tone);
  tone.connect(comp);
  tone.connect(verb);
  verb.connect(wet).connect(comp);
  comp.connect(clip).connect(master).connect(ac.destination);
  return { ac, input };
}

function getBus(): Bus | null {
  try {
    if (!bus) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      bus = createSfxBus(new AC());
    }
    const ac = bus.ac as AudioContext;
    if (ac.state === "suspended") void ac.resume().catch(() => undefined);
    return bus;
  } catch {
    return null;
  }
}

let noiseBuf: AudioBuffer | null = null;
let noiseFor: BaseAudioContext | null = null;
function noise(ac: BaseAudioContext): AudioBuffer {
  if (!noiseBuf || noiseFor !== ac) {
    noiseFor = ac;
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** `p` is the per-play pitch factor (random within 3% for interaction sounds, 1 for musical ones). */
type Ctx = { ac: BaseAudioContext; out: AudioNode; t: number; p: number };

function env(g: GainNode, t: number, peak: number, attack: number, release: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
}

interface FmOpts {
  /** Modulator frequency ratio: 2.76 is glassy, 1 is brassy, 3.9 to 4 is woody. */
  ratio?: number;
  /** Peak modulation depth in multiples of the carrier frequency. */
  index?: number;
  peak?: number;
  attack?: number;
  /** Carrier end frequency as a multiple of the start, for a pitch fall or rise. */
  glide?: number;
  /** Fraction of the length over which the modulation index dies away. */
  idx?: number;
}

/** The core voice: a sine carrier phase-modulated by a second sine whose depth decays. */
function fm(c: Ctx, f: number, at: number, len: number, o: FmOpts = {}) {
  const { ac, out, t, p } = c;
  const s = t + at;
  const fr = f * p;
  const car = ac.createOscillator();
  const mod = ac.createOscillator();
  const mg = ac.createGain();
  const g = ac.createGain();
  car.frequency.setValueAtTime(fr, s);
  if (o.glide) car.frequency.exponentialRampToValueAtTime(fr * o.glide, s + len);
  mod.frequency.setValueAtTime(fr * (o.ratio ?? 2.76), s);
  if (o.glide) mod.frequency.exponentialRampToValueAtTime(fr * (o.ratio ?? 2.76) * o.glide, s + len);
  mg.gain.setValueAtTime(Math.max(0.01, fr * (o.index ?? 1.5)), s);
  mg.gain.exponentialRampToValueAtTime(Math.max(0.01, fr * 0.02), s + len * (o.idx ?? 0.5));
  mod.connect(mg).connect(car.frequency);
  env(g, s, o.peak ?? 0.3, o.attack ?? 0.003, len);
  car.connect(g).connect(out);
  car.start(s);
  mod.start(s);
  car.stop(s + len + 0.05);
  mod.stop(s + len + 0.05);
}

/** Glass: a bright, inharmonic FM ping that fades quickly. */
const glass = (c: Ctx, f: number, at: number, len: number, peak = 0.25, index = 1.6) => fm(c, f, at, len, { ratio: 2.76, index, peak, idx: 0.45 });

/** Wood: a damped knock, an FM body with a small pitch fall and a clipped partial. */
const wood = (c: Ctx, f: number, at: number, len: number, peak = 0.4) =>
  fm(c, f, at, len, { ratio: 3.93, index: 0.9, peak, glide: 0.78, idx: 0.25, attack: 0.002 });

/** Marimba-like mallet: round, with a woody overtone that is gone almost at once. */
const mallet = (c: Ctx, f: number, at: number, len: number, peak = 0.3) =>
  fm(c, f, at, len, { ratio: 4, index: 0.7, peak, idx: 0.12, attack: 0.002 });

/**
 * Zuno's home voice, "touch": a round sine that lands from slightly above its pitch, like a fingertip on still water, with an
 * octave that is gone at once and a breath of air on top. Every menu sound is one, two or three of these.
 */
function touch(c: Ctx, f: number, at: number, len: number, peak = 0.3, air = 0.25) {
  const { ac, out, t, p } = c;
  const s = t + at, fr = f * p;
  ([[1, 1, 1], [2.003, 0.22, 0.34], [3.01, 0.05, 0.16]] as const).forEach(([mult, level, life]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(fr * mult * 1.045, s);
    o.frequency.exponentialRampToValueAtTime(fr * mult, s + 0.018);
    env(g, s, peak * level, 0.005, len * life);
    o.connect(g).connect(out);
    o.start(s);
    o.stop(s + len * life + 0.06);
  });
  if (air > 0) nz(c, at, 0.018, 5200, 3000, peak * air * 0.5, 0.8, "bandpass", 0.003);
}
/** The weight under a touch: a short soft thud, felt more than heard. */
const felt = (c: Ctx, at: number, peak = 0.3, from = 170) => sub(c, from, from * 0.55, at, 0.07, peak);

/** Filtered noise: transient ticks when short, swishes and risers when long. */
function nz(c: Ctx, at: number, len: number, f0: number, f1: number, peak = 0.2, q = 1, type: BiquadFilterType = "bandpass", attack = 0.002) {
  const { ac, out, t, p } = c;
  const s = t + at;
  const src = ac.createBufferSource();
  src.buffer = noise(ac);
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f0 * p, s);
  fl.frequency.exponentialRampToValueAtTime(f1 * p, s + attack + len);
  const g = ac.createGain();
  env(g, s, peak, attack, len);
  src.connect(fl).connect(g).connect(out);
  src.start(s, Math.random() * 0.5);
  src.stop(s + attack + len + 0.05);
}

/** A sine body that falls in pitch: kicks, booms and sub drops. */
function sub(c: Ctx, from: number, to: number, at: number, len: number, peak = 0.5) {
  const { ac, out, t } = c;
  const s = t + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(from, s);
  o.frequency.exponentialRampToValueAtTime(to, s + len * 0.8);
  env(g, s, peak, 0.004, len);
  o.connect(g).connect(out);
  o.start(s);
  o.stop(s + len + 0.05);
}

/** A soft sustained chord tone: three detuned oscillators through a blooming low-pass. */
function pad(c: Ctx, f: number, at: number, len: number, peak = 0.12, attack = 0.08) {
  const { ac, out, t } = c;
  const s = t + at;
  const lp = ac.createBiquadFilter();
  const g = ac.createGain();
  lp.type = "lowpass";
  lp.Q.value = 0.7;
  lp.frequency.setValueAtTime(f * 2, s);
  lp.frequency.exponentialRampToValueAtTime(f * 5, s + attack + 0.1);
  lp.frequency.exponentialRampToValueAtTime(f * 2.2, s + len);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), s + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, s + len);
  ([[-8, "triangle"], [0, "sine"], [8, "triangle"]] as const).forEach(([d, type]) => {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = d;
    o.connect(lp);
    o.start(s);
    o.stop(s + len + 0.05);
  });
  lp.connect(g).connect(out);
}

/** An FM brass voice: unison modulator whose depth swells then settles, with vibrato. */
function horn(c: Ctx, f: number, at: number, len: number, peak = 0.2, o: { bend?: number; vibrato?: number; index?: number; swell?: number } = {}) {
  const { ac, out, t } = c;
  const s = t + at;
  const index = o.index ?? 2.4;
  const g = ac.createGain();
  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.frequency.value = 5.2;
  lfoGain.gain.setValueAtTime(0, s);
  lfoGain.gain.linearRampToValueAtTime(o.vibrato ?? 6, s + len * 0.7);
  lfo.connect(lfoGain);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), s + 0.035);
  g.gain.setValueAtTime(Math.max(peak, 0.0002), s + Math.max(0.04, len - 0.1));
  g.gain.exponentialRampToValueAtTime(0.0001, s + len);
  [-6, 6].forEach((d) => {
    const car = ac.createOscillator();
    const mod = ac.createOscillator();
    const mg = ac.createGain();
    car.frequency.setValueAtTime(f, s);
    mod.frequency.setValueAtTime(f, s);
    if (o.bend) {
      car.frequency.exponentialRampToValueAtTime(f * o.bend, s + len);
      mod.frequency.exponentialRampToValueAtTime(f * o.bend, s + len);
    }
    car.detune.value = d;
    mod.detune.value = d;
    lfoGain.connect(car.detune);
    mg.gain.setValueAtTime(f * 0.3, s);
    mg.gain.exponentialRampToValueAtTime(f * index, s + (o.swell ?? 0.07));
    mg.gain.exponentialRampToValueAtTime(f * index * 0.45, s + len);
    mod.connect(mg).connect(car.frequency);
    car.connect(g);
    car.start(s);
    mod.start(s);
    car.stop(s + len + 0.05);
    mod.stop(s + len + 0.05);
  });
  g.connect(out);
  lfo.start(s);
  lfo.stop(s + len + 0.05);
}

/**
 * Palette: everything musical lives in D major (D, E, F#, A, B), so cues and
 * stingers sit together as one family.
 */
const N = (semis: number) => 440 * Math.pow(2, semis / 12);
const D3 = N(-19), A3 = N(-12), D4 = N(-7), Fs4 = N(-3), A4 = N(0);
const D5 = N(5), E5 = N(7), Fs5 = N(9), A5 = N(12), B5 = N(14), D6 = N(17), Fs6 = N(21), A6 = N(24);

/**
 * The family of the trophies: the same phrase, and more of it the rarer the metal. Bronze is its first two notes and a tap of metal,
 * silver three with a ring to it, gold all of it with a shimmer and a low note under.
 */
function trophyPhrase(c: Ctx, metal: "bronze" | "silver" | "gold") {
  const n = metal === "bronze" ? 2 : metal === "silver" ? 3 : 4, at = 0.1;
  nz(c, 0, 0.1, 900, 4200, 0.05, 0.7, "bandpass", 0.08);
  felt(c, at, 0.3, metal === "gold" ? 120 : 160);
  // The metal itself, struck softly.
  ([[1187, 0.05], [1973, 0.03], [2741, 0.018]] as const).slice(0, n - 1).forEach(([f, p], i) => fm(c, f, at, 0.35 + n * 0.16 - i * 0.08, { ratio: 1.41, index: 1.2, peak: p, idx: 0.6 }));
  [A5, D6, Fs6, A6].slice(0, n).forEach((f, i) => { const last = i === n - 1; touch(c, f, at + i * 0.1, last ? 0.6 + n * 0.22 : 0.5, 0.24 - i * 0.02, 0.2); });
  if (metal !== "bronze") { glass(c, A6, at + (n - 1) * 0.1 + 0.02, 0.9, 0.05, 1.6); [D4, A4].forEach((f) => pad(c, f, at, 1 + n * 0.12, 0.05, 0.06)); }
  if (metal === "gold") { sub(c, 110, 55, at + 0.3, 0.7, 0.36); pad(c, D3, at + 0.28, 1.5, 0.07, 0.08); nz(c, at + 0.3, 1.1, 7000, 10500, 0.03, 0.6, "bandpass", 0.05); }
}

const DESIGNS: Record<Sfx, (c: Ctx) => void> = {
  // The home palette. One voice (touch) in D major pentatonic, so any two in a row agree. Moving is quiet and high, deciding is
  // lower and has weight, going back falls. Up means in or on, down means out or off.
  /** Focus lands on something. The pitch climbs along a row of tiles (see NOTES). */
  hover: (c) => {
    touch(c, A5, 0, 0.09, 0.2, 0.35);
  },
  click: (c) => {
    felt(c, 0, 0.34);
    touch(c, D5, 0, 0.11, 0.3);
  },
  /** One step along a carousel: a breath, then a touch. */
  slide: (c) => {
    nz(c, 0, 0.09, 700, 2400, 0.06, 0.8, "bandpass", 0.045);
    touch(c, Fs5, 0.05, 0.1, 0.2);
  },
  /** Surprise me: four quick touches that settle on the root. */
  shuffle: (c) => {
    [A5, E5, Fs5].forEach((f, i) => touch(c, f, i * 0.05, 0.07, 0.2));
    touch(c, D6, 0.16, 0.22, 0.26);
  },
  dismiss: (c) => {
    touch(c, A5, 0, 0.08, 0.2);
    touch(c, D5, 0.05, 0.13, 0.22);
  },
  page: (c) => {
    nz(c, 0, 0.07, 1600, 3800, 0.05, 0.7, "bandpass", 0.02);
    touch(c, E5, 0.03, 0.09, 0.2);
  },
  found: (c) => {
    touch(c, E5, 0, 0.08, 0.2);
    touch(c, B5, 0.055, 0.16, 0.2);
  },
  back: (c) => {
    felt(c, 0, 0.26, 150);
    touch(c, A4, 0, 0.09, 0.26);
    touch(c, D4, 0.05, 0.14, 0.26, 0);
  },
  /** Yes: a rising fifth that stays open. */
  select: (c) => {
    felt(c, 0, 0.3);
    touch(c, D5, 0, 0.12, 0.26);
    touch(c, A5, 0.06, 0.3, 0.26);
    touch(c, D6, 0.075, 0.34, 0.07, 0);
  },
  /** A screen moves past: air from the low middle, landing softly. */
  navigate: (c) => {
    nz(c, 0, 0.15, 320, 1700, 0.09, 0.7, "bandpass", 0.08);
    touch(c, D5, 0.09, 0.16, 0.18, 0);
    sub(c, 120, 70, 0.08, 0.12, 0.2);
  },
  open: (c) => {
    nz(c, 0, 0.12, 500, 2200, 0.05, 0.7, "bandpass", 0.07);
    touch(c, D5, 0, 0.1, 0.22);
    touch(c, Fs5, 0.05, 0.22, 0.22);
  },
  close: (c) => {
    touch(c, Fs5, 0, 0.09, 0.22);
    touch(c, D5, 0.05, 0.17, 0.22);
  },
  toggleOn: (c) => {
    felt(c, 0, 0.24);
    touch(c, E5, 0, 0.06, 0.24);
    touch(c, A5, 0.045, 0.14, 0.24);
  },
  toggleOff: (c) => {
    felt(c, 0, 0.24);
    touch(c, A5, 0, 0.06, 0.2);
    touch(c, E5, 0.045, 0.14, 0.22);
  },
  /** A needle finds its groove: a soft tick, then a little dust. */
  needle: (c) => {
    wood(c, 420, 0, 0.04, 0.16);
    [0.05, 0.09, 0.16, 0.21, 0.31, 0.42].forEach((at, i) => nz(c, at, 0.006, 5200 - i * 300, 3000, 0.05 - i * 0.005, 1.4, "bandpass", 0.001));
    nz(c, 0.02, 0.4, 2600, 1800, 0.012, 0.5, "bandpass", 0.05);
  },
  /** The control center rises over whatever is running: a low swell and an open chord, far away. */
  wake: (c) => {
    nz(c, 0, 0.3, 200, 1500, 0.09, 0.7, "bandpass", 0.18);
    sub(c, 74, 110, 0, 0.34, 0.26);
    [D4, A4].forEach((f) => pad(c, f, 0.02, 0.7, 0.07, 0.12));
    touch(c, D5, 0.1, 0.3, 0.2);
    touch(c, A5, 0.16, 0.42, 0.16);
  },
  /** The opening. Two breaths come in from both sides, the halves lock at 0.9 s (LOCK_S in ZunoField), and the light rings out. */
  boot: (c) => bootSound(c, 2.62, 0),
  /** The Zuno tag: the last two seconds of the startup. A platinum ends with it, and a room that is full. */
  tag: (c) => bootSound(c, 2.9, 0),
  /** Home again: a breath, and the row of tiles dealt out as a quick run up the scale. */
  arrive: (c) => {
    nz(c, 0, 0.42, 260, 2600, 0.07, 0.7, "bandpass", 0.3);
    [D5, E5, Fs5, A5, B5, D6].forEach((f, i) => touch(c, f, 0.1 + i * 0.062, 0.14 + i * 0.03, 0.075 + i * 0.012, 0.3));
    touch(c, A4, 0.52, 0.5, 0.14, 0);
    pad(c, D4, 0.3, 0.9, 0.05, 0.15);
  },
  /** And sinks away again. */
  rest: (c) => {
    nz(c, 0, 0.18, 1300, 260, 0.08, 0.7, "bandpass", 0.03);
    touch(c, A5, 0, 0.12, 0.18);
    touch(c, D5, 0.06, 0.24, 0.2);
    sub(c, 105, 60, 0.05, 0.2, 0.2);
  },

  // Game cues: richer, still in D major.
  correct: (c) => {
    [D5, Fs5, A5, D6].forEach((f, i) => glass(c, f, i * 0.065, 0.85, 0.22, 1.5));
    mallet(c, D3, 0, 0.35, 0.3);
    glass(c, Fs6, 0.26, 0.9, 0.1, 1.2);
    nz(c, 0.2, 0.5, 7000, 10000, 0.03, 0.6, "bandpass", 0.1);
  },
  wrong: (c) => {
    // Two dull, slightly dissonant knocks: a muffled "no".
    [0, 0.15].forEach((at, i) => {
      fm(c, 150 - i * 12, at, 0.3, { ratio: 1.41, index: 2.2, peak: 0.42, glide: 0.8, idx: 0.5 });
      fm(c, 111 - i * 9, at, 0.3, { ratio: 1.5, index: 1.6, peak: 0.3, glide: 0.8, idx: 0.5 });
      nz(c, at, 0.05, 900, 350, 0.12, 0.8, "lowpass");
    });
    sub(c, 90, 45, 0.15, 0.4, 0.35);
  },
  reveal: (c) => {
    nz(c, 0, 0.5, 400, 7000, 0.12, 0.8, "bandpass", 0.42);
    fm(c, A3, 0, 0.55, { ratio: 2, index: 0.4, peak: 0.12, glide: 2, attack: 0.4, idx: 0.9 });
    sub(c, 100, 36, 0.5, 0.55, 0.5);
    [D5, A5, Fs6].forEach((f, i) => glass(c, f, 0.5 + i * 0.03, 1.3, 0.2, 1.8));
    nz(c, 0.5, 0.35, 5000, 9000, 0.05, 0.7, "highpass", 0.005);
  },
  turn: (c) => {
    mallet(c, A5, 0, 0.45, 0.26);
    glass(c, D6, 0.1, 0.65, 0.2, 1.1);
    glass(c, A6, 0.1, 0.5, 0.06, 0.8);
  },
  join: (c) => {
    mallet(c, Fs5, 0, 0.25, 0.28);
    glass(c, B5, 0.075, 0.4, 0.2, 1.1);
    glass(c, Fs6, 0.075, 0.3, 0.06, 0.8);
  },
  vote: (c) => {
    wood(c, 820, 0, 0.05, 0.32);
    glass(c, E5 * 2, 0.012, 0.15, 0.17, 1.2);
    nz(c, 0, 0.01, 4200, 3000, 0.07, 3);
  },
  tick: (c) => {
    wood(c, 1450, 0, 0.032, 0.3);
    nz(c, 0, 0.007, 6500, 4500, 0.1, 3, "highpass");
  },
  timeUp: (c) => {
    [0, 0.17, 0.34].forEach((at) => {
      fm(c, A4, at, 0.22, { ratio: 1.5, index: 2.5, peak: 0.26, idx: 0.5 });
      fm(c, A4 * 2.003, at, 0.2, { ratio: 2.76, index: 1.5, peak: 0.1 });
    });
    sub(c, 120, 40, 0.34, 0.65, 0.5);
    fm(c, D3, 0.34, 0.7, { ratio: 1, index: 1.2, peak: 0.2, glide: 0.9 });
  },
  win: (c) => {
    // Stinger: a quick rising D major arpeggio into a full, warm landing.
    nz(c, 0, 0.3, 500, 6000, 0.07, 0.8, "bandpass", 0.25);
    [D5, Fs5, A5, D6].forEach((f, i) => glass(c, f, i * 0.075, 0.5, 0.2, 1.4));
    const land = 0.33;
    sub(c, 140, 48, land, 0.5, 0.5);
    [D3, A3, D4, Fs4].forEach((f) => pad(c, f, land, 1.5, 0.1, 0.03));
    [D5, A5, D6, Fs6].forEach((f, i) => glass(c, f, land + i * 0.035, 1.4, 0.19, 1.6));
    glass(c, A6, land + 0.2, 1.2, 0.08, 1.2);
    nz(c, land, 0.8, 7500, 11000, 0.035, 0.6, "bandpass", 0.05);
  },
  pause: (c) => {
    mallet(c, A5, 0, 0.16, 0.24);
    mallet(c, D5, 0.09, 0.3, 0.24);
  },
  skip: (c) => {
    nz(c, 0, 0.14, 3800, 600, 0.12, 1, "bandpass", 0.015);
    glass(c, 1480, 0, 0.05, 0.09, 1);
    wood(c, 700, 0.07, 0.04, 0.12);
  },
  /** You are in. A breath gathers, the door opens on D major ninth, and four touches walk up to the top of it. */
  welcome: (c) => {
    nz(c, 0, 0.5, 180, 2600, 0.1, 0.6, "bandpass", 0.42);
    sub(c, 55, 73.4, 0, 0.6, 0.3);
    const land = 0.46;
    sub(c, 110, 73.4, land, 0.9, 0.4);
    [D3, A3, Fs4, E5 / 2].forEach((f, i) => pad(c, f, land - 0.06 + i * 0.02, 2.6, 0.1, 0.16));
    [D5, Fs5, A5, E5 * 2].forEach((f, i) => touch(c, f, land + 0.02 + i * 0.11, 1.1 + i * 0.12, 0.2 - i * 0.025, 0.15));
    nz(c, land, 1.3, 7000, 9500, 0.018, 0.6, "bandpass", 0.2);
  },

  // Soundboard: bigger, funnier, still built from the same parts.
  airhorn: (c) => {
    [D3, D3 * 1.5, D4 * 1.26].forEach((f) => horn(c, f, 0, 0.95, 0.15, { vibrato: 3, index: 3, swell: 0.03, bend: 0.97 }));
    horn(c, D4, 0, 0.95, 0.06, { vibrato: 3, index: 2 });
    nz(c, 0, 0.12, 2500, 900, 0.16, 0.8, "bandpass", 0.008);
    sub(c, 180, 100, 0, 0.3, 0.25);
  },
  drumroll: (c) => {
    // Snare-like bursts with a woody body, accelerating and swelling into a crash.
    for (let i = 0; i < 20; i++) {
      const at = i * 0.054 - i * i * 0.0006;
      const lvl = 0.07 + i * 0.011;
      nz(c, at, 0.05, 2600, 1500, lvl, 1.6);
      nz(c, at, 0.03, 6000, 4000, lvl * 0.5, 1, "highpass");
      wood(c, 210, at, 0.05, lvl * 0.7);
    }
    sub(c, 120, 45, 1.0, 0.5, 0.5);
    nz(c, 1.0, 0.9, 8000, 4500, 0.16, 0.6, "highpass", 0.004);
    glass(c, D5, 1.0, 0.8, 0.1, 1.5);
  },
  sadTrombone: (c) => {
    ([[-14, 0, 0.42], [-15, 0.46, 0.42], [-16, 0.92, 0.42]] as const).forEach(([semi, at, len]) =>
      horn(c, N(semi), at, len, 0.24, { vibrato: 2, index: 1.6, swell: 0.08 }),
    );
    horn(c, N(-17), 1.38, 1.3, 0.26, { bend: 0.84, vibrato: 14, index: 1.6, swell: 0.1 });
  },
  applause: (c) => {
    nz(c, 0, 1.8, 1800, 2600, 0.07, 0.4, "bandpass", 0.35);
    for (let i = 0; i < 70; i++) {
      const at = Math.random() * 1.75;
      const f = 900 + Math.random() * 2200;
      const swell = Math.sin((Math.min(at, 1.75) / 1.75) * Math.PI);
      nz(c, at, 0.018 + Math.random() * 0.03, f * 1.4, f, (0.05 + Math.random() * 0.09) * (0.4 + swell), 1.8 + Math.random() * 2);
    }
  },
  boing: (c) => {
    fm(c, 150, 0, 0.55, { ratio: 1, index: 0.5, peak: 0.34, glide: 3, idx: 0.9, attack: 0.004 });
    // Wobble: a second voice sweeps up and settles to give the spring its flutter.
    fm(c, 450, 0.12, 0.5, { ratio: 2.01, index: 2, peak: 0.2, glide: 0.4, idx: 0.7 });
    glass(c, 1320, 0.02, 0.4, 0.07, 2);
  },
  rimshot: (c) => {
    // Ba-dum: two toms, then a crash on the tss.
    wood(c, 230, 0, 0.12, 0.45);
    nz(c, 0, 0.08, 3200, 2000, 0.2, 1.4);
    wood(c, 150, 0.16, 0.14, 0.45);
    nz(c, 0.16, 0.08, 3200, 2000, 0.2, 1.4);
    nz(c, 0.4, 0.9, 8000, 5500, 0.17, 0.6, "highpass", 0.004);
    nz(c, 0.4, 0.12, 3600, 2200, 0.25, 1.2);
    sub(c, 100, 45, 0.4, 0.3, 0.35);
  },
  launch: (c) => {
    // Stinger: whoosh and a rising tone land on a D major impact at 0.45 s, when the wipe covers the screen.
    const land = 0.45;
    nz(c, 0, land, 250, 7000, 0.3, 0.9, "bandpass", 0.2);
    fm(c, D3, 0, land, { ratio: 2, index: 0.8, peak: 0.16, glide: 4, attack: 0.38, idx: 1 });
    sub(c, 150, 36, land, 0.6, 0.6);
    [D3, A3, D4, Fs4].forEach((f) => pad(c, f, land, 1.0, 0.1, 0.02));
    [D5, A5, D6].forEach((f, i) => glass(c, f, land + i * 0.04, 1.0, 0.18, 1.8));
    nz(c, land, 0.7, 6500, 1200, 0.2, 0.6, "bandpass", 0.005);
  },
  // Per-game launch stingers: each lands around 0.45-0.55 s, when its button effect peaks.
  launchBlackjack: (c) => {
    // Formal: a card slid off the deck, two chips set down, then a warm, quiet major-seventh chord.
    nz(c, 0, 0.16, 5200, 2600, 0.12, 0.9, "bandpass", 0.02);
    wood(c, 2100, 0.22, 0.05, 0.22);
    wood(c, 2350, 0.3, 0.05, 0.18);
    [D3, A3, Fs4, N(4) /* C#5 */].forEach((f, i) => pad(c, f, 0.42 + i * 0.03, 1.3, 0.07, 0.12));
    mallet(c, A5, 0.48, 0.9, 0.08);
  },
  launchDrawit: (c) => {
    // Friendly: two quick marker scribbles, a springy pop, and a bouncy mallet run up the scale.
    nz(c, 0, 0.09, 1800, 3600, 0.1, 3, "bandpass", 0.01);
    nz(c, 0.1, 0.09, 2400, 1500, 0.1, 3, "bandpass", 0.01);
    fm(c, 300, 0.22, 0.25, { ratio: 1, index: 0.6, peak: 0.22, glide: 2.4, idx: 0.8 });
    [D5, E5, Fs5, A5, D6].forEach((f, i) => mallet(c, f, 0.3 + i * 0.055, 0.35, 0.22));
  },
  launchJeopardy: (c) => {
    // Game show: a riser into a bright brass fanfare.
    nz(c, 0, 0.4, 400, 5000, 0.12, 0.8, "bandpass", 0.35);
    horn(c, A4, 0.4, 0.14, 0.14, { index: 2.6 });
    [D4, Fs4, A4, D5].forEach((f) => horn(c, f, 0.55, 0.7, 0.09, { vibrato: 4, index: 2.4 }));
    sub(c, 140, 45, 0.55, 0.5, 0.45);
  },
  launchHeadbands: (c) => {
    // Silly: a rising slide whistle and a cheeky two-note boop.
    fm(c, 420, 0, 0.42, { ratio: 1, index: 0.2, peak: 0.16, glide: 2.6, idx: 1, attack: 0.05 });
    glass(c, Fs5, 0.45, 0.25, 0.2, 1);
    glass(c, A5, 0.55, 0.45, 0.22, 1);
    sub(c, 220, 90, 0.45, 0.2, 0.3);
  },
  launchLiar: (c) => {
    // Suspicious: a low heartbeat, then a dissonant tritone sting with a dark tail.
    sub(c, 90, 45, 0, 0.18, 0.5);
    sub(c, 90, 45, 0.2, 0.18, 0.4);
    [D3, N(-13) /* G#3 */, D4].forEach((f) => pad(c, f, 0.42, 1.1, 0.08, 0.02));
    fm(c, N(-1), 0.42, 0.9, { ratio: 3.5, index: 2.2, peak: 0.09, glide: 0.94, idx: 0.6 });
    nz(c, 0.42, 0.8, 900, 300, 0.12, 0.7, "bandpass", 0.01);
  },
  launchRpg: (c) => {
    // Rock, paper... three fist-pump thumps, then a slam with a coin glint.
    [0, 0.14, 0.28].forEach((at, i) => { wood(c, 180 - i * 15, at, 0.1, 0.4); sub(c, 120, 60, at, 0.12, 0.3); });
    sub(c, 160, 40, 0.45, 0.5, 0.6);
    nz(c, 0.45, 0.25, 3000, 900, 0.2, 0.8, "bandpass", 0.003);
    glass(c, D6, 0.5, 0.6, 0.14, 2.2);
    glass(c, A6, 0.56, 0.5, 0.1, 2.2);
  },
  launchGridiron: (c) => {
    // Ready, hike: a referee's whistle trill, the snap, a boot on the ball, and the stadium rising.
    for (let i = 0; i < 5; i++) nz(c, i * 0.045, 0.05, 3100, 3000, 0.09, 28, "bandpass", 0.004);
    wood(c, 150, 0.28, 0.08, 0.45);
    sub(c, 130, 55, 0.28, 0.14, 0.35);
    sub(c, 190, 45, 0.48, 0.3, 0.65);
    nz(c, 0.48, 0.12, 2400, 700, 0.18, 1, "bandpass", 0.002);
    nz(c, 0.5, 0.9, 900, 1400, 0.1, 0.6, "bandpass", 0.18);
    glass(c, A5, 0.56, 0.5, 0.12, 1.4);
  },
  launchTidewater: (c) => {
    // The cast: a reel whirs out, the line whips, the bobber plops in and the water rings.
    for (let i = 0; i < 9; i++) nz(c, i * 0.03, 0.03, 2600 - i * 120, 2000, 0.05, 20, "bandpass", 0.003);
    nz(c, 0.3, 0.12, 4200, 1200, 0.12, 1, "highpass", 0.002);
    sub(c, 320, 120, 0.5, 0.12, 0.3);
    nz(c, 0.5, 0.25, 700, 300, 0.12, 2, "lowpass", 0.01);
    glass(c, A5, 0.58, 0.5, 0.12, 1.2);
    glass(c, D6, 0.7, 0.4, 0.1, 1.2);
  },
  launchKithward: (c) => {
    // Relighting a Waystone: a match strike, a soft flame catching, then a warm rising triad like runes waking.
    nz(c, 0, 0.06, 3800, 2400, 0.1, 2, "highpass", 0.001);
    nz(c, 0.06, 0.32, 900, 400, 0.08, 1, "bandpass", 0.04);
    sub(c, 110, 160, 0.4, 0.08, 0.32);
    glass(c, D5, 0.36, 0.6, 0.16, 1.2);
    glass(c, Fs5, 0.48, 0.6, 0.14, 1.2);
    glass(c, A5, 0.6, 0.8, 0.14, 1.4);
  },
  launchUpcycle: (c) => {
    // Bolted on: three clicks of a ratchet, a clang, and the chain hauling it up.
    [0.02, 0.14, 0.26].forEach((at, i) => wood(c, 900 + i * 160, at, 0.05, 0.3));
    sub(c, 170, 48, 0.46, 0.4, 0.6);
    fm(c, 392, 0.46, 0.9, { ratio: 3.53, index: 2.6, peak: 0.16, idx: 0.5 });
    fm(c, 587, 0.47, 0.7, { ratio: 2.41, index: 2, peak: 0.1, idx: 0.4 });
    for (let i = 0; i < 6; i++) nz(c, 0.72 + i * 0.05, 0.03, 2400 + i * 200, 1800, 0.07, 8, "bandpass", 0.002);
  },
  launchColdAisle: (c) => {
    // Rack latch, PSU relay click, fan spin-up and a clean D-major boot beep.
    wood(c, 1180, 0.02, 0.03, 0.28);
    wood(c, 1620, 0.11, 0.025, 0.22);
    nz(c, 0.14, 0.42, 420, 1650, 0.07, 1.4, "bandpass", 0.12);
    sub(c, 95, 73.4, 0.44, 0.38, 0.34);
    touch(c, D5, 0.46, 0.22, 0.2, 0.1);
    glass(c, A5, 0.56, 0.55, 0.16, 1.2);
  },
  launchFeud: (c) => {
    // Survey says: two bright bells and a short crowd cheer.
    glass(c, A5, 0.1, 0.5, 0.28, 1.2);
    glass(c, D6, 0.32, 0.8, 0.3, 1.2);
    for (let i = 0; i < 14; i++) nz(c, 0.32 + i * 0.03, 0.08, 1800 + (i % 4) * 500, 1200, 0.07, 2, "bandpass", 0.01);
    nz(c, 0.32, 0.7, 2500, 1600, 0.08, 0.5, "bandpass", 0.1);
  },
  // Theme switches: one short signature cue per preset.
  themeDark: (c) => {
    // A soft descending pair, lights dimming.
    glass(c, A5, 0, 0.5, 0.14, 1);
    glass(c, D5, 0.09, 0.7, 0.12, 1);
  },
  themeLight: (c) => {
    // A bright rising pair, lights on.
    glass(c, D5, 0, 0.4, 0.14, 1);
    glass(c, A5, 0.08, 0.6, 0.14, 1.4);
  },
  themeVice: (c) => {
    // Neon buzz into a synth stab.
    nz(c, 0, 0.12, 120, 120, 0.06, 6, "bandpass", 0.002);
    fm(c, D4, 0.1, 0.4, { ratio: 2, index: 1.6, peak: 0.12, glide: 1, idx: 0.6 });
    fm(c, Fs4, 0.1, 0.4, { ratio: 2, index: 1.6, peak: 0.08, glide: 1, idx: 0.6 });
  },
  themeOcean: (c) => {
    // A wave washing in and out, with two droplets.
    nz(c, 0, 0.9, 300, 1400, 0.14, 0.6, "lowpass", 0.35);
    glass(c, Fs5, 0.25, 0.35, 0.1, 2.4);
    glass(c, D6, 0.4, 0.4, 0.08, 2.4);
  },
  themeZunoSpecial: (c) => {
    // The Zuno flourish: a quick major arpeggio into a shimmering chord.
    [D5, Fs5, A5, D6].forEach((f, i) => mallet(c, f, i * 0.06, 0.4, 0.16));
    [D4, Fs4, A4].forEach((f) => pad(c, f, 0.24, 0.9, 0.06, 0.05));
    glass(c, A6, 0.26, 0.8, 0.08, 1.8);
  },
  themeAnthropical: (c) => {
    // Warm wood and a leafy brush.
    wood(c, 520, 0, 0.12, 0.25);
    wood(c, 780, 0.08, 0.12, 0.2);
    nz(c, 0.05, 0.3, 4000, 2500, 0.05, 1, "bandpass", 0.05);
  },
  /** A trophy: a struck cup, small and bright, with the fifth ringing after it. */
  trophy: (c) => trophyPhrase(c, "bronze"),
  trophySilver: (c) => trophyPhrase(c, "silver"),
  trophyGold: (c) => trophyPhrase(c, "gold"),
  /** What comes after a very hard one: the last note again, in glass, farther and farther away. */
  trophyEcho: (c) => [0, 0.22, 0.46, 0.74].forEach((at, i) => { glass(c, A6, at, 1.5, 0.12 / (i + 1), 1.3); glass(c, D6, at + 0.05, 1.2, 0.06 / (i + 1), 1); }),
  /** A trophy that is followed moved forward, or reached half way. */
  trophyTick: (c) => { touch(c, D6, 0, 0.08, 0.16, 0.3); },
  trophyHalf: (c) => { fm(c, A4, 0, 0.34, { ratio: 1, index: 0.25, peak: 0.12, glide: 1.5, attack: 0.05, idx: 1 }); touch(c, E5, 0.3, 0.5, 0.18, 0.2); },
  /** A new level: a short climb and a horn. */
  levelUp: (c) => {
    [D4, Fs4, A4, D5].forEach((f, i) => mallet(c, f, i * 0.075, 0.4, 0.24));
    [D4, A4, D5].forEach((f) => horn(c, f, 0.32, 0.8, 0.075, { vibrato: 4, index: 2.2 }));
    sub(c, 120, 55, 0.32, 0.4, 0.4);
    glass(c, D6, 0.36, 1.1, 0.12, 1.4);
  },
  /** The platinum: a long rise, a held breath, and the whole chord of the welcome, an octave wider. */
  platinum: (c) => {
    nz(c, 0, 0.95, 200, 6500, 0.13, 0.7, "bandpass", 0.85);
    fm(c, D3, 0, 0.95, { ratio: 2, index: 0.5, peak: 0.1, glide: 4, attack: 0.85, idx: 1 });
    [D5, E5, Fs5, A5, B5].forEach((f, i) => touch(c, f, 0.2 + i * 0.13, 0.2, 0.1 + i * 0.02, 0));
    const land = 1.02;
    sub(c, 120, 36.7, land, 1.3, 0.55);
    [D3 / 2, D3, A3, D4, Fs4, E5].forEach((f, i) => pad(c, f, land - 0.03 + i * 0.015, 3, 0.085, 0.05));
    [D5, A5, D6, Fs6, A6].forEach((f, i) => touch(c, f, land + i * 0.085, 1.8, 0.2 - i * 0.022, 0.15));
    nz(c, land, 1.6, 7000, 10500, 0.03, 0.6, "bandpass", 0.05);
    // And the Zuno tag, as it flies to its place.
    BOOT_TUNES[0].forEach((f, i) => { touch(c, f, land + 1.75 + i * 0.2, i === 3 ? 1.6 : 0.6, 0.2, 0.25); glass(c, f * 2, land + 1.76 + i * 0.2, 0.8, 0.04, 1.2); });
  },
  /**
   * The secret one, on the clock of secretShow.css: stone doors slam, lava creaks through them, blocks are laid faster and faster,
   * a held breath, and at 2.4 s it bursts: an anvil, the floor dropping out, and a dark chord that ends in the light.
   */
  secret: (c) => {
    nz(c, 0, 0.32, 300, 90, 0.2, 0.7, "bandpass", 0.28);
    sub(c, 110, 34, 0.33, 0.7, 0.55);
    wood(c, 150, 0.33, 0.16, 0.5);
    nz(c, 0.45, 1.75, 70, 1300, 0.12, 0.8, "bandpass", 1.5);
    fm(c, D3 / 4, 0.4, 1.8, { ratio: 1.5, index: 1.4, peak: 0.13, glide: 2.2, attack: 1.6, idx: 1 });
    // The blocks: twenty of them stand for the lot, each a little higher.
    for (let i = 0; i < 20; i++) wood(c, 230 + i * 24, 0.92 + (i / 20) ** 0.8 * 1.15, 0.05, 0.2 + i * 0.008);
    const land = 2.4;
    sub(c, 140, 27, land, 2.4, 0.72);
    nz(c, land, 0.9, 5200, 240, 0.2, 0.6, "bandpass", 0.01);
    [310, 742, 1180, 1960].forEach((f, i) => wood(c, f, land + i * 0.004, 0.18, 0.38 - i * 0.07));
    glass(c, 1865, land, 2, 0.07, 2.4);
    glass(c, 2793, land + 0.02, 1.6, 0.04, 2.1);
    [D3 / 4, D3 / 2, A3 / 2, D3, A3].forEach((f, i) => pad(c, f, land - 0.02 + i * 0.015, 3.4, 0.1, 0.05));
    // The letters stop one by one.
    [D4, A4, D5, E5, A5, D6].forEach((f, i) => touch(c, f, land + 0.65 + i * 0.13, i === 5 ? 2.2 : 0.7, 0.16, 0.2));
    nz(c, land + 0.2, 2, 6500, 10000, 0.03, 0.6, "bandpass", 0.05);
  },
  /**
   * Every trophy there is, on the clock of godShow.css: they turn and fall inwards on a rise that never seems to end, one point is
   * left with two heartbeats, and at 4.6 s it goes up. Then the wings, the halo, and one great note for each letter.
   */
  god: (c) => {
    // Twenty-four of them go by, closer and closer together.
    const steps = [D4, Fs4, A4, D5, E5, Fs5, A5, B5, D6, Fs6];
    for (let i = 0; i < 24; i++) touch(c, steps[(i * 3) % steps.length], 0.3 + (1 - (1 - i / 24) ** 1.8) * 3.4, 0.5, 0.06 + i * 0.004, 0.25);
    nz(c, 0, 4.05, 120, 7000, 0.16, 0.7, "bandpass", 3.9);
    fm(c, D3 / 4, 0, 4.05, { ratio: 2, index: 0.8, peak: 0.13, glide: 8, attack: 3.7, idx: 1 });
    [D3, A3].forEach((f) => pad(c, f, 0.3, 3.4, 0.06, 2.8));
    // Nothing, and a heart.
    [3.98, 4.3].forEach((t) => sub(c, 74, 38, t, 0.24, 0.6));
    const land = 4.6;
    sub(c, 160, 24, land, 3.2, 0.78);
    nz(c, land, 2.2, 9000, 160, 0.24, 0.5, "bandpass", 0.01);
    [D3 / 4, D3 / 2, A3 / 2, D3, A3, D4, Fs4, A4, D5].forEach((f, i) => pad(c, f, land + i * 0.02, 5.2, 0.075, 0.06));
    [D4, Fs4, A4].forEach((f) => horn(c, f, land + 0.1, 2.2, 0.08, { vibrato: 5, index: 2.2 }));
    glass(c, 2349, land, 3, 0.05, 2.4);
    // Wings.
    [D5, E5, Fs5, A5, B5, D6].forEach((f, i) => touch(c, f, land + 0.8 + i * 0.08, 1, 0.12, 0.25));
    nz(c, land + 0.75, 0.9, 800, 5200, 0.07, 0.7, "bandpass", 0.3);
    // G, O, D.
    [[D4, D3 / 2], [A4, A3 / 2], [D5, D3 / 2]].forEach(([f, low], i) => {
      const t = land + 2.05 + i * 0.3;
      horn(c, f, t, i === 2 ? 2 : 0.4, 0.13, { vibrato: 5, index: 2.6 });
      sub(c, low * 2, low, t, 0.8, 0.42);
      wood(c, 300, t, 0.12, 0.3);
    });
    [D5, Fs5, A5, D6, Fs6, A6].forEach((f, i) => touch(c, f, land + 2.9 + i * 0.09, 2.6, 0.14, 0.2));
    nz(c, land + 0.6, 3.6, 7000, 11000, 0.025, 0.6, "bandpass", 0.4);
  },
  equip: (c) => {
    // A snap-on click with a little shine.
    wood(c, 1600, 0, 0.04, 0.3);
    glass(c, A5, 0.03, 0.35, 0.12, 1.6);
  },
  unequip: (c) => {
    // The same click, falling.
    wood(c, 1200, 0, 0.04, 0.26);
    glass(c, D5, 0.03, 0.3, 0.08, 1);
  },
};

export const SFX_NAMES = Object.keys(DESIGNS) as Sfx[];
export const isSfx = (v: unknown): v is Sfx => typeof v === "string" && Object.prototype.hasOwnProperty.call(DESIGNS, v);

/** Interaction sounds get a little random pitch each play, so repeats never sound mechanical. */
const VARIED = new Set<Sfx>(["hover", "click", "slide", "dismiss", "page", "back", "select", "navigate", "open", "close", "toggleOn", "toggleOff", "vote", "tick", "skip", "pause"]);
/** Tuned sounds drift by a few cents only: any more and two in a row would clash. */
const pitchFor = (name: Sfx) => (VARIED.has(name) ? 1 + (Math.random() * 2 - 1) * 0.004 : 1);

/** D major pentatonic from D, in semitones, over two octaves. */
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
/** The step an element carries (`data-note`), as a factor on the hover pitch, a fourth below to a tenth above. Past the end it turns back. */
export function noteFactor(note: number): number {
  const span = NOTES.length - 1, k = ((Math.trunc(note) % (span * 2)) + span * 2) % (span * 2);
  return Math.pow(2, (NOTES[k > span ? span * 2 - k : k] - 7) / 12);
}
/** Where an element is across the screen, softened so nothing is ever hard left or right. */
function panFor(el: Element): number {
  const r = el.getBoundingClientRect();
  return Math.max(-1, Math.min(1, ((r.left + r.width / 2) / Math.max(1, window.innerWidth)) * 2 - 1)) * 0.5;
}

/** Per-voice loudness trim: soft synthesized transients need a lift to sit beside the bigger cues. */
const TRIM: Partial<Record<Sfx, number>> = {
  hover: 1.05, click: 1.7, slide: 1.3, shuffle: 1.3, dismiss: 1.2, page: 1.6, found: 1.1, back: 1.4, select: 0.95, navigate: 1.15, open: 1.35, close: 1.4, toggleOn: 1.45, toggleOff: 1.35, wake: 1.1, rest: 1.2, arrive: 1.1, boot: 0.95, tag: 0.8,
  vote: 2.5, tick: 2.5, skip: 2.5, pause: 1.8, turn: 1.5, join: 1.5, correct: 1.4, welcome: 1, applause: 4, boing: 1.5,
  launchBlackjack: 1.9, launchDrawit: 2, launchFeud: 2, launchGridiron: 1.6, launchTidewater: 1.6, launchKithward: 1.6, launchUpcycle: 1.3, launchColdAisle: 1.5, launchHeadbands: 1.6, launchLiar: 1.3, launchRpg: 1.3, launchJeopardy: 1.15,
  trophy: 1.15, trophySilver: 1.05, trophyGold: 1, trophyEcho: 1.2, trophyTick: 1.4, trophyHalf: 1.2, levelUp: 1, platinum: 0.85, secret: 0.9, god: 0.85, themeDark: 2, themeLight: 2, themeVice: 1.6, themeOcean: 1.8, themeZunoSpecial: 1.6, themeAnthropical: 2.2, equip: 2.2, unequip: 2.2,
};
const trim = (name: Sfx) => TRIM[name] ?? 1;

/** Interaction-class sounds: the ones the delegated listener may stand in for. */
const INTERACTION = new Set<Sfx>(["hover", "click", "back", "select", "navigate", "open", "close", "toggleOn", "toggleOff", "wake", "rest"]);

/**
 * Renders one voice into any audio context (a real or offline one) through
 * the same master bus. For tests and tooling; the app uses playSfx.
 */
export function renderSfx(ac: BaseAudioContext, name: Sfx, gain = 0.5): void {
  const b = createSfxBus(ac);
  const out = ac.createGain();
  out.gain.value = gain * trim(name);
  out.connect(b.input);
  DESIGNS[name]({ ac, out, t: 0.01, p: 1 });
}

/**
 * A game's own interface sounds. While one is registered, every voice Zuno would
 * play is offered to it first, whether the delegated listener or the app asked.
 */
export interface SfxSet {
  /** Plays the game's answer to a Zuno voice. `el` is the control behind a delegated sound. Return false to let Zuno's voice play. */
  play: (name: Sfx, el?: Element) => boolean;
  /** Controls that tick when the mouse lands on them, in place of Zuno's tiles. */
  hover?: string;
}
const sets: SfxSet[] = [];
/** The set in charge right now: the one registered last. */
export const activeSfxSet = (): SfxSet | null => sets[sets.length - 1] ?? null;
/** Puts a game's sound set in charge. Call the returned function when the game unmounts. */
export function registerSfxSet(set: SfxSet): () => void {
  const mine = { ...set };
  sets.push(mine);
  return () => {
    const i = sets.indexOf(mine);
    if (i >= 0) sets.splice(i, 1);
  };
}

const last = new Map<Sfx, number>();
let lastAny = 0;

let sfxOn = (() => {
  try {
    return localStorage.getItem("zuno.sfx") !== "off";
  } catch {
    return true;
  }
})();
/** Sound effects can be switched off on their own, leaving the music playing. */
export function setSfxEnabled(on: boolean) {
  sfxOn = on;
  sfxListeners.forEach((l) => l());
}
const sfxListeners = new Set<() => void>();
export const isSfxEnabled = () => sfxOn;
export function subscribeSfx(l: () => void): () => void {
  sfxListeners.add(l);
  return () => void sfxListeners.delete(l);
}

/**
 * Creates and resumes the audio context. Call from inside a user gesture:
 * iOS Safari and Android Chrome keep it suspended otherwise. Plays one silent
 * sample, which iOS needs before it will output anything. Returns true once running.
 */
export function unlockSfx(): boolean {
  const b = getBus();
  if (!b) return false;
  try {
    if (b.ac.state === "suspended") void (b.ac as AudioContext).resume().catch(() => undefined);
    const src = b.ac.createBufferSource();
    src.buffer = b.ac.createBuffer(1, 1, 22050);
    src.connect(b.ac.destination);
    src.start(0);
  } catch {
    /* optional */
  }
  return b.ac.state === "running";
}

/**
 * Plays a voice. `auto` marks a sound from the delegated listener: it steps
 * aside when anything else just played, so one interaction never makes two
 * sounds and an explicit call always wins. A registered game set answers first;
 * `el` tells it which control was used.
 */
export function playSfx(name: Sfx, opts: { auto?: boolean; el?: Element; /** Zuno itself is speaking: a game's own sound set is not asked. */ system?: boolean } = {}): void {
  if (!sfxOn || isMuted() || getVolume() <= 0) return;
  const now = performance.now();
  if (now - (last.get(name) ?? 0) < (name === "hover" ? 45 : 60)) return;
  if (opts.auto && INTERACTION.has(name) && now - lastAny < 110) return;
  last.set(name, now);
  lastAny = now;
  try {
    if (!opts.system && activeSfxSet()?.play(name, opts.el)) return;
  } catch {
    return; // A broken set stays silent rather than falling back to Zuno's voice.
  }
  const b = getBus();
  if (!b) return;
  try {
    const out = b.ac.createGain();
    out.gain.value = 0.5 * trim(name) * perceptualGain(getVolume());
    let p = pitchFor(name);
    if (opts.el && INTERACTION.has(name) && typeof b.ac.createStereoPanner === "function") {
      const pan = b.ac.createStereoPanner();
      pan.pan.value = panFor(opts.el);
      out.connect(pan).connect(b.input);
      const note = name === "hover" ? opts.el.closest("[data-note]")?.getAttribute("data-note") : null;
      if (note) p *= noteFactor(Number(note) || 0);
    } else out.connect(b.input);
    DESIGNS[name]({ ac: b.ac, out, t: b.ac.currentTime + 0.005, p });
    window.setTimeout(() => out.disconnect(), 4000);
  } catch {
    /* sound is optional */
  }
}

/**
 * A tone that rises over `ms`, for drum-roll builds before a reveal. Goes
 * through the shared bus, so it honors the sound-effects switch, mute and volume.
 */
export function playRise(ms: number): void {
  if (!sfxOn || isMuted() || getVolume() <= 0) return;
  const b = getBus();
  if (!b) return;
  try {
    const { ac } = b;
    const out = ac.createGain();
    out.gain.value = perceptualGain(getVolume());
    out.connect(b.input);
    const t = ac.currentTime + 0.005;
    const d = ms / 1000;
    // A swelling FM tone climbing a fifth-and-a-bit, under a thin rising hiss.
    fm({ ac, out, t, p: 1 }, D3, 0, d, { ratio: 2, index: 0.6, peak: 0.1, glide: 3.5, attack: d * 0.9, idx: 1 });
    nz({ ac, out, t, p: 1 }, 0, d, 500, 6000, 0.05, 0.8, "bandpass", d * 0.9);
    window.setTimeout(() => out.disconnect(), ms + 1500);
  } catch {
    /* sound is optional */
  }
}

/** The shared audio context, for decoding recorded clips that play through the same bus. */
export function getSfxContext(): AudioContext | null {
  return (getBus()?.ac as AudioContext | undefined) ?? null;
}

/** Plays a decoded recorded clip through the sfx bus, honoring mute and volume. */
export function playSfxBuffer(buf: AudioBuffer): boolean {
  if (!sfxOn || isMuted() || getVolume() <= 0) return true;
  const b = getBus();
  if (!b) return false;
  try {
    const out = b.ac.createGain();
    out.gain.value = 0.9 * perceptualGain(getVolume());
    out.connect(b.input);
    const src = b.ac.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.onended = () => out.disconnect();
    src.start();
    return true;
  } catch {
    return false;
  }
}

/** Retired: the delegated pointer and keyboard sounds now live in audioManager. Kept so old callers still work. */
export function installClickSounds(): () => void {
  return () => undefined;
}

/**
 * A fresh voice gain on the shared bus, for game modules that synthesize their
 * own cues (Gridiron's stadium sounds). Null when sound effects are off, muted
 * or unavailable, so callers simply skip. The gain is disconnected after `ms`.
 * Counts as an explicit sound, so a delegated one from the same press steps aside.
 */
export function openSfxVoice(level = 1, ms = 5000): { ac: BaseAudioContext; out: GainNode } | null {
  if (!sfxOn || isMuted() || getVolume() <= 0) return null;
  const b = getBus();
  if (!b || b.ac.state !== "running") return null;
  try {
    const out = b.ac.createGain();
    out.gain.value = level * perceptualGain(getVolume());
    out.connect(b.input);
    window.setTimeout(() => out.disconnect(), ms);
    lastAny = performance.now();
    return { ac: b.ac, out };
  } catch {
    return null;
  }
}

/** A sustained voice: `out` follows the volume, mute and the sfx switch as they change, until `stop` is called. */
export interface SfxBed {
  ac: BaseAudioContext;
  out: GainNode;
  stop: () => void;
}
/**
 * Like openSfxVoice, for sounds with no fixed length (Gridiron's stadium bed). The caller owns it: fade your own
 * nodes first, then `stop` lets go of the listeners and the bus. Null when sound is off or not unlocked yet.
 */
export function openSfxBed(level = 1): SfxBed | null {
  const loud = () => (!sfxOn || isMuted() ? 0 : level * perceptualGain(getVolume()));
  if (loud() <= 0) return null;
  const b = getBus();
  if (!b || b.ac.state !== "running") return null;
  try {
    const out = b.ac.createGain();
    out.gain.value = loud();
    out.connect(b.input);
    const follow = () => void out.gain.setTargetAtTime(loud(), b.ac.currentTime, 0.05);
    const off = [subscribeSfx(follow), subscribeMuted(follow)];
    return {
      ac: b.ac,
      out,
      stop: () => {
        off.forEach((f) => f());
        out.disconnect();
      },
    };
  } catch {
    return null;
  }
}

// ---------- The startup (components/intro/boot) ----------

/**
 * Three melodies, four notes each, one for every letter of the name. The first is Zuno's: down a fourth, and then up past where it
 * began. The two others are for whoever holds something down while it starts: a music box, and a deep one.
 */
export const BOOT_TUNES: readonly (readonly [number, number, number, number])[] = [[D5, A4, E5, Fs5], [A5, Fs5, B5, D6], [D4, E5 / 2, A4, D5]];
/** Everything the startup plays, on the times of beats.ts. `from` is where in the show it begins: what is earlier is left out. */
function bootSound(c: Ctx, from: number, tune: number) {
  const at = (t: number, f: (s: number) => void) => { if (t >= from - 0.001) f(t - from); };
  // The press: a knock on wood, and the air is sucked back.
  at(0, (s) => { wood(c, 190, s, 0.12, 0.55); wood(c, 430, s + 0.004, 0.05, 0.2); });
  at(0.03, (s) => nz(c, s, 0.05, 300, 5200, 0.2, 0.7, "bandpass", 0.27));
  // Falling: a tone that rises, and a note for each game as it passes, up the scale.
  at(0.3, (s) => { fm(c, D3 / 2, s, 1.55, { ratio: 2, index: 1.1, peak: 0.15, glide: 4, attack: 1.3, idx: 1 }); nz(c, s, 0.2, 160, 2600, 0.12, 0.7, "bandpass", 1.35); });
  [D4, A4, E5, Fs4, B5, D5, A5, E5, Fs5, D6, A5 * 1.5, Fs5 * 2].forEach((f, i) => at(0.42 + i * 0.125, (s) => touch(c, f, s, 0.32, 0.12 + i * 0.006, 0.3)));
  // Two storms: drums that speed up.
  for (let i = 0, t = 1.8; t < 2.46; i++) { const now = t, k = i; at(now, (s) => { sub(c, 150 + k * 7, 60, s, 0.1, 0.32); wood(c, k % 2 ? 260 : 340, s, 0.05, 0.2 + k * 0.01); }); t += Math.max(0.028, 0.13 * 0.86 ** i); }
  at(1.8, (s) => nz(c, s, 0.03, 500, 7000, 0.17, 0.6, "bandpass", 0.63));
  // Nothing. A heart.
  at(2.64, (s) => { sub(c, 72, 38, s, 0.2, 0.6); sub(c, 64, 34, s + 0.17, 0.22, 0.42); });
  // The lock: low enough to feel, metal on it, and the whole chord.
  at(3, (s) => {
    sub(c, 150, 27, s, 1.9, 0.78);
    nz(c, s, 0.34, 5200, 300, 0.24, 0.6, "bandpass", 0.003);
    wood(c, 210, s, 0.16, 0.45);
    [523, 1187, 1973, 2741].forEach((f, i) => fm(c, f, s, 1.5 - i * 0.22, { ratio: 1.41 + i * 0.2, index: 1.7, peak: 0.075 - i * 0.012, idx: 0.7 }));
    [D3 / 2, D3, A3, D4, Fs4].forEach((f, i) => pad(c, f, s + i * 0.01, 2.6, 0.085, 0.05));
    nz(c, s + 0.02, 1.6, 7000, 10500, 0.03, 0.6, "bandpass", 0.05);
  });
  // The name.
  BOOT_TUNES[tune].forEach((f, i) => at([3.45, 3.68, 3.91, 4.14][i], (s) => {
    const last = i === 3;
    if (tune === 1) { glass(c, f, s, last ? 2 : 0.9, 0.2, 1.1); glass(c, f * 2, s + 0.01, last ? 1.6 : 0.6, 0.07, 0.8); }
    else if (tune === 2) { horn(c, f, s, last ? 1.5 : 0.32, 0.15, { index: 2.6, vibrato: last ? 6 : 2 }); sub(c, f / 2, f / 4, s, 0.4, 0.3); }
    else { touch(c, f, s, last ? 1.9 : 0.7, 0.3, 0.3); mallet(c, f / 2, s, 0.5, 0.13); glass(c, f * 2, s + 0.012, last ? 1.6 : 0.5, 0.055, 1.2); }
  }));
  // It opens up, in the key of the home theme, and the profiles land.
  at(4.6, (s) => { [D3, A3, D4, Fs4, E5 / 2].forEach((f, i) => pad(c, f, s - 0.02 + i * 0.03, 3, 0.055, 0.5)); nz(c, s, 0.7, 600, 4200, 0.06, 0.6, "bandpass", 0.35); });
  [A4, D5, Fs5].forEach((f, i) => at(4.95 + i * 0.12, (s) => touch(c, f, s, 0.7, 0.1, 0.2)));
}
export interface BootVoice { /** Seconds into the show, as heard; null while the sound is not running. */ time: () => number | null; /** Ends it cleanly. */ stop: () => void }
/** Starts the startup's sound and is its clock. Null when nothing may be heard. */
export function playBoot(kind: "full" | "short" | "calm", tune: 0 | 1 | 2, from: number): BootVoice | null {
  if (!sfxOn || isMuted() || getVolume() <= 0) return null;
  const b = getBus();
  if (!b) return null;
  try {
    const ac = b.ac as AudioContext, out = ac.createGain(), t0 = ac.currentTime + 0.03, start = kind === "calm" ? 3.4 : from;
    out.gain.value = 0.5 * trim("boot") * perceptualGain(getVolume()) * (kind === "calm" ? 0.55 : 1);
    out.connect(b.input);
    bootSound({ ac, out, t: t0, p: 1 }, start, tune);
    lastAny = performance.now();
    window.setTimeout(() => out.disconnect(), 11000);
    return {
      time: () => (ac.state === "running" ? start + ac.currentTime - t0 - (ac.outputLatency || ac.baseLatency || 0) : null),
      stop: () => { out.gain.setTargetAtTime(0, ac.currentTime, 0.06); window.setTimeout(() => out.disconnect(), 500); },
    };
  } catch {
    return null;
  }
}

// ---------- Trophies ----------
const TROPHY_KEY = "zuno.trophies.volume";
let trophyLevel = (() => { try { const v = Number(localStorage.getItem(TROPHY_KEY) ?? 1); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; } catch { return 1; } })();
/** Their own volume, on top of everything else's. At 0 the notices still come, in silence. */
export const getTrophyVolume = () => trophyLevel;
export function setTrophyVolume(v: number) {
  trophyLevel = Math.max(0, Math.min(1, v));
  try { localStorage.setItem(TROPHY_KEY, String(trophyLevel)); } catch { /* lasts for this visit */ }
  sfxListeners.forEach((l) => l());
}
export type TrophySound = "bronze" | "silver" | "gold" | "platinum" | "secret" | "god" | "tick" | "half" | "level";
const TROPHY_VOICE: Record<TrophySound, Sfx> = { bronze: "trophy", silver: "trophySilver", gold: "trophyGold", platinum: "platinum", secret: "secret", god: "god", tick: "trophyTick", half: "trophyHalf", level: "levelUp" };
/** Seconds of rumble and rests in between, in the rhythm of each. */
const RUMBLE: Partial<Record<TrophySound, number[]>> = { bronze: [100, 60], silver: [100, 50, 60, 60], gold: [100, 50, 50, 50, 60, 120], platinum: [1020, 260, 700, 60, 140, 60, 140, 60, 140, 160], secret: [330, 160, 1900, 320], god: [3980, 90, 240, 90, 200, 500] };
/**
 * A trophy's sound, in Zuno's own voice over any game. `nth` is how many came right before it: each climbs one note, so that a row
 * of them sounds like one. `rare` adds the echo.
 */
export function playTrophy(kind: TrophySound, nth = 0, rare = false): void {
  if (trophyLevel <= 0 || !sfxOn || isMuted() || getVolume() <= 0) return;
  const b = getBus();
  if (!b) return;
  try {
    const out = b.ac.createGain(), up = [0, 2, 4, 7, 9, 12][Math.min(5, nth)], one = kind === "bronze" || kind === "silver" || kind === "gold";
    out.gain.value = 0.5 * trim(TROPHY_VOICE[kind]) * perceptualGain(getVolume()) * trophyLevel;
    out.connect(b.input);
    const t = b.ac.currentTime + 0.005, p = one ? 2 ** (up / 12) : 1;
    DESIGNS[TROPHY_VOICE[kind]]({ ac: b.ac, out, t, p });
    if (rare && one) DESIGNS.trophyEcho({ ac: b.ac, out, t: t + (kind === "gold" ? 0.75 : 0.5), p });
    window.setTimeout(() => out.disconnect(), 12000);
    lastAny = performance.now();
  } catch {
    /* sound is optional */
  }
  const beats = RUMBLE[kind];
  if (!beats) return;
  for (const pad of navigator.getGamepads?.() ?? []) {
    const motor = pad?.vibrationActuator;
    if (!motor?.playEffect) continue;
    // Rests and beats take turns, beginning with the rest before the first beat.
    let at = 0;
    beats.forEach((ms, i) => { if (i % 2) window.setTimeout(() => void motor.playEffect("dual-rumble", { duration: ms, strongMagnitude: kind === "bronze" ? 0.35 : 0.65, weakMagnitude: 0.5 }).catch(() => undefined), at); at += ms; });
  }
}
