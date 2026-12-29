import { PART_BY_ID, PLOTS, RESEARCH } from "../data";
import type { Action, ActionResult, CreateState } from "./api";
import type { GameState, PartItem } from "../types";
import { createState as newState } from "./state";
import { next } from "./math";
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
  syncFeats(s, company.ii, company.serving.utilisation, company.facility.pue, company.facility.heatW, 0.1, events);
  s.trust.uptime = company.facility.powerFactor;
  return events;
}
export { step, act };
