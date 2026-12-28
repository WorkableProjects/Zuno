import { expect, it } from "vitest";
import { momentOf } from "../src/games/gridiron/broadcast/director";
import { snapView } from "../src/games/gridiron/broadcast/view";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, decideFlag, flagChoice, step } from "../src/games/gridiron/gmEngine";

it("has the referee tell everybody after every flag you accept or decline", () => {
  const c = newCareer({ seed: 3, teamId: 0, coachName: "T", slot: 1 }), missing: string[] = [];
  let n = 0;
  for (let s = 1; s < 40; s++) {
    const g = createGame({ home: c.teams[0], away: c.teams[(s % 31) + 1], players: c.players, seed: s, rules: c.rules });
    g.userTeam = (s % 2) as 0 | 1;
    for (let i = 0; i < 400 && g.phase !== "final"; i++) {
      step(g, { ask: true });
      const ask = flagChoice(g);
      if (!ask) continue;
      const pick = n++ % 2 ? "accept" : "decline", r = decideFlag(g, pick)!, m = momentOf(r, snapView(g), [], 1, 5), d = m?.payload;
      if (d?.kind !== "moment" || d.scene.kind !== "flag") missing.push(`${pick} ${ask.name} on ${r.spec.special ?? r.spec.outcome.kind}, advice ${ask.advice}`);
      else if (pick === "decline" && !d.scene.declined) missing.push(`declined, but told as taken: ${ask.name}`);
    }
  }
  expect(n).toBeGreaterThan(60);
  expect([...new Set(missing)]).toEqual([]);
}, 60000);
