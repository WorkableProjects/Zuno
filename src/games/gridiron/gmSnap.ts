/**
 * The bridge between the rules engine and the physics. The engine decides who is on the field and what was called; this
 * turns that into a simulation input, and the simulation's film back into a result the engine can apply.
 */
import { dazedOf } from "./gmBody";
import { habitsOf, type Habits } from "./sim/brain/mind";
import { crewFor, DEAD_BALL } from "./sim/rules/fouls";
import { gritOf } from "./gmGrit";
import { gaitOf } from "./gmGait";
import { hashSeed } from "./gmRandom";
import { composureOf, playEdge } from "./gmPlays";
import { edgeOf, PERSONA_FORCE, withEdge, type Moment } from "./gmPersona";
import { caughtOn, familiarity, memoryOf } from "./sim/brain/coachMemory";
import { conditions } from "./broadcast/themes";
import { dayAt, buildUp, climateOf, dayOf, gustAt, type Day } from "./gmSky";
import { heightOf, weightOf } from "./gmPhysique";
import { letGo, tilt, type GameState, type PlayRecord } from "./gmEngine";
import type { AttrKey, Player, PlaySpec, Weather as Sky } from "./gmTypes";
import { beyond } from "./sim/abilities/beyond";
import { effectsFor, type Situation } from "./sim/abilities/effects";
import { rate } from "./sim/fast/lineups";
import { buildDefense, buildPlan, readOptions, fitToField } from "./sim/plan/build";
import { buildKick, surprise } from "./sim/plan/kicks";
import { fitSpecial } from "./sim/plan/special";
import { answers, fakeSnap, planOfSpecial } from "./gmSpecial";
import type { DefPlan, PlayPlan } from "./sim/plan/types";
import type { QbOrders } from "./sim/brain/pocket";
import type { LiveSetup } from "./sim/play/manual";
import { coverName, type DefPlayDef, type OffPlayDef } from "./gmPlayCatalog";
import { dutyOf } from "./gmBody";
import { shortName } from "./gmPlayers";
import { edge } from "./gmRules";
import type { EffectKey } from "./sim/abilities/types";
import type { Conditions, KickKind, PlayInput, RatingKey, SimPlayer } from "./sim/play/football";

const KEYS: AttrKey[] = ["spd", "str", "agi", "awr", "cat", "rte", "thp", "tas", "tam", "tad", "rbk", "pbk", "prs", "tak", "mcv", "zcv", "bcv", "kpw", "kac"];

/** How much of the field cannot be seen: fog, driving snow, a cloudburst, or dust in the air. */
const murkOf = (sky: Sky, day: Day, dusty: boolean): number => Math.max(day.fog > 0.4 ? day.fog : 0, sky === "Snow" && day.fall > 0.55 ? 0.7 * day.fall : 0, sky === "Rain" && day.fall > 0.7 ? 0.45 * day.fall : 0, sky === "Wind" && dusty ? 0.2 + 0.6 * day.gust : 0);
/** Wind, rain and snow for this game, in the same numbers the picture uses. Wind points where the air goes, in field coordinates. */
export function airOf(sky: Sky, seed: number, week: number, minutes = 0, /** The wind picks up dust here. */ dusty = false): Conditions {
  const c = conditions(sky, seed, week, minutes);
  if (!c.wind) return { wind: [0, 0, 0], wet: 0, snow: 0 };
  const speed = c.wind.mph * 0.447;
  // Eight points of the compass are plenty, and need no trigonometry.
  const d = Math.floor(((c.wind.deg % 360) / 360) * 8);
  const h = Math.SQRT1_2;
  const [x, z] = [[1, 0], [h, h], [0, 1], [-h, h], [-1, 0], [-h, -h], [0, -1], [h, -h]][d];
  const base = dayOf(sky, seed, week), day = dayAt(base, seed, week, minutes), grass = base.fall ? buildUp(base, seed, week, minutes) : { wet: day.wet, snow: 0 };
  return { wind: [x * speed, 0, z * speed], ...grass, ...(murkOf(sky, day, dusty) > 0 ? { murk: murkOf(sky, day, dusty) } : {}), ...(day.cold ? { cold: day.cold } : {}), ...(day.heat ? { heat: day.heat } : {}) };
}

const roleList = (pkg: string, base: string): string[] => {
  const lb = pkg === "Nickel" ? 2 : pkg === "Dime" ? 1 : 3;
  const cb = pkg === "Nickel" ? 3 : pkg === "Dime" ? 4 : 2;
  return ["DL", "DL", "DL", base === "3-4" ? "EDGE" : "DL", ...Array<string>(lb).fill("LB"), ...Array.from({ length: cb }, (_, i) => (i < 2 ? "CB" : "NB")), "FS", "SS"];
};

const isNight = (g: GameState) => hashSeed(g.seed, "kickoff time") % 100 >= 70;
/** The moments abilities care about, known before the snap. The rest (pressure, contact) are felt inside the play. */
export function momentOf(g: GameState, spec: PlaySpec, offense: boolean): Situation {
  const side = spec.offTeam === g.home.id ? 0 : 1;
  const mine = offense ? side : 1 - side;
  const lead = g.score[mine] - g.score[1 - mine];
  const toGo = spec.firstDownAt - spec.los, theirs = mine === 0 ? 1 : 0, before = g.plays.at(-1), scored = g.drives.filter((x) => x.result).at(-1);
  return {
    firstDown: g.down === 1, thirdLong: g.down === 3 && toGo >= 7, goalLine: spec.los >= 95, close: g.quarter >= 4 && Math.abs(lead) <= 8, level: lead === 0, blowout: Math.abs(lead) >= 17, midfield: spec.los >= 40 && spec.los <= 60,
    home: !g.neutral && mine === 0, away: !g.neutral && mine === 1, night: isNight(g), playoffs: g.playoff,
    answer: !!scored && scored.team === theirs && /^(TD|FG|Touchdown|Field goal)/i.test(scored.result), momentum: !!before && !before.spec.special && before.spec.outcome.yards >= 15,
    deep: spec.off?.type === "deep", shortYardage: toGo <= 2, redZone: spec.los >= 80, thirdDown: g.down >= 3, fourthQuarter: g.quarter >= 4, trailing: lead < 0, leading: lead > 0, backedUp: spec.los <= 12, opening: g.quarter === 1, twoMinute: (g.quarter === 2 || g.quarter >= 4) && g.clock <= 120, fourthDown: g.down === 4,
    badWeather: g.weather === "Rain" || g.weather === "Snow" || g.weather === "Wind", playAction: spec.off?.type === "playaction",
    // Worked into the body as sustained traits: they only show when the situation comes up.
    pressured: true, clean: true, onTheRun: true, contact: true, openField: true,
  };
}

/** The moment as the men feel it: where they are, how it stands and who is across from them. */
export const moodMoment = (g: GameState, side: 0 | 1): Moment => ({
  home: !g.neutral && side === 0, lead: g.score[side] - g.score[1 - side], quarter: g.quarter, playoff: g.playoff, opponent: side === 0 ? g.away.id : g.home.id,
  bad: g.weather === "Rain" || g.weather === "Snow" || g.weather === "Wind", night: isNight(g),
});

export interface SnapPlan {
  input: PlayInput;
  plan: PlayPlan;
  def: DefPlan;
  /** The offense goes toward the left end zone. */
  turn: boolean;
}

const times = (p: SimPlayer, k: EffectKey, by: number) => { p.fx = { ...p.fx, [k]: (p.fx?.[k] ?? 1) * by }; };
/** The league's sliders, as the same multipliers abilities use. Nothing is touched while they are all at 1. */
function bySliders(g: GameState, side: 0 | 1, off: SimPlayer[], dfn: SimPlayer[], run: boolean) {
  const r = g.rules;
  const attack = edge(r, side, g.mine, "offense", g.neutral) * tilt(g, side);
  const resist = edge(r, side === 0 ? 1 : 0, g.mine, "defense", g.neutral) * tilt(g, side === 0 ? 1 : 0);
  const pass = (attack * r.passing) / resist;
  const rush = (attack * r.rushing) / resist;
  if (pass !== 1) for (const p of off) {
    for (const k of ["aimShort", "aimMedium", "aimDeep"] as const) times(p, k, 1 / pass);
    times(p, "catchGrip", pass);
  }
  if (run && rush !== 1) for (const p of off) times(p, "anchor", rush ** 1.5);
  if (run && rush !== 1) for (const p of dfn) times(p, "grip", 1 / rush);
  if (resist !== 1) for (const p of dfn) times(p, "reaction", 1 / resist);
  if (r.sacks !== 1 && !run) for (const p of dfn) times(p, "handSpeed", r.sacks ** 1.5);
  if (r.turnover !== 1) {
    for (const p of off) times(p, "ballSecurity", 1 / r.turnover);
    for (const p of dfn) times(p, "catchGrip", r.turnover);
  }
}

/** What this side has been calling: the last twenty snaps, once there are eight. The other side has watched them too. */
function lately(g: GameState, side: 0 | 1): { runs?: number } {
  const team = side === 0 ? g.home.id : g.away.id, list = g.plays.filter((r) => r.spec.offTeam === team && r.spec.off && !r.spec.special).slice(-20);
  return list.length < 8 ? {} : { runs: Math.round((100 * list.filter((r) => r.spec.off!.type === "run").length) / list.length) / 100 };
}
/** What the defense has picked up about this offense by now: whom it throws to, and the move its runners love. */
function noticed(g: GameState, side: 0 | 1, onField: readonly number[]): { habits?: Habits } {
  const team = side === 0 ? g.home.id : g.away.id, mine = g.plays.filter((r) => r.spec.offTeam === team && !r.spec.special);
  const targets = mine.flatMap((r) => { const o = r.spec.outcome; return (o.kind === "complete" || o.kind === "incomplete" || o.kind === "interception") && o.targetIdx !== undefined ? [r.spec.offPlayers[o.targetIdx]?.id ?? -1] : []; });
  const h = habitsOf({ targets, moves: mine.map((r) => r.spec.move) }, onField);
  return h.favorite || h.tell ? { habits: h } : {};
}
/** `spec` is the snap the engine is about to play: who, where, which calls. */
export function snapInput(g: GameState, spec: PlaySpec, week: number, takeovers: Record<number, string | null> = {}, qb?: QbOrders): SnapPlan | null {
  const side: 0 | 1 = spec.offTeam === g.home.id ? 0 : 1;
  const other: 0 | 1 = side === 0 ? 1 : 0;
  const make = (id: number, s: 0 | 1, moment: Situation): SimPlayer => {
    const p: Player | undefined = g.players[id];
    const fatigue = g.fatigue[id] ?? 0;
    const r = {} as Record<RatingKey, number>;
    for (const k of KEYS) r[k] = rate(g, p, k, s);
    const fx = beyond(p?.attrs ?? {}, effectsFor(p?.abilities, moment, Math.min(100, fatigue * 1.4), takeovers[id] ?? null));
    // Still seeing two of everything: slower to read it, and the ball is easier to get at.
    const foggy = dazedOf(g, id);
    if (foggy) { fx.reaction *= 1 + 0.14 * foggy; fx.ballSecurity *= 1 - 0.12 * foggy; fx.balance *= 1 - 0.1 * foggy; }
    if (p) withEdge(fx, edgeOf(p, moodMoment(g, s), PERSONA_FORCE[g.rules.personas] ?? 1) + playEdge(g, id));
    return { id, num: p?.num ?? 0, r, heightIn: p ? heightOf(p) : 74, weightLb: p ? weightOf(p) : 220, fx, ...(p ? { flash: gaitOf(p).flash / 100, cool: composureOf(g, id) / 100 } : {}), ...(p?.pos === "QB" ? { grit: gritOf(p, weightOf(p), PERSONA_FORCE[g.rules.personas] ?? 1, Math.min(1, (g.body?.[id] ?? 0) / 100)), ...(p.gear?.throws === "left" ? { left: true } : {}) } : {}), tired: Math.min(1, 0.32 * dazedOf(g, id) + (fatigue * fx.fatigue) / 75 + Math.max(0, (g.body?.[id] ?? 0) - 25) / 160) };
  };
  const off = spec.offPlayers.map((p) => make(p.id, side, momentOf(g, spec, true)));
  const dfn = spec.defPlayers.map((p) => make(p.id, other, momentOf(g, spec, false)));
  if (off.length !== 11 || dfn.length !== 11) return null;
  const played = (Math.min(4, g.quarter) - 1) * g.rules.quarterMinutes + Math.max(0, g.rules.quarterMinutes - g.clock / 60);
  const still = airOf(g.weather, g.seed, week, (played * 15) / Math.max(1, g.rules.quarterMinutes), !!climateOf(g.home.city)[3]);
  const blow = gustAt(dayAt(dayOf(g.weather, g.seed, week), g.seed, week, (played * 15) / Math.max(1, g.rules.quarterMinutes)), spec.seed);
  const air: Conditions = { ...still, wind: [still.wind[0] * blow, 0, still.wind[2] * blow] };
  // Everything is simulated from the offense's side; wind has to turn with it.
  const weather: Conditions = spec.dir > 0 ? air : { ...air, wind: [-air.wind[0], 0, -air.wind[2]] };
  const ballY = spec.ballY ?? 160 / 6;
  const flagged = (id: number) => g.plays.reduce((n, r) => { const o = r.spec.outcome; return n + (o.penalty?.by === id || o.declined?.by === id ? 1 : 0); }, 0);
  const warned = [...off, ...dfn].map((p) => 0.8 ** flagged(p.id));
  const free = letGo(g);
  const base = { crew: crewFor(g.seed).lean, ...(free.length ? { letGo: free } : {}), ...(warned.some((x) => x < 1) ? { warned } : {}), seed: spec.seed, off, dfn, los: spec.los, toGo: Math.max(1, spec.firstDownAt - spec.los), ballY, weather, game: { ...lately(g, side), ...noticed(g, side, spec.offPlayers.map((p) => p.id)), down: g.down, quarter: g.quarter, clock: g.clock, lead: g.score[side] - g.score[other], ...(g.pace && g.pace !== "normal" ? { pace: g.pace } : {}) } };
  const kind = spec.special;
  if (kind && kind !== "twopoint") {
    const leg = g.rules.kicking;
    if (leg !== 1) off[0].fx = { ...off[0].fx, kickPower: (off[0].fx?.kickPower ?? 1) * (1 + (leg - 1) * 0.2), kickAim: (off[0].fx?.kickAim ?? 1) / leg };
    const onside = kind === "onside";
    const use = onside ? "kickoff" : (kind as Exclude<KickKind, "onside">);
    const back = answers(use);
    const k = buildKick(kind as KickKind, spec.seed % 2 ? 1 : -1, { kick: planOfSpecial(spec.kick, use, onside), ret: planOfSpecial(spec.ret, back, onside) }, ballY);
    return { input: { ...base, plan: k.plan, def: k.def, kicks: k.sp, special: kind as KickKind }, plan: k.plan, def: k.def, turn: spec.dir < 0 };
  }
  if (!spec.off || !spec.def) return null;
  if (spec.fake) {
    const ret = planOfSpecial(spec.ret, spec.fake === "punt" ? "puntret" : "fgblock");
    const f = fakeSnap(fitSpecial(planOfSpecial(spec.kick, spec.fake), ballY), fitSpecial(ret, ballY));
    surprise(dfn, ret);
    return { input: { ...base, plan: f.off.plan, def: f.def }, plan: f.off.plan, def: f.def, turn: spec.dir < 0 };
  }
  const drawn = (spec.off as { routes?: Parameters<typeof buildPlan>[1] }).routes;
  let plan = fitToField(buildPlan(spec.off, drawn), ballY);
  // The staff moves the first read around, so one man does not see every ball. A drawn play keeps its own order.
  const turnOf = spec.seed % 100;
  if (!(spec.off as { plan?: unknown }).plan && plan.reads.length > 1 && spec.off.type !== "screen" && turnOf < 48) {
    const [a, b, ...more] = plan.reads;
    plan = { ...plan, reads: turnOf < 34 || !more.length ? [b, a, ...more] : [more[0], a, b, ...more.slice(1)] };
  }
  let a = (spec.seed ^ 0x2545f491) >>> 0;
  const rand = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
  // A call they have seen again and again is one they jump: quicker reads, fewer bites, faster hands.
  const seen = Math.min(1, Math.max(familiarity(memoryOf(g).side[side], spec.off), caughtOn(memoryOf(g).side[side], spec.off)));
  if (seen > 0) for (const d of dfn) d.fx = { ...d.fx, reaction: (d.fx?.reaction ?? 1) * (1 - 0.45 * seen), biteOnFakes: (d.fx?.biteOnFakes ?? 1) * (1 - 0.4 * seen), handSpeed: (d.fx?.handSpeed ?? 1) * (1 + 0.5 * seen) };
  // Fool them once. After that everybody is looking for the next one.
  const shown = g.plays.filter((r) => r.poss === side && (r.spec.off as { plan?: PlayPlan } | null)?.plan?.trick).length;
  if (shown > 0) for (const d of dfn) d.fx = { ...d.fx, reaction: (d.fx?.reaction ?? 1) * Math.max(0.78, 1 - 0.07 * shown), biteOnFakes: (d.fx?.biteOnFakes ?? 1) * Math.max(0.4, 1 - 0.2 * shown) };
  bySliders(g, side, off, dfn, spec.off.type === "run");
  const t = other === 0 ? g.home : g.away;
  const def = buildDefense(spec.def, plan, roleList(spec.def.pkg, t.defBase), rand);
  // Once they know it they play it: the run is filled, the throw is waited for. They guess wrong often enough to be human.
  if (!def.keys && seen > 0.3 && rand() < seen) def.keys = spec.off.type === "run" ? "run" : "pass";
  const run = readOptions(plan, def);
  const special = spec.off.type === "kneel" ? "kneel" : spec.off.type === "spike" ? "spike" : undefined;
  return { input: { ...base, plan: run, def, special, ...(qb && Object.keys(qb).length ? { qb } : {}) }, plan: run, def, turn: spec.dir < 0 };
}

/** What somebody who is playing this snap himself can check to at the line: plays from the same men and the same look. */
export function lineCalls(g: GameState, spec: PlaySpec, side: 0 | 1, plan: PlayPlan, offPlays: readonly OffPlayDef[], defPlays: readonly DefPlayDef[], clock: number): LiveSetup {
  const out: LiveSetup = { side, audibles: [], defAudibles: [], covers: [], subs: [], clock };
  if (spec.special && spec.special !== "twopoint") return out;
  const { off, def } = spec, ballY = spec.ballY ?? 160 / 6;
  let a = (spec.seed ^ 0x1b873593) >>> 0;
  const rand = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
  if (side === 0 && off) {
    // The same men, in this formation first and then in every other one they can line up in.
    const mates = offPlays.filter((p) => p.call.personnel === off.personnel && p.group !== "Trick" && p.name !== plan.name);
    const forms = [off.formation, ...new Set(mates.map((p) => p.call.formation).filter((f) => f !== off.formation))];
    for (const form of forms) {
      const same = mates.filter((p) => p.call.formation === form), got: OffPlayDef[] = [];
      // One of each kind on every page: a run, something quick, something longer, a shot.
      for (const want of [["run"], ["short", "screen"], ["medium", "playaction"], ["deep"]]) {
        const list = same.filter((p) => want.includes(p.call.type) && !got.includes(p)), p = list[Math.floor(rand() * list.length)] ?? same.find((x) => !got.includes(x));
        if (p) got.push(p);
      }
      if (got.length) out.audibles.push({ name: form, plays: got.map((p) => ({ name: p.name, plan: fitToField(buildPlan({ ...p.call, side: p.call.side ?? off.side ?? 1 } as never), ballY) })) });
    }
    const team = spec.offTeam;
    for (const [i, p] of spec.offPlayers.entries()) {
      const man = g.players[p.id];
      if (i < 6 || !man || out.subs.length >= 4) continue;
      const fresh = Object.values(g.players).some((x) => x.teamId === team && x.pos === man.pos && !x.ps && !spec.offPlayers.some((o) => o.id === x.id) && dutyOf(g, x.id) !== "sit");
      if (fresh) out.subs.push({ index: i, text: `Rest ${shortName(man)}` });
    }
  }
  if (side === 1 && def) {
    const t = spec.defTeam === g.home.id ? g.home : g.away, roles = roleList(def.pkg, t.defBase), same = defPlays.filter((p) => p.call.pkg === def.pkg);
    const build = (p: DefPlayDef) => ({ name: p.name, plan: buildDefense(p.call, plan, roles, rand) });
    // Coverages by family, then whole calls by kind, a page for each.
    const shells = same.reduce((m, p) => { const k = coverName(p.call); if (!m.has(k) && p.call.call !== "Blitz") m.set(k, p); return m; }, new Map<string, DefPlayDef>());
    const list = [...shells.values()];
    for (let i = 0; i < list.length; i += 4) out.covers.push({ name: `${i / 4 + 1} of ${Math.ceil(list.length / 4)}`, plays: list.slice(i, i + 4).map((p) => ({ ...build(p), name: coverName(p.call) })) });
    for (const kind of ["Blitz", "Man", "Zone", "Run D"] as const) {
      const of = same.filter((p) => p.call.call === kind), from = Math.floor(rand() * Math.max(1, of.length - 3)), four = of.slice(from, from + 4);
      if (four.length) out.defAudibles.push({ name: kind, plays: four.map(build) });
    }
    for (const [i, p] of spec.defPlayers.entries()) {
      const man = g.players[p.id];
      if (man && out.subs.length < 4 && (g.fatigue[p.id] ?? 0) > 25 && Object.values(g.players).some((x) => x.teamId === spec.defTeam && x.pos === man.pos && !x.ps && !spec.defPlayers.some((o) => o.id === x.id))) out.subs.push({ index: i + 11, text: `Rest ${shortName(man)}` });
    }
  }
  return out;
}

/** Plays that need no film of their own: flags before the snap. */
export const noSnap = (r: PlayRecord) => r.spec.outcome.kind === "penalty" && DEAD_BALL.has(r.spec.outcome.penalty?.name ?? "");
