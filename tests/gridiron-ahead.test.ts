import { describe, expect, it } from "vitest";
import { aheadTo, here, moments, onTheWay } from "../src/games/gridiron/gmAhead";
import { newCareer } from "../src/games/gridiron/gmCareer";

const on = async () => true;
describe("jumping ahead", () => {
  it("lists every moment once, nearest first, and arrives at the ones picked", async () => {
    const c = newCareer({ seed: 5, teamId: 2, coachName: "Sam Reed", slot: 1 });
    const list = moments(c);
    expect(new Set(list.map((m) => m.id)).size).toBe(list.length);
    expect(list.map((m) => m.name)).toEqual(expect.arrayContaining(["Trade deadline", "The big game", "Free agency", "Draft"]));
    const way = onTheWay(c, "draft").join(" ");
    expect(way).toMatch(/of your games are played/); expect(way).not.toMatch(/draft picks/);
    for (const id of ["w9", "r19", "r22", "resign", "draft", "w1"]) {
      const trip = await aheadTo(c, id, on);
      if (trip.stopped === "fired") return;
      expect(trip.arrived, id).toBe(true);
      expect(here(c)).toBe(id);
    }
    expect(c.year).toBe(list[0].year + 1);
    expect(c.history).toHaveLength(1);
  }, 60_000);
  it("stops where it is asked to", async () => {
    const c = newCareer({ seed: 6, teamId: 2, coachName: "Sam Reed", slot: 1 });
    let n = 0;
    const trip = await aheadTo(c, "r22", async () => ++n < 3);
    expect(trip).toMatchObject({ arrived: false, stopped: "asked", steps: 3 });
    expect(c.week).toBe(4);
  });
});
