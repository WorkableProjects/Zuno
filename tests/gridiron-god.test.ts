// @vitest-environment node
import { describe, expect, it } from "vitest";
import { advance, capSpace, newCareer, payroll } from "../src/games/gridiron/gmCareer";
import { applyEdit, applyEdits, healthyAttrs } from "../src/games/gridiron/gmGod";
import { exportCareerText, importCareerText, migrateCareer } from "../src/games/gridiron/gmSave";
import { teamPlayers } from "../src/games/gridiron/gmLeague";
import type { Career } from "../src/games/gridiron/gmTypes";

const fresh = (seed = 41): Career => newCareer({ seed, teamId: 0, coachName: "God Test", slot: 1 });

describe("Gridiron God Mode data", () => {
  it("applies a player edit and preserves the original career", () => {
    const c = fresh();
    const p = teamPlayers(0, c.players, true)[0];
    const r = applyEdit(c, { op: "player.set", id: p.id, patch: { first: "  Jordan ", age: 42, morale: 150 } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.career.players[p.id].first).toBe("Jordan");
    expect(r.career.players[p.id].age).toBe(42);
    expect(r.career.players[p.id].morale).toBe(100);
    expect(r.notes.some((x) => x.includes("Morale"))).toBe(true);
    expect(c.players[p.id].first).not.toBe("Jordan");
  });

  it("clamps values and rejects duplicate jersey numbers", () => {
    const c = fresh();
    const p = teamPlayers(0, c.players, true)[0];
    const same = teamPlayers(0, c.players, true).find((x) => x.id !== p.id && x.teamId === 0)!;
    expect(applyEdit(c, { op: "player.overall", id: p.id, target: 999 }).ok).toBe(true);
    const dup = applyEdit(c, { op: "player.set", id: p.id, patch: { num: same.num } });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.reason).toContain("already wears");
  });

  it("combines no-cap switches and team cap relief with real cap checks", () => {
    const c = fresh();
    const on = applyEdit(c, { op: "god.noCap", on: true });
    expect(on.ok).toBe(true);
    if (!on.ok) return;
    expect(capSpace(on.career, on.career.userTeam)).toBe(10000);
    const offRules = { ...on.career, rules: { ...on.career.rules!, salaryCap: false } };
    expect(capSpace(offRules, 1)).toBe(10000);
    const relief = applyEdit(on.career, { op: "team.relief", id: 1, amount: 25 });
    expect(relief.ok).toBe(true);
    if (relief.ok) expect(capSpace(relief.career, 1)).toBeGreaterThan(capSpace(on.career, 1));
  });

  it("turns on in a career where the league gave two men the same jersey", () => {
    const c = fresh();
    const [a, b] = teamPlayers(1, c.players);
    b.num = a.num;
    c.teams[2].depth.QB = [a.id, ...(c.teams[2].depth.QB ?? [])];
    const r = applyEdit(c, { op: "god.mode", on: true });
    expect(r.ok && r.career.god?.on).toBe(true);
    if (!r.ok) return;
    const nums = teamPlayers(1, r.career.players).map((p) => p.num);
    expect(new Set(nums).size).toBe(nums.length);
    expect(r.career.teams[2].depth.QB).not.toContain(a.id);
  });

  it("marks a career permanently while allowing God Mode to turn off", () => {
    const c = fresh();
    const enabled = applyEdit(c, { op: "god.mode", on: true });
    expect(enabled.ok && enabled.career.god?.on).toBe(true);
    if (!enabled.ok) return;
    const disabled = applyEdit(enabled.career, { op: "god.mode", on: false });
    expect(disabled.ok && disabled.career.god?.on).toBe(false);
    expect(disabled.ok && disabled.career.god !== undefined).toBe(true);
  });

  it("loads old saves unchanged and round-trips edited careers through export", () => {
    const c = fresh();
    const old = JSON.parse(JSON.stringify(c)) as Career;
    delete (old as Partial<Career>).god;
    delete (old as Partial<Career>).rules;
    const migrated = migrateCareer(old);
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) return;
    expect(migrated.career.god).toBeUndefined();
    const edit = applyEdit(migrated.career, { op: "morale.max", team: migrated.career.userTeam });
    expect(edit.ok).toBe(true);
    if (!edit.ok) return;
    const text = exportCareerText(edit.career);
    const imported = importCareerText(text);
    expect(imported.ok).toBe(true);
  });

  it("survives randomized edit sequences and keeps the final career finite", () => {
    let c = fresh(73);
    for (let i = 0; i < 40; i++) {
      const ids = teamPlayers(c.userTeam, c.players, true).filter((p) => !p.retired);
      const p = ids[i % ids.length];
      const r = i % 4 === 0
        ? applyEdit(c, { op: "player.overall", id: p.id, target: 60 + (i % 40) })
        : i % 4 === 1
          ? applyEdit(c, { op: "player.set", id: p.id, patch: { morale: i * 3, fatigue: i * 2 } })
          : i % 4 === 2
            ? applyEdit(c, { op: "player.injury", id: p.id, injury: i % 8 === 6 ? null : { name: "Test injury", weeks: 1 + (i % 12) } })
            : applyEdit(c, { op: "heal.all", team: c.userTeam });
      if (!r.ok) continue;
      c = r.career;
      expect(Number.isFinite(payroll(c, c.userTeam))).toBe(true);
      expect(teamPlayers(c.userTeam, c.players, true).every((x) => Number.isFinite(healthyAttrs(x).spd))).toBe(true);
    }
  });

  it("can advance heavily edited content through a season", () => {
    let c = fresh(99);
    const max = applyEdit(c, { op: "team.max", id: c.userTeam });
    expect(max.ok ? true : max.reason).toBe(true);
    if (!max.ok) return;
    c = max.career;
    for (let i = 0; i < 18 && c.phase !== "playoffs"; i++) advance(c);
    expect(["regular", "playoffs", "draft", "offseason", "camp", "cutdown"]).toContain(c.phase);
  }, 60000);
});
