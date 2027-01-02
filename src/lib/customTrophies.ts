import { useMemo, useSyncExternalStore } from "react";
import { cleanArt, cleanShow, type TrophyShow } from "./trophyShow";
import { getProgress, stampGiven, subscribeProgress, type Tier } from "./achievements";

/**
 * Trophies the admin makes, for one player or for many at once. They live with each player's grants (grants/{uid}/custom), under
 * the same id for everybody who has the same one, so only the admin can write them. When one was earned is kept with all other progress, under its id.
 */

/** The four metals, and one nobody is told about: netherite. */
export type Metal = Tier | "secret";
export const METALS: readonly Metal[] = ["bronze", "silver", "gold", "platinum", "secret"];
/** When a given trophy pops: at once if they are playing, or the next time they come in. */
export type TrophyMoment = "now" | "login";

export interface CustomTrophy {
  id: string;
  label: string;
  description: string;
  tier: Metal;
  /** One of CUSTOM_EMBLEMS (trophyEmblems.ts). */
  emblem: string;
  /** A picture of its own, drawn or sent, in place of the emblem; and an animation of its own (trophyShow.ts). */
  art?: string; show?: TrophyShow;
  when: TrophyMoment;
}
/** What a notice needs to know. */
export type TrophyShown = Pick<CustomTrophy, "id" | "label" | "tier"> & { emblem?: string; art?: string; show?: TrophyShow };

export const NAME_MAX = 40, TEXT_MAX = 90;
export const newCustomId = () => `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Well-formed ones only: this comes from the network. */
export function cleanCustom(raw: unknown): CustomTrophy[] {
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw as Record<string, Record<string, unknown> | null>).flatMap(([id, v]) => {
    if (!/^c-[a-z0-9]{1,20}$/.test(id) || !v || typeof v !== "object") return [];
    const label = typeof v.label === "string" ? v.label.trim().slice(0, NAME_MAX) : "";
    if (!label || !METALS.includes(v.tier as Metal)) return [];
    const art = cleanArt(v.art), show = cleanShow(v.show);
    return [{ id, label, description: typeof v.text === "string" ? v.text.slice(0, TEXT_MAX) : "", tier: v.tier as Metal, emblem: typeof v.emblem === "string" ? v.emblem : "", ...(art && { art }), ...(show && { show }), when: v.when === "login" ? "login" as const : "now" as const }];
  });
}

let given: readonly CustomTrophy[] = [];
const listeners = new Set<() => void>();
const poppers = new Set<(t: TrophyShown) => void>();
export function onCustom(fn: (t: TrophyShown) => void): () => void {
  poppers.add(fn);
  return () => void poppers.delete(fn);
}
/** Shows a notice without giving anything, for the admin to see what they made. */
export const previewTrophy = (t: TrophyShown) => poppers.forEach((f) => f(t));

/** The player's list as it is now (profile.ts). `login` is the first answer after coming in, which also brings what waited for it. */
export function receiveCustom(raw: unknown, login: boolean) {
  given = cleanCustom(raw);
  const fresh = stampGiven(given.filter((t) => login || t.when === "now").map((t) => t.id));
  listeners.forEach((l) => l());
  given.filter((t) => fresh.includes(t.id)).forEach(previewTrophy);
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  const off = subscribeProgress(fn);
  return () => { listeners.delete(fn); off(); };
};
/** The ones that have arrived. */
export function useCustomTrophies(): CustomTrophy[] {
  const list = useSyncExternalStore(subscribe, () => given, () => given);
  const progress = useSyncExternalStore(subscribe, getProgress, getProgress);
  return useMemo(() => list.filter((t) => progress[t.id]?.at), [list, progress]);
}
