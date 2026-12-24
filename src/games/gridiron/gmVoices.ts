/**
 * People making noise, built from scratch: a crowd that sings a chant together, one man grunting, a quarterback's count, somebody
 * whistling through his fingers. A voice is a buzz sent through the three resonances that make a vowel. Also here: how a
 * recording is played so that it never sounds the same twice running.
 */
import { burst, thump, type Rack, type Voice } from "./gmFieldSfx";
import { noiseSrc } from "./gmSfx";
import type { Clip } from "./gmSamples";

/** The resonances of a vowel, Hz: ah, eh, ee, oh, oo. */
const VOWEL = { a: [730, 1150, 2500], e: [530, 1840, 2480], i: [290, 2250, 3000], o: [500, 870, 2400], u: [320, 800, 2250] } as const;
export type Vowel = keyof typeof VOWEL;
const vary = (k: number) => 1 + (Math.random() * 2 - 1) * k;

export interface Note { /** Seconds from the start. */ at: number; len: number; /** Hz. */ f: number; to?: number; vowel: Vowel; /** How many throats: 1 is a man, 5 a stand. */ people: number; peak: number; breath?: number }
/** One syllable. A crowd is several buzzes a little out of tune and out of step, with a lot of air in it. */
export function sing(v: Voice, t: number, n: Note) {
  const out = v.ac.createGain();
  const a = n.people > 1 ? 0.07 : 0.018, end = t + n.at + n.len;
  out.gain.setValueAtTime(0.0001, t + n.at);
  out.gain.linearRampToValueAtTime(n.peak, t + n.at + a);
  out.gain.setValueAtTime(n.peak, Math.max(t + n.at + a, end - n.len * 0.35));
  out.gain.linearRampToValueAtTime(0.0001, end + (n.people > 1 ? 0.12 : 0.03));
  out.connect(v.out);
  const formants = VOWEL[n.vowel].map((f, i) => {
    const b = v.ac.createBiquadFilter();
    b.type = "bandpass"; b.frequency.value = f * vary(0.05); b.Q.value = n.people > 1 ? 4 : 8;
    const g = v.ac.createGain(); g.gain.value = [1, 0.55, 0.2][i];
    b.connect(g).connect(out);
    return b;
  });
  for (let i = 0; i < n.people; i++) {
    const o = v.ac.createOscillator(), late = n.people > 1 ? Math.random() * 0.06 : 0, f = n.f * (n.people > 1 ? vary(0.035) * (i % 3 === 2 ? 2 : 1) : vary(0.02));
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f, t + n.at + late);
    o.frequency.linearRampToValueAtTime(n.to ? (f * n.to) / n.f : f * 0.96, end);
    const g = v.ac.createGain(); g.gain.value = 0.9 / Math.sqrt(n.people);
    o.connect(g); for (const b of formants) g.connect(b);
    v.run(o, t + n.at + late, end + 0.15);
  }
  const air = noiseSrc(v.ac), g = v.ac.createGain();
  g.gain.value = n.breath ?? (n.people > 1 ? 2.4 : 0.5);
  air.connect(g); for (const b of formants) g.connect(b);
  v.run(air, t + n.at, end + 0.15);
}

// ---------------------------------------------------------------------------
// Chants

/** What else goes with a chant: hands, feet, a drum, a horn. `f` and `len` for the horns. */
export interface Beat { at: number; kind: "clap" | "stomp" | "drum" | "gun" | "muskets" | "horn" | "foghorn" | "trainhorn" | "bell" | "bark"; len?: number; f?: number }
export interface Chant { /** Seconds from start to finish. */ secs: number; notes: Array<Omit<Note, "people" | "peak"> & { loud?: number }>; beats: Beat[] }
type Syl = readonly [beat: number, long: number, semi: number, vowel: Vowel];
/** A chant from its beats. `root` is the note of 0 semitones: men shouting sit near 150. */
const chant = (bpm: number, times: number, bar: number, syl: readonly Syl[], beats: ReadonlyArray<readonly [number, Beat["kind"]]> = [], root = 156): Chant => {
  const b = 60 / bpm;
  return {
    secs: bar * times * b,
    notes: Array.from({ length: times }, (_, k) => syl.map(([at, len, semi, vowel]) => ({ at: (at + k * bar) * b, len: len * b, f: root * 2 ** (semi / 12), vowel, loud: 0.8 + (0.2 * (k + 1)) / times }))).flat(),
    beats: Array.from({ length: times }, (_, k) => beats.map(([at, kind]) => ({ at: (at + k * bar) * b, kind }))).flat(),
  };
};
const only = (secs: number, beats: Beat[]): Chant => ({ secs, notes: [], beats });
const many = (n: number, gap: number, kind: Beat["kind"]): Beat[] => Array.from({ length: n }, (_, i) => ({ at: i * gap, kind }));

export const CHANTS = {
  // Anybody's
  defense: chant(118, 3, 4, [[0, 0.6, 0, "i"], [0.8, 1, 3, "e"]], [[2, "clap"], [3, "clap"]]),
  letsgo: chant(122, 2, 8, [[0, 0.8, 3, "e"], [1, 1, 0, "o"], [2, 0.7, 3, "a"], [3, 0.8, 0, "o"]], [[4, "clap"], [5, "clap"], [6, "clap"], [6.5, "clap"], [7, "clap"]]),
  noise: chant(60, 1, 5, [[0, 4.6, 7, "o"], [0.4, 4, 0, "a"]]),
  ohs: chant(116, 2, 8, [[0, 1.4, 0, "o"], [1.5, 0.45, 0, "o"], [2, 0.9, 3, "o"], [3, 0.9, 0, "o"], [4, 1.8, -2, "o"], [6, 1.8, -4, "o"]]),
  stomp: chant(104, 4, 4, [], [[0, "stomp"], [1, "stomp"], [2, "clap"]]),
  // The clubs' own
  fly: { ...chant(150, 1, 13, [[0, 0.7, 0, "i"], [1, 0.7, 0, "e"], [2, 0.7, 0, "i"], [3, 0.7, 0, "e"], [4, 0.7, 0, "i"], [5, 0.7, 0, "e"], [6.4, 1.3, 4, "i"], [7.9, 2.6, 0, "o"]], [[6.4, "clap"], [7.9, "clap"]]) },
  jets: chant(112, 1, 12, [[0, 1.3, 0, "e"], [2, 1.3, 0, "i"], [4, 1.3, 0, "i"], [6, 1.3, 0, "e"], [8, 0.8, 5, "e"], [9, 0.8, 5, "e"], [10, 1.5, 7, "e"]]),
  skol: chant(58, 4, 2, [[1, 0.85, 0, "o"]], [[0, "drum"], [0.34, "drum"], [1, "clap"]], 146),
  gopackgo: chant(104, 3, 4, [[0, 0.8, 0, "o"], [1, 0.8, 0, "a"], [2, 1.5, 4, "o"]], [[0, "drum"], [1, "drum"], [2, "drum"]]),
  buffalo: chant(126, 2, 8, [[0, 0.8, 0, "e"], [1, 0.8, 0, "o"], [2, 0.8, 4, "a"], [3, 0.6, 2, "a"], [3.7, 1.2, 0, "o"]], [[5, "clap"], [5.5, "clap"], [6, "clap"], [6.5, "clap"], [7, "clap"]]),
  whodat: chant(132, 2, 8, [[0, 0.8, 5, "u"], [1, 0.8, 5, "a"], [2, 0.5, 3, "e"], [2.6, 0.5, 3, "e"], [3.2, 0.5, 5, "u"], [3.8, 0.8, 5, "a"], [5, 0.6, 3, "i"], [5.8, 0.6, 3, "e"], [6.6, 1.2, 0, "e"]], [[0, "drum"], [1, "drum"], [4, "clap"]]),
  whodey: chant(132, 2, 6, [[0, 0.8, 4, "u"], [1, 0.8, 4, "e"], [2, 0.5, 2, "i"], [2.6, 0.5, 2, "e"], [3.4, 0.6, 4, "o"], [4.2, 0.9, 0, "a"]], [[5, "clap"]]),
  seahawks: chant(76, 3, 4, [[0, 1.3, 0, "i"], [2, 1.3, 5, "a"]], [[0, "drum"], [0.5, "drum"], [2, "drum"], [2.5, "drum"]]),
  duval: chant(60, 1, 5, [[0, 3, -3, "u"], [3.1, 1.3, 2, "a"]]),
  incomplete: chant(92, 1, 5, [[0, 0.8, 0, "i"], [1, 0.8, 0, "o"], [2, 1.5, 3, "i"], [3.8, 0.9, -4, "u"]]),
  raiders: chant(84, 3, 4, [[0, 1.3, 0, "e"], [1.6, 1.5, -3, "e"]], [[0, "stomp"], [1, "stomp"], [3, "stomp"]], 132),
  finsup: chant(120, 2, 4, [[0, 0.9, 0, "i"], [1.2, 1.5, 5, "a"]], [[3, "clap"]]),
  riseup: { ...chant(96, 2, 4, [[0, 1.2, 0, "a"], [1.5, 1.6, 5, "a"]]), beats: [{ at: 0, kind: "trainhorn", len: 1.5 }, { at: 2.6, kind: "trainhorn", len: 2 }] },
  pounding: chant(88, 2, 6, [[3, 0.8, 0, "i"], [3.9, 0.5, 3, "a"], [4.5, 0.7, 0, "i"]], [[0, "drum"], [1, "drum"], [2, "drum"]]),
  boltup: chant(100, 2, 4, [[0, 1.2, 0, "o"], [1.5, 1.5, 4, "a"]], [[3, "clap"], [3.5, "clap"]]),
  whosehouse: chant(110, 2, 8, [[0, 0.8, 0, "u"], [1, 1.2, 3, "a"], [4, 0.8, 5, "a"], [5, 1.4, 5, "a"]], [[2.6, "clap"], [6.8, "clap"]]),
  beardown: chant(108, 2, 6, [[0, 1.2, 0, "e"], [1.4, 1.4, 4, "a"], [3.2, 0.6, 2, "i"], [3.9, 0.6, 0, "a"], [4.5, 0.6, 0, "o"]], [[0, "drum"], [3, "drum"]]),
  bigred: chant(92, 3, 3, [[0, 1, 0, "i"], [1.2, 1.3, 4, "e"]], [[2.6, "drum"]]),
  here: chant(116, 2, 8, [[0, 0.7, 0, "i"], [1, 0.6, 0, "i"], [1.7, 1, 4, "o"], [3, 0.8, 2, "i"], [4, 0.8, 0, "e"], [5, 1.3, -1, "o"]], [[6.6, "clap"], [7.2, "clap"]]),
  dub: chant(120, 1, 12, [[0, 1, 0, "u"], [2, 1, 0, "e"], [4, 1, 0, "i"], [6, 1, 0, "e"], [8, 0.8, 5, "a"], [9.2, 2, 5, "i"]], [[0, "drum"], [2, "drum"], [4, "drum"], [6, "drum"], [8, "drum"]]),
  niners: { ...chant(112, 2, 8, [[0, 0.7, 0, "e"], [1, 0.8, 0, "o"], [2.2, 0.8, 4, "a"], [3.1, 1, 0, "e"]], [[5, "clap"], [6, "clap"], [7, "clap"]]) },
  guns: only(5, [...many(6, 0.72, "gun")]),
  muskets: only(4.5, [{ at: 0, kind: "muskets" }, { at: 1.7, kind: "muskets" }]),
  cannon: only(3, [{ at: 0, kind: "gun" }]),
  foghorn: only(5.5, [{ at: 0, kind: "foghorn", len: 2.2 }, { at: 2.7, kind: "foghorn", len: 2.6 }]),
  gjallar: only(5, [{ at: 0, kind: "horn", len: 1.6, f: 98 }, { at: 1.8, kind: "horn", len: 3, f: 147 }]),
  ramhorn: only(4.5, [{ at: 0, kind: "horn", len: 0.6, f: 175 }, { at: 0.7, kind: "horn", len: 3, f: 233 }]),
  bigdrum: only(5, [0, 0.62, 1.24, 1.5, 1.86, 2.48, 3.1, 3.4, 3.7, 4.3].map((at): Beat => ({ at, kind: "drum" }))),
  bell: only(5, [{ at: 0, kind: "bell" }, { at: 1.4, kind: "bell" }, { at: 2.8, kind: "bell" }]),
  barks: only(5, Array.from({ length: 26 }, (_, i): Beat => ({ at: (i * 0.618 * 4.6) % 4.6, kind: "bark" }))),
  anvil: only(4, [{ at: 0, kind: "bell", f: 640 }, { at: 1.1, kind: "bell", f: 640 }, { at: 2.2, kind: "bell", f: 640 }]),
} satisfies Record<string, Chant>;
export type ChantId = keyof typeof CHANTS;

/** Everything that is not a voice. */
export function strike(v: Voice, t: number, b: Beat) {
  const at = t + b.at;
  if (b.kind === "clap") for (let i = 0; i < 7; i++) burst(v, at + Math.random() * 0.05, { f: 1300 * vary(0.3), q: 1.4, peak: 0.5, len: 0.05 + Math.random() * 0.04 });
  else if (b.kind === "stomp") { thump(v, at, 72, 38, 0.28, 1.4); burst(v, at, { f: 180, q: 0.7, type: "lowpass", peak: 1.1, len: 0.2 }); }
  else if (b.kind === "drum") { thump(v, at, 96 * vary(0.03), 44, 0.5, 1.7); burst(v, at, { f: 420, q: 0.8, peak: 0.6, len: 0.07 }); }
  else if (b.kind === "gun") { burst(v, at, { f: 900, to: 90, q: 0.5, type: "lowpass", peak: 3, len: 1.3 * vary(0.15) }); thump(v, at, 88 * vary(0.08), 26, 0.8, 2.2); burst(v, at + 0.32, { f: 260, q: 0.5, type: "lowpass", peak: 0.7, attack: 0.1, len: 1.6 }); }
  else if (b.kind === "muskets") for (let i = 0; i < 12; i++) burst(v, at + Math.random() * 0.34, { f: 2100 * vary(0.35), to: 300, q: 0.6, peak: 5, len: 0.15 * vary(0.3) });
  else if (b.kind === "bark") { const f = 210 * vary(0.3); sing(v, at, { at: 0, len: 0.09, f: f * 1.5, to: f * 0.8, vowel: Math.random() < 0.5 ? "a" : "o", people: 1, peak: 1.6, breath: 1.4 }); if (Math.random() < 0.5) sing(v, at + 0.2, { at: 0, len: 0.1, f: f * 1.4, to: f * 0.7, vowel: "o", people: 1, peak: 1.4, breath: 1.4 }); }
  else if (b.kind === "bell") for (const [k, peak, len] of [[1, 0.6, 3], [2.01, 0.35, 2], [2.76, 0.28, 1.4], [5.4, 0.12, 0.7]] as const) thump(v, at, (b.f ?? 330) * k * 1.002, (b.f ?? 330) * k, len, peak);
  else {
    // Horns: a stack of tones through a filter that opens as the air comes. A train's is a chord, a ship's is one low note.
    const len = b.len ?? 2, tones = b.kind === "trainhorn" ? [311, 370, 415, 494, 622] : b.kind === "foghorn" ? [73, 73.6, 146] : [(b.f ?? 110), (b.f ?? 110) * 1.004, (b.f ?? 110) * 2, (b.f ?? 110) * 3];
    const lp = v.ac.createBiquadFilter(), g = v.ac.createGain();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(200, at); lp.frequency.linearRampToValueAtTime(b.kind === "trainhorn" ? 3200 : b.kind === "foghorn" ? 520 : 1300, at + 0.25);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(b.kind === "trainhorn" ? 0.28 : 0.5, at + 0.12); g.gain.setValueAtTime(b.kind === "trainhorn" ? 0.28 : 0.5, at + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, at + len);
    lp.connect(g).connect(v.out);
    for (const f of tones) { const o = v.ac.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f * 0.96, at); o.frequency.linearRampToValueAtTime(f, at + 0.18); o.connect(lp); v.run(o, at, at + len + 0.05); }
  }
}
/** The stands take up a chant. Returns how long it lasts. */
export function perform(rack: Rack, id: ChantId, level: number, wait = 0): number {
  const c: Chant = CHANTS[id], t = rack.ac.currentTime + 0.01 + wait;
  const voices = rack.voice(0.46 * level, (Math.random() - 0.5) * 0.3), rest = rack.voice(0.17 * level, 0), pitch = vary(0.03);
  for (const n of c.notes) sing(voices, t, { ...n, f: n.f * pitch, people: 5, peak: 0.9 * (n.loud ?? 1) });
  for (const b of c.beats) strike(rest, t, b);
  return c.secs;
}

// ---------------------------------------------------------------------------
// Never the same take twice

/** Hands out a list in a new order each time round, and never the last one again straight away. */
export class Bag<T> {
  private left: T[] = [];
  private last: T | undefined;
  constructor(private readonly all: readonly T[], private readonly r: () => number = Math.random) {}
  next(): T {
    if (!this.left.length) {
      this.left = [...this.all];
      for (let i = this.left.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [this.left[i], this.left[j]] = [this.left[j], this.left[i]]; }
      if (this.left.length > 1 && this.left[this.left.length - 1] === this.last) this.left.unshift(this.left.pop()!);
    }
    return (this.last = this.left.pop()!);
  }
}
const bags = new Map<string, Bag<Clip>>();
export function pick(name: string, clips: readonly Clip[]): Clip {
  let b = bags.get(name);
  if (!b) bags.set(name, (b = new Bag(clips)));
  return b.next();
}

/** A man hit hard, or lifting something heavier than he is. */
export function grunt(rack: Rack, power: number, pan: number, near: number, wait = 0, pitch = 1) {
  const v = rack.voice(0.1 * near * (0.4 + 0.6 * power), pan), f = 118 * vary(0.22) * pitch, len = (0.1 + 0.16 * Math.random()) / pitch;
  sing(v, rack.ac.currentTime + 0.006 + wait, { at: 0, len, f: f * 1.25, to: f * 0.8, vowel: (["a", "o", "u", "e"] as const)[Math.floor(Math.random() * 4)], people: 1, peak: 0.9, breath: 1.8 });
}
/** The layers under a recorded hit: plastic cracking, straps and pads, and the ground feeling it. Each is thrown together fresh. */
export function impact(rack: Rack, power: number, pan: number, near: number, wait = 0, pitch = 1) {
  const v = rack.voice(0.5 * near, pan), t = rack.ac.currentTime + 0.006 + wait;
  const cracks = 1 + Math.floor(Math.random() * (1 + power * 3));
  for (let i = 0; i < cracks; i++) burst(v, t + i * 0.012 * (1 + Math.random()), { f: (1900 + 1900 * Math.random()) * pitch, q: 2 + 3 * Math.random(), peak: (0.22 + 0.4 * power) * vary(0.4), len: 0.022 + 0.03 * Math.random() });
  burst(v, t + 0.004, { f: (260 + 260 * Math.random()) * pitch, q: 0.8, type: "lowpass", peak: 0.35 + 0.5 * power, len: 0.1 + 0.06 * Math.random() });
  if (power > 0.55) thump(v, t, (74 + 26 * Math.random()) * pitch, 34, 0.22 + 0.14 * power, 0.7 * power);
  if (Math.random() < 0.35) burst(v, t + 0.05 + 0.05 * Math.random(), { f: 3400 * vary(0.3), q: 3, peak: 0.1, len: 0.05 });
}
/** Somebody up there who wants to be heard on his own. */
export function heckler(rack: Rack, level: number) {
  const v = rack.voice(0.05 * level, (Math.random() - 0.5) * 1.5), t = rack.ac.currentTime + 0.01, roll = Math.random();
  if (roll < 0.35) { // two fingers and a lot of breath
    const o = v.ac.createOscillator(), g = v.ac.createGain(), f = 1900 * vary(0.15), len = 0.35 + Math.random() * 0.5;
    o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.45, t + len * 0.45); o.frequency.linearRampToValueAtTime(f * (Math.random() < 0.5 ? 0.9 : 1.6), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.05); g.gain.linearRampToValueAtTime(0.0001, t + len); o.connect(g).connect(v.out); v.run(o, t, t + len + 0.02);
  } else if (roll < 0.75) { const f = 190 * vary(0.3); sing(v, t, { at: 0, len: 0.5 + Math.random() * 0.7, f, to: f * (0.8 + 0.8 * Math.random()), vowel: (["o", "a", "u"] as const)[Math.floor(Math.random() * 3)], people: 1, peak: 0.9 }); }
  else for (let i = 0, at = 0; i < 4 + Math.random() * 6; i++, at += 0.17 * vary(0.1)) burst(v, t + at, { f: 1400 * vary(0.12), q: 1.6, peak: 0.8, len: 0.05 });
}
/** The count at the line: a set, a number or two, and the word. `gap` seconds until the ball moves. */
export function cadence(rack: Rack, near: number, pan: number, gap: number, wait = 0) {
  const v = rack.voice(0.085 * near, pan), t = rack.ac.currentTime + 0.006 + wait, f = 150 * vary(0.1);
  const say = (at: number, len: number, k: number, vowel: Vowel, loud = 0.9) => sing(v, t, { at, len, f: f * k * 1.12, to: f * k * 0.9, vowel, people: 1, peak: loud, breath: 0.9 });
  say(0, 0.14, 1, "e");
  if (gap > 0.95) { say(gap * 0.42, 0.12, 0.95, "u", 0.7); say(gap * 0.42 + 0.17, 0.12, 0.9, "i", 0.7); }
  say(Math.max(0.2, gap - 0.12), 0.11, 1.2, "a", 1);
}
