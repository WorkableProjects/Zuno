/**
 * Gridiron's broadcast cues, played on Zuno's shared sfx bus (compressor,
 * room reverb, soft clip), so they honor the sound-effects switch, mute and
 * volume, and never start before the browser has unlocked audio.
 *
 * Designs:
 * - whistle and horn: recordings (gmSamples.ts).
 * - chime: a soft two-note marker for first downs and scoring changes.
 * The crowd lives in gmAmbience.ts, and everything on the grass in gmFieldSfx.ts.
 * Each cue is rate-limited so rapid events never stack into noise.
 */
import { openSfxVoice } from "../../lib/sfx";
import { playClip } from "./gmSamples";

const lastAt = new Map<string, number>();
function gate(name: string, ms: number): boolean {
  const now = performance.now();
  if (now - (lastAt.get(name) ?? -1e9) < ms) return false;
  lastAt.set(name, now);
  return true;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Two seconds of pink-ish noise (Paul Kellet's filter), cached per context. */
export function pink(ac: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ac);
  if (buf) return buf;
  buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  noiseCache.set(ac, buf);
  return buf;
}
export function noiseSrc(ac: BaseAudioContext): AudioBufferSourceNode {
  const s = ac.createBufferSource();
  s.buffer = pink(ac);
  s.loop = true;
  s.playbackRate.value = 0.9 + Math.random() * 0.2;
  return s;
}

/** A referee's whistle. `len` is how long it is held; `wait` holds it back a moment, for a cue due just ahead of now. */
export function whistle(len = 0.38, wait = 0, level = 1) {
  if (!gate("whistle", 300)) return;
  const v = openSfxVoice(0.13 * level, 2000);
  if (!v) return;
  const t = v.ac.currentTime + 0.006 + wait;
  v.out.gain.setValueAtTime(v.out.gain.value, t + len);
  v.out.gain.linearRampToValueAtTime(0, t + len + 0.18);
  playClip(v.ac, "whistle", v.out, wait, 0.97 + Math.random() * 0.06);
}

export function horn(wait = 0, level = 1) {
  if (!gate("horn", 2500)) return;
  const v = openSfxVoice(0.22 * level, 3500);
  if (v) playClip(v.ac, "horn", v.out, wait);
}

/** Soft two-note marker: up for good news (first down, score), down for bad. */
export function chime(good = true) {
  if (!gate("chime", 400)) return;
  const v = openSfxVoice(0.22, 1500);
  if (!v) return;
  const { ac, out } = v;
  const t = ac.currentTime + 0.01;
  const notes = good ? [659.3, 987.8] : [587.3, 440];
  notes.forEach((f, i) => {
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = ac.createGain();
    const s = t + i * 0.09;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(0.5, s + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, s + 0.5);
    o.connect(g).connect(out);
    o.start(s);
    o.stop(s + 0.55);
  });
}

export interface StingSpec {
  voice: "brass" | "bell" | "organ" | "strings" | "glass" | "arcade" | "mallet" | "scoreboard" | "march" | "chip" | "flute" | "band" | "vibes";
  /** Frequency of semitone 0. */
  root: number;
  /** [semitones from the root, start in seconds, length in seconds] */
  notes: Array<[number, number, number]>;
}
const VOICES: Record<StingSpec["voice"], { waves: Array<[OscillatorType, number, number]>; attack: number; cut: number }> = {
  // [waveform, frequency ratio, level]
  brass: { waves: [["sawtooth", 1, 0.3], ["sawtooth", 1.004, 0.3], ["triangle", 0.5, 0.35]], attack: 0.03, cut: 1900 },
  bell: { waves: [["sine", 1, 0.5], ["sine", 2.76, 0.18], ["sine", 5.4, 0.07]], attack: 0.004, cut: 9000 },
  organ: { waves: [["sine", 1, 0.4], ["sine", 2, 0.22], ["sine", 3, 0.12], ["sine", 0.5, 0.3]], attack: 0.05, cut: 2400 },
  strings: { waves: [["sawtooth", 1, 0.2], ["sawtooth", 0.996, 0.2], ["triangle", 2, 0.1]], attack: 0.025, cut: 2800 },
  // The other networks' bands: slow glass over a low drone, a cabinet full of square waves, wooden bars, and a scoreboard.
  glass: { waves: [["sine", 1, 0.42], ["sine", 2.01, 0.16], ["triangle", 0.5, 0.3], ["sine", 3.98, 0.06]], attack: 0.16, cut: 5200 },
  arcade: { waves: [["square", 1, 0.11], ["sawtooth", 1.006, 0.1], ["square", 0.5, 0.12]], attack: 0.004, cut: 5200 },
  mallet: { waves: [["sine", 1, 0.6], ["sine", 3.93, 0.14], ["triangle", 1, 0.12]], attack: 0.002, cut: 7000 },
  march: { waves: [["sawtooth", 1, 0.22], ["square", 0.5, 0.16], ["triangle", 2, 0.1]], attack: 0.012, cut: 1500 },
  chip: { waves: [["square", 1, 0.2], ["square", 2, 0.06]], attack: 0.001, cut: 9000 },
  flute: { waves: [["sine", 1, 0.55], ["triangle", 1, 0.16], ["sine", 2, 0.07]], attack: 0.045, cut: 3600 },
  band: { waves: [["sawtooth", 1, 0.2], ["sawtooth", 1.005, 0.2], ["square", 2, 0.05], ["triangle", 0.5, 0.35]], attack: 0.018, cut: 2600 },
  vibes: { waves: [["sine", 1, 0.5], ["sine", 4, 0.13], ["sine", 0.5, 0.22]], attack: 0.003, cut: 6000 },
  scoreboard: { waves: [["square", 1, 0.17], ["square", 1.5, 0.05]], attack: 0.002, cut: 4200 },
};
/** A broadcast package's short musical signature, for touchdowns, breaks and openings. */
export function sting(spec: StingSpec, level = 1) {
  if (!gate("sting", 1200)) return;
  const secs = Math.max(...spec.notes.map(([, at, len]) => at + len));
  const v = openSfxVoice(0.26 * level, (secs + 1.5) * 1000);
  if (!v) return;
  const { ac, out } = v;
  const t = ac.currentTime + 0.02;
  const voice = VOICES[spec.voice];
  for (const [semi, at, len] of spec.notes) {
    const f = spec.root * 2 ** (semi / 12);
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(voice.cut * 0.4, t + at);
    lp.frequency.linearRampToValueAtTime(voice.cut, t + at + voice.attack * 2);
    const env = ac.createGain();
    env.gain.setValueAtTime(0, t + at);
    env.gain.linearRampToValueAtTime(0.42, t + at + voice.attack);
    env.gain.exponentialRampToValueAtTime(0.001, t + at + len + 0.35);
    lp.connect(env).connect(out);
    for (const [type, ratio, lvl] of voice.waves) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = f * ratio;
      const g = ac.createGain();
      g.gain.value = lvl;
      o.connect(g).connect(lp);
      o.start(t + at);
      o.stop(t + at + len + 0.4);
    }
  }
}

/** Air moving past the lens: under a wipe opening, closing or cutting to a replay. */
export function whoosh(len = 0.42) {
  if (!gate("whoosh", 250)) return;
  const v = openSfxVoice(0.3, 1500);
  if (!v) return;
  const { ac, out } = v;
  const t = ac.currentTime + 0.01;
  const n = noiseSrc(ac);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(2600, t + len * 0.6);
  f.frequency.exponentialRampToValueAtTime(500, t + len);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.7, t + len * 0.55);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  n.connect(f).connect(g).connect(out);
  n.start(t, Math.random());
  n.stop(t + len + 0.05);
}
