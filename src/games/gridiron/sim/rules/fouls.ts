/**
 * Fouls, judged on what the bodies did. Each one is a measured score: how early the contact came, how hard it moved him,
 * how badly a blocker was beaten. A flag flies when the score passes the line below, so the same play always gets the
 * same call. The lines come from 941 measured
 * snaps and sit where watched games draw each foul about as often as pro games do.
 * The kick lines come from 200 of each kick.
 */
export type FoulName =
  | "Offensive holding" | "Defensive holding" | "Illegal contact" | "Defensive pass interference" | "Offensive pass interference"
  | "Roughing the passer" | "Unnecessary roughness" | "Facemask" | "Horse-collar tackle" | "Illegal block in the back"
  | "Intentional grounding" | "Ineligible man downfield"
  | "Illegal use of hands" | "Hit on a defenseless receiver" | "Lowering the head to initiate contact" | "Chop block"
  | "Illegal motion" | "Illegal shift" | "Taunting"
  | "Roughing the kicker" | "Running into the kicker" | "Kick catch interference" | "Kickoff out of bounds";

export interface FoulRule {
  on: "off" | "def";
  yards: number;
  autoFirst?: boolean;
  /** Marked off from the end of the play when the play counts, instead of replacing it. */
  after?: boolean;
  /** The down counts too. */
  lossOfDown?: boolean;
  /** The score a foul has to reach to be called. */
  line: number;
  /** The same on kicks, where men meet at a run and the officials see less of it. */
  kick?: number;
}
export const FOULS: Record<FoulName, FoulRule> = {
  "Offensive holding": { on: "off", yards: 10, line: 0.95, kick: 0.52 },
  "Defensive holding": { on: "def", yards: 5, autoFirst: true, line: 1.2 },
  "Illegal contact": { on: "def", yards: 5, autoFirst: true, line: 8.5 },
  "Defensive pass interference": { on: "def", yards: 0, autoFirst: true, line: 3.2 },
  "Offensive pass interference": { on: "off", yards: 10, line: 5.5 },
  "Roughing the passer": { on: "def", yards: 15, autoFirst: true, after: true, line: 7 },
  "Unnecessary roughness": { on: "def", yards: 15, autoFirst: true, after: true, line: 3.8, kick: 2.8 },
  "Facemask": { on: "def", yards: 15, autoFirst: true, after: true, line: 0.92, kick: 0.81 },
  "Horse-collar tackle": { on: "def", yards: 15, autoFirst: true, after: true, line: 0.63 },
  "Illegal block in the back": { on: "off", yards: 10, line: 1.27, kick: 1.1 },
  "Intentional grounding": { on: "off", yards: 10, lossOfDown: true, line: 1 },
  "Ineligible man downfield": { on: "off", yards: 5, line: 6.4 },
  "Illegal use of hands": { on: "def", yards: 5, autoFirst: true, line: 2.6 },
  "Hit on a defenseless receiver": { on: "def", yards: 15, autoFirst: true, after: true, line: 9.5 },
  "Lowering the head to initiate contact": { on: "def", yards: 15, autoFirst: true, after: true, line: 4.4 },
  "Chop block": { on: "off", yards: 15, line: 1.2 },
  // How they stood when the ball was snapped, and what a man did in another man's face: both are there to be seen.
  "Illegal motion": { on: "off", yards: 5, line: 1 },
  "Illegal shift": { on: "off", yards: 5, line: 1 },
  "Taunting": { on: "off", yards: 15, after: true, line: 1 },
  "Roughing the kicker": { on: "def", yards: 15, autoFirst: true, line: 3.6 },
  "Running into the kicker": { on: "def", yards: 5, line: 3.1 },
  "Kick catch interference": { on: "off", yards: 15, line: 2 },
  "Kickoff out of bounds": { on: "off", yards: 0, line: 1 },
};
/** Called before the ball is snapped: nothing after it counts, and nobody may turn it down. */
export const DEAD_BALL = new Set(["False start", "Offside", "Neutral zone infraction", "Encroachment", "Delay of game", "Illegal substitution"]);
/** Fouls on a team, not on a man: the referee gives no number. */
export const NAMELESS = new Set(["Delay of game", "Illegal substitution", "Too many men on the field", "Illegal formation"]);
/** Fifteen-yard fouls the referee announces as personal. */
export const PERSONAL = /facemask|horse-collar|roughness|roughing the (passer|kicker)|defenseless|lowering the head|chop block/i;

/** A crew has its habits: more than 1 throws that kind of flag sooner. The same crew works the whole game. */
export interface CrewLean { hands: number; coverage: number; safety: number; order: number }
export interface OfficialCrew { referee: string; about: string; lean: CrewLean }
const CREWS: OfficialCrew[] = [
  { referee: "Dale Whitcomb", about: "Lets them play.", lean: { hands: 0.94, coverage: 0.94, safety: 1, order: 0.85 } },
  { referee: "Marcus Oyelaran", about: "Hard on holding.", lean: { hands: 1.07, coverage: 1, safety: 1, order: 1 } },
  { referee: "Tom Brannigan", about: "Watches the secondary closely.", lean: { hands: 0.97, coverage: 1.07, safety: 1, order: 1 } },
  { referee: "Ruben Castellano", about: "Protects players first.", lean: { hands: 1, coverage: 0.98, safety: 1.08, order: 1 } },
  { referee: "Walt Sorensen", about: "Everything by the book.", lean: { hands: 1.03, coverage: 1.03, safety: 1.03, order: 1.3 } },
  { referee: "Andre Pettiford", about: "Calls it down the middle.", lean: { hands: 1, coverage: 1, safety: 1, order: 1 } },
  { referee: "Craig Lindqvist", about: "Slow to throw it in the trenches.", lean: { hands: 0.93, coverage: 1.03, safety: 1, order: 1.1 } },
  { referee: "Isaac Fontaine", about: "Quick with the flag on late hits.", lean: { hands: 1, coverage: 0.97, safety: 1.06, order: 0.95 } },
];
export const ALL_CREWS: readonly OfficialCrew[] = CREWS;
export const crewNo = (seed: number): number => Math.abs(Math.floor(seed)) % CREWS.length;
export const crewFor = (seed: number): OfficialCrew => CREWS[crewNo(seed)];
export const leanOn = (lean: CrewLean | undefined, name: string): number => !lean ? 1 : /interference|contact$|defensive holding/i.test(name) && !/lowering/i.test(name) ? lean.coverage : /holding|hands|block/i.test(name) ? lean.hands : /rough|facemask|horse|defenseless|lowering/i.test(name) ? lean.safety : 1;

export interface Foul { name: string; on: "off" | "def"; yards: number; by: number; autoFirst?: boolean; after?: boolean; lossOfDown?: boolean; spotFoul?: number }
