/**
 * The recorded stadium: crowds, weather, pads and the officials. All CC0, listed in public/sounds/gridiron/CREDITS.md.
 * Clips load once per audio context, when a game is entered. Until a clip has arrived `clip` is null and nothing is heard.
 */
import type { SkySound } from "./gmSky";

const FILES = ["crowd", "murmur", "roar", "cheer", "cheer2", "groan", "gasp", "boo", "drums", "whistle", "horn", "hit1", "hit2", "hit3", "turf1", "turf2", "kick", "voices", "calls", "ground", "wall"] as const;
/** Fetched only on a day that needs them. */
type Later = `sky-${SkySound}` | "thunder1" | "thunder2" | "thunder3" | `steps-${"snow" | "wet" | "dust"}` | "dive-snow" | "dive-wet";
export type Clip = (typeof FILES)[number] | Later;

const store = new WeakMap<BaseAudioContext, { clips: Map<Clip, AudioBuffer>; ready: Promise<void> }>();

/** Safe to call often. Resolves when every clip has arrived or failed; a failed one is simply never heard. */
export function loadClips(ac: BaseAudioContext): Promise<void> {
  const have = store.get(ac);
  if (have) return have.ready;
  const clips = new Map<Clip, AudioBuffer>();
  const one = async (name: Clip) => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sounds/gridiron/${name}.mp3`);
      if (res.ok) clips.set(name, await ac.decodeAudioData(await res.arrayBuffer()));
    } catch {
      /* offline or undecodable: the game plays on without it */
    }
  };
  const ready = Promise.all(FILES.map(one)).then(() => {
    // Nothing arrived at all: let the next game try again.
    if (!clips.size) store.delete(ac);
  });
  store.set(ac, { clips, ready });
  return ready;
}
/** One more clip, when the weather calls for it. True when it is there. */
const asked = new WeakMap<BaseAudioContext, Map<Later, Promise<boolean>>>();
export function loadLater(ac: BaseAudioContext, name: Later): Promise<boolean> {
  const mine = asked.get(ac) ?? new Map<Later, Promise<boolean>>();
  asked.set(ac, mine);
  if (!mine.has(name)) mine.set(name, (async () => {
    await loadClips(ac);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sounds/gridiron/${name}.mp3`), clips = store.get(ac)?.clips;
      if (res.ok && clips) { clips.set(name, await ac.decodeAudioData(await res.arrayBuffer())); return true; }
    } catch { /* it is only not heard */ }
    mine.delete(name);
    return false;
  })());
  return mine.get(name)!;
}
export const clip = (ac: BaseAudioContext, name: Clip): AudioBuffer | null => store.get(ac)?.clips.get(name) ?? null;

/** Plays a clip once into `out`, `wait` seconds from now. False when it has not loaded. */
export function playClip(ac: BaseAudioContext, name: Clip, out: AudioNode, wait = 0, rate = 1): AudioBufferSourceNode | null {
  const buffer = clip(ac, name);
  if (!buffer) return null;
  const s = ac.createBufferSource();
  s.buffer = buffer;
  s.playbackRate.value = rate;
  s.connect(out);
  s.start(ac.currentTime + 0.006 + wait);
  return s;
}
