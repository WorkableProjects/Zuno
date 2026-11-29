/** Tiny synthesized sound effects (WebAudio), no audio files needed. */
import type { TwSave } from "./twEngine";

let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.08, slide = 0) {
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur);
}

export type TwSound = "cast" | "bite" | "hook" | "surge" | "snap" | "miss" | "land" | "coin" | "level" | "hatch" | "enchant";

export function tw(sound: TwSound, save?: TwSave) {
  if (save && !save.settings.sfx) return;
  if (typeof window === "undefined") return;
  switch (sound) {
    case "cast": return tone(500, 0.25, "triangle", 0.05, -300);
    case "bite": tone(880, 0.08, "square", 0.05); return void setTimeout(() => tone(1100, 0.1, "square", 0.05), 90);
    case "hook": return tone(300, 0.15, "sawtooth", 0.05, 200);
    case "surge": return tone(160, 0.12, "triangle", 0.04, -40);
    case "snap": return tone(1200, 0.2, "sawtooth", 0.06, -1100);
    case "miss": return tone(300, 0.3, "sine", 0.05, -150);
    case "land": [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.18, "triangle", 0.06), i * 90)); return;
    case "coin": tone(988, 0.07, "square", 0.04); return void setTimeout(() => tone(1319, 0.12, "square", 0.04), 70);
    case "level": [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, "triangle", 0.07), i * 110)); return;
    case "hatch": [392, 523, 659].forEach((f, i) => setTimeout(() => tone(f, 0.2, "sine", 0.07), i * 120)); return;
    case "enchant": [700, 900, 1200, 1500].forEach((f, i) => setTimeout(() => tone(f, 0.25, "sine", 0.04), i * 60)); return;
  }
}
