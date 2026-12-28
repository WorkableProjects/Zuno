/**
 * Measures every song on Zuno Radio, so that the record can dance to it (src/components/console/Record.tsx): how strong the bass,
 * the voice and the high notes are, and how hard the beat hits, twenty times a second. Needs ffmpeg. Run it after adding a song:
 *
 *   node scripts/radio-bands.mjs
 *
 * Writes public/music/bands/<name>.bin: four bytes (bass, voice, highs, beat) for each twentieth of a second.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile), RATE = 22050, PER = 20, N = 1024, OUT = "public/music/bands";
mkdirSync(OUT, { recursive: true });
const src = readFileSync("src/lib/audio.ts", "utf8");
const files = ["background/Zuno Home.mp3", ...[...src.matchAll(/file: "(gridiron\/[^"]+)\.mp3"/g)].map((m) => `${m[1]}.mp3`), ...[...src.matchAll(/calm\("([^"]+)"/g)].map((m) => `background/${m[1]}.mp3`), ...[...src.matchAll(/older\("([^"]+)"/g)].map((m) => `Background Music/13+/${m[1]}.mp3`)];
const nameOf = (f) => f.split("/").pop().replace(/\.mp3$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr]; } }
  }
}
const BANDS = [[35, 170], [220, 2400], [3200, 10000]].map((b) => b.map((f) => Math.round((f * N) / RATE)));
/** The song's own loud and quiet become 0 to 255, so a soft one dances as much as a loud one. */
const level = (xs) => { const s = [...xs].sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.05)], hi = s[Math.floor(s.length * 0.98)] || 1; return xs.map((x) => Math.max(0, Math.min(255, Math.round(((x - lo) / Math.max(1e-9, hi - lo)) * 255)))); };

const todo = [...files];
await Promise.all([1, 2, 3].map(async () => {
  for (let f = todo.shift(); f; f = todo.shift()) {
    const { stdout } = await run("ffmpeg", ["-v", "error", "-i", `public/music/${f}`, "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"], { encoding: "buffer", maxBuffer: 1 << 28 });
    const pcm = new Int16Array(stdout.buffer, stdout.byteOffset, stdout.length >> 1), frames = Math.floor((pcm.length / RATE) * PER), out = [[], [], []], beat = [];
    let last = 0, mean = 0;
    for (let k = 0; k < frames; k++) {
      const at = Math.round((k / PER) * RATE) - N / 2, re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = ((pcm[at + i] ?? 0) / 32768) * win[i];
      fft(re, im);
      BANDS.forEach(([a, b], n) => { let e = 0; for (let i = a; i <= b; i++) e += Math.hypot(re[i], im[i]); out[n].push(Math.log1p(e / (b - a + 1) * 6)); });
      const now = out[0][k] * 1.6 + out[1][k], rise = Math.max(0, now - last);
      mean = mean * 0.95 + rise * 0.05;
      beat.push(rise > mean * 1.7 ? rise : 0);
      last = now;
    }
    const rows = [...out.map(level), level(beat)], buf = Buffer.alloc(frames * 4);
    for (let k = 0; k < frames; k++) for (let n = 0; n < 4; n++) buf[k * 4 + n] = rows[n][k];
    writeFileSync(`${OUT}/${nameOf(f)}.bin`, buf);
    console.log(nameOf(f), `${Math.round(buf.length / 1024)} KB`);
  }
}));
