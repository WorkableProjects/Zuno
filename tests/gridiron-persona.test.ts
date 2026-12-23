import { describe, expect, it } from "vitest";
import { edgeOf, fadeMinds, giveMind, hasMind, landing, mindsOf, PERSONA_LIST, readOn, taleOf, withEdge, DNA, type Moment } from "../src/games/gridiron/gmPersona";
import { gameStories, mindsAfterGame, mindsForSeason, mindsMoved, storiesFor, tellStory } from "../src/games/gridiron/gmStories";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { decide, weeklyDecisions } from "../src/games/gridiron/gmLiving";
import { DEFAULT_RULES } from "../src/games/gridiron/gmRules";
import { effectsFor } from "../src/games/gridiron/sim/abilities/effects";
import type { Player } from "../src/games/gridiron/gmTypes";

const even: Moment = { home: false, lead: 0, quarter: 1, playoff: false, opponent: 9, bad: false };
const man = (persona: Player["persona"], more: Partial<Player> = {}) => ({ persona, morale: 65, ...more }) as Player;
const make = () => newCareer({ seed: 11, teamId: 3, coachName: "Test", slot: 1, rules: DEFAULT_RULES });

describe("who a player is", () => {
  it("shows in the moments that fit him, and only then", () => {
    expect(edgeOf(man(["Ice cold"]), even)).toBe(0);
    expect(edgeOf(man(["Ice cold"]), { ...even, quarter: 4, lead: -3 })).toBeGreaterThan(0.03);
    expect(edgeOf(man(["Front runner"]), { ...even, lead: -14 })).toBeLessThan(0);
    expect(edgeOf(man(["Big game"]), { ...even, playoff: true })).toBeGreaterThan(edgeOf(man(["Big game"]), even));
    expect(edgeOf(man(["Big game"]), { ...even, playoff: true }, 0)).toBe(0);
  });
  it("evens out over the league, so nobody gets easier or harder on average", () => {
    let [sum, n] = [0, 0];
    for (const d of PERSONA_LIST) for (const home of [true, false]) for (const lead of [-17, -10, -3, 3, 10, 17]) for (const quarter of [1, 2, 3, 4]) { sum += DNA[d].play({ ...even, home, lead, quarter }); n++; }
    expect(Math.abs(sum / n)).toBeLessThan(0.009);
  });
  it("makes the good numbers better and the errors smaller", () => {
    const up = withEdge(effectsFor([]), 0.05);
    expect(up.catchGrip).toBeGreaterThan(1);
    expect(up.aimDeep).toBeLessThan(1);
    expect(up.topSpeed).toBe(1);
  });
  it("decides how your words land, and the staff can tell you", () => {
    expect(landing(man(["Grinder"]), "discipline")).toBe(2);
    expect(landing(man(["Showman"]), "discipline")).toBe(-2);
    expect(readOn(man(["Showman", "Short fuse"]), "discipline")).toContain("blow up");
  });
});

describe("what is on his mind", () => {
  it("fades by itself, and a good day ends a bad spell", () => {
    const p = man(["Quiet"]);
    giveMind(p, "cold", 2);
    giveMind(p, "hot", 2);
    expect(mindsOf(p).map((m) => m.id)).toEqual(["hot"]);
    fadeMinds(p); fadeMinds(p);
    expect(p.minds).toBeUndefined();
  });
  it("holds a grudge against the club that let him go, and nobody else", () => {
    const c = make();
    const p = Object.values(c.players).find((x) => x.teamId === 5 && x.attrs.awr > 0 && !x.persona?.includes("Mercenary") && x.pos === "QB")!;
    for (const k in p.attrs) p.attrs[k as "spd"] = 85;
    p.teamId = 3;
    mindsMoved(c, p, 5);
    expect(edgeOf(p, { ...even, opponent: 5 }) - edgeOf(p, even)).toBeCloseTo(0.06, 5);
    expect(taleOf(p, 5)?.title).toBe("Grudge");
    expect(taleOf(p, 6)?.title).not.toBe("Grudge");
    expect(gameStories(c, { home: 3, away: 5 }).some((s) => s.player.id === p.id)).toBe(true);
  });
  it("comes from what really happened on Sunday", () => {
    const c = make();
    const g = c.schedule.find((x) => x.home === 3)!;
    const qb = Object.values(c.players).filter((x) => x.teamId === 3 && x.pos === "QB").sort((a, b) => b.attrs.awr - a.attrs.awr)[0];
    for (const k in qb.attrs) qb.attrs[k as "spd"] = 85;
    qb.persona = ["Leader"];
    const line = { gp: 1, pAtt: 30, pCmp: 11, pYds: 110, pTd: 0, pInt: 4 };
    mindsAfterGame(c, g, { score: [3, 30], players: { [qb.id]: line } } as never);
    expect(hasMind(qb, "cold")).toBe(true);
    const all = storiesFor(c, g);
    for (const s of all) for (const ch of s.choices) expect(ch.effect.length).toBeGreaterThan(5);
    expect(tellStory(c, "quarterback", "back", qb, undefined, g)).toContain(qb.last);
    expect(hasMind(qb, "cold")).toBe(false);
    expect(hasMind(qb, "grateful")).toBe(true);
  });
  it("puts stories among the week's decisions, and they can be answered", () => {
    const c = make();
    mindsForSeason(c);
    for (const p of Object.values(c.players)) if (p.teamId === 3) { p.persona = ["Fiery", "Showman"]; p.morale = 60; giveMind(p, "hot", 6); }
    let found = false;
    for (let week = 1; week <= 12 && !found; week++) {
      c.week = week;
      const d = weeklyDecisions(c).find((x) => x.kind === "story");
      if (!d) continue;
      found = true;
      expect(decide(c, d.id, d.choices[0].id).ok).toBe(true);
    }
    expect(found).toBe(true);
  });
});
