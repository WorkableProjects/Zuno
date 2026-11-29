/**
 * Tidewater 5.0: the Sunken Archive mystery chain (bottle notes), Fishdex collections and the trophy room.
 * Pure functions over the save. This file only takes types from twEngine so twEngine can import it.
 */
import { reportEvent } from "../../lib/achievements";
import { ARCHIVE_LEGEND_ID, BIOMES, COLLECTION_COLORS, COLLECTION_STEPS, COLLECTION_TITLES, SPECIES, type Species } from "./twData";
import type { Catch, Pet, TwSave } from "./twEngine";

export { ARCHIVE_LEGEND_ID };

// ---------------------------------------------------------------------------
// Bottle notes

export interface ArchiveNote {
  id: string;
  title: string;
  text: string;
}
export const ARCHIVE_NOTES: ArchiveNote[] = [
  { id: "note1", title: "Ledger page", text: "Day 41. The Abyss stopped moving. We lowered the lamps and something below lowered theirs back." },
  { id: "note2", title: "Cork-stopped letter", text: "To whoever finds this: the library did not sink. It was lowered, shelf by shelf, so the tide could not read it." },
  { id: "note3", title: "Salt-stained map", text: "The way down is marked with three lamps in a row. Follow the cold current past the last of the whales." },
  { id: "note4", title: "Archivist's reminder", text: "Do not fish the stacks in daylight. The Archivist only rises for those who have read every page." },
  { id: "note5", title: "Torn catalogue card", text: "Subject: The Archivist. Kept by: itself. Last borrowed: never. Overdue: since before the first boat." },
  { id: "note6", title: "Final note", text: "If you have all six, you know its name and what it guards. Cast slowly. It remembers every angler." },
];
export const NOTE_IDS = ARCHIVE_NOTES.map((n) => n.id);
/** Notes that open the way down to the Archive. */
export const ARCHIVE_UNLOCK_NOTES = 3;
/** Chance per catch of finding a bottle note, by water. Only deeper waters carry them. */
export const NOTE_CHANCE: Record<string, number> = { deep: 0.04, isles: 0.05, archive: 0.08 };

export const noteById = (id: string): ArchiveNote | undefined => ARCHIVE_NOTES.find((n) => n.id === id);
export const notesFound = (s: TwSave): number => s.archive.notes.length;
export const allNotesFound = (s: TwSave): boolean => NOTE_IDS.every((id) => s.archive.notes.includes(id));
export const archiveOpen = (s: TwSave): boolean => s.archive.unlocked;
/** The legendary bites only once the way is open and every note is found. */
export const legendAvailable = (s: TwSave): boolean => s.archive.unlocked && allNotesFound(s);
/** Species eligibility for the gated Archive legendary. */
export const speciesGateOk = (s: TwSave, sp: Species): boolean => sp.gate !== "archive" || legendAvailable(s);

/** Why the player can't sail to the Archive yet, or null. */
export function archiveTravelBlock(s: TwSave, id: string): string | null {
  if (id !== "archive" || s.archive.unlocked) return null;
  return `Find ${ARCHIVE_UNLOCK_NOTES} bottle notes in deeper waters (${s.archive.notes.length}/${ARCHIVE_UNLOCK_NOTES}).`;
}

/**
 * Rolls for a bottle note after a catch. Notes come in story order. A "Message in a Bottle" junk catch in
 * deep water is a sure note. Returns the note found, or null. Consumes rng only in the waters that carry notes.
 */
export function rollNote(s: TwSave, rng: () => number, bottle = false): ArchiveNote | null {
  const chance = NOTE_CHANCE[s.biome];
  if (!chance) return null;
  const next = ARCHIVE_NOTES.find((n) => !s.archive.notes.includes(n.id));
  if (!next) return null;
  if (!bottle && !(rng() < chance)) return null;
  s.archive.notes.push(next.id);
  if (!s.archive.unlocked && s.archive.notes.length >= ARCHIVE_UNLOCK_NOTES) s.archive.unlocked = true;
  return next;
}

/** Called when the Archive legendary is landed. First time: marks it, gives the Scribe Crab and a title. */
export function onArchiveLegend(s: TwSave): string[] {
  const notes: string[] = [];
  if (!s.archive.legendaryCaught) {
    s.archive.legendaryCaught = true;
    if (!s.pets.some((p) => p.def === "scribecrab")) {
      const pet: Pet = { uid: `pet${s.nextId++}`, def: "scribecrab", name: "Scribe Crab", level: 1, xp: 0, variant: "normal" };
      s.pets.push(pet);
      notes.push("A Scribe Crab climbs out of the bucket and joins you.");
    }
    s.cosmetics ??= [];
    if (!s.cosmetics.includes("title:archivist")) s.cosmetics.push("title:archivist");
    notes.push("Title unlocked: Archivist.");
  }
  reportEvent("tidewater", "archiveLegendary");
  return notes;
}

// ---------------------------------------------------------------------------
// Collections: Fishdex completion per water

export interface CollectionMilestone {
  id: string;
  biome: string;
  pct: number;
  need: number;
  total: number;
  have: number;
  done: boolean;
  claimed: boolean;
  reward: CollectionReward;
}
export interface CollectionReward {
  coins: number;
  glass: number;
  title?: string;
  color?: string;
}

export const collectionId = (biome: string, pct: number) => `${biome}:${pct}`;

export function collectionReward(biome: string, pct: number): CollectionReward {
  const b = BIOMES.find((x) => x.id === biome);
  const scale = 1 + (b?.level ?? 1) / 6;
  if (pct >= 100) return { coins: Math.round(2000 * scale), glass: 40, title: COLLECTION_TITLES[biome], color: COLLECTION_COLORS[biome] };
  if (pct >= 50) return { coins: Math.round(600 * scale), glass: 15 };
  return { coins: Math.round(200 * scale), glass: 5 };
}

export function biomeDex(s: TwSave, biome: string): { found: number; total: number } {
  const list = SPECIES.filter((sp) => sp.biome === biome);
  return { found: list.filter((sp) => s.dex[sp.id]).length, total: list.length };
}

export function milestones(s: TwSave, biome: string): CollectionMilestone[] {
  const { found, total } = biomeDex(s, biome);
  return COLLECTION_STEPS.map((pct) => {
    const need = Math.ceil((total * pct) / 100);
    const id = collectionId(biome, pct);
    return { id, biome, pct, need, total, have: found, done: total > 0 && found >= need, claimed: s.collections.includes(id), reward: collectionReward(biome, pct) };
  });
}

export const claimable = (s: TwSave): CollectionMilestone[] => BIOMES.flatMap((b) => milestones(s, b.id)).filter((m) => m.done && !m.claimed);

/** Claims a milestone reward once. */
export function claimCollection(s: TwSave, id: string): { ok: true; reward: CollectionReward } | { ok: false; error: string } {
  const m = BIOMES.flatMap((b) => milestones(s, b.id)).find((x) => x.id === id);
  if (!m) return { ok: false, error: "That reward doesn't exist." };
  if (m.claimed) return { ok: false, error: "Already claimed." };
  if (!m.done) return { ok: false, error: `Find ${m.need} of ${m.total} fish here first.` };
  s.collections.push(id);
  s.coins += m.reward.coins;
  s.stats.coinsEarned += m.reward.coins;
  s.glass += m.reward.glass;
  s.cosmetics ??= [];
  if (m.reward.title && !s.cosmetics.includes(`title:${m.reward.title}`)) s.cosmetics.push(`title:${m.reward.title}`);
  if (m.reward.color && !s.cosmetics.includes(`color:${m.reward.color}`)) s.cosmetics.push(`color:${m.reward.color}`);
  reportEvent("tidewater", "collectionClaimed");
  return { ok: true, reward: m.reward };
}

// ---------------------------------------------------------------------------
// Trophy room

export const TROPHY_MAX = 12;

/** Everything that could be mounted: bucket and aquarium catches, plus each species' best weight from the Fishdex. */
export function trophyCandidates(s: TwSave): Catch[] {
  const out: Catch[] = [...s.bucket, ...s.aquarium];
  for (const [id, d] of Object.entries(s.dex)) {
    const sp = SPECIES.find((x) => x.id === id);
    if (!sp || !(d.best > 0)) continue;
    out.push({ uid: `dex:${id}`, species: id, weight: d.best, rarity: sp.rarity, stars: 3, day: d.firstDay, biome: sp.biome });
  }
  return out;
}

/** Mounts a record catch. `uid` is a bucket/aquarium catch uid or `dex:<speciesId>`. One plaque per species. */
export function mountTrophy(s: TwSave, uid: string): { ok: true } | { ok: false; error: string } {
  const src = trophyCandidates(s).find((c) => c.uid === uid);
  if (!src) return { ok: false, error: "That fish isn't available to mount." };
  const have = s.trophies.findIndex((t) => t.species === src.species);
  const copy: Catch = { ...src, uid: `t${s.nextId++}`, ...(src.mods ? { mods: [...src.mods] } : {}) };
  if (have >= 0) {
    if (s.trophies[have].weight >= src.weight) return { ok: false, error: "A heavier one of this species is already mounted." };
    s.trophies[have] = copy;
    return { ok: true };
  }
  if (s.trophies.length >= TROPHY_MAX) return { ok: false, error: `The trophy room holds ${TROPHY_MAX}. Remove one first.` };
  s.trophies.push(copy);
  return { ok: true };
}
export function removeTrophy(s: TwSave, uid: string): void {
  s.trophies = s.trophies.filter((t) => t.uid !== uid);
}

// ---------------------------------------------------------------------------
// Titles

export const earnedTitles = (s: TwSave): string[] => [...new Set((s.cosmetics ?? []).filter((c) => c.startsWith("title:")).map((c) => c.slice(6)))];
export function equipTitle(s: TwSave, id: string | null): { ok: boolean; error?: string } {
  if (id !== null && !earnedTitles(s).includes(id)) return { ok: false, error: "You haven't earned that title." };
  s.title = id;
  return { ok: true };
}
