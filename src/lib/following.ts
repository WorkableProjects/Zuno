import { useSyncExternalStore } from "react";
import { ACHIEVEMENTS, getProgress, subscribeProgress, type AchievementDef, type ProgressMap } from "./achievements";

/** Trophies a player keeps an eye on (up to five, shown in the control center) and three for the front of the shelf. Kept on the device. */
export const FOLLOW_MAX = 5, FAVORITES_MAX = 3;
type Kind = "follow" | "favorite";
const KEYS: Record<Kind, string> = { follow: "zuno.trophies.follow", favorite: "zuno.trophies.favorites" }, MAX: Record<Kind, number> = { follow: FOLLOW_MAX, favorite: FAVORITES_MAX };
const known = new Set(ACHIEVEMENTS.map((a) => a.id));
const read = (k: Kind): readonly string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEYS[k]) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && known.has(x)).slice(0, MAX[k]) : [];
  } catch {
    return [];
  }
};
const lists: Record<Kind, readonly string[]> = { follow: read("follow"), favorite: read("favorite") };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };

/** Puts one on the list or takes it off. With no room left, the oldest makes place. */
export function toggleMark(kind: Kind, id: string) {
  const was = lists[kind];
  lists[kind] = was.includes(id) ? was.filter((x) => x !== id) : [...was, id].slice(-MAX[kind]);
  try {
    localStorage.setItem(KEYS[kind], JSON.stringify(lists[kind]));
  } catch {
    /* storage unavailable: it lasts for this visit */
  }
  listeners.forEach((l) => l());
}
export const marked = (kind: Kind) => lists[kind];
export const useMarked = (kind: Kind) => useSyncExternalStore(subscribe, () => lists[kind], () => lists[kind]);
export const defsOf = (ids: readonly string[]) => ids.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter((a): a is AchievementDef => !!a);

/** Calls back when one that is followed moves forward: a step, or its half way. Earning it has a show of its own. */
export function watchFollowed(step: (def: AchievementDef, half: boolean) => void): () => void {
  let was: ProgressMap = getProgress();
  return subscribeProgress(() => {
    const now = getProgress(), before = was;
    was = now;
    for (const def of defsOf(lists.follow)) {
      const a = before[def.id]?.count ?? 0, b = now[def.id]?.count ?? 0;
      if (b > a && !now[def.id]?.at) step(def, a * 2 < def.goal && b * 2 >= def.goal);
    }
  });
}
