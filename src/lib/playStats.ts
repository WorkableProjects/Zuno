/**
 * How long, how often and how recently each game was played on this device. Kept in localStorage; it never leaves the browser.
 * Only time with the page in sight counts.
 */
import { useSyncExternalStore } from "react";

export interface PlayStat {
  secs: number;
  sessions: number;
  /** When it was last played (ms). */
  last: number;
}
export type PlayStats = Record<string, PlayStat>;

const KEY = "zuno.playstats";
const TICK_MS = 15_000;

/** Accepts only well-formed numbers, so an edited value can never break a page. */
export function cleanStats(raw: unknown): PlayStats {
  if (!raw || typeof raw !== "object") return {};
  const out: PlayStats = {};
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^[a-z0-9-]{1,24}$/.test(k) || !v || typeof v !== "object") continue;
    const r = v as Record<string, unknown>;
    out[k] = { secs: n(r.secs), sessions: Math.floor(n(r.sessions)), last: n(r.last) };
  }
  return out;
}

function read(): PlayStats {
  try {
    return cleanStats(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return {};
  }
}

let stats = read();
const listeners = new Set<() => void>();
export const getPlayStats = () => stats;
export function subscribePlayStats(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const usePlayStats = () => useSyncExternalStore(subscribePlayStats, getPlayStats, getPlayStats);

/** Pure: adds time (and maybe a session) to one game. */
export function addPlay(all: PlayStats, gameType: string, secs: number, session: boolean, now: number): PlayStats {
  const was = all[gameType] ?? { secs: 0, sessions: 0, last: 0 };
  return { ...all, [gameType]: { secs: was.secs + Math.max(0, secs), sessions: was.sessions + (session ? 1 : 0), last: now } };
}
function commit(next: PlayStats) {
  stats = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    /* storage unavailable: counts last for this visit */
  }
  listeners.forEach((l) => l());
}

/** Starts a session and keeps its clock. Call what it returns when the game ends. */
export function startPlaying(gameType: string): () => void {
  commit(addPlay(stats, gameType, 0, true, Date.now()));
  let from = performance.now();
  let seen = document.visibilityState === "visible";
  const bank = () => {
    const now = performance.now();
    if (seen && now - from >= 1000) commit(addPlay(stats, gameType, (now - from) / 1000, false, Date.now()));
    from = now;
    seen = document.visibilityState === "visible";
  };
  const id = window.setInterval(bank, TICK_MS);
  document.addEventListener("visibilitychange", bank);
  window.addEventListener("pagehide", bank);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", bank);
    window.removeEventListener("pagehide", bank);
    bank();
  };
}

/** The most recently played game, if any. */
export function lastPlayed(all: PlayStats): string | null {
  return Object.entries(all).sort((a, b) => b[1].last - a[1].last)[0]?.[0] ?? null;
}

/** "45 min", "3 h", "1.5 h". */
export function playedFor(secs: number): string {
  if (secs < 60) return "Under 1 min";
  if (secs < 3600) return `${Math.floor(secs / 60)} min`;
  const h = secs / 3600;
  return `${h < 10 ? Math.floor(h * 10) / 10 : Math.floor(h)} h`;
}
/** "Today", "Yesterday", "5 days ago", "Mar 3". */
export function playedAgo(at: number, now = Date.now()): string {
  const day = (t: number) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000; };
  const days = day(now) - day(at);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
