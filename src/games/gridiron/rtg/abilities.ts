/**
 * An ability is found before it is bought. Do the thing often enough in real games and it appears; nobody can buy a habit he does not
 * have. Three ways to play, and a signature at the end of one of them that carries your own name.
 */
import { abilityOf } from "../sim/abilities/defs";
import { overallOf } from "./growth";
import type { Deeds } from "./impact";
import { man, type Life } from "./life";

export type Way = "Surgeon" | "Gunslinger" | "General";
export const WAYS: Record<Way, string> = { Surgeon: "Short, on time, again and again", Gunslinger: "Deep, off platform, on the move", General: "The line, the clock, the end of the game" };
const F = (id: string, way: Way, deed: keyof Deeds, need: number, how: string) => ({ id, way, deed, need, how });
export const FINDS = [
  F("quick_trigger", "Surgeon", "quick", 60, "short completions"), F("chain_mover", "Surgeon", "third", 25, "third downs moved"), F("needle", "Surgeon", "red", 10, "touchdowns from the red zone"), F("clean_platform", "Surgeon", "mid", 30, "completions of 12 yards and more in the air"), F("fourth_nerve", "Surgeon", "fourth", 5, "fourth downs moved"), F("front_runner", "Surgeon", "ahead", 45, "first downs with a lead"),
  F("moon_ball", "Gunslinger", "deep", 12, "completions of 20 yards and more in the air"), F("frozen_rope", "Gunslinger", "deep", 24, "completions of 20 yards and more in the air"), F("escape_key", "Gunslinger", "run", 12, "runs of ten yards"), F("off_balance", "Gunslinger", "run", 6, "runs of ten yards"), F("scrambler_eyes", "Gunslinger", "run", 20, "runs of ten yards"), F("sleight", "Gunslinger", "fake", 18, "completions after a fake"),
  F("long_way_home", "Surgeon", "third", 55, "third downs moved"), F("house_rules", "Surgeon", "mid", 60, "completions of 12 yards and more"), F("heat_check", "Gunslinger", "deep", 36, "completions of 20 yards and more in the air"), F("prime_time_arm", "Gunslinger", "deep", 50, "completions of 20 yards and more in the air"),
  F("answer_drive", "General", "late", 40, "first downs in the fourth quarter"), F("one_score_man", "General", "two", 32, "first downs in the last two minutes of a half"), F("hostile_ground", "General", "opening", 55, "first downs in the first quarter"), F("january", "General", "late", 60, "first downs in the fourth quarter"),
  F("first_script", "General", "opening", 30, "first downs in the first quarter"), F("last_drive", "General", "late", 25, "first downs in the fourth quarter"), F("two_minute_man", "General", "two", 18, "first downs in the last two minutes of a half"), F("comeback_kid", "General", "behind", 18, "first downs when behind"), F("ice_pocket", "General", "won", 8, "games won"), F("own_shadow", "General", "backed", 8, "first downs from inside your own ten"), F("rain_man", "General", "wet", 25, "completions in rain, snow or wind"),
] as const;
export const SIGNATURES: Record<Way, string> = { Surgeon: "surgeon", Gunslinger: "deep_sight", General: "field_marshal" };
export const ability = abilityOf;
/** Two at first, and up to six as his standing grows. */
export const room = (l: Life): number => Math.min(6, 2 + (l.chapter !== "hs" ? 1 : 0) + (overallOf(man(l)) >= 78 ? 1 : 0) + (l.awards.length ? 1 : 0) + (l.rings ? 1 : 0));
export const owned = (l: Life): string[] => (man(l).abilities ?? []).map((id) => id.split(":")[0]).filter((id) => FINDS.some((f) => f.id === id));
/** How good he is at it: 1 to 3. */
export const levelOf = (l: Life, id: string): 1 | 2 | 3 => { const x = man(l).abilities?.find((a) => a.split(":")[0] === id); return (Number(x?.split(":")[1] ?? 1) || 1) as 1 | 2 | 3; };
export const asHeld = (l: Life, id: string): string => { const n = levelOf(l, id); return n > 1 ? `${id}:${n}` : id; };
/** The next level: more of the same for the second, and for the third a day that counted. Null when it is the last. */
export function nextLevel(l: Life, f: (typeof FINDS)[number]): { to: 2 | 3; need: number; price: number; ready: boolean; why: string } | null {
  const at = levelOf(l, f.id);
  if (at === 3) return null;
  const to = (at + 1) as 2 | 3, need = f.need * (to === 2 ? 3 : 7), have = l.deeds[f.deed] ?? 0, stage = to === 2 || l.titles.length > 0;
  return { to, need, price: PRICE * to, ready: have >= need && stage, why: have < need ? `${have} of ${need} ${f.how}` : "Win something that counts first" };
}
export function levelUp(l: Life, id: string): string | null {
  const f = FINDS.find((x) => x.id === id)!, n = nextLevel(l, f), p = man(l);
  if (!n) return "There is no higher.";
  if (!n.ready) return `${n.why}.`;
  if (l.bank.mind < n.price) return `${n.price - l.bank.mind} more mind points`;
  l.bank.mind -= n.price;
  p.abilities = (p.abilities ?? []).map((a) => (a.split(":")[0] === id ? `${id}:${n.to}` : a));
  return null;
}
export const found = (l: Life, f: (typeof FINDS)[number]) => (l.deeds[f.deed] ?? 0) >= f.need;
export const PRICE = 14;
export function learn(l: Life, id: string): string | null {
  const f = FINDS.find((x) => x.id === id), p = man(l);
  if (!f || !found(l, f)) return "You have not shown it yet.";
  if (owned(l).includes(id)) return "It is already yours.";
  if (owned(l).length >= room(l)) return `Room for ${room(l)}. Let one go first.`;
  if (l.bank.mind < PRICE) return `${PRICE - l.bank.mind} more mind points`;
  l.bank.mind -= PRICE;
  p.abilities = [...(p.abilities ?? []), id];
  return null;
}
export function letGo(l: Life, id: string) { const p = man(l); p.abilities = (p.abilities ?? []).filter((x) => x.split(":")[0] !== id); l.bank.mind += Math.floor(PRICE / 2); }
/** Three abilities of one kind and an award, or a ring, and the last one is named after him. */
export const mayName = (l: Life, way: Way): boolean => !l.signature && owned(l).filter((id) => FINDS.find((f) => f.id === id)!.way === way).length >= 3 && (l.awards.length > 0 || l.rings > 0);
export function name(l: Life, way: Way, called: string) {
  const p = man(l);
  l.signature = { id: SIGNATURES[way], name: called.trim().slice(0, 24) || `The ${p.last}` };
  p.abilities = [...(p.abilities ?? []), SIGNATURES[way]];
  l.diary.push({ year: l.year, chapter: l.chapter, text: `They have a name for it now: ${l.signature.name}` });
}
