/** What the stands do and sing, and that nothing is heard the same way twice running. */
import { describe, expect, it } from "vitest";
import { Bag, CHANTS } from "../src/games/gridiron/gmVoices";
import { NFL_CLUBS } from "../src/games/gridiron/nfl/clubs";
import { ANYBODY, NFL_RITUALS, ritualOf } from "../src/games/gridiron/nfl/rituals";
import { traditionFor } from "../src/games/gridiron/field3d/traditions";

describe("rituals", () => {
  it("gives all 32 clubs their own, by a name of its own, with a chant that exists", () => {
    const names = new Set<string>();
    for (const t of NFL_CLUBS) {
      const x = NFL_RITUALS[`${t.abbr} ${t.name}`];
      expect(x, t.name).toBeTruthy();
      names.add(x.score.name);
      expect(CHANTS[x.score.chant] && CHANTS[x.stand.chant], t.name).toBeTruthy();
      expect(x.score.words.length, t.name).toBeLessThan(90);
      expect(ritualOf({ nfl: true, abbr: t.abbr, name: t.name })).toBe(x);
      expect(traditionFor(t as never).name).toBeTruthy();
    }
    expect(names.size).toBe(32);
    expect(new Set(Object.values(NFL_RITUALS).map((x) => `${x.score.chant}${x.score.rite}`)).size).toBeGreaterThan(22);
  });
  it("changes what a club without its own does from one time to the next", () => {
    expect(new Set([0, 1, 2, 3].map((n) => ritualOf({ abbr: "KC", name: "Monarchs" }, n))).size).toBe(ANYBODY.length);
  });
  it("sings in a man's range, in time, for a few seconds", () => {
    for (const [id, c] of Object.entries(CHANTS)) {
      expect(c.secs, id).toBeLessThan(10);
      expect(c.notes.length + c.beats.length, id).toBeGreaterThan(0);
      for (const n of c.notes) { expect(n.f, id).toBeGreaterThan(90); expect(n.f, id).toBeLessThan(420); expect(n.at + n.len, id).toBeLessThanOrEqual(c.secs + 0.6); }
    }
  });
});
it("never hands out the same thing twice in a row, and uses everything", () => {
  const b = new Bag(["a", "b", "c"]), seen: string[] = Array.from({ length: 300 }, () => b.next());
  for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  for (const x of ["a", "b", "c"]) expect(seen.filter((y) => y === x)).toHaveLength(100);
});
