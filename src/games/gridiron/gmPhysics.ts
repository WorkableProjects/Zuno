/**
 * One watched play, start to finish: the engine says who is on the field and what was called, the physics plays it out in
 * a worker, and the engine applies what happened. If the physics cannot run, the quick model decides and nothing is lost.
 */
import { sameStaff } from "./sim/brain/coach";
import { jolted } from "./gmMomentum";
import { FELT, impactsOf } from "./sim/log/impacts";
import { NAMELESS } from "./sim/rules/fouls";
import { afterSnap, measured } from "./gmBody";
import { nextBallY } from "./gmBall";
import { runPlay, step, type GameState, type PlayRecord, type StepInput } from "./gmEngine";
import { hot, warm } from "./gmHot";
import { noSnap, snapInput, type SnapPlan } from "./gmSnap";
import type { OffCall, PlayScript, PlaySpec } from "./gmTypes";
import type { TakeoverEvent } from "./sim/abilities/takeover";
import type { PlayRoom } from "./sim/client";
import { toScript } from "./sim/log/script";
import { setStance, type PlayLog } from "./sim/log/playlog";
import type { PlayPlan } from "./sim/plan/types";
import type { Played } from "./sim/play/run";
import { starOf } from "./gmStars";
import { wearOf } from "./gmGear";
import type { Film } from "./field3d/film";

export interface Snap {
  rec: PlayRecord | null;
  /** The recorded play, when the physics ran. */
  film: Film | null;
  /** The same thing for the flat view. */
  script: PlayScript | null;
  played: Played | null;
  /** Takeovers this snap switched on or off. */
  heat: TakeoverEvent[];
}
export type Call = { id: string; name: string; call: OffCall };

const resolve = (g: GameState, input: StepInput, play?: Call): PlayRecord | null => (play ? runPlay(g, play, input) : step(g, input));

/** A copy that can be stepped without touching the real game. Players and teams are only read. */
export function shadow(g: GameState): GameState {
  const { players, home, away, plays, ...rest } = g;
  const copy = { ...structuredClone(rest), players, home, away, plays: plays.slice() } as GameState;
  sameStaff(g, copy);
  return copy;
}

/**
 * Whether the next snap is one this man takes part in, with the ball on his side. It is looked up on a copy, by the same call the game
 * is about to make. Punts, kicks, kneel-downs and everything the other side does are not his.
 */
export function hisNext(g: GameState, player: number): boolean {
  if (g.review || g.phase === "final" || g.phase === "kickoff" || g.players[player]?.teamId !== (g.poss === 0 ? g.home : g.away).id) return false;
  const spec = step(shadow(g), { ask: true })?.spec;
  return !!spec && isHis(spec, player);
}
export const isHis = (spec: PlaySpec, player: number): boolean => !!spec.off && (!spec.special || spec.special === "twopoint") && spec.off.type !== "kneel" && spec.off.type !== "spike" && spec.offPlayers.some((p) => p.id === player);

/** Whether the next thing to happen belongs to a coach who keeps one side of the ball. Kickoffs are nobody's; a try after a touchdown is the offense's. */
export const onHalf = (g: Pick<GameState, "phase" | "poss">, side: 0 | 1, half: "offense" | "defense"): boolean => g.phase !== "kickoff" && g.phase !== "final" && (half === "offense" ? g.poss === side : g.poss !== side && g.phase === "play");

/** What the side with the ball is about to do on a kicking down, worked out on a copy: you see them line up, never what they called. */
export interface Lineup { kind: "punt" | "fg" | "pat" | "kickoff" | "onside" | "go" }
export function lineup(g: GameState): Lineup | null {
  if (g.review || g.phase === "final") return null;
  const look = step({ ...shadow(g), userTeam: null });
  if (!look) return null;
  const s = look.spec;
  if (s.fake) return { kind: s.fake };
  if (s.special === "punt" || s.special === "fg" || s.special === "pat" || s.special === "kickoff" || s.special === "onside") return { kind: s.special };
  return { kind: "go" };
}

/** The choices the engine made on the copy, spelled out so the real step makes the same ones. */
function decided(spec: PlaySpec, input: StepInput): StepInput {
  const out: StepInput = { ...input, kick: spec.kick, ret: spec.ret };
  if (spec.fake) return spec.fake === "pat" ? { ...out, pat: "kick" } : { ...out, fourth: spec.fake };
  switch (spec.special) {
    case "punt": return { ...out, fourth: "punt" };
    case "fg": return { ...out, fourth: "fg" };
    case "pat": return { ...out, pat: "kick" };
    case "twopoint": return { ...out, pat: "two", off: spec.off ?? undefined, def: spec.def ?? undefined };
    case "kickoff": return { ...out, onside: false };
    case "onside": return { ...out, onside: true };
    default: return { ...out, fourth: "go", off: spec.off ?? undefined, def: spec.def ?? undefined };
  }
}

const keyOf = (g: GameState) => `${g.plays.length}:${g.rs}:${g.quarter}:${g.clock}:${g.down}:${g.phase}`;
/** Plays a snap with a person in it. Null when it was called off at the line. */
export type InHand = (snap: SnapPlan, look: PlayRecord, film: (log: PlayLog, at: number) => Film) => Promise<Played | null>;
/** The snap was called off: nothing was played, and the same down is still to come. */
export class CalledOff extends Error {}
interface Ready { look: PlayRecord; snap: SnapPlan; played: Played; /** Somebody played it himself, so he has seen it. */ mine?: boolean }
/** Works out the next play without touching the game. Null when there is no snap to play. */
async function prepare(g: GameState, input: StepInput, play: Call | undefined, o: Options): Promise<Ready | null> {
  const look = resolve(shadow(g), input, play);
  if (!look) return null;
  const pen = look.spec.outcome.penalty;
  // Nobody snapped it, but somebody moved: show him do it.
  const early = noSnap(look) && pen?.by !== undefined;
  if (noSnap(look) && !early) return null;
  look.spec.ballY = nextBallY(o.prev, look.spec);
  const snap = snapInput(g, look.spec, o.week, hot(g), input.qb);
  if (!snap) return null;
  if (early) {
    const [o, d] = [look.spec.offPlayers.findIndex((p) => p.id === pen!.by), look.spec.defPlayers.findIndex((p) => p.id === pen!.by)];
    snap.input.flinch = o >= 0 ? o : d + 11;
    if (NAMELESS.has(pen!.name)) snap.input.still = true;
  }
  if (o.hands && !early && (o.takes?.(look.spec) ?? true)) {
    const played = await o.hands(snap, look, (log, at) => filmOf(g, look, log, at, snap.plan, hot(g)));
    if (!played) throw new CalledOff();
    return { look, snap, played, mine: true };
  }
  return { look, snap, played: await o.room.play(snap.input, snap.turn) };
}
/** The recording with everything the picture needs to know about who is in it. */
function filmOf(g: GameState, rec: PlayRecord, log: PlayLog, snap: number, plan: PlayPlan, burning: ReturnType<typeof hot>): Film {
  const men = [...rec.spec.offPlayers, ...rec.spec.defPlayers], sides: [0 | 1, 0 | 1] = rec.spec.offTeam === g.home.id ? [0, 1] : [1, 0];
  return { kick: !!(rec.spec.special || rec.spec.fake), people: men.map((p) => ({ ...wearOf(g.players[p.id], g.weather === "Snow"), star: starOf(g.players[p.id].abilities, burning[p.id] ?? null) })), key: rec.spec.id, log, snap, names: men.map((p) => g.players[p.id]?.last ?? p.name), plan, dir: rec.spec.dir, los: rec.spec.los, ballY: rec.spec.ballY ?? 160 / 6, sides, toGo: rec.spec.firstDownAt - rec.spec.los };
}

/** Starts on the next play while this one is being watched. Only useful when nobody has to make a call first. */
export class Ahead {
  private one: { key: string; ready: Promise<Ready | null> } | null = null;
  start(g: GameState, o: Options) {
    if (g.review || g.phase === "final" || o.room.broken) return;
    const key = keyOf(g);
    if (this.one?.key === key) return;
    const ready = prepare(g, {}, undefined, o);
    ready.catch(() => undefined);
    this.one = { key, ready };
  }
  take(g: GameState): Promise<Ready | null> | null {
    const o = this.one;
    this.one = null;
    return o && o.key === keyOf(g) ? o.ready : null;
  }
}

export interface Options {
  room: PlayRoom;
  week: number;
  prev: { spec: PlaySpec; script: PlayScript } | null;
  /** Set when somebody is playing this one himself. */
  hands?: InHand;
  /** Whether this snap is one of his. Left out, every snap is. */
  takes?: (spec: PlaySpec) => boolean;
}
/** Null when `wanted` says the game moved on while the snap was being worked out: then nothing is played. */
export async function physicsPlay(g: GameState, input: StepInput, play: Call | undefined, o: Options, ahead?: Ahead, wanted: () => boolean = () => true): Promise<Snap | null> {
  const plain = (): Snap => ({ rec: resolve(g, { ...input, ask: true }, play), film: null, script: null, played: null, heat: [] });
  if (g.review || o.room.broken) return plain();
  let ready: Ready | null;
  try {
    ready = await ((!play && !Object.keys(input).length && ahead?.take(g)) || prepare(g, input, play, o));
  } catch (e) {
    if (e instanceof CalledOff) throw e;
    return wanted() ? plain() : null;
  }
  if (!wanted()) return null;
  if (!ready) return plain();
  const { snap, played, mine } = ready;
  // As it stood when the ball was snapped: a takeover earned on this play shows from the next one.
  const burning = hot(g);
  const spec = ready.look.spec;
  // A play that never started keeps what was called on it.
  const dead = snap.input.flinch !== undefined;
  const rec = dead ? resolve(g, { ...input, ask: true }, play) : resolve(g, { ...decided(spec, input), forced: played.result }, play);
  if (!rec) return { rec, film: null, script: null, played: null, heat: [] };
  rec.spec.ballY = spec.ballY;
  rec.spec.move = played.result.facts.move ?? undefined;
  const f = played.result;
  const dir = rec.spec.dir;
  // Where the officials put the ball down, for the flat view and the next snap.
  const end = rec.spec.outcome.touchback ? null : f.facts.spot;
  const x = end === null ? (dir > 0 ? 10 + (rec.after?.ballOn ?? 50) : 110 - (rec.after?.ballOn ?? 50)) : dir > 0 ? 10 + end : 110 - end;
  const plan: PlayPlan = snap.plan;
  setStance(played.log);
  // A league that does not call it does not see it either.
  if (!rec.spec.outcome.penalty && !rec.spec.outcome.declined) played.log.events = played.log.events.filter((e) => e.kind !== "flag");
  if (!dead) for (const x of impactsOf(played.log)) if (x.power >= FELT) g.momentum = jolted(g.momentum ?? 0, x, rec.poss);
  if (!dead) afterSnap(g, rec, rec.spec.special ? [] : measured(rec, played));
  return {
    rec, played, heat: dead ? [] : warm(g, rec, played),
    film: { ...filmOf(g, rec, played.log, dead ? 99 : played.snap, plan, burning), ...(mine && !dead ? { watched: true } : {}) },
    script: toScript(played.log, rec.spec, plan, snap.def, { x, y: f.spotY }),
  };
}
