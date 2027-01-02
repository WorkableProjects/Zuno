/**
 * All ten eras of Cold Aisle. Thresholds and step schedules come straight from economy/eras.ts.
 */
import { ERA_IDS, ERA_NAMES, GATE_II, GATE_PM, STEP_AUTOMATION, STEP_OPENS } from "../economy/eras";
import type { EraDef, ScaleId, StepId } from "../types";

const STEP_IDS = Object.keys(STEP_OPENS) as StepId[];

const ERA_META: readonly { readonly aiIdea: string; readonly mechanic: string; readonly scale: ScaleId }[] = [
  { aiIdea: "Letter prediction", mechanic: "Hand-build one machine and sell guesses.", scale: "bench" },
  { aiIdea: "Small word model", mechanic: "Gather text, train, deploy and take contracts.", scale: "bench" },
  { aiIdea: "Chat model", mechanic: "Rack servers, watch power and keep queues moving.", scale: "rack" },
  { aiIdea: "Coding and file help", mechanic: "Tune behavior, clean data and handle outages.", scale: "aisle" },
  { aiIdea: "Images and math", mechanic: "Scale halls, compress models and sign big clients.", scale: "hall" },
  { aiIdea: "Audio and video", mechanic: "Automate routine work and link campuses.", scale: "hall" },
  { aiIdea: "Step-by-step reasoning", mechanic: "Liquid cooling, heat reuse and web lookup.", scale: "campus" },
  { aiIdea: "Tools and helpers", mechanic: "Own power plants and schedule fleets.", scale: "region" },
  { aiIdea: "World and body control", mechanic: "Run global sites under one control room.", scale: "world" },
  { aiIdea: "General intelligence", mechanic: "Move compute to orbit, moon and sun ring.", scale: "orbit" },
];

export const ERAS: readonly EraDef[] = ERA_IDS.map((id) => ({
  id,
  name: ERA_NAMES[id - 1],
  pM: GATE_PM[id - 1],
  ii: GATE_II[id - 1],
  aiIdea: ERA_META[id - 1].aiIdea,
  mechanic: ERA_META[id - 1].mechanic,
  unlocksSteps: STEP_IDS.filter((step) => STEP_OPENS[step] === id),
  automatesSteps: STEP_IDS.filter((step) => STEP_AUTOMATION[step] === id),
  scale: ERA_META[id - 1].scale,
  effects: [],
}));
