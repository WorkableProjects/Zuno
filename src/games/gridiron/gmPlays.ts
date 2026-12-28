/**
 * PLAYS: the part of the engine that knows what a play means. Every snap is judged here once, watched or not, and everything else asks
 * this file what it was worth: the men in it, the two sidelines, the kicker waiting for his try, the stands, the camera, the broadcast,
 * and on Monday the locker room, the contract and what a man can do.
 *
 * Three things come out of it. A mark: what the play is called and how big it was. Composure: how steady each man is right now, which the
 * clock wears down and a big play lifts. And form: what is left of it when the game is over, carried from week to week.
 */
import { clamp } from "./gmRandom";
import type { GameState, PlayRecord } from "./gmEngine";
import type { Career, GameResult, Persona, Player, ScheduledGame } from "./gmTypes";
import { nextTier, tierUp } from "./sim/abilities/tiers";

export type PlayTier = 1 | 2 | 3 | 4;
export const TIER_NAME: Record<PlayTier, string> = { 1: "Good play", 2: "Big play", 3: "Huge play", 4: "Play of a lifetime" };
export interface PlayMark {
  tier: PlayTier;
  /** What people will call it. */
  word: string;
  /** 0 to about 1.4. */
  worth: number;
  /** The side it was good for, and the man who made it. */
  side: 0 | 1;
  who: number;
  /** Composure won or lost, by player. */
  calm: Array<[id: number, by: number]>;
}
const other = (s: 0 | 1): 0 | 1 => (s === 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// Nerve: how a man is built

const NERVE: Partial<Record<Persona, number>> = {
  "Ice cold": 26, "Big game": 10, Quiet: 9, Leader: 8, Mentor: 7, "Film junkie": 5, Grinder: 5, "Road warrior": 5, Showman: 3, Mudder: 2,
  Homebody: -4, Fiery: -5, "Front runner": -8, Perfectionist: -9, "Short fuse": -14,
};
type Man = Pick<Player, "clutch" | "persona" | "form">;
/** How steady he is before anything has happened, 0 to 100. */
export const nerveOf = (p: Man): number => clamp(56 + (p.clutch - 50) * 0.42 + (p.persona ?? []).reduce((n, x) => n + (NERVE[x] ?? 0), 0) + (p.form ?? 0) * 0.16, 5, 100);

/** How much the clock is on everybody's mind, 0 to 1: nothing in the first quarter, all of it with seconds left in a close one. */
export function pressure(g: Pick<GameState, "quarter" | "clock" | "score" | "rules" | "playoff">): number {
  const lead = Math.abs(g.score[0] - g.score[1]), tight = lead <= 3 ? 1 : lead <= 8 ? 0.8 : lead <= 16 ? 0.3 : 0;
  if (!tight) return 0;
  const long = g.rules.quarterMinutes * 60, gone = 1 - clamp(g.clock / Math.max(1, long), 0, 1);
  const by = g.quarter > 4 ? 0.9 : g.quarter === 4 ? 0.25 + 0.75 * gone * gone : g.quarter === 2 ? 0.3 * gone ** 4 : 0;
  return Math.min(1, by * tight * (g.playoff ? 1.15 : 1));
}
/** His composure right now, 0 to 100. */
export function composureOf(g: GameState, id: number): number {
  const p = g.players[id];
  if (!p) return 60;
  const nerve = nerveOf(p), side = p.teamId === g.home.id ? 0 : 1;
  // A steady man hardly hears the clock. A nervous one hears nothing else.
  return clamp(nerve + (g.calm?.[id] ?? 0) + (g.spirit?.[side] ?? 0) * 0.5 - pressure(g) * 34 * (1.2 - nerve / 100), 0, 100);
}
/** What composure and form are worth on the field, as a share: read by the physics exactly like personality is. */
export function playEdge(g: GameState, id: number): number {
  const p = g.players[id];
  return p ? clamp(((composureOf(g, id) - 58) / 42) * 0.06 + ((p.form ?? 0) / 100) * 0.045, -0.12, 0.1) : 0;
}
/** The same for a whole side, for the games nobody watches. */
export const sideEdge = (g: GameState, side: 0 | 1): number => 1 + clamp((g.spirit?.[side] ?? 0) / 100, -0.6, 0.6) * 0.055;

/** What a team brings into the building: the form of its best men. */
export function openingSpirit(g: Pick<GameState, "home" | "away" | "players">): [number, number] {
  const of = (id: number) => { const l: number[] = []; for (const k in g.players) { const p = g.players[k]; if (p.teamId === id && p.form) l.push(p.form); } return l.length ? clamp((l.reduce((a, b) => a + b, 0) / Math.max(22, l.length)) * 0.6, -45, 45) : 0; };
  return [of(g.home.id), of(g.away.id)];
}

// ---------------------------------------------------------------------------
// The mark

/** What it takes to do that at all, whatever came of it. */
const NERVY: Record<string, [number, string]> = {
  divethrow: [0.4, "Throw of the year"], jumpthrow: [0.3, "Jump throw"], nolook: [0.3, "No-look throw"], sidearm: [0.12, "Sidearm strike"], onehand: [0.38, "One-handed catch"], divecatch: [0.28, "Diving catch"],
  toetap: [0.26, "Both feet in"], jumpcatch: [0.16, "Went up and got it"], flip: [0.34, "Flipped into the end zone"], helicopter: [0.34, "Helicopter"], hurdle: [0.28, "Hurdled him"], leap: [0.22, "Over the top"],
  truck: [0.18, "Ran him over"], spin: [0.12, "Spun out of it"], juke: [0.1, "Broke his ankles"], stiffarm: [0.12, "Stiff-arm"], jumpcut: [0.1, "Cut on a dime"], punchout: [0.2, "Punched it out"], laststand: [0.25, "Last man standing"],
};
const THROWN = new Set(["divethrow", "jumpthrow", "nolook", "sidearm"]);
/** What a play was, or null for one nobody will remember. `lead` and `pressed` are as they were at the snap. */
export function judge(r: PlayRecord, now: { pressed: number; before: [number, number]; playoff: boolean }): Omit<PlayMark, "calm"> | null {
  const o = r.spec.outcome, sp = r.spec.special, off = r.poss, def = other(off);
  if (o.kind === "penalty" || o.kind === "kneel" || o.kind === "spike") return null;
  const man = (i: number | undefined) => (i === undefined ? -1 : r.spec.offPlayers[i]?.id ?? -1), foe = (i: number | undefined) => (i === undefined ? -1 : r.spec.defPlayers[i]?.id ?? -1);
  let side: 0 | 1 = off, who = -1, worth = 0, word = "";
  const say = (v: number, w: string, s: 0 | 1, id: number) => { if (v > worth) { worth = v; word = w; side = s; who = id; } };
  if (sp === "fg") { if (o.good) say(0.22 + Math.max(0, (o.kickDistance ?? 30) - 38) / 60, (o.kickDistance ?? 0) >= 50 ? `From ${o.kickDistance}` : "Right down the middle", off, man(0)); else say(0.42, "No good", def, -1); }
  else if (sp === "pat") return null;
  else if (sp) { const back = o.returnYards ?? 0; if (o.defTouchdown || (o.touchdown && back > 0)) say(1.05, "Took it all the way back", def, foe(o.defenderIdx)); else if (back >= 40) say(0.4 + back / 250, "A huge return", def, foe(o.defenderIdx)); if (!who || worth === 0) return null; }
  else {
    const passed = o.kind === "complete", ball = man(o.carrierIdx ?? o.targetIdx), thrower = man(o.passerIdx ?? 0);
    if (o.defTouchdown) say(1.05, o.kind === "interception" ? "Pick six" : "Scooped and scored", def, foe(o.defenderIdx));
    else if (o.kind === "interception") say(0.66, "Picked off", def, foe(o.defenderIdx));
    else if (o.kind === "fumble" && o.recoveredByDefense) say(0.66, "Ball is out", def, foe(o.defenderIdx));
    else if (o.safety || o.kind === "safety") say(0.85, "Safety", def, foe(o.defenderIdx ?? o.tacklerIdx));
    else if (o.turnoverOnDowns) say(0.52, "They hold", def, foe(o.tacklerIdx ?? o.defenderIdx));
    else if (o.kind === "sack") say(r.down >= 3 ? 0.46 : 0.36, "Sack", def, foe(o.defenderIdx));
    else if (o.touchdown) say(0.52 + Math.min(0.4, Math.max(0, o.yards) / 160), o.yards >= 50 ? "Gone" : "Touchdown", off, passed ? man(o.targetIdx) : ball);
    else {
      if (o.yards >= 18) say(0.34 + Math.min(0.4, (o.yards - 18) / 90), `${o.yards} yards`, off, passed ? man(o.targetIdx) : ball);
      if (o.firstDown && r.down === 4) say(0.42, "Went for it and got it", off, passed ? man(o.targetIdx) : ball);
      if (o.firstDown && r.down === 3 && r.dist >= 8) say(0.34, "Third and forever, no problem", off, passed ? man(o.targetIdx) : ball);
    }
    // The throw or the move that made it possible is what everybody talks about, and it belongs to whoever did it.
    const n = r.spec.move ? NERVY[r.spec.move] : undefined, came = side === off && (o.yards > 0 || !!o.touchdown);
    if (n && came && (passed || o.kind === "run" || o.kind === "scramble")) { const was = worth; worth = 0; say(was + n[0] + (was ? 0 : 0.06), n[1], off, THROWN.has(r.spec.move!) ? thrower : passed ? man(o.targetIdx) : ball); }
  }
  // Somebody was flattened on the way.
  const blow = r.blows?.[0];
  if (blow && blow.force >= 8) { if (worth < 0.36 && blow.by !== undefined) say(0.38, "Huge hit", r.spec.defPlayers.some((p) => p.id === blow.by) ? def : off, blow.by); else worth += 0.08; }
  if (worth <= 0) return null;
  worth *= 1 + 0.55 * now.pressed + (now.playoff ? 0.1 : 0);
  // Down three scores with nothing to play for, it is only a nice play.
  if (Math.abs(now.before[0] - now.before[1]) > 24) worth *= 0.7;
  if (worth < 0.33) return null;
  return { tier: worth >= 1.08 ? 4 : worth >= 0.74 ? 3 : worth >= 0.48 ? 2 : 1, word, worth: Math.round(worth * 100) / 100, side, who };
}

/** The engine calls this once for every snap that counts, with how things stood before it. */
export function playDone(g: GameState, r: PlayRecord, was: { pressed: number; before: [number, number] }): PlayMark | null {
  const calm = (g.calm ??= {}), spirit = (g.spirit ??= [0, 0]), ledger = (g.ledger ??= {});
  for (const k in calm) { calm[k] *= 0.965; if (Math.abs(calm[k]) < 0.4) delete calm[k]; }
  for (const s of [0, 1] as const) spirit[s] *= 0.975;
  const m = judge(r, { ...was, playoff: g.playoff });
  if (!m) return null;
  const moved: PlayMark["calm"] = [], o = r.spec.outcome;
  const give = (id: number | undefined, by: number, counts = by / 14) => {
    const p = id === undefined ? undefined : g.players[id];
    if (!p) return;
    // Bad news weighs more on a nervous man, good news lifts everybody.
    const d = by > 0 ? by : by * (1.45 - nerveOf(p) / 110);
    calm[p.id] = clamp((calm[p.id] ?? 0) + d, -45, 40);
    ledger[p.id] = Math.round(((ledger[p.id] ?? 0) + counts) * 1000) / 1000;
    moved.push([p.id, Math.round(d)]);
  };
  const off = r.spec.offPlayers, good = m.side === r.poss, passer = off[o.passerIdx ?? 0]?.id;
  give(m.who, 14 * m.worth);
  if (!r.spec.special) {
    if (good) {
      if (o.kind === "complete") for (const id of [passer, off[o.targetIdx ?? -1]?.id]) if (id !== m.who) give(id, 8 * m.worth);
      // The men up front made room for it.
      if (o.kind === "run" && o.yards >= 10) for (const i of [1, 2, 3, 4, 5]) give(off[i]?.id, 3 * m.worth);
      give(r.spec.defPlayers[o.defenderIdx ?? o.tacklerIdx ?? -1]?.id, -7 * m.worth);
    } else {
      const lost = o.kind === "interception" || o.kind === "sack" || o.turnoverOnDowns ? passer : off[o.carrierIdx ?? o.targetIdx ?? 0]?.id;
      give(lost, -13 * m.worth);
    }
  } else if (r.spec.special === "fg" && !o.good) give(off[0]?.id, -20 * m.worth);
  spirit[m.side] = clamp(spirit[m.side] + 9 * m.worth, -70, 70);
  spirit[other(m.side)] = clamp(spirit[other(m.side)] - 9 * m.worth, -70, 70);
  return (r.mark = { ...m, calm: moved });
}

// ---------------------------------------------------------------------------
// Icing the kicker

/** A timeout right before a kick gives him time to think. Remembered until the ball is snapped. */
export const iceIt = (g: GameState, side: 0 | 1) => { g.iced = { side, n: g.plays.length }; };
/** Whether the other sideline would: late, close, with a timeout to spare. */
export function wouldIce(g: GameState, kicking: 0 | 1): boolean {
  const def = other(kicking), lead = g.score[kicking] - g.score[def];
  return g.mine !== def && g.timeouts[def] > 0 && g.iced?.n !== g.plays.length && (g.quarter > 4 || ((g.quarter === 4 || g.quarter === 2) && g.clock <= 45)) && lead <= 0 && lead >= -3 && g.clock > 0;
}
/** What the wait and the moment do to a kick. Settles it into his composure, so the filmed kick and the quick one agree. */
export function kickNerve(g: GameState, kicking: 0 | 1, kicker: Player | undefined): { by: number; iced: boolean } {
  if (!kicker) return { by: 0, iced: false };
  const iced = g.iced?.n === g.plays.length && g.iced.side !== kicking;
  if (iced && g.iced!.done !== true) { g.iced!.done = true; const calm = (g.calm ??= {}); calm[kicker.id] = clamp((calm[kicker.id] ?? 0) - 30 * (1.25 - nerveOf(kicker) / 100), -45, 40); }
  return { by: clamp((composureOf(g, kicker.id) - 55) / 45, -1, 0.6) * 0.09, iced };
}

// ---------------------------------------------------------------------------
// The season

export const FORM_WORDS: Array<[number, string, string]> = [
  [55, "Untouchable", "He believes every ball is his."], [25, "Confident", "He is playing loose and seeing everything."], [8, "Building", "Things are starting to fall his way."],
  [-8, "Steady", "Neither up nor down."], [-25, "Pressing", "He is trying too hard to make something happen."], [-55, "Shaken", "He has stopped trusting what he sees."], [-101, "Broken", "He needs one good Sunday, and somebody to tell him so."],
];
export const formWord = (form = 0): [name: string, is: string] => { const f = FORM_WORDS.find(([at]) => form >= at) ?? FORM_WORDS[FORM_WORDS.length - 1]; return [f[1], f[2]]; };

/** Straight results of one kind up to and including `g`: positive for wins. */
export function runOf(c: Pick<Career, "schedule">, team: number, g: ScheduledGame): number {
  const mine = c.schedule.filter((x) => x.result && (x.home === team || x.away === team) && (x.week < g.week || x.id === g.id)).sort((a, b) => b.week - a.week || (b.id === g.id ? 1 : -1));
  let n = 0;
  for (const x of mine) {
    const [h, a] = x.result!.score, d = x.home === team ? h - a : a - h;
    if (!d || (n && d > 0 !== n > 0)) break;
    n += d > 0 ? 1 : -1;
  }
  return n;
}
export interface Aftermath { team: number; run: number; before: number; best: Player | null; upgrades: Array<{ p: Player; name: string }> }
/**
 * What a finished game leaves behind. Losing eats a team up, and faster every week; one win after a bad run gives half of it back at once.
 * What each man did himself goes on top, and what he keeps doing makes his abilities better (never on the Road to Glory).
 */
export function playsAfterGame(c: Career, g: ScheduledGame, r: GameResult): Aftermath[] {
  return [g.home, g.away].map((team) => {
    const run = runOf(c, team, g), before = runOf(c, team, { ...g, id: -1 }), [h, a] = r.score, margin = g.home === team ? h - a : a - h;
    const all = Object.values(c.players).filter((p) => p.teamId === team && !p.retired), upgrades: Aftermath["upgrades"] = [];
    const stage = g.round ? 1.5 : 1;
    const mood = margin > 0 ? 3 + Math.min(3, run) + (before <= -2 ? 5 + 4 * Math.min(5, -before) : 0) : margin < 0 ? -(2.5 + 2.6 * Math.min(6, -run)) * (margin <= -21 ? 1.25 : 1) : 0;
    let best: Player | null = null, top = 0;
    for (const p of all) {
      const did = r.plays?.[p.id] ?? 0, nerve = nerveOf(p) / 100;
      const felt = mood > 0 ? mood : mood * (1.35 - 0.7 * nerve);
      p.form = Math.round(clamp((p.form ?? 0) + felt * stage + clamp(did, -2.5, 3) * 7, -100, 100) * 10) / 10;
      if (!p.form) delete p.form;
      if (did > top) { top = did; best = p; }
      if (did <= 0 || c.road) continue;
      p.made = Math.round(((p.made ?? 0) + did) * 100) / 100;
      // A day like that makes him better, not only surer of himself.
      if (did >= 1.6) p.growth = Math.min(30, (p.growth ?? 0) + 1);
      const up = nextTier(p);
      if (up && p.made >= up.cost) { p.made = Math.round((p.made - up.cost) * 100) / 100; upgrades.push({ p, name: tierUp(p, up.id) }); }
    }
    return { team, run, before, best, upgrades };
  });
}
/** What the coach reads on Monday. Null for an ordinary week. */
export function mondayWord(x: Aftermath, name: string): { title: string; body: string } | null {
  const star = x.best ? ` ${x.best.first} ${x.best.last} led the way.` : "";
  if (x.run > 0 && x.before <= -2) return { title: "That was really good", body: `${-x.before} straight losses, and it ends here.${star} The room is loud again. We can do even better.` };
  if (x.run >= 4) return { title: `${x.run} in a row`, body: `${name} believe they cannot lose.${star} Confidence is as high as it gets.` };
  if (x.run <= -5) return { title: "The room is broken", body: `${-x.run} straight losses. Nobody looks up in meetings and nobody trusts his hands. One win changes everything, and somebody has to make the play that starts it.` };
  if (x.run <= -3) return { title: `${-x.run} straight losses`, body: "Heads are down. Confidence is falling faster every week, and it shows late in games." };
  return null;
}
/** A week goes by: high or low, it settles. */
export function playsAfterWeek(c: Pick<Career, "players">) { for (const k in c.players) { const p = c.players[k]; if (!p.form) continue; p.form = Math.round(p.form * 9.3) / 10; if (Math.abs(p.form) < 0.6) delete p.form; } }
/** A new year. What happened last year is mostly forgotten. */
export function playsNewSeason(c: Pick<Career, "players">) { for (const k in c.players) { const p = c.players[k]; if (p.form) p.form = Math.round(p.form * 2.5) / 10; } }
