import { expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, letGo } from "../src/games/gridiron/gmEngine";
import { FOULS } from "../src/games/gridiron/sim/rules/fouls";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { OFF_CATALOG, DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { jolt, snap } from "./gridironSim";

it("knows before the snap what this league lets go", () => {
  const c = newCareer({ seed: 3, teamId: 1, coachName: "T", slot: 1 }), s = c.schedule[0];
  const go = (rules: object) => letGo(createGame({ home: c.teams[s.home], away: c.teams[s.away], players: c.players, seed: 9, playoff: false, week: 1, rules: { ...c.rules, ...rules } }));
  expect(go({ penalties: false })).toEqual(Object.keys(FOULS));
  expect(go({ penalties: true, penaltyRate: 1, holding: false, passInterference: true, roughing: true })).toContain("Offensive holding");
  expect(go({ penalties: true, penaltyRate: 1, holding: true, passInterference: true, roughing: true })).toEqual([]);
});
it("throws no flag for a foul nobody will call", async () => {
  const J = await jolt();
  let thrown = 0;
  for (let n = 0; n < 14; n++) {
    const input = snap(planOf(OFF_CATALOG[n * 5]), DEF_CATALOG[n * 3].call, 300 + n), flags = (x: typeof input) => runPlay(J, x).log.events.filter((e) => e.kind === "flag").length;
    thrown += flags(input);
    expect(flags({ ...input, letGo: Object.keys(FOULS) })).toBe(0);
  }
  console.log("thrown with everything called:", thrown);
}, 90_000);
