/** Runs the broadcast queue against real time. The queue itself is pure (eventQueue.ts). */
import { useCallback, useEffect, useRef, useState } from "react";
import { advanceQueue, clearQueue, emptyQueue, enqueue, holdUntil, queueHolds, queueWake, skipItem, skipWhere, type NewItem, type QItem, type Queue } from "./eventQueue";

export interface OnAirQueue<T> {
  active: QItem<T> | null;
  /** The next snap has to wait. */
  holding: boolean;
  /** Reads the queue as it is now, for code that runs between renders. */
  holds: () => boolean;
  push: (items: NewItem<T>[]) => void;
  skip: () => void;
  /** Keeps this item on air for `ms` from now, and no longer. `least`: never shorter than it already was. */
  keep: (id: number, ms: number, least?: boolean) => void;
  skipAll: (match: (p: T) => boolean) => void;
  clear: () => void;
}

export function useOnAir<T>(paused: boolean): OnAirQueue<T> {
  const q = useRef<Queue<T>>(emptyQueue<T>());
  const [, tick] = useState(0);
  // Time stands still while the game is paused.
  const clock = useRef({ lost: 0, stopped: null as number | null });
  const now = useCallback(() => (clock.current.stopped ?? performance.now()) - clock.current.lost, []);
  const set = useCallback((next: Queue<T>) => {
    if (next === q.current) return;
    q.current = next;
    tick((x) => x + 1);
  }, []);

  useEffect(() => {
    const c = clock.current;
    if (paused) c.stopped = performance.now();
    else if (c.stopped !== null) {
      c.lost += performance.now() - c.stopped;
      c.stopped = null;
    }
  }, [paused]);

  const wake = queueWake(q.current);
  useEffect(() => {
    if (wake === null || paused) return;
    const id = window.setTimeout(() => set(advanceQueue(q.current, now())), Math.max(0, wake - now()) + 1);
    return () => window.clearTimeout(id);
  }, [wake, paused, now, set]);

  const push = useCallback((items: NewItem<T>[]) => set(enqueue(q.current, items, now())), [now, set]);
  const skip = useCallback(() => set(skipItem(q.current, now())), [now, set]);
  const keep = useCallback((id: number, ms: number, least = false) => {
    const on = q.current.active;
    if (on && !(least && on.since + on.item.ms >= now() + ms)) set(holdUntil(q.current, id, now() + ms));
  }, [now, set]);
  const skipAll = useCallback((match: (p: T) => boolean) => set(skipWhere(q.current, now(), match)), [now, set]);
  const clear = useCallback(() => set(clearQueue(q.current)), [set]);
  const holds = useCallback(() => queueHolds(q.current), []);
  return { active: q.current.active?.item ?? null, holding: queueHolds(q.current), holds, push, skip, keep, skipAll, clear };
}
