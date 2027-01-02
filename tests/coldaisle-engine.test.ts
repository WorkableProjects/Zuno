import { describe, expect, it } from "vitest";
import { act, createState, step, view } from "../src/games/coldaisle/sim";
import { migrateSave, newGameState } from "../src/games/coldaisle/persist/caSave";
import { companyNow } from "../src/games/coldaisle/sim/company";
import { RESEARCH } from "../src/games/coldaisle/data";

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

  it("research points come while the model sells, and only then", () => {
    const state = createState(5);
    for (let i = 0; i < 300; i++) step(state);
    expect(state.researchPoints).toBe(0);
    act(state, { type: "deploy" });
    for (let i = 0; i < 300; i++) step(state);
    expect(state.researchPoints).toBeGreaterThan(0);
  });

  it("a research project needs its points, its era and the one before it, and then it counts", () => {
    const state = createState(5), first = RESEARCH.find((r) => r.era === 1 && !r.needs.length)!, later = RESEARCH.find((r) => r.needs.length)!;
    const far = RESEARCH.find((r) => r.era > 1)!;
    expect(act(state, { type: "research", id: first.id }).result).toMatchObject({ ok: false, reason: "research" });
    state.researchPoints = 1e6;
    expect(act(state, { type: "research", id: far.id }).result).toMatchObject({ ok: false, reason: "era" });
    state.era = 2;
    expect(act(state, { type: "research", id: later.id }).result.ok).toBe(false);
    for (const r of RESEARCH) if (r.era <= 2) act(state, { type: "research", id: r.id });
    expect(state.research).toContain(first.id);
    expect(state.researchPoints).toBeLessThan(1e6);
    expect(act(state, { type: "research", id: first.id }).result.ok).toBe(false);
  });

  it("faster training research makes the same machines train faster", () => {
    const state = createState(5), before = companyNow(state).trainTF;
    const r = RESEARCH.find((x) => x.effects.some((e) => e.stat === "trainSpeed"))!;
    state.research.push(r.id);
    expect(companyNow(state).trainTF / before).toBeCloseTo(r.effects.find((e) => e.stat === "trainSpeed")!.value, 6);
  });

  it("a new room has an old computer that needs its memory stick, a closed case and the button", () => {
    const state = newGameState(9, "Bench-1"), uid = state.benchUid!;
    expect(state.feats).toEqual(createState(9).feats);
    expect(state.inventory).toHaveLength(1);
    expect(act(state, { type: "power", serverUid: uid, on: true }).result.ok).toBe(false);
    expect(view(state).bench!.problems).toEqual(expect.arrayContaining(["noMemory"]));
    const before = view(state).rates.computeTF;
    act(state, { type: "fitPart", serverUid: uid, partUid: state.inventory[0].uid });
    act(state, { type: "closeCase", serverUid: uid, closed: true });
    expect(view(state).bench!.problems).toEqual([]);
    expect(act(state, { type: "power", serverUid: uid, on: true }).result.ok).toBe(true);
    for (let i = 0; i < 1200; i++) step(state);
    expect(view(state).servers[0].powered).toBe(true);
    expect(view(state).rates.computeTF).toBeGreaterThan(before);
    expect(view(state).limits.power.share).toBeLessThan(1);
    expect(view(state).limits.cooling.share).toBeLessThan(1);
  });

  it("an older save does not get the tutorial or a second computer", () => {
    const old = createState(9);
    old.money = 50;
    const back = migrateSave(old);
    expect(back.ok && back.record.state.settings.tutorial).toBeUndefined();
    expect(back.ok && back.record.state.servers).toEqual([]);
  });
});
