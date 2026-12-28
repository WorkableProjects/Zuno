/**
 * His own voice at the line: "Set" and "Hut", recorded once and heard on every snap he takes, and as many whole cadences and calls as
 * he likes. Each is cut to what was said, kept on this device only, and never sent anywhere. Without them the recorded voices are used.
 */
export interface OwnWord { rate: number; pcm: Float32Array }
export type Word = "set" | "hut";
const DB = "zuno-gridiron-voice", STORE = "words";
const have: Partial<Record<Word, OwnWord>> = {}, made = new WeakMap<BaseAudioContext, Partial<Record<Word, AudioBuffer>>>();
let whose = -1, now = -2, asked = false;

const db = () => new Promise<IDBDatabase | null>((ok) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
export async function loadOwn(): Promise<Word[]> {
  if (!asked) {
    asked = true;
    const d = await db();
    if (d) await new Promise<void>((done) => { const s = d.transaction(STORE).objectStore(STORE); let left = 2; for (const w of ["set", "hut"] as const) { const r = s.get(w); r.onsuccess = r.onerror = () => { if (r.result) have[w] = r.result as OwnWord; if (!--left) done(); }; } });
  }
  return (Object.keys(have) as Word[]);
}
export async function keepOwn(w: Word, x: OwnWord | null): Promise<boolean> {
  if (x) have[w] = x; else delete have[w];
  const d = await db();
  if (!d) return false;
  return new Promise((ok) => { const t = d.transaction(STORE, "readwrite"); if (x) t.objectStore(STORE).put(x, w); else t.objectStore(STORE).delete(w); t.oncomplete = () => ok(true); t.onerror = () => ok(false); });
}
/** Whose voice it is, by his id, and who has the ball at the line now. */
export const ownerOf = (id: number) => { whose = id; };
export const atTheLine = (id: number) => { now = id; };
/** The word in his own voice, if this is him and he has recorded it. */
export function ownWord(ac: BaseAudioContext, w: Word): AudioBuffer | null {
  const x = whose === now ? have[w] : undefined;
  if (!x) return null;
  const mine = made.get(ac) ?? {};
  made.set(ac, mine);
  const had = mine[w];
  if (had && had.length === x.pcm.length) return had;
  const b = ac.createBuffer(1, x.pcm.length, x.rate);
  b.copyToChannel(x.pcm as Float32Array<ArrayBuffer>, 0);
  return (mine[w] = b);
}
// ---------- recordings by number: whole cadences, and what he shouts when he changes something ----------
export interface Take { id: number; name: string; rate: number; pcm: Float32Array }
const takes = new Map<number, Take>(), bufs = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();
let read: Promise<Take[]> | null = null;
export const MOST_TAKES = 60;
/** Every recording on this device, oldest first. */
export function loadTakes(): Promise<Take[]> {
  return (read ??= (async () => {
    const d = await db();
    if (d) await new Promise<void>((done) => { const s = d.transaction(STORE).objectStore(STORE), k = s.getAllKeys(); k.onerror = () => done(); k.onsuccess = () => { const mine = k.result.filter((x) => typeof x === "string" && x.startsWith("take-")); let left = mine.length; if (!left) done(); for (const key of mine) { const r = s.get(key); r.onsuccess = r.onerror = () => { const x = r.result as Take | undefined; if (x?.pcm?.length) takes.set(x.id, x); if (!--left) done(); }; } }; });
    return [...takes.values()].sort((a, b) => a.id - b.id);
  })()).then(() => [...takes.values()].sort((a, b) => a.id - b.id));
}
export const takeNow = (id: number): Take | null => takes.get(id) ?? null;
async function put(id: number, x: Take | null): Promise<boolean> {
  const d = await db();
  if (!d) return false;
  return new Promise((ok) => { const t = d.transaction(STORE, "readwrite"); if (x) t.objectStore(STORE).put(x, `take-${id}`); else t.objectStore(STORE).delete(`take-${id}`); t.oncomplete = () => ok(true); t.onerror = () => ok(false); });
}
/** Keeps one. `kept` is false when this device would not store it: it is there until the page is closed. */
export async function keepTake(x: OwnWord, name: string): Promise<{ take: Take; kept: boolean } | null> {
  await loadTakes();
  if (takes.size >= MOST_TAKES) return null;
  const take: Take = { id: Math.max(0, ...takes.keys()) + 1, name: name.trim().slice(0, 28) || "Take", rate: x.rate, pcm: x.pcm };
  takes.set(take.id, take);
  return { take, kept: await put(take.id, take) };
}
export async function nameTake(id: number, name: string) { const x = takes.get(id); if (x && name.trim()) { x.name = name.trim().slice(0, 28); await put(id, x); } }
export async function dropTake(id: number) { takes.delete(id); await put(id, null); }
export function takeBuffer(ac: BaseAudioContext, id: number): AudioBuffer | null {
  const x = takes.get(id);
  if (!x) return null;
  const mine = bufs.get(ac) ?? new Map<number, AudioBuffer>();
  bufs.set(ac, mine);
  const had = mine.get(id);
  if (had && had.length === x.pcm.length) return had;
  const b = ac.createBuffer(1, x.pcm.length, x.rate);
  b.copyToChannel(x.pcm as Float32Array<ArrayBuffer>, 0);
  mine.set(id, b);
  return b;
}
/** From the first loud moment to the last, a breath on either side, and as loud as the others. Null when there is nothing in it. */
export function trim(pcm: Float32Array, rate: number, most = 1.1): Float32Array | null {
  let top = 0;
  for (const v of pcm) top = Math.max(top, Math.abs(v));
  if (top < 0.02) return null;
  const line = top * 0.16, pad = Math.round(rate * 0.025);
  let a = 0, b = pcm.length - 1;
  while (a < b && Math.abs(pcm[a]) < line) a++;
  while (b > a && Math.abs(pcm[b]) < line) b--;
  const out = pcm.slice(Math.max(0, a - pad), Math.min(pcm.length, Math.min(b + pad * 3, a + rate * most))), k = 0.9 / top, soft = Math.min(out.length / 2, rate * 0.008);
  for (let i = 0; i < out.length; i++) out[i] *= k * Math.min(1, i / soft, (out.length - 1 - i) / soft);
  return out.length > rate * 0.06 ? out : null;
}
export const canRecord = () => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
/** Listens for `ms` and hands back the word. Throws when the microphone is refused. */
export async function record(ms = 1600, most = 1.1): Promise<OwnWord | null> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  try {
    const r = new MediaRecorder(mic), parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const over = new Promise<void>((ok) => { r.onstop = () => ok(); });
    r.start();
    await new Promise((ok) => setTimeout(ok, ms));
    r.stop();
    await over;
    const ac = new AudioContext();
    try { const b = await ac.decodeAudioData(await new Blob(parts, { type: r.mimeType }).arrayBuffer()), pcm = trim(b.getChannelData(0), b.sampleRate, most); return pcm && { rate: b.sampleRate, pcm }; } finally { void ac.close(); }
  } finally { for (const t of mic.getTracks()) t.stop(); }
}
export function hearOwn(x: OwnWord) { const ac = new AudioContext(), s = ac.createBufferSource(), b = ac.createBuffer(1, x.pcm.length, x.rate); b.copyToChannel(x.pcm as Float32Array<ArrayBuffer>, 0); s.buffer = b; s.connect(ac.destination); s.onended = () => void ac.close(); s.start(); }
export const ownNow = (w: Word) => have[w] ?? null;
