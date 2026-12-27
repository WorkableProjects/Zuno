import { BALANCE } from "../data/balance";
import { expToNext, gainExp, heal, type LevelUp } from "../kith/instance";
import { speciesById } from "../data/kith";
import { trainerById } from "../data/trainers";
import { addKith, markBefriended, markSeen, newUid, setFlag, timePhase, type KwSave } from "../state/save";
import { ripen, ripenTarget } from "../kith/ripen";
import { bondKey, type Battle } from "./battle";

/** Soft level cap for the next Trial (GAME_DESIGN §8.10). Wardened makes it hard. */
export const levelCap = (s: KwSave): number => BALANCE.levelCap[Math.min(s.seals, BALANCE.levelCap.length - 1)];

export interface Outcome {
  levelUps: LevelUp[];
  exp: Array<{ uid: string; amount: number }>;
  coins: number;
  joined: "party" | "commons" | null;
  ripened: Array<{ uid: string; from: string; to: string }>;
}

/** Applies a finished battle to the save: Fieldbook, EXP (with cap), coins, Accord, defeat. Party HP already lives in the save. */
export function applyOutcome(s: KwSave, b: Battle): Outcome {
  const out: Outcome = { levelUps: [], exp: [], coins: 0, joined: null, ripened: [] };
  for (const sp of b.fieldbookSeen) markSeen(s, sp);
  const cap = levelCap(s);
  for (const k of s.party) {
    let amt = b.exp[k.uid] ?? 0;
    if (amt <= 0) continue;
    if (k.level >= cap) amt = s.difficulty === "wardened" ? 0 : Math.floor(amt * BALANCE.exp.overCap);
    if (s.difficulty === "wardened" && k.level < cap) {
      // Hard cap: never level past it in one battle.
      const g = speciesById(k.species)?.growth ?? "medium";
      let room = expToNext(k.level, g) - k.exp;
      for (let l = k.level + 1; l < cap; l++) room += expToNext(l, g);
      amt = Math.min(amt, Math.max(0, room));
    }
    if (amt <= 0) continue;
    out.exp.push({ uid: k.uid, amount: amt });
    const lu = gainExp(k, amt);
    if (lu) {
      out.levelUps.push(lu);
      const to = ripenTarget(k, { phase: timePhase(s), area: s.area });
      const r = to ? ripen(k, to) : null;
      if (r) {
        out.ripened.push({ uid: k.uid, ...r });
        markBefriended(s, r.to, k.lamplit);
      }
    }
  }
  // Bonds grow for every pair that shared the field in a battle you won or befriended in.
  if (b.result === "won" || b.result === "accord") {
    const field = new Set(Object.values(b.met).flat());
    const ids = s.party.map((k) => k.uid).filter((u) => field.has(u));
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const key = bondKey(ids[i], ids[j]);
      s.bonds[key] = Math.min(10, (s.bonds[key] ?? 0) + 1);
    }
  }
  if (b.result === "won" && b.reward) {
    s.coins += b.reward;
    out.coins = b.reward;
  }
  if (b.result === "accord" && b.joined) {
    const k = b.joined;
    k.uid = newUid(s);
    k.status = null;
    k.metAt = s.area;
    out.joined = addKith(s, k);
    markBefriended(s, k.species, k.lamplit);
  }
  // What Zuno's trophies ask about a battle and the save would not tell later (kwTrophies.ts).
  const seal = b.result === "won" && b.trainerId ? trainerById(b.trainerId)?.seal : undefined;
  if (seal) {
    if (b.sides[0].team.every((f) => f.k.hp > 0)) setFlag(s, "feat.untouched");
    const first = Math.min(...[...s.party, ...s.commons.flat()].map((k) => Number(k.uid.slice(1)) || Infinity)), met = new Set(Object.values(b.met).flat());
    if (seal === 5 && met.has(`k${first}`)) setFlag(s, "feat.loyal");
  }
  if (b.result === "won" && b.trainerId?.endsWith("-re")) setFlag(s, "feat.rematch");
  if (out.ripened.length) setFlag(s, "feat.ripen");
  if (b.result === "lost") {
    setFlag(s, "feat.lost");
    const loss = Math.floor(s.coins * BALANCE.defeatCoinLoss);
    s.coins -= loss;
    out.coins = -loss;
    s.party.forEach(heal);
    s.area = "brookfield-hearth";
    s.pos = [4, 6];
    s.facing = "up";
  }
  return out;
}
