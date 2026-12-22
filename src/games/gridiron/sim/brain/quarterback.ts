/** Shared quarterback option value for live and quick simulations. */
export interface QuarterbackOption {
  id: number;
  separation: number;
  lane: number;
  catchChance: number;
  yardsAfterCatch: number;
  depth: number;
  toGo: number;
  toGoal: number;
  receiver: number;
  defender: number;
  arm: number;
  moving: number;
  pressure: number;
  routeTiming: number;
  sideline: number;
  interception: number;
  help: number;
  readIndex: number;
  screen: boolean;
  trick: boolean;
  eligible: boolean;
}

export interface QuarterbackContext {
  awareness: number;
  clock: number;
  score: number;
  fourth: boolean;
  sidelineBias: number;
  focusNoise: number;
}

export interface QuarterbackChoice {
  id: number;
  value: number;
  score: number;
}

export function quarterbackScore(o: QuarterbackOption, c: QuarterbackContext): number {
  if (!o.eligible) return -100;
  const awareness = c.awareness;
  const depthBonus = o.depth >= o.toGo && o.depth > 0 ? 0.32 : 0;
  const goalBonus = o.toGoal < 22 ? Math.max(0, 1 - o.depth / 22) * 0.35 : 0;
  const clockUrgency = c.clock < 120 && c.score < 0 ? 0.35 * (1 - o.interception) : 0;
  const throwDifficulty = clamp01((o.depth - 8) / 38) * (1 - o.arm) * 1.25;
  const movingPenalty = o.moving * (0.42 - 0.28 * o.arm);
  const helpPenalty = o.help * (0.8 - 0.25 * awareness);
  const sidelinePenalty = o.sideline * (0.42 - 0.18 * awareness);
  const routeTiming = o.routeTiming * (0.42 + 0.28 * awareness);
  const readBias = 1 / (1 + o.readIndex) * (0.34 - 0.25 * awareness);
  const specialBias = (o.screen || o.trick) ? (o.screen ? 0.38 : 0.18) : 0;
  return o.separation * 0.62
    + o.lane * 0.28
    + o.catchChance * 3.1
    + o.yardsAfterCatch * 0.055
    + depthBonus + goalBonus + clockUrgency
    - o.interception * 2.8 - throwDifficulty - movingPenalty - helpPenalty
    - o.pressure * 0.65 - sidelinePenalty + routeTiming + readBias + specialBias
    + (o.receiver - o.defender) / 100 * (0.45 + 0.35 * awareness)
    - c.sidelineBias * o.sideline
    - c.focusNoise * (1 - awareness) * (0.5 + o.readIndex * 0.12);
}

/** Pick the strongest option. Awareness sharpens the estimate and reduces order/noise bias. */
export function chooseQuarterback(options: readonly QuarterbackOption[], context: QuarterbackContext): QuarterbackChoice | null {
  let best: QuarterbackChoice | null = null;
  for (const o of options) {
    if (!o.eligible) continue;
    const score = quarterbackScore(o, context);
    if (!best || score > best.score) best = { id: o.id, value: score, score };
  }
  return best;
}

/** Value-weighted target probabilities, with awareness sharpening the distribution. */
export function quarterbackWeights(options: readonly QuarterbackOption[], context: QuarterbackContext): Array<{ id: number; weight: number }> {
  const scored = options.filter((o) => o.eligible).map((o) => ({ id: o.id, score: quarterbackScore(o, context) }));
  if (!scored.length) return [];
  let max = scored[0].score;
  for (let i = 1; i < scored.length; i++) if (scored[i].score > max) max = scored[i].score;
  const sharp = 0.72 + context.awareness * 1.15;
  const weights = scored.map((x) => {
    const diff = (max - x.score) * sharp;
    return { id: x.id, weight: 1 / (1 + diff * diff) };
  });
  const total = weights.reduce((sum, x) => sum + x.weight, 0);
  if (total <= 0) return weights.map((x) => ({ id: x.id, weight: 1 / weights.length }));
  return weights.map((x) => ({ id: x.id, weight: x.weight / total }));
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
