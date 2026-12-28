import { HOME_THEME } from "../../lib/audio";

/** What a song looks and moves like on the record (Record.tsx). */
export interface Bands { bass: number; voice: number; high: number; beat: number }
const PER_SECOND = 20;

/** The file scripts/radio-bands.mjs wrote for it. */
export const bandsFile = (file: string) => file.split("/").pop()!.replace(/\.mp3$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const store = new Map<string, Uint8Array | null>();
/** Asked for once; until it is there the record turns and does not dance. */
export function loadBands(file: string) {
  if (!file || store.has(file)) return;
  store.set(file, null);
  void fetch(`${import.meta.env.BASE_URL}music/bands/${bandsFile(file)}.bin`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => void store.set(file, new Uint8Array(b)))
    .catch(() => undefined);
}
export function readBands(d: Uint8Array | null | undefined, at: number, out: Bands): Bands {
  const x = at * PER_SECOND, i = Math.floor(x), k = x - i;
  if (!d || i < 0 || (i + 2) * 4 > d.length) { out.bass = out.voice = out.high = out.beat = 0; return out; }
  const v = (n: number) => (d[i * 4 + n] * (1 - k) + d[(i + 1) * 4 + n] * k) / 255;
  out.bass = v(0);
  out.voice = v(1);
  out.high = v(2);
  out.beat = d[i * 4 + 3] / 255;
  return out;
}
export const bandsAt = (file: string, at: number, out: Bands) => readBands(store.get(file), at, out);

/** The label's two colors. By name, so that a song always looks the same; the rest get theirs from their name. */
const LOOKS: Record<string, [string, string]> = {
  [HOME_THEME]: ["#ff8a66", "#a893ff"], bubbles: ["#4cc9f0", "#ff9ecb"], "one-night-in-france": ["#e85d75", "#3d5a98"], "tranquil-mindscape": ["#6fcf97", "#2d9cdb"], "tokyo-sunset": ["#ff6b4a", "#ffb347"],
  doodles: ["#ffd23f", "#3bceac"], "warm-fuzz": ["#f4a261", "#c8553d"], "calm-currents": ["#2ec4b6", "#3a86ff"], lucid: ["#c77dff", "#5e60ce"], "walking-away": ["#8fa3bf", "#e0a458"], shimmer: ["#f7d6e0", "#7bdff2"], "still-life": ["#a3b18a", "#dda15e"], "theta-frequency": ["#7209b7", "#4cc9f0"],
};
export function lookOf(file: string): [string, string] {
  const key = LOOKS[file] ?? LOOKS[bandsFile(file)];
  if (key) return key;
  let h = 0;
  for (const c of file) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return [`hsl(${hue} 78% 60%)`, `hsl(${(hue + 60 + (h % 90)) % 360} 70% 52%)`];
}
