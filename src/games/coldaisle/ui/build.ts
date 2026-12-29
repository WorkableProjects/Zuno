/**
 * A server is built by hand, one job at a time. This says which job is next, from what the view shows. It decides nothing: the sim does.
 * Later eras add helpers that do a job; the list of jobs stays the same.
 */
import { PART_BY_ID } from "../data";
import type { View } from "../sim/api";
import type { CableRunId, PartItem, SlotKind } from "../types";
import type { BenchSpot } from "../field3d/api";
import { benchProblem } from "./guide";

export type JobId = SlotKind | "paste" | "plugs" | "lid" | "system" | "power";
export interface Job {
  id: JobId;
  name: string;
  done: boolean;
  /** Where the hands are needed. */
  spot: BenchSpot;
}
const PARTS_IN_ORDER: readonly { id: SlotKind | "paste"; name: string }[] = [
  { id: "chassis", name: "Case" }, { id: "board", name: "Motherboard" }, { id: "processor", name: "Processor" }, { id: "paste", name: "Paste" },
  { id: "cooler", name: "Cooler" }, { id: "memory", name: "Memory" }, { id: "drive", name: "Drive" }, { id: "psu", name: "Power supply" }, { id: "cable", name: "Cable kit" },
];
export const SLOT_NAMES: Record<SlotKind, string> = {
  chassis: "Case", board: "Motherboard", processor: "Processor", cooler: "Cooler", memory: "Memory", drive: "Drive", psu: "Power supply", cable: "Cable kit",
  network: "Network card", accelerator: "Compute card",
};
export const RUN_NAMES: Record<CableRunId, string> = {
  boardPower: "Board power, white", cpuPower: "Processor power, copper", acceleratorPower: "Card power, green", drivePower: "Drive power, yellow",
  driveData: "Drive data, blue", frontPanel: "Front panel, grey", network: "Network, light blue",
};

type Server = NonNullable<View["bench"]>["server"];
export const itemsIn = (s: Server, slot: SlotKind): (PartItem | null)[] => { const held = s.slots[slot]; return Array.isArray(held) ? held : [held]; };
export const looseRuns = (s: Server): CableRunId[] => (Object.keys(s.cables) as CableRunId[]).filter((r) => !s.cables[r].plugged
  && (r !== "acceleratorPower" || s.slots.accelerator.some(Boolean)) && (r !== "network" || !!s.slots.network));

/** Every job of the server on the bench, in the order in which it is easiest. */
export function jobsOf(v: View): Job[] {
  const s = v.bench?.server;
  if (!s) return [];
  const problems = v.bench!.problems;
  const jobs: Job[] = PARTS_IN_ORDER.map(({ id, name }) => ({
    id, name, spot: id,
    done: id === "paste" ? s.paste !== null : itemsIn(s, id).some(Boolean) && !(id === "psu" && problems.includes("psuTooSmall")),
  }));
  jobs.push({ id: "plugs", name: "Cables", spot: "plugs", done: !!s.slots.cable && looseRuns(s).length === 0 });
  jobs.push({ id: "lid", name: "Close it", spot: "lid", done: s.closed });
  jobs.push({ id: "system", name: "System", spot: "usb", done: s.systemInstalled });
  jobs.push({ id: "power", name: "Power on", spot: "button", done: s.powered });
  // Paste under a cooler that is already on: that is what it has to do with.
  if (s.slots.cooler) jobs.find((j) => j.id === "paste")!.done = true;
  // Something is still missing behind a closed lid: open it first.
  const inside = jobs.slice(0, 10).some((j) => !j.done);
  if (s.closed && !s.powered && inside) return [{ id: "lid", name: "Open it", spot: "lid", done: false }, ...jobs.filter((j) => j.id !== "lid")];
  return jobs;
}
export const nextJob = (v: View): Job | null => jobsOf(v).find((j) => !j.done) ?? null;

export function jobText(job: Job, v: View): string {
  const s = v.bench!.server;
  const mine = v.inventory.some((i) => PART_BY_ID.get(i.partId)?.slot === job.id);
  switch (job.id) {
    case "paste": return "Rub paste over the lid of the processor until it is grey.";
    case "plugs": { const n = looseRuns(s).length; return `Pull each plug into the ring of its own color. ${n} to go.`; }
    case "lid": return s.closed ? "Something is missing inside. Press the lid to open it." : "All in. Press the lid to close it.";
    case "system": return "Put the USB stick into the port at the front. The system is on it.";
    case "power": { const word = benchProblem(v); return word ? `${word}.` : "Press the power button on the case."; }
    case "psu": if (s.slots.psu) return "This power supply is too small. Pull it out and put in a bigger one."; break;
  }
  const name = SLOT_NAMES[job.id as SlotKind].toLowerCase();
  return mine ? `Drag the ${name} to where it lights up.` : `It needs a ${name}. Buy one below, then drag it in.`.replace("a memory", "memory").replace("Buy one", job.id === "memory" ? "Buy a stick" : "Buy one");
}

/** Slots that can take one more: more memory, a second drive, a card. */
export function extrasOf(v: View): SlotKind[] {
  const s = v.bench?.server;
  if (!s || s.closed || !s.slots.board) return [];
  return (["memory", "drive", "accelerator", "network"] as const).filter((slot) => {
    const list = itemsIn(s, slot);
    return list.some((x) => !x) && (slot === "accelerator" || slot === "network" || list.some(Boolean));
  });
}

/** What has to come out before this part can. */
export function blockedBy(s: Server, slot: SlotKind): string | null {
  if (slot === "board" && (["processor", "cooler", "memory", "accelerator", "drive", "network"] as const).some((k) => itemsIn(s, k).some(Boolean))) return "Take out what sits on the board first.";
  if (slot === "chassis" && (Object.keys(SLOT_NAMES) as SlotKind[]).some((k) => k !== "chassis" && itemsIn(s, k).some(Boolean))) return "Empty the case first.";
  return null;
}
