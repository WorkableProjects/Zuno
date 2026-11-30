import { BALANCE } from "../data/balance";
import { gainExp, heal, type LevelUp } from "../kith/instance";
import { addKith, markBefriended, markSeen, newUid, type KwSave } from "../state/save";
import type { Battle } from "./battle";

/** Soft level cap for the next Trial (GAME_DESIGN §8.10). Wardened makes it hard. */
export const levelCap = (s: KwSave): number => BALANCE.levelCap[Math.min(s.seals, BALANCE.levelCap.length - 1)];

export interface Outcome {
  levelUps: LevelUp[];
  exp: Array<{ uid: string; amount: number }>;
  coins: number;
  joined: "party" | "commons" | null;
}

/** Applies a finished battle to the save: Fieldbook, EXP (with cap), coins, Accord, defeat. Party HP already lives in the save. */
export function applyOutcome(s: KwSave, b: Battle): Outcome {
  const out: Outcome = { levelUps: [], exp: [], coins: 0, joined: null };
  for (const sp of b.fieldbookSeen) markSeen(s, sp);
  const cap = levelCap(s);
  for (const k of s.party) {
    let amt = b.exp[k.uid] ?? 0;
    if (amt <= 0) continue;
    if (k.level >= cap) amt = s.difficulty === "wardened" ? 0 : Math.floor(amt * BALANCE.exp.overCap);
    if (amt <= 0) continue;
    out.exp.push({ uid: k.uid, amount: amt });
    const lu = gainExp(k, amt);
    if (lu) out.levelUps.push(lu);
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
  if (b.result === "lost") {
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
