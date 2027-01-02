/**
 * Cold Aisle 0.2 runtime invariant checker.
 * Verifies:
 *  - Zero NaN / Infinity / overflow (> 1e308)
 *  - Zero negative inventory / cash / hardware / crates / ports
 *  - Zero overlapping solid AABBs in roomLayout
 *  - Zero orphaned cables on servers
 *  - Zero stuck or malformed shippingQueue orders
 *  - Zero out-of-bounds physics boxes (y < -0.5)
 */
import type { GameState } from "../types";
import { LIMIT } from "./math";
import { poseToSolidRect } from "./pathfinding";

export type InvariantCode =
  | "NAN_VALUE"
  | "OVERFLOW"
  | "NEGATIVE_VALUE"
  | "OVERLAPPING_AABB"
  | "ORPHANED_CABLE"
  | "STUCK_SHIPPING"
  | "OOB_BOX"
  | "DUPLICATE_UID";

export interface InvariantViolation {
  code: InvariantCode;
  path: string;
  message: string;
}

const MAX_SAFE_FINITE = 1e308;

function checkFiniteNonNeg(out: InvariantViolation[], value: number, path: string): void {
  if (typeof value !== "number" || value !== value) {
    out.push({ code: "NAN_VALUE", path, message: `${path} is NaN` });
    return;
  }
  if (!Number.isFinite(value) || Math.abs(value) > MAX_SAFE_FINITE) {
    out.push({ code: "OVERFLOW", path, message: `${path} overflowed (${value})` });
    return;
  }
  if (value < 0) {
    out.push({ code: "NEGATIVE_VALUE", path, message: `${path} is negative (${value})` });
  }
}

export function rectsOverlap(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  epsilon = 0.005,
): boolean {
  return (
    a.minX < b.maxX - epsilon &&
    a.maxX > b.minX + epsilon &&
    a.minZ < b.maxZ - epsilon &&
    a.maxZ > b.minZ + epsilon
  );
}

const VALID_CABLE_RUNS = new Set([
  "boardPower",
  "cpuPower",
  "acceleratorPower",
  "drivePower",
  "driveData",
  "frontPanel",
  "network",
]);

export function checkInvariants(state: GameState): InvariantViolation[] {
  const out: InvariantViolation[] = [];

  // Core numeric fields
  checkFiniteNonNeg(out, state.money, "state.money");
  checkFiniteNonNeg(out, state.researchPoints, "state.researchPoints");
  checkFiniteNonNeg(out, state.clock.tick, "state.clock.tick");
  checkFiniteNonNeg(out, state.clock.playedS, "state.clock.playedS");
  checkFiniteNonNeg(out, state.clock.day, "state.clock.day");
  checkFiniteNonNeg(out, state.clock.days, "state.clock.days");
  checkFiniteNonNeg(out, state.lifetime.money, "state.lifetime.money");
  checkFiniteNonNeg(out, state.lifetime.tokens, "state.lifetime.tokens");
  checkFiniteNonNeg(out, state.lifetime.dataTB, "state.lifetime.dataTB");
  checkFiniteNonNeg(out, state.model.pM, "state.model.pM");
  checkFiniteNonNeg(out, state.model.dataQuality, "state.model.dataQuality");
  checkFiniteNonNeg(out, state.model.progress, "state.model.progress");
  checkFiniteNonNeg(out, state.trust.score, "state.trust.score");
  checkFiniteNonNeg(out, state.trust.uptime, "state.trust.uptime");

  if (Math.abs(state.money) > LIMIT * 10) {
    out.push({ code: "OVERFLOW", path: "state.money", message: `state.money exceeded sim LIMIT (${state.money})` });
  }

  // Hardware & crates
  for (const [id, count] of Object.entries(state.hardware)) {
    if (count !== undefined) checkFiniteNonNeg(out, count, `state.hardware.${id}`);
  }
  const crateUids = new Set<number>();
  for (const crate of state.crates ?? []) {
    if (crateUids.has(crate.uid)) {
      out.push({ code: "DUPLICATE_UID", path: `state.crates.${crate.uid}`, message: `Duplicate crate uid ${crate.uid}` });
    }
    crateUids.add(crate.uid);
    checkFiniteNonNeg(out, crate.count, `state.crates[${crate.uid}].count`);
  }

  // Power & cooling
  for (const [k, v] of Object.entries(state.power.sources)) {
    if (v !== undefined) checkFiniteNonNeg(out, v, `state.power.sources.${k}`);
  }
  for (const [k, v] of Object.entries(state.cooling.units)) {
    if (v !== undefined) checkFiniteNonNeg(out, v, `state.cooling.units.${k}`);
  }
  checkFiniteNonNeg(out, state.power.storedJ, "state.power.storedJ");
  checkFiniteNonNeg(out, state.power.outageS, "state.power.outageS");

  // Training
  if (state.training) {
    checkFiniteNonNeg(out, state.training.pM, "state.training.pM");
    checkFiniteNonNeg(out, state.training.doneTF, "state.training.doneTF");
    checkFiniteNonNeg(out, state.training.needTF, "state.training.needTF");
    checkFiniteNonNeg(out, state.training.elapsedS, "state.training.elapsedS");
  }

  // Servers & cables
  const serverUids = new Set<number>();
  for (const server of state.servers) {
    if (serverUids.has(server.uid)) {
      out.push({ code: "DUPLICATE_UID", path: `state.servers.${server.uid}`, message: `Duplicate server uid ${server.uid}` });
    }
    serverUids.add(server.uid);
    for (const runId of Object.keys(server.cables)) {
      if (!VALID_CABLE_RUNS.has(runId)) {
        out.push({
          code: "ORPHANED_CABLE",
          path: `state.servers[${server.uid}].cables.${runId}`,
          message: `Unknown cable run ${runId}`,
        });
      }
    }
    if (!Number.isFinite(server.temperature)) {
      out.push({
        code: "NAN_VALUE",
        path: `state.servers[${server.uid}].temperature`,
        message: `Server ${server.uid} temperature is not finite`,
      });
    }
  }

  // Room layout AABBs & physics boxes
  if (state.roomLayout) {
    const solids = state.roomLayout.objects.filter((o) => o.solid);
    for (let i = 0; i < solids.length; i++) {
      const ra = poseToSolidRect(solids[i]);
      for (let j = i + 1; j < solids.length; j++) {
        const rb = poseToSolidRect(solids[j]);
        if (rectsOverlap(ra, rb)) {
          out.push({
            code: "OVERLAPPING_AABB",
            path: `state.roomLayout.objects`,
            message: `Solid objects overlap: ${solids[i].id} and ${solids[j].id}`,
          });
        }
      }
    }
    for (const box of state.roomLayout.physicsBoxes) {
      if (!Number.isFinite(box.x) || !Number.isFinite(box.y) || !Number.isFinite(box.z) || box.y < -0.5) {
        out.push({
          code: "OOB_BOX",
          path: `state.roomLayout.physicsBoxes.${box.id}`,
          message: `Box ${box.id} is out of bounds (y=${box.y})`,
        });
      }
    }
  }

  // Shipping queue
  if (state.engines?.shippingQueue) {
    for (const order of state.engines.shippingQueue) {
      if (
        !Number.isFinite(order.orderedAtTick) ||
        !Number.isFinite(order.etaTick) ||
        order.etaTick < order.orderedAtTick ||
        !Number.isFinite(order.cargoWeightKg) ||
        order.cargoWeightKg < 0 ||
        order.contents.length === 0
      ) {
        out.push({
          code: "STUCK_SHIPPING",
          path: `state.engines.shippingQueue.${order.id}`,
          message: `Invalid shipping order ${order.id}`,
        });
      }
    }
  }

  return out;
}

/** Rescues any out-of-bounds physical boxes back to the loading bay floor. Returns count rescued. */
export function repairOutOfBoundsBoxes(state: GameState): number {
  if (!state.roomLayout) return 0;
  let rescued = 0;
  const bay = state.roomLayout.loadingBay;
  for (const box of state.roomLayout.physicsBoxes) {
    if (!Number.isFinite(box.x) || !Number.isFinite(box.y) || !Number.isFinite(box.z) || box.y < -0.5) {
      box.x = bay.x;
      box.y = 0.2;
      box.z = bay.z;
      rescued++;
    }
  }
  return rescued;
}
