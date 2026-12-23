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
  "Unnecessary roughness": { on: "def", yards: 15, autoFirst: true, after: true, line: 2.9, kick: 2.3 },
  "Facemask": { on: "def", yards: 15, autoFirst: true, after: true, line: 0.92, kick: 0.81 },
  "Horse-collar tackle": { on: "def", yards: 15, autoFirst: true, after: true, line: 0.63 },
  "Illegal block in the back": { on: "off", yards: 10, line: 1.27, kick: 1.1 },
  "Intentional grounding": { on: "off", yards: 10, lossOfDown: true, line: 1 },
  "Ineligible man downfield": { on: "off", yards: 5, line: 6.4 },
  "Roughing the kicker": { on: "def", yards: 15, autoFirst: true, line: 3.6 },
  "Running into the kicker": { on: "def", yards: 5, line: 3.1 },
  "Kick catch interference": { on: "off", yards: 15, line: 2 },
  "Kickoff out of bounds": { on: "off", yards: 0, line: 1 },
};
export interface Foul { name: FoulName; on: "off" | "def"; yards: number; by: number; autoFirst?: boolean; after?: boolean; lossOfDown?: boolean; spotFoul?: number }
