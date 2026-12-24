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
    u.volume = level === "low" ? 0.16 : 0.36;
    window.speechSynthesis.speak(u);
  } catch {
    /* no voices here: the caption is enough */
  }
}
/** Reads one line of a show, then says so. Without a voice it waits about as long as the line takes to read. Returns the way to stop it. */
export function say(text: string, pitch: number, done: () => void): () => void {
  let over = false;
  const end = () => { if (!over) { over = true; window.clearTimeout(id); done(); } };
  let id = window.setTimeout(end, 1400 + text.length * 62);
  const level = loadSoundLevel();
  try {
    voice ??= level !== "off" && "speechSynthesis" in window ? pick() : null;
    if (voice && level !== "off") {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.pitch = pitch;
      u.volume = level === "low" ? 0.4 : 0.9;
      u.onend = end;
      window.clearTimeout(id);
      id = window.setTimeout(end, 5000 + text.length * 130);
      window.speechSynthesis.speak(u);
    }
  } catch { /* the words are on screen */ }
  return () => { over = true; window.clearTimeout(id); hush(); };
}
export const hush = () => { try { window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } };
