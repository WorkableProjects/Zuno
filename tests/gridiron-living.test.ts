import { describe, expect, it } from "vitest";
import { advance, askingSalary, capSpace, newCareer, rosterCounts } from "../src/games/gridiron/gmCareer";
import { computeStandings, teamPlayers } from "../src/games/gridiron/gmLeague";
import {
  addWear, captains, cpuTrade, decide, delegate, GOAL_LABEL, growthOf, isStarter, moodOf, nameCaptain, newsFeed, setGoal, signUndrafted, spendGrowth, staffPlan, talk,
  teamTendencies, undraftedWindow, weeklyDecisions, type Decision, type DecisionKind,
} from "../src/games/gridiron/gmLiving";
import { abilityPremium, ovr } from "../src/games/gridiron/gmPlayers";
import { rngFor } from "../src/games/gridiron/gmRandom";
import { abilityOf } from "../src/games/gridiron/sim/abilities/defs";
import type { Career } from "../src/games/gridiron/gmTypes";

const fresh = (seed = 11): Career => newCareer({ seed, teamId: 0, coachName: "Test", slot: 1 });
const copy = (c: Career): Career => JSON.parse(JSON.stringify(c)) as Career;
/** Everything a player could notice, leaving out the news feed and the decision card itself. */
const visible = (c: Career) => {
  const { news: _news, nextNews: _n, decisions: _d, lastKinds: _k, ...living } = c.living!;
  return JSON.stringify([c.players, c.teams, c.training, c.offers, c.jobSecurity, living]);
};
const mine = (c: Career) => teamPlayers(0, c.players).sort((a, b) => ovr(b) - ovr(a) || a.id - b.id);

/** A career a few weeks in, with a bit of everything going wrong. */
function troubled(seed = 11): Career {
  const c = fresh(seed);
  for (let i = 0; i < 4; i++) advance(c);
  c.cap = 9999;
  const roster = mine(c);
  roster[0].wear = 70;
  roster[1].injury = { name: "Sprain", weeks: 5, ir: false };
  roster[2].injury = { name: "Holdout", weeks: 2, ir: false };
  c.living!.holdouts[roster[2].id] = { perYear: askingSalary(c, roster[2]), refused: 0 };
  c.living!.demands.push(roster[3].id);
  c.living!.key = "";
  return c;
}

describe("weekly decisions", () => {
  it("offers two to four, each with stakes, choices and effects", () => {
    const c = fresh();
    for (let i = 0; i < 18; i++) {
      const list = weeklyDecisions(c);
      if (c.phase === "regular") {
        expect(list.length).toBeGreaterThanOrEqual(2);
        expect(list.length).toBeLessThanOrEqual(4);
      }
      for (const d of list) {
        expect(d.stakes.length).toBeGreaterThan(5);
        expect(d.choices.length).toBeGreaterThanOrEqual(2);
        for (const x of d.choices) expect(x.effect.length).toBeGreaterThan(5);
      }
      expect(weeklyDecisions(c)).toBe(list);
      advance(c);
    }
  }, 60_000);

  it("every open choice changes something you can see", () => {
    const kinds = new Set<DecisionKind>();
    const worlds: Career[] = [troubled(), troubled(7), fresh(3)];
    const later = fresh(5);
    for (let i = 0; i < 8; i++) {
      advance(later);
      worlds.push(copy(later));
    }
    const check = (c: Career) => {
      for (const d of weeklyDecisions(c)) {
        kinds.add(d.kind);
        for (const choice of d.choices) {
          if (choice.disabled) continue;
          const w = copy(c);
          const before = visible(w);
          const res = decide(w, d.id, choice.id);
          expect(res.ok, `${d.kind}:${choice.id} ${res.message}`).toBe(true);
          expect(visible(w), `${d.kind}:${choice.id}`).not.toBe(before);
          expect(decide(w, d.id, choice.id).ok).toBe(false);
          expect(newsFeed(w).some((n) => n.kind === "decision" || n.kind === "story")).toBe(true);
        }
      }
    };
    // Nothing urgent: long deals, weak backups and a captain already named, so the quiet-week questions come up.
    const quiet = fresh(6);
    nameCaptain(quiet, mine(quiet)[0].id);
    for (const p of mine(quiet)) {
      p.contract.years = [p.contract.years[0], p.contract.years[0]];
      if (!isStarter(quiet, p)) for (const k of Object.keys(p.attrs) as Array<keyof typeof p.attrs>) p.attrs[k] = Math.max(1, p.attrs[k] - 25);
    }
    worlds.push(quiet);
    worlds.forEach(check);
    for (const k of ["holdout", "demand", "wear", "injury", "contract", "snaps", "losses", "captain", "young", "practice"] as DecisionKind[]) expect(kinds, k).toContain(k);
  }, 60_000);

  it("lets staff preview a plan before applying it", () => {
    const c = troubled();
    const d = weeklyDecisions(c)[0] as Decision;
    const before = visible(c);
    const plan = staffPlan(c, d)!;
    expect(visible(c)).toBe(before);
    expect(d.choices.map((x) => x.id)).toContain(plan.choiceId);
    expect(plan.why.length).toBeGreaterThan(5);
    expect(delegate(c, d.id).ok).toBe(true);
    expect(d.resolved).toBe(plan.choiceId);
    expect(staffPlan(c, d)).toBeNull();
  }, 60_000);

  it("paying a holdout ends it and raises his pay at once", () => {
    const c = troubled();
    const d = weeklyDecisions(c).find((x) => x.kind === "holdout")!;
    const p = c.players[d.playerId!];
    const ask = c.living!.holdouts[p.id].perYear;
    expect(decide(c, d.id, "pay").ok).toBe(true);
    expect(p.injury).toBeNull();
    expect(c.living!.holdouts[p.id]).toBeUndefined();
    expect(p.contract.years[0].cap).toBeGreaterThanOrEqual(ask);
  }, 60_000);

  it("is the same for the same seed and choices", () => {
    const run = () => {
      const c = fresh(8);
      for (let i = 0; i < 6; i++) {
        for (const d of weeklyDecisions(c)) delegate(c, d.id);
        advance(c);
      }
      return JSON.stringify([c.players, c.living, c.picks]);
    };
    expect(run()).toBe(run());
  }, 60_000);
});

describe("people", () => {
  it("gives every player a mood with a plain reason", () => {
    const c = fresh();
    for (const p of mine(c)) {
      const m = moodOf(c, p);
      expect(["Happy", "Content", "Unsettled", "Unhappy"]).toContain(m.label);
      expect(m.reason.endsWith(".")).toBe(true);
    }
  });

  it("talking works once a week, goals once a season", () => {
    const c = fresh();
    const p = mine(c)[0];
    expect(talk(c, p.id).ok).toBe(true);
    expect(talk(c, p.id).ok).toBe(false);
    expect(setGoal(c, p.id, "win").ok).toBe(true);
    expect(setGoal(c, p.id, "healthy").ok).toBe(false);
    expect(newsFeed(c).map((n) => n.kind)).toEqual(expect.arrayContaining(["talk", "goal"]));
    expect(GOAL_LABEL.win).toMatch(/winning/);
  });

  it("allows three captains and takes the armband back", () => {
    const c = fresh();
    const [a, b, d, e] = mine(c);
    for (const p of [a, b, d]) expect(nameCaptain(c, p.id).ok).toBe(true);
    expect(nameCaptain(c, e.id).ok).toBe(false);
    expect(captains(c)).toHaveLength(3);
    expect(nameCaptain(c, a.id).ok).toBe(true);
    expect(captains(c)).toHaveLength(2);
  });

  it("spends growth points only within potential", () => {
    const c = fresh();
    const p = mine(c).find((x) => x.pos === "WR")!;
    p.pot = 99;
    p.growth = 3;
    const g = growthOf(c, p);
    const o = g.options.find((x) => !x.blocked)!;
    const value = p.attrs[o.attr];
    expect(spendGrowth(c, p.id, o.attr).ok).toBe(true);
    expect(p.attrs[o.attr]).toBe(value + 1);
    expect(p.growth).toBe(3 - o.cost);
    p.pot = growthOf(c, p).overall;
    expect(spendGrowth(c, p.id, o.attr).ok).toBe(false);
    expect(spendGrowth(c, p.id, "kpw").ok).toBe(false);
  });

  it("abilities raise what a player asks for, modestly", () => {
    const c = fresh();
    const p = mine(c)[0];
    p.abilities = [p.abilities![0]];
    const plain = askingSalary(c, p);
    p.abilities.push("ice_pocket", "deep_sight");
    expect(abilityPremium(p)).toBeCloseTo(1.08);
    expect(askingSalary(c, p)).toBeGreaterThan(plain);
    expect(askingSalary(c, p)).toBeLessThanOrEqual(plain * 1.13);
  });
});

describe("league", () => {
  it("carries wear across weeks and counts watched hits", () => {
    const c = fresh();
    const p = mine(c).find((x) => x.pos === "RB")!;
    addWear(c, { [p.id]: 400 });
    expect(p.wear).toBeGreaterThan(40);
    const before = p.wear!;
    advance(c);
    expect(p.wear).toBeGreaterThan(0);
    expect(p.wear).toBeLessThan(before);
    for (let i = 0; i < 5; i++) advance(c);
    expect(Object.values(c.players).some((x) => x.teamId !== null && (x.wear ?? 0) > 5)).toBe(true);
  }, 60_000);

  it("describes each team's tendencies without changing it", () => {
    const c = fresh();
    const before = JSON.stringify(c.teams);
    const all = c.teams.map((t) => teamTendencies(c, t.id));
    expect(JSON.stringify(c.teams)).toBe(before);
    for (const t of all) {
      expect(t.passRate).toBeGreaterThanOrEqual(0.35);
      expect(t.passRate).toBeLessThanOrEqual(0.72);
      expect(t.featured.length).toBeGreaterThan(0);
    }
    expect(new Set(all.map((t) => t.passRate.toFixed(3))).size).toBeGreaterThan(10);
  });

  it("computer teams trade with each other and never touch your roster", () => {
    let done = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const c = fresh(seed);
      for (let i = 0; i < 6; i++) advance(c);
      const yours = mine(c).map((p) => p.id).join();
      const sizes = () => c.teams.map((t) => teamPlayers(t.id, c.players).length);
      const before = sizes();
      const space = c.teams.map((t) => capSpace(c, t.id));
      for (let i = 0; i < 5; i++) if (cpuTrade(c, rngFor(seed, i))) done++;
      expect(mine(c).map((p) => p.id).join()).toBe(yours);
      sizes().forEach((n, i) => expect(n).toBeLessThanOrEqual(Math.max(53, before[i])));
      for (const t of c.teams) expect(capSpace(c, t.id), t.abbr).toBeGreaterThanOrEqual(Math.min(0, space[t.id]));
    }
    expect(done).toBeGreaterThan(0);
  }, 60_000);

  it("opens an undrafted rookie window in camp", () => {
    const c = fresh(2);
    let guard = 0;
    while (c.phase !== "camp" && guard++ < 40) advance(c);
    const list = undraftedWindow(c);
    expect(list.length).toBeGreaterThan(20);
    expect(weeklyDecisions(c).some((d) => d.kind === "undrafted")).toBe(true);
    c.cap = 9999;
    const p = list[0];
    expect(signUndrafted(c, p.id).ok).toBe(true);
    expect(p.teamId).toBe(0);
    advance(c);
    expect(undraftedWindow(c)).toEqual([]);
  }, 60_000);

  it("stays healthy over ten seasons", () => {
    const c = fresh(4);
    let guard = 0;
    let seasons = 0;
    while (seasons < 10 && guard++ < 600) {
      for (const d of weeklyDecisions(c)) delegate(c, d.id);
      const lastWeek = c.phase === "regular" && c.week === 18;
      const year = c.year;
      advance(c);
      if (lastWeek) {
        const wins = Object.values(computeStandings(c.teams, c.schedule)).map((s) => s.w);
        expect(Math.max(...wins) - Math.min(...wins)).toBeGreaterThanOrEqual(6);
        expect(Math.max(...wins)).toBeLessThanOrEqual(17);
      }
      if (c.year !== year) {
        seasons++;
        for (const t of c.teams) {
          expect(capSpace(c, t.id), `${t.abbr} ${c.year}`).toBeGreaterThanOrEqual(0);
          const n = rosterCounts(c, t.id).active;
          expect(n).toBeLessThanOrEqual(53);
          expect(n).toBeGreaterThanOrEqual(33);
        }
        const active = Object.values(c.players).filter((p) => p.teamId !== null);
        for (const p of active) expect(p.abilities!.some((id) => abilityOf(id)?.tier === "trait")).toBe(true);
        expect(active.filter((p) => p.dev === "Superstar").length).toBeLessThan(150);
        expect(c.living!.news.length).toBeLessThanOrEqual(120);
      }
    }
    expect(seasons).toBe(10);
  }, 600_000);
});
