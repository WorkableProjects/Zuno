/**
 * Contract negotiation for your own team: open talks, trade counters (max 3), a mood meter that can end the talks.
 * Pure and seeded; the CPU teams keep using signPlayer directly.
 */
import { askingSalary, askingYears, offerInterest, signPlayer, type Offer } from "./gmCareer";
import { fullName } from "./gmPlayers";
import { clamp, rngFor } from "./gmRandom";
import type { Career, Negotiation } from "./gmTypes";

export const MAX_ROUNDS = 3;

export interface Terms { years: number; perYear: number; guar: number }
export interface CounterResult { status: Negotiation["status"]; mood: number; ask: Terms; message: string }

const toOffer = (t: Terms): Offer => ({ years: t.years, salary: t.perYear, guarantee: t.guar, incentives: 0 });
const round1 = (n: number) => Math.round(n * 10) / 10;

/** True once a player has walked away from your team in this offseason. */
export const refusesTeam = (c: Career, playerId: number): boolean => c.negotiations?.[playerId]?.status === "walked";

/** The interest a player has in exactly his ask; an offer that gets near this is acceptable. */
function baseline(c: Career, playerId: number, ask: Terms): number {
  return offerInterest(c, c.players[playerId], c.userTeam, toOffer(ask));
}

export function openNegotiation(c: Career, playerId: number): Negotiation {
  c.negotiations ??= {};
  const existing = c.negotiations[playerId];
  if (existing && existing.status !== "signed") return existing;
  const p = c.players[playerId];
  const ask: Terms = { years: askingYears(p), perYear: askingSalary(c, p), guar: 0.5 };
  // Team quality, role and loyalty live in offerInterest; compare it with a typical value to get a starting mood.
  const interest = baseline(c, playerId, ask);
  // Personality: loyal players are patient with their own club, mercenaries and short fuses less so.
  const temper = (p.persona?.includes("Loyal") && p.teamId === c.userTeam ? 6 : 0) - (p.persona?.includes("Short fuse") ? 6 : 0) - (p.persona?.includes("Mercenary") ? 3 : 0);
  const mood = Math.round(clamp(50 + (interest - 0.88) * 160 + (p.morale - 50) / 5 + temper, 25, 80));
  const n: Negotiation = { playerId, round: 0, mood, ask, status: "open" };
  c.negotiations[playerId] = n;
  return n;
}

export function counter(c: Career, playerId: number, offer: Terms): CounterResult {
  const n = openNegotiation(c, playerId);
  const p = c.players[playerId];
  const done = (message: string): CounterResult => ({ status: n.status, mood: n.mood, ask: n.ask, message });
  if (n.status === "walked") return done(`${fullName(p)} has walked away and will not talk to you again this offseason.`);
  if (n.status === "signed") return done(`${fullName(p)} is already signed.`);
  const terms: Terms = { years: clamp(Math.round(offer.years), 1, 6), perYear: clamp(round1(offer.perYear), 0.5, 70), guar: clamp(offer.guar, 0, 1) };
  n.lastOffer = terms;
  const r = rngFor(c.seed, "neg", playerId, n.round);
  const interest = offerInterest(c, p, c.userTeam, toOffer(terms));
  const target = baseline(c, playerId, n.ask);
  const need = target - (n.mood - 50) / 400;
  if (interest >= need) {
    const res = signPlayer(c, playerId, c.userTeam, toOffer(terms), true);
    if (res.ok) {
      n.status = "signed";
      n.mood = clamp(n.mood + 10, 0, 100);
      return done(`Deal. ${res.message}`);
    }
    return done(`${res.message} Adjust the offer or clear room.`);
  }
  n.round++;
  const ratio = terms.perYear / Math.max(0.5, n.ask.perYear);
  const gap = need - interest;
  let drop: number;
  let tone: string;
  if (ratio < 0.7) { drop = 28 + Math.floor(r() * 6); tone = "That is an insult."; }
  else if (ratio < 0.85) { drop = 15 + Math.floor(r() * 4); tone = "That is well below market."; }
  else if (gap > 0.04) { drop = 6 + Math.floor(r() * 3); tone = "We are not there yet."; }
  else { drop = -(4 + Math.floor(r() * 3)); tone = "We are close."; }
  n.mood = clamp(n.mood - drop, 0, 100);
  if (n.mood <= 0 || n.round >= MAX_ROUNDS) {
    n.status = "walked";
    return done(n.mood <= 0 ? `${fullName(p)} is done talking and walks away. He will not negotiate with you for the rest of the offseason.` : `Talks break down after ${MAX_ROUNDS} rounds. ${fullName(p)} walks and will not negotiate with you for the rest of the offseason.`);
  }
  // The ask moves toward the offer: a happy player gives more ground, an annoyed one digs in.
  const give = clamp(0.25 + n.mood / 250, 0.15, 0.6);
  const perYear = round1(Math.max(terms.perYear, n.ask.perYear - (n.ask.perYear - terms.perYear) * give));
  n.ask = { years: terms.years === n.ask.years ? n.ask.years : Math.round((n.ask.years + terms.years) / 2), perYear, guar: clamp(round1(n.ask.guar + (terms.guar - n.ask.guar) * give), 0, 1) };
  return done(`${tone} Agent: "We could do $${n.ask.perYear}M a year over ${n.ask.years} years with ${Math.round(n.ask.guar * 100)}% guaranteed."`);
}
