import { describe, expect, it } from "vitest";
import {
  ACCEL_TIME,
  EYE_HEIGHT,
  findPath,
  PLAYER_RADIUS,
  resolveCollision,
  RUN_SPEED,
  SpatialGrid,
  STEP_UP,
  WALK_SPEED,
  WalkController,
} from "../src/games/coldaisle/field3d/collision";
import {
  BENCH_POS,
  buildRoomBoxes,
  CRATE_POS,
  DESK_POS,
  DOOR_H,
  EXPAND_W,
  getRoomBounds,
  hardwareSpotFor,
  PLOT_LAYOUTS,
  ROOM_D,
  ROOM_W,
  SPAWN_POSE,
  benchFrame,
  stationPoseFor,
  WALL_H,
} from "../src/games/coldaisle/field3d/roomLayout";

describe("Cold Aisle walkable room physics & layout", () => {
  it("uses real-world player and garage dimensions", () => {
    expect(EYE_HEIGHT).toBe(1.65);
    expect(PLAYER_RADIUS).toBe(0.28);
    expect(WALK_SPEED).toBe(1.6);
    expect(RUN_SPEED).toBe(3.2);
    expect(ACCEL_TIME).toBeCloseTo(0.12, 4);
    expect(STEP_UP).toBe(0.2);
    expect(WALL_H).toBeGreaterThanOrEqual(2.7);
    expect(DOOR_H).toBeGreaterThanOrEqual(2.1);
  });

  it("accelerates smoothly to walk and run speed and stops quickly", () => {
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0));
    const bounds = getRoomBounds(0);
    const ctrl = new WalkController(0, 1.5, 0, 0);

    // Move forward (+forward = -Z at yaw 0)
    ctrl.setStride(0, 1, false);
    for (let i = 0; i < 12; i++) ctrl.update(1 / 60, grid, bounds, false);
    const speedWalk = Math.hypot(ctrl.state.vx, ctrl.state.vz);
    expect(speedWalk).toBeGreaterThan(WALK_SPEED * 0.9);
    expect(speedWalk).toBeLessThanOrEqual(WALK_SPEED * 1.02);

    // Shift runs
    ctrl.setStride(0, 1, true);
    for (let i = 0; i < 18; i++) ctrl.update(1 / 60, grid, bounds, false);
    const speedRun = Math.hypot(ctrl.state.vx, ctrl.state.vz);
    expect(speedRun).toBeGreaterThan(RUN_SPEED * 0.9);

    // Release stops cleanly
    ctrl.setStride(0, 0, false);
    for (let i = 0; i < 20; i++) ctrl.update(1 / 60, grid, bounds, false);
    expect(Math.hypot(ctrl.state.vx, ctrl.state.vz)).toBeLessThan(0.05);
  });

  it("disables head bob under reduced motion", () => {
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0));
    const bounds = getRoomBounds(0);
    const ctrl = new WalkController(0, 1.5, 0, 0);
    ctrl.setStride(0, 1, false);
    for (let i = 0; i < 30; i++) ctrl.update(1 / 60, grid, bounds, true);
    expect(ctrl.state.bobX).toBe(0);
    expect(ctrl.state.bobY).toBe(0);
  });

  it("keeps the player inside all four walls and slides cleanly along furniture", () => {
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0));
    const bounds = getRoomBounds(0);

    // Slam into north-west corner
    const nw = resolveCollision(-10, -10, 0, PLAYER_RADIUS, grid, bounds);
    expect(nw.x).toBeGreaterThanOrEqual(bounds.minX + PLAYER_RADIUS - 1e-4);
    expect(nw.z).toBeGreaterThanOrEqual(bounds.minZ + PLAYER_RADIUS - 1e-4);

    // Slide diagonally along bench front edge
    const ctrl = new WalkController(BENCH_POS.x, BENCH_POS.z + BENCH_POS.d / 2 + 0.6, 0, 0);
    ctrl.setStride(0.7, 0.7, false);
    const startX = ctrl.state.x;
    for (let i = 0; i < 40; i++) ctrl.update(1 / 60, grid, bounds, false);
    expect(ctrl.state.x).toBeGreaterThan(startX + 0.4);
    expect(ctrl.state.z).toBeGreaterThanOrEqual(BENCH_POS.z + BENCH_POS.d / 2 + PLAYER_RADIUS - 1e-3);
  });

  it("steps smoothly onto low platforms within STEP_UP", () => {
    const grid = new SpatialGrid();
    grid.rebuild([
      { id: "low-mat", minX: -1, maxX: 1, minY: 0, maxY: 0.14, minZ: -1, maxZ: 1 },
    ]);
    const bounds = getRoomBounds(0);
    const res = resolveCollision(0, 0, 0, PLAYER_RADIUS, grid, bounds);
    expect(res.groundY).toBeCloseTo(0.14, 4);
    expect(res.x).toBeCloseTo(0, 4);
    expect(res.z).toBeCloseTo(0, 4);
  });

  it("completes a scripted walking lap inside the garage without leaving bounds or clipping", () => {
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0));
    const bounds = getRoomBounds(0);
    const ctrl = new WalkController(SPAWN_POSE.x, SPAWN_POSE.z, SPAWN_POSE.yaw, SPAWN_POSE.pitch);

    const waypoints = [
      { x: 3.1, z: 2.3 },
      { x: 3.2, z: -1.4 },
      { x: 0.6, z: -1.4 },
      { x: -1.4, z: -1.4 },
      { x: -2.9, z: -1.4 },
      { x: -2.8, z: 1.9 },
      { x: 0.4, z: 2.4 },
      { x: SPAWN_POSE.x, z: SPAWN_POSE.z },
    ];

    for (const wp of waypoints) {
      const path = findPath(ctrl.state.x, ctrl.state.z, wp.x, wp.z, grid, bounds);
      expect(path.length).toBeGreaterThan(0);
      ctrl.setPath(path);
      let ticks = 0;
      while (ctrl.hasPath() && ticks < 480) {
        ctrl.update(1 / 60, grid, bounds, true);
        expect(ctrl.state.x).toBeGreaterThanOrEqual(bounds.minX + PLAYER_RADIUS - 1e-3);
        expect(ctrl.state.x).toBeLessThanOrEqual(bounds.maxX - PLAYER_RADIUS + 1e-3);
        expect(ctrl.state.z).toBeGreaterThanOrEqual(bounds.minZ + PLAYER_RADIUS - 1e-3);
        expect(ctrl.state.z).toBeLessThanOrEqual(bounds.maxZ - PLAYER_RADIUS + 1e-3);
        expect(grid.isBlocked(ctrl.state.x, ctrl.state.z, PLAYER_RADIUS - 0.02, 0)).toBe(false);
        ticks++;
      }
      expect(ctrl.hasPath()).toBe(false);
    }
  });

  it("keeps plots, station poses, and bulk hardware spots inside room bounds and clear of furniture", () => {
    const base = getRoomBounds(0);
    const expanded = getRoomBounds(-EXPAND_W);
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0));

    for (const p of PLOT_LAYOUTS) {
      expect(p.x - p.sizeX / 2).toBeGreaterThanOrEqual(base.minX);
      expect(p.x + p.sizeX / 2).toBeLessThanOrEqual(base.maxX);
      expect(p.z - p.sizeZ / 2).toBeGreaterThanOrEqual(base.minZ);
      expect(p.z + p.sizeZ / 2).toBeLessThanOrEqual(base.maxZ);
    }

    for (let i = 0; i < 16; i++) {
      const spot = hardwareSpotFor(i);
      const b = i < 10 ? base : expanded;
      expect(spot.x).toBeGreaterThan(b.minX + 0.3);
      expect(spot.x).toBeLessThan(b.maxX - 0.3);
      expect(spot.z).toBeGreaterThan(b.minZ + 0.3);
      expect(spot.z).toBeLessThan(b.maxZ - 0.3);
      // Clear of bench & desk
      const inBench = Math.abs(spot.x - BENCH_POS.x) < BENCH_POS.w / 2 + 0.3 && Math.abs(spot.z - BENCH_POS.z) < BENCH_POS.d / 2 + 0.3;
      const inDesk = Math.abs(spot.x - DESK_POS.x) < DESK_POS.w / 2 + 0.3 && Math.abs(spot.z - DESK_POS.z) < DESK_POS.d / 2 + 0.3;
      expect(inBench).toBe(false);
      expect(inDesk).toBe(false);
    }

    const targets = [
      { kind: "server" as const, serverUid: 1 },
      { kind: "model" as const },
      { kind: "secret" as const, secret: "thermostat" as const },
      { kind: "secret" as const, secret: "oldLaptop" as const },
    ];
    for (const t of targets) {
      const pose = stationPoseFor(t);
      expect(pose.camX).toBeGreaterThan(base.minX);
      expect(pose.camX).toBeLessThan(base.maxX);
      expect(pose.camZ).toBeGreaterThan(base.minZ);
      expect(pose.camZ).toBeLessThan(base.maxZ);
      expect(grid.isBlocked(pose.walkGoalX, pose.walkGoalZ, PLAYER_RADIUS, 0)).toBe(false);
    }

    expect(ROOM_W).toBeGreaterThan(6);
    expect(ROOM_D).toBeGreaterThan(5);
  });

  it("handles expansion cleanly in room bounds and A* navigation", () => {
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(-EXPAND_W));
    const expanded = getRoomBounds(-EXPAND_W);
    const path = findPath(SPAWN_POSE.x, SPAWN_POSE.z, -5.4, 0.2, grid, expanded);
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1].x).toBeLessThan(-4.5);
  });
});

describe("Cold Aisle: standing at the bench", () => {
  it("frames the whole machine in what is left free, on any screen", () => {
    // Width, height, half the angle of view, and the free part.
    for (const [w, h, fov, top, low] of [[1280, 720, 44, 150, 560], [1000, 640, 44, 190, 478], [390, 844, 62, 215, 683], [844, 390, 44, 58, 286], [1440, 900, 44, 150, 740]]) {
      const tan = Math.tan((fov * Math.PI) / 360), { back, look } = benchFrame(w, h, tan, top, low), px = h / (2 * back * tan);
      const at = (y: number) => h / 2 - (y - look) * px;
      expect(at(0.58), `${w}x${h}: the power button is under the line`).toBeGreaterThan(top);
      expect(at(0), `${w}x${h}: the foot of the case is under the parts`).toBeLessThan(low);
      expect(0.68 * px, `${w}x${h}: wider than the picture`).toBeLessThan(w);
    }
  });
});

describe("Cold Aisle: walking to a crate", () => {
  it("ends in front of it with the eyes on it, also when the floor is full of machines", () => {
    const machines = Array.from({ length: 10 }, (_, i) => { const p = hardwareSpotFor(i); return { id: `m${i}`, minX: p.x - 0.35, maxX: p.x + 0.35, minY: 0, maxY: 1.9, minZ: p.z - 0.4, maxZ: p.z + 0.4 }; });
    const grid = new SpatialGrid();
    grid.rebuild(buildRoomBoxes(0, machines));
    const pose = stationPoseFor({ kind: "crates" }), walker = new WalkController(SPAWN_POSE.x, 3, 0, 0.2);
    const path = findPath(SPAWN_POSE.x, 3, pose.walkGoalX, pose.walkGoalZ, grid, getRoomBounds(0));
    expect(path.length).toBeGreaterThan(0);
    walker.setPath(path, { x: pose.lookX, y: pose.lookY, z: pose.lookZ });
    for (let i = 0; i < 1200; i++) walker.update(1 / 60, grid, getRoomBounds(0), false);
    const { x, z, yaw, pitch } = walker.state, far = Math.hypot(CRATE_POS.x - x, CRATE_POS.z - z);
    expect(far).toBeLessThan(1.5);
    // The line of sight meets the crate.
    expect(x - Math.sin(yaw) * far).toBeCloseTo(CRATE_POS.x, 0);
    expect(z - Math.cos(yaw) * far).toBeCloseTo(CRATE_POS.z, 0);
    expect(EYE_HEIGHT + Math.tan(pitch) * far).toBeLessThan(0.7);
  });
});
