/**
 * The people in the booth of a channel, and the noises its scorebug makes. The voices are synthetic (scripts/gridiron/booth.py), so nobody
 * is imitated. How loud they are talking can be read at any moment, and that is what moves the meter on the screen. The player says whether anybody talks, and who has
 * the right of way: the voices, the effects, or both of them, with the effects stepping back while somebody talks.
 */
import { openSfxBed } from "../../../../lib/sfx";
import { loadSoundLevel } from "../../gmAmbience";
import { airHit, type AirCue } from "../../gmShowSfx";
import { loadSettings } from "../settings";
import type { AirPack, Line } from "./engine";
import told from "./booth.json";

export interface Clip { on: string; who: string; say: string; at: number; len: number; /** Without the room it is said in. */ said: number }
export const CLIPS = told as Record<AirPack, Clip[]>;
const files = new Map<AirPack, Promise<ArrayBuffer | null>>(), ready = new WeakMap<BaseAudioContext, Map<AirPack, AudioBuffer>>();
const file = (p: AirPack) => {
  let f = files.get(p);
  if (!f) files.set(p, (f = fetch(`${import.meta.env.BASE_URL}sounds/gridiron/booth-${p}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => { files.delete(p); return null; })));
  return f;
};
const turn = new Map<string, number>();
let now: { until: number; rank: number; stop: () => void; meter: AnalyserNode; ac: BaseAudioContext } | null = null;
let asked = 0;
/** Somebody is talking. */
export const talking = () => !!now && now.ac.currentTime < now.until;
const wave = new Uint8Array(256);
/** How loud, 0 to 1: read from the sound itself. */
export function voiceLevel(): number {
  if (!now || !talking()) return 0;
  now.meter.getByteTimeDomainData(wave);
  let sum = 0;
  for (const v of wave) sum += (v - 128) ** 2;
  return Math.min(1, Math.sqrt(sum / wave.length) / 34);
}
/** The next line of this kind, unless something that matters more is being said. True when it will be heard. */
export function say(pack: AirPack, on: Line, rank: number): boolean {
  if (!loadSettings().commentary) return false;
  if (talking() && now!.rank >= rank) return false;
  const list = CLIPS[pack]?.filter((c) => c.on === on) ?? [], key = `${pack}${on}`, n = turn.get(key) ?? 0, clip = list[n % Math.max(1, list.length)], k = { off: 0, low: 0.45, full: 1 }[loadSoundLevel()];
  if (!clip || !k) return false;
  turn.set(key, n + 1);
  const bed = openSfxBed(0.95 * k), mine = ++asked, due = performance.now();
  if (!bed) return false;
  const { ac, out } = bed, all = ready.get(ac) ?? new Map<AirPack, AudioBuffer>();
  ready.set(ac, all);
  void (async () => {
    try {
      let b = all.get(pack);
      if (!b) { const raw = await file(pack); if (raw) all.set(pack, (b = await ac.decodeAudioData(raw.slice(0)))); }
      // Late is worse than not at all: nobody calls a play that is over.
      if (!b || mine !== asked || performance.now() - due > 1600) { bed.stop(); return; }
      now?.stop();
      const s = ac.createBufferSource(), g = ac.createGain(), meter = ac.createAnalyser(), t = ac.currentTime + 0.02;
      meter.fftSize = 256; s.buffer = b; s.connect(g).connect(meter).connect(out); s.start(t, clip.at, clip.len);
      let over = false;
      const stop = () => { if (over) return; over = true; g.gain.setTargetAtTime(0, ac.currentTime, 0.04); window.setTimeout(() => { try { s.stop(); } catch { /* it has ended */ } bed.stop(); }, 220); };
      now = { until: t + clip.said, rank, stop, meter, ac };
      s.onended = () => { if (!over) { over = true; bed.stop(); } };
    } catch { bed.stop(); }
  })();
  return true;
}
/** One of the channel's own noises. With the voices first it is only heard when nobody talks; otherwise it steps back for them. */
export function hit(pack: AirPack, cue: AirCue, speaks = false) {
  const { booth, commentary } = loadSettings(), busy = speaks || talking();
  if (booth === "voices" && busy) return;
  airHit(pack, cue, !commentary ? 1.25 : busy ? 0.45 : 1);
}
/** The show is over, or somebody left. */
export const quiet = () => { asked++; now?.stop(); now = null; };
/** Fetched when the channel comes on, so that the first word is not late. */
export const warm = (pack: AirPack) => { if (loadSettings().commentary) void file(pack); };
