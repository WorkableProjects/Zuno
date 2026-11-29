import { reportEvent } from "../../lib/achievements";
import type { Sfx } from "../../lib/sfx";
import { useSoundOnChange } from "../../lib/useGameSounds";
import { handTotal, isBlackjack, type BjOnline } from "./bjEngine";

type Watched = Pick<BjOnline, "phase" | "hands" | "dealer" | "turn" | "round">;

interface Snap {
  phase: string;
  cards: number;
  dealer: number;
  busts: number;
  naturals: number;
  twentyOnes: number;
  turn: string;
  shown: number;
}

function snapOf(game: Watched, me: string | null | undefined): Snap {
  let cards = 0;
  let busts = 0;
  let naturals = 0;
  let twentyOnes = 0;
  for (const [id, hands] of Object.entries(game.hands)) {
    for (const h of hands) {
      cards += h.cards.length;
      const t = handTotal(h.cards).total;
      if (t > 21) busts++;
      if (isBlackjack(h)) naturals++;
      if (t === 21 && h.cards.length >= 2 && (me == null || id === me)) twentyOnes++;
    }
  }
  return { phase: game.phase, cards, dealer: game.dealer.length, busts, naturals, twentyOnes, turn: game.turn?.id ?? "", shown: game.dealer.filter((c) => c !== "??").length };
}

/**
 * Card deal and flip, bust and blackjack sounds. Pass `me` on a phone to
 * report only that player's 21s; leave it out on a shared screen to report any.
 */
export function useBlackjackSounds(game: Watched, me?: string | null): void {
  const s = snapOf(game, me);
  const key = JSON.stringify([s.phase, s.cards, s.dealer, s.busts, s.naturals, s.twentyOnes, s.turn, s.shown, game.round]);
  useSoundOnChange(key, (a, b) => {
    const p = JSON.parse(a) as [string, number, number, number, number, number, string, number, number];
    const n = JSON.parse(b) as typeof p;
    const [, c0, d0, bu0, na0, tw0, t0, sh0, r0] = p;
    const [ph1, c1, d1, bu1, na1, tw1, t1, sh1, r1] = n;
    if (tw1 > tw0 && r1 === r0) reportEvent("blackjack", "hit21");
    if (na1 > na0) return "applause" as Sfx;
    if (bu1 > bu0) return "wrong";
    if (sh1 > sh0 && d1 === d0) return "reveal";
    if (c1 > c0 || d1 > d0) return "select";
    if (ph1 === "over" && p[0] !== "over") return "win";
    if (t1 !== t0 && t1 && me != null && t1 === me) return "turn";
    return null;
  });
}
