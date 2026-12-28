/** Plays snaps with the real physics and adds them up. Bundled and run by scripts/gridiron-averages.mjs; not part of the app. */
import { parentPort, workerData } from "node:worker_threads";
import { lineup, snap } from "../../tests/gridironSim";
import { DEF_CATALOG, OFF_CATALOG } from "../../src/games/gridiron/gmPlayCatalog";
import { frameSize, PART_FLOATS, type PlayLog } from "../../src/games/gridiron/sim/log/playlog";
import { CENTRE, P, PART_COUNT, scaleOf } from "../../src/games/gridiron/sim/physics/body";
import { Styles } from "../../src/games/gridiron/field3d/style";
import { loadJolt } from "../../src/games/gridiron/sim/physics/load";
import { YARD } from "../../src/games/gridiron/sim/physics/units";
import { buildPlan } from "../../src/games/gridiron/sim/plan/build";
import { runPlay } from "../../src/games/gridiron/sim/play/run";

void lineup;
export interface Row {
  i: number; id: string; run: boolean; kind: string; yards: number; air: number; td: boolean; ms: number; seconds: number;
  /** Tackles broken, hands laid on, men on the ground who were not in on the tackle. */
  broken: number; grips: number; falls: number; thrown: boolean; pressured: boolean;
  /** Worst and average slide of a planted foot, cm a stance. */
  slide: number; slideMax: number;
}
/** The toe of a foot that is on the ground should stay where it is. */
function slides(log: PlayLog, from: number, to: number) {
  // As it is drawn, not as it was simulated: that is the foot anybody sees.
  const looks = new Styles(log, "slides", log.players.map((m) => scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 }))), data = log.data.slice(), one = frameSize(log.players.length), man = PART_COUNT * PART_FLOATS;
  for (let f = from; f < to; f++) for (let who = 0; who < log.players.length; who++) looks.apply(data.subarray(f * one + who * man, f * one + (who + 1) * man), who, f / log.hz, log.holder[f] === who);
  log = { ...log, data };
  const size = frameSize(log.players.length), out: number[] = [];
  for (let who = 0; who < log.players.length; who++) {
    const m = log.players[who], k = scaleOf({ heightIn: m.heightIn, weightLb: m.weightLb, speed: 0, strength: 0, agility: 0 });
    for (const foot of [P.footL, P.footR]) {
      let start: [number, number] | null = null, far = 0, held = 0;
      const end = () => { if (start && held >= 4) out.push(far * 100); start = null; far = 0; held = 0; };
      for (let f = from; f < to; f++) {
        const o = f * size + (who * PART_COUNT + foot) * PART_FLOATS, d = log.data, hip = d[f * size + who * PART_COUNT * PART_FLOATS + 1];
        // Ball of the foot, turned with it.
        const [x, y, z, w] = [d[o + 3], d[o + 4], d[o + 5], d[o + 6]], l = 0.1 * k, h = -0.045 * k;
        const px = d[o] + 2 * (x * y - w * z) * h + 2 * (x * z + w * y) * l, py = d[o + 1] + (1 - 2 * (x * x + z * z)) * h + 2 * (y * z - w * x) * l, pz = d[o + 2] + 2 * (y * z + w * x) * h + (1 - 2 * (x * x + y * y)) * l;
        if (py < 0.025 && hip > 0.7 * CENTRE[P.pelvis][1] * k) {
          if (!start) start = [px, pz];
          far = Math.max(far, Math.hypot(px - start[0], pz - start[1])); held++;
        } else end();
      }
      end();
    }
  }
  return out;
}
const { from, step, count } = workerData as { from: number; step: number; count: number };
const J = await loadJolt((fast) => (workerData as { root: string }).root + (fast ? "/src/vendor/jolt/jolt-physics.wasm.wasm" : "/node_modules/jolt-physics/dist/jolt-physics.wasm.wasm"));
const offs = OFF_CATALOG, core = offs.filter((p) => !p.id.startsWith("bk-") && (process.env.ONLY !== "run" || p.call.type === "run"));
const defs = DEF_CATALOG;
for (let i = from; i < count; i += step) {
  // Every core play in turn, against a defense that moves on its own count.
  const p = core[(i * 7) % core.length], d = defs[(i * 5 + Math.floor(i / core.length)) % defs.length];
  const inp = snap(buildPlan({ ...p.call, side: i % 2 ? 1 : -1 }), d.call, i + 1, { ballY: [23.58, 26.67, 29.75][i % 3] });
  const t = performance.now(), { log, result, snap: at } = runPlay(J, inp, 0.3), ms = performance.now() - t;
  const o = result.outcome, n = (k: string) => log.events.filter((e) => e.kind === k).length;
  const whistle = log.events.find((e) => e.kind === "whistle")?.t ?? log.frames / log.hz;
  const s = slides(log, Math.floor(at * log.hz), Math.min(log.frames, Math.floor(whistle * log.hz)));
  const row: Row = {
    i, id: p.id, run: p.call.type === "run", kind: o.kind, yards: o.yards, air: (o as { airYards?: number }).airYards ?? 0, td: !!(o as { touchdown?: boolean }).touchdown, ms, seconds: log.frames / log.hz,
    broken: n("break"), grips: n("grip"), falls: 0, thrown: result.facts.thrown, pressured: !!(result.facts as { pressured?: boolean }).pressured,
    slide: s.reduce((a, b) => a + b, 0) / Math.max(1, s.length), slideMax: s.sort((a, b) => a - b)[Math.floor(s.length * 0.95)] ?? 0,
  };
  parentPort!.postMessage(row);
}
void YARD;
