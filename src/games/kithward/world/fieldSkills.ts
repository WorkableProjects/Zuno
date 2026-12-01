import { speciesById } from "../data/kith";
import type { Affinity } from "../data/types";
import type { KwSave } from "../state/save";

/** Field skills (GAME_DESIGN §4): any party kith of an affinity at Lv 8+ enables it. No move slot used. */
export const FIELD_SKILL_LEVEL = 8;
export const SKILL_TEXT: Record<Affinity, string> = {
  ember: "light dark caves", tide: "cross shallow fords", bloom: "part bramble", gale: "glide from marked ledges", stone: "push boulders", hum: "power old lifts and doors",
};

export function fieldSkills(s: KwSave): Set<Affinity> {
  const out = new Set<Affinity>();
  for (const k of s.party) {
    if (k.level < FIELD_SKILL_LEVEL) continue; // a knocked-out kith still knows the way (GAME_DESIGN §4)
    const sp = speciesById(k.species);
    if (sp?.fieldSkill) out.add(sp.fieldSkill);
    else for (const a of sp?.affinities ?? []) out.add(a);
  }
  return out;
}
