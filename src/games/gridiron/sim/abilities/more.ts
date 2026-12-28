/**
 * Abilities for moments the first list did not know: where the game is played, what the scoreboard says, what just happened. The
 * sentence of each is written from its own numbers, so the two cannot drift apart.
 */
import type { Pos } from "../../gmTypes";
import type { Ability, AbilityWhen, EffectKey } from "./types";

const WHEN: Partial<Record<AbilityWhen, string>> = {
  firstDown: "On first down", thirdLong: "On third and seven or longer", goalLine: "Inside the five", close: "In the fourth quarter of a one-score game", home: "At home", away: "On the road", night: "Under the lights",
  playoffs: "In the playoffs", answer: "On the drive after the other side scores", momentum: "Right after a play of 15 yards or more", level: "When the score is tied", midfield: "Between the forties", blowout: "When a side is up by 17 or more",
  pressured: "Under pressure", onTheRun: "On the run", contact: "At contact", openField: "In open field", deep: "On deep balls",
};
const more = (v: number) => `${Math.round(Math.abs(v - 1) * 100)}%`;
/** What one number means for the man who has it. */
const DOES: Record<EffectKey, (n: string) => string> = {
  topSpeed: (n) => `his top speed is ${n} higher`, accel: (n) => `he bursts ${n} quicker`, cutLoss: (n) => `he loses ${n} less speed on cuts`, push: (n) => `he pushes ${n} harder`, anchor: (n) => `he is ${n} harder to move`, handSpeed: (n) => `his hands are ${n} faster`,
  balance: (n) => `he keeps his balance ${n} better`, balanceRecover: (n) => `his balance comes back ${n} faster`, hitForce: (n) => `he hits ${n} harder`, grip: (n) => `he holds on ${n} harder`, ballSecurity: (n) => `it takes a hit ${n} harder to free the ball`, catchGrip: (n) => `he grips the ball ${n} better`,
  catchTiming: (n) => `his hands arrive with ${n} less error`, catchContact: (n) => `he holds catches through contact ${n} better`, aimShort: (n) => `short throws miss by ${n} less`, aimMedium: (n) => `medium throws miss by ${n} less`, aimDeep: (n) => `deep throws miss by ${n} less`, aimPressure: (n) => `the rush adds ${n} less error`,
  aimMoving: (n) => `throws on the move miss by ${n} less`, armSpeed: (n) => `the ball leaves his hand ${n} faster`, release: (n) => `the ball is out ${n} sooner`, reaction: (n) => `he reacts ${n} sooner`, vision: (n) => `he sees the field ${n} better`, biteOnFakes: (n) => `he bites on fakes ${n} less`, stuntPickup: (n) => `he passes off rushers ${n} sooner`,
  firstStep: (n) => `he is ${n} quicker off the snap`, hideCatch: (n) => `he hides the catch ${n} better`, kickPower: (n) => `his kicks carry ${n} more power`, kickAim: (n) => `his kicks stray ${n} less`, fatigue: (n) => `he tires ${n} more slowly`, weatherLoss: (n) => `weather costs him ${n} less`,
};
export const WHENS = Object.keys(WHEN);
const says = (when: AbilityWhen, fx: Ability["effects"]) => { const s = `${WHEN[when] ? `${WHEN[when]}, ` : ""}${(Object.entries(fx) as Array<[EffectKey, number]>).map(([k, v]) => DOES[k](more(v))).join(" and ")}.`; return s[0].toUpperCase() + s.slice(1); };
const A = (id: string, name: string, pos: Pos[], when: AbilityWhen, effects: Ability["effects"]): Ability => ({ id, name, tier: "ability", pos, when, effects, text: says(when, effects) });
const OL: Pos[] = ["OT", "OG", "C"], DL: Pos[] = ["DE", "DT"], LB: Pos[] = ["OLB", "MLB"], SAF: Pos[] = ["FS", "SS"], DB: Pos[] = ["CB", ...SAF], BACKS: Pos[] = ["RB", "FB"], CATCH: Pos[] = ["WR", "TE"], LEGS: Pos[] = ["K", "P"];

export const MORE: Ability[] = [
  // Quarterbacks.
  A("hostile_ground", "Hostile Ground", ["QB"], "away", { aimPressure: 0.8, vision: 1.08 }), A("house_rules", "House Rules", ["QB"], "home", { aimMedium: 0.88, release: 0.94 }), A("prime_time_arm", "Showtime", ["QB"], "night", { aimDeep: 0.82, armSpeed: 1.05 }),
  A("long_way_home", "Third and Forever", ["QB"], "thirdLong", { aimMedium: 0.84, aimDeep: 0.84 }), A("answer_drive", "Answer Drive", ["QB"], "answer", { aimShort: 0.84, aimMedium: 0.86 }), A("january", "January Arm", ["QB"], "playoffs", { aimMedium: 0.86, aimPressure: 0.86 }), A("heat_check", "Heat Check", ["QB"], "momentum", { aimDeep: 0.78 }), A("one_score_man", "One-Score Game", ["QB"], "close", { release: 0.9, aimPressure: 0.82 }),
  // Backs.
  A("first_down_back", "Ahead of the Sticks", BACKS, "firstDown", { vision: 1.12, push: 1.08 }), A("paydirt", "Paydirt", BACKS, "goalLine", { push: 1.2, balance: 1.1 }), A("road_warrior", "Road Dog", BACKS, "away", { balance: 1.12, ballSecurity: 1.12 }), A("home_cooking", "Home Cooking", BACKS, "home", { accel: 1.07, vision: 1.08 }),
  A("night_runner", "Night Shift", BACKS, "night", { cutLoss: 0.86, topSpeed: 1.02 }), A("feed_me", "Feed Me", BACKS, "momentum", { push: 1.14, fatigue: 0.8 }), A("cold_answer", "Quiet the Crowd", BACKS, "answer", { balance: 1.15, accel: 1.05 }), A("finish_line", "Finish Line", BACKS, "close", { ballSecurity: 1.25, push: 1.1 }),
  // Receivers and tight ends.
  A("sticks", "Knows the Sticks", CATCH, "thirdLong", { catchGrip: 1.14, cutLoss: 0.86 }), A("back_shoulder", "Back Shoulder", CATCH, "goalLine", { catchContact: 1.2, catchTiming: 0.88 }), A("bright_lights", "Bright Lights", CATCH, "night", { catchGrip: 1.14, hideCatch: 1.12 }), A("travel_hands", "Travel Hands", CATCH, "away", { catchGrip: 1.12, catchContact: 1.1 }),
  A("crowd_favorite", "Crowd Favorite", CATCH, "home", { accel: 1.06, catchTiming: 0.9 }), A("again", "Again", CATCH, "momentum", { topSpeed: 1.03, catchGrip: 1.1 }), A("first_read", "First Read", CATCH, "firstDown", { cutLoss: 0.85, catchTiming: 0.92 }), A("big_stage", "Big Stage", CATCH, "playoffs", { catchContact: 1.18, catchGrip: 1.1 }), A("midfield_maestro", "Middle of the Field", CATCH, "midfield", { cutLoss: 0.86, vision: 1.1 }),
  // The line.
  A("noise_proof", "Noise Proof", [...OL, "LS"], "away", { firstStep: 1.12, stuntPickup: 1.15 }), A("front_yard", "Our Front Yard", OL, "home", { push: 1.1, anchor: 1.08 }), A("first_down_push", "Four Yards Guaranteed", OL, "firstDown", { push: 1.13 }), A("long_down_wall", "Hold It Forever", OL, "thirdLong", { anchor: 1.18, handSpeed: 1.08 }),
  A("goal_line_surge", "Hat on a Hat", OL, "goalLine", { push: 1.18, balance: 1.1 }), A("settle_down", "Settle It Down", OL, "answer", { anchor: 1.12, balance: 1.1 }), A("playoff_trenches", "Cold Mud", [...OL, ...DL], "playoffs", { push: 1.1, fatigue: 0.82 }), A("keep_it_going", "Keep It Moving", OL, "momentum", { accel: 1.08, push: 1.1 }), A("clean_finish", "Bring Him Home", OL, "close", { anchor: 1.16, stuntPickup: 1.15 }),
  // Up front on defense.
  A("early_down_wall", "First Down Wall", DL, "firstDown", { anchor: 1.15, grip: 1.08 }), A("free_rush", "Free Rush", [...DL, "OLB"], "thirdLong", { firstStep: 1.14, handSpeed: 1.12 }), A("house_noise", "Feeds on the Noise", [...DL, ...LB], "home", { firstStep: 1.1, accel: 1.04 }), A("silencer", "Silencer", [...DL, ...LB], "away", { hitForce: 1.14, grip: 1.08 }),
  A("night_hunter", "Night Hunter", [...DL, "OLB"], "night", { accel: 1.07, handSpeed: 1.12 }), A("four_yards_no_more", "Dig In", DL, "goalLine", { anchor: 1.2, push: 1.1 }), A("sudden_change", "Sudden Change", [...DL, ...LB], "momentum", { reaction: 0.86, hitForce: 1.1 }), A("last_rush", "One More Rush", [...DL, "OLB"], "close", { handSpeed: 1.16, fatigue: 0.76 }),
  // Linebackers.
  A("early_read", "Early Read", LB, "firstDown", { reaction: 0.87, vision: 1.08 }), A("sit_on_sticks", "Sits on the Sticks", LB, "thirdLong", { reaction: 0.87, catchGrip: 1.12 }), A("goal_line_general", "Goal Line General", LB, "goalLine", { hitForce: 1.18, biteOnFakes: 0.8 }), A("january_backer", "Built for January", LB, "playoffs", { grip: 1.14, reaction: 0.9 }), A("no_man_land", "No Man's Land", LB, "midfield", { topSpeed: 1.02, reaction: 0.9 }), A("shut_the_gate", "Shut the Gate", LB, "close", { grip: 1.15, biteOnFakes: 0.82 }),
  // The secondary.
  A("bait", "Bait", DB, "thirdLong", { catchGrip: 1.18, reaction: 0.9 }), A("back_line", "Back Line", DB, "goalLine", { catchTiming: 0.84, reaction: 0.9 }), A("home_turf", "Home Turf", DB, "home", { accel: 1.06, reaction: 0.92 }), A("visitor", "Unwelcome Visitor", DB, "away", { catchGrip: 1.12, hitForce: 1.1 }), A("lights_on", "Seen on Sunday Night", DB, "night", { reaction: 0.88, topSpeed: 1.02 }),
  A("short_memory", "Short Memory", DB, "answer", { reaction: 0.86, balanceRecover: 1.15 }), A("take_one_back", "Get One Back", DB, "momentum", { reaction: 0.86, catchGrip: 1.12 }), A("season_saver", "Season Saver", DB, "playoffs", { catchGrip: 1.16, hitForce: 1.1 }), A("first_down_force", "Comes Up Early", DB, "firstDown", { grip: 1.12, hitForce: 1.1 }), A("tight_game_db", "Nothing Easy", DB, "close", { reaction: 0.86, accel: 1.05 }),
  // Legs and long snappers.
  A("home_posts", "Knows These Posts", LEGS, "home", { kickAim: 0.84 }), A("road_leg", "Deaf to It", LEGS, "away", { kickAim: 0.83 }), A("night_leg", "Night Air", LEGS, "night", { kickPower: 1.06, kickAim: 0.92 }), A("playoff_leg", "No Pulse", LEGS, "playoffs", { kickAim: 0.8 }), A("close_leg", "One Swing", LEGS, "close", { kickAim: 0.8, kickPower: 1.04 }), A("level_leg", "All Square", LEGS, "level", { kickAim: 0.83 }), A("answer_leg", "Points Back", LEGS, "answer", { kickAim: 0.86, kickPower: 1.03 }),
  A("home_snap", "Same Spot Every Time", ["LS"], "home", { catchTiming: 0.82 }), A("night_snap", "Snaps in the Dark", ["LS"], "night", { catchTiming: 0.84 }), A("playoff_snap", "Nobody Notices", ["LS"], "playoffs", { catchTiming: 0.78, anchor: 1.1 }), A("close_snap", "Steady Now", ["LS"], "close", { catchTiming: 0.8 }), A("level_snap", "Even Hands", ["LS"], "level", { catchTiming: 0.84, anchor: 1.08 }),
  // Anybody who keeps going when the game is decided.
  A("no_quit", "No Quit", [...OL, ...DL, ...LB, ...BACKS, ...CATCH, ...DB], "blowout", { fatigue: 0.75, balance: 1.08 }), A("grown_man", "Fresh in the Fifth", ["QB", ...OL, ...DL], "level", { fatigue: 0.8, reaction: 0.92 }),
];
