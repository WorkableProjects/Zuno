/** Runs a play in the real physics engine, away from the screen, and says what happened. */
import type { DefPlan, PlayPlan } from "../sim/plan/types";
import type { DefCallEx } from "../gmPlayCatalog";
import type { Career, DepthSlot, Player } from "../gmTypes";
import { PACKAGE_ROLES } from "../gmCustomPlays";
import { heightOf, weightOf } from "../gmPhysique";
import { mulberry32 } from "../gmRandom";
import { buildDefense, readOptions } from "../sim/plan/build";
import type { PlayFacts, PlayInput, SimPlayer } from "../sim/play/football";
import type { PlayOutcome } from "../gmTypes";
import type { PlayReply, PlayRequest, SimFailure } from "../sim/worker";
import { judgeSpecial, specialInput, type SpecialSetup } from "./judgeSpecial";
import type { Played } from "../sim/play/run";

export const MAX_RUNS = 50;
const KEYS = ["spd", "str", "agi", "awr", "cat", "rte", "thp", "tas", "tam", "tad", "rbk", "pbk", "prs", "tak", "mcv", "zcv", "bcv", "kpw", "kac"] as const;
type Ratings = SimPlayer["r"];

/** An average starter at each spot: height, weight and the ratings that differ from 72. */
const TYPICAL: Record<string, [number, number, Partial<Ratings>]> = {
  QB: [75, 220, { spd: 70, thp: 84, tas: 80, tam: 77, tad: 74, awr: 78 }], LINE: [77, 312, { spd: 56, agi: 60, str: 82, rbk: 77, pbk: 77 }], RB: [70, 212, { spd: 85, agi: 84, bcv: 79 }], FB: [72, 245, { spd: 74, str: 78, rbk: 70 }],
  WR: [73, 200, { spd: 86, agi: 84, cat: 79, rte: 78 }], TE: [77, 252, { spd: 78, str: 77, cat: 75, rbk: 66 }],
  DL: [75, 292, { spd: 68, str: 81, prs: 77, tak: 76 }], EDGE: [76, 258, { spd: 80, str: 78, prs: 79, tak: 76 }], LB: [74, 238, { spd: 80, tak: 79, zcv: 72, mcv: 68 }],
  K: [72, 192, { kpw: 82, kac: 80, spd: 60 }], P: [74, 210, { kpw: 80, kac: 78, spd: 64, thp: 62 }], LS: [74, 242, { spd: 62, str: 76, pbk: 70 }], PR: [70, 188, { spd: 90, agi: 89, cat: 78, bcv: 80 }],
  CB: [71, 192, { spd: 87, agi: 86, mcv: 78, zcv: 77 }], NB: [70, 188, { spd: 86, agi: 86, mcv: 76, zcv: 76 }], FS: [73, 202, { spd: 85, tak: 75, zcv: 78, mcv: 72 }], SS: [73, 212, { spd: 83, tak: 78, zcv: 76, mcv: 72 }],
};
const keyFor = (role: string) => (["LT", "LG", "C", "RG", "RT"].includes(role) ? "LINE" : role);

function typical(role: string, i: number): SimPlayer {
  const [heightIn, weightLb, more] = TYPICAL[keyFor(role)] ?? TYPICAL.LB;
  return { id: -1 - i, num: i + 1, heightIn, weightLb, r: { ...(Object.fromEntries(KEYS.map((k) => [k, 72])) as Ratings), ...more } };
}
const fromPlayer = (p: Player): SimPlayer => ({ id: p.id, num: p.num, heightIn: heightOf(p), weightLb: weightOf(p), r: { ...p.attrs } });

const DEF_SLOTS: Record<string, DepthSlot[]> = { DL: ["LE", "DT", "RE"], EDGE: ["ROLB", "RE"], LB: ["MLB", "LOLB", "ROLB"], CB: ["CB"], NB: ["CB"], FS: ["FS"], SS: ["SS"] };
/** The coach's own starters for these spots, with average men where the depth chart runs out. */
export function squadOf(roles: string[], career?: Pick<Career, "teams" | "players" | "userTeam"> | null): SimPlayer[] {
  const depth = career?.teams[career.userTeam]?.depth;
  const used = new Set<number>();
  return roles.map((role, i) => {
    for (const slot of DEF_SLOTS[role] ?? [role as DepthSlot]) for (const id of depth?.[slot] ?? []) {
      const p = career?.players[id];
      if (!p || used.has(id) || p.injury) continue;
      used.add(id);
      return fromPlayer(p);
    }
    return typical(role, i);
  });
}

export interface TestSetup {
  plan: PlayPlan;
  /** A call from the book, lined up fresh each time, or a drawn defense. */
  def: DefCallEx;
  /** Whose side the coach's own players are on. */
  mine: "offense" | "defense";
  career?: Pick<Career, "teams" | "players" | "userTeam"> | null;
  /** A special teams play instead: then `plan` and `def` are not used. */
  special?: SpecialSetup;
}
/** Everything the engine needs for one run. The same seed gives the same run. */
export function inputFor(s: TestSetup, seed: number): PlayInput {
  if (s.special) return specialInput(s.special, seed, (roles, mine) => squadOf(roles, mine ? s.career : null));
  const rand = mulberry32(seed);
  const roles = PACKAGE_ROLES[s.def.pkg];
  const def: DefPlan = buildDefense(s.def, s.plan, roles, rand);
  return {
    seed, plan: { ...readOptions(s.plan, def), ...(s.mine === "offense" && !s.plan.id.startsWith("custom-") ? { id: `custom-${s.plan.id}` } : {}) }, def, off: squadOf(s.plan.players.map((p) => p.role), s.mine === "offense" ? s.career : null), dfn: squadOf(roles, s.mine === "defense" ? s.career : null),
    los: 35, toGo: 10, ballY: 80 / 3 + (rand() < 0.33 ? -3 : rand() < 0.5 ? 3 : 0), weather: { wind: [0, 0, 0], wet: 0, snow: 0 },
  };
}
export const seedOf = (n: number) => 7001 + n * 104729;

export interface TestRun {
  seed: number;
  yards: number;
  /** null when nobody threw a pass. */
  caught: boolean | null;
  touchdown: boolean;
  turnover: boolean;
  /** Why it did not work, or null when it did. */
  wrong: string | null;
}

export function judge(o: PlayOutcome, f: PlayFacts, plan: PlayPlan): Omit<TestRun, "seed"> {
  const real = plan.exchanges.some((e) => e.kind !== "fake" && !e.afterCatch);
  const lost = f.interceptor >= 11 || (f.fumble !== null && f.fumble.recovered >= 11);
  const yards = o.kind === "interception" ? 0 : o.yards;
  const wrong = f.interceptor >= 11 ? "The pass was intercepted"
    : f.fumble && f.fumble.forcedBy < 0 && real ? "The exchange was dropped"
    : lost ? "The ball was knocked loose"
    : f.sack >= 11 ? "The rush got home before the throw"
    : f.throwaway ? "Nobody was open, so he threw it away"
    : f.scramble && real && f.handoffTo < 0 && !f.thrown ? "They missed each other on the exchange"
    : f.thrown && f.caught === null && f.dropped ? "The receiver dropped it"
    : f.thrown && f.end === "incomplete" && f.tippedBy >= 11 ? "A defender knocked the pass down"
    : f.thrown && (f.end === "incomplete" || f.caught?.complete === false) ? "The throw was off"
    : yards < 0 ? "Tackled behind the line"
    : yards < 3 ? (f.thrown ? "Caught, but tackled right away" : "No hole at the line")
    : null;
  return { yards, caught: f.thrown ? f.caught !== null && f.caught.who < 11 && f.caught.complete !== false : null, touchdown: !!o.touchdown, turnover: lost, wrong };
}

export interface TestReport {
  n: number;
  avg: number;
  /** The middle eight in ten land between these. */
  low: number;
  high: number;
  passes: number;
  caught: number;
  turnovers: number;
  worked: number;
  wrong: Array<{ text: string; n: number }>;
  runs: TestRun[];
}
export function report(runs: TestRun[]): TestReport {
  const y = runs.map((r) => r.yards).sort((a, b) => a - b);
  const at = (q: number) => y[Math.min(y.length - 1, Math.max(0, Math.round(q * (y.length - 1))))] ?? 0;
  const m = new Map<string, number>();
  for (const r of runs) if (r.wrong) m.set(r.wrong, (m.get(r.wrong) ?? 0) + 1);
  return {
    n: runs.length, avg: runs.length ? y.reduce((a, b) => a + b, 0) / y.length : 0, low: at(0.1), high: at(0.9), passes: runs.filter((r) => r.caught !== null).length, caught: runs.filter((r) => r.caught).length,
    turnovers: runs.filter((r) => r.turnover).length, worked: runs.filter((r) => !r.wrong).length, wrong: [...m].map(([text, n]) => ({ text, n })).sort((a, b) => b.n - a.n || a.text.localeCompare(b.text)), runs,
  };
}

// ---------------------------------------------------------------------------
// Workers

const spawn = () => new Worker(new URL("../sim/worker.ts", import.meta.url), { type: "module" });

/** One worker at a time per lane; two or three lanes when the machine has the cores for it. */
export function runTest(setup: TestSetup, n: number, onRun: (r: TestRun) => void): { done: Promise<void>; stop: () => void } {
  const count = Math.min(MAX_RUNS, Math.max(1, Math.round(n)));
  const lanes = Math.min(count, Math.max(1, Math.min(3, ((typeof navigator !== "undefined" && navigator.hardwareConcurrency) || 2) - 1)));
  const workers: Worker[] = [];
  let next = 0;
  let left = count;
  let over = false;
  let finish: () => void = () => undefined;
  let fail: (e: Error) => void = () => undefined;
  const done = new Promise<void>((ok, no) => { finish = ok; fail = no; });
  const stop = () => {
    over = true;
    workers.forEach((w) => w.terminate());
    finish();
  };
  const feed = (w: Worker) => {
    if (next >= count) return;
    const id = next++;
    w.postMessage({ id, play: inputFor(setup, seedOf(id)), turn: false } satisfies PlayRequest);
  };
  for (let k = 0; k < lanes; k++) {
    const w = spawn();
    workers.push(w);
    w.onmessage = (e: MessageEvent<PlayReply | SimFailure>) => {
      if (over) return;
      if ("error" in e.data) {
        over = true;
        workers.forEach((x) => x.terminate());
        return fail(new Error(e.data.error));
      }
      const { result } = e.data.played;
      onRun({ seed: seedOf(e.data.id), ...(setup.special ? judgeSpecial(setup.special, result.outcome, result.facts) : judge(result.outcome, result.facts, setup.plan)) });
      if (--left === 0) return stop();
      feed(w);
    };
    w.onerror = (e) => {
      if (over) return;
      over = true;
      workers.forEach((x) => x.terminate());
      fail(new Error(e.message || "The engine could not start."));
    };
    feed(w);
  }
  return { done, stop };
}

/** One run again, this time with its film. */
export function filmRun(setup: TestSetup, seed: number): { film: Promise<Played>; stop: () => void } {
  const w = spawn();
  return {
    film: new Promise((ok, no) => {
      w.onmessage = (e: MessageEvent<PlayReply | SimFailure>) => {
        w.terminate();
        if ("error" in e.data) no(new Error(e.data.error));
        else ok(e.data.played);
      };
      w.onerror = (e) => { w.terminate(); no(new Error(e.message || "The engine could not start.")); };
      w.postMessage({ id: 0, play: inputFor(setup, seed), turn: false } satisfies PlayRequest);
    }),
    stop: () => w.terminate(),
  };
}
