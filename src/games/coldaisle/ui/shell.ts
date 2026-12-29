import { COOLING, POWER, plantCost } from "../economy/facility";
import { HARDWARE, HARDWARE_BY_ID, RESEARCH, RESEARCH_BY_ID, SKILLS } from "../data";
import type { Action, View } from "../sim/api";
import { dataNeedTB } from "../economy/eras";
import { trainGB } from "../economy/size";
import { designOf, formatBytes, formatSize, REFUSED, sizesFor, plantOwned } from "./guide";
import { formatMoney, formatNum } from "./format";

export type ShellProgram = "model" | "jobs" | "research" | "shop" | "monitor" | "chat" | "library";
export interface ShellResult { lines: string[]; actions: Action[]; open?: ShellProgram; clear?: boolean }

const COMMANDS = ["help", "status", "limits", "model", "design", "gather", "clean", "train", "stop", "deploy", "predict", "jobs", "take", "answer", "shop", "buy", "power", "research", "servers", "open", "clear", "sudo", "ls", "whoami"] as const;
const sizeNames = (v: View) => sizesFor(v.era).map((pM) => formatSize(pM).toLowerCase());
const PROGRAMS: readonly ShellProgram[] = ["model", "jobs", "research", "shop", "monitor", "chat", "library"];
const one = (line: string): ShellResult => ({ lines: [line], actions: [] });
const money = (n: number, v: View) => formatMoney(n, v.settings.notation);
const shortList = (xs: string[]) => xs.length ? xs.join(", ") : "none";

function runCommandInner(line: string, view: View): ShellResult {
  const words = line.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const cmd = words[0] ?? "";
  const arg = words.slice(1).join(" ");
  if (!cmd) return { lines: [], actions: [] };
  if (cmd === "clear") return { lines: [], actions: [], clear: true };
  if (cmd === "sudo") return one("No. This is your computer.");
  if (cmd === "ls") return one("model  jobs  research  shop  monitor  chat  library");
  if (cmd === "whoami") return one("The person keeping the aisle cold.");
  if (cmd === "help") {
    if (arg && COMMANDS.includes(arg as typeof COMMANDS[number])) return one(helpFor(arg));
    if (arg) return one(`No help for ${arg}. Try help.`);
    return { lines: ["status limits model design gather clean train stop", "deploy predict jobs take answer shop buy power", "research servers open clear"], actions: [] };
  }
  if (cmd === "status") {
    const m = view.model.model;
    return { lines: [`Cash ${money(view.money, view)} · research ${formatNum(view.researchPoints)}`, `Model ${formatSize(m.pM)}, intelligence ${view.model.ii.toFixed(1)}${m.deployed ? ", selling" : ", not deployed"}`, `Compute ${formatNum(view.rates.computeTF)} TF · ${view.servers.length} servers · ${view.datasets.length} text lots`], actions: [] };
  }
  if (cmd === "limits") return { lines: Object.values(view.limits).map((l) => `${l.id}: ${formatNum(l.used)} / ${formatNum(l.cap)}`), actions: [] };
  if (cmd === "model") { const m = view.model.model; return { lines: [`${m.name || "Bench-1"}: ${formatSize(m.pM)}, intelligence ${view.model.ii.toFixed(1)}`, `Design ${formatSize(designOf(view))}; ${m.deployed ? "deployed" : "not deployed"}${view.training ? `; training ${Math.floor(view.training.progress * 100)}%` : ""}`], actions: [] }; }
  if (cmd === "design") {
    const size = sizesFor(view.era).find((pM) => formatSize(pM).toLowerCase() === arg || (pM < 1 && `${pM}m` === arg));
    if (!size) return one(`Sizes: ${sizeNames(view).join(", ")}.`);
    if (view.training) return one("It is training. Stop that first.");
    return { lines: [`Designing ${formatSize(size)}.`], actions: [{ type: "designModel", pM: size, skills: SKILLS.length ? [SKILLS[0].id] : [], name: `Bench-${formatSize(size)}` }] };
  }
  if (cmd === "gather") {
    if (view.datasets.some((d) => d.job)) return one("A text job is already running.");
    const have = view.datasets.filter((d) => !d.job).reduce((n, d) => n + d.amountTB, 0);
    const amountTB = Math.max(0, dataNeedTB(designOf(view)) * 1.1 - have);
    if (!amountTB) return one("There is enough text for this size.");
    return { lines: [`Gathering ${formatBytes(amountTB * 1000)} of text.`], actions: [{ type: "gatherData", kind: "text", source: "crawl", amountTB }] };
  }
  if (cmd === "clean") {
    if (view.datasets.some((d) => d.job)) return one("A text job is already running.");
    const dirty = view.datasets.filter((d) => !d.job && d.amountTB > 0 && d.quality < 0.69).sort((a, b) => b.amountTB - a.amountTB)[0];
    if (!dirty) return one("No text needs cleaning.");
    return { lines: ["Cleaning the largest rough text lot."], actions: [{ type: "cleanData", uid: dirty.uid, quality: 0.7 }] };
  }
  if (cmd === "train") {
    if (view.training) return one("Training is already running.");
    const data = view.datasets.filter((d) => !d.job && d.amountTB > 0);
    const amount = data.reduce((n, d) => n + d.amountTB, 0);
    if (amount < dataNeedTB(designOf(view))) return one(REFUSED.data);
    if (view.model.haveGB < trainGB(designOf(view))) return one(REFUSED.memory);
    return { lines: [`Training ${formatSize(designOf(view))}.`], actions: [{ type: "startTraining", datasetUids: data.map((d) => d.uid), computeShare: 0.5 }] };
  }
  if (cmd === "stop") return view.training ? { lines: ["Stopping training."], actions: [{ type: "stopTraining" }] } : one("Nothing is training.");
  if (cmd === "deploy") return view.model.model.progress > 0 ? { lines: ["Deploying the model."], actions: [{ type: "deploy" }] } : one("The model has no trained progress yet.");
  if (cmd === "predict") return view.money < 0 ? one("Not enough cash.") : { lines: ["Predicting a letter."], actions: [{ type: "predict" }] };
  if (cmd === "jobs") {
    const lines = [...view.market.active.map((j) => `#${j.uid} ${j.client}: ${Math.floor(j.served)} / ${j.requests}`), ...view.market.offers.map((j) => `#${j.uid} ${j.client}: ${j.qualified ? "ready" : "needs more intelligence"}`)];
    return { lines: lines.length ? lines : ["No jobs in view."], actions: [] };
  }
  if (cmd === "take") {
    const id = Number(words[1]); const job = view.market.offers.find((j) => j.uid === id);
    if (!Number.isInteger(id) || !job) return one("No matching offer. Try jobs.");
    if (!job.qualified) return one("That offer needs a more capable model.");
    return { lines: [`Taking ${job.client}.`], actions: [{ type: "acceptContract", uid: job.uid }] };
  }
  if (cmd === "answer") {
    const n = words[1] === "max" ? 20 : words[1] === undefined ? 1 : Number(words[1]);
    if (!Number.isInteger(n) || n < 1 || n > 20) return one("Use answer [1 to 20] or answer max.");
    if (!view.model.model.deployed) return one("Deploy a model before answering.");
    return { lines: [`Answering ${n} prompt${n === 1 ? "" : "s"}.`], actions: Array.from({ length: n }, () => ({ type: "serve" as const })) };
  }
  if (cmd === "shop") return { lines: view.hardware.map((h) => `${h.id} ${HARDWARE_BY_ID.get(h.id)?.name ?? h.id}: ${h.owned} owned${h.unlocked ? "" : ", locked"}`), actions: [], open: "shop" };
  if (cmd === "buy") {
    const amountArg = words[words.length - 1];
    const amount: 1 | 10 | 100 | "max" = amountArg === "max" ? "max" : amountArg === "10" ? 10 : amountArg === "100" ? 100 : 1;
    const query = words.slice(1, amountArg === "max" || amountArg === "10" || amountArg === "100" ? -1 : undefined).join(" ");
    const plant = query === "fan" ? { cost: plantCost(COOLING.fan, plantOwned(view, "fan"), 1), action: { type: "buildCooling", kind: "fan", campus: view.layout.campuses[0]?.id ?? "home", amount: 1 } as const }
      : query === "circuit" ? { cost: plantCost(POWER.circuit, plantOwned(view, "circuit"), 1), action: { type: "buildPower", kind: "circuit", amount: 1 } as const } : null;
    if (plant) return plant.cost > view.money ? one(`A ${query} costs ${money(plant.cost, view)}. You have ${money(view.money, view)}.`) : { lines: [`Buying a ${query} for ${money(plant.cost, view)}.`], actions: [plant.action] };
    const matches = HARDWARE.filter((h) => h.id.toLowerCase() === query || h.name.toLowerCase().includes(query));
    if (!query || matches.length !== 1) return one(matches.length > 1 ? "That name matches more than one item." : "No matching item. Try shop.");
    const h = view.hardware.find((x) => x.id === matches[0].id);
    if (!h?.unlocked) return one("That machine is locked.");
    if (!h.buy[`${amount}`].affordable) return one("Not enough cash for that amount.");
    return { lines: [`Buying ${h.buy[`${amount}`].count} ${matches[0].name}.`], actions: [{ type: "buyHardware", hardwareId: h.id, amount }] };
  }
  if (cmd === "power") {
    const server = view.bench?.server;
    if (!server) return one("No server is selected at the bench.");
    return { lines: [`Powering ${server.powered ? "off" : "on"} ${server.name}.`], actions: [{ type: "power", serverUid: server.uid, on: !server.powered }] };
  }
  if (cmd === "research") {
    const rows = RESEARCH.filter((r) => r.era <= view.era);
    if (!arg) return { lines: rows.map((r) => `${r.id} ${r.name}: ${view.research.done.includes(r.id) ? "done" : view.research.open.some((x) => x.id === r.id) ? `${formatNum(r.cost)} points` : "locked"}`), actions: [], open: "research" };
    const byId = RESEARCH_BY_ID.get(arg as import("../types").ResearchId);
    const matches = byId && rows.some((r) => r.id === byId.id) ? [byId] : rows.filter((r) => r.name.toLowerCase().includes(arg));
    if (matches.length !== 1) return one(matches.length > 1 ? "That name matches more than one project." : "No matching project.");
    const r = matches[0];
    if (view.research.done.includes(r.id)) return one("That project is already done.");
    const open = view.research.open.find((x) => x.id === r.id);
    if (!open) return one("That project is locked.");
    const first = r.needs.find((n) => !view.research.done.includes(n));
    if (first) return one(`${RESEARCH_BY_ID.get(first)?.name ?? first} comes first.`);
    if (!open.affordable) return one(REFUSED.research);
    return { lines: [`Starting ${r.name}.`], actions: [{ type: "research", id: r.id }] };
  }
  if (cmd === "servers") return { lines: view.servers.length ? view.servers.map((s) => `${s.name}: ${s.powered ? "on" : "off"}${s.throttled ? ", throttled" : ""}`) : ["No servers yet."], actions: [] };
  if (cmd === "open") {
    if (PROGRAMS.includes(arg as ShellProgram)) return { lines: [], actions: [], open: arg as ShellProgram };
    return one(`Unknown program. Try ${shortList([...PROGRAMS])}.`);
  }
  const closest = COMMANDS.slice().sort((a, b) => distance(cmd, a) - distance(cmd, b))[0];
  return one(`Unknown command. Did you mean ${closest}?`);
}

export function runCommand(line: string, view: View): ShellResult {
  const result = runCommandInner(line, view);
  return { ...result, lines: result.lines.map((text) => text.slice(0, 63)) };
}

export function completeCommand(line: string, view: View): string[] {
  const value = line.toLowerCase();
  const words = value.trimStart().split(/\s+/);
  const cmd = words[0] ?? "";
  const prefix = words.length > 1 ? words.slice(1).join(" ") : "";
  const candidates = words.length <= 1 ? COMMANDS.map((x) => `${x} `) : cmd === "open" ? PROGRAMS.map((x) => `open ${x}`) : cmd === "design" ? sizeNames(view).map((x) => `design ${x}`) : cmd === "buy" ? ["buy fan", "buy circuit", ...view.hardware.filter((h) => h.unlocked).map((h) => `buy ${(HARDWARE_BY_ID.get(h.id)?.name ?? h.id).toLowerCase()}`)] : cmd === "research" ? RESEARCH.filter((r) => r.era <= view.era).map((r) => `research ${r.id}`) : cmd === "take" ? view.market.offers.map((j) => `take ${j.uid}`) : [];
  const normalizedPrefix = `${cmd}${words.length > 1 ? ` ${prefix}` : ""}`;
  return candidates.filter((candidate) => candidate.toLowerCase().startsWith(normalizedPrefix));
}

function helpFor(command: string): string {
  const lines: Record<string, string> = {
    status: "status: cash, model and compute", limits: "limits: what is used and what there is", model: "model: size, intelligence and training",
    design: "design <size>: draw a new model", gather: "gather: fetch text for the new model", clean: "clean: tidy the roughest text", train: "train: teach the new model", stop: "stop: end the training",
    deploy: "deploy: start selling answers", predict: "predict: guess one letter for cash", jobs: "jobs: contracts and offers", take: "take <number>: accept an offer from jobs",
    shop: "shop: machines for sale", power: "power: switch the server on the bench on or off", research: "research [name]: list projects or do one", servers: "servers: everything you built", clear: "clear: empty the screen",
    buy: "buy <machine, fan or circuit> [10, 100, max]", answer: "answer [1 to 20] or answer max", open: "open model, jobs, research, shop, monitor, chat, library" };
  return lines[command] ?? `${command}: no more to say about it.`;
}
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let prev = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const old = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = old; } }
  return row[b.length];
}
