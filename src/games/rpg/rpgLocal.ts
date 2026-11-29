import { RPG_LIMITS, type RpgSettings } from "../../game-files/schema/rpg";
import { createSession, rpgReducer, type Choice, type RpgState } from "./rpgEngine";

/** One-device pass-and-play on the shared rules. The clocks are driven by hand, never by time. */
export const LOCAL_MIN_PLAYERS = 2;
export const LOCAL_MAX_PLAYERS = 6;

/** Names must be filled in, distinct (ignoring case) and 2 to 6 of them. */
export function validateLocalNames(names: string[]): string[] {
  const out: string[] = [];
  const clean = names.map((n) => n.trim());
  if (clean.length < LOCAL_MIN_PLAYERS) out.push(`Add at least ${LOCAL_MIN_PLAYERS} players.`);
  if (clean.length > LOCAL_MAX_PLAYERS) out.push(`At most ${LOCAL_MAX_PLAYERS} players can share one device.`);
  if (clean.some((n) => n === "")) out.push("Every player needs a name.");
  const lower = clean.filter((n) => n !== "").map((n) => n.toLowerCase());
  if (new Set(lower).size !== lower.length) out.push("Two players share a name. Names must be different.");
  return out;
}

const run = (s: RpgState, until: (s: RpgState) => boolean, cap = 200): RpgState => {
  let next = s;
  for (let i = 0; i < cap && !until(next); i++) next = rpgReducer(next, { type: "tick" });
  return next;
};

/** A fresh local game, already past the countdown. No shop and no spectator bets: everyone is a duelist in turn. */
export function createLocalSession(names: string[], startingMoney: number): RpgState {
  const players = names.map((n, i) => ({ id: `p${i + 1}`, name: n.trim() }));
  const settings: Partial<RpgSettings> = {
    startingMoney,
    items: false,
    selectSeconds: RPG_LIMITS.maxSeconds,
    bettingSeconds: RPG_LIMITS.minSeconds,
    roundSeconds: RPG_LIMITS.maxSeconds,
    resultsSeconds: RPG_LIMITS.minSeconds,
  };
  return run(createSession(players, settings), (s) => s.phase === "select");
}

/** Challenges and skips straight past the betting window, into the first round. */
export function challengeLocal(s: RpgState, target: string, wager: number): RpgState {
  const active = s.players[s.active];
  const next = rpgReducer(s, { type: "challenge", by: active.id, target, wager });
  if (next === s) return s;
  return run(next, (x) => x.phase !== "betting");
}

/** Locks both picks at once, so the engine never holds one pick on its own where a render could show it. */
export function playRoundLocal(s: RpgState, first: { id: string; choice: Choice }, second: { id: string; choice: Choice }): RpgState {
  return rpgReducer(rpgReducer(s, { type: "pick", by: first.id, choice: first.choice }), { type: "pick", by: second.id, choice: second.choice });
}

/** Closes the round overlay: the next round, or the payout when the duel is decided. */
export function closeOverlay(s: RpgState): RpgState {
  return run(s, (x) => x.phase !== "duel" || (x.duel?.overlay ?? 0) === 0, 10);
}

/** Leaves the payout screen for the next challenger, or the final standings. */
export function nextTurn(s: RpgState): RpgState {
  return run(s, (x) => x.phase !== "results", RPG_LIMITS.maxSeconds + 2);
}
