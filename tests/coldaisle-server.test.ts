import { describe, expect, it } from "vitest";
import { act, createState, view } from "../src/games/coldaisle/sim";

describe("Cold Aisle server bench", () => {
  it("opens a bench and reports its missing boot requirements", () => {
    const state = createState(2);
    state.money = 100;
    const result = act(state, { type: "newServer" });
    expect(result.result).toEqual({ ok: true });
    const bench = view(state).bench;
    expect(bench?.server.uid).toBe(state.benchUid);
    expect(bench?.problems).toContain("noChassis");
    expect(bench?.problems).toContain("noProcessor");
  });

  it("records the first failed boot and explains the missing chassis", () => {
    const state = createState(2);
    state.money = 100;
    act(state, { type: "newServer" });
    const result = act(state, { type: "power", serverUid: state.benchUid ?? 0, on: true });
    expect(result.result).toEqual({ ok: false, reason: "invalid" });
    expect(state.servers[0].bootAttempts).toBe(1);
    expect(state.servers[0].lastBoot).toBe("noChassis");
    expect(result.events).toContainEqual({ type: "boot", serverUid: state.benchUid, code: "noChassis" });
  });
});
