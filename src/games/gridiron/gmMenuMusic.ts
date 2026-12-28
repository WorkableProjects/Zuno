/**
 * Music in the menus of Franchise and Road to Glory. The songs play one after another in a new order each visit, or a song of your
 * own does: that file stays in this browser and is never sent anywhere. Zuno Radio always goes first.
 */
import { useEffect, useSyncExternalStore } from "react";
import { fadeTo, GRIDIRON_SONGS, isRadioPlaying, shuffled, songUrl, subscribeMuted, underMenus } from "../../lib/audio";

const KEY = "zuno.gridiron.menumusic", DB = "zuno-gridiron-music";
export interface OwnSong { name: string; file: Blob }
let wanted = (() => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } })();
let menus = 0, audio: HTMLAudioElement | null = null, queue: string[] = [], now = "", own: OwnSong | null = null, ownUrl = "", said = "", asked = false, misses = 0;
const heard = new Set<() => void>();
const tell = () => { snap = { on: wanted, song: own ? own.name : GRIDIRON_SONGS.find((s) => s.file === now)?.title ?? "", own: !!own, said }; heard.forEach((f) => f()); };
let snap = { on: wanted, song: "", own: false, said: "" };

/** One thing kept in the browser's own database: the song somebody picked. */
function box<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((yes, no) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("song");
    open.onerror = () => no(open.error);
    open.onsuccess = () => { const t = open.result.transaction("song", mode), r = act(t.objectStore("song")); t.oncomplete = () => { open.result.close(); yes(r.result); }; t.onerror = () => no(t.error); };
  });
}
const should = () => wanted && menus > 0 && !isRadioPlaying() && underMenus() > 0;
function cue() {
  if (!audio) return;
  if (own) { ownUrl ||= URL.createObjectURL(own.file); audio.src = ownUrl; audio.loop = true; now = ""; }
  else {
    if (!queue.length) queue = shuffled(GRIDIRON_SONGS.map((s) => s.file), now);
    now = queue.pop()!;
    audio.src = songUrl(now); audio.loop = false;
  }
  audio.volume = 0;
  tell();
}
function sync(ms = 900) {
  if (typeof Audio === "undefined") return;
  if (!should()) { const a = audio; if (a && !a.paused) { const quiet = () => { if (!should()) a.pause(); }; fadeTo(a, 0, ms, quiet); window.setTimeout(quiet, ms + 250); } return; }
  if (!audio) {
    audio = new Audio();
    audio.addEventListener("ended", () => { cue(); sync(); });
    audio.addEventListener("playing", () => { misses = 0; });
    audio.addEventListener("error", () => { if (own) { said = "That file could not be played."; forget(); } else if (++misses < GRIDIRON_SONGS.length) { cue(); sync(); } });
    cue();
  }
  // Before the first press a browser plays nothing: the next one starts it.
  if (audio.paused) audio.play()?.catch(() => window.addEventListener("pointerdown", () => sync(), { once: true }));
  fadeTo(audio, underMenus(), ms);
}
export function setGmMusic(on: boolean) { wanted = on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* it lasts for this visit */ } tell(); sync(); }
export function nextGmSong() { if (!audio || own) return; cue(); sync(300); }
const drop = () => { if (ownUrl) URL.revokeObjectURL(ownUrl); ownUrl = ""; };
/** Plays a file of yours in place of the songs, after trying whether this browser can. */
export async function pickOwn(file: File) {
  const url = URL.createObjectURL(file), test = new Audio();
  const plays = await new Promise<boolean>((done) => { const t = window.setTimeout(() => done(false), 6000), end = (ok: boolean) => { window.clearTimeout(t); done(ok); }; test.preload = "auto"; test.oncanplay = () => end(true); test.onerror = () => end(false); test.src = url; });
  test.removeAttribute("src"); URL.revokeObjectURL(url);
  if (!plays) { said = "This browser cannot play that file. Songs bought with copy protection (.m4p) do not play here; an MP3, M4A or WAV does."; tell(); return; }
  drop();
  own = { name: file.name.replace(/\.[^.]+$/, ""), file }; said = "";
  await box("readwrite", (s) => s.put(own, "own")).catch(() => { said = "Playing now, but this browser would not keep it for next time."; });
  wanted = true;
  if (audio) cue();
  tell(); sync(300);
}
export function forget() { own = null; drop(); void box("readwrite", (s) => s.delete("own")).catch(() => undefined); if (audio) { cue(); sync(300); } tell(); }

/** Music while `on`: in the menus, and never over a game. */
export function useMenuMusic(on: boolean) {
  useEffect(() => {
    if (!on) return;
    menus++;
    const go = () => { if (menus > 0) sync(); };
    if (!asked && typeof indexedDB !== "undefined") { asked = true; void box<OwnSong | undefined>("readonly", (s) => s.get("own")).then((x) => { if (x?.file) { own = x; if (audio) cue(); tell(); } }).catch(() => undefined).finally(go); } else go();
    const off = subscribeMuted(() => sync(250));
    return () => { menus--; off(); sync(700); };
  }, [on]);
}
export const useGmMusic = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => snap, () => snap);
