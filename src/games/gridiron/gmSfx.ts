/**
 * Gridiron's broadcast cues, synthesized on Zuno's shared sfx bus (compressor,
 * room reverb, soft clip), so they honor the sound-effects switch, mute and
 * volume, and never start before the browser has unlocked audio.
 *
 * Designs:
 * - whistle: a real pea whistle is a breathy tone around 3 kHz chopped by the
 *   pea's flutter (~30–45 Hz). Two slightly detuned tones, amplitude-trilled,
 *   with a band of breath noise and a soft attack and tail.
 * - horn: detuned saws through a lowpass with slight vibrato, like a stadium
 *   air horn.
 * - chime: a soft two-note marker for first downs and scoring changes.
 * The crowd lives in gmAmbience.ts, and everything on the grass in gmFieldSfx.ts.
 * Each cue is rate-limited so rapid events never stack into noise.
 */
import { openSfxVoice } from "../../lib/sfx";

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

/** `wait` holds it back a moment, for a cue that is due just ahead of now. */
export function whistle(len = 0.38, wait = 0, level = 1) {
  if (!gate("whistle", 300)) return;
  const v = openSfxVoice(0.32 * level, 2000);
  if (!v) return;
  const { ac, out } = v;
  const t = ac.currentTime + 0.01 + wait;
  const base = 2750 + Math.random() * 250;
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(1, t + 0.025);
  env.gain.setValueAtTime(1, t + len - 0.08);
  env.gain.exponentialRampToValueAtTime(0.001, t + len + 0.05);
  // Pea flutter: amplitude trill.
  const trill = ac.createGain();
  trill.gain.value = 0.6;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 34 + Math.random() * 8;
  const depth = ac.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(trill.gain);
  for (const det of [0, 18]) {
    const o = ac.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(base + det, t);
    o.frequency.linearRampToValueAtTime(base + det - 60, t + len);
    const g = ac.createGain();
    g.gain.value = 0.22;
    o.connect(g).connect(trill);
    o.start(t);
    o.stop(t + len + 0.1);
  }
  const breath = noiseSrc(ac);
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = base;
  bp.Q.value = 6;
  const bg = ac.createGain();
  bg.gain.value = 0.5;
  breath.connect(bp).connect(bg).connect(trill);
  trill.connect(env).connect(out);
  lfo.start(t);
  breath.start(t);
  lfo.stop(t + len + 0.1);
  breath.stop(t + len + 0.1);
}

export function horn(wait = 0, level = 1) {
  if (!gate("horn", 2500)) return;
  const v = openSfxVoice(0.3 * level, 3500);
  if (v) {
    const { ac, out } = v;
    const t = ac.currentTime + 0.01 + wait;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.linearRampToValueAtTime(1800, t + 0.12);
    lp.Q.value = 0.8;
    const env = ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.5, t + 0.06);
    env.gain.setValueAtTime(0.5, t + 1.0);
    env.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    const vib = ac.createOscillator();
    vib.frequency.value = 5.5;
    const vd = ac.createGain();
    vd.gain.value = 2.5;
    vib.connect(vd);
    for (const f of [233, 234.6, 293.7, 349.2]) {
      const o = ac.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      vd.connect(o.frequency);
      const g = ac.createGain();
      g.gain.value = 0.18;
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + 1.55);
    }
    vib.start(t);
    vib.stop(t + 1.55);
    lp.connect(env).connect(out);
  }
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
  voice: "brass" | "bell" | "organ" | "strings";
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
