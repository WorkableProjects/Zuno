import { describe, expect, it } from "vitest";
import * as L from "../src/games/gridiron/rtg/life";
import { BUILDS, buy, costOf, FEATS, gateAt, NO_FEATS, openGates, shut, useKey } from "../src/games/gridiron/rtg/growth";
import { boosts, CAP, ITEMS } from "../src/games/gridiron/rtg/money";
import { COLLEGES, CONFERENCES, rollSchool } from "../src/games/gridiron/rtg/schools";
import { effectsFor } from "../src/games/gridiron/sim/abilities/effects";
import { tales } from "../src/games/gridiron/rtg/tales";
import { FINDS, learn, levelUp, SIGNATURES } from "../src/games/gridiron/rtg/abilities";
import { abilityOf } from "../src/games/gridiron/sim/abilities/defs";
import { rngFor } from "../src/games/gridiron/gmRandom";

const born = (seed = 5) => L.createLife({ seed, first: "Test", last: "Man", num: 7, kind: "Gunslinger", origin: "small", school: rollSchool(rngFor(seed, "s"), 3), heightIn: 75, weightLb: 212, skin: 2 });
const spend = (l: L.Life) => { for (let n = 0; n < 200 && BUILDS.some((b) => buy(L.man(l), b.k, l.bank, l.open, l.seed).ok); n++); };
/** Lives until `stop`, leaving everything to the game. */
function live(l: L.Life, stop: (l: L.Life) => boolean, most = 400) {
  for (let n = 0; n < most && !stop(l); n++) {
    if (l.step === "week") { if (L.nextGame(l)) { L.doJob(l, "study"); L.doJob(l, "throw"); L.doJob(l, "rest"); L.finish(l, null); spend(l); } else L.goOn(l); }
    else if (l.step === "after") L.goOn(l);
    else if (l.step === "signing") L.sign(l, l.offers[0].school);
    else if (l.step === "transfer") L.secondYear(l, null);
    else if (l.step === "stop") { if (L.stopNow(l)) L.doStop(l, 60, "Solid"); else { L.draftNight(l); L.turnPro(l, null); } }
    else if (l.step === "summer") L.endSummer(l, 60);
    else if (l.step === "yearend") L.newYear(l, l.years <= 1 ? { club: l.world!.userTeam, pay: 5, years: 3 } : null);
    else break;
  }
  return l;
}

describe("a life", () => {
  it("goes from the first high school game to the pros and out again without a dead end", () => {
    const l = live(born(), (x) => x.step === "yearend");
    expect(l.step).toBe("yearend");
    expect(l.book.map((b) => b.chapter)).toEqual(["hs", "college", "college", "pro"]);
    expect(l.book.every((b) => b.year > 2020)).toBe(true);
    L.retire(l);
    expect(l.step).toBe("done");
    expect(L.hallVote(l).share).toBeGreaterThanOrEqual(0);
    // The save can be written and read.
    expect(JSON.parse(JSON.stringify(l)).world.players[l.man].last).toBe("Man");
  }, 240000);
  it("keeps one body all the way: nothing is reset between chapters", () => {
    const l = live(born(8), (x) => x.step === "signing"), was = { ...L.man(l).attrs };
    L.sign(l, l.offers[0].school);
    for (const b of BUILDS) expect(L.man(l).attrs[b.k]).toBeGreaterThanOrEqual(was[b.k]);
    expect(L.man(l).id).toBe(L.MAN);
  }, 120000);
  it("can begin on draft night, with the years before it lived and written down", () => {
    const l = born(14);
    for (let n = 0; n < 200 && !L.reached(l, "draft"); n++) L.liveOn(l);
    expect(L.reached(l, "draft")).toBe(true);
    expect(l.book.map((b) => b.chapter)).toEqual(["hs", "college", "college"]);
    expect(l.stops).toHaveLength(5);
    expect(tales(l).length).toBeGreaterThan(4);
    for (const t of tales(l)) expect(t).not.toMatch(/undefined|NaN/);
  }, 200000);
  it("always has somewhere to go on signing day", () => {
    const l = live(born(11), (x) => x.step === "signing");
    expect(l.offers.length).toBeGreaterThan(1);
  }, 120000);
});
describe("getting better", () => {
  it("costs more the higher it is, and never stops", () => { let was = 0; for (let v = 40; v < 160; v++) { const c = costOf(v, 1); expect(c).toBeGreaterThanOrEqual(was); was = c; } });
  it("stops at 99 until the feat is done or a key is used, and then goes on past it", () => {
    const l = born(), p = L.man(l);
    p.attrs.thp = 99; l.bank.skill = 9999;
    expect(gateAt(99)).toBe(99);
    expect(buy(p, "thp", l.bank, l.open, 1).ok).toBe(false);
    expect(openGates(p, l.open, { ...NO_FEATS, longAir: 40 })).toEqual([]);
    expect(openGates(p, l.open, { ...NO_FEATS, longAir: 55 })).toContain("thp");
    for (let v = 99; v < 105; v++) expect(buy(p, "thp", l.bank, l.open, 1).ok).toBe(true);
    expect(p.attrs.thp).toBe(105);
    expect(shut(105, "thp", l.open)).toBe(true);
    expect(useKey(p, "thp", l.open)).toBe(true);
    for (const b of BUILDS) expect(FEATS[b.k].text.length).toBeGreaterThan(10);
  });
  it("lets nobody buy an ability he has not shown", () => {
    const l = born();
    l.bank.mind = 100;
    expect(learn(l, "moon_ball")).toMatch(/not shown/);
    l.deeds.deep = 12;
    expect(learn(l, "moon_ball")).toBeNull();
    for (const f of FINDS) expect(abilityOf(f.id), f.id).toBeDefined();
    for (const s of Object.values(SIGNATURES)) expect(abilityOf(s), s).toBeDefined();
  });
});
describe("levels", () => {
  it("makes an ability stronger, and says by how much", () => {
    const l = born();
    l.bank.mind = 500; l.deeds.deep = 12;
    learn(l, "moon_ball");
    expect(levelUp(l, "moon_ball")).toMatch(/of 36/);
    l.deeds.deep = 40;
    expect(levelUp(l, "moon_ball")).toBeNull();
    expect(L.man(l).abilities).toContain("moon_ball:2");
    const [one, two] = [effectsFor(["moon_ball"], { deep: true }), effectsFor(["moon_ball:2"], { deep: true })];
    expect(two.aimDeep).toBeLessThan(one.aimDeep);
    expect(abilityOf("moon_ball:2")!.text).toContain("30%");
  });
});
describe("money", () => {
  it("never buys more than the cap, whatever he owns", () => {
    const l = born();
    l.chapter = "pro"; l.clubStars = 5;
    l.owned = ITEMS.map((x) => ({ id: x.id, year: 2030 }));
    const b = boosts(l);
    for (const v of Object.values(b)) expect(v).toBeLessThanOrEqual(CAP);
    expect(Object.values(b).reduce((a, v) => a + v, 0)).toBeLessThanOrEqual(CAP + 3);
  });
});
describe("schools", () => {
  it("are a hundred, in ten conferences, and no two alike", () => {
    expect(COLLEGES).toHaveLength(100);
    expect(CONFERENCES).toHaveLength(10);
    expect(new Set(COLLEGES.map((c) => c.name)).size).toBe(100);
    expect(new Set(COLLEGES.map((c) => c.abbr)).size).toBe(100);
    for (const c of COLLEGES) { expect(c.stars).toBeGreaterThanOrEqual(1); expect(c.stars).toBeLessThanOrEqual(5); expect(c.colors[0]).toMatch(/^#[0-9a-f]{6}$/i); }
  });
  it("keeps every school apart from the pros: its name, its letters and its crest", async () => {
    const { COLLEGES, neighbours, rollSchool } = await import("../src/games/gridiron/rtg/schools"), { schoolMark } = await import("../src/games/gridiron/rtg/marks");
    const { generateLeague } = await import("../src/games/gridiron/gmLeague"), { buildCrest, readDesign } = await import("../src/games/gridiron/gmCrestDesign"), { rngFor } = await import("../src/games/gridiron/gmRandom");
    const pro = generateLeague(1).teams, names = new Set(pro.map((t) => t.name)), letters = new Set(pro.map((t) => t.abbr));
    expect(COLLEGES.filter((c) => names.has(c.mascot) || letters.has(c.abbr)).map((c) => c.name)).toEqual([]);
    expect(new Set(COLLEGES.map((c) => c.mascot)).size).toBe(COLLEGES.length);
    const town = neighbours(4, rollSchool(rngFor(4, "me")));
    expect(town.filter((s) => names.has(s.mascot)).map((s) => s.mascot)).toEqual([]);
    const marks = [...COLLEGES.map((c) => schoolMark(c, "college")), ...town.map((s) => schoolMark(s, "hs"))];
    for (const m of marks) { expect(readDesign(m)).toEqual(m); expect(buildCrest(m, () => null)).not.toBeNull(); }
  });
  it("knows before every snap whether it is his, so the rest of the game can be played ahead", async () => {
    const { hisNext, isHis } = await import("../src/games/gridiron/gmPhysics"), { createGame, step } = await import("../src/games/gridiron/gmEngine");
    const l = L.createLife({ seed: 5, first: "Test", last: "Man", num: 7, kind: "Gunslinger", origin: "small", school: { ...rollSchool(rngFor(5, "s"), 3), image: { data: "data:image/png;base64,iVBORw0KGgo=" } }, heightIn: 75, weightLb: 212, skin: 2 }), c = l.world!, g = createGame({ home: c.teams[0], away: c.teams[1], players: c.players, seed: 9, rules: c.rules });
    // His own logo is on the team; the others keep theirs.
    expect(c.teams[0].logo.image?.data).toContain("data:image/png");
    expect(c.teams[1].logo.image).toBeUndefined();
    let his = 0, others = 0;
    for (let n = 0; n < 400 && g.phase !== "final"; n++) {
      const review = !!g.review, said = hisNext(g, l.man), r = step(g, { ask: true });
      if (!r || review) continue;
      expect(isHis(r.spec, l.man)).toBe(said);
      if (said) { his++; expect(r.spec.offTeam).toBe(c.teams[0].id); expect(["punt", "fg", "kickoff", "pat"]).not.toContain(r.spec.special); } else others++;
    }
    expect(g.phase).toBe("final");
    expect(his).toBeGreaterThan(15);
    expect(others).toBeGreaterThan(his * 0.7);
  });
});

describe("who calls the plays", () => {
  it("is the coach, until he trusts him with a change at the line and then with the call sheet", () => {
    const l = born();
    l.trust = 55; expect(L.callsOf(l)).toBe("coach");
    l.trust = 60; expect(L.callsOf(l)).toBe("checks");
    // Trust alone is not enough, and neither is time alone.
    l.trust = 90; l.together = L.SHEET.games - 1; expect(L.callsOf(l)).toBe("checks");
    l.trust = L.SHEET.trust - 1; l.together = 20; expect(L.callsOf(l)).toBe("checks");
    l.trust = L.SHEET.trust; l.together = L.SHEET.games; expect(L.callsOf(l)).toBe("sheet");
    // One bad day does not take it away; a coach who no longer trusts him does.
    l.sheet = true; l.trust = 64; expect(L.callsOf(l)).toBe("sheet");
    l.trust = 59; expect(L.callsOf(l)).toBe("coach");
  });
  it("counts the games he plays, tells him when the sheet is his, and starts over with a new coach", () => {
    const l = born();
    l.trust = 100; l.together = L.SHEET.games - 1;
    while (l.step !== "week" || !L.mayPlay(l).ok) L.goOn(l);
    const before = l.phone.length;
    L.finish(l, null);
    expect(l.last?.played).toBe(true);
    expect(l.together).toBe(L.SHEET.games);
    expect(L.callsOf(l)).toBe("sheet");
    expect(l.phone.slice(0).some((m) => JSON.stringify(m).includes("call sheet is yours")), String(before)).toBe(true);
    for (let n = 0; n < 60 && l.chapter === "hs"; n++) { if (l.step === "week" && L.nextGame(l)) L.finish(l, null); else if (l.step === "signing") L.sign(l, l.offers[0].school); else L.goOn(l); }
    expect(l.chapter).toBe("college");
    expect(l.together).toBe(0);
    expect(L.callsOf(l)).not.toBe("sheet");
  });
  it("goes by this season's games in a life saved before games were counted", () => {
    const l = born();
    delete l.together; l.trust = 80; l.grades = [70, 80, 75, 90, 66];
    expect(L.callsOf(l)).toBe("sheet");
    l.grades = [70]; expect(L.callsOf(l)).toBe("checks");
  });
});
