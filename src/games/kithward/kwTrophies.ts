/** Kithward's trophies, read from the save. Names and tiers are in lib/achievements.ts; this says when each one is true. */
import { hasFlag, type KwSave } from "./state/save";

const friends = (s: KwSave) => Object.values(s.fieldbook).filter((e) => e.befriended).length;

export const KW_TROPHIES: Record<string, (s: KwSave) => boolean> = {
  "kw-starter": (s) => hasFlag(s, "story.starter"),
  "kw-friends-5": (s) => friends(s) >= 5,
  "kw-seal-1": (s) => s.seals >= 1,
  "kw-seal-3": (s) => s.seals >= 3,
  "kw-friends-10": (s) => friends(s) >= 10,
  // One chance per save. Seals and friends only ever go up, so the first is decided the moment the first seal is won, and the
  // difficulty of the second is chosen when the journey begins.
  "kw-small-circle": (s) => s.seals === 1 && friends(s) <= 3,
  "kw-wardened": (s) => s.seals >= 1 && s.difficulty === "wardened",
  "kw-seal-5": (s) => s.seals >= 5,
  "kw-hollow": (s) => hasFlag(s, "story.hollow"),
  // Not every one: two of the three starters are never met again, so no save can fill the whole book.
  "kw-friends-16": (s) => friends(s) >= 16,
};
export const kwEarned = (s: KwSave): string[] => Object.keys(KW_TROPHIES).filter((id) => KW_TROPHIES[id](s));
