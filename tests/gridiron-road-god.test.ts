import { describe, expect, it } from "vitest";
import { applyEdits, become, type GodEdit } from "../src/games/gridiron/gmGod";
import { rngFor } from "../src/games/gridiron/gmRandom";
import * as G from "../src/games/gridiron/rtg/god";
import * as L from "../src/games/gridiron/rtg/life";
import { overallOf } from "../src/games/gridiron/rtg/growth";
import { rollSchool } from "../src/games/gridiron/rtg/schools";

const born = (seed = 5) => L.createLife({ seed, first: "Test", last: "Man", num: 7, kind: "Gunslinger", origin: "small", school: rollSchool(rngFor(seed, "s"), 3), heightIn: 75, weightLb: 212, skin: 2 });
const now = () => Promise.resolve();
/** The screen's way of editing the league. */
const league = (l: L.Life, ...edits: GodEdit[]): string | null => {
  const r = applyEdits(l.world!, edits);
  if (!r.ok) return r.reason;
  return G.worldRefuses(l, r.career) ?? G.change(l, r.message, (x) => { become(x.world!, r.career); G.worldChanged(x); });
};
function edited(l: L.Life) {
  const me = l.man, mate = L.myTeam(l).depth.WR![0], c = () => l.world!;
  expect(league(l, { op: "player.overall", id: me, target: 97 })).toBeNull();
  expect(overallOf(L.man(l))).toBe(97);
  expect(league(l, { op: "player.max", id: mate })).toBeNull();
  expect(league(l, { op: "team.set", id: 1, patch: { name: "Changed" } })).toBeNull();
  expect(c().teams[1].name).toBe("Changed");
  expect(league(l, { op: "heal.all" })).toBeNull();
  // He can't be edited out of his own life.
  for (const e of [{ op: "player.delete", id: me }, { op: "player.retire", id: me }, { op: "player.set", id: me, patch: { pos: "WR" } }, { op: "player.move", id: me, to: "fa" }] as GodEdit[]) expect(league(l, e), e.op).not.toBeNull();
  expect(L.man(l).pos).toBe("QB");
}

describe("God Mode in Road to Glory", () => {
  it("changes him, his life and his league in high school, and takes it all back", () => {
    const l = born();
    G.setGod(l, true);
    expect(l.world!.god?.on).toBe(true);
    const was = { cash: l.cash, trust: l.trust, ovr: overallOf(L.man(l)), team: l.world!.teams[1].name };
    edited(l);
    expect(G.change(l, "Cash", G.setGauge("cash", 5e6))).toBeNull();
    expect(G.change(l, "Trust", G.setGauge("trust", 400))).toBeNull();
    expect(l.trust).toBe(100);
    expect(G.change(l, "Pay", G.setPay(20, 4))).toMatch(/pros/);
    expect(l.cash).toBe(5e6);
    while (G.changesOf(l).length) G.undo(l);
    expect({ cash: l.cash, trust: l.trust, ovr: overallOf(L.man(l)), team: l.world!.teams[1].name }).toEqual(was);
    while (G.redo(l));
    expect([l.cash, l.trust, overallOf(L.man(l)), l.world!.teams[1].name]).toEqual([5e6, 100, 97, "Changed"]);
    // The life goes on from there, and the mark stays after it is turned off.
    G.setGod(l, false);
    expect(l.god).toMatchObject({ on: false });
    L.finish(l, null); L.goOn(l);
    expect(["week", "signing"]).toContain(l.step);
  });
  it("keeps its rules week after week", () => {
    const l = born();
    G.setGod(l, true);
    for (const [k] of G.RULES) l.god!.rules[k] = true;
    for (let n = 0; n < 4; n++) {
      L.man(l).injury = { name: "Knee", weeks: 9, ir: false } as never;
      l.study = 0; l.trust = 3; l.energy = 1; l.cash = 0;
      G.holdRules(l);
      expect(L.mayPlay(l)).toMatchObject({ ok: true });
      expect(L.callsOf(l)).toBe("sheet");
      expect(l.energy).toBe(100);
      expect(l.cash).toBeGreaterThanOrEqual(1e6);
      L.finish(l, null); L.goOn(l); G.holdRules(l);
      if (l.step !== "week") break;
    }
  });
  it("sends any school's letter, decides the draft, and works the same in college and in the pros", async () => {
    const l = born(8);
    G.setGod(l, true);
    expect(G.change(l, "Letter", G.offer(0, 1))).toBeNull();
    expect(l.offers.find((o) => o.school === 0)).toMatchObject({ chart: 1 });
    await G.playAhead(l, "college", now);
    expect(l.chapter).toBe("college");
    edited(l);
    expect(G.change(l, "Loved", G.setLike("all", 100, 1))).toBeNull();
    const club = l.clubs[11].id;
    expect(G.change(l, "Draft", G.draftTo(club, 3))).toBeNull();
    await G.playAhead(l, "drafted", now);
    expect(l.step).toBe("drafted");
    expect(l.drafted).toMatchObject({ club, pick: 3, round: 1 });
    L.turnPro(l, null);
    L.endSummer(l, 60);
    G.holdRules(l);
    expect(l.chapter).toBe("pro");
    expect(l.world!.userTeam).toBe(club);
    edited(l);
    expect(G.change(l, "Pay", G.setPay(42, 5))).toBeNull();
    expect([l.salary, l.years, L.man(l).contract.years.length]).toEqual([42, 5, 5]);
    const to = (club + 5) % 32;
    expect(G.change(l, "Move", G.toClub(to))).toBeNull();
    expect([l.world!.userTeam, L.man(l).teamId, L.starts(l), L.togetherOf(l)]).toEqual([to, to, true, 0]);
    const g = L.nextGame(l);
    if (g) { L.finish(l, null); expect(l.last?.played).toBe(true); }
  }, 60000);
});

describe("the all-star game", () => {
  it("is the best of his league, East against West, with him in it, and leaves the save alone", async () => {
    const { autoSim } = await import("../src/games/gridiron/gmCareer").then((m) => ({ autoSim: m.playOut }));
    const l = born(9);
    await G.playAhead(l, "draft", now);
    expect(L.stopNow(l)?.id).toBe("allstar");
    const before = JSON.stringify(l.world), { c, game } = L.starDay(l), mine = Object.values(c.players).filter((p) => p.teamId === 0), theirs = Object.values(c.players).filter((p) => p.teamId === 1);
    expect(JSON.stringify(l.world)).toBe(before);
    expect(mine.length).toBeGreaterThan(40); expect(theirs.length).toBeGreaterThan(40);
    expect(c.teams[0].depth.QB![0]).toBe(l.man);
    for (const side of [mine, theirs]) expect(new Set(side.map((p) => p.num)).size).toBe(side.length);
    const out = autoSim(c, game, { mine: 0 });
    l.star = { night: 70 };
    L.endStars(l, out.state);
    expect(l.star).toBeUndefined();
    expect(l.stops.at(-1)).toMatchObject({ id: "allstar" });
    expect(L.stopNow(l)?.id).toBe("combine");
  }, 60000);
});
