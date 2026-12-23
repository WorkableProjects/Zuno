/** Special teams calls: which play each staff sends out, and what a play is worth when nobody watches it. */
import { kickTrack } from "./sim/play/flight";
import { hashSeed, mulberry32 } from "./gmRandom";
import type { OffCall, PlayOutcome, SpecialCall } from "./gmTypes";
import { describePlan } from "./plays/planData";
import { bookFor, defenseOf, kicks, leanOf, playOf, specialById, standard, type SpecialPlan, type SpecialUse } from "./sim/plan/special";
import type { DefPlan, PlayPlan } from "./sim/plan/types";

/** The drawing behind a call. A call for something that no longer exists is the standard play. */
export const planOfSpecial = (c: SpecialCall | undefined, use: SpecialUse, onside = false): SpecialPlan => {
  const p = c?.plan ?? (c && specialById(c.id));
  return p && p.use === use ? p : standard(use, onside);
};
/** A play from the book travels as its name. Anything changed about it, flipped or aimed by hand, goes along in full. */
export const callOf = (p: SpecialPlan): SpecialCall => {
  const book = specialById(p.id);
  return { id: p.id, name: p.name, ...(book === p || (book && JSON.stringify(book) === JSON.stringify(p)) ? {} : { plan: p }) };
};

export interface KickSit {
  down: number;
  dist: number;
  /** Yards from the kicking team's own goal line. */
  ballOn: number;
  quarter: number;
  clock: number;
  /** The calling team's lead. */
  lead: number;
  /** 0 to 100. */
  aggression: number;
  onside: boolean;
  fakes: boolean;
  /** Fakes the kicking team has already shown today. */
  shown?: number;
}
/** What a staff would call here, best first. The numbers are weights, not chances of working. */
export function rankSpecial(use: SpecialUse, s: KickSit, more: readonly SpecialPlan[] = []): Array<{ plan: SpecialPlan; weight: number; why: string }> {
  // Fooled once, they keep men home from then on.
  const wary = 1 + 5 * (s.shown ?? 0);
  const bold = 0.4 + s.aggression / 62;
  const late = (s.quarter === 2 || s.quarter >= 4) && s.clock < 40;
  const list = [...bookFor(use), ...more.map((plan) => ({ plan, weight: 3, tagline: "" }))];
  return list.map(({ plan, weight }) => {
    const key = plan.id.replace(/^st-[a-z]+-/, "");
    let w = weight;
    let why = "";
    const say = (by: number, text: string) => { w *= by; if (by > 1) why = text; };
    if (plan.fake) {
      const near = use === "pat" || s.dist <= 4;
      say(s.fakes && near && !late ? bold * (use === "punt" ? (s.ballOn >= 40 ? 1.6 : s.ballOn >= 28 ? 0.6 : 0) : 1) : 0, "");
    }
    if (use === "punt") {
      if (plan.aim?.kind === "high") say(s.ballOn >= 52 ? 6 : 0.15, "Hang it up and pin them deep.");
      if (plan.aim?.kind === "corner") say(s.ballOn >= 45 && s.ballOn <= 62 ? 5 : 0, "Close enough to aim for the corner.");
      if (key === "max") say(s.ballOn <= 12 ? 14 : 1, "Backed up. Protect it first.");
      if (key === "four") say(s.ballOn < 20 ? 0.2 : 1, "");
    }
    if (use === "puntret") {
      if (key === "block") say(s.ballOn <= 12 ? 4 : s.lead < 0 && s.quarter >= 4 ? 3 : s.ballOn > 50 ? 0.3 : 1, s.ballOn <= 12 ? "They are punting from their end zone. Go get it." : "You need something to happen.");
      if (key === "safe") say(s.dist <= 3 && s.ballOn >= 38 ? 6 : 1, "Short yardage. Watch for the fake.");
      if (key === "safe" && wary > 1) say(wary, "They have already faked one today.");
      if (s.ballOn >= 58 && (key === "wall" || key === "reverse")) say(0.2, "");
    }
    if (use === "fgblock") {
      if (key === "safe") say(s.dist <= 3 ? 2 : 0.6, "Short yardage. Watch for the fake.");
      if (key === "safe" && wary > 1) say(wary * 1.6, "They have already faked one today.");
      if (key !== "safe" && key !== "standard" && late) say(2.5, "This kick matters. Get a hand on it.");
    }
    if (use === "kickoff") {
      if (plan.aim?.kind === "onside") w = s.onside ? 1e4 : 0;
      else if (s.onside) w = 0.001;
      else if (plan.aim?.kind === "squib") say(late && s.lead >= 0 ? 30 : 0.4, "Take the clock with it.");
    }
    if (use === "kickret") {
      const hands = key === "hands";
      if (hands) w = s.onside ? 1e4 : 0;
      else if (s.onside) w = 0.001;
      else if (plan.swap) say(s.lead < -7 && s.quarter >= 3 ? 4 : 1, "You need a big one.");
    }
    return { plan, weight: w, why };
  }).filter((x) => x.weight > 0).sort((a, b) => b.weight - a.weight);
}
/** The staff's call. `seed` keeps it apart from the game's own dice, so calling plays never changes a simulated game's luck. */
export function pickSpecial(use: SpecialUse, s: KickSit, seed: number, more: readonly SpecialPlan[] = []): { plan: SpecialPlan; why: string } {
  const list = rankSpecial(use, s, more);
  let roll = mulberry32(hashSeed(seed, use))() * list.reduce((n, x) => n + x.weight, 0);
  for (const x of list) if ((roll -= x.weight) <= 0) return x;
  return list[0];
}

export interface FakeSnap { off: OffCall & { plan: PlayPlan; playId: string; label: string }; def: DefPlan; plan: SpecialPlan }
/** A fake as the scrimmage play it really is. */
export function fakeSnap(p: SpecialPlan, ret: SpecialPlan): FakeSnap {
  const plan = playOf(p);
  const as = describePlan(plan);
  return { plan: p, def: defenseOf(ret), off: { formation: "Shotgun", personnel: "11", type: as.type, concept: p.name, gap: as.gap, side: as.side, playId: p.id, label: p.name, plan } };
}
/** An unwatched fake. `roll` is the game's own dice. The other side does much better when it stayed home for it. */
export function quickFake(p: SpecialPlan, ret: SpecialPlan, toGoal: number, ballOn: number, roll: () => number): PlayOutcome {
  const home = Math.min(1, leanOf(ret).watch / 4);
  const plan = playOf(p);
  const f = p.fake!;
  const cap = (y: number) => Math.max(-ballOn, Math.min(toGoal, Math.round(y)));
  const tacklerIdx = 1 + Math.floor(roll() * 10);
  const bell = roll() + roll() + roll() - 1.5;
  if (f.passer === null) {
    const y = cap(5.6 - 4 * home + bell * 7 + (roll() < 0.06 * (1 - home) ? 8 + roll() * 25 : 0));
    return { kind: "run", yards: y, carrierIdx: f.give?.to ?? f.snapTo, tacklerIdx };
  }
  const first = roll() < 0.65 ? 0 : 1;
  const targetIdx = f.reads[Math.min(first, f.reads.length - 1)];
  const job = plan.players[targetIdx].job;
  const airYards = Math.min(toGoal, Math.round("pts" in job ? Math.max(...job.pts.map((q) => q.y)) : 5));
  const x = roll();
  if (x < 0.07 + 0.1 * home) return { kind: "sack", yards: cap(-5 - roll() * 5), carrierIdx: 0, passerIdx: f.passer, defenderIdx: tacklerIdx, tacklerIdx };
  if (x < 0.62 - 0.24 * home - Math.max(0, airYards - 8) * 0.012) return { kind: "complete", yards: cap(airYards + roll() * roll() * 14), airYards, targetIdx, passerIdx: f.passer, tacklerIdx, defenderIdx: tacklerIdx };
  if (x > 0.965 - 0.03 * home) return { kind: "interception", yards: 0, airYards, targetIdx, passerIdx: f.passer, defenderIdx: tacklerIdx, returnYards: Math.min(ballOn + airYards - 1, Math.round(roll() * 14)) };
  return { kind: "incomplete", yards: 0, airYards, targetIdx, passerIdx: f.passer, defenderIdx: tacklerIdx };
}

/** What the two calls do to an unwatched kick, on top of the kicker's own leg. Two standard calls change nothing. */
export function kickEdge(kick: SpecialPlan, ret: SpecialPlan): { yards: number; back: number; spread: number; fair: number; blocked: number; make: number; short: boolean } {
  const [k, r] = [leanOf(kick), leanOf(ret)];
  const aim = kick.aim?.kind ?? "deep";
  const way = kick.aim?.way ? 1 : 0;
  if (kick.aim?.to) {
    // Drawn by hand: compare it with the usual one of its kind, in distance and time in the air.
    const t = kickTrack(kick)!;
    const usual = kickTrack({ use: kick.use })!;
    const wide = Math.min(1, Math.abs(t.land.x) / 15);
    const late = t.hang - usual.hang;
    return {
      yards: Math.max(-26, Math.min(3, t.land.y - usual.land.y)) + (kick.aim.spin === "roll" ? 3 : kick.aim.spin === "back" ? -1 : 0) - 0.25 * Math.max(0, r.rush),
      back: -4.5 * late - 1.6 * wide - 0.8 * Math.abs(kick.aim.curve ?? 0) - 0.7 * k.cover + 0.45 * r.wall + (ret.swap ? -1.5 : 0),
      spread: ret.swap ? 5 : r.wall > 2 ? 1.5 : 0,
      fair: Math.max(-0.2, Math.min(0.5, 0.45 * late)) + (kick.aim.spin === "back" ? 0.08 : 0) + 0.03 * Math.max(0, r.rush),
      blocked: Math.max(0, r.rush) * 0.009 * (k.protect < 0 ? 1.8 : k.protect > 0 ? 0.4 : 1) + (kick.use === "punt" && (kick.aim.loft ?? 48) < 30 ? 0.01 : 0),
      make: 0, short: kick.use === "kickoff" && t.land.y < 63,
    };
  }
  return {
    yards: (aim === "high" ? -7 : 0) + (kick.use === "punt" ? -2 * way : aim === "squib" ? -17 : aim === "short" ? -6 : -3 * way) - 0.25 * Math.max(0, r.rush),
    back: (aim === "high" ? -5 : aim === "squib" ? -9 : 0) - 1.6 * way - 0.7 * k.cover + 0.45 * r.wall + (ret.swap ? -1.5 : 0),
    spread: ret.swap ? 5 : r.wall > 2 ? 1.5 : 0,
    fair: (aim === "high" ? 0.4 : 0) + 0.03 * Math.max(0, r.rush),
    // About one in twenty against everybody, never against the standard rush: the kick table already has those.
    blocked: Math.max(0, r.rush) * 0.009 * (k.protect < 0 ? 1.8 : k.protect > 0 ? 0.4 : 1),
    make: -0.006 * Math.max(0, r.rush) + (r.watch > 2 ? 0.008 : 0),
    short: aim === "short" || aim === "squib",
  };
}
export const answers = (use: SpecialUse): SpecialUse => (use === "punt" ? "puntret" : use === "kickoff" ? "kickret" : kicks(use) ? "fgblock" : use);
