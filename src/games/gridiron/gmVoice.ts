/** The referee on the stadium speakers. Uses a voice that lives on the device; without one, the words are only on screen. */
import { loadSoundLevel } from "./gmAmbience";

/** Toys, whispers and voices from the last century: nobody wants his flag explained by a robot. */
const TOYS = /albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|fred|good news|grandma|grandpa|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox|espeak|compact/i;
const MEN = /\b(aaron|alex|andrew|brian|christopher|daniel|david|eric|evan|gordon|guy|james|lee|mark|nathan|oliver|roger|ryan|steffan|tom|male)\b/i;
const WOMEN = /female|\b(allison|aria|ava|catherine|emma|hazel|jenny|joelle|karen|libby|michelle|moira|nicky|noelle|samantha|serena|sonia|susan|tessa|victoria|zira|zoe)\b/i;
/** How good a referee this voice would make. */
export function voiceScore(v: { name: string; lang: string; localService: boolean }): number {
  // Never a voice that would send the words to a server.
  if (!v.localService || !/^en/i.test(v.lang)) return -1;
  return 10 + (/natural|neural|premium|enhanced|siri/i.test(v.name) ? 8 : 0) + (/en[-_]US/i.test(v.lang) ? 5 : 0) + (MEN.test(v.name) && !/female/i.test(v.name) ? 4 : WOMEN.test(v.name) ? -2 : 0) - (TOYS.test(v.name) ? 9 : 0);
}
let voice: SpeechSynthesisVoice | null = null;
function pick(): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null, top = 0;
  for (const v of window.speechSynthesis.getVoices()) { const n = voiceScore(v); if (n > top) { best = v; top = n; } }
  return best;
}
// Browsers load their voices in their own time, often better ones last.
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  try { window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener?.("voiceschanged", () => { voice = null; }); } catch { /* no voices here */ }
}

/** One breath at a time, the way he says it: the foul, the yards, the down. */
export const breaths = (text: string): string[] => text.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()).filter(Boolean) ?? (text.trim() ? [text.trim()] : []);

/** Whoever is speaking now. Anything still to come from an older one is not said. */
let turn = 0;
/** Browsers drop a voice, and never say that it ended, when nothing holds on to it. */
let held: SpeechSynthesisUtterance | null = null;
/**
 * Reads a text breath by breath, with a pause between. `done` comes once, after the last word, or when the voice fails or
 * hangs. Returns false when there is no voice.
 */
function speak(text: string, how: { rate: number; pitch: number; volume: number; pause: number }, done: () => void): boolean {
  voice ??= pick();
  if (!voice) return false;
  const mine = ++turn, parts = breaths(text), by = voice;
  window.speechSynthesis.cancel();
  const next = (i: number) => {
    if (mine !== turn) return;
    if (i >= parts.length) { held = null; done(); return; }
    let over = false;
    const on = () => { if (over) return; over = true; window.clearTimeout(id); window.setTimeout(() => next(i + 1), i + 1 < parts.length ? how.pause : 0); };
    // A voice that never says it is done must not stop the game.
    const id = window.setTimeout(on, 4000 + parts[i].length * 130);
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.voice = by;
    u.lang = by.lang;
    u.rate = how.rate;
    // He starts high and comes down on the last word that matters.
    u.pitch = Math.max(0.5, how.pitch + (i === 0 ? 0.04 : i === parts.length - 1 ? -0.05 : 0));
    u.volume = how.volume;
    u.onend = on;
    u.onerror = on;
    held = u;
    window.speechSynthesis.speak(u);
  };
  // Straight after a cancel some browsers swallow the first words.
  window.setTimeout(() => next(0), 60);
  return true;
}
/** The referee. `done` is called when he has finished; false means nobody speaks and `done` never comes. */
export function announce(text: string, seed = 0, done: () => void = () => undefined): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const level = loadSoundLevel();
  if (level === "off") return false;
  try {
    // Each crew chief has his own way of talking: a little higher or lower, a little quicker or slower.
    return speak(text, { rate: 0.94 + (seed % 3) * 0.03, pitch: 0.84 + (seed % 4) * 0.05, volume: level === "low" ? 0.18 : 0.42, pause: 240 }, done);
  } catch {
    return false; // no voices here: the caption is enough
  }
}
/** Reads one line of a show, then says so. Without a voice it waits about as long as the line takes to read. Returns the way to stop it. */
export function say(text: string, pitch: number, done: () => void): () => void {
  let over = false;
  const end = () => { if (!over) { over = true; window.clearTimeout(id); done(); } };
  let id = window.setTimeout(end, 1400 + text.length * 62);
  const level = loadSoundLevel();
  try {
    if (level !== "off" && "speechSynthesis" in window && speak(text, { rate: 1, pitch, volume: level === "low" ? 0.4 : 0.9, pause: 90 }, end)) {
      window.clearTimeout(id);
      id = window.setTimeout(end, 9000 + text.length * 160);
    }
  } catch { /* the words are on screen */ }
  return () => { over = true; window.clearTimeout(id); hush(); };
}
export const hush = () => { turn++; held = null; try { window.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } };
void held;
