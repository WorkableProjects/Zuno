/**
 * Custom plays: a user-authored library that the live game can call exactly like a built-in play.
 *
 *  - Every play stores the full plan (`PlayPlan` for offense, `DefPlan` for defense) and is simulated exactly as drawn.
 *    The formation, personnel, type and concept fields next to it are for lists, filters and the quick engine.
 *  - Plays saved before 6.0 have no plan. Reading one builds it from the concept and any drawn routes.
 *  - Storage is a plain JSON array: `career.customPlays?: CustomPlay[]`. Every function here is pure
 *    (list in, list out) so the career save can store the result directly.
 *  - The AI may call a play only when the author marked it (`aiEligible`) and the caller passes custom plays to the
 *    coordinator (aiOffCall/aiDefCall `opts.custom`).
 *  - Parsing is defensive: invalid entries are dropped one by one and reported, never thrown.
 */
import {
  CALLABLE_TYPES,
  DEF_CALLS,
  DEF_CATALOG,
  DEF_PACKAGES,
  FORMATIONS,
  GAPS,
  OFF_CATALOG,
  TRICK_CATALOG,
  PERSONNELS,
  SHELLS,
  conceptsForType,
  defGroup,
  defTags,
  findBuiltinDef,
  findBuiltinOff,
  gapsForConcept,
  isBuiltinDefName,
  isBuiltinOffName,
  nameKey,
  offGroup,
  offTags,
  validateDefensivePlay,
  validateOffensivePlay,
  type DefPlayDef,
  type OffPlayDef,
  type ValidationIssue,
} from "./gmPlayCatalog";
import { MAX_CUSTOM_PLAYS } from "../../game-files/schema/gridiron";
import { describePlan, readDefPlan, readPlan } from "./plays/planData";
import { align, buildDefense, buildPlan } from "./sim/plan/build";
import type { DefPlan, PlayPlan } from "./sim/plan/types";
import { readSpecial } from "./plays/specialData";
import { checkSpecial, SPECIAL_BOOK, specialById, specialText, standard, USE_NAME, type SpecialPlan, type SpecialUse } from "./sim/plan/special";
import { conceptFromRoutes, routeReceivers, sanitizeRoutes } from "./gmRoutes";
import type { Coverage, DefBlitz, DefCall, DefCallFull, DefCover, DefFront, DefPackage, DefStunt, Formation, Personnel, PlayType } from "./gmTypes";

export const CUSTOM_PLAY_SCHEMA_VERSION = 2;
/** One limit for the game and the file format. */
export { MAX_CUSTOM_PLAYS };
export const NAME_MIN = 2;
export const NAME_MAX = 32;
export const TAGLINE_MAX = 80;

export type PlayUnit = "offense" | "defense" | "special";

/** What a named defense says beyond package, call and shell. All optional: older saves have none of it. */
export type NamedDef = Pick<DefCallFull, "front" | "cover" | "blitz" | "stunt" | "spy" | "press">;
export const DEF_FRONTS: readonly DefFront[] = ["4-3", "3-4", "Bear", "46", "Tite", "Quarter"];
export const DEF_COVERS: readonly DefCover[] = ["0", "1", "1 Robber", "2", "2 Man", "Tampa 2", "3", "3 Match", "4", "6", "8", "Prevent"];
export const DEF_BLITZES: readonly DefBlitz[] = ["a-gap", "double-a", "sam", "edge", "corner", "nickel", "safety", "overload", "fire", "sim", "run"];
export const DEF_STUNTS: readonly DefStunt[] = ["tex", "et", "twist", "pinch", "slant-strong", "slant-weak"];

/** Only the known fields with known values, so nothing else can come in from a file. */
export function namedOf(v: object): NamedDef {
  const o = v as Record<string, unknown>;
  const pick = <T extends string>(list: readonly T[], x: unknown) => list.find((y) => y === x);
  const front = pick(DEF_FRONTS, o.front);
  const cover = pick(DEF_COVERS, o.cover);
  const blitz = pick(DEF_BLITZES, o.blitz);
  const stunt = pick(DEF_STUNTS, o.stunt);
  return { ...(front ? { front } : {}), ...(cover ? { cover } : {}), ...(blitz ? { blitz } : {}), ...(stunt ? { stunt } : {}), ...(o.spy === true ? { spy: true } : {}), ...(o.press === true ? { press: true } : {}) };
}

const MAN_COVERS: readonly DefCover[] = ["0", "1", "1 Robber", "2 Man"];
/** After the drawing has been changed by hand: keeps the names that still describe it and drops the ones it contradicts. */
export function fitNamed(plan: DefPlan, named: NamedDef): NamedDef {
  const out = { ...named };
  const man = plan.players.flatMap((p) => (p.job.do === "man" ? [p.job] : []));
  const rushers = plan.players.filter((p) => p.job.do === "rush").length;
  if (out.cover && MAN_COVERS.includes(out.cover) !== man.length >= 3) delete out.cover;
  if (out.blitz && out.blitz !== "sim" && rushers < 5) delete out.blitz;
  if (plan.players.some((p) => p.job.do === "spy")) out.spy = true;
  else delete out.spy;
  if (man.length) { if (man.some((j) => j.press)) out.press = true; else delete out.press; }
  return out;
}

interface CustomBase {
  /** Stable, namespaced id: "custom-off-<slug>" / "custom-def-<slug>". Never collides with a built-in id. */
  id: string;
  unit: PlayUnit;
  name: string;
  /** Informational only (shown on the card, no simulation effect). */
  tagline: string;
  /** Disabled plays are kept in the library but hidden from the live-game picker. */
  enabled: boolean;
  /** Coordinator may call this play. Honoured only when the caller passes custom plays to the AI. */
  aiEligible: boolean;
  /** Schema version this entry was written with. */
  schema: number;
  /** Edit counter (informational). */
  rev: number;
  /** Id of the built-in play it was copied from, if any (informational). */
  basedOn?: string;
}

export interface CustomOffPlay extends CustomBase {
  unit: "offense";
  formation: Formation;
  personnel: Personnel;
  type: PlayType;
  concept: string;
  gap?: "A" | "B" | "C" | "D";
  side: -1 | 1;
  /** 5.0 drawings, kept so older versions can still show them. `plan` is what is played. */
  routes?: import("./gmTypes").CustomRoutes;
  /** 6.0: the play itself. */
  plan: PlayPlan;
}

export interface CustomDefPlay extends CustomBase, NamedDef {
  unit: "defense";
  pkg: DefPackage;
  call: DefCall;
  shell: Coverage;
  /** 6.0: the call itself. */
  plan: DefPlan;
}

/** A punt, a kick or what the team does about one. */
export interface CustomSpecialPlay extends CustomBase {
  unit: "special";
  use: SpecialUse;
  plan: SpecialPlan;
}

export type CustomPlay = CustomOffPlay | CustomDefPlay | CustomSpecialPlay;

/** Editable shape used by forms. Everything optional so a half-filled form is representable. */
export interface CustomPlayDraft extends NamedDef {
  unit: PlayUnit;
  name?: string;
  tagline?: string;
  enabled?: boolean;
  aiEligible?: boolean;
  basedOn?: string;
  formation?: Formation;
  personnel?: Personnel;
  type?: PlayType;
  concept?: string;
  gap?: "A" | "B" | "C" | "D";
  side?: -1 | 1;
  /** 5.0: drawn routes (offense pass plays only). */
  routes?: import("./gmTypes").CustomRoutes;
  pkg?: DefPackage;
  call?: DefCall;
  shell?: Coverage;
  /** 6.0: the drawn play. Left out, one is built from the fields above. */
  plan?: PlayPlan;
  defPlan?: DefPlan;
  /** Special teams: when it is used, and the drawing. */
  use?: SpecialUse;
  special?: SpecialPlan;
}

/** The men a team without its own depth chart puts on the field for a package, front to back. */
export const PACKAGE_ROLES: Record<DefPackage, string[]> = {
  Base: ["DL", "DL", "DL", "DL", "LB", "LB", "LB", "CB", "CB", "FS", "SS"],
  Nickel: ["DL", "DL", "DL", "DL", "LB", "LB", "CB", "CB", "NB", "FS", "SS"],
  Dime: ["DL", "DL", "DL", "EDGE", "LB", "CB", "CB", "NB", "NB", "FS", "SS"],
  "Goal Line": ["DL", "DL", "DL", "EDGE", "LB", "LB", "LB", "CB", "CB", "FS", "SS"],
};

/** Old drawings were made against a fixed set of receiver spots. Move them to where the man lines up now, same shape. */
export function movedRoutes(f: Formation, p: Personnel, side: -1 | 1, routes: import("./gmTypes").CustomRoutes): import("./gmTypes").CustomRoutes {
  const now = align(f, p, side).slice(7);
  return routeReceivers(f, p).map((slot, n) => {
    const at = now[n];
    const mine = routes[n];
    if (!mine?.length || !at) return null;
    const turn = Math.sign(at.x) === Math.sign(slot.x) ? 1 : -1;
    return mine.map((q) => ({ x: Math.min(25, Math.max(-25, at.x + (q.x - slot.x) * turn)), y: q.y }));
  });
}

/** The plan for a play described only by its fields: what built-in plays use, plus any 5.0 drawing. */
export function planFromFields(p: { id?: string; name?: string; formation: Formation; personnel: Personnel; type: PlayType; concept: string; gap?: "A" | "B" | "C" | "D"; side: -1 | 1; routes?: import("./gmTypes").CustomRoutes }): PlayPlan {
  const call = { formation: p.formation, personnel: p.personnel, type: p.type, concept: p.concept, gap: p.gap, side: p.side, playId: p.id, label: p.name };
  return readPlan(buildPlan(call, p.routes && movedRoutes(p.formation, p.personnel, p.side, p.routes)))!;
}

/** The look a defense is drawn against until the coach picks another. */
export const STANDARD_LOOK = { formation: "Shotgun", personnel: "11", type: "medium", concept: "Dig", side: 1 } as const;
export function defPlanFromFields(p: DefCallFull & { name?: string }): DefPlan {
  const { name: _n, ...call } = p;
  const plan = buildDefense(call, buildPlan({ ...STANDARD_LOOK }), PACKAGE_ROLES[p.pkg], () => 0.45);
  return readDefPlan({ ...plan, name: p.name ?? plan.name, against: { formation: STANDARD_LOOK.formation, personnel: STANDARD_LOOK.personnel, side: 1 } })!;
}

/** Clean drawn routes for a formation/personnel/type: none for runs, capped to the formation's receivers. */
export function cleanRoutesFor(f: Formation | undefined, p: Personnel | undefined, t: PlayType | undefined, routes: unknown): import("./gmTypes").CustomRoutes | undefined {
  if (t === "run" || !f || !p) return undefined;
  const r = sanitizeRoutes(routes);
  if (!r) return undefined;
  const out = sanitizeRoutes(r.slice(0, routeReceivers(f, p).length));
  return out;
}

/** The concept a draft's routes resolve to (legal for its formation, personnel and type), or null without routes. */
export function routeConceptOf(d: { formation?: Formation; personnel?: Personnel; type?: PlayType; concept?: string; routes?: unknown }): string | null {
  const r = cleanRoutesFor(d.formation, d.personnel, d.type, d.routes);
  if (!r || !d.type) return null;
  const c = conceptFromRoutes(d.type, r);
  return d.formation && d.personnel && conceptsFor(d.formation, d.personnel, d.type).includes(c) ? c : null;
}

/** Which draft fields change the simulation, and which are display-only. For the editor UI. */
export const SIMULATION_FIELDS: Record<PlayUnit, readonly string[]> = {
  offense: ["formation", "personnel", "type", "concept", "gap", "side"],
  defense: ["pkg", "call", "shell", "front", "cover", "blitz", "stunt", "spy", "press"],
  special: ["use"],
};
export const INFORMATIONAL_FIELDS: readonly string[] = ["name", "tagline", "enabled", "aiEligible"];

export type FieldErrors = Record<string, string>;
export type CustomResult = { ok: true; plays: CustomPlay[]; play: CustomPlay } | { ok: false; errors: FieldErrors };
export type ValidateResult = { ok: true; play: CustomPlay; errors: FieldErrors } | { ok: false; errors: FieldErrors };

// ---------------------------------------------------------------------------
// Names and ids

export const cleanName = (s: unknown): string => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 '.\-/&()+]*$/;

export function slugify(name: string): string {
  const s = nameKey(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s || "play";
}

const prefix = (unit: PlayUnit) => (unit === "offense" ? "custom-off-" : unit === "defense" ? "custom-def-" : "custom-st-");
const isSpecialName = (name: string) => SPECIAL_BOOK.some((d) => nameKey(d.plan.name) === nameKey(name));

/** Deterministic id: slug of the name, suffixed -2, -3... until unused. */
export function makeCustomId(unit: PlayUnit, name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = prefix(unit) + slugify(name);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

function nameTaken(unit: PlayUnit, name: string, plays: readonly CustomPlay[], ignoreId?: string): boolean {
  const key = nameKey(name);
  if (isBuiltinNameFor(unit, name)) return true;
  return plays.some((p) => p.unit === unit && p.id !== ignoreId && nameKey(p.name) === key);
}

/** First free name of the form "Base", "Base 2", "Base 3"... */
export function uniqueName(unit: PlayUnit, base: string, plays: readonly CustomPlay[], ignoreId?: string): string {
  const root = cleanName(base).slice(0, NAME_MAX - 3) || "Custom Play";
  let name = cleanName(base).slice(0, NAME_MAX) || "Custom Play";
  for (let n = 2; nameTaken(unit, name, plays, ignoreId); n++) name = `${root} ${n}`;
  return name;
}

// ---------------------------------------------------------------------------
// Validation

function issuesToErrors(issues: ValidationIssue[]): FieldErrors {
  const e: FieldErrors = {};
  for (const i of issues) if (!e[i.field]) e[i.field] = i.message;
  return e;
}

/**
 * Validate a draft against the engine rules and the existing library.
 * `editingId` excludes that play from the name-uniqueness check. On success `play` is fully normalised;
 * its id is taken from `editingId` when given, else generated.
 */
export function validateCustomPlay(draft: CustomPlayDraft, existing: readonly CustomPlay[] = [], editingId?: string): ValidateResult {
  const errors: FieldErrors = {};
  const unit = draft.unit;
  if (unit !== "offense" && unit !== "defense" && unit !== "special") return { ok: false, errors: { unit: "Choose offense or defense." } };
  const name = cleanName(draft.name);
  if (name.length < NAME_MIN) errors.name = `Name must be at least ${NAME_MIN} characters.`;
  else if (name.length > NAME_MAX) errors.name = `Name must be ${NAME_MAX} characters or fewer.`;
  else if (!NAME_RE.test(name)) errors.name = "Use letters, numbers, spaces and - ' . / & ( ) + only.";
  else if (nameTaken(unit, name, existing, editingId)) errors.name = isBuiltinNameFor(unit, name) ? "That name is used by a built-in play." : "You already have a play with that name.";
  const tagline = typeof draft.tagline === "string" ? draft.tagline.replace(/\s+/g, " ").trim() : "";
  if (tagline.length > TAGLINE_MAX) errors.tagline = `Description must be ${TAGLINE_MAX} characters or fewer.`;
  if (!editingId && existing.length >= MAX_CUSTOM_PLAYS) errors.name = `Library is full (${MAX_CUSTOM_PLAYS} custom plays). Delete one first.`;

  const prior = editingId ? existing.find((p) => p.id === editingId) : undefined;
  const base = { name, tagline, enabled: draft.enabled !== false, aiEligible: draft.aiEligible === true, schema: CUSTOM_PLAY_SCHEMA_VERSION, rev: (prior?.rev ?? 0) + (prior ? 1 : 1) };
  const basedOn = draft.basedOn ?? prior?.basedOn;
  const id = prior?.id ?? makeCustomId(unit, name || "play", [...existing.map((p) => p.id), ...OFF_CATALOG.map((p) => p.id), ...TRICK_CATALOG.map((p) => p.id), ...DEF_CATALOG.map((p) => p.id)]);

  if (unit === "offense") {
    const plan = draft.plan ? readPlan(draft.plan) : null;
    if (draft.plan && !plan) errors.plan = "This play is damaged and can't be read.";
    const as = plan && describePlan(plan);
    // A drawn play is described by its drawing. The type the author picked stands as long as it agrees on run or pass.
    const type = as ? (draft.type && (draft.type === "run") === (as.type === "run") ? draft.type : as.type) : draft.type;
    const formation = (plan?.formation as Formation | undefined) ?? draft.formation;
    const personnel = (plan?.personnel as Personnel | undefined) ?? draft.personnel;
    const routes = cleanRoutesFor(formation, personnel, type, draft.routes);
    const concept = plan ? cleanName(draft.concept).slice(0, 40) || "Custom" : (routeConceptOf({ ...draft, routes }) ?? draft.concept);
    const call = { formation, personnel, type, concept, gap: draft.gap ?? (type === "run" ? as?.gap : undefined), side: draft.side ?? as?.side ?? 1, ...(plan ? { plan } : {}) };
    Object.assign(errors, { ...issuesToErrors(validateOffensivePlay(call)), ...errors });
    if (Object.keys(errors).length) return { ok: false, errors };
    const fields = { formation: formation!, personnel: personnel!, type: type!, concept: concept!, ...(call.gap && type === "run" ? { gap: call.gap } : {}), side: call.side, ...(routes ? { routes } : {}) };
    const play: CustomOffPlay = { ...base, id, unit, ...(basedOn ? { basedOn } : {}), ...fields, plan: { ...(plan ?? planFromFields({ ...fields, name })), id, name } };
    return { ok: true, play, errors };
  }
  if (unit === "special") {
    const plan = readSpecial(draft.special ?? (draft.use ? standard(draft.use) : null));
    if (!plan) return { ok: false, errors: { ...errors, plan: "This play is damaged and can't be read." } };
    const wrong = checkSpecial(plan)[0];
    if (wrong) errors.plan ??= wrong.message;
    if (Object.keys(errors).length) return { ok: false, errors };
    const play: CustomSpecialPlay = { ...base, id, unit, ...(basedOn ? { basedOn } : {}), use: plan.use, plan: { ...plan, id, name } };
    return { ok: true, play, errors };
  }
  const plan = draft.defPlan ? readDefPlan(draft.defPlan) : null;
  if (draft.defPlan && !plan) errors.plan = "This call is damaged and can't be read.";
  const call = { pkg: draft.pkg, call: draft.call, shell: draft.shell, ...(plan ? { plan } : {}) };
  Object.assign(errors, { ...issuesToErrors(validateDefensivePlay(call)), ...errors });
  if (Object.keys(errors).length) return { ok: false, errors };
  const fields = { pkg: call.pkg!, call: call.call!, shell: call.shell!, ...namedOf(draft) };
  const play: CustomDefPlay = { ...base, id, unit, ...(basedOn ? { basedOn } : {}), ...fields, plan: { ...(plan ?? defPlanFromFields({ ...fields, name })), name } };
  return { ok: true, play, errors };
}

const isBuiltinNameFor = (unit: PlayUnit, name: string) => (unit === "offense" ? isBuiltinOffName(name) : unit === "defense" ? isBuiltinDefName(name) : isSpecialName(name));

// ---------------------------------------------------------------------------
// Drafts

/** A valid starting draft for a new play, with a unique name. */
export function newCustomPlayDraft(unit: PlayUnit, existing: readonly CustomPlay[] = [], use: SpecialUse = "punt"): CustomPlayDraft {
  if (unit === "special") return { unit, use, special: standard(use), name: uniqueName(unit, `My ${USE_NAME[use]}`, existing), tagline: "", enabled: true, aiEligible: false };
  const name = uniqueName(unit, unit === "offense" ? "Custom Pass" : "Custom Call", existing);
  if (unit === "offense") return { unit, name, tagline: "", enabled: true, aiEligible: false, formation: "Shotgun", personnel: "11", type: "short", concept: "Slant-Flat", side: 1 };
  return { unit, name, tagline: "", enabled: true, aiEligible: false, pkg: "Nickel", call: "Zone", shell: "Cover 3" };
}

/** A new play of one kind: a sound, plain one to draw over, named after its kind. */
export function newPlayOf(unit: PlayUnit, type: { label: string; from: string; use?: SpecialUse }, existing: readonly CustomPlay[] = []): CustomPlayDraft {
  const d = (type.use ? null : draftFromBuiltIn(type.from, existing)) ?? newCustomPlayDraft(unit, existing, type.use);
  return { ...d, name: uniqueName(unit, `My ${type.label}`, existing), tagline: "" };
}

/** Draft from an existing custom play (for editing). */
export function draftFromCustom(play: CustomPlay): CustomPlayDraft {
  const { id: _id, schema: _s, rev: _r, plan, ...rest } = play;
  if (play.unit === "special") return { ...rest, special: play.plan } as CustomPlayDraft;
  return play.unit === "offense" ? { ...rest, plan: play.plan } : { ...rest, defPlan: plan as DefPlan };
}

/** Copy a built-in play into an editable draft with a unique name. */
export function draftFromBuiltIn(builtInId: string, existing: readonly CustomPlay[] = []): CustomPlayDraft | null {
  const o = OFF_CATALOG.find((p) => p.id === builtInId) ?? TRICK_CATALOG.find((p) => p.id === builtInId);
  if (o) return { unit: "offense", name: uniqueName("offense", `My ${o.name}`, existing), tagline: o.tagline.slice(0, TAGLINE_MAX), enabled: true, aiEligible: false, basedOn: o.id, formation: o.call.formation, personnel: o.call.personnel, type: o.call.type, concept: o.call.concept, gap: o.call.gap, side: 1, ...(o.call.plan ? { plan: o.call.plan } : {}) };
  const s = specialById(builtInId);
  if (s) return { unit: "special", use: s.use, special: s, name: uniqueName("special", `My ${s.name}`.replace("My Fake:", "Fake,").replace(/[^A-Za-z0-9 '.\-/&()+]/g, ""), existing), tagline: (SPECIAL_BOOK.find((x) => x.plan === s)?.tagline ?? "").slice(0, TAGLINE_MAX), enabled: true, aiEligible: false, basedOn: s.id };
  const d = DEF_CATALOG.find((p) => p.id === builtInId);
  if (d) return { unit: "defense", name: uniqueName("defense", `My ${d.name}`, existing), tagline: d.tagline.slice(0, TAGLINE_MAX), enabled: true, aiEligible: false, basedOn: d.id, pkg: d.call.pkg, call: d.call.call, shell: d.call.shell, ...namedOf(d.call), ...(d.like ? { defPlan: defPlanFromFields({ ...d.call, name: d.name }) } : {}) };
  return null;
}

/**
 * Apply a field change to a draft and repair dependent fields so the draft stays valid
 * (e.g. changing type picks a concept of that type; changing concept picks a legal gap;
 * changing formation picks legal personnel). Intended for controlled forms.
 */
export function patchDraft(draft: CustomPlayDraft, patch: Partial<CustomPlayDraft>): CustomPlayDraft {
  const d: CustomPlayDraft = { ...draft, ...patch };
  // Changing what the play is makes the old drawing stale; a new one is built from the fields.
  if (!("plan" in patch) && ["formation", "personnel", "type", "concept", "gap", "side", "routes"].some((k) => k in patch)) delete d.plan;
  if (!("defPlan" in patch) && SIMULATION_FIELDS.defense.some((k) => k in patch)) delete d.defPlan;
  if (d.plan || d.defPlan || d.unit === "special") return d;
  if (d.unit === "offense") {
    const f = d.formation ?? "Shotgun";
    const allowedP = personnelFor(f);
    if (!d.personnel || !allowedP.includes(d.personnel)) d.personnel = allowedP[0];
    const types = typesFor(f, d.personnel);
    if (!d.type || !types.includes(d.type)) d.type = types[0];
    const concepts = conceptsFor(f, d.personnel, d.type);
    if (!d.concept || !concepts.includes(d.concept)) d.concept = concepts[0];
    if (d.type === "run") {
      const gaps = gapsForConcept(d.concept);
      if (!d.gap || !gaps.includes(d.gap)) d.gap = gaps[0];
    } else delete d.gap;
    if (d.side !== -1 && d.side !== 1) d.side = 1;
    const routes = cleanRoutesFor(d.formation, d.personnel, d.type, d.routes);
    if (routes) {
      d.routes = routes;
      d.concept = routeConceptOf(d) ?? d.concept;
    } else delete d.routes;
  } else {
    const pkgCalls = DEF_PACKAGES.includes(d.pkg as DefPackage) ? (d.pkg as DefPackage) : "Base";
    d.pkg = pkgCalls;
    const calls = callsFor(d.pkg);
    if (!d.call || !calls.includes(d.call)) d.call = calls[0];
    const shells = shellsFor(d.call);
    if (!d.shell || !shells.includes(d.shell)) d.shell = shells[0];
  }
  return d;
}

/** Option lists for dependent dropdowns (only legal values are offered). */
export function personnelFor(f: Formation): Personnel[] {
  return PERSONNELS.filter((p) => validateOffensivePlay({ formation: f, personnel: p, type: firstType(f, p), concept: "x" }).every((i) => i.field !== "personnel"));
}
export function typesFor(f: Formation, p: Personnel): PlayType[] {
  return CALLABLE_TYPES.filter((t) => !validateOffensivePlay({ formation: f, personnel: p, type: t, concept: "x" }).some((i) => i.field === "type"));
}
export function conceptsFor(f: Formation, p: Personnel, t: PlayType): string[] {
  return conceptsForType(t).filter((c) => !validateOffensivePlay({ formation: f, personnel: p, type: t, concept: c, gap: t === "run" ? gapsForConcept(c)[0] : undefined }).length);
}
function firstType(f: Formation, p: Personnel): PlayType {
  return CALLABLE_TYPES.find((t) => !validateOffensivePlay({ formation: f, personnel: p, type: t, concept: "x" }).some((i) => i.field === "type")) ?? "short";
}
export function callsFor(pkg: DefPackage): DefCall[] {
  return DEF_CALLS.filter((c) => !validateDefensivePlay({ pkg, call: c, shell: "Cover 3" }).some((i) => i.field === "call"));
}
export function shellsFor(call: DefCall): Coverage[] {
  return SHELLS.filter((s) => !validateDefensivePlay({ pkg: "Base", call, shell: s }).some((i) => i.field === "shell"));
}
export { GAPS, FORMATIONS, PERSONNELS, CALLABLE_TYPES, DEF_PACKAGES, DEF_CALLS, SHELLS };

// ---------------------------------------------------------------------------
// Library operations (pure: list in, new list out)

export function createCustomPlay(list: readonly CustomPlay[], draft: CustomPlayDraft): CustomResult {
  const r = validateCustomPlay(draft, list);
  if (!r.ok) return r;
  return { ok: true, plays: [...list, r.play], play: r.play };
}

export function updateCustomPlay(list: readonly CustomPlay[], id: string, draft: CustomPlayDraft): CustomResult {
  const prior = list.find((p) => p.id === id);
  if (!prior) return { ok: false, errors: { id: "That play no longer exists." } };
  if (prior.unit !== draft.unit) return { ok: false, errors: { unit: "A play cannot switch between offense and defense." } };
  const r = validateCustomPlay(draft, list, id);
  if (!r.ok) return r;
  return { ok: true, plays: list.map((p) => (p.id === id ? r.play : p)), play: r.play };
}

export function deleteCustomPlay(list: readonly CustomPlay[], id: string): CustomPlay[] {
  return list.filter((p) => p.id !== id);
}

export function setCustomPlayEnabled(list: readonly CustomPlay[], id: string, enabled: boolean): CustomPlay[] {
  return list.map((p) => (p.id === id ? { ...p, enabled } : p));
}

/** Duplicate a custom play. The copy gets a unique "<name> 2" style name, a new id, and is not AI-eligible. */
export function duplicateCustomPlay(list: readonly CustomPlay[], id: string): CustomResult {
  const src = list.find((p) => p.id === id);
  if (!src) return { ok: false, errors: { id: "That play no longer exists." } };
  const draft = { ...draftFromCustom(src), name: uniqueName(src.unit, `${src.name} Copy`, list), aiEligible: false };
  return createCustomPlay(list, draft);
}

// ---------------------------------------------------------------------------
// Catalog entries

export function customToOffDef(p: CustomOffPlay): OffPlayDef {
  const plan = p.plan ?? planFromFields(p);
  const call: OffPlayDef["call"] & { routes?: unknown } = { formation: p.formation, personnel: p.personnel, type: p.type, concept: p.concept, ...(p.gap ? { gap: p.gap } : {}), side: p.side, playId: p.id, label: p.name, ...(p.routes ? { routes: p.routes } : {}), plan };
  return { id: p.id, origin: "custom", name: p.name, tagline: p.tagline || `Your own play from ${p.formation}, ${p.personnel} personnel.`, call, group: plan.kind === "trick" || plan.trick ? "Trick" : offGroup(call), tags: offTags(call), ai: p.enabled && p.aiEligible };
}

export function customToDefDef(p: CustomDefPlay): DefPlayDef {
  const call: DefPlayDef["call"] = { pkg: p.pkg, call: p.call, shell: p.shell, ...namedOf(p), playId: p.id, label: p.name, plan: p.plan ?? defPlanFromFields(p) };
  return { id: p.id, origin: "custom", name: p.name, tagline: p.tagline || `Your own ${p.pkg.toLowerCase()} call, ${p.shell}.`, call, group: defGroup(call), tags: defTags(call), ai: p.enabled && p.aiEligible };
}

/** One special teams play on the lists: built in or the coach's own. */
export interface SpecialPlayDef { id: string; origin: "builtin" | "custom"; name: string; tagline: string; use: SpecialUse; plan: SpecialPlan; ai: boolean }
export const customToSpecialDef = (p: CustomSpecialPlay): SpecialPlayDef => ({ id: p.id, origin: "custom", name: p.name, tagline: p.tagline || specialText(p.plan), use: p.use, plan: { ...p.plan, id: p.id, name: p.name }, ai: p.enabled && p.aiEligible });
export const SPECIAL_CATALOG: readonly SpecialPlayDef[] = SPECIAL_BOOK.map((d) => ({ id: d.plan.id, origin: "builtin", name: d.plan.name, tagline: d.tagline, use: d.plan.use, plan: d.plan, ai: true }));

/** What a built-in play is, for UI badges. */
export const builtinFor = { off: findBuiltinOff, def: findBuiltinDef };

// ---------------------------------------------------------------------------
// Serialization, migration, corruption handling

export interface CustomPlaysBlob {
  version: number;
  plays: CustomPlay[];
}

export interface ParseReport {
  plays: CustomPlay[];
  /** Entries that could not be kept, with why. Show to the player as "N custom plays could not be loaded". */
  dropped: Array<{ index: number; reason: string }>;
  /** True if anything was repaired/renamed/upgraded. */
  changed: boolean;
}

export function serializeCustomPlays(plays: readonly CustomPlay[]): CustomPlaysBlob {
  return { version: CUSTOM_PLAY_SCHEMA_VERSION, plays: plays.map((p) => ({ ...p })) };
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

/**
 * Read custom plays from anything a save might contain: undefined (old saves), the legacy bare array,
 * a `{version, plays}` blob, or garbage. Never throws. Unknown fields are discarded so nothing the engine
 * ignores can persist; invalid entries are dropped; duplicate ids/names are repaired deterministically.
 */
export function parseCustomPlays(raw: unknown): ParseReport {
  const out: CustomPlay[] = [];
  const dropped: ParseReport["dropped"] = [];
  let changed = false;
  let list: unknown[] = [];
  if (Array.isArray(raw)) list = raw;
  else if (raw && typeof raw === "object" && Array.isArray((raw as { plays?: unknown }).plays)) {
    list = (raw as { plays: unknown[] }).plays;
    const v = (raw as { version?: unknown }).version;
    if (v !== CUSTOM_PLAY_SCHEMA_VERSION) changed = true;
  } else if (raw !== undefined && raw !== null) dropped.push({ index: -1, reason: "Custom plays data was not a list." });
  const takenIds = new Set<string>([...OFF_CATALOG.map((p) => p.id), ...TRICK_CATALOG.map((p) => p.id), ...DEF_CATALOG.map((p) => p.id)]);
  list.forEach((entry, index) => {
    if (out.length >= MAX_CUSTOM_PLAYS) {
      dropped.push({ index, reason: "Library limit reached." });
      return;
    }
    if (!entry || typeof entry !== "object") {
      dropped.push({ index, reason: "Not an object." });
      return;
    }
    const e = entry as Record<string, unknown>;
    const unit = e.unit === "offense" || e.unit === "defense" || e.unit === "special" ? e.unit : undefined;
    if (!unit) {
      dropped.push({ index, reason: "Unknown play unit." });
      return;
    }
    // Repair the name first so a duplicate does not discard an otherwise valid play.
    let name = cleanName(str(e.name));
    if (name.length < NAME_MIN || !NAME_RE.test(name.slice(0, NAME_MAX))) {
      dropped.push({ index, reason: "Missing or invalid name." });
      return;
    }
    name = name.slice(0, NAME_MAX).trim();
    if (nameTaken(unit, name, out)) {
      name = uniqueName(unit, name, out);
      changed = true;
    }
    const saved = unit === "offense" ? readPlan(e.plan) : null;
    const savedDef = unit === "defense" ? readDefPlan(e.plan) : null;
    const savedSpecial = unit === "special" ? readSpecial(e.plan) : null;
    if (e.plan === undefined || (!saved && !savedDef && !savedSpecial)) changed = true; // built below from the older fields
    const draft: CustomPlayDraft = {
      unit,
      name,
      tagline: (str(e.tagline) ?? "").slice(0, TAGLINE_MAX),
      enabled: e.enabled !== false,
      aiEligible: e.aiEligible === true,
      basedOn: str(e.basedOn),
      formation: str(e.formation) as Formation | undefined,
      personnel: str(e.personnel) as Personnel | undefined,
      type: str(e.type) as PlayType | undefined,
      concept: str(e.concept),
      gap: str(e.gap) as CustomPlayDraft["gap"],
      side: e.side === -1 ? -1 : 1,
      routes: unit === "offense" ? sanitizeRoutes(e.routes) : undefined,
      pkg: str(e.pkg) as DefPackage | undefined,
      call: str(e.call) as DefCall | undefined,
      shell: str(e.shell) as Coverage | undefined,
      ...(unit === "defense" ? namedOf(e) : {}),
      ...(saved ? { plan: saved } : {}),
      ...(savedDef ? { defPlan: savedDef } : {}),
      ...(savedSpecial ? { special: savedSpecial, use: savedSpecial.use } : {}),
    };
    let v = validateCustomPlay(draft, out);
    // A drawing that breaks the rules is replaced by the play its fields describe, rather than losing the whole entry.
    if (!v.ok && v.errors.plan) {
      const { plan: _p, defPlan: _d, ...fields } = draft;
      v = validateCustomPlay(fields, out);
      changed = true;
    }
    if (!v.ok) {
      dropped.push({ index, reason: Object.values(v.errors)[0] ?? "Invalid play." });
      return;
    }
    let id = str(e.id);
    if (!id || !id.startsWith(prefix(unit)) || takenIds.has(id)) {
      id = makeCustomId(unit, name, takenIds);
      changed = true;
    }
    takenIds.add(id);
    const rev = typeof e.rev === "number" && Number.isFinite(e.rev) && e.rev >= 1 ? Math.floor(e.rev) : 1;
    const play = { ...v.play, id, rev, plan: v.play.unit === "defense" ? v.play.plan : { ...v.play.plan, id } } as CustomPlay;
    if (e.schema !== CUSTOM_PLAY_SCHEMA_VERSION) changed = true;
    out.push(play);
  });
  if (dropped.length) changed = true;
  return { plays: out, dropped, changed };
}

/** Read `career.customPlays` safely (old careers return []). */
export const customPlaysOf = (career: { customPlays?: unknown } | null | undefined): CustomPlay[] => parseCustomPlays(career?.customPlays).plays;

/** Return a copy of the career with the library replaced. Pure; T4 decides when to persist. */
export function withCustomPlays<C extends { customPlays?: unknown }>(career: C, plays: readonly CustomPlay[]): C {
  return { ...career, customPlays: serializeCustomPlays(plays).plays };
}

/** Export-friendly JSON string of the library (for sharing plays outside a career file). */
export const exportCustomPlaysJson = (plays: readonly CustomPlay[]): string => JSON.stringify(serializeCustomPlays(plays), null, 2);

/** Import from a JSON string. Imported plays are merged into `existing`; conflicts are renamed, ids regenerated. */
export function importCustomPlaysJson(json: string, existing: readonly CustomPlay[] = []): ParseReport & { merged: CustomPlay[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { plays: [], dropped: [{ index: -1, reason: "File is not valid JSON." }], changed: true, merged: [...existing] };
  }
  const rep = parseCustomPlays(raw);
  const merged = [...existing];
  for (const p of rep.plays) {
    if (merged.length >= MAX_CUSTOM_PLAYS) {
      rep.dropped.push({ index: -1, reason: "Library limit reached." });
      break;
    }
    const name = uniqueName(p.unit, p.name, merged);
    const id = makeCustomId(p.unit, name, [...merged.map((m) => m.id), ...OFF_CATALOG.map((b) => b.id), ...TRICK_CATALOG.map((b) => b.id), ...DEF_CATALOG.map((b) => b.id)]);
    merged.push({ ...p, name, id, plan: p.unit === "defense" ? { ...p.plan, name } : { ...p.plan, name, id } } as CustomPlay);
  }
  return { ...rep, merged };
}

// ---------------------------------------------------------------------------
// Many at once

export interface Incoming {
  key: string;
  play: CustomPlay;
  /** The file it came from. */
  from: string;
  /** `same`: you already have exactly this play. `name`: you have a different play by this name. */
  state: "new" | "same" | "name";
  /** The play of yours it matches. */
  match?: CustomPlay;
}
const drawing = (p: CustomPlay): string => {
  const { id: _i, name: _n, ...plan } = p.plan as unknown as Record<string, unknown>;
  return JSON.stringify([p.unit, plan]);
};
/** Reads any number of files and says what is in them, before anything is added. */
export function readPlayFiles(files: ReadonlyArray<{ name: string; text: string }>, existing: readonly CustomPlay[]): { plays: Incoming[]; problems: Array<{ from: string; reason: string }> } {
  const plays: Incoming[] = [];
  const problems: Array<{ from: string; reason: string }> = [];
  const mine = new Map(existing.map((p) => [drawing(p), p]));
  const seen = new Set<string>();
  files.forEach((f, n) => {
    let raw: unknown;
    try {
      raw = JSON.parse(f.text);
    } catch {
      problems.push({ from: f.name, reason: "This is not a play file." });
      return;
    }
    const rep = parseCustomPlays(raw);
    for (const d of rep.dropped) problems.push({ from: f.name, reason: d.reason });
    if (!rep.plays.length && !rep.dropped.length) problems.push({ from: f.name, reason: "There are no plays in it." });
    rep.plays.forEach((play, i) => {
      const art = drawing(play);
      // The same play in two of the files counts once.
      if (seen.has(art)) return;
      seen.add(art);
      const same = mine.get(art);
      const named = existing.find((p) => p.unit === play.unit && nameKey(p.name) === nameKey(play.name));
      plays.push({ key: `${n}-${i}`, play, from: f.name, state: same ? "same" : named ? "name" : "new", ...(same || named ? { match: same ?? named } : {}) });
    });
  });
  return { plays, problems };
}
/** Adds the chosen plays. `replace` puts one in the place of the play of yours it matches; the rest get a free name. */
export function mergePlays(existing: readonly CustomPlay[], chosen: ReadonlyArray<{ item: Incoming; replace?: boolean }>): { plays: CustomPlay[]; added: number; replaced: number; left: number } {
  let out = [...existing];
  let [added, replaced, left] = [0, 0, 0];
  for (const { item, replace } of chosen) {
    const at = replace && item.match ? out.findIndex((p) => p.id === item.match!.id) : -1;
    if (at >= 0) {
      const { id, name, enabled } = out[at];
      out[at] = { ...item.play, id, name, enabled, plan: item.play.unit === "defense" ? { ...item.play.plan, name } : { ...item.play.plan, name, id } } as CustomPlay;
      replaced++;
      continue;
    }
    if (out.length >= MAX_CUSTOM_PLAYS) { left++; continue; }
    out = importCustomPlaysJson(exportCustomPlaysJson([item.play]), out).merged;
    added++;
  }
  return { plays: out, added, replaced, left };
}
