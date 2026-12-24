/** Men shouting at each other, with no words in it: angry syllables, each a new one, and the pads and grunts of a scuffle. */
import { openSfxVoice } from "../../lib/sfx";
import { loadSoundLevel } from "./gmAmbience";
import { Rack } from "./gmFieldSfx";
import { grunt, impact, sing, type Vowel } from "./gmVoices";

export interface Syllable { at: number; len: number; f: number; to: number; vowel: Vowel; loud: number }
/** One man's rant: short bursts of syllables that climb, then a breath. */
export function rantPlan(secs: number, pitch: number, r: () => number = Math.random): Syllable[] {
  const out: Syllable[] = [];
  let t = r() * 0.2;
  while (t < secs) {
    const n = 2 + Math.floor(r() * 5);
    for (let i = 0; i < n && t < secs; i++) {
      const len = (i === n - 1 ? 0.24 : 0.1) + r() * 0.1, up = 1 + (i / n) * 0.35 + r() * 0.12;
      out.push({ at: t, len, f: pitch * up, to: pitch * up * (i === n - 1 ? 0.72 : 0.92), vowel: (["a", "e", "o", "i", "a"] as const)[Math.floor(r() * 5)], loud: 0.65 + 0.35 * r() });
      t += len + 0.03 + r() * 0.05;
    }
    t += 0.18 + r() * 0.4;
  }
  return out;
}
const open = (secs: number) => {
  const k = { off: 0, low: 0.45, full: 1 }[loadSoundLevel()];
  const v = k ? openSfxVoice(k, (secs + 1) * 1000) : null;
  return v ? new Rack(v.ac, v.out) : null;
};
/** `men` of them, over each other, for `secs`. */
export function ranting(men: number, secs: number) {
  const rack = open(secs);
  if (!rack) return;
  for (let m = 0; m < men; m++) {
    const v = rack.voice(0.16 / Math.sqrt(men), men > 1 ? m * 0.7 - 0.35 : 0), t = rack.ac.currentTime + 0.02;
    for (const s of rantPlan(secs, 175 + m * 38 + Math.random() * 25)) sing(v, t, { at: s.at, len: s.len, f: s.f, to: s.to, vowel: s.vowel, people: 1, peak: s.loud, breath: 1.3 });
  }
}
export function scrum() {
  const rack = open(4);
  if (!rack) return;
  for (let t = 0; t < 3.2; t += 0.25 + Math.random() * 0.4) { impact(rack, 0.3 + Math.random() * 0.35, Math.random() - 0.5, 0.45, t); if (Math.random() < 0.6) grunt(rack, 0.7, Math.random() - 0.5, 0.8, t + 0.03); }
}
