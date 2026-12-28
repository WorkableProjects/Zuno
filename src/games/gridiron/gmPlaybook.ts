/**
 * Playbook: unified play catalog (built-in + custom), name resolution and the AI coordinators.
 *
 * - Built-in data and engine-support rules live in gmPlayCatalog.ts.
 * - Custom plays live in gmCustomPlays.ts and reach the catalog via `getOffensivePlays(career)`.
 * - The coordinators themselves are in sim/brain/coach.ts; aiOffCall and aiDefCall ask them for a call between average teams.
 *   They are deterministic for a given Rng. Custom plays are only considered when the caller passes `opts.custom` AND the play is `aiEligible` and enabled.
 */
import { customPlaysOf, customToDefDef, customToOffDef, customToSpecialDef, SPECIAL_CATALOG, type SpecialPlayDef, type CustomPlay } from "./gmCustomPlays";
import {
  DEF_CATALOG,
  OFF_CATALOG,
  CLOCK_CATALOG,
  TRICK_CATALOG,
  findBuiltinDef,
  findBuiltinOff,
  validateDefensivePlay,
  validateOffensivePlay,
  type DefCallEx,
  type DefPlayDef,
  type OffCallEx,
  type OffPlayDef,
} from "./gmPlayCatalog";
import type { Rng } from "./gmRandom";
import { callDefense, callOffense, type Tendencies } from "./sim/brain/coach";
import type { Coverage, DefCallFull, GamePlan, OffCall, OffScheme, Weather } from "./gmTypes";

export { DEF_CATALOG, OFF_CATALOG, validateDefensivePlay, validateOffensivePlay };
export type { DefPlayDef, OffPlayDef, OffCallEx, DefCallEx };

/** Flat v2-compatible lists (call fields + name). Prefer getOffensivePlays/getDefensivePlays. */
export const OFF_PLAYS: Array<OffCall & { name: string }> = OFF_CATALOG.map((p) => ({ name: p.name, ...p.call }));
export const DEF_PLAYS: Array<DefCallFull & { name: string }> = DEF_CATALOG.map((p) => ({ name: p.name, ...p.call }));

// ---------------------------------------------------------------------------
// Unified catalog API

export interface CatalogOptions {
  /** Include custom plays the player switched off (for the library/editor). Default false. */
  includeDisabled?: boolean;
}

type CareerLike = { customPlays?: unknown } | null | undefined;

/** Plays from outside the save: the ones on the player's profile (see ./gmShop, which lends them here). */
let lent: (own: readonly CustomPlay[]) => CustomPlay[] = () => [];
export const lendPlays = (f: typeof lent) => { lent = f; };
export const lentPlays = (career: CareerLike): CustomPlay[] => lent(customPlaysOf(career));
function customsFor(career: CareerLike, includeDisabled?: boolean): CustomPlay[] {
  const own = customPlaysOf(career);
  return [...own, ...lent(own)].filter((p) => includeDisabled || p.enabled);
}

/** Built-in offensive plays, then the trick plays, followed by the career's valid, enabled custom plays. Never empty. */
export function getOffensivePlays(career?: CareerLike, opts: CatalogOptions = {}): OffPlayDef[] {
  const customs = customsFor(career, opts.includeDisabled).flatMap((p) => (p.unit === "offense" ? [customToOffDef(p)] : []));
  return [...OFF_CATALOG, ...TRICK_CATALOG, ...CLOCK_CATALOG, ...customs];
}

export function getDefensivePlays(career?: CareerLike, opts: CatalogOptions = {}): DefPlayDef[] {
  const customs = customsFor(career, opts.includeDisabled).flatMap((p) => (p.unit === "defense" ? [customToDefDef(p)] : []));
  return [...DEF_CATALOG, ...customs];
}

/** The OffCall to hand to the engine for a catalog entry. */
/** Special teams plays: the coach's own first, then the book. */
export function getSpecialPlays(career?: CareerLike, opts: CatalogOptions = {}): SpecialPlayDef[] {
  return [...customsFor(career ?? {}, opts.includeDisabled).flatMap((p) => (p.unit === "special" ? [customToSpecialDef(p)] : [])), ...SPECIAL_CATALOG];
}
export const offCallFor = (p: OffPlayDef, side: -1 | 1 = 1): OffCallEx => ({ ...p.call, side: p.call.side ?? side });
export const defCallFor = (p: DefPlayDef): DefCallEx => ({ ...p.call });

/**
 * Display name for an offensive call. Custom calls carry their own label; otherwise match a built-in
 * (exact, then concept+formation, then concept). With `career`, a custom play's current name wins over a stale label.
 */
export function resolvePlayName(c: OffCall & { playId?: string; label?: string }, career?: CareerLike): string {
  if (c.playId && career) {
    const cur = customsFor(career, true).find((p) => p.id === c.playId);
    if (cur) return cur.name;
  }
  if (c.label) return c.label;
  return findBuiltinOff(c)?.name ?? c.concept;
}

export function resolveDefensiveName(c: DefCallFull & { playId?: string; label?: string }, career?: CareerLike): string {
  if (c.playId && career) {
    const cur = customsFor(career, true).find((p) => p.id === c.playId);
    if (cur) return cur.name;
  }
  if (c.label) return c.label;
  return findBuiltinDef(c)?.name ?? `${c.shell}`;
}

export const playName = (c: OffCall): string => resolvePlayName(c);
export const defName = (c: DefCallFull): string => resolveDefensiveName(c);

// ---------------------------------------------------------------------------
// Coordinators

export interface Situation {
  down: number;
  dist: number;
  ballOn: number; // yards from own goal
  quarter: number; // 5+ = overtime
  clock: number; // seconds left in quarter
  scoreDiff: number; // offense minus defense
  /** Optional extras. The engine may fill these in; coordinators work without them. */
  timeouts?: number; // timeouts remaining for the offense
  defTimeouts?: number;
  weather?: Weather;
}

export interface AiOptions {
  /** Custom plays the coordinator may use. Only plays with enabled && aiEligible are ever picked. Omit for built-ins only. */
  custom?: readonly CustomPlay[];
  /** Weather, if not on the Situation. */
  weather?: Weather;
  /** For the defense: the offense's game plan (pass/run lean). */
  oppPlan?: GamePlan;
  /** For the defense: the formation and personnel it can see. */
  look?: Pick<OffCall, "formation" | "personnel">;
  tendencies?: Tendencies;
}

/** Custom plays the staff may use: valid, switched on and opted in. */
function customPool(opts?: AiOptions): { off: OffPlayDef[]; def: DefPlayDef[] } {
  const off: OffPlayDef[] = [];
  const def: DefPlayDef[] = [];
  for (const p of opts?.custom ?? []) {
    if (p.unit === "offense") {
      const d = customToOffDef(p);
      if (d.ai && validateOffensivePlay(d.call).length === 0) off.push(d);
    } else if (p.unit === "defense") {
      const d = customToDefDef(p);
      if (d.ai && validateDefensivePlay(d.call).length === 0) def.push(d);
    }
  }
  return { off, def };
}

/** An offensive call for average players, from the situation alone. In a game the engine asks sim/brain/coach directly. Never returns an invalid play. */
export function aiOffCall(r: Rng, s: Situation, plan: GamePlan, scheme: OffScheme, opts?: AiOptions): OffCallEx {
  return callOffense(r, opts?.weather ? { ...s, weather: opts.weather } : s, plan, scheme, { offCustom: customPool(opts).off, tendencies: opts?.tendencies }).call;
}

/** A defensive call for average players. Never returns an invalid call. */
export function aiDefCall(r: Rng, s: Situation, plan: GamePlan, coverage: Coverage, opts?: AiOptions): DefCallEx {
  return callDefense(r, opts?.weather ? { ...s, weather: opts.weather } : s, plan, coverage, opts?.look ?? null, { defCustom: customPool(opts).def, oppPlan: opts?.oppPlan, tendencies: opts?.tendencies }).call;
}
