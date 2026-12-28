/** Plays the score of an opening in time with its picture, and the season over it. The files come from scripts/gridiron/hooks.py. */
import { openSfxBed } from "../../lib/sfx";
import { barOf, SCORE, type Package } from "./broadcast/hook/plan";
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
/** How much faster or slower a motif on C runs to sit in the key of a score: never more than half an octave. */
export const tuned = (key: number) => { const up = ((key % 12) + 12) % 12; return 2 ** ((up > 6 ? up - 12 : up) / 12); };

/** Starts at bar `from` and returns a way to stop. If the file is late it comes in where the picture is by then. */
export function startHook(net: Package, season: ThemeId, from = 0, vol = 1): () => void {
  const level = { off: 0, low: 0.4, full: 0.8 }[loadSoundLevel()] * vol, bed = level ? openSfxBed(level) : null;
  if (!bed) return () => undefined;
  const { ac, out } = bed, born = ac.currentTime + 0.03, bar = barOf(net), gain = ac.createGain(), nodes: AudioBufferSourceNode[] = [];
  let over = false;
  gain.connect(out);
  const put = (b: AudioBuffer | null, bars: number, volume: number, rate = 1, skip = 0) => {
    if (!b || over) return;
    const due = born + (bars - from) * bar, late = Math.max(0, ac.currentTime + 0.01 - due), into = skip + late * rate;
    if (into >= b.duration - 0.05) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = volume;
    s.connect(g).connect(gain); s.start(Math.max(due, ac.currentTime + 0.01), into);
    nodes.push(s);
  };
  void load(ac, net).then((b) => put(b, from, 1, 1, from * bar));
  if (season !== "regular") {
    const rate = tuned(SCORE[net][1]);
    void load(ac, `season-${season}`).then((b) => { if (from < 1) put(b, 0, 0.95, rate); put(b, 7, 0.6, rate); });
    void load(ac, `tick-${season}`).then((b) => { for (let q = Math.max(4, from * 4); q < 32; q++) put(b, q / 4, q % 2 ? 0.34 : 0.2); });
  }
  return () => {
    if (over) return;
    over = true;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.09);
    window.setTimeout(() => { for (const s of nodes) { try { s.stop(); } catch { /* it has already ended */ } } gain.disconnect(); bed.stop(); }, 500);
  };
}
