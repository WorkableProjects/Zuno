/**
 * One queue for everything the broadcast puts on air. Pure: time is passed in, so tests can run it at any speed.
 * Higher ranks go first and interrupt lower ones. Items are only ever a layer on top of the scorebug's own state,
 * so when the queue runs dry, is skipped or is cleared, what remains is the true situation.
 */
export type Rank = 0 | 1 | 2 | 3;
export const RANK = { segment: 0, inline: 1, panel: 2, takeover: 3 } as const;

export interface QItem<T> {
  id: number;
  rank: Rank;
  ms: number;
  /** The next snap waits for this item. */
  hold: boolean;
  /** Nothing cuts in on it: a man is talking. */
  firm?: boolean;
  /** Dropped if it has not started this many ms after it was queued: old news is not shown. */
  within?: number;
  queuedAt: number;
  payload: T;
}
export interface Queue<T> {
  active: { item: QItem<T>; since: number } | null;
  waiting: QItem<T>[];
  nextId: number;
}
export type NewItem<T> = Pick<QItem<T>, "rank" | "ms" | "hold" | "payload"> & { within?: number; firm?: boolean };

export const emptyQueue = <T>(): Queue<T> => ({ active: null, waiting: [], nextId: 1 });

function start<T>(q: Queue<T>, now: number): Queue<T> {
  const waiting = q.waiting.filter((i) => i.within === undefined || now - i.queuedAt <= i.within);
  const [item, ...rest] = waiting;
  return item ? { ...q, active: { item, since: now }, waiting: rest } : { ...q, active: null, waiting: [] };
}

/** Adds items. If one outranks what is on air, it cuts in; the interrupted item is over, not resumed. */
export function enqueue<T>(q: Queue<T>, items: NewItem<T>[], now: number): Queue<T> {
  if (!items.length) return q;
  let id = q.nextId;
  const waiting = [...q.waiting, ...items.map((i) => ({ ...i, id: id++, queuedAt: now }))].sort((a, b) => b.rank - a.rank || a.id - b.id);
  const next = { ...q, waiting, nextId: id };
  return !q.active || (waiting[0].rank > q.active.item.rank && !q.active.item.firm) ? start(next, now) : next;
}

/** Moves on to the next item when the current one has had its time. */
export function advanceQueue<T>(q: Queue<T>, now: number): Queue<T> {
  let out = q;
  while (out.active && now >= out.active.since + out.active.item.ms) out = start(out, out.active.since + out.active.item.ms);
  return out;
}

/** Gives the item on air until `until`, more or less than it had. Nothing happens when it is no longer on. */
export const holdUntil = <T>(q: Queue<T>, id: number, until: number): Queue<T> => (q.active?.item.id === id ? { ...q, active: { ...q.active, item: { ...q.active.item, ms: Math.max(0, until - q.active.since) } } } : q);
/** Ends the item on air. */
export const skipItem = <T>(q: Queue<T>, now: number): Queue<T> => (q.active ? start(q, now) : q);
/** Ends the item on air and everything waiting that `also` matches. */
export const skipWhere = <T>(q: Queue<T>, now: number, also: (p: T) => boolean): Queue<T> => {
  const trimmed = { ...q, waiting: q.waiting.filter((i) => !also(i.payload)) };
  return trimmed.active && also(trimmed.active.item.payload) ? start(trimmed, now) : trimmed;
};
export const clearQueue = <T>(q: Queue<T>): Queue<T> => (q.active || q.waiting.length ? { ...q, active: null, waiting: [] } : q);

export const queueBusy = <T>(q: Queue<T>): boolean => !!q.active || q.waiting.length > 0;
/** True while something on air or waiting must finish before the next snap. */
export const queueHolds = <T>(q: Queue<T>): boolean => !!q.active?.item.hold || q.waiting.some((i) => i.hold);
export const queueWake = <T>(q: Queue<T>): number | null => (q.active ? q.active.since + q.active.item.ms : null);
