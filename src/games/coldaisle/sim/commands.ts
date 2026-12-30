/**
 * Cold Aisle 0.2 single atomic command bus.
 * Implements validate -> apply -> emitReaction with full atomic rollback on failure
 * and a bounded deterministic command log ({ seed, tick, cmdType, ok, reasonCode }).
 *
 * UI, 3D clicks, Zuno OS, held phone/tablet, and staff AI dispatch commands here
 * instead of mutating GameState directly.
 */
import type { GameState } from "../types";
import type { Action, ReasonCode, SimEvent } from "./api";
import { act } from "./engine";
import { checkInvariants } from "./invariants";
import { poseToSolidRect } from "./pathfinding";
import {
  DEFAULT_ROOM_DIMENSIONS,
  createDefaultEnginesState,
  createDefaultRoomLayout,
  type CommandReasonCode,
  type CommandResult,
  type ImpactTier,
  type ReactionEvent,
} from "./schema";

const MAX_LOG = 256;

const REASON_MAP: Record<ReasonCode, CommandReasonCode> = {
  unknown: "UNKNOWN_TARGET",
  money: "NO_FUNDS",
  research: "NOT_READY",
  space: "COLLISION",
  power: "BREAKER_CONT_LIMIT",
  memory: "NOT_READY",
  storage: "NOT_READY",
  data: "NOT_READY",
  intelligence: "NOT_READY",
  compute: "NOT_READY",
  locked: "LOCKED_ERA",
  era: "LOCKED_ERA",
  needsFirst: "NOT_READY",
  owned: "ALREADY_EXISTS",
  full: "COLLISION",
  empty: "UNKNOWN_TARGET",
  noSlot: "COLLISION",
  socket: "INVALID_ARG",
  memoryGen: "INVALID_ARG",
  form: "INVALID_ARG",
  caseClosed: "NOT_READY",
  caseOpen: "NOT_READY",
  notBooted: "NOT_READY",
  unstable: "THERMAL_LIMIT",
  busy: "NOT_READY",
  notNow: "NOT_READY",
  invalid: "INVALID_ARG",
};

function tierForAction(action: Action): ImpactTier {
  switch (action.type) {
    case "buyPlot":
    case "openCampus":
    case "reset":
    case "godSetEra":
      return "macro";
    case "power":
    case "unpack":
    case "deploy":
    case "trainingDone" as never:
    case "buyHardware":
    case "buildPower":
    case "buildCooling":
    case "queueShipping":
    case "godUnpackAll":
    case "godCompleteTraining":
    case "godFillBench":
      return "meso";
    default:
      return "micro";
  }
}

function eventsToReactions(events: readonly SimEvent[], fallbackTier: ImpactTier): ReactionEvent[] {
  const out: ReactionEvent[] = [];
  for (const e of events) {
    if (e.type === "refused") {
      out.push({ tier: "micro", type: "refused", badgeText: e.reason, sfx: "hand-refused" });
    } else if (e.type === "burned") {
      out.push({ tier: "fault", type: "burned", targetId: e.partId, sfx: "burn-pop", badgeText: "Part burned" });
    } else if (e.type === "blackout") {
      out.push({ tier: "fault", type: "blackout", sfx: e.on ? "blackout" : "power-back", badgeText: e.on ? "Power outage" : "Power restored" });
    } else if (e.type === "throttle") {
      out.push({ tier: e.on ? "fault" : "micro", type: "throttle", sfx: e.on ? "thermal-warning" : "relay-a", badgeText: e.on ? "Thermal throttle" : "Temp safe" });
    } else if (e.type === "era") {
      out.push({ tier: "macro", type: "era", badgeText: `Era ${e.era} unlocked`, sfx: "relay-b" });
    } else if (e.type === "plot") {
      out.push({ tier: "macro", type: "plot", targetId: e.plotId, badgeText: "Plot expanded", sfx: "hand-wall-a" });
    } else if (e.type === "boot") {
      out.push({ tier: e.code === "ok" ? "meso" : "fault", type: "boot", targetId: String(e.serverUid), sfx: "boot-check", badgeText: e.code === "ok" ? "POST OK" : e.code });
    } else if (e.type === "unpacked") {
      out.push({ tier: "meso", type: "unpacked", targetId: e.id, sfx: "hand-box", badgeText: `Unpacked ${e.count}x` });
    } else if (e.type === "partFitted") {
      out.push({ tier: "micro", type: "partFitted", targetId: e.slot, sfx: "hand-seat-a", badgeText: `${e.slot} seated` });
    } else {
      out.push({ tier: fallbackTier, type: e.type });
    }
  }
  return out;
}

function appendLog(state: GameState, cmdType: string, ok: boolean, reasonCode?: CommandReasonCode): void {
  if (!state.engines) return;
  const log = state.engines.commandLog;
  log.push({ seed: state.seed, tick: state.clock.tick, cmdType, ok, ...(reasonCode ? { reasonCode } : {}) });
  if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
}

/** Validates moving a room object without colliding or exiting room bounds. */
export function validateMoveRoomObject(
  state: GameState,
  id: string,
  x: number,
  z: number,
  yaw?: number,
): CommandReasonCode | null {
  if (!Number.isFinite(x) || !Number.isFinite(z) || (yaw !== undefined && !Number.isFinite(yaw))) {
    return "INVALID_ARG";
  }
  const layout = state.roomLayout ?? createDefaultRoomLayout(false);
  const obj = layout.objects.find((o) => o.id === id);
  if (!obj) return "UNKNOWN_TARGET";
  if (!obj.movable) return "INVALID_ARG";
  const nextObj = { ...obj, x, z, yaw: yaw ?? obj.yaw };
  const rect = poseToSolidRect(nextObj);
  const minX = -DEFAULT_ROOM_DIMENSIONS.roomW / 2 - (layout.expanded ? DEFAULT_ROOM_DIMENSIONS.expandW : 0);
  const maxX = DEFAULT_ROOM_DIMENSIONS.roomW / 2;
  const minZ = -DEFAULT_ROOM_DIMENSIONS.roomD / 2;
  const maxZ = DEFAULT_ROOM_DIMENSIONS.roomD / 2;
  if (rect.minX < minX || rect.maxX > maxX || rect.minZ < minZ || rect.maxZ > maxZ) {
    return "OUT_OF_BOUNDS";
  }
  if (nextObj.solid) {
    for (const other of layout.objects) {
      if (other.id === id || !other.solid) continue;
      const r2 = poseToSolidRect(other);
      if (rect.minX < r2.maxX - 0.005 && rect.maxX > r2.minX + 0.005 && rect.minZ < r2.maxZ - 0.005 && rect.maxZ > r2.minZ + 0.005) {
        return "COLLISION";
      }
    }
  }
  return null;
}

/**
 * Dispatches any Action atomically through the 0.2 command bus.
 * On failure, state is rolled back completely and zero side effects persist.
 */
export function dispatchCommand(state: GameState, action: Action): CommandResult<{ events: SimEvent[] }> {
  const backup = structuredClone(state);
  const fallbackTier = tierForAction(action);

  const out = act(state, action);
  if (!out.result.ok) {
    // Full atomic rollback
    restoreInto(state, backup);
    const code = REASON_MAP[out.result.reason] ?? "INVALID_ARG";
    appendLog(state, action.type, false, code);
    return {
      ok: false,
      reasonCode: code,
      userMessage: `Refused: ${out.result.reason}`,
      data: { events: out.events },
      reactions: eventsToReactions(out.events, fallbackTier),
    };
  }

  // Runtime invariant gate: roll back if an action would leave invalid state.
  const violations = checkInvariants(state);
  if (violations.length > 0 && action.type !== "moveRoomObject") {
    restoreInto(state, backup);
    appendLog(state, action.type, false, "INVALID_ARG");
    return {
      ok: false,
      reasonCode: "INVALID_ARG",
      userMessage: violations[0].message,
      data: { events: [] },
      reactions: [{ tier: "fault", type: "invariantViolation", badgeText: violations[0].code }],
    };
  }

  if (!state.engines) state.engines = createDefaultEnginesState();
  appendLog(state, action.type, true);
  return {
    ok: true,
    data: { events: out.events },
    reactions: eventsToReactions(out.events, fallbackTier),
  };
}

function restoreInto(target: GameState, source: GameState): void {
  const keys = Object.keys(target) as (keyof GameState)[];
  for (const k of keys) {
    if (!(k in source)) delete target[k];
  }
  Object.assign(target, source);
}
