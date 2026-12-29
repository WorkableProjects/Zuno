import { describe, expect, it } from "vitest";
import { act, createState, step, view } from "../src/games/coldaisle/sim";

describe("Cold Aisle engine", () => {
  it("starts with an honest first view and no earned feats", () => {
    const state = createState(43);
    const first = view(state);
    expect(state.feats.count.predictions).toBe(0);
    expect(state.feats.best.plots).toBe(0);
    expect(state.feats.flags).toEqual({});
    expect(state.feats.missables.firstTry).toBe("open");
    expect(first.era).toBe(1);
    expect(first.money).toBe(state.money);
    expect(first.market.offers).toHaveLength(1);
    expect(first.market.offers[0].client).toBe("Corner Print Shop");
  });

  it("is deterministic over 20,000 ticks", () => {
    const a = createState(12), b = createState(12);
    for (let i = 0; i < 20_000; i++) { step(a); step(b); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("does not mutate state when an action is refused", () => {
    const state = createState(7);
    const before = JSON.stringify(state);
    const result = act(state, { type: "buyHardware", hardwareId: "missing", amount: 1 });
    expect(result.result).toEqual({ ok: false, reason: "unknown" });
    expect(JSON.stringify(state)).toBe(before);
  });
});
