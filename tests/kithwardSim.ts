import { chooseFoeAction, fighterAt, foeActions, needsReplace, replace, resolveTurn, startBattle, trainerTeam, type Action, type Battle } from "../src/games/kithward/battle/battle";
import { createKith, type KithInstance } from "../src/games/kithward/kith/instance";
import { mulberry32 } from "../src/games/kithward/engine/rng";
import type { Difficulty } from "../src/games/kithward/state/save";

/** Plays a battle to the end with the player side driven by the Trainer-tier AI. */
export function simulate(b: Battle, maxTurns = 80): Battle {
  const rng = mulberry32(b.rng ^ 0xabcdef);
  for (let t = 0; t < maxTurns && b.phase !== "over"; t++) {
    if (b.phase === "replace") {
      for (const slot of needsReplace(b)) {
        const i = b.sides[0].team.findIndex((f, j) => f.k.hp > 0 && !b.sides[0].active.includes(j));
        replace(b, slot, i);
      }
      continue;
    }
    const saveAi = b.ai;
    b.ai = "trainer";
    const mine: Array<Action | null> = [0, 1].map((slot) => (fighterAt(b, { side: 0, slot: slot as 0 | 1 }) ? chooseFoeAction(b, { side: 0, slot: slot as 0 | 1 }, rng) : null));
    b.ai = saveAi;
    resolveTurn(b, mine, foeActions(b));
  }
  return b;
}

export function party(spec: Array<[string, number]>, seed: number): KithInstance[] {
  const rng = mulberry32(seed);
  return spec.map(([sp, lv], i) => createKith(sp, lv, rng, `p${i}`, "test", { lamplit: false }));
}

export function trialWinRate(trainerId: string, spec: Array<[string, number]>, n: number, difficulty: Difficulty = "standard"): number {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const b = startBattle({ party: party(spec, i + 1), foes: trainerTeam(trainerId, i + 7), kind: "trainer", trainerId, seed: i * 7919 + 1, difficulty });
    if (simulate(b).result === "won") wins++;
  }
  return wins / n;
}
