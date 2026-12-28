import { describe, expect, it } from "vitest";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { rngFor } from "../src/games/gridiron/gmRandom";
import { createLife, doStop, draftNight, endSummer, liveOn, man, moveClub, stopNow, turnPro, myTeam, starts, type Life } from "../src/games/gridiron/rtg/life";
import { KNOCK, KNOCKS } from "../src/games/gridiron/rtg/knocks";
import { askOut, contestNow, DARES, daresNow, darePays, donate, dress, extend, FUND, goalAt, invest, knockNow, makeRoom, MARKS, mayBet, more, open, sellOut, settle, settleBet, suitors, take, VENTURES } from "../src/games/gridiron/rtg/more";
import { ITEMS } from "../src/games/gridiron/rtg/money";
import type { GameGrade } from "../src/games/gridiron/rtg/impact";
import { emptyStats } from "../src/games/gridiron/gmPlayers";
import { rollSchool } from "../src/games/gridiron/rtg/schools";

const fresh = (seed = 5): Life => createLife({ seed, first: "Test", last: "Man", num: 7, kind: "Gunslinger", origin: "small", school: rollSchool(rngFor(seed, "s"), 3), heightIn: 75, weightLb: 212, skin: 2 });
const grade = (x: Partial<GameGrade> & { line?: Partial<GameGrade["line"]> } = {}): GameGrade => ({ deeds: {}, grade: 70, impact: 70, stats: 70, plays: [], situations: {}, won: true, tied: false, snaps: 50, word: "", ...x, feats: { won: true, longAir: 0, perfectDrive: false, thirds: 0, bombs: 0, behind: 0, turnovers: 0, longRun: 0, onTheMove: false, toughScore: false, ...x.feats }, line: { ...emptyStats(), pAtt: 20, pCmp: 14, pYds: 240, pTd: 2, ...x.line } } as GameGrade);
describe("what happens beside the games", () => {
  it("has a door that somebody knocks on, and every answer works in every chapter it can come in", () => {
    expect(KNOCKS.length).toBeGreaterThan(55);
    expect(new Set(KNOCKS.map((k) => k.id)).size).toBe(KNOCKS.length);
    for (const k of KNOCKS) {
      expect(k.replies.length, k.id).toBeGreaterThan(1);
      // A thing with a price always has a way out that is free.
      expect(k.replies.some((a) => (a.does.cash ?? 0) >= 0), k.id).toBe(true);
      for (const a of k.replies) if (a.then) { const next = KNOCK.get(a.then[0])!; expect(next?.later, `${k.id} leads to ${a.then[0]}`).toBe(true); }
      for (let n = 0; n < k.replies.length; n++) { const l = fresh(); l.cash = 1e7; more(l).knock = k.id; const r = open(l, n); expect(r?.back, k.id).toBeTruthy(); expect(knockNow(l)).toBeNull(); expect(Math.min(l.energy, l.calm, l.trust, l.chem, l.study, l.cash)).toBeGreaterThanOrEqual(0); expect(Math.max(l.energy, l.calm, l.trust, l.chem, l.study)).toBeLessThanOrEqual(100); }
    }
    const poor = fresh(); poor.cash = 0; more(poor).knock = "rookiebill";
    expect(open(poor, 0)).toBeNull();
  }, 60_000);
  it("brings the second half of a story back when it is time", () => {
    const l = fresh(); more(l).knock = "jv"; open(l, 0);
    expect(more(l).later).toHaveLength(1);
    let came = false;
    for (let i = 0; i < 40 && !came; i++) { liveOn(l); came = !!more(l).seen.jv2 || more(l).knock === "jv2"; }
    expect(came).toBe(true);
  });
  it("offers three dares, pays for the one he took, and pays more for a run of them", () => {
    const l = fresh(), three = daresNow(l);
    expect(three.map((d) => d.hard)).toEqual([1, 2, 3]);
    const e = darePays(l, three[0]), was = l.bank.skill;
    take(l, three[0].id);
    const good = grade({ grade: 99, line: { pYds: 420, pTd: 5, rTd: 1, rYds: 60, pCmp: 20, pInt: 0, sacked: 0 }, feats: { thirds: 9, longAir: 60, bombs: 3, behind: 20, longRun: 45 } as never });
    for (const d of DARES) expect(d.did(good), d.text).toBe(true);
    expect(settle(l, good, true)[0]).toMatch(/^Dare made/);
    expect(l.bank.skill).toBe(was + (e.skill ?? 0));
    expect(more(l).streak).toBe(1);
    expect(darePays(l, three[0]).skill!).toBeGreaterThanOrEqual(e.skill!);
    take(l, three[2].id);
    settle(l, grade({ grade: 20, won: false, line: { pYds: 10, pTd: 0, pCmp: 1, pInt: 4 } }), true);
    expect(more(l).streak).toBe(0);
    // Somebody who did not play neither makes nor misses it.
    more(l).streak = 3; take(l, three[0].id); settle(l, grade(), false);
    expect(more(l).streak).toBe(3);
  });
  it("sets goals that can be reached for each season, once", () => {
    const l = fresh(), g = more(l).goals;
    expect(g).toHaveLength(4);
    expect(g.filter((x) => x.key)).toHaveLength(1);
    for (const x of g) expect(goalAt(l, x)).toBeLessThanOrEqual(x.need);
    liveOn(l); liveOn(l);
    expect(more(l).goals).toBe(g);
  });
  it("lets him throw for money once a week, and never for more than he has", () => {
    const l = fresh(), c = contestNow(l)!;
    l.cash = 0; expect(mayBet(l)).toMatch(/cover/);
    l.cash = 500; expect(mayBet(l)).toBeNull();
    expect(settleBet(l, 100).won).toBe(true);
    expect(l.cash).toBe(500 + c.bet);
    expect(mayBet(l)).toMatch(/Once/);
  });
  it("dresses the locker in real colors only", () => {
    const l = fresh(); dress(l, { light: "#ffaa00", wood: "red", sign: "  Win the day  ", poster: "nope" });
    expect(more(l).room).toEqual({ light: "#ffaa00", sign: "Win the day" });
  });
  it("sells nothing twice under one name, and says what everything does", () => {
    expect(new Set(ITEMS.map((x) => x.id)).size).toBe(ITEMS.length);
    expect(ITEMS.length).toBeGreaterThan(65);
    for (const x of ITEMS) expect(x.does.length, x.id).toBeGreaterThan(5);
  });
});
describe("in the pros", () => {
  let l: Life;
  it("gets there with everything along the way", () => {
    l = fresh();
    for (let n = 0; n < 200 && !(l.chapter === "pro" && l.step === "week" && l.week > 2); n++) { if (l.step === "stop") { if (stopNow(l)) doStop(l, 70, "Solid"); else { draftNight(l); turnPro(l, null); } } else if (l.step === "summer") endSummer(l, 60); else liveOn(l); }
    expect(l.chapter).toBe("pro");
    expect(Object.keys(more(l).marks).length).toBeGreaterThan(3);
    expect(Object.keys(more(l).seen).length).toBeGreaterThan(6);
    for (const m of MARKS) expect(() => m.did(l), m.id).not.toThrow();
  }, 120_000);
  it("runs businesses and a foundation", () => {
    l.cash = 3e7;
    for (const v of VENTURES.filter((x) => x.from === "pro").slice(0, 3)) expect(invest(l, v.id)).toBeNull();
    const put = more(l).ventures.reduce((n, x) => n + x.put, 0);
    for (let i = 0; i < 6; i++) { l.week++; settle(l, grade(), false); }
    expect(more(l).ventures.reduce((n, x) => n + x.worth, 0)).toBeGreaterThan(put * 0.3);
    expect(sellOut(l, more(l).ventures[0].id)).toBeGreaterThan(0);
    l.week -= 6;
    expect(donate(l, FUND[0][0])).toMatch(FUND[0][1]);
    l.cash = 5; expect(donate(l, 100)).toMatch(/do not have/);
  });
  it("gives money back, gets a new deal, and asks out, each once a year", () => {
    l.salary = 20;
    const wr = Math.max(...Object.values(l.world!.players).filter((p) => p.teamId === l.world!.userTeam && p.pos === "WR").map(ovr));
    expect(makeRoom(l, 0.25, 0)).toMatch(/\+\d/);
    expect(l.salary).toBe(15);
    expect(Math.max(...Object.values(l.world!.players).filter((p) => p.teamId === l.world!.userTeam && p.pos === "WR").map(ovr))).toBeGreaterThanOrEqual(wr);
    expect(makeRoom(l, 0.25, 0)).toMatch(/this year/);
    expect(extend(l, 30).text.length).toBeGreaterThan(10);
    expect(extend(l, 30).text).toMatch(/this year/);
    const s = suitors(l);
    expect(s).toHaveLength(l.world!.teams.length - 1);
    // The move itself, and that the season goes on from there.
    const to = s[0].club; moveClub(l, to);
    expect(l.world!.userTeam).toBe(to);
    expect(man(l).teamId).toBe(to);
    expect(myTeam(l).depth.QB).toContain(l.man);
    for (let i = 0; i < 4; i++) liveOn(l);
    expect(man(l).teamId).toBe(to);
    void starts; expect(askOut(l, 999, moveClub).ok).toBe(false);
  }, 60_000);
});
describe("money and jobs", () => {
  it("puts a real price on a man nobody rates, and on one everybody does", async () => {
    const { market } = await import("../src/games/gridiron/rtg/life");
    const l = fresh();
    for (const v of [45, 64, 66, 80, 99]) { for (const k of Object.keys(man(l).attrs)) (man(l).attrs as unknown as Record<string, number>)[k] = v; expect(market(l).ask, String(v)).toBeGreaterThan(0); }
  });
  it("lets a backup go against the starter once a week, and only a backup", async () => {
    const { duelNow, mayDuel, settleDuel } = await import("../src/games/gridiron/rtg/more");
    const l = fresh();
    expect(duelNow(l)).toBeNull();
    myTeam(l).depth.QB = [...myTeam(l).depth.QB!.filter((id) => id !== l.man), l.man];
    expect(mayDuel(l)).toBe(true);
    const was = l.trust;
    expect(settleDuel(l, 100).won).toBe(true);
    expect(l.trust).toBeGreaterThan(was);
    expect(mayDuel(l)).toBe(false);
  });
});
describe("God Mode over all of it", () => {
  it("sends somebody to the door, fills the wall, and takes it back again", async () => {
    const G = await import("../src/games/gridiron/rtg/god"), M = await import("../src/games/gridiron/rtg/godMore");
    const l = fresh(); G.setGod(l, true);
    expect(G.change(l, "door", M.sendKnock("prank"))).toBeNull();
    expect(knockNow(l)!.id).toBe("prank");
    expect(G.change(l, "no", M.sendKnock("cover"))).toMatch(/chapter/);
    const was = Object.keys(more(l).marks).length;
    G.change(l, "all", M.hangAll);
    expect(Object.keys(more(l).marks)).toHaveLength(MARKS.length);
    G.undo(l);
    expect(Object.keys(more(l).marks)).toHaveLength(was);
    G.change(l, "goals", M.reachGoals);
    expect(more(l).goals.every((g) => g.done)).toBe(true);
    G.change(l, "shop", M.setVenture("gym", 5e6));
    expect(more(l).ventures[0].worth).toBe(5e6);
    G.change(l, "streak", M.setStreak(12));
    expect(more(l).best).toBe(12);
    G.change(l, "aims", M.newAims);
    expect(more(l).goals.some((g) => g.done)).toBe(false);
  });
});
