import { PARTS, PLOTS, RESEARCH, TREE } from "../data";
import { trainLoss } from "../economy/model";
import type { GameState } from "../types";
import type { Pulse, View } from "./api";
import { companyNow } from "./company";
import { buildBenchView } from "./servers";
import { buildModelView } from "./model";
import { buildHardwareViews, buildLayoutHardware } from "./fleet";
import { buildContractView } from "./contracts";

export function view(s: GameState): View {
  const c = companyNow(s);
  const machine = c.raw;
  const limitInfo = c.limits;
  const contracts = {
    ...s.market,
    offers: s.market.offers.map((x) => buildContractView(s, x, c.ii)),
    active: s.market.active.map((x) => buildContractView(s, x, c.ii)),
    trust: s.trust.score,
    uptime: s.trust.uptime,
  };
  const model = buildModelView(s, c.effects, machine.memoryGB, c.computeTF, c.serving.sales.tokensPerS, c.serving.dollarsPerS);
  const hardware = buildHardwareViews(s, c.effects, c.facility.powerFactor, c.hardware.space + c.servers.space, c.facility.spaceCap);
  return {
    era: s.era, money: s.money, researchPoints: s.researchPoints, playedS: s.clock.playedS,
    rates: {
      cashPerS: c.serving.dollarsPerS,
      tokensPerS: c.serving.sales.tokensPerS,
      computeTF: c.computeTF,
      drawW: c.facility.drawW,
      supplyW: c.facility.supplyW,
      pue: c.facility.pue,
      utilisation: c.serving.utilisation,
    },
    limits: limitInfo.limits, tightest: limitInfo.tightest,
    steps: Object.fromEntries(Object.entries(s.automation).map(([k, v]) => [k, { open: s.era >= 1, automation: v }])) as View["steps"],
    bench: buildBenchView(s),
    servers: s.servers.map((x) => ({ uid: x.uid, name: x.name, powered: x.powered, throttled: x.throttled })),
    inventory: s.inventory,
    parts: PARTS.map((p) => ({ partId: p.id, cost: p.price, affordable: s.money >= p.price, unlocked: p.era <= s.era, held: s.inventory.filter((x) => x.partId === p.id).length, fits: !!buildBenchView(s)?.fitting.some((uid) => s.inventory.some((it) => it.uid === uid && it.partId === p.id)) })),
    usedMarket: s.usedMarket.map((x) => ({ item: x.item, cost: x.price, affordable: s.money >= x.price, inspected: x.inspected })),
    hardware, crates: (s.crates ?? []).map((x) => ({ ...x })),
    blueprints: [], datasets: s.datasets, model,
    training: s.training ? { ...s.training, progress: s.training.needTF ? s.training.doneTF / s.training.needTF : 0, leftS: Math.max(0, (s.training.needTF - s.training.doneTF) / Math.max(0.001, c.trainTF * s.training.computeShare)) } : null,
    market: contracts, incidents: [], forecast: null,
    research: { done: s.research, open: RESEARCH.filter((x) => !s.research.includes(x.id) && x.era <= s.era).map((x) => ({ id: x.id, cost: x.cost, affordable: s.researchPoints >= x.cost })) },
    tree: { nodes: TREE.slice(0, 1).map((n) => ({ ...n, state: "owned" as const })), owned: s.tree.owned.length, total: TREE.length, branchesDone: [], respecReady: false },
    features: s.features,
    resets: { release: { open: false, gain: 0, banked: s.resets.weights, count: s.resets.releases }, relaunch: { open: false, gain: 0, banked: s.resets.patents, count: s.resets.relaunches }, paradigm: { open: false, gain: 0, banked: s.resets.insights, count: s.resets.paradigms } },
    choices: [], notes: s.secrets.notes, codex: s.secrets.codex, firstWords: s.model.firstWords,
    layout: {
      scale: "bench", scales: ["bench"],
      plots: PLOTS.map((p) => ({ id: p.id, campus: p.campus, x: p.x, z: p.z, space: p.space, cost: p.price, affordable: s.money >= p.price, owned: s.plots.includes(p.id), open: !p.needs || s.plots.includes(p.needs) })),
      hardware: buildLayoutHardware(s, c.serving.utilisation, c.facility.coolingW > 0 ? c.facility.heatW / c.facility.coolingW : 0),
      fleet: s.fleet, campuses: s.campuses.map((x) => ({ ...x })), power: s.power.sources, cooling: s.cooling.units,
      secrets: { notes: s.secrets.notes, cat: false, hauntedRack: false, rivalCampus: false },
    },
    offline: s.offline.last, settings: s.settings,
    godMode: s.godMode ? { used: s.godMode.used, speed: s.godMode.speed } : { used: false, speed: 1 },
    shippingQueueCount: s.engines?.shippingQueue.length ?? 0,
    roomObjectCount: s.roomLayout?.objects.length ?? 0,
  };
}

export function pulse(s: GameState): Pulse {
  const c = companyNow(s);
  return {
    tick: s.clock.tick, money: s.money, cashPerS: c.serving.dollarsPerS,
    tokens: s.lifetime.tokens, tokensPerS: c.serving.sales.tokensPerS,
    queue: s.market.queue, day: s.clock.days + s.clock.day,
    training: s.training ? { progress: s.training.doneTF / s.training.needTF, loss: s.training.loss.at(-1) ?? trainLoss(0) } : null,
    flow: { bench: s.servers.length ? 1 : 0, fleet: s.fleet.length ? 1 : 0, fibre: 0, model: s.model.deployed ? 1 : 0 },
    benchC: s.servers.find((x) => x.uid === s.benchUid)?.temperature ?? s.cooling.roomC,
    heatShare: c.facility.coolingW > 0 ? c.facility.heatW / c.facility.coolingW : 0,
    surge: null,
  };
}
