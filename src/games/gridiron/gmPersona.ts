/**
 * The people in the game. Who a man is (his DNA) decides when he plays above himself, how he takes what you say to him and
 * what he does when things go wrong. What has happened to him lately (his mindset) sits on top and fades. The same answer is
 * read by the physics, the quick simulation, the weekly decisions, the news and the broadcast.
 */
import { clamp } from "./gmRandom";
import type { Persona, Player } from "./gmTypes";
import type { EffectKey } from "./sim/abilities/types";
import { LOWER_IS_BETTER } from "./sim/abilities/effects";

export type PersonaSetting = "off" | "subtle" | "standard" | "wild";
export const PERSONA_FORCE: Record<PersonaSetting, number> = { off: 0, subtle: 0.5, standard: 1, wild: 2.2 };

/** The moments personality shows in. */
export interface Moment { home: boolean; lead: number; quarter: number; playoff: boolean; opponent: number; bad: boolean; night?: boolean }
/** Ways to deal with a man. */
export type Approach = "praise" | "challenge" | "calm" | "money" | "discipline" | "freedom" | "trust";
export const APPROACH: Record<Approach, string> = { praise: "Praise", challenge: "A challenge", calm: "A quiet word", money: "Money", discipline: "Discipline", freedom: "Freedom", trust: "Trust" };

interface Strand {
  /** One plain sentence on what he is like. */
  is: string;
  /** When it shows on the field, in words, or null when it only shows off it. */
  when: string | null;
  /** How much better or worse he plays right now, as a share. */
  play: (m: Moment) => number;
  /** How each approach lands, -2 to 2. What is left out is 0. */
  likes: Partial<Record<Approach, number>>;
}
const late = (m: Moment) => m.quarter >= 4;
const close = (m: Moment) => Math.abs(m.lead) <= 8;
export const DNA: Record<Persona, Strand> = {
  Leader: { is: "Others look at him first.", when: "Better when his team is behind late.", play: (m) => (late(m) && m.lead < 0 ? 0.03 : 0), likes: { trust: 2, challenge: 1, discipline: 1 } },
  Quiet: { is: "He lets his play talk.", when: "The crowd never bothers him on the road.", play: (m) => (m.home ? 0 : 0.018), likes: { calm: 2, trust: 1, praise: -1, freedom: 1 } },
  Fiery: { is: "He plays angry, for better and worse.", when: "Better when trailing, looser with a big lead.", play: (m) => (m.lead < 0 ? 0.026 : m.lead > 14 ? -0.02 : 0), likes: { challenge: 2, freedom: 1, calm: -1, discipline: -1 } },
  Loyal: { is: "This club is his club.", when: "Better at home.", play: (m) => (m.home ? 0.02 : 0), likes: { trust: 2, praise: 1, money: -1 } },
  Mercenary: { is: "It is a business.", when: null, play: () => 0, likes: { money: 2, praise: -1, discipline: -1, trust: -1 } },
  Showman: { is: "The bigger the stage, the better.", when: "Better in the playoffs and at night, flat in a blowout.", play: (m) => (m.playoff || m.night ? 0.03 : Math.abs(m.lead) > 20 ? -0.02 : 0), likes: { praise: 2, freedom: 2, discipline: -2, calm: -1 } },
  Grinder: { is: "First in, last out.", when: "Better in the fourth quarter.", play: (m) => (late(m) ? 0.022 : 0), likes: { challenge: 1, discipline: 2, trust: 1, freedom: -1 } },
  Homebody: { is: "He needs things to be settled.", when: "Better at home, a step off on the road.", play: (m) => (m.home ? 0.022 : -0.012), likes: { calm: 2, trust: 1, challenge: -1 } },
  Mentor: { is: "He makes the men around him better.", when: null, play: () => 0, likes: { trust: 2, praise: 1, calm: 1 } },
  "Short fuse": { is: "It does not take much.", when: "Dangerous when it is close, but he loses his head when it is not.", play: (m) => (close(m) ? 0.02 : m.lead < -14 ? -0.035 : 0), likes: { freedom: 1, challenge: 1, discipline: -2, calm: -1, praise: 1 } },
  "Big game": { is: "He has been waiting for January.", when: "Much better in the playoffs.", play: (m) => (m.playoff ? 0.045 : 0), likes: { challenge: 2, praise: 1 } },
  "Chip on his shoulder": { is: "He remembers who passed on him.", when: "Better whenever his team trails.", play: (m) => (m.lead < 0 ? 0.03 : 0), likes: { challenge: 2, praise: -1, discipline: 1 } },
  Perfectionist: { is: "One mistake stays with him for a week.", when: "Sharp with a lead, tight when behind.", play: (m) => (m.lead > 0 ? 0.025 : m.lead < 0 ? -0.02 : 0), likes: { calm: 2, praise: 1, challenge: -2 } },
  "Road warrior": { is: "Silence in somebody else's stadium is his favorite sound.", when: "Better on the road.", play: (m) => (m.home ? 0 : 0.03), likes: { challenge: 1, freedom: 1 } },
  "Front runner": { is: "He is wonderful when it is going well.", when: "Better with a lead, worse when it slips away.", play: (m) => (m.lead > 7 ? 0.035 : m.lead < -7 ? -0.03 : 0), likes: { praise: 2, challenge: -2 } },
  "Ice cold": { is: "His pulse does not change.", when: "Better in a close fourth quarter.", play: (m) => (late(m) && close(m) ? 0.045 : 0), likes: { calm: 1, trust: 1 } },
  "Film junkie": { is: "He knows your snap count.", when: "A little better every week, more in the second half.", play: (m) => (m.quarter >= 3 ? 0.02 : 0.008), likes: { discipline: 1, trust: 1, challenge: 1 } },
  Mudder: { is: "He prays for rain.", when: "Better in rain, snow and wind.", play: (m) => (m.bad ? 0.04 : 0), likes: { challenge: 1, discipline: 1 } },
};
export const PERSONA_LIST = Object.keys(DNA) as Persona[];

// ---------------------------------------------------------------------------
// Mindset: what has happened lately

export type MindId = "grudge" | "contract-year" | "hot" | "cold" | "doubted" | "grateful" | "feud" | "last-ride" | "promised" | "spotlight";
export interface Mind {
  id: MindId;
  /** Weeks left. It fades by itself. */
  weeks: number;
  /** The club or the man it is about. */
  team?: number;
  player?: number;
}
export const MIND: Record<MindId, { name: string; is: string; good: boolean; play: (m: Moment, x: Mind) => number; tale: string }> = {
  grudge: { name: "Grudge", is: "He has not forgiven his old club.", good: true, play: (m, x) => (m.opponent === x.team ? 0.06 : 0), tale: "He used to wear the other uniform, and he has had this date circled." },
  "contract-year": { name: "Contract year", is: "He is playing for his next deal.", good: true, play: () => 0.015, tale: "His deal runs out after the season. Every snap is an audition." },
  hot: { name: "Hot hand", is: "Everything is working.", good: true, play: () => 0.03, tale: "He was the best man on the field last week, and he knows it." },
  cold: { name: "In his own head", is: "He is thinking instead of playing.", good: false, play: () => -0.03, tale: "Last week was one to forget. The question is whether he has." },
  doubted: { name: "Doubted", is: "Somebody said he was finished.", good: true, play: (m) => (m.lead <= 0 ? 0.03 : 0.01), tale: "People have been saying he is done. He has read all of it." },
  grateful: { name: "Backed", is: "You stood by him and he noticed.", good: true, play: () => 0.02, tale: "His coach stood up for him this week when nobody else would." },
  feud: { name: "Feud", is: "He and a teammate are not speaking.", good: false, play: () => -0.022, tale: "He and a teammate have not said a word to each other all week." },
  "last-ride": { name: "Last ride", is: "He knows how many of these are left.", good: true, play: (m) => (m.playoff ? 0.05 : m.quarter >= 4 ? 0.02 : 0), tale: "He has not said it out loud, but this may be his last season." },
  promised: { name: "Holding you to it", is: "You made him a promise.", good: true, play: () => 0.01, tale: "He was promised a bigger part, and he is waiting to see it." },
  spotlight: { name: "In the spotlight", is: "He said it on camera. Now he has to do it.", good: true, play: (m) => (m.lead >= 0 ? 0.035 : -0.02), tale: "He guaranteed this one on television." },
};
export const MIND_LIST = Object.keys(MIND) as MindId[];
const MOST_MINDS = 3;
export const mindsOf = (p: Pick<Player, "minds">): Mind[] => (p.minds ?? []).filter((x) => MIND[x.id] && x.weeks > 0);
export const hasMind = (p: Pick<Player, "minds">, id: MindId) => mindsOf(p).some((x) => x.id === id);
export function giveMind(p: Player, id: MindId, weeks: number, about: Pick<Mind, "team" | "player"> = {}) {
  // Good runs end bad ones and the other way round.
  const against: Partial<Record<MindId, MindId>> = { hot: "cold", cold: "hot", grateful: "doubted" };
  const rest = mindsOf(p).filter((x) => x.id !== id && x.id !== against[id]);
  p.minds = [{ id, weeks, ...about }, ...rest].slice(0, MOST_MINDS);
}
export function endMind(p: Player, id: MindId) {
  p.minds = mindsOf(p).filter((x) => x.id !== id);
  if (!p.minds.length) delete p.minds;
}
/** A week goes by. */
export function fadeMinds(p: Player) {
  if (!p.minds) return;
  p.minds = p.minds.map((x) => ({ ...x, weeks: x.weeks - 1 })).filter((x) => x.weeks > 0);
  if (!p.minds.length) delete p.minds;
}

// ---------------------------------------------------------------------------
// On the field

/** How far above or below himself he is playing right now, as a share. Morale is the ground it stands on. */
export function edgeOf(p: Pick<Player, "persona" | "minds" | "morale">, m: Moment, force = 1): number {
  if (!force) return 0;
  let x = clamp((p.morale - 65) / 35, -1.5, 1) * 0.012;
  for (const d of p.persona ?? []) x += DNA[d]?.play(m) ?? 0;
  for (const k of mindsOf(p)) x += MIND[k.id].play(m, k);
  return clamp(x * force, -0.14, 0.16);
}
/** What an edge touches, and how much of it: the head first, then the hands. Never his size or his top speed. */
const TOUCH: Partial<Record<EffectKey, number>> = { reaction: 2, vision: 1, biteOnFakes: 1.5, aimShort: 1.8, aimMedium: 1.8, aimDeep: 1.8, aimPressure: 1.5, catchGrip: 1.2, catchTiming: 1.5, catchContact: 1, grip: 1, handSpeed: 1, push: 0.6, ballSecurity: 1, kickAim: 1.8, accel: 0.3 };
export function withEdge(fx: Record<EffectKey, number>, edge: number): Record<EffectKey, number> {
  if (!edge) return fx;
  for (const k in TOUCH) {
    const by = 1 + edge * TOUCH[k as EffectKey]!;
    fx[k as EffectKey] = LOWER_IS_BETTER.has(k as EffectKey) ? fx[k as EffectKey] / by : fx[k as EffectKey] * by;
  }
  return fx;
}

// ---------------------------------------------------------------------------
// Off it

/** How an approach lands on him, from -4 to 4. */
export const landing = (p: Pick<Player, "persona">, a: Approach): number => clamp((p.persona ?? []).reduce((n, d) => n + (DNA[d]?.likes[a] ?? 0), 0), -4, 4);
/** What your staff expects, so the choice is never a coin toss. */
export function readOn(p: Pick<Player, "persona">, a: Approach): string {
  const n = landing(p, a);
  return n >= 3 ? "He will love it." : n > 0 ? "He should take it well." : n === 0 ? "Hard to say how he takes it." : n > -3 ? "He will not like it." : "This could blow up.";
}
/** What the broadcast says about him before anything has happened, most interesting first. Null when there is no story. */
export function taleOf(p: Pick<Player, "persona" | "minds" | "id">, opponent?: number): { title: string; text: string; weight: number } | null {
  const minds = mindsOf(p).filter((x) => x.id !== "grudge" || x.team === opponent);
  const order: MindId[] = ["grudge", "spotlight", "last-ride", "doubted", "feud", "cold", "hot", "grateful", "contract-year", "promised"];
  minds.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  if (minds[0]) return { title: MIND[minds[0].id].name, text: MIND[minds[0].id].tale, weight: 20 - order.indexOf(minds[0].id) };
  const d = (p.persona ?? []).find((x) => DNA[x]?.when);
  return d ? { title: d, text: `${DNA[d].is} ${DNA[d].when}`, weight: 1 } : null;
}
