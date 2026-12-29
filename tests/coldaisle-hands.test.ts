import { describe, expect, it } from "vitest";
import { act, createState, step, view } from "../src/games/coldaisle/sim";
import { migrateSave, newGameState } from "../src/games/coldaisle/persist/caSave";
import { HARDWARE, PARTS } from "../src/games/coldaisle/data";
import { blockedBy, extrasOf, itemsIn, jobText, jobsOf, looseRuns, nextJob, type JobId } from "../src/games/coldaisle/ui/build";
import { CLEAN_BASE, CLEAN_BEST, linesFor, qualityOf } from "../src/games/coldaisle/ui/CleanByHand";
import { guide } from "../src/games/coldaisle/ui/guide";
import type { GameState, PartDef, SlotKind } from "../src/games/coldaisle/types";

const part = (slot: SlotKind, ok: (p: PartDef) => boolean = () => true) => PARTS.filter((p) => p.era === 1 && p.slot === slot && ok(p)).sort((a, b) => a.price - b.price)[0];
const board = part("board") as Extract<PartDef, { slot: "board" }>;
const wants = (slot: SlotKind) => part(slot, (p) => (p.slot === "processor" ? p.socket === board.socket : p.slot === "memory" ? p.memoryGen === board.memoryGen : true));

/** Does what the bench asks for, the way BenchDesk sends it. */
function doJob(s: GameState): JobId {
  const job = nextJob(view(s))!, uid = s.benchUid!, server = () => view(s).bench!.server;
  const ok = (a: Parameters<typeof act>[1]) => expect(act(s, a).result, JSON.stringify(a)).toEqual({ ok: true });
  if (job.id === "paste") ok({ type: "paste", serverUid: uid, quality: 1 });
  else if (job.id === "plugs") ok({ type: "cable", serverUid: uid, run: looseRuns(server())[0], plugged: true, route: "tidy" });
  else if (job.id === "lid") ok({ type: "closeCase", serverUid: uid, closed: !server().closed });
  else if (job.id === "system") ok({ type: "installSystem", serverUid: uid });
  else if (job.id === "power") ok({ type: "power", serverUid: uid, on: true });
  else {
    ok({ type: "buyPart", partId: wants(job.id).id });
    ok({ type: "fitPart", serverUid: uid, partUid: s.inventory[s.inventory.length - 1].uid });
  }
  return job.id;
}

describe("Cold Aisle: building by hand", () => {
  it("leads from an empty bench to a running server, one job at a time", () => {
    const s = createState(3);
    s.money = 1000;
    act(s, { type: "newServer" });
    const done: JobId[] = [];
    for (let i = 0; i < 40 && nextJob(view(s)); i++) { expect(jobText(nextJob(view(s))!, view(s))).toMatch(/\.$/); done.push(doJob(s)); }
    expect(done).toEqual(["chassis", "board", "processor", "paste", "cooler", "memory", "drive", "psu", "cable", "plugs", "plugs", "plugs", "plugs", "plugs", "lid", "system", "power"]);
    expect(s.servers[0].powered).toBe(true);
    // Paste over the whole lid is the perfect one, and it started at the first try.
    expect(s.feats.count.perfectPastes).toBe(1);
    expect(s.feats.count.firstTryBoots).toBe(1);
  });

  it("asks for the stick, the lid and the button at the old computer", () => {
    const s = newGameState(3);
    const jobs = () => nextJob(view(s))?.id;
    expect(jobs()).toBe("memory");
    act(s, { type: "fitPart", serverUid: s.benchUid!, partUid: s.inventory[0].uid });
    expect(jobs()).toBe("lid"); doJob(s);
    expect(jobs()).toBe("power"); doJob(s);
    expect(jobs()).toBeUndefined();
  });

  it("asks to open the lid again when something is missing behind it", () => {
    const s = newGameState(3);
    act(s, { type: "closeCase", serverUid: s.benchUid!, closed: true });
    expect(nextJob(view(s))).toMatchObject({ id: "lid", name: "Open it" });
    expect(new Set(jobsOf(view(s)).map((j) => j.id)).size).toBe(jobsOf(view(s)).length);
    doJob(s);
    expect(nextJob(view(s))!.id).toBe("memory");
  });

  it("offers a card and more memory, wants a cable for the card, and keeps the board in while something sits on it", () => {
    const s = newGameState(3), uid = s.benchUid!;
    act(s, { type: "fitPart", serverUid: uid, partUid: s.inventory[0].uid });
    expect(extrasOf(view(s))).toEqual(expect.arrayContaining(["accelerator", "network"]));
    s.money = 1000;
    act(s, { type: "buyPart", partId: wants("accelerator").id });
    act(s, { type: "fitPart", serverUid: uid, partUid: s.inventory[s.inventory.length - 1].uid });
    expect(looseRuns(view(s).bench!.server)).toEqual(["acceleratorPower"]);
    expect(itemsIn(view(s).bench!.server, "accelerator")[0]).not.toBeNull();
    expect(blockedBy(view(s).bench!.server, "board")).toBeTruthy();
    expect(blockedBy(view(s).bench!.server, "memory")).toBeNull();
  });
});

describe("Cold Aisle: what is bought comes in a crate", () => {
  const kind = HARDWARE.find((h) => h.era === 1)!;
  it("takes the money and the floor at once, and works when it is unpacked", () => {
    const s = createState(4), other = createState(4);
    s.money = other.money = 10_000;
    const before = view(s).rates.computeTF, space = view(s).limits.space.used;
    for (const x of [s, other]) for (let i = 0; i < 3; i++) act(x, { type: "buyHardware", hardwareId: kind.id, amount: 1, deliver: x === s });
    expect(s.money).toBeCloseTo(other.money, 9);
    expect(view(s).crates).toMatchObject([{ what: "hardware", id: kind.id, count: 3 }]);
    expect(view(s).rates.computeTF).toBeCloseTo(before, 9);
    expect(view(s).limits.space.used).toBeCloseTo(space + 3 * kind.space, 9);
    expect(guide(view(s))!.tab).toBe("crates");
    expect(act(s, { type: "unpack", uid: s.crates![0].uid }).events).toEqual([{ type: "unpacked", what: "hardware", id: kind.id, count: 3 }]);
    expect(view(s).crates).toEqual([]);
    expect(s.hardware).toEqual(other.hardware);
    expect(view(s).rates.computeTF).toBeCloseTo(view(other).rates.computeTF, 9);
  });

  it("does the same for a fan and a circuit, and the next one costs what it should", () => {
    const s = createState(4), other = createState(4);
    s.money = other.money = 1000;
    for (const x of [s, other]) for (let i = 0; i < 2; i++) {
      act(x, { type: "buildCooling", kind: "fan", campus: "home", amount: 1, deliver: x === s });
      act(x, { type: "buildPower", kind: "circuit", amount: 1, deliver: x === s });
    }
    expect(s.money).toBeCloseTo(other.money, 9);
    expect(s.cooling.units.fan ?? 0).toBe(0);
    for (const c of [...s.crates!]) act(s, { type: "unpack", uid: c.uid });
    expect(s.cooling.units).toEqual(other.cooling.units);
    expect(s.power.sources).toEqual(other.power.sources);
    expect(act(s, { type: "unpack", uid: 999 }).result).toEqual({ ok: false, reason: "unknown" });
  });

  it("keeps a crate in the save, and an older save has none", () => {
    const s = createState(4);
    s.money = 100;
    act(s, { type: "buyHardware", hardwareId: kind.id, amount: 1, deliver: true });
    const back = migrateSave(JSON.parse(JSON.stringify(s)));
    expect(back.ok && back.record.state.crates).toEqual(s.crates);
    const old = migrateSave(JSON.parse(JSON.stringify(createState(4))));
    expect(old.ok && view(old.record.state).crates).toEqual([]);
    if (old.ok) for (let i = 0; i < 10; i++) step(old.record.state);
  });
});

describe("Cold Aisle: cleaning text by hand", () => {
  it("shows the same eight lines for the same text, with junk and with good lines", () => {
    for (let seed = 1; seed < 60; seed++) {
      const lines = linesFor(seed), junk = lines.filter((l) => l.junk).length;
      expect(lines).toEqual(linesFor(seed));
      expect(lines).toHaveLength(8);
      expect(new Set(lines.map((l) => l.text)).size).toBe(8);
      expect(junk).toBeGreaterThanOrEqual(3);
      expect(junk).toBeLessThanOrEqual(5);
    }
  });
  it("rewards a good eye and never ends below what trains well enough", () => {
    const lines = linesFor(5), junk = new Set(lines.flatMap((l, i) => (l.junk ? [i] : [])));
    expect(qualityOf(lines, junk)).toBeCloseTo(CLEAN_BEST, 9);
    expect(qualityOf(lines, new Set(lines.keys()))).toBeGreaterThanOrEqual(CLEAN_BASE);
    expect(qualityOf(lines, new Set())).toBe(CLEAN_BASE);
    expect(qualityOf(lines, new Set([...junk].slice(1)))).toBeLessThan(CLEAN_BEST);
  });
});
