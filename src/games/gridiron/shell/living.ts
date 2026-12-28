/**
 * The one place the menus read living-league systems from: weekly decisions, moods, goals, growth, abilities, wear and
 * coaches. It shapes what gmLiving, gmPhysique and the ability list know into what a screen shows, and adds no rules.
 */
import type { Ability } from "../sim/abilities/types";
import {
  autoSpendGrowth, captains, coordinatorIdentity, decide, delegate, ensureLiving, goalOf, GOAL_LABEL, growthOf as growthNow, MAX_CAPTAINS, moodOf as moodNow, nameCaptain, setGoal, spendGrowth as spendNow, staffPlan, talk,
  teamTendencies, wearInjuryRisk, wearLabel, weeklyDecisions, type ActionResult, type DecisionKind, type GoalKind, type Tendencies,
} from "../gmLiving";
import type { AttrKey, Career, Coach, Player } from "../gmTypes";
import { teamPlayers } from "../gmLeague";
import { abilityOf, ABILITY_SLOTS } from "../sim/abilities/defs";
import { METALS, tierOf } from "../sim/abilities/tiers";

export type { ActionResult, DecisionKind, GoalKind, Tendencies };
export { captains, MAX_CAPTAINS, teamTendencies };

export interface DecisionChoice { id: string; label: string; /** What it changes, with real numbers. */ stakes: string; /** Why it can't be picked. */ blocked?: string }
export interface Decision {
  id: string;
  kind: DecisionKind;
  title: string;
  body: string;
  playerId?: number;
  otherId?: number;
  choices: DecisionChoice[];
  /** What the staff will do if you hand it over, and why. Shown before you do. */
  staffPlan: string;
}
export interface Mood {
  /** 0 (furious) to 100 (delighted). */
  value: number;
  label: string;
  reason: string;
  wants?: string;
}
export interface AbilityView { id: string; name: string; tier: "trait" | "ability" | "takeover"; text: string; /** Bronze to platinum, for what he learned. */ metal?: string; /** Takeovers: what switches it on. */ earn?: string; /** And what ends it. */ lose?: string[] }
export interface GrowthOption { key: AttrKey; label: string; from: number; to: number; cost: number; blocked?: string }
export interface Growth { points: number; overall: number; potential: number; options: GrowthOption[]; /** At least one rating can go up now. */ usable: boolean }
export interface PlayerAction { id: string; label: string; detail: string; blocked?: string; group?: "goal" }

/** Decisions waiting this week. The ones already made are left out. */
export function decisionsForWeek(c: Career): Decision[] {
  return weeklyDecisions(c).filter((d) => !d.resolved).map((d) => {
    const plan = staffPlan(c, d);
    return {
      id: d.id, kind: d.kind, title: d.title, body: d.stakes, playerId: d.playerId, otherId: d.otherId,
      choices: d.choices.map((x) => ({ id: x.id, label: x.label, stakes: x.effect, blocked: x.disabled })),
      staffPlan: plan ? `${plan.why} They will choose "${plan.label}": ${plan.preview}` : "",
    };
  });
}
/** Decision kinds put to you this week, made or not, so no other card asks the same thing. */
export const askedThisWeek = (c: Career): Array<{ kind: DecisionKind; playerId?: number }> => weeklyDecisions(c).map((d) => ({ kind: d.kind, playerId: d.playerId }));
/** Applies a choice. A choice that can't be carried out leaves the decision open and says why. */
export const resolveDecision = (c: Career, id: string, choice: string): ActionResult => decide(c, id, choice);
/** Lets the staff do what `staffPlan` said. */
export const handDecisionToStaff = (c: Career, id: string): ActionResult => delegate(c, id);

const WANTS: Record<string, string> = { winning: "He cares most about winning.", money: "He cares most about money.", "playing time": "He cares most about playing time.", awards: "He cares most about awards.", loyalty: "He cares most about being somewhere he belongs." };
export function moodOf(c: Career, p: Player): Mood {
  const m = moodNow(c, p);
  return { value: m.score, label: m.label, reason: m.reason, wants: p.focus ? WANTS[p.focus] : undefined };
}

const TIER = { takeover: 0, ability: 1, trait: 2 };
export const viewOf = (a: Ability): AbilityView => ({ ...(a.tier === "ability" && !a.id.includes(":") ? { metal: METALS[tierOf(a.id) - 1] } : {}), id: a.id, name: a.name, tier: a.tier, text: a.text, earn: a.earn?.text, lose: a.lose?.map((x) => x.text) });
/** What he can do, biggest first. */
export function abilitiesOf(p: Player): AbilityView[] {
  return (p.abilities ?? []).map(abilityOf).filter((a) => !!a).map(viewOf).sort((a, b) => TIER[a.tier] - TIER[b.tier]);
}
/** Learned abilities against how many his development allows. */
export const abilitySlots = (p: Player) => ({ used: abilitiesOf(p).filter((a) => a.tier === "ability").length, max: ABILITY_SLOTS[p.dev] });

/** Growth points and where they can go. Only your own players can be developed. */
export function growthOf(c: Career, p: Player): Growth | undefined {
  if (p.teamId !== c.userTeam) return undefined;
  const g = growthNow(c, p);
  const options = g.options.map((o) => ({ key: o.attr, label: o.label, from: o.value, to: o.value + 1, cost: o.cost, blocked: o.blocked?.replace(/\.$/, "") }));
  return { points: g.points, overall: g.overall, potential: g.potential, options, usable: g.points > 0 && options.some((o) => !o.blocked) };
}
export const spendGrowth = (c: Career, p: Player, key: AttrKey): ActionResult => spendNow(c, p.id, key);
/** Your players with points that can go somewhere, most points first. */
export const readyToGrow = (c: Career): Player[] => teamPlayers(c.userTeam, c.players, true).filter((p) => (p.growth ?? 0) > 0 && growthOf(c, p)!.usable).sort((a, b) => b.growth! - a.growth! || a.id - b.id);
/** The staff spend every point on the ratings that count most at each position. */
export function spendAllGrowth(c: Career): string {
  const list = readyToGrow(c);
  const before = list.reduce((s, p) => s + p.growth!, 0);
  list.forEach(autoSpendGrowth);
  const spent = before - list.reduce((s, p) => s + p.growth!, 0);
  return `Your staff spent ${spent} ${spent === 1 ? "point" : "points"} on ${list.length} ${list.length === 1 ? "player" : "players"}.`;
}

/** Things you can do with one of your players: talk, name him captain, set his goal for the season. */
export function playerActions(c: Career, p: Player): PlayerAction[] {
  if (p.teamId !== c.userTeam) return [];
  const l = ensureLiving(c);
  const spoke = l.talked[p.id] === `${c.year}:${c.phase}:${c.week}`;
  const full = !p.captain && captains(c).length >= MAX_CAPTAINS;
  const has = l.goals[p.id]?.year === c.year;
  const out: PlayerAction[] = [
    { id: "talk", label: "Talk to him", detail: "Once a week. How it lands depends on who he is.", blocked: spoke ? "You already spoke with him this week" : undefined },
    p.captain
      ? { id: "captain", label: "Take the armband back", detail: "His morale drops 8." }
      : { id: "captain", label: "Name him captain", detail: "His morale rises 8 or more and his position group's by 1 or 2.", blocked: p.ps ? "Captains come from the active roster" : full ? `You already have ${MAX_CAPTAINS} captains` : undefined },
  ];
  if (!has) for (const k of Object.keys(GOAL_LABEL) as GoalKind[]) out.push({ id: `goal:${k}`, group: "goal", label: GOAL_LABEL[k], detail: "Met, it is worth morale and 3 growth points. Missed, it costs morale." });
  return out;
}
export function doPlayerAction(c: Career, p: Player, id: string): ActionResult {
  if (id === "talk") return talk(c, p.id);
  if (id === "captain") return nameCaptain(c, p.id);
  return setGoal(c, p.id, id.slice(5) as GoalKind);
}
export const goalText = (c: Career, p: Player): string | undefined => { const g = goalOf(c, p.id); return g ? GOAL_LABEL[g] : undefined; };
/** Everything you have asked of players this season. */
export const goalsSet = (c: Career): Array<{ p: Player; goal: string }> =>
  Object.keys(ensureLiving(c).goals).map((k) => c.players[Number(k)]).filter((p) => p && p.teamId === c.userTeam).map((p) => ({ p, goal: goalText(c, p)! }));

export interface Wear { value: number; label: string; /** Chance a game turns it into an injury, in percent. */ risk: number }
export const wearOf = (p: Player): Wear => ({ value: Math.round(p.wear ?? 0), label: wearLabel(p), risk: Math.round(wearInjuryRisk(p) * 1000) / 10 });

export const isHoldout = (p: Player) => p.injury?.name === "Holdout";
/** What a holdout is asking, or undefined when he isn't one. */
export const holdoutAsk = (c: Career, p: Player): number | undefined => ensureLiving(c).holdouts[p.id]?.perYear;
export const wantsTrade = (c: Career, p: Player) => ensureLiving(c).demands.includes(p.id);

const pc = (v: number) => `${Math.round(v * 100)}%`;
/** How a coordinator calls a game. Position coaches have no calling habits. */
export function coachIdentity(coach: Coach): string | undefined {
  if (coach.role !== "OC" && coach.role !== "DC") return undefined;
  const x = coordinatorIdentity(coach);
  if (x.role === "DC") return `${x.style} caller. He blitzes ${pc(x.blitzRate)} of the time and plays man coverage ${pc(x.manRate)}.`;
  const lean = Math.round(x.passLean * 100);
  return `${x.style} caller. He passes ${lean === 0 ? "as often as most" : `${Math.abs(lean)} points ${lean > 0 ? "more" : "less"} than most`}, goes deep on ${pc(x.deepRate)}, and uses play action on ${pc(x.playActionRate)} and screens on ${pc(x.screenRate)}.`;
}

