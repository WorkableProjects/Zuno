import { BALANCE } from "../data/balance";
import { itemById } from "../data/items";
import { speciesById } from "../data/kith";
import { moveById } from "../data/moves";
import type { Affinity, Move, Stage, StatusId, TileId } from "../data/types";
import { trainerById } from "../data/trainers";
import { mulberry32, randInt, type Rng } from "../engine/rng";
import { addTrust, knotChance, rollAccord, type AccordState } from "../kith/accord";
import { createKith, displayName, statsOf, type KithInstance } from "../kith/instance";
import type { Difficulty } from "../state/save";
import { critChance, damage, stageMult, terrainMult } from "./damage";
import { weatherAcc, weatherMult, type Weather } from "../world/weather";

/**
 * 2v2 battle rules (GAME_DESIGN §8, TECHNICAL_PLAN §3). Pure and deterministic given the seed: every action
 * emits events that the HUD plays back; rules never wait on animation.
 * Flow: choose (both player slots) → resolveTurn (foe AI, order, actions, end of turn) → replace? → choose … → over.
 */
export type SideId = 0 | 1;
export interface SlotRef {
  side: SideId;
  slot: 0 | 1;
}
export interface Fighter {
  k: KithInstance;
  stages: Record<Stage, number>;
  statusTurns: number;
  /** Rest's guard boost lasts until this kith's next turn. */
  resting: boolean;
  /** Player kith that have been on the field against each foe uid (EXP split). */
  accord?: AccordState;
}
export interface Side {
  team: Fighter[];
  /** Team index in each field slot, or null for an empty slot. */
  active: [number | null, number | null];
  tile: { id: TileId; turns: number } | null;
}
export type Action =
  | { kind: "move"; move: string; target?: SlotRef }
  | { kind: "rest" }
  | { kind: "swap"; to: number }
  | { kind: "item"; item: string; target: SlotRef }
  | { kind: "knot"; item: string; target: SlotRef }
  | { kind: "flee" };

export type BEvent =
  | { type: "msg"; text: string }
  | { type: "use"; who: SlotRef; move: string }
  | { type: "damage"; target: SlotRef; amount: number; eff: number; crit: boolean; hp: number }
  | { type: "heal"; target: SlotRef; amount: number; hp: number }
  | { type: "miss"; target: SlotRef }
  | { type: "status"; target: SlotRef; status: StatusId | null }
  | { type: "stage"; target: SlotRef; stage: Stage; by: number }
  | { type: "faint"; target: SlotRef }
  | { type: "tile"; side: SideId; tile: TileId | null }
  | { type: "swap"; side: SideId; slot: 0 | 1; uid: string }
  | { type: "trust"; target: SlotRef; trust: number; gain: number }
  | { type: "knot"; target: SlotRef; ok: boolean; chance: number }
  | { type: "exp"; uid: string; amount: number }
  | { type: "end"; result: Result };

export type Result = "won" | "lost" | "fled" | "accord";

export interface Battle {
  kind: "wild" | "trainer";
  trainerId?: string;
  foeName?: string;
  ai: "wild" | "trainer" | "warden";
  difficulty: Difficulty;
  sides: [Side, Side];
  rng: number;
  turn: number;
  phase: "choose" | "replace" | "over";
  result?: Result;
  /** The befriended kith, when result is "accord". */
  joined?: KithInstance;
  /** uid → set of player uids that shared the field with it. */
  met: Record<string, string[]>;
  /** EXP earned per player uid (applied by rewards.ts). */
  exp: Record<string, number>;
  fieldbookSeen: string[];
  log: string[];
  reward: number;
  weather: Weather;
  /** Pair key "uidA|uidB" (sorted) → bond level, for player kith. */
  bonds: Record<string, number>;
}

export const bondKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const BOND_LEVEL = 3;

const fresh = (k: KithInstance): Fighter => ({ k, stages: { atk: 0, grd: 0, wit: 0, spi: 0, spd: 0, acc: 0, eva: 0 }, statusTurns: 0, resting: false });

function rngOf(b: Battle): Rng {
  const r = mulberry32(b.rng);
  return () => {
    const v = r();
    b.rng = r.state();
    return v;
  };
}

/** Two healthy kith go out first; the rest wait. */
function firstActive(team: Fighter[]): [number | null, number | null] {
  const ok = team.map((f, i) => (f.k.hp > 0 ? i : -1)).filter((i) => i >= 0);
  return [ok[0] ?? null, ok[1] ?? null];
}

export function startBattle(o: { party: KithInstance[]; foes: KithInstance[]; kind: "wild" | "trainer"; trainerId?: string; seed: number; difficulty: Difficulty; foeName?: string; weather?: Weather; bonds?: Record<string, number> }): Battle {
  const tr = o.trainerId ? trainerById(o.trainerId) : undefined;
  const b: Battle = {
    kind: o.kind,
    trainerId: o.trainerId,
    foeName: o.foeName ?? tr?.name,
    ai: o.kind === "wild" ? "wild" : o.difficulty === "gentle" ? "wild" : tr?.ai ?? "trainer",
    difficulty: o.difficulty,
    sides: [
      { team: o.party.map(fresh), active: [null, null], tile: null },
      { team: o.foes.map(fresh), active: [null, null], tile: null },
    ],
    rng: o.seed >>> 0,
    turn: 0,
    phase: "choose",
    met: {},
    exp: {},
    fieldbookSeen: [...new Set(o.foes.map((f) => f.species))],
    log: [],
    reward: tr?.reward ?? 0,
    weather: o.weather ?? "clear",
    bonds: o.bonds ?? {},
  };
  b.sides[0].active = firstActive(b.sides[0].team);
  b.sides[1].active = o.kind === "wild" ? [0, o.foes.length > 1 ? 1 : null] : firstActive(b.sides[1].team);
  if (o.kind === "wild") {
    const rng = rngOf(b);
    for (const f of b.sides[1].team) f.accord = rollAccord(speciesById(f.k.species)!, rng);
  }
  noteMet(b);
  return b;
}

/** Foe instances for a trainer battle. */
export function trainerTeam(id: string, seed: number): KithInstance[] {
  const t = trainerById(id);
  if (!t) return [];
  const rng = mulberry32(seed);
  return t.party.map((p, i) => {
    const k = createKith(p.species, p.level, rng, `t${i}`, "", { lamplit: false });
    if (p.moves) k.moves = p.moves.filter((m) => moveById(m));
    return k;
  });
}

export const fighterAt = (b: Battle, r: SlotRef): Fighter | null => {
  const i = b.sides[r.side].active[r.slot];
  return i === null ? null : b.sides[r.side].team[i] ?? null;
};
export const nameAt = (b: Battle, r: SlotRef): string => {
  const f = fighterAt(b, r);
  if (!f) return "";
  const n = displayName(f.k);
  return r.side === 1 ? (b.kind === "wild" ? `the wild ${n}` : `${b.foeName ?? "the foe"}'s ${n}`) : n;
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const slots: SlotRef[] = [{ side: 0, slot: 0 }, { side: 0, slot: 1 }, { side: 1, slot: 0 }, { side: 1, slot: 1 }];
export const liveSlots = (b: Battle, side?: SideId) => slots.filter((r) => (side === undefined || r.side === side) && (fighterAt(b, r)?.k.hp ?? 0) > 0);

function noteMet(b: Battle) {
  const mine = liveSlots(b, 0).map((r) => fighterAt(b, r)!.k.uid);
  for (const r of liveSlots(b, 1)) {
    const u = fighterAt(b, r)!.k.uid;
    b.met[u] = [...new Set([...(b.met[u] ?? []), ...mine])];
  }
}

// ---------------------------------------------------------------------------
// Stats in battle

const heldOf = (k: KithInstance): string | null => {
  const e = k.trinket ? itemById(k.trinket)?.effect : undefined;
  return e?.kind === "held" ? e.what : null;
};

function effStat(b: Battle, r: SlotRef, s: "atk" | "grd" | "wit" | "spi" | "spd"): number {
  const f = fighterAt(b, r)!;
  const base = statsOf(f.k)[s];
  let stage = f.stages[s];
  if (f.resting && (s === "grd" || s === "spi")) stage += 1;
  if (f.k.status === "daunted" && (s === "atk" || s === "wit")) stage -= 1;
  if (s === "spd" && b.sides[r.side].tile?.id === "gust") stage += 1;
  let v = base * stageMult(stage);
  if (s === "atk" && f.k.status === "scorch") v *= BALANCE.status.scorchAtk;
  if (s === "spd" && f.k.status === "soak") v *= BALANCE.status.soakSpd;
  if (s === "spd" && heldOf(f.k) === "speed") v *= 1.1;
  return v;
}
export const speedOf = (b: Battle, r: SlotRef) => effStat(b, r, "spd");

export function verveCost(f: Fighter, m: Move): number {
  return Math.max(0, m.verve - (f.k.trait === "light-step" ? 1 : 0));
}

/** Moves a fighter can use now (enough Verve). At 0 usable it may only Rest or Struggle. */
export function usableMoves(f: Fighter): Move[] {
  if (f.k.verve <= 0) return [];
  return f.k.moves.map((id) => moveById(id)).filter((m): m is Move => !!m && verveCost(f, m) <= f.k.verve);
}

// ---------------------------------------------------------------------------
// Turn resolution

interface Queued {
  who: SlotRef;
  act: Action;
  init: number;
  order: number;
}

export function resolveTurn(b: Battle, mine: Array<Action | null>, foe: Array<Action | null>): BEvent[] {
  if (b.phase !== "choose") return [];
  const ev: BEvent[] = [];
  const rng = rngOf(b);
  b.turn++;
  const q: Queued[] = [];
  slots.forEach((r, order) => {
    const f = fighterAt(b, r);
    if (!f || f.k.hp <= 0) return;
    const act = (r.side === 0 ? mine : foe)[r.slot];
    if (!act) return;
    f.resting = false;
    let pri = 0;
    if (act.kind === "swap" || act.kind === "item" || act.kind === "knot" || act.kind === "flee") pri = 6;
    else if (act.kind === "move") pri = moveById(act.move)?.priority ?? 0;
    const init = pri * 1000 + speedOf(b, r) * (0.95 + rng() * 0.1);
    q.push({ who: r, act, init, order });
  });
  q.sort((a, c) => c.init - a.init || a.order - c.order);
  for (const item of q) {
    if ((b.phase as Battle["phase"]) === "over") break;
    const f = fighterAt(b, item.who);
    if (!f || f.k.hp <= 0) continue;
    act(b, item.who, item.act, ev, rng);
    checkFaints(b, ev);
  }
  if ((b.phase as Battle["phase"]) !== "over") endOfTurn(b, ev, rng);
  return ev;
}

/** Initiative order the strip shows (randomness hidden within ±5%). */
export function predictedOrder(b: Battle, mine: Array<Action | null>): SlotRef[] {
  return slots
    .filter((r) => (fighterAt(b, r)?.k.hp ?? 0) > 0)
    .map((r, order) => {
      const a = r.side === 0 ? mine[r.slot] : null;
      const pri = a?.kind === "move" ? moveById(a.move)?.priority ?? 0 : a && a.kind !== "rest" ? 6 : 0;
      return { r, v: pri * 1000 + speedOf(b, r), order };
    })
    .sort((a, c) => c.v - a.v || a.order - c.order)
    .map((x) => x.r);
}

function act(b: Battle, who: SlotRef, a: Action, ev: BEvent[], rng: Rng): void {
  const f = fighterAt(b, who)!;
  const name = cap(nameAt(b, who));
  // Status gates.
  if (f.k.status === "drowsy") {
    if (f.statusTurns > 0) {
      f.statusTurns--;
      ev.push({ type: "msg", text: `${name} is drowsy and dozes.` });
      if (a.kind === "move" || a.kind === "rest") return;
    } else {
      f.k.status = null;
      ev.push({ type: "status", target: who, status: null }, { type: "msg", text: `${name} wakes up.` });
    }
  }
  if (f.k.status === "jitter" && (a.kind === "move" || a.kind === "rest") && rng() < BALANCE.status.jitterSkip) {
    ev.push({ type: "msg", text: `${name} jitters and loses its turn.` });
    return;
  }
  switch (a.kind) {
    case "rest": {
      const max = statsOf(f.k).verve;
      const frac = f.k.trait === "heavy-sleeper" ? 0.6 : BALANCE.restVerve;
      const gain = Math.min(max - f.k.verve, Math.ceil(max * frac));
      f.k.verve += gain;
      f.resting = true;
      ev.push({ type: "msg", text: `${name} rests and catches its breath (+${gain} Verve).` });
      return;
    }
    case "swap": {
      const side = b.sides[who.side];
      const to = side.team[a.to];
      if (!to || to.k.hp <= 0 || side.active.includes(a.to)) return;
      if (f.k.status === "rooted") {
        ev.push({ type: "msg", text: `${name} is rooted and can't switch out.` });
        return;
      }
      ev.push({ type: "msg", text: `${name} steps back. ${displayName(to.k)} steps in.` });
      f.stages = fresh(f.k).stages;
      side.active[who.slot] = a.to;
      ev.push({ type: "swap", side: who.side, slot: who.slot, uid: to.k.uid });
      noteMet(b);
      return;
    }
    case "flee": {
      if (b.kind !== "wild") {
        ev.push({ type: "msg", text: "You can't walk away from a Trial or a challenge." });
        return;
      }
      const mySpd = Math.max(...liveSlots(b, 0).map((r) => speedOf(b, r)));
      const foeSpd = Math.max(1, ...liveSlots(b, 1).map((r) => speedOf(b, r)));
      if (rng() < Math.min(1, 0.5 + 0.25 * (mySpd / foeSpd))) {
        ev.push({ type: "msg", text: "You slip away along the hedge." });
        finish(b, "fled", ev);
      } else ev.push({ type: "msg", text: "The wild kith won't let you leave yet." });
      return;
    }
    case "item":
      return useItem(b, who, a.item, a.target, ev);
    case "knot":
      return offerKnot(b, who, a.item, a.target, ev, rng);
    case "move":
      return useMove(b, who, a.move, a.target, ev, rng);
  }
}

function useItem(b: Battle, _who: SlotRef, id: string, target: SlotRef, ev: BEvent[]) {
  const it = itemById(id);
  const t = fighterAt(b, target);
  if (!it || !t) return;
  const user = target.side === 1 ? "You toss" : "You use";
  if (it.effect.kind === "snack") {
    ev.push({ type: "msg", text: `${user} a ${it.name} to ${nameAt(b, target)}.` });
    if (t.accord && !t.accord.broken && t.accord.want === "hungry") {
      const sp = speciesById(t.k.species)!;
      const right = it.effect.taste === "any" || it.effect.taste === sp.taste;
      const gain = right ? BALANCE.accord.hungry.right : BALANCE.accord.hungry.wrong;
      trust(b, target, gain, ev, right ? "It loves the taste." : "It nibbles politely.");
    } else ev.push({ type: "msg", text: "It sniffs the snack and ignores it." });
    return;
  }
  if (it.effect.kind === "heal") {
    const max = statsOf(t.k).hp;
    const amt = Math.min(max - t.k.hp, it.effect.hp);
    t.k.hp += amt;
    ev.push({ type: "msg", text: `${user} a ${it.name} on ${nameAt(b, target)}.` }, { type: "heal", target, amount: amt, hp: t.k.hp });
    return;
  }
  if (it.effect.kind === "verve") {
    const max = statsOf(t.k).verve;
    t.k.verve = Math.min(max, t.k.verve + Math.ceil(max * it.effect.frac));
    ev.push({ type: "msg", text: `${user} ${it.name}. ${displayName(t.k)} perks up.` });
    return;
  }
  if (it.effect.kind === "cure") {
    t.k.status = null;
    ev.push({ type: "status", target, status: null }, { type: "msg", text: `${displayName(t.k)} feels itself again.` });
  }
}

function trust(b: Battle, target: SlotRef, gain: number, ev: BEvent[], why: string) {
  const t = fighterAt(b, target)!;
  if (!t.accord || t.accord.broken) return;
  addTrust(t.accord, gain);
  t.accord.read = true;
  ev.push({ type: "msg", text: `${why} ${cap(nameAt(b, target))} trusts you more.` }, { type: "trust", target, trust: t.accord.trust, gain });
}

function offerKnot(b: Battle, _who: SlotRef, id: string, target: SlotRef, ev: BEvent[], rng: Rng) {
  const t = fighterAt(b, target);
  const it = itemById(id);
  if (!t || !t.accord || !it || it.effect.kind !== "knot" || b.kind !== "wild") return;
  const sp = speciesById(t.k.species)!;
  const p = knotChance({ rarity: sp.rarity, trust: t.accord.trust, knotMult: it.effect.mult, heart: it.effect.heart, status: t.k.status, hpRatio: t.k.hp / statsOf(t.k).hp, difficulty: b.difficulty });
  const ok = rng() < p;
  ev.push({ type: "msg", text: `You offer ${nameAt(b, target)} a ${it.name}.` }, { type: "knot", target, ok, chance: p });
  if (ok) {
    ev.push({ type: "msg", text: `${sp.name} takes the knot. It chooses you.` });
    b.joined = t.k;
    finish(b, "accord", ev);
    return;
  }
  addTrust(t.accord, BALANCE.accord.failTrust);
  ev.push({ type: "msg", text: `${sp.name} isn't ready. It backs away.` }, { type: "trust", target, trust: t.accord.trust, gain: BALANCE.accord.failTrust });
  // A refused knot gives the wild kith a free turn.
  const free = chooseFoeAction(b, target, rng);
  if (free) act(b, target, free, ev, rng);
}

/** Default targets: a live foe for foe moves, self for self moves. */
function targetsFor(b: Battle, who: SlotRef, m: Move, target?: SlotRef): SlotRef[] {
  const other = (who.side === 0 ? 1 : 0) as SideId;
  if (m.target === "self" || m.target === "side") return [who];
  if (m.target === "ally") return liveSlots(b, who.side).filter((r) => r.slot !== who.slot);
  if (m.target === "foes") return liveSlots(b, other);
  if (m.target === "all") return liveSlots(b).filter((r) => r.side !== who.side || r.slot !== who.slot);
  const live = liveSlots(b, other);
  if (target && target.side === other && live.some((r) => r.slot === target.slot)) return [target];
  return live.slice(0, 1);
}

function useMove(b: Battle, who: SlotRef, id: string, target: SlotRef | undefined, ev: BEvent[], rng: Rng) {
  const f = fighterAt(b, who)!;
  let m = moveById(id);
  if (!m || !f.k.moves.includes(id) || verveCost(f, m) > f.k.verve) m = usableMoves(f)[0];
  if (!m) m = moveById("struggle")!;
  const name = cap(nameAt(b, who));
  f.k.verve -= verveCost(f, m);
  ev.push({ type: "use", who, move: m.id }, { type: "msg", text: `${name} uses ${m.name}.` });
  let targets = targetsFor(b, who, m, target);
  // Weave: Shock pool — a Hum move into a Puddle side arcs to every kith there.
  const into0 = targets[0] && targets[0].side !== who.side ? b.sides[targets[0].side].tile?.id : undefined;
  let shock = false;
  if (into0 === "puddle" && m.affinity === "hum" && m.power > 0 && targets.length === 1) {
    const all = liveSlots(b, targets[0].side);
    if (all.length > 1) {
      targets = all;
      shock = true;
      ev.push({ type: "msg", text: "Weave! Shock pool: the hum arcs through the water." });
    }
  }
  if (!targets.length) {
    ev.push({ type: "msg", text: "But there's no one there." });
    return;
  }
  const userAffs: readonly Affinity[] = speciesById(f.k.species)?.affinities ?? [];
  for (const t of targets) {
    const tf = fighterAt(b, t);
    if (!tf || tf.k.hp <= 0) continue;
    // Accuracy
    if (m.accuracy > 0 && t.side !== who.side) {
      const hit = (m.accuracy / 100) * (stageMult(f.stages.acc) / stageMult(tf.stages.eva)) * weatherAcc(b.weather);
      if (rng() >= hit) {
        ev.push({ type: "miss", target: t }, { type: "msg", text: `It misses ${nameAt(b, t)}.` });
        continue;
      }
    }
    if (m.power > 0) {
      const force = m.kind === "force";
      const crit = rng() < critChance(heldOf(f.k) === "crit" ? 1 : 0);
      const tileHere = b.sides[t.side].tile?.id ?? null;
      let extra = 1;
      if (f.k.trait === "kindling" && m.affinity !== "none" && userAffs.includes(m.affinity) && f.k.hp < statsOf(f.k).hp / 3) extra *= 1.3;
      if (force && (tf.k.trait === "thick-moss" || tf.k.trait === "shell")) extra *= 0.9;
      if (m.affinity === "hum" && tf.k.status === "soak") extra *= 1.25;
      const held = f.k.trinket ? itemById(f.k.trinket)?.effect : undefined;
      if (held?.kind === "boost" && held.affinity === m.affinity) extra *= 1.1;
      if (heldOf(tf.k) === "guard") extra *= 0.9;
      extra *= weatherMult(b.weather, m.affinity);
      // Bond: two kith with a strong bond fight harder side by side.
      if (who.side === 0) {
        const partner = fighterAt(b, { side: 0, slot: who.slot === 0 ? 1 : 0 });
        if (partner && partner.k.hp > 0 && (b.bonds[bondKey(f.k.uid, partner.k.uid)] ?? 0) >= BOND_LEVEL) extra *= 1.1;
      }
      const { amount, eff } = damage({
        power: m.power, level: f.k.level,
        a: effStat(b, who, force ? "atk" : "wit"), d: effStat(b, t, force ? "grd" : "spi"),
        moveAff: m.affinity, userAffs, targetAffs: speciesById(tf.k.species)?.affinities ?? [],
        terr: terrainMult(tileHere, m), crit, spread: shock || m.target === "foes" || m.target === "all", roll: rng(), extra,
      });
      const dealt = Math.min(tf.k.hp, amount);
      tf.k.hp -= dealt;
      ev.push({ type: "damage", target: t, amount: dealt, eff, crit, hp: tf.k.hp });
      if (crit) ev.push({ type: "msg", text: "A clean hit." });
      if (eff > 1) ev.push({ type: "msg", text: "It's strong against it." });
      else if (eff < 1) ev.push({ type: "msg", text: "It's weak against it." });
      if (m.id === "struggle") {
        const recoil = Math.max(1, Math.floor(statsOf(f.k).hp * BALANCE.struggle.recoil));
        f.k.hp = Math.max(0, f.k.hp - recoil);
        ev.push({ type: "damage", target: who, amount: recoil, eff: 1, crit: false, hp: f.k.hp });
      }
      if (tileHere === "static" && m.affinity === "hum" && !tf.k.status && rng() < 0.2) inflict(b, t, "jitter", ev, rng);
      // Accord wants that react to hits.
      const acc = tf.accord;
      if (acc && !acc.broken) {
        if (tf.k.hp <= 0) {
          acc.broken = true;
        } else {
          if (acc.want === "weary" && !acc.done && tf.k.hp <= statsOf(tf.k).hp * BALANCE.accord.weary.threshold) {
            acc.done = true;
            trust(b, t, BALANCE.accord.weary.gain, ev, `${cap(nameAt(b, t))} sags, tired out.`);
          }
          if (acc.want === "curious" && m.affinity === acc.curiousOf && acc.count < BALANCE.accord.curious.max) {
            acc.count++;
            trust(b, t, BALANCE.accord.curious.gain, ev, `${cap(nameAt(b, t))} watches the ${m.affinity} with wide eyes.`);
          }
          if (acc.want === "proud" && (eff > 1 || crit) && acc.count < BALANCE.accord.proud.max) {
            acc.count++;
            trust(b, t, BALANCE.accord.proud.gain, ev, `${cap(nameAt(b, t))} respects that.`);
          }
        }
      }
    }
    for (const e of m.effect ?? []) {
      if (e.kind === "status" && t.side !== who.side) {
        if (rng() < e.chance) inflict(b, t, e.status, ev, rng);
      } else if (e.kind === "stage") {
        const r = e.who === "self" ? who : t;
        if (e.chance !== undefined && rng() >= e.chance) continue;
        const ff = fighterAt(b, r)!;
        ff.stages[e.stage] = Math.max(-4, Math.min(4, ff.stages[e.stage] + e.by));
        ev.push({ type: "stage", target: r, stage: e.stage, by: e.by }, { type: "msg", text: `${cap(nameAt(b, r))}'s ${STAGE_NAMES[e.stage]} ${e.by > 0 ? "rises" : "falls"}.` });
      } else if (e.kind === "heal") {
        const max = statsOf(tf.k).hp;
        const amt = Math.min(max - tf.k.hp, Math.ceil(max * e.frac));
        tf.k.hp += amt;
        ev.push({ type: "heal", target: t, amount: amt, hp: tf.k.hp });
      }
    }
  }
  if (into0 && m.power > 0) weave(b, targets[0].side, into0, m, ev);
  if (m.tile) {
    const side = m.target === "side" || m.target === "self" ? who.side : ((who.side === 0 ? 1 : 0) as SideId);
    b.sides[side].tile = { id: m.tile, turns: BALANCE.tileTurns };
    ev.push({ type: "tile", side, tile: m.tile }, { type: "msg", text: `${TILE_NAMES[m.tile]} cover ${side === 0 ? "your" : "their"} side.` });
  }
}

/** The other three Weaves (GAME_DESIGN §8.7), applied after a damaging move lands on a side holding a tile. */
function weave(b: Battle, side: SideId, tile: TileId, m: Move, ev: BEvent[]) {
  if (tile === "embers" && m.affinity === "gale") {
    ev.push({ type: "msg", text: "Weave! Wildfire: the wind drives the Embers through their side." });
    b.sides[side].tile = { id: "embers", turns: BALANCE.tileTurns };
    for (const r of liveSlots(b, side)) {
      const f = fighterAt(b, r)!;
      const d = Math.min(f.k.hp, Math.max(1, Math.floor(statsOf(f.k).hp / 8)));
      f.k.hp -= d;
      ev.push({ type: "damage", target: r, amount: d, eff: 1, crit: false, hp: f.k.hp });
      if (f.accord && f.k.hp <= 0) f.accord.broken = true;
    }
  } else if (tile === "thicket" && m.affinity === "ember") {
    ev.push({ type: "msg", text: "Weave! Burn out: the Thicket goes up in smoke." });
    b.sides[side].tile = null;
    ev.push({ type: "tile", side, tile: null });
  } else if (tile === "rubble" && m.affinity === "tide") {
    ev.push({ type: "msg", text: "Weave! Mudslide: the Rubble turns to sliding mud." });
    for (const r of liveSlots(b, side)) {
      const f = fighterAt(b, r)!;
      f.stages.spd = Math.max(-4, f.stages.spd - 1);
      ev.push({ type: "stage", target: r, stage: "spd", by: -1 });
    }
  }
}

/** Which Weave a move would trigger landing on a tile (for the HUD's "Weave!" hint). */
export function weaveName(tile: TileId | undefined | null, m: Pick<Move, "affinity" | "power">): string | null {
  if (!tile || m.power <= 0) return null;
  if (tile === "embers" && m.affinity === "gale") return "Wildfire";
  if (tile === "puddle" && m.affinity === "hum") return "Shock pool";
  if (tile === "thicket" && m.affinity === "ember") return "Burn out";
  if (tile === "rubble" && m.affinity === "tide") return "Mudslide";
  return null;
}

const STAGE_NAMES: Record<Stage, string> = { atk: "Atk", grd: "Guard", wit: "Wit", spi: "Spirit", spd: "Speed", acc: "accuracy", eva: "evasion" };
export const TILE_NAMES: Record<TileId, string> = { embers: "Embers", puddle: "Puddles", thicket: "Thickets", gust: "Gusts", rubble: "Rubble", static: "Static" };
export const STATUS_NAMES: Record<StatusId, string> = { scorch: "Scorched", soak: "Soaked", jitter: "Jittery", drowsy: "Drowsy", rooted: "Rooted", daunted: "Daunted" };

function inflict(b: Battle, t: SlotRef, s: StatusId, ev: BEvent[], rng: Rng) {
  const f = fighterAt(b, t)!;
  if (f.k.status || f.k.hp <= 0) return;
  if ((s === "drowsy" && heldOf(f.k) === "wake") || (s === "scorch" && f.k.trait === "steady-wick") || (s === "daunted" && f.k.trait === "rain-coat")) {
    ev.push({ type: "msg", text: `${cap(nameAt(b, t))} shrugs it off.` });
    return;
  }
  f.k.status = s;
  const S = BALANCE.status;
  f.statusTurns = s === "drowsy" ? randInt(rng, S.drowsyMin, S.drowsyMax) : s === "scorch" ? S.scorchTurns : s === "soak" || s === "jitter" ? 4 : 3;
  ev.push({ type: "status", target: t, status: s }, { type: "msg", text: `${cap(nameAt(b, t))} is ${STATUS_NAMES[s]}.` });
}

function endOfTurn(b: Battle, ev: BEvent[], rng: Rng) {
  void rng;
  for (const r of liveSlots(b)) {
    const f = fighterAt(b, r)!;
    const max = statsOf(f.k).hp;
    const tile = b.sides[r.side].tile?.id;
    const affs: readonly Affinity[] = speciesById(f.k.species)?.affinities ?? [];
    let delta = 0;
    if (f.k.status === "scorch") delta -= Math.max(1, Math.floor(max * BALANCE.status.scorchTick));
    if (tile === "embers" && affs.includes("bloom")) delta -= Math.max(1, Math.floor(max * BALANCE.tileTickFrac));
    if (tile === "thicket") delta += Math.max(1, Math.floor(max * BALANCE.tileTickFrac));
    if (f.k.status === "rooted") delta += Math.max(1, Math.floor(max * BALANCE.tileTickFrac));
    if (f.k.trait === "deep-roots") delta += Math.max(1, Math.floor(max / 16));
    if (heldOf(f.k) === "regen") delta += Math.max(1, Math.floor(max / 16));
    if (heldOf(f.k) === "verve" && f.k.hp > 0) f.k.verve = Math.min(statsOf(f.k).verve, f.k.verve + 2);
    if (delta < 0) {
      const d = Math.min(f.k.hp, -delta);
      f.k.hp -= d;
      ev.push({ type: "damage", target: r, amount: d, eff: 1, crit: false, hp: f.k.hp });
      if (f.accord && f.k.hp <= 0) f.accord.broken = true;
    } else if (delta > 0 && f.k.hp < max) {
      const d = Math.min(max - f.k.hp, delta);
      f.k.hp += d;
      ev.push({ type: "heal", target: r, amount: d, hp: f.k.hp });
    }
    // Timed statuses (Drowsy counts down when it tries to act).
    if (f.k.status && f.k.status !== "drowsy" && f.k.hp > 0) {
      f.statusTurns--;
      if (f.statusTurns <= 0) {
        f.k.status = null;
        ev.push({ type: "status", target: r, status: null }, { type: "msg", text: `${cap(nameAt(b, r))} recovers.` });
      }
    }
    // Per-turn wants.
    const acc = f.accord;
    if (acc && !acc.broken && f.k.hp > 0) {
      acc.turns++;
      if (acc.want === "restless" && !acc.done) {
        trust(b, r, BALANCE.accord.restless.gain, ev, `${cap(nameAt(b, r))} settles a little.`);
        if (acc.turns >= BALANCE.accord.restless.turns) acc.done = true;
      }
      if (acc.want === "kindred" && acc.count < BALANCE.accord.kindred.max) {
        const fam = speciesById(f.k.species)?.family;
        if (liveSlots(b, 0).some((m) => speciesById(fighterAt(b, m)!.k.species)?.family === fam)) {
          acc.count++;
          trust(b, r, BALANCE.accord.kindred.gain, ev, `${cap(nameAt(b, r))} recognises its kin.`);
        }
      }
    }
  }
  for (const side of [0, 1] as const) {
    const t = b.sides[side].tile;
    if (t && --t.turns <= 0) {
      b.sides[side].tile = null;
      ev.push({ type: "tile", side, tile: null }, { type: "msg", text: `The ${TILE_NAMES[t.id]} on ${side === 0 ? "your" : "their"} side fade.` });
    }
  }
  checkFaints(b, ev);
}

/** Records faints and EXP, auto-replaces foes, and decides whether the player must replace or the battle is over. */
function checkFaints(b: Battle, ev: BEvent[]) {
  for (const r of slots) {
    const f = fighterAt(b, r);
    if (!f || f.k.hp > 0) continue;
    ev.push({ type: "faint", target: r }, { type: "msg", text: `${cap(nameAt(b, r))} is knocked out.` });
    if (r.side === 1) awardExp(b, f, ev);
    b.sides[r.side].active[r.slot] = null;
    if (r.side === 1) {
      const next = b.sides[1].team.findIndex((x, i) => x.k.hp > 0 && !b.sides[1].active.includes(i));
      if (next >= 0) {
        b.sides[1].active[r.slot] = next;
        ev.push({ type: "swap", side: 1, slot: r.slot, uid: b.sides[1].team[next].k.uid }, { type: "msg", text: `${b.foeName ?? "The foe"} sends out ${displayName(b.sides[1].team[next].k)}.` });
        noteMet(b);
      }
    }
  }
  if (!liveSlots(b, 1).length) return finish(b, "won", ev);
  if (!b.sides[0].team.some((f) => f.k.hp > 0)) return finish(b, "lost", ev);
  b.phase = needsReplace(b).length ? "replace" : "choose";
}

/** Empty player slots that a benched healthy kith could fill. */
export function needsReplace(b: Battle): Array<0 | 1> {
  const bench = b.sides[0].team.filter((f, i) => f.k.hp > 0 && !b.sides[0].active.includes(i)).length;
  const empty = ([0, 1] as const).filter((s) => b.sides[0].active[s] === null);
  return empty.slice(0, bench);
}

export function replace(b: Battle, slot: 0 | 1, teamIndex: number): BEvent[] {
  const side = b.sides[0];
  const f = side.team[teamIndex];
  if (b.phase !== "replace" || !f || f.k.hp <= 0 || side.active.includes(teamIndex) || side.active[slot] !== null) return [];
  side.active[slot] = teamIndex;
  noteMet(b);
  if (!needsReplace(b).length) b.phase = "choose";
  return [{ type: "swap", side: 0, slot, uid: f.k.uid }, { type: "msg", text: `Go, ${displayName(f.k)}.` }];
}

function awardExp(b: Battle, foe: Fighter, ev: BEvent[]) {
  const sp = speciesById(foe.k.species);
  if (!sp) return;
  const total = Math.floor(((sp.expYield * foe.k.level) / BALANCE.exp.divisor) * (b.kind === "trainer" ? BALANCE.exp.trainer : 1) * BALANCE.difficulty[b.difficulty].exp);
  const met = new Set(b.met[foe.k.uid] ?? []);
  const party = b.sides[0].team.filter((f) => f.k.hp > 0);
  const field = party.filter((f) => met.has(f.k.uid));
  const reserves = party.filter((f) => !met.has(f.k.uid));
  const share = field.length ? Math.floor(total / field.length) : 0;
  for (const f of field) b.exp[f.k.uid] = (b.exp[f.k.uid] ?? 0) + share;
  for (const f of reserves) b.exp[f.k.uid] = (b.exp[f.k.uid] ?? 0) + Math.floor(share * BALANCE.exp.reserveShare);
  for (const f of [...field, ...reserves]) ev.push({ type: "exp", uid: f.k.uid, amount: b.exp[f.k.uid] });
}

function finish(b: Battle, result: Result, ev: BEvent[]) {
  b.phase = "over";
  b.result = result;
  ev.push({ type: "end", result });
}

// ---------------------------------------------------------------------------
// AI (GAME_DESIGN §8.9): utility scoring; tiers differ only by noise.

export function chooseFoeAction(b: Battle, who: SlotRef, rng: Rng): Action | null {
  const f = fighterAt(b, who);
  if (!f || f.k.hp <= 0) return null;
  const other: SideId = who.side === 0 ? 1 : 0;
  const foes = liveSlots(b, other);
  type Opt = { a: Action; score: number };
  const opts: Opt[] = [];
  const userAffs: readonly Affinity[] = speciesById(f.k.species)?.affinities ?? [];
  for (const m of usableMoves(f)) {
    const targets = m.target === "foe" ? foes : [foes[0] ?? who];
    for (const t of targets) {
      const tf = fighterAt(b, t);
      let score = 0.05;
      if (m.power > 0 && tf) {
        const { amount } = damage({
          power: m.power, level: f.k.level, a: effStat(b, who, m.kind === "force" ? "atk" : "wit"), d: effStat(b, t, m.kind === "force" ? "grd" : "spi"),
          moveAff: m.affinity, userAffs, targetAffs: speciesById(tf.k.species)?.affinities ?? [], terr: terrainMult(b.sides[t.side].tile?.id ?? null, m), spread: m.target === "foes", roll: 0.5,
        });
        const frac = Math.min(1, amount / Math.max(1, tf.k.hp));
        score = frac * (m.target === "foes" ? Math.max(1, foes.length) : 1) * (m.accuracy || 100) / 100 + (amount >= tf.k.hp ? 1 : 0);
      } else if (m.effect?.some((e) => e.kind === "status")) score = tf && !tf.k.status ? 0.35 : 0;
      else if (m.effect?.some((e) => e.kind === "stage")) score = f.stages.grd < 2 ? 0.25 : 0.02;
      if (m.tile && b.sides[m.target === "side" ? who.side : other].tile?.id !== m.tile) score += 0.15;
      if (m.tile && b.ai !== "wild" && b.sides[m.target === "side" ? who.side : other].tile?.id === m.tile) score -= 0.1; // protect existing Weaves
      opts.push({ a: { kind: "move", move: m.id, target: t }, score });
    }
  }
  const max = statsOf(f.k).verve;
  opts.push({ a: { kind: "rest" }, score: f.k.verve < max * 0.25 ? 0.6 : 0.02 });
  if (!usableMoves(f).length) opts.push({ a: { kind: "move", move: "struggle" }, score: 0.3 });
  opts.sort((x, y) => y.score - x.score);
  if (b.ai === "wild") return opts[Math.floor(rng() * Math.min(3, opts.length))].a;
  const noise = b.ai === "warden" ? 0.1 : 0.25;
  return (rng() < noise && opts[1] ? opts[1] : opts[0]).a;
}

export function foeActions(b: Battle): Array<Action | null> {
  const rng = rngOf(b);
  return [0, 1].map((slot) => chooseFoeAction(b, { side: 1, slot: slot as 0 | 1 }, rng));
}

/** Read a wild foe's Want (free, once per battle; automatic for kith already in the Fieldbook). */
export function readWant(b: Battle, target: SlotRef): AccordState | null {
  const f = fighterAt(b, target);
  if (!f?.accord) return null;
  f.accord.read = true;
  return f.accord;
}
