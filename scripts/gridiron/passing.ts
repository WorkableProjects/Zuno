/** A person with a controller drops back and throws to whoever is open, over and over. Run by scripts/gridiron-passing.mjs. */
import { parentPort, workerData } from "node:worker_threads";
import { snap } from "../../tests/gridironSim";
import { DEF_CATALOG, OFF_CATALOG } from "../../src/games/gridiron/gmPlayCatalog";
import { bit, REST, type Btn, type PadState } from "../../src/games/gridiron/sim/control/pad";
import { loadJolt } from "../../src/games/gridiron/sim/physics/load";
import { YARD } from "../../src/games/gridiron/sim/physics/units";
import { buildPlan } from "../../src/games/gridiron/sim/plan/build";
import { LivePlay } from "../../src/games/gridiron/sim/play/live";

const { from, step, count, root } = workerData as { from: number; step: number; count: number; root: string };
const J = await loadJolt((fast) => root + (fast ? "/src/vendor/jolt/jolt-physics.wasm.wasm" : "/node_modules/jolt-physics/dist/jolt-physics.wasm.wasm"));
const book = OFF_CATALOG.filter((p) => !p.id.startsWith("bk-") && ["short", "medium", "deep"].includes(p.call.type) && !p.call.plan);
/** How he plays: seconds the button is meant to be down, whether his thumb keeps moving, and how far off his timing is. */
const HANDS = [["lob, still", 0.1, 0, 0.035], ["touch, still", 0.3, 0, 0.035], ["bullet, still", 0.5, 0, 0.035], ["lob, moving", 0.1, 1, 0.035], ["touch, moving", 0.3, 1, 0.035], ["bullet, moving", 0.5, 1, 0.035], ["anything, careless", 0.3, 1, 0.16]] as const;
interface Inside { openness(from: number[], r: number): { sep: number; at: number[] }; players: Array<{ com: number[]; down: boolean; hand(s: "L" | "R"): number[] }>; ball: { pos: number[]; mode: string }; tracker: number }
for (let i = from; i < count; i += step) {
  if (process.env.TRACE && !process.env.TRACE.split(",").includes(String(i))) continue;
  const [hands, meant, moves, sloppy] = HANDS[i % HANDS.length], held = Math.max(0.04, meant + sloppy * (((i * 7919) % 200) / 100 - 1) * 1.5), n = Math.floor(i / HANDS.length), call = book[(n * 7) % book.length].call;
  const live = new LivePlay(J, snap(buildPlan({ ...call, side: n % 2 ? 1 : -1 }), DEF_CATALOG[(n * 5) % DEF_CATALOG.length].call, n + 1), false, { side: 0, audibles: [], defAudibles: [], covers: [], subs: [], clock: 25 });
  const f = (live as unknown as { f: Inside }).f;
  let t = 0, at = -1, press = -1, key: Btn | null = null, state = live.start().bit.state!, thrown = -1, sep = 0, far = 0, near = 99, kind = "none", to = -1, timing = "", by = -1, gap = 9;
  while (!live.over && t < 16) {
    t += 1 / 60;
    let pad: PadState = REST;
    if (at < 0) pad = t > 0.3 && t < 0.37 ? { ...REST, b: bit("cross") } : REST;
    else {
      const u = t - at;
      // He climbs and slides a little, the way people do, and his thumb is still over when the ball has gone.
      if (moves && u > 0.9 && (thrown < 0 || t - thrown < 0.9)) pad = { ...pad, lx: n % 2 ? 0.7 : -0.7, ly: 0.25 };
      if (press < 0 && u > 1.3 && state.sheet === "passing") {
        const open = state.targets.filter((r) => !f.players[r].down).map((r) => ({ r, ...f.openness(f.players[state.me].com, r) })).sort((a, b) => b.sep - a.sep)[0];
        if (open && (open.sep > 2.2 || u > 2.8)) { press = t; key = state.buttons[state.targets.indexOf(open.r)]; sep = open.sep; far = Math.hypot(open.at[0] - f.players[state.me].com[0], open.at[2] - f.players[state.me].com[2]) / YARD; }
      }
      if (press >= 0 && t - press < held && key) pad = { ...pad, b: pad.b | bit(key) };
    }
    live.pad(pad);
    const b = live.step(1 / 60);
    if (!b) continue;
    if (b.state) { state = b.state; if (state.timing) timing = state.timing; }
    if (b.snap >= 0 && at < 0) at = t;
    for (const e of b.events) { if (process.env.TRACE && e.t > 0 && thrown >= 0) console.log("ball event", (t - thrown).toFixed(2), e.kind, e.move ?? "", "who", e.who, "to", to, "ballY", f.ball.pos[1].toFixed(2)); if (e.kind === "throw") { thrown = t; to = e.by ?? -1; } if (thrown >= 0 && kind === "none" && ["catch", "interception", "drop", "tip"].includes(e.kind)) { kind = e.kind; by = e.who ?? -1; gap = Math.min(...f.players.slice(11).map((p) => Math.hypot(p.com[0] - f.players[to].com[0], p.com[2] - f.players[to].com[2]))) / YARD; } }
    if (process.env.TRACE?.split(",").includes(String(i)) && thrown >= 0 && f.ball.mode === "air" && Math.hypot(f.ball.pos[0] - f.players[to].com[0], f.ball.pos[2] - f.players[to].com[2]) < 2.6 && t - thrown < 3 && Math.round(t * 60) % 2 === 0) { const r = f.players[to] as unknown as { com: number[]; comVel: number[]; hand(s: string): number[] }, q = f.ball.pos, n = (v: number[]) => v.map((x) => x.toFixed(2)).join(","), d = (a: number[], c: number[]) => a.map((x, k) => x - c[k]); console.log((t - thrown).toFixed(2), "ball from him", n(d(q, r.com)), "hands", n(d(r.hand("L"), r.com)), "|", n(d(r.hand("R"), r.com)), "v", n(r.comVel)); }
    if (thrown >= 0 && to >= 0 && f.ball.mode === "air") for (const h of ["L", "R"] as const) { const p = f.players[to].hand(h); near = Math.min(near, Math.hypot(p[0] - f.ball.pos[0], p[1] - f.ball.pos[1], p[2] - f.ball.pos[2])); }
  }
  const o = live.over ? live.done().result.outcome : null;
  live.destroy();
  parentPort!.postMessage({ i, hands, thrown: thrown >= 0 && to >= 0, kind: o?.kind ?? "stuck", first: kind, sep, far, near, timing, by, to, gap });
}
