/** The referee on the stadium speakers. Uses a voice that lives on the device; without one, the words are only on screen. */
import { loadSoundLevel } from "./gmAmbience";

let voice: SpeechSynthesisVoice | null = null;
/** Never a voice that would send the words to a server. */
function pick(): SpeechSynthesisVoice | null {
  const all = window.speechSynthesis.getVoices().filter((v) => v.localService && /^en/i.test(v.lang));
  return all.find((v) => /en[-_]US/i.test(v.lang) && /male|david|mark|guy|alex|fred|daniel/i.test(v.name) && !/female/i.test(v.name)) ?? all.find((v) => /en[-_]US/i.test(v.lang)) ?? all[0] ?? null;
}
export function announce(text: string, seed = 0) {
  const level = loadSoundLevel();
  if (level === "off" || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    voice ??= pick();
    if (!voice) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.rate = 1.02;
    // Each crew chief has his own.
    u.pitch = 0.72 + (seed % 4) * 0.08;
    u.volume = level === "low" ? 0.4 : 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    /* no voices here: the caption is enough */
  }
}
export const hush = () => { try { window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } };
