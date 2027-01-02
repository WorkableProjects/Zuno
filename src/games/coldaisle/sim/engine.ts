import { PART_BY_ID, PARTS, PLOTS, RESEARCH } from "../data";
import type { Action, ActionResult, CreateState } from "./api";
import type { EraId, GameState, PartDef, PartItem, SlotKind } from "../types";
import { createState as newState } from "./state";
import { cap, next } from "./math";
import { PREDICT_DOLLARS } from "../economy/market";
import { COOLING, POWER, plantCost } from "../economy/facility";
import { newServerAction, fitPartAction, removePartAction, pasteAction, cableAction, closeCaseAction, installSystemAction, powerAction, stepServers } from "./servers";
import { startTrainingAction, stopTrainingAction, setComputeShareAction, stepTraining } from "./training";
import { gatherDataAction, cleanDataAction, deleteDataAction, stepDatasets } from "./data";
import { designModelAction, deployAction, checkEraAdvance } from "./model";
import { handServeAction, setPriceAction, stepServing } from "./serving";
import { acceptContractAction, dropContractAction, advanceContracts, stepContracts, fillContractOffers } from "./contracts";
import { companyNow } from "./company";
import { buyHardwareAction, crated, deliver, unpackAction } from "./fleet";
import { syncFeats } from "./feats";
import { offline } from "./offline";
import { isPolite } from "../data/talk";
import { poseToSolidRect } from "./pathfinding";
import { DEFAULT_ROOM_DIMENSIONS, createDefaultEnginesState, createDefaultRoomLayout, type ShippingOrder } from "./schema";

const SHIPPING_ETA_TICKS = { ground: 120, express: 40, freight_liftgate: 200 } as const;
const godFlag = (s: GameState) => { if (!s.godMode) s.godMode = { used: true, speed: 1 }; else s.godMode.used = true; };

export const createState: CreateState = newState;
const reject = (reason: import("./api").ReasonCode): { result: ActionResult; events: import("./api").SimEvent[] } => ({ result: { ok: false, reason }, events: [{ type: "refused", reason }] });
function act(s: GameState, action: Action) {
  const events: import("./api").SimEvent[] = [];
  const ok = { result: { ok: true } as const, events };
  switch (action.type) {
    case "predict": { const letter = "etaoin"[Math.floor(next(s.rng)*6)]; const gain=PREDICT_DOLLARS; s.money+=gain; s.lifetime.money+=gain; s.feats.count.predictions++; events.push({type:"predicted",letter}); return ok; }
    case "newServer": return newServerAction(s);
    case "selectServer": { if(action.uid!==null&&!s.servers.some(x=>x.uid===action.uid))return reject("unknown"); s.benchUid=action.uid; return ok; }
    case "buyPart": { const p=PART_BY_ID.get(action.partId); if(!p)return reject("unknown"); if(p.era>s.era)return reject("era"); if(s.money<p.price)return reject("money"); s.money-=p.price; const it:PartItem={uid:s.nextUid++,partId:p.id,wear:0,used:false,locked:false,fake:false,ransomware:false,burned:false}; s.inventory.push(it); s.feats.partsOwned=[...new Set([...s.feats.partsOwned,p.id])]; events.push({type:"bought",what:"part",id:p.id,count:1}); return ok; }
    case "fitPart": return fitPartAction(s, action.serverUid, action.partUid, action.index);
    case "removePart": return removePartAction(s, action.serverUid, action.slot, action.index);
    case "paste": return pasteAction(s, action.serverUid, action.quality);
    case "cable": return cableAction(s, action.serverUid, action.run, action.plugged, action.route);
    case "closeCase": return closeCaseAction(s, action.serverUid, action.closed);
    case "installSystem": return installSystemAction(s, action.serverUid);
    case "power": return powerAction(s, action.serverUid, action.on);
    case "deploy": return deployAction(s);
    case "serve": {
      const company = companyNow(s);
      const metrics = company.serving;
      const served = handServeAction(s, metrics.dollarsPerS);
      if (served.result.ok) advanceContracts(s, 1, company.effects, company.ii, served.events);
      return served;
    }
    case "gatherData": { const c = companyNow(s); return gatherDataAction(s, action.kind, action.source, action.amountTB, c.effects, c.serving.dollarsPerS, c.raw.storageTB); }
    case "cleanData": { const c = companyNow(s); return cleanDataAction(s, action.uid, action.quality, c.effects); }
    case "deleteData": return deleteDataAction(s, action.uid);
    case "designModel": return designModelAction(s, action.pM, action.skills, action.name);
    case "startTraining": { const c = companyNow(s); return startTrainingAction(s, action.datasetUids, action.computeShare, c.trainTF, c.raw.memoryGB); }
    case "stopTraining": return stopTrainingAction(s, companyNow(s).effects);
    case "setPrice": return setPriceAction(s, action.price);
    case "acceptContract": return acceptContractAction(s, action.uid, companyNow(s).ii);
    case "dropContract": return dropContractAction(s, action.uid);
    case "buyHardware": { const c = companyNow(s); return buyHardwareAction(s, action.hardwareId, action.amount, c.effects, c.raw.space, c.facility.spaceCap, action.deliver); }
    case "unpack": return unpackAction(s, action.uid);
    case "buyPlot": {const p=PLOTS.find(x=>x.id===action.plotId);if(!p)return reject("unknown");if(s.plots.includes(p.id))return reject("owned");if(p.needs&&!s.plots.includes(p.needs))return reject("needsFirst");if(s.money<p.price)return reject("money");s.money-=p.price;s.plots.push(p.id);s.feats.best.plots=s.plots.length;events.push({type:"plot",plotId:p.id});return ok;}
    case "buildPower": { const b=POWER[action.kind]; if(b.era>s.era)return reject("era"); const owned=(s.power.sources[action.kind]??0)+crated(s,"power",action.kind); const n=action.amount==="max"?Math.min(100,Math.floor(s.money/Math.max(1,b.baseCost))):action.amount; if(n<1)return reject("money"); const cost=plantCost(b,owned,n); if(cost>s.money)return reject("money");s.money-=cost;if(action.deliver)deliver(s,"power",action.kind,n);else s.power.sources[action.kind]=(s.power.sources[action.kind]??0)+n;events.push({type:"bought",what:"power",id:action.kind,count:n});return ok; }
    case "buildCooling": { const b=COOLING[action.kind]; if(b.era>s.era)return reject("era"); const owned=(s.cooling.units[action.kind]??0)+crated(s,"cooling",action.kind); const n=action.amount==="max"?Math.min(100,Math.floor(s.money/Math.max(1,b.baseCost))):action.amount; if(n<1)return reject("money"); const cost=plantCost(b,owned,n); if(cost>s.money)return reject("money");s.money-=cost;if(action.deliver)deliver(s,"cooling",action.kind,n);else s.cooling.units[action.kind]=(s.cooling.units[action.kind]??0)+n;events.push({type:"bought",what:"cooling",id:action.kind,count:n});return ok; }
    case "research": {const r=RESEARCH.find(x=>x.id===action.id);if(!r)return reject("unknown");if(s.research.includes(r.id))return reject("owned");if(r.era>s.era)return reject("era");if(!r.needs.every(n=>s.research.includes(n)))return reject("needsFirst");if(s.researchPoints<r.cost)return reject("research");s.researchPoints-=r.cost;s.research.push(r.id);events.push({type:"bought",what:"research",id:r.id,count:1});return ok;}
    case "benchmark": {return reject("locked");}
    case "setComputeShare": return setComputeShareAction(s, action.share);
    case "wake": {offline(s,action.offlineSeconds);return ok;}
    case "settings": {s.settings={...s.settings,...action.settings};return ok;}
    case "trophiesKnown": case "readFirstWords": case "watchModel": return ok;
    case "talk": { if (isPolite(action.text)) s.feats.count.politeWords++; return ok; }
    case "moveRoomObject": {
      if (!Number.isFinite(action.x) || !Number.isFinite(action.z) || (action.yaw !== undefined && !Number.isFinite(action.yaw))) return reject("invalid");
      const layout = (s.roomLayout ??= createDefaultRoomLayout(false));
      const obj = layout.objects.find((o) => o.id === action.id);
      if (!obj) return reject("unknown");
      if (!obj.movable) return reject("invalid");
      const nextYaw = action.yaw ?? obj.yaw;
      const cand = { ...obj, x: action.x, z: action.z, yaw: nextYaw };
      const rect = poseToSolidRect(cand);
      const minX = -DEFAULT_ROOM_DIMENSIONS.roomW / 2 - (layout.expanded ? DEFAULT_ROOM_DIMENSIONS.expandW : 0);
      const maxX = DEFAULT_ROOM_DIMENSIONS.roomW / 2;
      const minZ = -DEFAULT_ROOM_DIMENSIONS.roomD / 2;
      const maxZ = DEFAULT_ROOM_DIMENSIONS.roomD / 2;
      if (rect.minX < minX || rect.maxX > maxX || rect.minZ < minZ || rect.maxZ > maxZ) return reject("space");
      if (cand.solid) {
        for (const other of layout.objects) {
          if (other.id === cand.id || !other.solid) continue;
          const r2 = poseToSolidRect(other);
          if (rect.minX < r2.maxX - 0.005 && rect.maxX > r2.minX + 0.005 && rect.minZ < r2.maxZ - 0.005 && rect.maxZ > r2.minZ + 0.005) return reject("space");
        }
      }
      obj.x = cand.x; obj.z = cand.z; obj.yaw = cand.yaw;
      return ok;
    }
    case "queueShipping": {
      if (!Number.isFinite(action.qty) || action.qty < 1 || !Number.isFinite(action.weightKg) || action.weightKg < 0) return reject("invalid");
      const engines = (s.engines ??= createDefaultEnginesState());
      const order: ShippingOrder = {
        id: `ship-${s.nextUid++}`,
        tier: action.tier,
        orderedAtTick: s.clock.tick,
        etaTick: s.clock.tick + SHIPPING_ETA_TICKS[action.tier],
        cargoWeightKg: action.weightKg,
        boxType: action.boxType,
        fragile: !!action.fragile,
        contents: [{ sku: action.sku, qty: Math.floor(action.qty), ...(action.isPreBuilt ? { isPreBuilt: true } : {}) }],
      };
      engines.shippingQueue.push(order);
      return ok;
    }
    case "godGrantMoney": {
      if (!Number.isFinite(action.amount) || action.amount <= 0) return reject("invalid");
      godFlag(s); s.money = cap(s.money + action.amount); s.lifetime.money = cap(s.lifetime.money + action.amount);
      return ok;
    }
    case "godGrantResearch": {
      if (!Number.isFinite(action.amount) || action.amount <= 0) return reject("invalid");
      godFlag(s); s.researchPoints = cap(s.researchPoints + action.amount);
      return ok;
    }
    case "godSetEra": {
      const e = Math.floor(action.era) as EraId;
      if (e < 1 || e > 10) return reject("invalid");
      godFlag(s); s.era = e;
      if (e > s.feats.best.era) s.feats.best.era = e;
      if (s.feats.eraAtS[e] === undefined) s.feats.eraAtS[e] = s.clock.playedS;
      events.push({ type: "era", era: e });
      return ok;
    }
    case "godAdvanceTime": {
      if (!Number.isFinite(action.seconds) || action.seconds <= 0) return reject("invalid");
      godFlag(s);
      const ticks = Math.min(36_000, Math.round(action.seconds * 10));
      for (let i = 0; i < ticks; i++) {
        const sub = step(s);
        if (i >= ticks - 5) events.push(...sub);
      }
      return ok;
    }
    case "godUnpackAll": {
      godFlag(s);
      const list = [...(s.crates ?? [])];
      for (const c of list) events.push(...unpackAction(s, c.uid).events);
      return ok;
    }
    case "godCompleteTraining": {
      if (!s.training) return reject("notNow");
      godFlag(s);
      s.training.doneTF = s.training.needTF;
      stepTraining(s, 0.1, Math.max(1, companyNow(s).trainTF), companyNow(s).effects, events);
      return ok;
    }
    case "godFillBench": {
      godFlag(s);
      if (s.benchUid === null || !s.servers.some((x) => x.uid === s.benchUid)) newServerAction(s);
      const srv = s.servers.find((x) => x.uid === s.benchUid)!;
      if (srv.closed && !srv.powered) srv.closed = false;
      const pickBest = (slot: SlotKind, okFn: (p: PartDef) => boolean = () => true) =>
        PARTS.filter((p) => p.era <= s.era && p.slot === slot && okFn(p)).sort((a, b) => a.price - b.price)[0];
      const give = (def: PartDef | undefined) => {
        if (!def) return null;
        const uid = s.nextUid++;
        s.inventory.push({ uid, partId: def.id, wear: 0, used: false, locked: false, fake: false, ransomware: false, burned: false });
        return uid;
      };
      if (!srv.slots.chassis) { const u = give(pickBest("chassis")); if (u) fitPartAction(s, srv.uid, u); }
      if (!srv.slots.board) { const u = give(pickBest("board")); if (u) fitPartAction(s, srv.uid, u); }
      const bDef = srv.slots.board ? PART_BY_ID.get(srv.slots.board.partId) : undefined;
      if (!srv.slots.processor) {
        const u = give(pickBest("processor", (p) => p.slot === "processor" && bDef?.slot === "board" && p.socket === bDef.socket));
        if (u) fitPartAction(s, srv.uid, u);
      }
      if (!srv.slots.cooler) { const u = give(pickBest("cooler")); if (u) fitPartAction(s, srv.uid, u); }
      if (!srv.slots.memory.some(Boolean)) {
        const u = give(pickBest("memory", (p) => p.slot === "memory" && bDef?.slot === "board" && p.memoryGen === bDef.memoryGen));
        if (u) fitPartAction(s, srv.uid, u);
      }
      if (!srv.slots.drive.some(Boolean)) { const u = give(pickBest("drive")); if (u) fitPartAction(s, srv.uid, u); }
      if (!srv.slots.psu) {
        const psu = PARTS.filter((p) => p.era <= s.era && p.slot === "psu").sort((a, b) => b.price - a.price)[0];
        const u = give(psu); if (u) fitPartAction(s, srv.uid, u);
      }
      if (!srv.slots.cable) { const u = give(pickBest("cable")); if (u) fitPartAction(s, srv.uid, u); }
      if (srv.paste === null || srv.paste < 0.9) pasteAction(s, srv.uid, 0.95);
      for (const run of ["boardPower", "cpuPower", "drivePower", "driveData", "frontPanel"] as const) {
        cableAction(s, srv.uid, run, true, "tidy");
      }
      if (srv.slots.accelerator.some(Boolean)) cableAction(s, srv.uid, "acceleratorPower", true, "tidy");
      if (srv.slots.network) cableAction(s, srv.uid, "network", true, "tidy");
      closeCaseAction(s, srv.uid, true);
      installSystemAction(s, srv.uid);
      events.push(...powerAction(s, srv.uid, true).events);
      return ok;
    }
    case "godRepairAll": {
      godFlag(s);
      s.power.outageS = 0;
      s.cooling.roomC = 22;
      for (const srv of s.servers) {
        srv.throttled = false;
        srv.temperature = 22;
        const fixItem = (it: PartItem | null) => { if (it) { it.wear = 0; it.burned = false; it.ransomware = false; it.locked = false; } };
        fixItem(srv.slots.chassis); fixItem(srv.slots.board); fixItem(srv.slots.processor); fixItem(srv.slots.cooler);
        fixItem(srv.slots.psu); fixItem(srv.slots.network); fixItem(srv.slots.cable);
        srv.slots.memory.forEach(fixItem); srv.slots.accelerator.forEach(fixItem); srv.slots.drive.forEach(fixItem);
      }
      return ok;
    }
    case "godSetSpeed": {
      if (![1, 5, 25, 100].includes(action.speed)) return reject("invalid");
      s.godMode = { used: action.speed > 1 || !!s.godMode?.used, speed: action.speed };
      return ok;
    }
    case "inspectUsed": case "reportFake": case "buyUsed": case "unlockPart": case "scrapPart": case "overclock": case "removeMalware": case "saveBlueprint": case "deleteBlueprint": case "stamp": case "upgradeFleet": case "linkFibre": case "arrangeRack": case "setLamp": case "openCampus": case "checkpoint": case "recoverTraining": case "tune": case "safetyTest": case "quantize": case "distill": case "flagAnswer": case "fixIncident": case "surgeServe": case "forecast": case "useFeedback": case "buyNode": case "respec": case "reset": case "automate": case "choose": case "watchDenoise": case "keepImage": case "visit": case "secret": case "thermostat": case "decodeSignal": case "findNote": case "readCodex": return reject("locked");
  }
  const impossible: never = action; return impossible;
}
function step(s: GameState) {
  const events: import("./api").SimEvent[] = [];
  s.clock.tick++;
  s.clock.playedS += 0.1;
  s.clock.day += 0.1 / 86400;
  if (s.clock.day >= 1) { s.clock.day -= 1; s.clock.days++; s.feats.count.dayCycles++; }
  let company = companyNow(s);
  stepDatasets(s, 0.1, company.effects);
  stepServers(s, 0.1, events);
  company = companyNow(s);
  if (s.training) stepTraining(s, 0.1, company.trainTF, company.effects, events);
  company = companyNow(s);
  stepServing(s, 0.1, company.serving, company.facility.powerFactor);
  stepContracts(s, 0.1, company.serving.servingTF, company.effects, company.ii, events);
  // Somebody has to be running something before there is anything to learn from it.
  if (s.model.deployed) s.researchPoints += company.researchRate * 0.1;
  checkEraAdvance(s, company.effects, events);
  if (s.era >= 2) fillContractOffers(s);
  if (s.engines?.shippingQueue.length) {
    const q = s.engines.shippingQueue;
    for (let i = q.length - 1; i >= 0; i--) {
      if (s.clock.tick >= q[i].etaTick && !q[i].delivered) {
        const order = q[i];
        order.delivered = true;
        for (const item of order.contents) deliver(s, "hardware", item.sku, item.qty);
        q.splice(i, 1);
      }
    }
  }
  syncFeats(s, company.ii, company.serving.utilisation, company.facility.pue, company.facility.heatW, 0.1, events);
  s.trust.uptime = company.facility.powerFactor;
  return events;
}
export { step, act };
