import { expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { planOf } from "../src/games/gridiron/plays/pickList";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import { jolt, snap } from "./gridironSim";

it.each([3, 12])("man %i moves early and the play is dead before the snap", async (who) => {
  const J = await jolt();
  const inp = { ...snap(planOf(OFF_CATALOG[0]), DEF_CATALOG[0].call, 77, {}), flinch: who };
  const { log, result } = runPlay(J, inp);
  expect(log.events.find((e) => e.kind === "flag")?.who).toBe(who);
  expect(log.events.some((e) => e.kind === "snap")).toBe(false);
  expect(result.facts.end).toBe("dead");
}, 60000);
