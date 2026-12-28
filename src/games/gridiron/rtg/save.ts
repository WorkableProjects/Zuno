/** Three lives, each in a file of its own. Franchise saves are never opened, moved or changed from here. */
import type { Life } from "./life";
import { CHAPTER_NAMES, man, teamWord } from "./life";

const DB = "zuno-gridiron-road", STORE = "lives";
export const LIVES = [1, 2, 3] as const;
export interface LifeInfo { slot: number; name: string; num: number; where: string; chapter: Life["chapter"]; age: number; colors: [string, string]; at: number }

const open = () => new Promise<IDBDatabase | null>((ok) => {
  try {
    if (typeof indexedDB === "undefined") return ok(null);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
});
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<{ ok: boolean; value: T | null }> {
  const db = await open();
  if (!db) return { ok: false, value: null };
  return new Promise((done) => {
    let value: T | null = null;
    const tx = db.transaction(STORE, mode), r = f(tx.objectStore(STORE));
    r.onsuccess = () => { value = r.result as T; };
    // Only when it is really on the disk.
    tx.oncomplete = () => { db.close(); done({ ok: true, value }); };
    tx.onerror = tx.onabort = () => { db.close(); done({ ok: false, value: null }); };
  });
}
export async function saveLife(slot: number, l: Life): Promise<boolean> { l.updatedAt = Date.now(); return (await run("readwrite", (s) => s.put(l, slot))).ok; }
export async function loadLife(slot: number): Promise<Life | null> { const { value } = await run<Life>("readonly", (s) => s.get(slot)); if (value?.v !== 1 || !value.world?.players[value.man]) return null; value.deeds ??= {}; value.signature ??= null; value.bridge ??= null; return value; }
export const dropLife = (slot: number) => run("readwrite", (s) => s.delete(slot));
export async function listLives(): Promise<Array<LifeInfo | null>> {
  return Promise.all(LIVES.map(async (slot) => {
    const l = await loadLife(slot).catch(() => null);
    if (!l) return null;
    const p = man(l), t = l.world!.teams[l.world!.userTeam];
    return { slot, name: `${p.first} ${p.last}`, num: p.num, where: l.chapter === "over" ? CHAPTER_NAMES.over : teamWord(t), chapter: l.chapter, age: p.age, colors: t.colors, at: l.updatedAt };
  }));
}
