/**
 * Central export of all Cold Aisle data tables and lookup maps.
 */
import { CODEX } from "./codex";
import { CHOICES } from "./choices";
import { CONTRACTS, FIRST_CUSTOMER } from "./contracts";
import { ERAS } from "./eras";
import { HARDWARE } from "./hardware";
import { INCIDENTS } from "./incidents";
import { NOTES } from "./notes";
import { PARTS } from "./parts";
import { CAMPUSES, PLOTS } from "./plots";
import { RESEARCH } from "./research";
import { SKILLS } from "./skills";
import { TREE } from "./tree";
import type {
  ContractTemplate, ContractTemplateId, HardwareDef, HardwareId, NodeId, PartDef, PartId,
  PlotDef, PlotId, ResearchDef, ResearchId, SkillDef, SkillId, TreeNodeDef,
} from "../types";

export {
  PARTS,
  HARDWARE,
  ERAS,
  SKILLS,
  CONTRACTS,
  FIRST_CUSTOMER,
  PLOTS,
  CAMPUSES,
  RESEARCH,
  INCIDENTS,
  CHOICES,
  TREE,
  CODEX,
  NOTES,
};

export const PART_BY_ID: ReadonlyMap<PartId, PartDef> = new Map(PARTS.map((p) => [p.id, p]));
export const HARDWARE_BY_ID: ReadonlyMap<HardwareId, HardwareDef> = new Map(HARDWARE.map((h) => [h.id, h]));
export const CONTRACT_BY_ID: ReadonlyMap<ContractTemplateId, ContractTemplate> = new Map(CONTRACTS.map((c) => [c.id, c]));
export const PLOT_BY_ID: ReadonlyMap<PlotId, PlotDef> = new Map(PLOTS.map((p) => [p.id, p]));
export const NODE_BY_ID: ReadonlyMap<NodeId, TreeNodeDef> = new Map(TREE.map((n) => [n.id, n]));
export const RESEARCH_BY_ID: ReadonlyMap<ResearchId, ResearchDef> = new Map(RESEARCH.map((r) => [r.id, r]));
export const SKILL_BY_ID: ReadonlyMap<SkillId, SkillDef> = new Map(SKILLS.map((s) => [s.id, s]));
