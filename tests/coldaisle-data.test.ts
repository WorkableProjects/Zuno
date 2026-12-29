import { describe, expect, it } from "vitest";
import {
  CAMPUSES,
  CHOICES,
  CODEX,
  CONTRACTS,
  CONTRACT_BY_ID,
  ERAS,
  FIRST_CUSTOMER,
  HARDWARE,
  HARDWARE_BY_ID,
  INCIDENTS,
  NODE_BY_ID,
  NOTES,
  PARTS,
  PART_BY_ID,
  PLOTS,
  PLOT_BY_ID,
  RESEARCH,
  RESEARCH_BY_ID,
  SKILLS,
  SKILL_BY_ID,
  TREE,
} from "../src/games/coldaisle/data";
import { rowCost } from "../src/games/coldaisle/economy/eras";
import { serverPrice, serverStats, type ServerParts } from "../src/games/coldaisle/economy/server";
import type {
  AcceleratorPart,
  BoardPart,
  CablePart,
  ChassisPart,
  CoolerPart,
  DrivePart,
  EraId,
  MemoryPart,
  NetworkPart,
  PartDef,
  ProcessorPart,
  PsuPart,
  SlotKind,
} from "../src/games/coldaisle/types";

const SLOTS: readonly SlotKind[] = [
  "chassis", "board", "processor", "cooler", "memory", "accelerator", "drive", "psu", "network", "cable",
];

const expectPlainText = (text: string, where: string): void => {
  expect(text, where).not.toContain("\u2014");
  expect(text, where).not.toContain("\u2013");
  expect(text, where).not.toContain("\u2026");
  expect(text, where).not.toMatch(/\p{Extended_Pictographic}/u);
  expect(text, where).not.toMatch(/\p{Regional_Indicator}/u);
};

function findBySlot<T extends PartDef>(slot: T["slot"], era: EraId, idPrefix: string): T {
  const part = PARTS.find((p): p is T => p.slot === slot && p.era === era && p.id.endsWith(idPrefix));
  if (!part) throw new Error(`Missing ${slot} era ${era} ending with ${idPrefix}`);
  return part;
}

describe("Cold Aisle data tables (R01a)", () => {
  it("exports all tables and lookup maps with matching sizes", () => {
    expect(PARTS.length).toBeGreaterThanOrEqual(40);
    expect(PART_BY_ID.size).toBe(PARTS.length);
    expect(HARDWARE).toHaveLength(8);
    expect(HARDWARE_BY_ID.size).toBe(HARDWARE.length);
    expect(ERAS).toHaveLength(10);
    expect(SKILLS).toHaveLength(22);
    expect(SKILL_BY_ID.size).toBe(SKILLS.length);
    expect(CONTRACTS.length).toBeGreaterThanOrEqual(8);
    expect(CONTRACT_BY_ID.size).toBe(CONTRACTS.length);
    expect(CAMPUSES.length).toBeGreaterThanOrEqual(1);
    expect(PLOTS.length).toBeGreaterThanOrEqual(7);
    expect(PLOT_BY_ID.size).toBe(PLOTS.length);
    expect(RESEARCH.length).toBe(8);
    expect(RESEARCH_BY_ID.size).toBe(RESEARCH.length);
    expect(TREE).toHaveLength(1);
    expect(TREE[0].id).toBe("start");
    expect(NODE_BY_ID.size).toBe(1);
    expect(INCIDENTS).toEqual([]);
    expect(CHOICES).toEqual([]);
    expect(CODEX.length).toBeGreaterThanOrEqual(40);
    expect(NOTES).toHaveLength(7);
  });

  it("has unique ids across each table and unique flavour lines", () => {
    const checkUnique = (ids: readonly string[], label: string) => {
      expect(new Set(ids).size, label).toBe(ids.length);
    };
    checkUnique(PARTS.map((p) => p.id), "PARTS ids");
    checkUnique(HARDWARE.map((h) => h.id), "HARDWARE ids");
    checkUnique(ERAS.map((e) => String(e.id)), "ERAS ids");
    checkUnique(SKILLS.map((s) => s.id), "SKILLS ids");
    checkUnique(CONTRACTS.map((c) => c.id), "CONTRACTS ids");
    checkUnique(CAMPUSES.map((c) => c.id), "CAMPUSES ids");
    checkUnique(PLOTS.map((p) => p.id), "PLOTS ids");
    checkUnique(RESEARCH.map((r) => r.id), "RESEARCH ids");
    checkUnique(TREE.map((t) => t.id), "TREE ids");

    const flavours = [...PARTS.map((p) => p.flavour), ...HARDWARE.map((h) => h.flavour)];
    checkUnique(flavours, "flavour lines");
  });

  it("provides at least two choices per slot in eras 1 and 2 plus incompatible parts", () => {
    for (const era of [1, 2] as const) {
      for (const slot of SLOTS) {
        const list = PARTS.filter((p) => p.era === era && p.slot === slot);
        expect(list.length, `era ${era} slot ${slot}`).toBeGreaterThanOrEqual(2);
      }
    }
    const era1Board = findBySlot<BoardPart>("board", 1, "std");
    const wrongCpu = PARTS.find(
      (p): p is ProcessorPart => p.slot === "processor" && p.era === 1 && p.socket !== era1Board.socket,
    );
    const wrongMem = PARTS.find(
      (p): p is MemoryPart => p.slot === "memory" && p.era === 1 && p.memoryGen !== era1Board.memoryGen,
    );
    expect(wrongCpu, "wrong socket cpu in era 1").toBeDefined();
    expect(wrongMem, "wrong memory gen stick in era 1").toBeDefined();
  });

  it("has bootable, affordable standard servers in era 1 and era 2", () => {
    for (const era of [1, 2] as const) {
      const chassis = findBySlot<ChassisPart>("chassis", era, "std");
      const board = findBySlot<BoardPart>("board", era, "std");
      const processor = findBySlot<ProcessorPart>("processor", era, "std");
      const cooler = findBySlot<CoolerPart>("cooler", era, "std");
      const memory = findBySlot<MemoryPart>("memory", era, "std");
      const accelerator = findBySlot<AcceleratorPart>("accelerator", era, "std");
      const drive = findBySlot<DrivePart>("drive", era, "std");
      const psu = findBySlot<PsuPart>("psu", era, "std");
      const network = findBySlot<NetworkPart>("network", era, "std");
      const cable = findBySlot<CablePart>("cable", era, "std");

      expect(processor.socket).toBe(board.socket);
      expect(memory.memoryGen).toBe(board.memoryGen);
      expect(chassis.acceleratorBays).toBeGreaterThanOrEqual(1);
      expect(chassis.driveBays).toBeGreaterThanOrEqual(1);
      expect(board.memorySlots).toBeGreaterThanOrEqual(2);
      expect(board.acceleratorSlots).toBeGreaterThanOrEqual(1);
      expect(board.driveSlots).toBeGreaterThanOrEqual(2);

      const parts: ServerParts = {
        chassis,
        board,
        processor,
        cooler,
        psu,
        cable,
        network,
        memory: [memory, memory],
        accelerator: [accelerator],
        drive: [drive, drive],
      };
      const stats = serverStats(parts, 1, 1);
      expect(stats.drawW, `era ${era} draw <= psu`).toBeLessThanOrEqual(psu.capacityW);
      expect(stats.computeTF, `era ${era} compute > 0`).toBeGreaterThan(0);
      expect(stats.celsius, `era ${era} temp below throttle`).toBeLessThan(85);

      const totalCost =
        chassis.price + board.price + processor.price + cooler.price + psu.price +
        cable.price + network.price + memory.price * 2 + accelerator.price + drive.price * 2;
      const tier = era;
      // Within 5% of the economy's serverPrice budget for its tier
      expect(totalCost, `era ${era} server cost`).toBeLessThanOrEqual(serverPrice(tier) * 1.05);
      expect(totalCost, `era ${era} server cost positive`).toBeGreaterThan(rowCost((era - 1) * 4 + 1));
    }
  });

  it("resolves every reference in plots, research, contracts and skills", () => {
    const campusIds = new Set(CAMPUSES.map((c) => c.id));
    for (const plot of PLOTS) {
      expect(campusIds.has(plot.campus), plot.id).toBe(true);
      if (plot.needs !== null) expect(PLOT_BY_ID.has(plot.needs), `${plot.id} needs ${plot.needs}`).toBe(true);
    }
    for (const res of RESEARCH) {
      for (const need of res.needs) expect(RESEARCH_BY_ID.has(need), `${res.id} needs ${need}`).toBe(true);
    }
    for (const c of [FIRST_CUSTOMER, ...CONTRACTS]) {
      for (const req of c.skills) {
        expect(SKILL_BY_ID.has(req.skill), `${c.id} skill ${req.skill}`).toBe(true);
      }
      expect(c.era === 1 || c.era === 2, c.id).toBe(true);
      expect(c.skills.length, c.id).toBe(0);
    }
    for (const s of SKILLS) {
      expect(s.levels).toHaveLength(5);
      for (const lv of s.levels) {
        if (lv.partId) expect(PART_BY_ID.has(lv.partId), `${s.id} part ${lv.partId}`).toBe(true);
      }
    }
  });

  it("contains no em dashes, en dashes, ellipses, emojis or real brands in text", () => {
    const allTexts: [string, string][] = [];
    for (const p of PARTS) allTexts.push([p.name, p.id], [p.brand, p.id], [p.flavour, p.id]);
    for (const h of HARDWARE) allTexts.push([h.name, h.id], [h.flavour, h.id]);
    for (const e of ERAS) allTexts.push([e.name, `era-${e.id}`], [e.aiIdea, `era-${e.id}`], [e.mechanic, `era-${e.id}`]);
    for (const s of SKILLS) allTexts.push([s.name, s.id]);
    allTexts.push([FIRST_CUSTOMER.client, FIRST_CUSTOMER.id], [FIRST_CUSTOMER.text, FIRST_CUSTOMER.id]);
    for (const c of CONTRACTS) allTexts.push([c.client, c.id], [c.text, c.id]);
    for (const c of CAMPUSES) allTexts.push([c.name, c.id]);
    for (const r of RESEARCH) allTexts.push([r.name, r.id], [r.text, r.id]);
    for (const t of TREE) allTexts.push([t.name, t.id], [t.text, t.id]);

    const banned = ["nvidia", "google", "microsoft", "apple", "amazon", "openai", "intel", "amd", "meta", "chatgpt", "gpt", "linux", "windows"];
    for (const [text, where] of allTexts) {
      expectPlainText(text, where);
      const lower = text.toLowerCase();
      for (const word of banned) {
        expect(lower, `${word} in ${where}`).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
  });
});
