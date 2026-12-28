/** Plays the score of an opening in time with its picture, with the piece of the season before and after it. The recordings are listed in public/sounds/gridiron/hooks/CREDITS.md. */
import { openSfxBed } from "../../lib/sfx";
import { barOf, type Package } from "./broadcast/hook/plan";
import type { ThemeId } from "./broadcast/themes";
import { loadSoundLevel } from "./gmAmbience";

const kept = new WeakMap<BaseAudioContext, Map<string, Promise<AudioBuffer | null>>>();
function load(ac: BaseAudioContext, name: string): Promise<AudioBuffer | null> {
  const all = kept.get(ac) ?? new Map<string, Promise<AudioBuffer | null>>();
  kept.set(ac, all);
  let one = all.get(name);
  if (!one) all.set(name, (one = fetch(`${import.meta.env.BASE_URL}sounds/gridiron/hooks/${name}.mp3`).then(async (r) => (r.ok ? ac.decodeAudioData(await r.arrayBuffer()) : null)).catch(() => { all.delete(name); return null; })));
  return one;
}
/** Starts at bar `from` and returns a way to stop. If the file is late it comes in where the picture is by then. */
export function startHook(net: Package, season: ThemeId, from = 0, vol = 1): () => void {
  const level = { off: 0, low: 0.4, full: 0.8 }[loadSoundLevel()] * vol, bed = level ? openSfxBed(level) : null;
  if (!bed) return () => undefined;
  const { ac, out } = bed, born = ac.currentTime + 0.03, bar = barOf(net), gain = ac.createGain(), nodes: AudioBufferSourceNode[] = [];
  let over = false;
  gain.connect(out);
  /** Bar `bars` of the opening to bar `until`, from `skip` seconds into the recording. */
  const put = (b: AudioBuffer | null, bars: number, volume: number, skip = 0, until?: number) => {
    if (!b || over) return;
    const due = born + (bars - from) * bar, at = Math.max(due, ac.currentTime + 0.01), into = skip + at - due, end = until === undefined ? undefined : born + (until - from) * bar;
    if (into >= b.duration - 0.05 || (end !== undefined && at >= end)) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; g.gain.setValueAtTime(volume, at);
    if (end !== undefined) { g.gain.setTargetAtTime(0, end - 0.02, 0.07); }
    s.connect(g).connect(gain); s.start(at, into);
    if (end !== undefined) s.stop(end + 0.6);
    nodes.push(s);
  };
  if (season === "regular") void load(ac, net).then((b) => put(b, from, 1, from * bar));
  else {
    // The season has the first bar and the last, on the cuts; the station has everything between them.
    const first = Math.max(1, from);
    void load(ac, net).then((b) => put(b, first, 1, first * bar, 7));
    void load(ac, `season-${season}`).then((b) => { if (from < 1) put(b, 0, 1, 0, 1); put(b, 7, 1); });
  }
  return () => {
    if (over) return;
    over = true;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.09);
    window.setTimeout(() => { for (const s of nodes) { try { s.stop(); } catch { /* it has already ended */ } } gain.disconnect(); bed.stop(); }, 500);
  };
}
