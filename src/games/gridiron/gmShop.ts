/**
 * What a player has made for himself on the front page: plays, and gear to wear. It belongs to him and not to a save, so every
 * franchise and every life can use it. Kept on this device, and on his Zuno profile when he is signed in.
 */
import { useSyncExternalStore } from "react";
import { openShelf, writeShelf } from "../../lib/profile";
import { parseCustomPlays, serializeCustomPlays, type CustomPlay } from "./gmCustomPlays";
import { readGear, type Gear } from "./gmGear";
import { BENCH, KINDS, onlyKind, type Kind } from "./gmPieces";
import { lendPlays } from "./gmPlaybook";

export interface Outfit { id: string; name: string; gear: Partial<Gear>; at: number }
/** One thing off the bench: a facemask, a pair of gloves. */
export interface Piece { id: string; name: string; kind: Kind; gear: Partial<Gear>; at: number }
/** `gone` remembers what was thrown away, so that another device does not bring it back. */
export interface Shop { plays: CustomPlay[]; outfits: Outfit[]; pieces: Piece[]; when: Record<string, number>; gone: Record<string, number> }
export const MOST_OUTFITS = 60, MOST_PIECES = 160;
const KEY = "gridiron.shop", GONE_FOR = 1000 * 60 * 60 * 24 * 365;
const empty = (): Shop => ({ plays: [], outfits: [], pieces: [], when: {}, gone: {} });
const times = (v: unknown): Record<string, number> => Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).filter(([k, t]) => k.length <= 80 && typeof t === "number" && Number.isFinite(t)).slice(0, 1200));
export function readShop(text: string | null): Shop {
  if (!text) return empty();
  try {
    const x = JSON.parse(text) as Partial<Shop> | null;
    if (!x || typeof x !== "object") return empty();
    const outfits = (Array.isArray(x.outfits) ? x.outfits : []).flatMap((o) => { const gear = readGear(o?.gear); return gear && typeof o.id === "string" && typeof o.name === "string" ? [{ id: o.id.slice(0, 40), name: o.name.slice(0, 28), gear, at: Number(o.at) || 0 }] : []; }).slice(0, MOST_OUTFITS);
    const pieces = (Array.isArray(x.pieces) ? x.pieces : []).flatMap((o) => (o && KINDS.includes(o.kind) && typeof o.id === "string" && typeof o.name === "string" ? [{ id: o.id.slice(0, 40), name: o.name.slice(0, 28), kind: o.kind, gear: onlyKind(o.kind, readGear(o.gear) ?? {}), at: Number(o.at) || 0 }] : [])).slice(0, MOST_PIECES);
    return { plays: parseCustomPlays(x.plays ?? []).plays, outfits, pieces, when: times(x.when), gone: times(x.gone) };
  } catch { return empty(); }
}
export const writeShop = (s: Shop): string => JSON.stringify({ plays: serializeCustomPlays(s.plays).plays, outfits: s.outfits, pieces: s.pieces, when: s.when, gone: s.gone });
/** Two copies into one: of each thing the newer, and what was thrown away later than it was made stays away. */
export function joinShops(a: Shop, b: Shop, now = Date.now()): Shop {
  const gone: Record<string, number> = {}, when: Record<string, number> = {};
  for (const x of [a.gone, b.gone]) for (const [k, t] of Object.entries(x)) if (now - t < GONE_FOR) gone[k] = Math.max(gone[k] ?? 0, t);
  const plays = new Map<string, CustomPlay>(), outfits = new Map<string, Outfit>(), pieces = new Map<string, Piece>();
  for (const s of [a, b]) {
    for (const p of s.plays) { const t = s.when[p.id] ?? 0; if (!plays.has(p.id) || t > (when[p.id] ?? 0)) { plays.set(p.id, p); when[p.id] = t; } }
    for (const o of s.outfits) if ((outfits.get(o.id)?.at ?? -1) < o.at) outfits.set(o.id, o);
    for (const o of s.pieces) if ((pieces.get(o.id)?.at ?? -1) < o.at) pieces.set(o.id, o);
  }
  for (const [id] of plays) if ((gone[id] ?? -1) >= (when[id] ?? 0)) { plays.delete(id); delete when[id]; }
  for (const [id, o] of outfits) if ((gone[id] ?? -1) >= o.at) outfits.delete(id);
  for (const [id, o] of pieces) if ((gone[id] ?? -1) >= o.at) pieces.delete(id);
  return { plays: parseCustomPlays([...plays.values()]).plays, outfits: [...outfits.values()].sort((x, y) => y.at - x.at).slice(0, MOST_OUTFITS), pieces: [...pieces.values()].sort((x, y) => y.at - x.at).slice(0, MOST_PIECES), when, gone };
}

const read = (): Shop => { try { return readShop(typeof localStorage === "undefined" ? null : localStorage.getItem(KEY)); } catch { return empty(); } };
let shop: Shop | null = null, opened = false;
const hearers = new Set<() => void>();
export const shopNow = (): Shop => (shop ??= read());
function keep(next: Shop, send: boolean) {
  shop = next;
  const text = writeShop(next);
  try { localStorage.setItem(KEY, text); } catch { /* it lasts until the page is closed */ }
  hearers.forEach((f) => f());
  if (send) void writeShelf("gridiron", text);
}
/** Starts listening to the profile. Safe to call often. */
export function openShop() {
  if (opened) return;
  opened = true;
  lendPlays(extraPlays);
  openShelf("gridiron", (text) => { const mine = shopNow(), both = joinShops(mine, readShop(text)); keep(both, writeShop(both) !== text && (both.plays.length + both.outfits.length + both.pieces.length > 0 || text !== null)); });
}
export function useShop(): Shop { return useSyncExternalStore((f) => { openShop(); hearers.add(f); return () => void hearers.delete(f); }, shopNow, shopNow); }

export function savePlays(plays: CustomPlay[], now = Date.now()) {
  const was = shopNow(), old = new Map(was.plays.map((p) => [p.id, JSON.stringify(p)])), when = { ...was.when }, gone = { ...was.gone };
  for (const p of plays) if (old.get(p.id) !== JSON.stringify(p)) { when[p.id] = now; delete gone[p.id]; }
  for (const id of old.keys()) if (!plays.some((p) => p.id === id)) { gone[id] = now; delete when[id]; }
  keep({ ...was, plays, when, gone }, true);
}
export function saveOutfit(name: string, gear: Partial<Gear>, id?: string, now = Date.now()): Outfit | null {
  const was = shopNow(), clean = readGear(gear);
  if (!clean || (!id && was.outfits.length >= MOST_OUTFITS)) return null;
  const o: Outfit = { id: id ?? `o${now.toString(36)}${was.outfits.length}`, name: name.trim().slice(0, 28) || `Outfit ${was.outfits.length + 1}`, gear: clean, at: now }, gone = { ...was.gone };
  delete gone[o.id];
  keep({ ...was, gone, outfits: [o, ...was.outfits.filter((x) => x.id !== o.id)] }, true);
  return o;
}
export function dropOutfit(id: string, now = Date.now()) { const was = shopNow(); keep({ ...was, outfits: was.outfits.filter((x) => x.id !== id), gone: { ...was.gone, [id]: now } }, true); }
/** Keeps a piece. With an id it takes the place of the one it came from. */
export function savePiece(kind: Kind, name: string, gear: Partial<Gear>, id?: string, now = Date.now()): Piece | null {
  const was = shopNow();
  if (!id && was.pieces.length >= MOST_PIECES) return null;
  const o: Piece = { id: id ?? `g${now.toString(36)}${was.pieces.length}`, name: name.trim().slice(0, 28) || `${BENCH[kind].one} ${was.pieces.filter((x) => x.kind === kind).length + 1}`, kind, gear: onlyKind(kind, gear), at: now }, gone = { ...was.gone };
  delete gone[o.id];
  keep({ ...was, gone, pieces: [o, ...was.pieces.filter((x) => x.id !== o.id)] }, true);
  return o;
}
export function dropPiece(id: string, now = Date.now()) { const was = shopNow(); keep({ ...was, pieces: was.pieces.filter((x) => x.id !== id), gone: { ...was.gone, [id]: now } }, true); }
/** His plays that a save does not have already. A save's own play of the same number or name is the one it goes by. */
export function extraPlays(own: readonly CustomPlay[]): CustomPlay[] {
  const mine = shopNow().plays;
  if (!mine.length) return [];
  const ids = new Set(own.map((p) => p.id)), names = new Set(own.map((p) => `${p.unit}:${p.name.toLowerCase()}`));
  return mine.filter((p) => !ids.has(p.id) && !names.has(`${p.unit}:${p.name.toLowerCase()}`));
}
