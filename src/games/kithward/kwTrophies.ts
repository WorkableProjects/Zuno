/** Kithward's trophies, read from the save. Names and tiers are in lib/trophyData.ts; this says when each one is true. */
import { BOND_LEVEL } from "./battle/battle";
import { KITH } from "./data/kith";
import { ERRANDS, errandClaimed } from "./data/quests";
import type { Affinity } from "./data/types";
import { hasFlag, type KwSave } from "./state/save";

const AFFINITIES: Affinity[] = ["ember", "bloom", "tide", "stone", "gale", "hum"];
const everybody = (s: KwSave) => [...s.party, ...s.commons.flat()];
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
  "kw-errand": (s) => ERRANDS.some((e) => errandClaimed(s, e)),
  "kw-errands": (s) => ERRANDS.every((e) => errandClaimed(s, e)),
  "kw-ripen": (s) => hasFlag(s, "feat.ripen"),
  "kw-bond": (s) => Object.values(s.bonds).some((n) => n >= BOND_LEVEL),
  "kw-lamplit": (s) => Object.values(s.fieldbook).some((e) => e.lamplit),
  "kw-lost": (s) => hasFlag(s, "feat.lost"),
  "kw-elements": (s) => { const have = new Set(KITH.filter((k) => s.fieldbook[k.id]?.befriended).flatMap((k) => k.affinities)); return AFFINITIES.every((a) => have.has(a)); },
  "kw-level-30": (s) => everybody(s).some((k) => k.level >= 30),
  "kw-rich": (s) => s.coins >= 10_000,
  "kw-hulk": (s) => hasFlag(s, "story.hulk"),
  "kw-loyal": (s) => hasFlag(s, "feat.loyal"),
  "kw-rematch": (s) => hasFlag(s, "feat.rematch"),
  "kw-untouched": (s) => hasFlag(s, "feat.untouched"),
};
/** Anything a save cannot answer is simply not earned. */
export const kwEarned = (s: KwSave): string[] => Object.keys(KW_TROPHIES).filter((id) => { try { return KW_TROPHIES[id](s); } catch { return false; } });
