/**
 * The ground on game day: air horns, cowbells, thundersticks, an organ, drumlines, fingers in mouths, fireworks, and the stands in
 * more moods. One recording (public/sounds/gridiron/ground.mp3, made by scripts/gridiron/ground.py), and where each sound is in it.
 */
import type { Rack } from "./gmFieldSfx";
import list from "./gmGround.json";
import { clip } from "./gmSamples";
import { Bag } from "./gmVoices";

export interface GroundSound { name: string; at: number; len: number }
export const GROUND = list as GroundSound[];
/** How loud each family is against the crowd. */
const LEVEL: Record<string, number> = { airhorn: 0.05, cowbell: 0.055, sticks: 0.12, stomp: 0.2, build: 0.16, organ: 0.085, drumline: 0.09, fingers: 0.04, firework: 0.26, cannon: 0.4, rattle: 0.05, foghorn: 0.14, rise: 0.34, pop: 0.32, moan: 0.3, wow: 0.3, boo: 0.24, deep: 0.36 };
const family = (name: string) => name.replace(/\d+$/, "");
const bags = new Map<string, Bag<GroundSound>>();
/** One of a family, never the one heard last. Gives its length, or 0 when the recording is not there. */
export function ground(rack: Rack, kind: keyof typeof LEVEL | string, power = 1, wait = 0, pan = (Math.random() - 0.5) * 1.3): number {
  const buffer = clip(rack.ac, "ground"), all = GROUND.filter((g) => family(g.name) === kind);
  if (!buffer || !all.length) return 0;
  let bag = bags.get(kind);
  if (!bag) bags.set(kind, (bag = new Bag(all)));
  const g = bag.next(), v = rack.voice((LEVEL[kind] ?? 0.1) * power, pan), s = rack.ac.createBufferSource(), rate = 0.96 + Math.random() * 0.08, t = rack.ac.currentTime + 0.006 + wait;
  s.buffer = buffer; s.playbackRate.value = rate; s.connect(v.out);
  v.run(s, t, t + g.len / rate, g.at);
  return g.len / rate;
}
/** What might be heard next. `tense` is a down that matters with the visitors at the line. */
export const TENSE = ["sticks", "airhorn", "stomp", "cowbell", "rise", "build", "fingers", "rattle"] as const;
export const EASY = ["organ", "drumline", "fingers", "stomp", "cowbell", "organ", "drumline"] as const;
