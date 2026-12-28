/**
 * Takeovers during one game. Feed each relevant stat to trackTakeover; a Superstar who reaches his goal switches on,
 * and stays on until the other side reaches one of the break conditions. After a break he can earn it again.
 */
import { ABILITY_BY_ID } from "./defs";
import type { Ability, TakeoverStat } from "./types";

export interface TakeoverSlot {
  ability: string;
  progress: number;
  active: boolean;
  /** He earned it a second time while it was on: everything it does, it does twice as much. */
  max?: boolean;
  /** Counts toward losing it, per stat, since it switched on. */
  against: Partial<Record<TakeoverStat, number>>;
}
export type TakeoverState = Record<number, TakeoverSlot>;
export interface TakeoverEvent {
  kind: "earn" | "lose";
  playerId: number;
  ability: string;
  name: string;
  text: string;
}

const takeoverOf = (ids: readonly string[] | undefined): Ability | undefined => {
  for (const id of ids ?? []) {
    const a = ABILITY_BY_ID.get(id);
    if (a?.tier === "takeover") return a;
  }
  return undefined;
};

export const activeTakeover = (state: TakeoverState, playerId: number): string | null => (state[playerId]?.active ? state[playerId].ability + (state[playerId].max ? "!" : "") : null);

/** Returns the next state (the input is not changed) and the event, if this stat switched a takeover on or off. */
export function trackTakeover(state: TakeoverState, player: { id: number; abilities?: string[] }, stat: TakeoverStat): { state: TakeoverState; event: TakeoverEvent | null } {
  const a = takeoverOf(player.abilities);
  if (!a?.earn) return { state, event: null };
  const prev = state[player.id] ?? { ability: a.id, progress: 0, active: false, against: {} };
  const slot: TakeoverSlot = { ...prev, against: { ...prev.against } };
  let event: TakeoverEvent | null = null;
  const breaker = a.lose?.find((l) => l.stat === stat);
  if (!slot.active) {
    if (stat === a.earn.stat && ++slot.progress >= a.earn.count) {
      slot.active = true;
      slot.against = {};
      event = { kind: "earn", playerId: player.id, ability: a.id, name: a.name, text: a.text };
    } else if (breaker && slot.progress > 0) slot.progress--; // a bad play sets the goal back
  } else if (stat === a.earn.stat && !slot.max && ++slot.progress >= a.earn.count * 2) {
    slot.max = true;
    slot.against = {};
    event = { kind: "earn", playerId: player.id, ability: a.id, name: `${a.name}, maximum`, text: "Everything it does, twice as much." };
  } else if (breaker) {
    const n = (slot.against[stat] ?? 0) + 1;
    slot.against[stat] = n;
    if (n >= breaker.count) {
      // From the top he falls back to the first level, and only then out of it.
      if (slot.max) { slot.max = false; slot.progress = a.earn.count; slot.against = {}; return { state: { ...state, [player.id]: slot }, event: { kind: "lose", playerId: player.id, ability: a.id, name: `${a.name}, maximum`, text: breaker.text } }; }
      slot.active = false;
      slot.progress = 0;
      slot.against = {};
      event = { kind: "lose", playerId: player.id, ability: a.id, name: a.name, text: breaker.text };
    }
  }
  return { state: { ...state, [player.id]: slot }, event };
}
