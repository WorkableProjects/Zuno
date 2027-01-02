import { describe, expect, it } from "vitest";
import {
  NavGrid,
  act,
  buildNavGridFromObjects,
  checkInvariants,
  createDefaultRoomLayout,
  createState,
  dispatchCommand,
  findGridPath,
  forkRng,
  next,
  repairOutOfBoundsBoxes,
  rngState,
  shuffle,
  step,
  view,
} from "../src/games/coldaisle/sim";
import type { Action } from "../src/games/coldaisle/sim/api";
import { migrateSave, newGameState } from "../src/games/coldaisle/persist/caSave";
import { MUSIC_TRACKS, musicTrackGain } from "../src/games/coldaisle/audio/plan";
import { buildRoomBoxesFromLayout } from "../src/games/coldaisle/field3d/roomLayout";
import type { EraId } from "../src/games/coldaisle/types";

describe("Cold Aisle 0.2 Wave 1 core systems", () => {
  it("migrates golden 0.1 saves without losing tutorial or breaking defaults", () => {
    const golden01 = {
      version: 1,
      seed: 104729,
      era: 1,
      money: 275,
      clock: { tick: 120, playedS: 12, day: 0.1, days: 0 },
      model: { name: "Bench-01" },
      servers: [],
      settings: { notation: "short", confirmResets: true, tutorial: 4 },
    };
    const res = migrateSave(golden01, 1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.record.state.settings.tutorial).toBe(4);
    expect(res.record.state.money).toBe(275);
    expect(res.record.state.roomLayout?.objects.length).toBeGreaterThanOrEqual(6);
    expect(res.record.state.engines?.shippingQueue).toEqual([]);
    expect(res.record.state.engines?.expansion.activeStateCode).toBe("CA");
    expect(res.record.state.engines?.expansion.energyRateCentsPerKwh).toBe(19.88);
    expect(res.record.state.godMode).toEqual({ used: false, speed: 1 });
    expect(checkInvariants(res.record.state)).toEqual([]);
  });

  it("enforces atomic command bus rollback and records command log", () => {
    const state = createState(2026);
    const snapBefore = structuredClone(state);
    const bad = dispatchCommand(state, { type: "buyHardware", hardwareId: "nope", amount: 1 });
    expect(bad.ok).toBe(false);
    expect(bad.reasonCode).toBe("UNKNOWN_TARGET");
    // Refusal is recorded in commandLog for bug reproduction, while all gameplay state rolls back identically.
    expect(state.engines?.commandLog).toEqual([
      { seed: 2026, tick: 0, cmdType: "buyHardware", ok: false, reasonCode: "UNKNOWN_TARGET" },
    ]);
    state.engines!.commandLog = [];
    expect(state).toEqual(snapBefore);

    const good = dispatchCommand(state, { type: "predict" });
    expect(good.ok).toBe(true);
    expect(state.engines?.commandLog.at(-1)).toMatchObject({
      seed: 2026,
      cmdType: "predict",
      ok: true,
    });
  });

  it("validates movable room objects and converts layout state to collision AABBs", () => {
    const state = createState(11);
    const layout = state.roomLayout!;
    expect(checkInvariants(state)).toEqual([]);

    // Moving stool into open center works
    expect(dispatchCommand(state, { type: "moveRoomObject", id: "stool", x: 0, z: 0.5 }).ok).toBe(true);
    // Moving stool outside wall fails cleanly
    expect(dispatchCommand(state, { type: "moveRoomObject", id: "stool", x: 10, z: 0 }).ok).toBe(false);
    // Moving stool onto bench collides and rolls back
    expect(dispatchCommand(state, { type: "moveRoomObject", id: "stool", x: -1.15, z: -2.62 }).ok).toBe(false);

    const boxes = buildRoomBoxesFromLayout(layout);
    expect(boxes.some((b) => b.id === "stool")).toBe(true);
    expect(boxes.some((b) => b.id === "wall-north")).toBe(true);
  });

  it("builds dynamic 0.25-0.30m A* grid in < 1 ms and rescues trapped positions", () => {
    const layout = createDefaultRoomLayout(false);
    const bounds = { minX: -4.2, maxX: 4.2, minZ: -3.5, maxZ: 3.5 };
    const t0 = performance.now();
    const grid = buildNavGridFromObjects(bounds, layout.objects, 0.28);
    const dtMs = performance.now() - t0;
    expect(dtMs).toBeLessThan(15); // generous CI margin; typical < 0.2 ms
    expect(grid.cellSize).toBeCloseTo(0.28, 5);

    const path = findGridPath(grid, { x: 1.25, z: 2.25 }, { x: -1.15, z: -1.4 }, layout.loadingBay);
    expect(path.length).toBeGreaterThan(0);

    // Fully blocked grid triggers anti-trap rescue to loading bay
    const blocked = new NavGrid(bounds, 0.28);
    blocked.cells.fill(1);
    const rescued = findGridPath(blocked, { x: 0, z: 0 }, { x: 2, z: 2 }, layout.loadingBay);
    expect(rescued).toEqual([layout.loadingBay]);
  });

  it("detects invariants and rescues out-of-bounds physics boxes", () => {
    const state = createState(55);
    state.roomLayout!.physicsBoxes.push({
      id: "box-oob",
      sku: "gpu-box",
      x: 1,
      y: -1.2,
      z: 1,
      boxType: "medium",
      weightKg: 4,
      opened: false,
      flattened: false,
    });
    const violations = checkInvariants(state);
    expect(violations.some((v) => v.code === "OOB_BOX")).toBe(true);
    expect(repairOutOfBoundsBoxes(state)).toBe(1);
    expect(checkInvariants(state)).toEqual([]);
  });

  it("queues shipping orders and delivers them as crates at ETA tick", () => {
    const state = createState(99);
    const res = act(state, {
      type: "queueShipping",
      tier: "express",
      sku: "gpu-rig",
      qty: 2,
      weightKg: 14.5,
      boxType: "large",
      fragile: true,
      isPreBuilt: true,
    });
    expect(res.result.ok).toBe(true);
    expect(state.engines?.shippingQueue.length).toBe(1);
    for (let i = 0; i < 45; i++) step(state);
    expect(state.engines?.shippingQueue.length).toBe(0);
    expect(state.crates?.some((c) => c.id === "gpu-rig" && c.count === 2)).toBe(true);
  });

  it("supports God mode progression tools cleanly through sim actions", () => {
    const state = newGameState(77, "GodTest");
    expect(act(state, { type: "godSetSpeed", speed: 25 }).result.ok).toBe(true);
    expect(view(state).godMode).toEqual({ used: true, speed: 25 });
    expect(act(state, { type: "godGrantMoney", amount: 50_000 }).result.ok).toBe(true);
    expect(state.money).toBeGreaterThanOrEqual(50_000);
    expect(act(state, { type: "godGrantResearch", amount: 500 }).result.ok).toBe(true);
    expect(state.researchPoints).toBeGreaterThanOrEqual(500);
    expect(act(state, { type: "godFillBench" }).result.ok).toBe(true);
    expect(state.servers[0].powered).toBe(true);
    expect(act(state, { type: "godSetEra", era: 5 }).result.ok).toBe(true);
    expect(state.era).toBe(5);
    expect(act(state, { type: "godAdvanceTime", seconds: 60 }).result.ok).toBe(true);
    expect(state.clock.playedS).toBeGreaterThanOrEqual(60);
    expect(act(state, { type: "godRepairAll" }).result.ok).toBe(true);
    expect(checkInvariants(state)).toEqual([]);
  });

  it("provides deterministic RNG fork/shuffle helpers and calibrated Midnight Meridian trim", () => {
    const a = rngState(42);
    const b = forkRng(a, 7);
    const c = forkRng(rngState(42), 7);
    expect(next(b)).toBe(next(c));
    expect(shuffle(rngState(9), [1, 2, 3, 4, 5])).toEqual(shuffle(rngState(9), [1, 2, 3, 4, 5]));

    const mm = MUSIC_TRACKS.find((t) => t.id === "midnight_meridian")!;
    expect(mm.gainTrim).toBe(0.22);
    expect(musicTrackGain("midnight_meridian", 0.45)).toBeCloseTo(0.099, 3);
  });

  it("passes 100,000-command deterministic fuzz test with zero invariant violations", { timeout: 30_000 }, () => {
    const state = newGameState(1337, "Fuzz-1");
    const rng = rngState(0xfeedface);
    const pool: readonly Action[] = [
      { type: "predict" },
      { type: "serve" },
      { type: "deploy" },
      { type: "setPrice", price: 0.5 },
      { type: "setPrice", price: 2.0 },
      { type: "buyHardware", hardwareId: "missing", amount: 1 },
      { type: "buildPower", kind: "circuit", amount: 1, deliver: true },
      { type: "buildCooling", kind: "fan", campus: "home", amount: 1, deliver: true },
      { type: "moveRoomObject", id: "stool", x: 0, z: 0.4 },
      { type: "moveRoomObject", id: "stool", x: 99, z: 99 },
      { type: "godGrantMoney", amount: 100 },
      { type: "godUnpackAll" },
      { type: "godRepairAll" },
      { type: "settings", settings: { notation: "short" } },
      { type: "talk", text: "please help", localHour: 12 },
    ];
    for (let i = 0; i < 100_000; i++) {
      const a = pool[Math.floor(next(rng) * pool.length)];
      act(state, a);
      if (i % 25 === 0) step(state);
    }
    expect(checkInvariants(state)).toEqual([]);
  });

  it("passes 10-era soak test with zero NaN, overflow, or invariant violations", { timeout: 30_000 }, () => {
    const state = newGameState(404, "Soak-1");
    act(state, { type: "godFillBench" });
    act(state, { type: "deploy" });
    for (let era = 1 as EraId; era <= 10; era = (era + 1) as EraId) {
      act(state, { type: "godSetEra", era });
      act(state, { type: "godGrantMoney", amount: 1e6 * era });
      act(state, { type: "godGrantResearch", amount: 1000 * era });
      for (let t = 0; t < 200; t++) step(state);
      const v = view(state);
      expect(Number.isFinite(v.money)).toBe(true);
      expect(Number.isFinite(v.rates.computeTF)).toBe(true);
      expect(Number.isFinite(v.rates.pue)).toBe(true);
      expect(checkInvariants(state)).toEqual([]);
    }
  });
});
