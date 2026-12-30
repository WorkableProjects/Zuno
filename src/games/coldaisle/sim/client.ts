import type { Action, ActionResult, Pulse, SimClient, SimEvent, View } from "./api";
import type { GameState } from "../types";
import { act, step } from "./engine";
import { pulse, view } from "./view";

export function createSimClient(initial: GameState, options: { useWorker?: boolean } = {}): SimClient {
  let state = structuredClone(initial);
  let dead = false;
  let lastView = view(state);
  let lastPulseTick = state.clock.tick;
  const listeners = new Set<import("./api").SimListener>();
  let worker: Worker | null = null;
  let seq = 0;
  const pending = new Map<number, { action: Action; resolve: (result: ActionResult) => void }>();
  const snapshots = new Map<number, (saved: GameState) => void>();
  let lastTime = performance.now();
  let accumulated = 0;

  const notify = (events: SimEvent[], viewChanged = true) => {
    if (viewChanged) lastView = view(state);
    for (const listener of listeners) {
      if (state.clock.tick !== lastPulseTick) listener.pulse?.(pulse(state));
      if (viewChanged) listener.view?.(lastView);
      if (events.length) listener.events?.(events);
    }
    lastPulseTick = state.clock.tick;
  };
  const fallback = () => {
    if (!worker) return;
    worker.terminate();
    worker = null;
    const waiting = [...pending.values()];
    pending.clear();
    for (const request of waiting) {
      const result = act(state, request.action);
      request.resolve(result.result);
      notify(result.events);
    }
    lastTime = performance.now();
    accumulated = 0;
  };

  if (options.useWorker !== false && typeof Worker !== "undefined") {
    try {
      worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<{ id?: number; type: string; state?: GameState; result?: ActionResult; events?: SimEvent[]; pulse?: Pulse; view?: View }>) => {
        if (event.data.state) state = event.data.state;
        if (event.data.type === "snapshot" && event.data.id !== undefined && event.data.state) {
          snapshots.get(event.data.id)?.(event.data.state);
          snapshots.delete(event.data.id);
          return;
        }
        if (event.data.view) lastView = event.data.view;
        for (const listener of listeners) {
          if (event.data.pulse) listener.pulse?.(event.data.pulse);
          if (event.data.view) listener.view?.(event.data.view);
          if (event.data.events?.length) listener.events?.(event.data.events);
        }
        if (event.data.id !== undefined) {
          pending.get(event.data.id)?.resolve(event.data.result ?? { ok: true });
          pending.delete(event.data.id);
        }
        lastPulseTick = state.clock.tick;
      };
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
      worker.postMessage({ type: "init", state });
    } catch { worker = null; }
  }
  const timer = globalThis.setInterval(() => {
    if (dead || worker) return;
    const now = performance.now();
    const speed = state.godMode?.speed ?? 1;
    accumulated += Math.min(0.25, Math.max(0, (now - lastTime) / 1000)) * speed;
    lastTime = now;
    const maxTicks = speed > 1 ? Math.min(200, speed * 2) : 2;
    let ticks = Math.min(maxTicks, Math.floor(accumulated / 0.1));
    if (ticks === 0) return;
    accumulated -= ticks * 0.1;
    const events: SimEvent[] = [];
    while (ticks-- > 0) events.push(...step(state));
    notify(events, state.clock.tick % 3 === 0);
  }, 100);
  return {
    send(action) {
      if (dead) return Promise.resolve({ ok: false, reason: "invalid" });
      if (worker) return new Promise((resolve) => {
        const id = ++seq;
        pending.set(id, { action, resolve });
        worker!.postMessage({ type: "act", id, action });
      });
      const result = act(state, action);
      notify(result.events);
      return Promise.resolve(result.result);
    },
    subscribe(listener) {
      listeners.add(listener);
      listener.view?.(lastView);
      listener.pulse?.(pulse(state));
      return () => listeners.delete(listener);
    },
    load(nextState) {
      state = structuredClone(nextState);
      worker?.postMessage({ type: "load", state });
      notify([]);
      return Promise.resolve();
    },
    snapshot() {
      if (worker) return new Promise((resolve) => {
        const id = ++seq;
        snapshots.set(id, resolve);
        worker!.postMessage({ type: "snapshot", id });
      });
      return Promise.resolve(structuredClone(state));
    },
    stop() {
      dead = true;
      clearInterval(timer);
      worker?.terminate();
      worker = null;
      pending.forEach((request) => request.resolve({ ok: false, reason: "invalid" }));
      pending.clear();
      snapshots.clear();
      listeners.clear();
    },
  };
}
