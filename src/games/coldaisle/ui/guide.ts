/** What to do next, in one line. Reads only the view: it never knows more than the player can see. */
import { PART_BY_ID, RESEARCH_BY_ID } from "../data";
import type { View } from "../sim/api";
import type { CrateState } from "../types";
import { HARDWARE_BY_ID } from "../data";
import { formatDuration, formatNum } from "./format";

export type WorkTab = "bench" | "machines" | "crates" | "shop" | "terminal" | "contracts" | "research";
export interface Hint { text: string; tab: WorkTab }

export const BOOT_WORDS: Record<string, string> = {
  noChassis: "It needs a chassis",
  noBoard: "It needs a motherboard",
  noProcessor: "It needs a processor",
  socketMismatch: "The processor does not match the board's socket",
  noCooler: "It needs a cooler",
  noMemory: "It needs memory",
  memoryMismatch: "The memory is not the generation the board takes",
  noDrive: "It needs a drive",
  noPsu: "It needs a power supply",
  psuTooSmall: "The power supply is too small",
  missingCable: "It needs a cable kit",
  caseOpen: "Close the case",
  noSystem: "It needs its system, from the USB stick",
  lockedPart: "A part is locked",
  deadPart: "A part is broken",
  ransomware: "There is malware on it",
};

/** What keeps the server on the bench from starting, first things first. */
export function benchProblem(v: View): string | null {
  const code = v.bench?.problems[0];
  if (!code) return null;
  return code === "missingCable" && v.bench!.server.slots.cable ? "Plug in the cables" : BOOT_WORDS[code] ?? "Something is wrong";
}

export const REFUSED: Record<string, string> = {
  money: "Not enough cash. Answer a question or predict a letter.",
  caseClosed: "Open the case first.",
  caseOpen: "Close the case first.",
  notBooted: "Something is still missing on the bench.",
  data: "Not enough text yet. Gather more.",
  memory: "Not enough memory for this model. Buy machines or build a server with a card.",
  storage: "No room to store that. Buy machines or build a server.",
  compute: "There is no compute to train with.",
  space: "The floor is full. Buy more floor.",
  intelligence: "The model is not clever enough for this one.",
  notNow: "Train the model first.",
  busy: "It is busy. Wait, or switch it off first.",
  noSlot: "There is no free slot for that part.",
  needsFirst: "Something else goes first. A board comes before memory, cards and drives.",
  form: "It does not fit into this chassis.",
  socket: "That processor does not match the board's socket.",
  memoryGen: "That memory is not the generation the board takes.",
  power: "The power supply is too small.",
  research: "Not enough research points yet. They come while your model sells.",
  empty: "Nothing to do there.",
  owned: "You already have it.",
  era: "That comes in a later era.",
  locked: "That comes later.",
};

/** Fans or circuits, with the ones that still stand in a crate: the next one costs what comes after them. */
export const plantOwned = (v: View, kind: "fan" | "circuit"): number =>
  ((kind === "fan" ? v.layout.cooling.fan : v.layout.power.circuit) ?? 0) + v.crates.filter((c) => c.id === kind).reduce((n, c) => n + c.count, 0);

export const crateName = (c: CrateState): string => {
  const name = c.what === "hardware" ? HARDWARE_BY_ID.get(c.id)?.name ?? c.id : c.id === "fan" ? "Fan" : "Power circuit";
  return c.count > 1 ? `${formatNum(c.count)} x ${name}` : name;
};

/** GB as people say it. */
export function formatBytes(gb: number): string {
  let n = Math.max(0, gb) * 1e9;
  for (const unit of ["B", "KB", "MB", "GB"]) {
    if (n < 1000) return `${n < 10 && n > 0 ? n.toFixed(1) : Math.round(n)} ${unit}`;
    n /= 1000;
  }
  return `${formatNum(n)} TB`;
}
/** Model size, given in millions of parameters. */
export const formatSize = (pM: number): string => (pM < 1 ? `${Math.round(pM * 1000)}K` : formatNum(pM * 1e6).replace(/\.0+(?=\D|$)/, ""));

/** The sizes for sale in each era, in millions of parameters. */
export const SIZES: readonly (readonly number[])[] = [[0.05, 0.15, 0.5, 1], [3, 10, 30, 100]];
export const sizesFor = (era: number): readonly number[] => SIZES[era - 1] ?? SIZES[1];

export const designOf = (v: View): number => v.model.model.designPM ?? v.model.model.pM;
/** A drawn model that is still waiting for its training. */
export const isDrawn = (v: View): boolean => v.model.model.designPM !== undefined;

export function guide(v: View): Hint | null {
  const { model } = v.model;
  const crate = v.crates[0];
  if (crate) return { text: `Delivered: ${crateName(crate)}. Unpack it beside the desk.`, tab: "crates" };
  if (!model.deployed && model.pM < 0.01) return { text: "Deploy your small model on the computer. It starts to earn.", tab: "terminal" };
  if (v.limits.cooling.share > 1) return { text: "Too hot: the machines slow down. Buy a fan.", tab: "shop" };
  if (v.limits.power.share > 1) return { text: "Not enough power. Add a circuit.", tab: "shop" };
  if (v.training && v.training.progress >= 0.95) return { text: "It has learned about enough. Stop the training before it only repeats.", tab: "terminal" };
  if (!model.deployed) return { text: "Deploy the new model.", tab: "terminal" };
  const mine = v.market.active[0];
  if (mine) return { text: `${mine.client}: ${Math.max(0, Math.ceil(mine.requests - mine.served))} answers to go. Answer some by hand.`, tab: "contracts" };
  const ready = v.market.offers.find((o) => o.qualified);
  if (ready) return { text: `${ready.client} wants you. Take the contract.`, tab: "contracts" };
  if (v.research.open.some((r) => r.affordable && RESEARCH_BY_ID.get(r.id)?.needs.every((n) => v.research.done.includes(n)))) return { text: "You have points for a research project.", tab: "research" };
  if (v.training) return { text: `Training ${Math.floor(v.training.progress * 100)}%, about ${formatDuration(v.training.leftS)} left. More machines make it faster.`, tab: "shop" };
  if (v.bench && !v.bench.server.powered && v.inventory.length + fitted(v) > 0) {
    const word = benchProblem(v);
    return { text: word ? `Your server: ${word[0].toLowerCase()}${word.slice(1)}.` : "Your server is ready. Power it on.", tab: "bench" };
  }
  if (v.rates.computeTF < 5) return { text: "Buy desk machines. More compute sells more answers.", tab: "shop" };
  if (!v.servers.some((s) => s.powered)) return { text: "Build your first server at the bench. The parts cost about $50.", tab: "bench" };
  if (v.era === 1) {
    if (isDrawn(v)) return drawn(v);
    const goal = v.market.offers.length ? "The print shop wants a cleverer model. Design a 150K one." : "The Garage wants a 1M model with intelligence 3. Design it.";
    return { text: goal, tab: "terminal" };
  }
  return isDrawn(v) ? drawn(v) : null;
}

function fitted(v: View): number {
  const s = v.bench?.server.slots;
  return s ? Object.values(s).flat().filter(Boolean).length : 0;
}
function drawn(v: View): Hint {
  if (v.limits.memory.share > 1) return { text: `The new model needs ${formatBytes(v.model.trainGB)} of memory, you have ${formatBytes(v.model.haveGB)}. A server with a card adds the most for its price.`, tab: "bench" };
  if (v.datasets.some((d) => d.job)) return { text: "The text is on its way.", tab: "terminal" };
  return { text: "Gather text, clean it, and train the new model.", tab: "terminal" };
}
export const partName = (id: string): string => PART_BY_ID.get(id)?.name ?? id;
