import { describe, expect, it } from "vitest";
import { act, createState, view } from "../src/games/coldaisle/sim";
import { RESEARCH } from "../src/games/coldaisle/data";
import { completeCommand, runCommand } from "../src/games/coldaisle/ui/shell";

describe("Cold Aisle command line", () => {
  it("returns a real design action and rejects an invalid size", () => {
    const state = createState(31);
    const result = runCommand("  DESIGN   150k ", view(state));
    expect(result.actions).toHaveLength(1);
    expect(act(state, result.actions[0]).result.ok).toBe(true);
    expect(runCommand("design 2m", view(state))).toMatchObject({ actions: [], lines: ["Sizes: 50k, 150k, 500k, 1m."] });
  });

  it("refuses train before data is available", () => {
    const result = runCommand("train", view(createState(32)));
    expect(result.actions).toEqual([]);
    expect(result.lines[0]).toMatch(/Not enough text/);
  });

  it("uses accepted actions when the view shows the model can deploy", () => {
    const state = createState(33);
    const first = act(state, { type: "designModel", pM: 0.15, skills: [] });
    expect(first.result.ok).toBe(true);
    const result = runCommand("deploy", view(state));
    expect(result.actions).toEqual([{ type: "deploy" }]);
    expect(act(state, result.actions[0]).result.ok).toBe(true);
  });

  it("knows the sizes of the second era, and what a fan costs", () => {
    const state = createState(36);
    state.era = 2; state.money = 1e6;
    expect(runCommand("design 30m", view(state)).actions).toHaveLength(1);
    const fan = runCommand("buy fan", view(state));
    expect(act(state, fan.actions[0]).result.ok).toBe(true);
    state.money = 0;
    expect(runCommand("buy fan", view(state)).actions).toEqual([]);
  });

  it("does not start a project whose first step is missing", () => {
    const state = createState(37);
    state.researchPoints = 1e6;
    const later = RESEARCH.find((r) => r.era === 1 && r.needs.length)!;
    const said = runCommand(`research ${later.id}`, view(state));
    expect(said.actions).toEqual([]);
    expect(said.lines[0]).toMatch(/comes first/);
  });

  it("reports ambiguous machine names without choosing one", () => {
    const result = runCommand("buy tower", view(createState(34)));
    expect(result.actions).toEqual([]);
    expect(result.lines[0]).toMatch(/more than one/);
  });

  it("completes full lines using current programs and offers", () => {
    const v = view(createState(35));
    expect(completeCommand("op", v)).toContain("open ");
    expect(completeCommand("open re", v)).toEqual(["open research"]);
    expect(completeCommand("design 5", v)).toEqual(["design 50k", "design 500k"]);
    expect(completeCommand("take ", v)).toEqual(v.market.offers.map((j) => `take ${j.uid}`));
  });
});
