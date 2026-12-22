import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { HEIGHT_RANGE, heightOf, physiqueFor, weightOf, WEIGHT_RANGE } from "../src/games/gridiron/gmPhysique";
import type { Player, Pos } from "../src/games/gridiron/gmTypes";

const c = newCareer({ seed: 21, teamId: 0, coachName: "T", slot: 1 });
const all = Object.values(c.players);
const mean = (pos: Pos, f: (p: Player) => number) => {
  const list = all.filter((p) => p.pos === pos);
  return list.reduce((s, p) => s + f(p), 0) / list.length;
};

describe("player size", () => {
  it("is stored on new players, in a believable range", () => {
    for (const p of all) {
      expect(p.heightIn).toBeGreaterThanOrEqual(HEIGHT_RANGE[0]);
      expect(p.heightIn).toBeLessThanOrEqual(HEIGHT_RANGE[1]);
      expect(p.weightLb).toBeGreaterThanOrEqual(WEIGHT_RANGE[0]);
      expect(p.weightLb).toBeLessThanOrEqual(WEIGHT_RANGE[1]);
    }
  });

  it("differs by position the way football players do", () => {
    expect(mean("OT", weightOf)).toBeGreaterThan(mean("MLB", weightOf) + 50);
    expect(mean("DT", weightOf)).toBeGreaterThan(mean("CB", weightOf) + 90);
    expect(mean("TE", heightOf)).toBeGreaterThan(mean("RB", heightOf) + 4);
    expect(mean("QB", heightOf)).toBeGreaterThan(mean("CB", heightOf));
  });

  it("is the same when the fields are missing", () => {
    for (const p of all.slice(0, 200)) {
      const old = { ...p, heightIn: undefined, weightLb: undefined };
      expect([heightOf(old), weightOf(old)]).toEqual([p.heightIn, p.weightLb]);
      expect(physiqueFor(p.id, p.pos, p.archetype)).toEqual({ heightIn: p.heightIn, weightLb: p.weightLb });
    }
  });
});
