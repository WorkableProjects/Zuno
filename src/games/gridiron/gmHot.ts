/** What a watched snap means for the players in it: takeovers switching on and off, and the hits they absorbed. */
import type { GameState, PlayRecord } from "./gmEngine";
import { activeTakeover, trackTakeover, type TakeoverEvent, type TakeoverState } from "./sim/abilities/takeover";
import type { TakeoverStat } from "./sim/abilities/types";
import type { Played } from "./sim/play/run";

/** Everything on this snap that counts toward (or against) a takeover, as player and stat. */
export function snapStats(rec: PlayRecord, played: Played): Array<[number, TakeoverStat]> {
  const o = rec.spec.outcome;
  const f = played.result.facts;
  const out: Array<[number, TakeoverStat]> = [];
  const id = (i: number | undefined): number => (i === undefined || i < 0 ? -1 : i < 11 ? rec.spec.offPlayers[i]?.id ?? -1 : rec.spec.defPlayers[i - 11]?.id ?? -1);
  const d = (i: number | undefined) => (i === undefined ? -1 : id(i + 11));
  const add = (who: number, stat: TakeoverStat) => {
    if (who >= 0) out.push([who, stat]);
  };
  if (o.kind === "penalty") return out;
  if (rec.spec.special) {
    // A kick belongs to the man who hits it and the man who snaps it.
    const k = f.kick;
    if (!k || rec.spec.special === "onside") return out;
    const punt = rec.spec.special === "punt";
    if (rec.spec.special === "kickoff" && k.blocked < 0) return out;
    const net = k.yards - Math.max(0, k.returner >= 0 && !k.fair ? k.land - f.spot : 0);
    const good = k.good ?? (punt && k.blocked < 0 && !k.touchback && (net >= 40 || k.land >= 85));
    for (const who of [id(0), id(3)]) add(who, good ? "goodKick" : "badKick");
    return out;
  }
  const passer = id(o.passerIdx ?? 0);
  if (o.kind === "complete") {
    add(passer, "completionStreak");
    if ((o.airYards ?? 0) >= 20) add(passer, "deepCompletion");
    if (o.yards >= 15) add(id(o.targetIdx), "catch15");
    add(d(o.defenderIdx), "catchAllowed");
  } else if (o.kind === "incomplete") {
    add(d(o.defenderIdx), "coverStop");
    if (o.dropped) add(id(o.targetIdx), "drop");
    if (o.deflected) add(d(o.defenderIdx), "passBreakup");
  } else if (o.kind === "interception") {
    add(passer, "interceptionThrown");
    add(d(o.defenderIdx), "passBreakup");
  } else if (o.kind === "sack") {
    add(passer, "sacked");
    add(d(o.defenderIdx), "sack");
    // The blocker he got away from last.
    const beat = played.log.events.filter((e) => e.kind === "shed" && o.defenderIdx !== undefined && e.who === o.defenderIdx + 11).pop();
    add(id(beat?.by), "sackAllowed");
  } else if (o.kind === "run") {
    const blockers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((i) => i !== o.carrierIdx);
    if (o.yards >= 10) {
      add(id(o.carrierIdx), "run10");
      for (const i of blockers) add(id(i), "leadRun");
    }
    if (o.yards <= 0) for (const i of [o.carrierIdx, ...blockers.slice(5)]) add(id(i), "stuffed");
    if (o.yards <= 3) add(d(o.tacklerIdx), "runStop");
    if (o.yards < 0) add(d(o.tacklerIdx), "tackleForLoss");
  } else if (o.kind === "fumble") add(id(o.carrierIdx ?? o.targetIdx), "fumble");
  if (o.kind === "scramble" && o.yards >= 10) add(id(o.carrierIdx), "run10");
  const near = played.log.events.find((e) => e.kind === "pressure");
  if (!near && ["complete", "incomplete", "interception"].includes(o.kind)) for (const i of [1, 2, 3, 4, 5]) add(id(i), "cleanPocket");
  if (near && o.kind !== "sack") add(id(near.by), "pressure");
  if (f.brokenTackles > 0 && f.carrier >= 0 && f.carrier < 11) {
    add(id(f.carrier), "brokenTackle");
    const holding = new Set<number>();
    for (const e of played.log.events) if (e.kind === "break" && e.who === f.carrier && e.by !== undefined && e.by >= 11 && e.by !== f.tackler) holding.add(e.by);
    for (const i of holding) add(id(i), "missedTackle");
  }
  for (const e of played.log.events) if (e.kind === "pancake") add(id(e.by), "pancake");
  return out;
}

/** Hit force per player, in kilonewtons summed over the snap. Leaning on a man is not a hit. */
export function snapHits(rec: PlayRecord, played: Played): Record<number, number> {
  const out: Record<number, number> = {};
  for (const e of played.log.events) {
    // Put on his back: as much as a head-on tackle.
    if (e.kind === "pancake") { const p = e.who === undefined || e.who < 0 ? undefined : e.who < 11 ? rec.spec.offPlayers[e.who] : rec.spec.defPlayers[e.who - 11]; if (p) out[p.id] = (out[p.id] ?? 0) + 8; }
    if (e.kind !== "contact" || (e.value ?? 0) < 2.5) continue;
    for (const i of [e.who, e.by]) {
      const p = i === undefined || i < 0 ? undefined : i < 11 ? rec.spec.offPlayers[i] : rec.spec.defPlayers[i - 11];
      // About fifty kilos of shared mass stopping in a tenth of a second.
      if (p) out[p.id] = (out[p.id] ?? 0) + Math.min(9, 0.5 * (e.value ?? 0));
    }
  }
  return out;
}

export interface Heat { takeovers: TakeoverState; hits: Record<number, number> }
/** Adds a watched snap to the game's running totals. Returns any takeover that began or ended. */
export function warm(g: GameState, rec: PlayRecord, played: Played): TakeoverEvent[] {
  const heat = (g.heat ??= { takeovers: {}, hits: {} });
  const hits = snapHits(rec, played);
  for (const k in hits) heat.hits[k] = (heat.hits[k] ?? 0) + hits[k];
  const events: TakeoverEvent[] = [];
  for (const [who, stat] of snapStats(rec, played)) {
    const p = g.players[who];
    if (!p) continue;
    const r = trackTakeover(heat.takeovers, p, stat);
    heat.takeovers = r.state;
    if (r.event) events.push(r.event);
  }
  return events;
}
export function hot(g: GameState): Record<number, string | null> {
  const out: Record<number, string | null> = {};
  for (const k in g.heat?.takeovers) out[Number(k)] = activeTakeover(g.heat!.takeovers, Number(k));
  return out;
}
