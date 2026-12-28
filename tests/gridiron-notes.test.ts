/** One useful line for every screen, at every time of year, that leads somewhere real. */
import { describe, expect, it } from "vitest";
import { advance, newCareer } from "../src/games/gridiron/gmCareer";
import { parseRoute, SCREENS } from "../src/games/gridiron/shell/nav";
import { HAS_NOTE, noteFor } from "../src/games/gridiron/shell/notes";
import type { Career } from "../src/games/gridiron/gmTypes";

describe("the staff's note", () => {
  it("is written for every screen there is", () => expect([...HAS_NOTE].sort()).toEqual(Object.keys(SCREENS).sort()));
  it("reads well and goes somewhere, from camp to the next summer", () => {
    const c: Career = newCareer({ seed: 21, teamId: 4, coachName: "T", slot: 1 }), said = new Map<string, Set<string>>();
    for (let i = 0; i < 30; i++) {
      for (const id of Object.keys(SCREENS)) {
        const n = noteFor(c, id);
        if (!n) continue;
        expect(n.text, id).toMatch(/^\S.{15,240}[.]$/);
        expect(n.text, id).not.toMatch(/undefined|NaN|null|Infinity|\[object/);
        expect(!!n.act, id).toBe(!!n.go);
        if (n.go?.startsWith("player:")) expect(c.players[Number(n.go.slice(7))], id).toBeTruthy();
        else if (n.go) expect(parseRoute(n.go).id, id).toBe(n.go);
        said.set(id, (said.get(id) ?? new Set()).add(n.text));
      }
      advance(c);
    }
    // Recruiting and transfers are for schools; this is a pro club.
    expect([...said.keys()].length).toBeGreaterThan(Object.keys(SCREENS).length - 2 - 5);
    expect([...said.values()].filter((s) => s.size >= 4).length).toBeGreaterThan(15);
  }, 120_000);
});
