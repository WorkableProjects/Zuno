import { handTotal, isBlackjack, type BjOnline } from "../../games/blackjack/bjEngine";
import type { DrawOnline } from "../../games/drawit/drawEngine";
import type { Player as HbPlayer } from "../../games/headbands/headbandsEngine";
import type { SessionState as JeoState } from "../../games/jeopardy/jeopardyEngine";
import type { Vote } from "../../games/liar/liarEngine";
import type { RpgOnline } from "../../games/rpg/rpgRoom";

/**
 * What happened in a party game, read from two states of it, one after the other. Every function here is pure except for `night`,
 * which is what it remembers of tonight: everything that is played in one room, or on one screen until it is closed.
 *
 * Each returns the ids of the trophies whose moment this was (lib/achievements.ts). `me` is the player on this device; null is a
 * screen everybody shares, where anybody's moment counts.
 */
export type Night = Record<string, number>;
const mine = (me: string | null, id: string) => me === null || id === me;
const bump = (n: Night, k: string, by = 1) => (n[k] = (n[k] ?? 0) + by);
const lead = (players: ReadonlyArray<{ id: string; at: number }>, id: string) => players.length > 1 && players.every((p) => p.id === id || p.at < (players.find((x) => x.id === id)?.at ?? -1));

// ---------- Blackjack ----------
export function blackjackFeats(a: BjOnline | null, b: BjOnline, me: string | null, n: Night): string[] {
  const out: string[] = [], settled = (g: BjOnline | null) => g?.phase === "results" || g?.phase === "over";
  for (const p of b.players) {
    if (!mine(me, p.id)) continue;
    const k = p.id;
    if (n[`${k}:start`] === undefined || (b.round <= 1 && b.phase === "betting" && a?.phase === "over")) { n[`${k}:start`] = p.chips + (b.bets[k] ?? 0); n[`${k}:low`] = 0; n[`${k}:led`] = 0; n[`${k}:behind`] = 0; }
    // What there was before this round's bet.
    if (b.phase === "betting" && !b.bets[k]) { if (p.chips > 0 && p.chips < b.minBet * 2) { n[`${k}:low`] = 1; n[`${k}:run`] = 0; } }
    if (!settled(b) || (settled(a) && a!.round === b.round)) continue;
    const hands = b.hands[k] ?? [];
    if (!hands.length) continue;
    const won = (h: (typeof hands)[number]) => h.result === "win" || h.result === "blackjack";
    if (hands.some((h) => h.result === "blackjack" || (isBlackjack(h) && won(h)))) out.push("bj-natural");
    if (hands.some((h) => h.doubled && won(h))) out.push("bj-double");
    if (hands.length > 1 && hands.every(won)) out.push("bj-split");
    if (b.dealerTotal === 20 && hands.some(won)) out.push("bj-beat-20");
    if (hands.some((h) => h.cards.length >= 5 && won(h))) out.push("bj-five");
    if (hands.some((h) => h.result === "win" && handTotal(h.cards).total <= 12)) out.push("bj-twelve");
    if (p.chips >= n[`${k}:start`] * 3) out.push("bj-triple");
    // From the last bet: every round since has to be won.
    const ahead = hands.reduce((s, h) => s + h.payout - h.bet, 0);
    if (n[`${k}:low`]) { if (ahead > 0) { if (bump(n, `${k}:run`) >= 5) out.push("bj-last-chip"); } else n[`${k}:low`] = 0; }
    if (hands.some((h) => h.result === "bust")) n[`${k}:bust`] = 1;
    if (!n[`${k}:bust`] && bump(n, `${k}:clean`) >= 10) out.push("bj-no-bust");
    if (lead(b.players.filter((x) => !x.removed).map((x) => ({ id: x.id, at: x.chips })), k)) bump(n, `${k}:led`); else n[`${k}:behind`] = 1;
    if (b.phase === "results" && b.rounds >= 5 && b.round >= b.rounds && !n[`${k}:behind`] && n[`${k}:led`] >= 5) out.push("bj-lead");
  }
  return out;
}

// ---------- Jeopardy (one screen; the teams are the players) ----------
export function jeopardyFeats(a: JeoState | null, b: JeoState, _me: string | null, n: Night, clues = 25): string[] {
  const out: string[] = [];
  if (!a || a.sessionId !== b.sessionId || b.used.length < a.used.length) { n.half = -1; n.trailed = 0; }
  if (!a) return out;
  const top = (s: JeoState) => { const m = Math.max(...s.teams.map((t) => t.score)), who = s.teams.flatMap((t, i) => (t.score === m ? [i] : [])); return who.length === 1 ? who[0] : -1; };
  b.marks.forEach((m, i) => {
    if (m !== 1 || a.marks[i] === 1 || !b.dailyDouble?.locked || b.dailyDouble.team !== i) return;
    out.push("jeo-daily");
    if (b.dailyDouble.wager >= 1000 && b.dailyDouble.wager >= b.base[i]) out.push("jeo-true-daily");
  });
  if (b.clueLog.length > a.clueLog.length) {
    const last = b.clueLog[b.clueLog.length - 1], cat = b.clueLog.filter((r) => r.categoryId === last.categoryId);
    if (cat.length >= 4 && last.winner !== null && cat.every((r) => r.winner === last.winner) && b.used.length >= cat.length) out.push("jeo-category");
    if (last.outcome === "correct" && !last.attempts.some((x) => x.mark === -1)) { if (!n.missed && bump(n, "opening") === 3) out.push("jeo-opener"); } else n.missed = 1;
    if (b.clueLog.length >= Math.min(15, clues) && b.clueLog.length === clues && b.clueLog.every((r) => r.outcome === "correct" && !r.attempts.some((x) => x.mark === -1))) out.push("jeo-perfect");
    if (n.half < 0 && b.clueLog.length * 2 >= clues) { const low = Math.min(...b.teams.map((t) => t.score)), who = b.teams.flatMap((t, i) => (t.score === low ? [i] : [])); n.half = who.length === 1 ? who[0] : 99; }
    // Who leads after each clue, once somebody does.
    const now = top(b);
    if (now >= 0) { if (n.first === undefined || b.clueLog.length === 1) n.first = now; else if (n.first !== now) n.trailed = 1; } else if (b.clueLog.length > 1) n.trailed = 1;
  }
  b.final.marks.forEach((m, i) => { if (m === 1 && a.final.marks[i] !== 1 && b.final.wagers[i] >= 1000 && b.final.wagers[i] >= b.base[i]) out.push("jeo-all-in"); });
  if (b.phase === "results" && a.phase !== "results" && b.teams.length > 1) {
    const won = top(b);
    if (won >= 0 && won === n.half) out.push("jeo-comeback");
    if (won >= 0 && !n.trailed && n.first === won && b.clueLog.length >= Math.min(15, clues)) out.push("jeo-lead");
  }
  return out;
}

// ---------- Headbands ----------
export interface HbView { phase: "play" | "over"; players: Array<Pick<HbPlayer, "id" | "solved" | "solvedOrder" | "byHost" | "removed" | "questions" | "guesses">> }
export function headbandsFeats(a: HbView | null, b: HbView, me: string | null, n: Night): string[] {
  const out: string[] = [], here = b.players.filter((p) => !p.removed);
  if (!a) return out;
  for (const p of here) {
    const was = a.players.find((x) => x.id === p.id);
    if (!p.solved || was?.solved || !was || !mine(me, p.id) || p.byHost) continue;
    // The one-screen game counts these itself; a phone does it here.
    if (me !== null) out.push("guessedIdentity");
    if (p.guesses <= 1) out.push("head-one-guess");
    if (p.questions === 0) out.push("head-no-questions"); else if (p.questions <= 5) out.push("head-five");
    if (p.questions >= 20) out.push("head-long-way");
    const first = p.solvedOrder === 1 && here.length >= 3;
    if (first && !n.games) out.push("head-opener");
    n[`${p.id}:won`] = first ? 1 : 0;
    n[`${p.id}:clean`] = p.guesses <= 1 && p.questions <= 7 ? 1 : 0;
  }
  if (b.phase === "over" && a.phase !== "over") {
    if (here.length >= 6 && here.every((p) => p.solved)) out.push("head-everybody");
    for (const p of here.filter((x) => mine(me, x.id))) {
      // First three times in a row, and a night in which every game was a clean one.
      n[`${p.id}:row`] = n[`${p.id}:won`] ? (n[`${p.id}:row`] ?? 0) + 1 : 0;
      if (n[`${p.id}:row`] >= 3) out.push("head-three-row");
      if (n[`${p.id}:clean`]) { if (!n[`${p.id}:mess`] && bump(n, `${p.id}:cleans`) >= 3) out.push("head-clean-night"); } else n[`${p.id}:mess`] = 1;
      n[`${p.id}:won`] = n[`${p.id}:clean`] = 0;
    }
    bump(n, "games");
  }
  return out;
}

// ---------- LIAR ----------
export interface LiarView { phase: string; round: number; turnIndex: number; rounds: number; storytellerId: string | null; lieIndex: number | null; votes: Record<string, Vote> | null; scores: Record<string, number>; scoring: boolean; endedEarly: boolean }
export function liarFeats(a: LiarView | null, b: LiarView, me: string | null, n: Night): string[] {
  const out: string[] = [];
  if (!a) return out;
  if (b.phase === "reveal" && (a.phase !== "reveal" || a.turnIndex !== b.turnIndex || a.round !== b.round) && b.votes && b.lieIndex !== null) {
    const cast = Object.entries(b.votes).filter(([id, v]) => id !== b.storytellerId && v !== "abstain"), right = cast.filter(([, v]) => v === b.lieIndex).map(([id]) => id);
    for (const [id] of cast) {
      if (!mine(me, id)) continue;
      if (right.includes(id)) {
        out.push("spottedLie");
        if (right.length === 1 && cast.length >= 3) out.push("liar-only-one");
        if (bump(n, `${id}:row`) === 3) out.push("liar-three-row");
      } else { n[`${id}:row`] = 0; n[`${id}:wrong`] = 1; }
    }
    const s = b.storytellerId;
    if (s && mine(me, s) && cast.length >= 2) {
      if (!right.length) { if (bump(n, `${s}:fooled`) === 2) out.push("liar-twice"); if (!n.turns) out.push("liar-opener"); } else n[`${s}:caught`] = 1;
      if (right.length === 1 && cast.length >= 3) out.push("liar-one-away");
      if (right.length === cast.length && cast.length >= 3) out.push("liar-all-caught");
      bump(n, `${s}:told`);
    }
    bump(n, "turns");
  }
  if (b.phase === "done" && a.phase !== "done") {
    if (!b.endedEarly) for (const id of Object.keys(b.scores)) {
      if (!mine(me, id)) continue;
      if (b.scoring && lead(Object.entries(b.scores).map(([x, at]) => ({ id: x, at })), id)) out.push("liar-winner");
      if (n[`${id}:told`] && !n[`${id}:wrong`] && !n[`${id}:caught`] && (n.turns ?? 0) >= 3) out.push("liar-perfect");
    }
    for (const k of Object.keys(n)) if (k.endsWith(":fooled")) n[k] = 0;
  }
  return out;
}

// ---------- Rock Paper Gamble ----------
export type RpgView = Pick<RpgOnline, "phase" | "players" | "startingMoney" | "result" | "bomb" | "event" | "endedEarly" | "match"> & { duel: Pick<NonNullable<RpgOnline["duel"]>, "challenger" | "challengee" | "wager" | "score" | "last" | "round"> | null };
export function rpgFeats(a: RpgView | null, b: RpgView, me: string | null, n: Night): string[] {
  const out: string[] = [];
  if (!a || (a.phase === "over" && b.phase !== "over")) for (const k of Object.keys(n)) if (/:(low|run|behind)$|^duels$/.test(k)) n[k] = 0;
  if (!a) return out;
  const d = b.duel, sides = d ? [d.challenger, d.challengee] : [];
  if (d && !a.duel) { n.ties = 0; for (const id of sides) { n[`${id}:down`] = 0; n[`${id}:all`] = 0; } }
  if (d) {
    for (const id of sides) {
      const other = sides.find((x) => x !== id)!;
      if ((d.score[other] ?? 0) >= 2 && !(d.score[id] ?? 0)) n[`${id}:down`] = 1;
      if (d.wager > 0 && (b.phase === "betting" || b.phase === "duel") && b.players.find((p) => p.id === id)?.coins === 0) n[`${id}:all`] = 1;
    }
    if (d.last && (d.last !== a.duel?.last) && (!a.duel?.last || a.duel.round !== d.round || a.duel.last.winner !== d.last.winner)) { if (d.last.reason === "same") { if (bump(n, "ties") === 3 && (me === null || sides.includes(me))) out.push("rpg-ties"); } else n.ties = 0; }
  }
  const r = b.result;
  if (r && !a.result && !r.void && r.winner && r.loser) {
    const score = (b.duel ?? a.duel)?.score ?? {};
    if (mine(me, r.winner)) {
      out.push("rpg-duel");
      if (!(score[r.loser] ?? 0)) out.push("rpg-clean");
      if (n[`${r.winner}:down`]) out.push("rpg-from-two");
      if (n[`${r.winner}:all`]) out.push("rpg-all-in");
      if (n[`${r.winner}:low`] && bump(n, `${r.winner}:run`) >= 5) out.push("rpg-last-chip");
      if (!n[`${r.winner}:lost`] && bump(n, `${r.winner}:wins`) >= 4) out.push("rpg-unbeaten");
    }
    n[`${r.loser}:lost`] = 1;
    n[`${r.loser}:run`] = 0;
    if (r.backers.some((id) => mine(me, id))) out.push("rpg-bet");
    bump(n, "duels");
    const seats = b.players.filter((p) => !p.removed).map((p) => ({ id: p.id, at: p.coins }));
    for (const p of seats) {
      if (p.at > 0 && p.at <= b.startingMoney * 0.1) n[`${p.id}:low`] = 1;
      if (!lead(seats, p.id)) n[`${p.id}:behind`] = 1;
    }
  }
  if (a.bomb && b.event && b.event.id !== a.event?.id && b.event.kind === "bomb" && b.event.tone === "good" && mine(me, a.bomb.target)) out.push("rpg-bomb");
  if (b.phase === "over" && a.phase !== "over" && !b.endedEarly && (n.duels ?? 0) >= 4) for (const p of b.players) if (!p.removed && mine(me, p.id) && p.coins > 0 && !n[`${p.id}:behind`]) out.push("rpg-lead");
  return out;
}

// ---------- Draw It ----------
/** `colors`: how many colors are on the paper of the one who draws, where this device knows it. */
export function drawFeats(a: DrawOnline | null, b: DrawOnline, me: string | null, n: Night, colors = 0): string[] {
  const out: string[] = [];
  if (!a) return out;
  const others = b.players.filter((p) => !p.removed && p.id !== b.drawer), found = (g: DrawOnline) => Object.keys(g.turnPoints).filter((id) => id !== g.drawer);
  if (a.turnKey === b.turnKey) {
    const fresh = found(b).filter((id) => !found(a).includes(id));
    if (fresh.length) {
      if (fresh.some((id) => mine(me, id))) out.push("draw-guess");
      if (!found(a).length) {
        n[`${fresh[0]}:first`] = (n[`${fresh[0]}:first`] ?? 0) + 1;
        if (mine(me, b.drawer) && b.drawSeconds - b.timeLeft <= 5) out.push("draw-five-seconds");
      }
      if (mine(me, b.drawer)) {
        if (colors === 1) out.push("draw-one-color");
        if (others.length >= 3 && found(b).length === others.length) out.push("draw-everybody");
      }
    }
  } else if (b.phase === "pick" && b.round !== a.round) for (const p of b.players) { n[`${p.id}:first`] = 0; }
  if ((b.phase === "reveal" || b.phase === "over") && a.phase === "draw") {
    const got = found(b).length, d = b.drawer;
    // Everybody but the one who sits it out draws once a round: being first at every word but one's own.
    bump(n, "words");
    if (mine(me, d)) {
      if (!got && others.length >= 2) out.push("draw-nobody");
      if (got) { if (!n[`${d}:missed`] && bump(n, `${d}:drawn`) >= 3) out.push("draw-clean-night"); } else n[`${d}:missed`] = 1;
      if (got === others.length && others.length >= 2) { if (!n[`${d}:short`] && bump(n, `${d}:full`) >= 3) out.push("draw-perfect-night"); } else n[`${d}:short`] = 1;
    }
    for (const p of others) if (mine(me, p.id) && others.length >= 2 && (n[`${p.id}:first`] ?? 0) >= others.length) out.push("draw-first-always");
  }
  return out;
}

// ---------- Survey Feud ----------
export interface FeudView { phase: string; strikes: number; maxStrikes: number; round: number; board: ReadonlyArray<{ text: string; points: number; by: string | null } | null>; cleared?: boolean }
export function feudFeats(a: FeudView | null, b: FeudView, me: string | null, n: Night): string[] {
  const out: string[] = [];
  if (!a) return out;
  const found = (g: FeudView) => g.board.filter(Boolean).length;
  const ended = b.phase === "roundEnd" && a.phase !== "roundEnd", cleared = ended && (b.cleared ?? (a.board.length > 0 && found(a) === a.board.length));
  if (b.round !== a.round) n.row = 0;
  if (b.round === a.round && b.strikes > a.strikes) { n.row = 0; if (n.said === undefined) n.said = 0; }
  // The board opens up when a round ends; only what somebody said counts.
  if (b.round === a.round && found(b) > found(a) && (!ended || (cleared && found(a) < b.board.length))) {
    const at = b.board.findIndex((x, i) => x && !a.board[i]), by = b.board[at]?.by ?? null;
    if (me === null || by === me) {
      if (at === 0) out.push("feud-top");
      if (at === 0 && !found(a) && !b.strikes) out.push("feud-first-try");
      if (n.said === undefined) out.push("feud-opener");
      if (bump(n, "row") === 3) out.push("feud-three-row");
    } else n.row = 0;
    n.said = 1;
  }
  if (ended) {
    if (!cleared && found(a) === a.board.length - 1) out.push("feud-one-left");
    if (cleared && b.maxStrikes > 1 && b.strikes === b.maxStrikes - 1) out.push("feud-last-strike");
    if (cleared) { if (!n.lost && bump(n, "cleared") >= 3) out.push("feud-every-board"); } else n.lost = 1;
    n.clean = cleared && !b.strikes ? (n.clean ?? 0) + 1 : 0;
    if (n.clean >= 2) out.push("feud-twice-clean");
  }
  return out;
}
