import type { KwSave } from "../state/save";

/**
 * Synthesised SFX (WebAudio), no audio files (TECHNICAL_PLAN §2, like twSfx.ts). Cries are a parameter set per species.
 * Everything is optional: no AudioContext or SFX off means silence, never an error.
 */
let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.05, slide = 0, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur: number, vol = 0.05, delay = 0) {
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(g).connect(a.destination);
  s.start(a.currentTime + delay);
}

export type KwSound = "move" | "hit" | "hitStrong" | "hitWeak" | "heal" | "faint" | "trust" | "miss" | "accord" | "win" | "read" | "step" | "bump" | "confirm" | "item" | "warp" | "blip" | "exclaim";

const PLAY: Record<KwSound, () => void> = {
  move: () => tone(520, 0.08, "triangle", 0.04, 200),
  hit: () => (noise(0.08, 0.06), tone(180, 0.1, "square", 0.04, -80)),
  hitStrong: () => (noise(0.12, 0.08), tone(240, 0.14, "square", 0.05, -150)),
  hitWeak: () => (noise(0.05, 0.03), tone(140, 0.08, "triangle", 0.03, -40)),
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.14, "sine", 0.05, 0, i * 0.07)),
  faint: () => tone(440, 0.5, "triangle", 0.05, -360),
  trust: () => [659, 880].forEach((f, i) => tone(f, 0.16, "sine", 0.05, 0, i * 0.09)),
  miss: () => tone(300, 0.18, "sine", 0.04, -120),
  accord: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, "triangle", 0.05, 0, i * 0.1)),
  win: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, "square", 0.04, 0, i * 0.11)),
  read: () => tone(880, 0.12, "sine", 0.04, 220),
  step: () => noise(0.02, 0.015),
  bump: () => tone(90, 0.06, "square", 0.03),
  confirm: () => tone(988, 0.05, "square", 0.03),
  item: () => [784, 1175].forEach((f, i) => tone(f, 0.12, "square", 0.04, 0, i * 0.08)),
  warp: () => tone(330, 0.2, "triangle", 0.04, 330),
  blip: () => tone(1320, 0.02, "square", 0.015),
  exclaim: () => (tone(1046, 0.06, "square", 0.05), tone(1568, 0.1, "square", 0.05, 0, 0.07)),
};

export function sfx(s: KwSound, save?: KwSave): void {
  if (save && !save.settings.sfx) return;
  try {
    PLAY[s]();
  } catch {
    /* silence */
  }
}

/** Kith cries: base pitch, shape, wobble and length per species. */
const CRIES: Record<string, { f: number; type: OscillatorType; slide: number; len: number; chirps: number }> = {
  cindle: { f: 660, type: "triangle", slide: 220, len: 0.12, chirps: 2 },
  mossbun: { f: 300, type: "sine", slide: -60, len: 0.22, chirps: 1 },
  rillet: { f: 880, type: "sine", slide: -440, len: 0.1, chirps: 3 },
  pebbit: { f: 200, type: "square", slide: 40, len: 0.08, chirps: 2 },
  sodwump: { f: 120, type: "triangle", slide: -30, len: 0.4, chirps: 1 },
  lanthorn: { f: 440, type: "triangle", slide: 160, len: 0.18, chirps: 2 },
  hedgeloaf: { f: 240, type: "sine", slide: -40, len: 0.3, chirps: 1 },
  weirling: { f: 700, type: "sine", slide: -300, len: 0.12, chirps: 3 },
  cairnback: { f: 150, type: "square", slide: 30, len: 0.14, chirps: 2 },
  hummoth: { f: 520, type: "sine", slide: 0, len: 0.5, chirps: 1 },
  belfry: { f: 784, type: "triangle", slide: 0, len: 0.45, chirps: 2 },
  kestrill: { f: 1400, type: "square", slide: -500, len: 0.08, chirps: 3 },
  thistuft: { f: 1100, type: "sine", slide: 300, len: 0.07, chirps: 2 },
  galeburr: { f: 900, type: "triangle", slide: 400, len: 0.1, chirps: 3 },
  burrhound: { f: 260, type: "square", slide: -80, len: 0.16, chirps: 2 },
  ashwick: { f: 180, type: "sawtooth", slide: -60, len: 0.25, chirps: 1 },
  glimmerkoi: { f: 990, type: "sine", slide: -200, len: 0.2, chirps: 2 },
  fogsnout: { f: 200, type: "sine", slide: -20, len: 0.5, chirps: 1 },
  quillamp: { f: 760, type: "triangle", slide: 180, len: 0.09, chirps: 3 },
  rookrattle: { f: 620, type: "square", slide: 0, len: 0.05, chirps: 4 },
  hollowheart: { f: 98, type: "sine", slide: 0, len: 0.9, chirps: 1 },
  emberhulk: { f: 70, type: "sawtooth", slide: -20, len: 0.7, chirps: 1 },
};
export function cry(species: string, save?: KwSave): void {
  if (save && !save.settings.sfx) return;
  const c = CRIES[species] ?? { f: 440, type: "triangle" as OscillatorType, slide: 0, len: 0.15, chirps: 1 };
  for (let i = 0; i < c.chirps; i++) tone(c.f * (1 + i * 0.12), c.len, c.type, 0.05, c.slide, i * (c.len + 0.03));
}
export const CRY_SPECIES = Object.keys(CRIES);
