/**
 * Hand-built servers: slot compatibility, cables, paste, all 17 boot codes,
 * single-server stats, throttling transitions and part burning.
 */
import { PART_BY_ID } from "../data";
import {
  BURN_C,
  MAX_CLOCK,
  THROTTLE_C,
  burnChance,
  clockHeat,
  serverStats,
  temperature,
  throttleAt,
  type ServerParts,
} from "../economy/server";
import type {
  AcceleratorPart,
  BoardPart,
  BootCode,
  CablePart,
  CableRoute,
  CableRunId,
  ChassisPart,
  CoolerPart,
  DrivePart,
  GameState,
  MemoryPart,
  NetworkPart,
  PartDef,
  PartItem,
  ProcessorPart,
  PsuPart,
  ServerState,
  SlotKind,
} from "../types";
import type { ActionResult, BenchView, ReasonCode, SimEvent } from "./api";
import { setMissable } from "./feats";
import { cap, chance, clamp, int } from "./math";

const ALL_CABLE_RUNS: readonly CableRunId[] = [
  "boardPower",
  "cpuPower",
  "acceleratorPower",
  "drivePower",
  "driveData",
  "frontPanel",
  "network",
];

const MISSING_PART_CODES: ReadonlySet<BootCode> = new Set<BootCode>([
  "noChassis",
  "noBoard",
  "noProcessor",
  "noCooler",
  "noMemory",
  "noDrive",
  "noPsu",
  "missingCable",
]);

const SINGLE_SLOTS: readonly Exclude<SlotKind, "memory" | "accelerator" | "drive">[] = [
  "chassis",
  "board",
  "processor",
  "cooler",
  "psu",
  "network",
  "cable",
];

export const OLD_COMPUTER = {
  computeTF: 1,
  memoryGB: 0.0012,
  storageTB: 2e-5,
  bandwidth: 0.0002,
  watts: 150,
  space: 1,
} as const;

const defOf = (item: PartItem): PartDef | undefined => PART_BY_ID.get(item.partId);

function asSlot<T extends PartDef>(item: PartItem | null, slot: T["slot"]): T | null {
  if (!item) return null;
  const def = defOf(item);
  return def && def.slot === slot ? (def as T) : null;
}

export function fittedItems(server: ServerState): PartItem[] {
  const out: PartItem[] = [];
  for (const k of SINGLE_SLOTS) {
    const it = server.slots[k];
    if (it) out.push(it);
  }
  for (const it of server.slots.memory) if (it) out.push(it);
  for (const it of server.slots.accelerator) if (it) out.push(it);
  for (const it of server.slots.drive) if (it) out.push(it);
  return out;
}

export function requiredCableRuns(server: ServerState): CableRunId[] {
  const runs: CableRunId[] = ["boardPower", "cpuPower", "drivePower", "driveData", "frontPanel"];
  if (server.slots.accelerator.some((x) => x !== null)) runs.push("acceleratorPower");
  if (server.slots.network !== null) runs.push("network");
  return runs;
}

function resizeArray(arr: (PartItem | null)[], length: number): (PartItem | null)[] {
  const next = arr.slice(0, length);
  while (next.length < length) next.push(null);
  return next;
}

function syncSlotCapacities(server: ServerState): void {
  const board = asSlot<BoardPart>(server.slots.board, "board");
  const chassis = asSlot<ChassisPart>(server.slots.chassis, "chassis");
  if (!board) {
    server.slots.memory = [];
    server.slots.accelerator = [];
    server.slots.drive = [];
    return;
  }
  const accCap = chassis ? Math.min(board.acceleratorSlots, chassis.acceleratorBays) : board.acceleratorSlots;
  const drvCap = chassis ? Math.min(board.driveSlots, chassis.driveBays) : board.driveSlots;
  server.slots.memory = resizeArray(server.slots.memory, board.memorySlots);
  server.slots.accelerator = resizeArray(server.slots.accelerator, accCap);
  server.slots.drive = resizeArray(server.slots.drive, drvCap);
}

function completeParts(server: ServerState): ServerParts | null {
  const chassis = asSlot<ChassisPart>(server.slots.chassis, "chassis");
  const board = asSlot<BoardPart>(server.slots.board, "board");
  const processor = asSlot<ProcessorPart>(server.slots.processor, "processor");
  const cooler = asSlot<CoolerPart>(server.slots.cooler, "cooler");
  const psu = asSlot<PsuPart>(server.slots.psu, "psu");
  const cable = asSlot<CablePart>(server.slots.cable, "cable");
  if (!chassis || !board || !processor || !cooler || !psu || !cable) return null;
  const network = asSlot<NetworkPart>(server.slots.network, "network");
  const memory = server.slots.memory
    .map((x) => asSlot<MemoryPart>(x, "memory"))
    .filter((x): x is MemoryPart => x !== null);
  const accelerator = server.slots.accelerator
    .map((x) => asSlot<AcceleratorPart>(x, "accelerator"))
    .filter((x): x is AcceleratorPart => x !== null);
  const drive = server.slots.drive
    .map((x) => asSlot<DrivePart>(x, "drive"))
    .filter((x): x is DrivePart => x !== null);
  if (!memory.length || !drive.length) return null;
  return { chassis, board, processor, cooler, psu, cable, network, memory, accelerator, drive };
}

export interface SingleServerMetrics {
  computeTF: number;
  trainTF: number;
  memoryGB: number;
  storageTB: number;
  bandwidth: number;
  drawW: number;
  supplyW: number;
  heatW: number;
  coolingW: number;
  fanLoad: number;
  celsius: number;
  maxClock: number;
}

export function singleServerMetrics(server: ServerState, roomC: number): SingleServerMetrics {
  const full = completeParts(server);
  if (full) {
    const st = serverStats(full, server.overclock, server.paste ?? 0, roomC);
    return {
      computeTF: st.computeTF,
      trainTF: st.trainTF,
      memoryGB: st.memoryGB,
      storageTB: st.storageTB,
      bandwidth: st.bandwidth,
      drawW: st.drawW,
      supplyW: full.psu.capacityW,
      heatW: st.heatW,
      coolingW: st.coolingW,
      fanLoad: st.coolingW > 0 ? st.heatW / st.coolingW : 0,
      celsius: st.celsius,
      maxClock: st.clockLimit,
    };
  }
  const c = clamp(server.overclock, 0.5, MAX_CLOCK);
  const board = asSlot<BoardPart>(server.slots.board, "board");
  const chassis = asSlot<ChassisPart>(server.slots.chassis, "chassis");
  const processor = asSlot<ProcessorPart>(server.slots.processor, "processor");
  const cooler = asSlot<CoolerPart>(server.slots.cooler, "cooler");
  const psu = asSlot<PsuPart>(server.slots.psu, "psu");
  const network = asSlot<NetworkPart>(server.slots.network, "network");

  let watts = (board?.watts ?? 0) + (cooler?.watts ?? 0) + (network?.watts ?? 0);
  let hot = processor?.watts ?? 0;
  let memoryGB = 0;
  let storageTB = 0;
  let rawAccTF = 0;
  let maxClock = MAX_CLOCK;
  if (processor) maxClock = Math.min(maxClock, processor.maxClock);
  if (cooler) maxClock = Math.min(maxClock, cooler.maxClock);
  for (const m of server.slots.memory) {
    const d = asSlot<MemoryPart>(m, "memory");
    if (!d) continue;
    watts += d.watts;
  }
  for (const a of server.slots.accelerator) {
    const d = asSlot<AcceleratorPart>(a, "accelerator");
    if (!d) continue;
    hot += d.watts;
    memoryGB += d.memoryGB;
    rawAccTF += d.compute;
    maxClock = Math.min(maxClock, d.maxClock);
  }
  for (const drv of server.slots.drive) {
    const d = asSlot<DrivePart>(drv, "drive");
    if (!d) continue;
    watts += d.watts;
    storageTB += d.storageTB;
  }
  const drawW = watts + hot * clockHeat(c);
  const coolW = (cooler ? cooler.coolingW * (0.75 + 0.25 * clamp(server.paste ?? 0, 0, 1)) : 0) + (chassis?.airflow ?? 0);
  const celsius = coolW > 0 ? temperature(drawW, coolW, roomC) : roomC;
  const speed = c * throttleAt(celsius);
  const computeTF = ((processor?.compute ?? 0) + rawAccTF) * speed;
  return {
    computeTF,
    trainTF: computeTF,
    memoryGB,
    storageTB,
    bandwidth: network?.bandwidth ?? 0,
    drawW,
    supplyW: psu?.capacityW ?? 0,
    heatW: drawW,
    coolingW: coolW,
    fanLoad: coolW > 0 ? drawW / coolW : 0,
    celsius,
    maxClock,
  };
}

export function bootProblems(server: ServerState, roomC = 22): BootCode[] {
  const out: BootCode[] = [];
  const sl = server.slots;
  const chassis = asSlot<ChassisPart>(sl.chassis, "chassis");
  const board = asSlot<BoardPart>(sl.board, "board");
  const processor = asSlot<ProcessorPart>(sl.processor, "processor");
  const cooler = asSlot<CoolerPart>(sl.cooler, "cooler");
  const psu = asSlot<PsuPart>(sl.psu, "psu");
  const cable = asSlot<CablePart>(sl.cable, "cable");

  if (!chassis) out.push("noChassis");
  if (!board) out.push("noBoard");
  if (!processor) out.push("noProcessor");
  if (processor && board && processor.socket !== board.socket) out.push("socketMismatch");
  if (!cooler) out.push("noCooler");
  const memDefs = sl.memory.map((x) => asSlot<MemoryPart>(x, "memory")).filter((x): x is MemoryPart => x !== null);
  if (memDefs.length === 0) out.push("noMemory");
  if (board && memDefs.some((m) => m.memoryGen !== board.memoryGen)) out.push("memoryMismatch");
  const drvDefs = sl.drive.map((x) => asSlot<DrivePart>(x, "drive")).filter((x): x is DrivePart => x !== null);
  if (drvDefs.length === 0) out.push("noDrive");
  if (!psu) out.push("noPsu");
  if (psu) {
    const metrics = singleServerMetrics(server, roomC);
    if (psu.capacityW < metrics.drawW) out.push("psuTooSmall");
  }
  const reqCables = requiredCableRuns(server);
  if (!cable || reqCables.some((run) => !server.cables[run].plugged)) out.push("missingCable");
  if (!server.closed) out.push("caseOpen");
  const items = fittedItems(server);
  if (items.some((it) => it.locked)) out.push("lockedPart");
  if (items.some((it) => it.burned || it.wear >= 1)) out.push("deadPart");
  if (items.some((it) => it.ransomware)) out.push("ransomware");
  if (!server.systemInstalled) out.push("noSystem");
  return out;
}

export function canFitPart(server: ServerState, def: PartDef, index?: number): { ok: true; index: number } | { ok: false; reason: ReasonCode } {
  if (server.closed) return { ok: false, reason: "caseClosed" };
  const sl = server.slots;
  const board = asSlot<BoardPart>(sl.board, "board");
  const chassis = asSlot<ChassisPart>(sl.chassis, "chassis");
  const processor = asSlot<ProcessorPart>(sl.processor, "processor");

  switch (def.slot) {
    case "chassis": {
      if (sl.chassis) return { ok: false, reason: "noSlot" };
      const accCount = sl.accelerator.filter((x) => x !== null).length;
      const drvCount = sl.drive.filter((x) => x !== null).length;
      if (accCount > def.acceleratorBays || drvCount > def.driveBays) {
        return { ok: false, reason: "form" };
      }
      return { ok: true, index: 0 };
    }
    case "board": {
      if (sl.board) return { ok: false, reason: "noSlot" };
      if (processor && processor.socket !== def.socket) return { ok: false, reason: "socket" };
      const mems = sl.memory.map((x) => asSlot<MemoryPart>(x, "memory")).filter((x): x is MemoryPart => x !== null);
      if (mems.some((m) => m.memoryGen !== def.memoryGen)) return { ok: false, reason: "memoryGen" };
      const accCount = sl.accelerator.filter((x) => x !== null).length;
      const drvCount = sl.drive.filter((x) => x !== null).length;
      if (accCount > def.acceleratorSlots || drvCount > def.driveSlots) return { ok: false, reason: "noSlot" };
      if (chassis && (accCount > chassis.acceleratorBays || drvCount > chassis.driveBays)) return { ok: false, reason: "form" };
      return { ok: true, index: 0 };
    }
    case "processor": {
      if (sl.processor) return { ok: false, reason: "noSlot" };
      if (board && board.socket !== def.socket) return { ok: false, reason: "socket" };
      return { ok: true, index: 0 };
    }
    case "cooler":
      return sl.cooler ? { ok: false, reason: "noSlot" } : { ok: true, index: 0 };
    case "psu":
      return sl.psu ? { ok: false, reason: "noSlot" } : { ok: true, index: 0 };
    case "network":
      return sl.network ? { ok: false, reason: "noSlot" } : { ok: true, index: 0 };
    case "cable":
      return sl.cable ? { ok: false, reason: "noSlot" } : { ok: true, index: 0 };
    case "memory": {
      if (!board) return { ok: false, reason: "needsFirst" };
      if (def.memoryGen !== board.memoryGen) return { ok: false, reason: "memoryGen" };
      const at = index ?? sl.memory.findIndex((x) => x === null);
      if (at < 0 || at >= sl.memory.length || sl.memory[at] !== null) return { ok: false, reason: "noSlot" };
      return { ok: true, index: at };
    }
    case "accelerator": {
      if (!board) return { ok: false, reason: "needsFirst" };
      if (chassis && chassis.acceleratorBays <= 0) return { ok: false, reason: "form" };
      const at = index ?? sl.accelerator.findIndex((x) => x === null);
      if (at < 0 || at >= sl.accelerator.length || sl.accelerator[at] !== null) return { ok: false, reason: "noSlot" };
      return { ok: true, index: at };
    }
    case "drive": {
      if (!board) return { ok: false, reason: "needsFirst" };
      if (chassis && chassis.driveBays <= 0) return { ok: false, reason: "form" };
      const at = index ?? sl.drive.findIndex((x) => x === null);
      if (at < 0 || at >= sl.drive.length || sl.drive[at] !== null) return { ok: false, reason: "noSlot" };
      return { ok: true, index: at };
    }
  }
}

export function fittingPartUids(state: GameState, server: ServerState): number[] {
  const out: number[] = [];
  for (const item of state.inventory) {
    const def = defOf(item);
    if (!def) continue;
    if (canFitPart(server, def).ok) out.push(item.uid);
  }
  return out;
}

export function newServerAction(state: GameState): { result: ActionResult; events: SimEvent[] } {
  const uid = state.nextUid++;
  const cables = {} as Record<CableRunId, { plugged: boolean; route: CableRoute }>;
  for (const run of ALL_CABLE_RUNS) {
    cables[run] = { plugged: false, route: "loose" };
  }
  const server: ServerState = {
    uid,
    name: `Bench ${uid}`,
    slots: {
      chassis: null,
      board: null,
      processor: null,
      cooler: null,
      psu: null,
      network: null,
      cable: null,
      memory: [],
      accelerator: [],
      drive: [],
    },
    cables,
    paste: null,
    closed: false,
    systemInstalled: false,
    powered: false,
    lastBoot: null,
    bootAttempts: 0,
    restarts: 0,
    overclock: 1,
    topClockS: 0,
    temperature: state.cooling.roomC,
    throttled: false,
    uptimeS: 0,
  };
  state.servers.push(server);
  state.benchUid = uid;
  if (state.servers.length > state.feats.best.serversAtOnce) {
    state.feats.best.serversAtOnce = state.servers.length;
  }
  return { result: { ok: true }, events: [{ type: "bought", what: "server", id: String(uid), count: 1 }] };
}

export function fitPartAction(
  state: GameState,
  serverUid: number,
  partUid: number,
  index?: number,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  const invIdx = state.inventory.findIndex((x) => x.uid === partUid);
  if (!server || invIdx < 0) {
    return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  }
  const item = state.inventory[invIdx];
  const def = defOf(item);
  if (!def) {
    return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  }
  const check = canFitPart(server, def, index);
  if (!check.ok) {
    if (check.reason === "socket") state.feats.count.wrongSocketTries++;
    return { result: { ok: false, reason: check.reason }, events: [{ type: "refused", reason: check.reason }] };
  }
  state.inventory.splice(invIdx, 1);
  if (def.slot === "memory" || def.slot === "accelerator" || def.slot === "drive") {
    server.slots[def.slot][check.index] = item;
  } else {
    server.slots[def.slot] = item;
    if (def.slot === "board" || def.slot === "chassis") syncSlotCapacities(server);
  }
  return {
    result: { ok: true },
    events: [{ type: "partFitted", serverUid, slot: def.slot, index: check.index }],
  };
}

export function removePartAction(
  state: GameState,
  serverUid: number,
  slot: SlotKind,
  index?: number,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (server.closed) return { result: { ok: false, reason: "caseClosed" }, events: [{ type: "refused", reason: "caseClosed" }] };
  if (slot === "board") {
    const hasChildren =
      server.slots.memory.some((x) => x !== null) ||
      server.slots.accelerator.some((x) => x !== null) ||
      server.slots.drive.some((x) => x !== null);
    if (hasChildren) return { result: { ok: false, reason: "busy" }, events: [{ type: "refused", reason: "busy" }] };
  }
  if (slot === "memory" || slot === "accelerator" || slot === "drive") {
    const arr = server.slots[slot];
    const at = index ?? arr.findIndex((x) => x !== null);
    if (at < 0 || at >= arr.length || !arr[at]) {
      return { result: { ok: false, reason: "empty" }, events: [{ type: "refused", reason: "empty" }] };
    }
    const item = arr[at]!;
    arr[at] = null;
    state.inventory.push(item);
    return { result: { ok: true }, events: [{ type: "partRemoved", serverUid, slot, index: at }] };
  }
  const item = server.slots[slot];
  if (!item) return { result: { ok: false, reason: "empty" }, events: [{ type: "refused", reason: "empty" }] };
  server.slots[slot] = null;
  state.inventory.push(item);
  if (slot === "board" || slot === "chassis") syncSlotCapacities(server);
  return { result: { ok: true }, events: [{ type: "partRemoved", serverUid, slot, index: 0 }] };
}

export function pasteAction(
  state: GameState,
  serverUid: number,
  quality: number,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (server.closed) return { result: { ok: false, reason: "caseClosed" }, events: [{ type: "refused", reason: "caseClosed" }] };
  server.paste = clamp(quality, 0, 1);
  if (server.paste >= 0.98) state.feats.count.perfectPastes++;
  return { result: { ok: true }, events: [] };
}

export function cableAction(
  state: GameState,
  serverUid: number,
  run: CableRunId,
  plugged: boolean,
  route: CableRoute,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (server.closed) return { result: { ok: false, reason: "caseClosed" }, events: [{ type: "refused", reason: "caseClosed" }] };
  server.cables[run] = { plugged, route };
  if (route === "crossed") state.feats.flags.crossedCables = true;
  return { result: { ok: true }, events: [] };
}

export function closeCaseAction(
  state: GameState,
  serverUid: number,
  closed: boolean,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (!closed && server.powered) return { result: { ok: false, reason: "busy" }, events: [{ type: "refused", reason: "busy" }] };
  server.closed = closed;
  return { result: { ok: true }, events: [] };
}

export function installSystemAction(
  state: GameState,
  serverUid: number,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  if (!server.closed) return { result: { ok: false, reason: "caseOpen" }, events: [{ type: "refused", reason: "caseOpen" }] };
  const hwProblems = bootProblems(server, state.cooling.roomC).filter((code) => code !== "noSystem");
  if (hwProblems.length > 0) {
    return { result: { ok: false, reason: "notBooted" }, events: [{ type: "refused", reason: "notBooted" }] };
  }
  server.systemInstalled = true;
  return { result: { ok: true }, events: [] };
}

function bootReason(code: BootCode): ReasonCode {
  switch (code) {
    case "caseOpen": return "caseOpen";
    case "noSystem": return "notBooted";
    case "socketMismatch": return "socket";
    case "memoryMismatch": return "memoryGen";
    case "psuTooSmall": return "power";
    case "lockedPart":
    case "ransomware": return "locked";
    default: return "invalid";
  }
}

export function powerAction(
  state: GameState,
  serverUid: number,
  on: boolean,
): { result: ActionResult; events: SimEvent[] } {
  const server = state.servers.find((x) => x.uid === serverUid);
  if (!server) return { result: { ok: false, reason: "unknown" }, events: [{ type: "refused", reason: "unknown" }] };
  const events: SimEvent[] = [];
  if (!on) {
    if (server.powered) {
      server.powered = false;
      server.restarts++;
      if (server.restarts > state.feats.best.serverRestarts) {
        state.feats.best.serverRestarts = server.restarts;
      }
      if (server.throttled) {
        server.throttled = false;
        events.push({ type: "throttle", serverUid: server.uid, on: false });
      }
    }
    return { result: { ok: true }, events };
  }
  const problems = bootProblems(server, state.cooling.roomC);
  const code: BootCode = problems[0] ?? "ok";
  server.bootAttempts++;
  server.lastBoot = code;
  events.push({ type: "boot", serverUid: server.uid, code });

  if (code !== "ok") {
    if (MISSING_PART_CODES.has(code)) state.feats.count.missingPartBoots++;
    if (server.bootAttempts === 1) setMissable(state, "firstTry", "lost", events);
    const reason = bootReason(code);
    events.push({ type: "refused", reason });
    return { result: { ok: false, reason }, events };
  }

  const firstGoodBoot = server.uptimeS === 0;
  server.powered = true;
  if (firstGoodBoot) state.feats.count.serversAssembled++;
  if (server.bootAttempts === 1) {
    state.feats.count.firstTryBoots++;
    setMissable(state, "firstTry", "won", events);
  }
  const reqCables = requiredCableRuns(server);
  if (reqCables.every((r) => server.cables[r].plugged && server.cables[r].route === "tidy")) {
    state.feats.flags.cleanCables = true;
  }
  if (server.slots.accelerator.filter((x) => x !== null).length >= 8) {
    state.feats.flags.fullEightCard = true;
  }
  const chassis = asSlot<ChassisPart>(server.slots.chassis, "chassis");
  if (chassis?.form === "liquidSled") state.feats.flags.liquidSled = true;
  if (chassis?.form === "immersionTank") state.feats.flags.immersionTank = true;
  const metrics = singleServerMetrics(server, state.cooling.roomC);
  if (metrics.coolingW >= metrics.heatW * 1.5) state.feats.flags.silentBuild = true;
  return { result: { ok: true }, events };
}

export interface ServerFleetTotals {
  computeTF: number;
  trainTF: number;
  memoryGB: number;
  storageTB: number;
  bandwidth: number;
  watts: number;
  space: number;
}

export function allServersTotals(state: GameState): ServerFleetTotals {
  let computeTF = OLD_COMPUTER.computeTF;
  let trainTF = OLD_COMPUTER.computeTF;
  let memoryGB = OLD_COMPUTER.memoryGB;
  let storageTB = OLD_COMPUTER.storageTB;
  let bandwidth = OLD_COMPUTER.bandwidth;
  let watts = OLD_COMPUTER.watts;
  let space = OLD_COMPUTER.space;
  for (const server of state.servers) {
    if (!server.powered) continue;
    const m = singleServerMetrics(server, state.cooling.roomC);
    computeTF += m.computeTF;
    trainTF += m.trainTF;
    memoryGB += m.memoryGB;
    storageTB += m.storageTB;
    bandwidth += m.bandwidth;
    watts += m.drawW;
    space += 1;
  }
  return {
    computeTF: cap(computeTF),
    trainTF: cap(trainTF),
    memoryGB: cap(memoryGB),
    storageTB: cap(storageTB),
    bandwidth: cap(bandwidth),
    watts: cap(watts),
    space: cap(space),
  };
}

export function stepServers(state: GameState, dt: number, events: SimEvent[]): void {
  for (const server of state.servers) {
    if (!server.powered) {
      server.temperature = state.cooling.roomC;
      continue;
    }
    const m = singleServerMetrics(server, state.cooling.roomC);
    server.uptimeS += dt;
    server.temperature = m.celsius;

    const nowThrottled = server.temperature >= THROTTLE_C;
    if (nowThrottled !== server.throttled) {
      server.throttled = nowThrottled;
      if (nowThrottled) state.feats.count.throttles++;
      events.push({ type: "throttle", serverUid: server.uid, on: nowThrottled });
    }

    if (server.temperature > THROTTLE_C) {
      const wearRate = (server.temperature - THROTTLE_C) * 0.00002 * dt;
      for (const item of fittedItems(server)) {
        item.wear = clamp(item.wear + wearRate, 0, 1);
      }
    }

    if (server.temperature > BURN_C) {
      const pBurn = burnChance(server.temperature, dt);
      if (pBurn > 0 && chance(state.rng, pBurn)) {
        const candidates = fittedItems(server).filter((it) => !it.burned);
        if (candidates.length > 0) {
          const victim = candidates[int(state.rng, 0, candidates.length - 1)];
          victim.burned = true;
          victim.wear = 1;
          server.powered = false;
          if (server.throttled) {
            server.throttled = false;
            events.push({ type: "throttle", serverUid: server.uid, on: false });
          }
          state.feats.count.partsBurned++;
          setMissable(state, "noBurnouts", "lost", events);
          events.push({ type: "burned", serverUid: server.uid, partId: victim.partId });
        }
      }
    }
  }
}

export function buildBenchView(state: GameState): BenchView | null {
  const server = state.servers.find((x) => x.uid === state.benchUid) ?? null;
  if (!server) return null;
  const m = singleServerMetrics(server, state.cooling.roomC);
  return {
    server,
    computeTF: m.computeTF,
    memoryGB: m.memoryGB,
    storageTB: m.storageTB,
    bandwidth: m.bandwidth,
    drawW: m.drawW,
    supplyW: m.supplyW,
    heatW: m.heatW,
    coolingW: m.coolingW,
    fanLoad: m.fanLoad,
    maxClock: m.maxClock,
    problems: bootProblems(server, state.cooling.roomC),
    fitting: fittingPartUids(state, server),
  };
}
