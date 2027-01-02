import { describe, expect, it } from "vitest";
import { act, createState, offline, pulse, step, view } from "../src/games/coldaisle/sim";
import type { Action, SimEvent } from "../src/games/coldaisle/sim/api";
import type { GameState, PartDef, SlotKind } from "../src/games/coldaisle/types";
import { HARDWARE, HARDWARE_BY_ID, PARTS, PART_BY_ID, PLOTS, SKILLS } from "../src/games/coldaisle/data";
import { dataNeedTB } from "../src/games/coldaisle/economy/eras";
import { trainGB } from "../src/games/coldaisle/economy/size";
import { caEarned } from "../src/games/coldaisle/trophies";

/** Release 0.1, played the way a player does: only actions and time, never a hand in the state. */
class Player {
  readonly s: GameState;
  readonly events: SimEvent[] = [];
  constructor(seed: number) { this.s = createState(seed); }
  try(a: Action) { const r = act(this.s, a); this.events.push(...r.events); return r.result; }
  do(a: Action) { const r = this.try(a); expect(r, JSON.stringify(a)).toEqual({ ok: true }); }
  wait(seconds: number) { for (let i = 0; i < Math.round(seconds * 10); i++) this.events.push(...step(this.s)); }
  /** Five presses a second at most. */
  earn(dollars: number) {
    for (let i = 0; this.s.money < dollars && i < 20_000; i++) { this.do({ type: this.s.model.deployed ? "serve" : "predict" }); this.wait(0.2); }
    expect(this.s.money).toBeGreaterThanOrEqual(dollars);
  }
  buy(def: PartDef) {
    this.earn(def.price);
    this.do({ type: "buyPart", partId: def.id });
    return this.s.inventory[this.s.inventory.length - 1].uid;
  }
  gather(needTB: number) {
    this.do({ type: "gatherData", kind: "text", source: "crawl", amountTB: needTB });
    const uid = this.s.datasets[this.s.datasets.length - 1].uid;
    expect(this.s.datasets[this.s.datasets.length - 1].job).not.toBeNull();
    for (let i = 0; i < 3600 && this.s.datasets.some((d) => d.uid === uid && d.job); i++) this.wait(1);
    expect(this.s.datasets.find((d) => d.uid === uid)?.job).toBeNull();
    return uid;
  }
}

const cheapest = (slot: SlotKind, ok: (p: PartDef) => boolean = () => true) =>
  PARTS.filter((p) => p.era === 1 && p.slot === slot && ok(p)).sort((a, b) => a.price - b.price)[0];
const board = cheapest("board") as Extract<PartDef, { slot: "board" }>;
const build = [
  cheapest("chassis"), board,
  cheapest("processor", (p) => p.slot === "processor" && p.socket === board.socket),
  cheapest("cooler"),
  cheapest("memory", (p) => p.slot === "memory" && p.memoryGen === board.memoryGen),
  cheapest("drive"),
  PARTS.filter((p) => p.era === 1 && p.slot === "psu").sort((a, b) => b.price - a.price)[0],
  cheapest("cable"), cheapest("network"),
];

function bootFirstServer(p: Player) {
  p.do({ type: "newServer" });
  const uid = p.s.benchUid!;
  for (const def of build) p.do({ type: "fitPart", serverUid: uid, partUid: p.buy(def) });
  p.do({ type: "paste", serverUid: uid, quality: 0.9 });
  expect(p.try({ type: "power", serverUid: uid, on: true }).ok).toBe(false);
  expect(view(p.s).bench!.problems).toContain("caseOpen");
  for (const run of Object.keys(p.s.servers[0].cables) as (keyof typeof p.s.servers[0]["cables"])[]) {
    p.try({ type: "cable", serverUid: uid, run, plugged: true, route: "tidy" });
  }
  p.do({ type: "closeCase", serverUid: uid, closed: true });
  p.do({ type: "installSystem", serverUid: uid });
  expect(view(p.s).bench!.problems).toEqual([]);
  const before = view(p.s).rates.computeTF;
  p.do({ type: "power", serverUid: uid, on: true });
  expect(view(p.s).rates.computeTF).toBeGreaterThan(before);
  return uid;
}

/** A second of play: one request or one guess, a fan or a circuit when it gets tight, and the best machine there is money for. */
function work(p: Player) {
  p.do({ type: p.s.model.deployed ? "serve" : "predict" });
  p.wait(1);
  const v = view(p.s), l = v.limits;
  if (l.cooling.share > 0.85) { p.try({ type: "buildCooling", kind: "fan", campus: "home", amount: 1 }); return; }
  if (l.power.share > 0.85) { p.try({ type: "buildPower", kind: "circuit", amount: 1 }); return; }
  // More compute does not sell a model that is not clever enough: then it is memory that is needed, for a bigger one.
  const gain = (h: (typeof v.hardware)[number]) => (v.tightest === "intelligence" ? HARDWARE_BY_ID.get(h.id)!.memoryGB : h.outputPerS) / h.buy["1"].cost;
  const row = v.hardware.filter((h) => h.unlocked && h.buy["1"].affordable).sort((a, b) => gain(b) - gain(a))[0];
  if (row) p.do({ type: "buyHardware", hardwareId: row.id, amount: 1 });
  // The floor is full: the next piece of it.
  const plot = v.layout.plots.find((x) => !x.owned && x.open);
  if (l.space.cap - l.space.used < 3 && plot?.affordable) p.do({ type: "buyPlot", plotId: plot.id });
}

/** A second server by hand, with a card in it: about a minute's work, and the cheapest memory there is. */
function anotherServer(p: Player) {
  p.do({ type: "newServer" });
  const uid = p.s.benchUid!;
  for (const def of [...build, cheapest("accelerator")]) p.do({ type: "fitPart", serverUid: uid, partUid: p.buy(def) });
  p.do({ type: "paste", serverUid: uid, quality: 0.8 });
  for (const run of Object.keys(p.s.servers[0].cables) as (keyof typeof p.s.servers[0]["cables"])[]) p.try({ type: "cable", serverUid: uid, run, plugged: true, route: "loose" });
  p.do({ type: "closeCase", serverUid: uid, closed: true });
  p.do({ type: "installSystem", serverUid: uid });
  p.do({ type: "power", serverUid: uid, on: true });
  p.wait(60);
}
const serverCost = [...build, cheapest("accelerator")].reduce((n, d) => n + d.price, 0);

/** Grow until a model of this size fits, then gather, design, train, stop in time and deploy. */
function trainModel(p: Player, pM: number) {
  const fits = () => { const l = view(p.s).limits; return l.memory.cap >= trainGB(pM) && l.storage.cap > dataNeedTB(pM) * 1.2; };
  for (let i = 0; i < 3_600 && !fits(); i++) {
    const l = view(p.s).limits;
    if (l.memory.cap < trainGB(pM) && p.s.money > serverCost && l.space.cap - l.space.used >= 1) anotherServer(p);
    else work(p);
  }
  expect(fits()).toBe(true);
  const uid = p.gather(dataNeedTB(pM) * 1.1);
  p.do({ type: "cleanData", uid, quality: 0.7 });
  for (let i = 0; i < 1_800 && p.s.datasets.some((d) => d.uid === uid && d.job); i++) work(p);
  p.do({ type: "designModel", pM, skills: [] });
  p.do({ type: "startTraining", datasetUids: [uid], computeShare: 0.5 });
  for (let i = 0; i < 3_600 && p.s.training && view(p.s).training!.progress < 0.98; i++) work(p);
  if (p.s.training) p.do({ type: "stopTraining" });
  p.do({ type: "deploy" });
  p.wait(1);
}

/** The first model is too small for the customer: a bigger one has to learn first. */
function firstContract(p: Player) {
  expect(view(p.s).market.offers[0].qualified).toBe(false);
  expect(p.try({ type: "acceptContract", uid: view(p.s).market.offers[0].uid })).toEqual({ ok: false, reason: "intelligence" });
  p.do({ type: "deploy" });
  trainModel(p, 0.2);
  expect(view(p.s).market.offers[0].qualified).toBe(true);
  p.do({ type: "acceptContract", uid: view(p.s).market.offers[0].uid });
  const due = view(p.s).market.active[0];
  const before = p.s.money;
  for (let i = 0; i < 2_000 && p.s.lifetime.contractsDone === 0; i++) { p.do({ type: "serve" }); p.wait(0.2); }
  expect(p.s.lifetime.contractsDone).toBe(1);
  expect(p.s.money - before).toBeGreaterThanOrEqual(due.pay);
}

const reachGarage = (p: Player) => { trainModel(p, 0.5); trainModel(p, 1); };

// An hour of play is 36,000 steps: a busy machine needs more than the usual five seconds for it.
describe("Cold Aisle 0.1, from an empty desk to the Garage", { timeout: 60_000 }, () => {
  it("starts with nothing earned", () => {
    const s = createState(5);
    const facts = {
      partIds: PARTS.map((p) => p.id), plotIds: PLOTS.map((p) => p.id), skills: SKILLS.map((x) => x.id), continents: 6,
      eraOneHardware: HARDWARE.filter((h) => h.era === 1).map((h) => h.id),
    };
    expect(caEarned(s, facts)).toEqual([]);
  });

  it("refuses a part that does not fit, and says why", () => {
    const wrong = PARTS.find((p) => p.era <= 2 && p.slot === "processor" && p.socket !== board.socket)!;
    const s = createState(5);
    act(s, { type: "newServer" });
    for (const def of [board, wrong]) {
      s.inventory.push({ uid: s.nextUid++, partId: def.id, wear: 0, used: false, locked: false, fake: false, ransomware: false, burned: false });
    }
    const [b, w] = s.inventory;
    expect(act(s, { type: "fitPart", serverUid: s.benchUid!, partUid: b.uid }).result.ok).toBe(true);
    expect(act(s, { type: "fitPart", serverUid: s.benchUid!, partUid: w.uid }).result).toEqual({ ok: false, reason: "socket" });
    expect(s.inventory.map((i) => i.uid)).toContain(w.uid);
    expect(view(s).bench!.fitting).not.toContain(w.uid);
  });

  it.each([1, 2, 3])("plays from a new game to era 2 within an hour, seed %i", (seed) => {
    const p = new Player(seed);
    bootFirstServer(p);
    firstContract(p);
    reachGarage(p);
    expect(p.s.era).toBe(2);
    expect(p.events).toContainEqual({ type: "era", era: 2 });
    expect(p.s.clock.playedS, "seconds to era 2").toBeLessThan(3_600);
    expect(view(p.s).market.offers.length).toBeGreaterThan(0);
  });

  it("pays for the time away within 5 percent of 80 percent of playing", () => {
    const p = new Player(2);
    bootFirstServer(p);
    firstContract(p);
    const away = structuredClone(p.s), here = structuredClone(p.s);
    const start = p.s.money;
    for (let i = 0; i < 36_000; i++) step(here);
    const report = offline(away, 3_600);
    const share = (away.money - start) / (here.money - start);
    expect(share).toBeGreaterThan(0.76);
    expect(share).toBeLessThan(0.84);
    expect(report.money).toBeCloseTo(away.money - start, 4);
    expect(away.clock.playedS - p.s.clock.playedS).toBeCloseTo(3_600, 0);
  });

  it("finishes training and gathering while away, as the open game does", () => {
    const p = new Player(2);
    bootFirstServer(p);
    p.do({ type: "gatherData", kind: "text", source: "crawl", amountTB: dataNeedTB(p.s.model.pM) * 1.1 });
    offline(p.s, 3_600);
    const set = p.s.datasets[0];
    expect(set.job).toBeNull();
    p.do({ type: "startTraining", datasetUids: [set.uid], computeShare: 0.5 });
    offline(p.s, 8 * 3_600);
    expect(p.s.training).toBeNull();
    expect(p.s.model.dataQuality).toBeGreaterThan(0);
  });

  it("shows only what the simulation says", () => {
    const p = new Player(3);
    const uid = bootFirstServer(p);
    firstContract(p);
    const v = view(p.s);
    // The bench shows this server, the rates the whole company with the old computer in it.
    expect(v.bench!.server.uid).toBe(uid);
    expect(v.bench!.computeTF).toBeLessThan(v.rates.computeTF);
    expect(v.bench!.supplyW).toBe((PART_BY_ID.get(p.s.servers[0].slots.psu!.partId) as { capacityW: number }).capacityW);
    for (const l of Object.values(v.limits)) {
      expect(Number.isFinite(l.used) && Number.isFinite(l.cap) && Number.isFinite(l.share), l.id).toBe(true);
    }
    expect(v.limits[v.tightest].share).toBe(Math.max(...Object.values(v.limits).map((l) => l.share)));
    expect(v.limits.data.cap).toBeCloseTo(p.s.datasets.reduce((n, d) => n + d.amountTB, 0), 12);
    expect(v.limits.space.used).toBeGreaterThan(0);
    // The rate on screen is the rate that is paid.
    const before = p.s.money, rate = v.rates.cashPerS;
    p.wait(10);
    expect((p.s.money - before) / 10).toBeCloseTo(rate, 1);
    expect(pulse(p.s).cashPerS).toBeCloseTo(view(p.s).rates.cashPerS, 6);
    // Looking changes nothing.
    const json = JSON.stringify(p.s);
    view(p.s); pulse(p.s);
    expect(JSON.stringify(p.s)).toBe(json);
  });

  it("prices data that is paid for", () => {
    const p = new Player(4);
    bootFirstServer(p);
    firstContract(p);
    const paid = (["crawl", "license", "buy", "make", "users"] as const)
      .filter((source) => { const s = structuredClone(p.s); s.money = 1e6; act(s, { type: "gatherData", kind: "text", source, amountTB: 1e-6 }); return s.money < 1e6; });
    expect(paid).toEqual(["license", "buy"]);
  });

  it("comes back the same from a save in the middle", () => {
    const p = new Player(6);
    bootFirstServer(p);
    const uid = p.gather(1e-6);
    p.do({ type: "cleanData", uid, quality: 0.9 });
    const saved = JSON.parse(JSON.stringify(p.s)) as GameState;
    // In a page that was reloaded, nothing outside the state is left.
    for (let i = 0; i < 6_000; i++) { step(p.s); }
    for (let i = 0; i < 6_000; i++) { step(saved); }
    expect(saved.datasets).toEqual(p.s.datasets);
  });
});
