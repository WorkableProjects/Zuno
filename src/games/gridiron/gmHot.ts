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
  if (rec.spec.special || o.kind === "penalty") return out;
  const id = (i: number | undefined): number => (i === undefined || i < 0 ? -1 : i < 11 ? rec.spec.offPlayers[i]?.id ?? -1 : rec.spec.defPlayers[i - 11]?.id ?? -1);
  const d = (i: number | undefined) => (i === undefined ? -1 : id(i + 11));
  const add = (who: number, stat: TakeoverStat) => {
    if (who >= 0) out.push([who, stat]);
  };
  const passer = id(o.passerIdx ?? 0);
  if (o.kind === "complete") {
    add(passer, "completionStreak");
    if ((o.airYards ?? 0) >= 20) add(passer, "deepCompletion");
    if (o.yards >= 15) add(id(o.targetIdx), "catch15");
    add(d(o.defenderIdx), "catchAllowed");
  } else if (o.kind === "incomplete") {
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
    if (o.yards >= 10) add(id(o.carrierIdx), "run10");
    if (o.yards <= 0) add(id(o.carrierIdx), "stuffed");
    if (o.yards < 0) add(d(o.tacklerIdx), "tackleForLoss");
  } else if (o.kind === "fumble") add(id(o.carrierIdx ?? o.targetIdx), "fumble");
  const near = played.log.events.find((e) => e.kind === "pressure");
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
