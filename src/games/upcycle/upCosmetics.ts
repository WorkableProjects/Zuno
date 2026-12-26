/**
 * UPCYCLE cosmetics: looks unlocked by trophy tiers, global per browser like trophies (never in a save).
 * They change nothing in the economy. Three slots: the Play lever's handle, the play screen's panel frames,
 * and the tint of the backdrop's particles.
 */
import { ACHIEVEMENTS, TIER_LABEL, type TrophyTier } from "./upAchievements";

export type CosmeticSlot = "lever" | "frame" | "particles";
export interface CosmeticDef {
  id: string;
  slot: CosmeticSlot;
  name: string;
  /** Unlocked once this many trophies of this tier (or higher) are earned. Omitted: always available. */
  requires?: { tier: TrophyTier; count: number; /** Only the late-game golds count. */ late?: true };
  /** The colour the look carries (lever fill, frame edge or particle tint). */
  colour: string;
}

export const COSMETICS: readonly CosmeticDef[] = [
  { id: "lever_copper", slot: "lever", name: "Copper handle", colour: "#C8955A" },
  { id: "lever_silver", slot: "lever", name: "Polished silver", colour: "#C9CED6", requires: { tier: "silver", count: 5 } },
  { id: "lever_gold", slot: "lever", name: "Gold bar", colour: "#E8C25A", requires: { tier: "gold", count: 5 } },
  { id: "lever_emerald", slot: "lever", name: "Emerald grip", colour: "#2FBF7A", requires: { tier: "gold", count: 3, late: true } },
  { id: "lever_platinum", slot: "lever", name: "Platinum lever", colour: "#E6EBF3", requires: { tier: "platinum", count: 1 } },

  { id: "frame_plain", slot: "frame", name: "Plain panels", colour: "rgba(237,230,218,0.09)" },
  { id: "frame_riveted", slot: "frame", name: "Riveted steel", colour: "#8A93A3", requires: { tier: "silver", count: 1 } },
  { id: "frame_gilded", slot: "frame", name: "Gilded edges", colour: "#E8C25A", requires: { tier: "gold", count: 1 } },
  { id: "frame_emerald", slot: "frame", name: "Emerald lacquer", colour: "#2FBF7A", requires: { tier: "gold", count: 1, late: true } },
  { id: "frame_platinum", slot: "frame", name: "Platinum trim", colour: "#E6EBF3", requires: { tier: "platinum", count: 1 } },

  { id: "particles_default", slot: "particles", name: "Act colours", colour: "" },
  { id: "particles_copper", slot: "particles", name: "Copper sparks", colour: "#E39A5A", requires: { tier: "bronze", count: 15 } },
  { id: "particles_neon", slot: "particles", name: "Neon drizzle", colour: "#3FD6E0", requires: { tier: "silver", count: 10 } },
  { id: "particles_gold", slot: "particles", name: "Gold leaf", colour: "#E8C25A", requires: { tier: "gold", count: 10 } },
  { id: "particles_prism", slot: "particles", name: "Prism dust", colour: "#D94BE0", requires: { tier: "gold", count: 6, late: true } },
];

export type CosmeticChoice = Record<CosmeticSlot, string>;
export const COSMETICS_KEY = "zuno.upcycle.cosmetics";
export const DEFAULT_COSMETICS: CosmeticChoice = { lever: "lever_copper", frame: "frame_plain", particles: "particles_default" };

const RANK: Record<TrophyTier, number> = { bronze: 0, silver: 1, gold: 2, platinum: 3 };

/** Trophies earned at a tier or higher. */
export function earnedAtLeast(have: Record<string, number>, tier: TrophyTier, late = false): number {
  return ACHIEVEMENTS.filter((a) => have[a.id] !== undefined && RANK[a.tier] >= RANK[tier] && (!late || a.late || a.tier === "platinum")).length;
}
export const isUnlocked = (c: CosmeticDef, have: Record<string, number>) => !c.requires || earnedAtLeast(have, c.requires.tier, c.requires.late) >= c.requires.count;
export const requirementText = (c: CosmeticDef) =>
  c.requires ? `${c.requires.count} ${c.requires.late ? "late-game " : ""}${TIER_LABEL[c.requires.tier]}${c.requires.tier === "platinum" ? "" : " or better"} ${c.requires.count === 1 ? "trophy" : "trophies"}` : "Always available";

/** The chosen look per slot, falling back to the default when a choice is unknown or no longer unlocked. */
export function resolveCosmetics(choice: Partial<CosmeticChoice>, have: Record<string, number>): Record<CosmeticSlot, CosmeticDef> {
  const pick = (slot: CosmeticSlot) => {
    const c = COSMETICS.find((x) => x.id === choice[slot] && x.slot === slot);
    return c && isUnlocked(c, have) ? c : COSMETICS.find((x) => x.id === DEFAULT_COSMETICS[slot])!;
  };
  return { lever: pick("lever"), frame: pick("frame"), particles: pick("particles") };
}

export function loadCosmetics(): CosmeticChoice {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_COSMETICS };
    const raw = JSON.parse(localStorage.getItem(COSMETICS_KEY) ?? "{}") as Partial<CosmeticChoice>;
    const out = { ...DEFAULT_COSMETICS };
    for (const slot of ["lever", "frame", "particles"] as const) if (typeof raw[slot] === "string" && COSMETICS.some((c) => c.id === raw[slot] && c.slot === slot)) out[slot] = raw[slot] as string;
    return out;
  } catch {
    return { ...DEFAULT_COSMETICS };
  }
}
export function saveCosmetics(c: CosmeticChoice): void {
  try {
    localStorage.setItem(COSMETICS_KEY, JSON.stringify(c));
  } catch {
    /* best effort */
  }
}
