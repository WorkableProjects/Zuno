/**
 * Every ability in the game, and which ones a new player starts with. Traits are always on and small. Abilities are
 * stronger but only work in their situation. Takeovers have to be earned during a game and can be broken.
 * The percentages in each sentence are the multipliers below: "8% faster" is 1.08, and for numbers where lower is
 * better (errors, delays, losses) "8% less" is 0.92.
 */
import { hashSeed } from "../../gmRandom";
import type { Attrs, DevTrait, Pos } from "../../gmTypes";
import { plainId, styleOf, suited } from "./tiers";
import { MORE } from "./more";
import type { Ability } from "./types";

const OL: Pos[] = ["OT", "OG", "C"];
const DL: Pos[] = ["DE", "DT"];
const LB: Pos[] = ["OLB", "MLB"];
const SAF: Pos[] = ["FS", "SS"];

const trait = (id: string, name: string, pos: Pos[], archetypes: string[], effects: Ability["effects"], text: string): Ability => ({ id, name, tier: "trait", pos, archetypes, when: "always", effects, text });
const skill = (id: string, name: string, pos: Pos[], when: Ability["when"], effects: Ability["effects"], text: string): Ability => ({ id, name, tier: "ability", pos, when, effects, text });

const TRAITS: Ability[] = [
  trait("planted_feet", "Planted Feet", ["QB"], ["Pocket Passer"], { aimMedium: 0.94 }, "His medium throws miss by 6% less."),
  trait("map_reader", "Map Reader", ["QB", "MLB"], ["Field General"], { vision: 1.06 }, "He reads the field 6% better."),
  trait("live_arm", "Live Arm", ["QB"], ["Gunslinger"], { armSpeed: 1.05 }, "The ball leaves his hand 5% faster."),
  trait("loose_hips", "Loose Hips", ["RB", "CB", "DE", "OLB"], ["Elusive Back", "Shutdown CB", "Edge Rusher"], { cutLoss: 0.94 }, "He loses 6% less speed on sharp turns."),
  trait("soft_palms", "Soft Palms", ["RB", "FB", "LS"], ["Receiving Back", "Utility FB", "Snapper"], { catchTiming: 0.93 }, "His hands arrive with 7% less timing error."),
  trait("long_stride", "Long Stride", ["WR", "TE"], ["Deep Threat", "Vertical TE"], { topSpeed: 1.02 }, "His top speed is 2% higher."),
  trait("body_shield", "Body Shield", ["WR", "TE"], ["Possession WR", "Possession TE"], { catchContact: 1.06 }, "He holds catches through contact 6% better."),
  trait("quick_feet", "Quick Feet", ["WR", "CB", "QB"], ["Slot", "Slot CB", "Scrambler"], { accel: 1.05 }, "He gets up to speed 5% quicker."),
  trait("patient_set", "Patient Set", [...OL, "TE"], ["Pass Protector", "Blocking TE"], { anchor: 1.05 }, "He is 5% harder to push back."),
  trait("drive_legs", "Drive Legs", [...OL, "RB"], ["Road Grader", "Power Back"], { push: 1.05 }, "He pushes 5% harder at contact."),
  trait("deep_base", "Deep Base", ["C"], ["Anchor"], { balance: 1.05 }, "He keeps his balance 5% better."),
  trait("clean_hands", "Clean Hands", ["C", "FB", "DT"], ["Technician", "Blocking FB", "Interior Rusher"], { handSpeed: 1.05 }, "He places his hands 5% faster."),
  trait("gap_plug", "Gap Plug", ["DE", "DT"], ["Run Stopper", "Nose Tackle"], { anchor: 1.06 }, "He is 6% harder to move."),
  trait("zone_eyes", "Zone Eyes", ["OLB", "CB", "FS"], ["Coverage LB", "Zone CB", "Center Fielder"], { reaction: 0.95 }, "He reacts to the throw 5% sooner."),
  trait("thud", "Thud", ["MLB", "SS"], ["Thumper", "Box Safety"], { hitForce: 1.06 }, "He hits 6% harder."),
  trait("magnet_mitts", "Magnet Mitts", ["FS"], ["Ballhawk"], { catchGrip: 1.08 }, "He holds on to balls he reaches 8% better."),
  trait("swiss_knife", "Utility Man", ["SS"], ["Hybrid"], { fatigue: 0.92 }, "He tires 8% more slowly."),
  trait("true_boot", "True Boot", ["K", "P"], ["Accurate"], { kickAim: 0.93 }, "His kicks stray 7% less."),
  trait("big_boot", "Big Boot", ["K", "P"], ["Power"], { kickPower: 1.04 }, "His kicks carry 4% more power."),
];

const ABILITIES: Ability[] = [
  skill("ice_pocket", "Ice Pocket", ["QB"], "pressured", { aimPressure: 0.75 }, "Under pressure, the rush adds 25% less aim error."),
  skill("off_balance", "Off Balance", ["QB"], "onTheRun", { aimMoving: 0.8, armSpeed: 1.1 }, "On the run, he misses by 20% less and throws 10% faster."),
  skill("quick_trigger", "Quick Trigger", ["QB"], "always", { release: 0.88 }, "His release takes 12% less time."),
  skill("piledriver", "Piledriver", ["RB", "FB"], "contact", { push: 1.15, balance: 1.08 }, "At contact, he pushes 15% harder and stays 8% more balanced."),
  skill("second_wind", "Second Wind", ["RB", "FB"], "contact", { balanceRecover: 1.3 }, "After a hit, his balance comes back 30% faster."),
  skill("crease_finder", "Crease Finder", ["RB"], "openField", { vision: 1.15, accel: 1.06 }, "In open field, he sees lanes 15% better and bursts 6% quicker."),
  skill("late_hands", "Late Hands", ["WR", "TE"], "always", { hideCatch: 1.3 }, "He hides the catch 30% better, so defenders react later."),
  skill("snap_break", "Snap Break", ["WR"], "always", { cutLoss: 0.8 }, "He loses 20% less speed on sharp cuts."),
  skill("sky_reach", "Sky Reach", ["WR", "TE"], "deep", { catchGrip: 1.18, catchTiming: 0.88 }, "On deep balls, he grips 18% better with 12% less timing error."),
  skill("traffic_grip", "Traffic Grip", ["TE", "WR"], "contact", { catchContact: 1.25, grip: 1.1 }, "Through contact, he keeps the ball 25% better and grips 10% harder."),
  skill("anchor", "Anchor", [...OL, "LS"], "contact", { anchor: 1.2 }, "Once set, he is 20% harder to push back."),
  skill("stunt_reader", "Stunt Reader", OL, "always", { stuntPickup: 1.3 }, "He passes off rushers 30% sooner."),
  skill("first_step", "First Step", [...DL, "OLB"], "always", { firstStep: 1.15 }, "He is 15% quicker off the snap."),
  skill("hand_fighter", "Hand Fighter", [...DL, "OLB"], "contact", { handSpeed: 1.25 }, "He breaks a blocker's grip 25% faster."),
  skill("goal_stone", "Stone Wall", DL, "redZone", { anchor: 1.2, push: 1.1 }, "Near the goal line, he is 20% harder to move and pushes 10% harder."),
  skill("diagnose", "Diagnose", LB, "playAction", { biteOnFakes: 0.7 }, "He bites on fakes and trick plays 30% less."),
  skill("mirror", "Mirror", ["CB"], "always", { reaction: 0.85 }, "He matches cuts with 15% less delay."),
  skill("third_lock", "Money Down", ["CB", ...SAF], "thirdDown", { reaction: 0.88, accel: 1.08 }, "On third down, he reacts 12% sooner and closes 8% quicker."),
  skill("freight", "Freight", SAF, "contact", { hitForce: 1.25 }, "He times hits better and lands them 25% harder."),
  skill("cold_leg", "Cold Weather Leg", ["K", "P"], "badWeather", { weatherLoss: 0.7 }, "Wind and cold cost him 30% less power."),
  skill("corner_pin", "Sideline Pin", ["P"], "always", { kickAim: 0.82 }, "His punts stray 18% less."),
  skill("frost_snap", "Weatherproof Snap", ["LS"], "badWeather", { weatherLoss: 0.75, catchTiming: 0.85 }, "In bad weather, he loses 25% less and snaps with 15% less error."),
  skill("moon_ball", "Moon Ball", ["QB"], "deep", { aimDeep: 0.8, armSpeed: 1.06 }, "On deep calls, he misses by 20% less and throws 6% faster."),
  skill("chain_mover", "Chain Mover", ["QB"], "thirdDown", { aimShort: 0.8, aimMedium: 0.85 }, "On third down, short throws miss by 20% less and medium ones by 15% less."),
  skill("last_drive", "Last Drive", ["QB"], "fourthQuarter", { aimMedium: 0.82, release: 0.92 }, "In the fourth quarter, medium throws miss by 18% less and come out 8% sooner."),
  skill("needle", "Needle", ["QB"], "redZone", { aimShort: 0.75, aimPressure: 0.88 }, "Near the goal line, short throws miss by 25% less and pressure costs him 12% less."),
  skill("pile_mover", "Pile Mover", ["RB", "FB"], "shortYardage", { push: 1.18, balance: 1.1 }, "With two yards or less to go, he pushes 18% harder and stays 10% more balanced."),
  skill("strongbox", "Strongbox", ["RB", "FB", "TE"], "contact", { ballSecurity: 1.35 }, "It takes a hit 35% harder to knock the ball loose."),
  skill("fresh_legs", "Fresh Legs", ["RB", "FB"], "fourthQuarter", { accel: 1.08, balance: 1.12 }, "In the fourth quarter, he bursts 8% quicker and stays 12% more balanced."),
  skill("lead_hammer", "Lead Hammer", ["FB", "TE"], "always", { push: 1.14, handSpeed: 1.1 }, "He blocks with 14% more push and places his hands 10% faster."),
  skill("double_move", "Double Move", ["WR"], "deep", { cutLoss: 0.76, topSpeed: 1.02 }, "On deep calls, he loses 24% less speed on cuts and runs 2% faster."),
  skill("sure_thing", "Sure Thing", ["WR", "TE"], "thirdDown", { catchGrip: 1.2, catchContact: 1.15 }, "On third down, he grips the ball 20% better and holds it through contact 15% better."),
  skill("end_zone_magnet", "End Zone Magnet", ["WR", "TE"], "redZone", { catchContact: 1.22, accel: 1.06 }, "Near the goal line, he holds the ball through contact 22% better and bursts 6% quicker."),
  skill("dancing_bear", "Dancing Bear", OL, "always", { accel: 1.1, handSpeed: 1.12 }, "He moves his feet 10% quicker and his hands 12% faster."),
  skill("surge", "Surge", [...OL, "FB", "TE"], "shortYardage", { push: 1.2 }, "With two yards or less to go, he drives his man 20% harder."),
  skill("bull_rush", "Bull Rush", [...DL, "OLB"], "always", { push: 1.15 }, "He pushes blockers back 15% harder."),
  skill("closer", "Closer", [...DL, "OLB"], "fourthQuarter", { firstStep: 1.14, accel: 1.07 }, "In the fourth quarter, he is 14% quicker off the snap and closes 7% quicker."),
  skill("downhill", "Downhill", LB, "shortYardage", { accel: 1.12, hitForce: 1.15 }, "With two yards or less to go, he fills 12% quicker and hits 15% harder."),
  skill("green_dog", "Green Dog", ["MLB"], "always", { reaction: 0.87 }, "He reads the play and moves 13% sooner."),
  skill("stay_home", "Stay Home", ["CB", ...SAF], "playAction", { biteOnFakes: 0.7, reaction: 0.92 }, "Against play action, he bites 30% less and reacts 8% sooner."),
  skill("ball_thief", "Ball Thief", ["CB", ...SAF], "deep", { catchGrip: 1.25, reaction: 0.9 }, "On deep balls, he grips 25% better and reacts 10% sooner."),
  skill("no_fly_zone", "No-Fly Zone", ["CB", ...SAF], "redZone", { reaction: 0.84 }, "Near the goal line, he reacts 16% sooner."),
  skill("ice_veins", "Ice Veins", ["K"], "fourthQuarter", { kickAim: 0.75 }, "In the fourth quarter, his kicks stray 25% less."),
  skill("hang_time", "Hang Time", ["K", "P"], "always", { kickPower: 1.06 }, "His kicks carry 6% more power."),
  skill("frozen_rope", "Frozen Rope", ["QB"], "always", { armSpeed: 1.09 }, "The ball leaves his hand 9% faster."),
  skill("escape_key", "Escape Key", ["QB"], "onTheRun", { accel: 1.1, cutLoss: 0.84 }, "Out of the pocket, he bursts 10% quicker and loses 16% less on cuts."),
  skill("sleight", "Sleight of Hand", ["QB"], "playAction", { aimMedium: 0.82, aimDeep: 0.84 }, "After a fake, medium throws miss by 18% less and deep ones by 16% less."),
  skill("comeback_kid", "Comeback Kid", ["QB"], "trailing", { aimMedium: 0.86, aimPressure: 0.88 }, "When behind, medium throws miss by 14% less and pressure costs him 12% less."),
  skill("jump_cut", "Jump Cut", ["RB", "WR"], "openField", { cutLoss: 0.79 }, "In open field, he loses 21% less speed when he changes direction."),
  skill("extra_gear", "Extra Gear", ["RB", "WR"], "openField", { topSpeed: 1.03 }, "In open field, his top speed is 3% higher."),
  skill("outlet", "Outlet", ["RB", "FB", "TE"], "always", { catchTiming: 0.88, catchContact: 1.1 }, "His hands arrive with 12% less timing error and hold through contact 10% better."),
  skill("blitz_wall", "Blitz Wall", ["RB", "FB", "TE"], "pressured", { anchor: 1.18 }, "In protection, he is 18% harder to push back."),
  skill("escort", "Escort", ["FB", "TE", ...OL], "openField", { accel: 1.08, push: 1.1 }, "Out in front of a runner, he gets there 8% quicker and pushes 10% harder."),
  skill("press_breaker", "Press Breaker", ["WR", "TE"], "contact", { handSpeed: 1.2, accel: 1.04 }, "Against a jam, his hands are 20% faster and he is away 4% quicker."),
  skill("iron_wrists", "Iron Wrists", [...OL, "LS"], "contact", { handSpeed: 1.2 }, "He gets his hands back inside 20% faster."),
  skill("mauler", "Mauler", OL, "contact", { push: 1.14 }, "Once he has a man, he pushes 14% harder."),
  skill("red_zone_road", "Red Zone Road", OL, "redZone", { push: 1.17 }, "Near the goal line, he pushes 17% harder."),
  skill("silent_count", "Silent Count", OL, "thirdDown", { anchor: 1.14, accel: 1.06 }, "On third down, he is 14% harder to move and sets 6% quicker."),
  skill("full_tank", "Full Tank", [...OL, ...DL, "LS"], "always", { fatigue: 0.78 }, "He tires 22% more slowly."),
  skill("long_arms", "Long Arms", [...DL, ...LB], "contact", { grip: 1.18 }, "What he gets a hand on, he holds 18% harder."),
  skill("fury", "Third Down Fury", [...DL, "OLB"], "thirdDown", { firstStep: 1.17 }, "On third down, he is 17% quicker off the snap."),
  skill("gap_shooter", "Gap Shooter", [...DL, ...LB], "shortYardage", { accel: 1.1, push: 1.1 }, "With two yards or less to go, he bursts 10% quicker and pushes 10% harder."),
  skill("screen_sniffer", "Screen Sniffer", [...DL, ...LB], "playAction", { biteOnFakes: 0.75, reaction: 0.92 }, "He bites on fakes 25% less and reacts 8% sooner."),
  skill("lurker", "Lurker", [...LB, ...SAF], "thirdDown", { reaction: 0.87, catchGrip: 1.12 }, "On third down, he breaks 13% sooner and grips the ball 12% better."),
  skill("sideline_sprint", "Sideline Sprint", [...LB, "CB", ...SAF], "openField", { accel: 1.08, topSpeed: 1.02 }, "In pursuit, he bursts 8% quicker and runs 2% faster."),
  skill("thunderclap", "Thunderclap", LB, "contact", { hitForce: 1.2 }, "He hits 20% harder."),
  skill("strip_artist", "Strip Artist", [...LB, "CB", ...SAF], "contact", { hitForce: 1.13, grip: 1.08 }, "He goes for the ball: hits land 13% harder and he grips 8% better."),
  skill("jam_artist", "Jam Artist", ["CB", "SS"], "contact", { handSpeed: 1.2, push: 1.12 }, "At the line, his hands are 20% faster and he shoves 12% harder."),
  skill("route_jumper", "Route Jumper", ["CB", ...SAF], "always", { catchGrip: 1.14, reaction: 0.93 }, "He breaks on the ball 7% sooner and grips it 14% better."),
  skill("island", "Island", ["CB", "FS"], "deep", { topSpeed: 1.03, reaction: 0.92 }, "On deep balls, he runs 3% faster and reacts 8% sooner."),
  skill("big_leg", "Big Leg", ["K", "P"], "always", { kickPower: 1.07 }, "His kicks carry 7% more power."),
  skill("blinders", "Blinders", ["K", "P"], "pressured", { kickAim: 0.8 }, "With the rush coming, his kicks stray 20% less."),
  skill("metronome", "Metronome", ["K", "P"], "always", { kickAim: 0.88 }, "The same swing every time: his kicks stray 12% less."),
  skill("chip_shot", "Chip Shot", ["K"], "redZone", { kickAim: 0.7 }, "From close in, his kicks stray 30% less."),
  skill("storm_proof", "Storm Proof", ["K", "P"], "badWeather", { kickAim: 0.8 }, "In bad weather, his kicks stray 20% less."),
  skill("late_thunder", "Late Thunder", ["K", "P"], "fourthQuarter", { kickPower: 1.09 }, "In the fourth quarter, his kicks carry 9% more power."),
  skill("rubber_leg", "Rubber Leg", ["K", "P", "LS"], "always", { fatigue: 0.72 }, "He tires 28% more slowly."),
  skill("safety_net", "Safety Net", ["K", "P", "LS"], "openField", { grip: 1.25, accel: 1.06 }, "As the last man back, he grips 25% harder and closes 6% quicker."),
  skill("laser_snap", "Laser Snap", ["LS"], "always", { catchTiming: 0.84 }, "His snaps arrive with 16% less timing error."),
  skill("crunch_snap", "Crunch Snap", ["LS"], "fourthQuarter", { catchTiming: 0.8 }, "In the fourth quarter, his snaps arrive with 20% less error."),
  skill("goal_line_snap", "Low and True", ["LS"], "redZone", { catchTiming: 0.82 }, "On short kicks, his snaps arrive with 18% less error."),
  skill("downfield", "First Man Down", ["LS"], "openField", { accel: 1.12, topSpeed: 1.03 }, "Covering a kick, he bursts 12% quicker and runs 3% faster."),
  skill("first_script", "Scripted Start", ["QB"], "opening", { aimShort: 0.84, aimMedium: 0.88 }, "In the first quarter, short throws miss by 16% less and medium throws miss by 12% less."),
  skill("two_minute_man", "Two-Minute Man", ["QB"], "twoMinute", { release: 0.88, aimMedium: 0.86 }, "In the last two minutes of a half, his release takes 12% less time and medium throws miss by 14% less."),
  skill("fourth_nerve", "Fourth and Nerve", ["QB"], "fourthDown", { aimShort: 0.78, aimPressure: 0.82 }, "On fourth down, short throws miss by 22% less and pressure costs him 18% less."),
  skill("own_shadow", "Shadow of the Goalpost", ["QB"], "backedUp", { aimPressure: 0.8, release: 0.92 }, "Deep in the offense's own end, pressure costs him 20% less and his release takes 8% less time."),
  skill("front_runner", "Front Runner", ["QB"], "leading", { aimShort: 0.84, aimDeep: 0.9 }, "With a lead, short throws miss by 16% less and deep throws miss by 10% less."),
  skill("clean_platform", "Clean Platform", ["QB"], "clean", { aimDeep: 0.86, aimMedium: 0.9 }, "With time to set his feet, deep throws miss by 14% less and medium throws miss by 10% less."),
  skill("rain_man", "Wet Ball", ["QB"], "badWeather", { weatherLoss: 0.72, aimMedium: 0.92 }, "In bad weather, weather costs him 28% less and medium throws miss by 8% less."),
  skill("scrambler_eyes", "Eyes Downfield", ["QB"], "onTheRun", { vision: 1.18, aimMoving: 0.88 }, "On the run, he reads the field 18% better and throws on the move miss by 12% less."),
  skill("one_cut", "One Cut", ["RB"], "always", { cutLoss: 0.84, accel: 1.03 }, "He loses 16% less speed on cuts and he bursts 3% quicker."),
  skill("churn", "Churn", ["RB", "FB"], "contact", { push: 1.1, balanceRecover: 1.18 }, "In contact, he pushes 10% harder and his balance comes back 18% faster."),
  skill("clock_killer", "Clock Killer", ["RB", "FB"], "leading", { ballSecurity: 1.28, balance: 1.08 }, "With a lead, it takes a hit 28% harder to free the ball and he stays 8% more balanced."),
  skill("goal_line_leap", "Over the Top", ["RB", "FB"], "redZone", { push: 1.14, accel: 1.06 }, "Near the goal line, he pushes 14% harder and he bursts 6% quicker."),
  skill("mudder", "Mudder", ["RB", "FB"], "badWeather", { cutLoss: 0.82, weatherLoss: 0.76 }, "In bad weather, he loses 18% less speed on cuts and weather costs him 24% less."),
  skill("fast_start", "Out of the Gate", ["RB", "WR"], "opening", { accel: 1.08 }, "In the first quarter, he bursts 8% quicker."),
  skill("pay_the_toll", "Pay the Toll", ["RB", "FB", "TE"], "fourthDown", { push: 1.17, balance: 1.12 }, "On fourth down, he pushes 17% harder and he stays 12% more balanced."),
  skill("space_cadet", "Space Creator", ["RB", "WR", "TE"], "openField", { balance: 1.12, cutLoss: 0.88 }, "In open field, he stays 12% more balanced and he loses 12% less speed on cuts."),
  skill("backfield_blur", "Backfield Blur", ["RB"], "playAction", { accel: 1.07, topSpeed: 1.02 }, "After a fake, he bursts 7% quicker and he runs 2% faster."),
  skill("escape_artist", "Way Out", ["RB"], "backedUp", { vision: 1.14, accel: 1.06 }, "Deep in the offense's own end, he reads the field 14% better and he bursts 6% quicker."),
  skill("stem_salesman", "Stem Salesman", ["WR", "TE"], "always", { hideCatch: 1.18, cutLoss: 0.91 }, "He hides the catch 18% better and he loses 9% less speed on cuts."),
  skill("sideline_poet", "Sideline Tightrope", ["WR", "TE"], "twoMinute", { catchTiming: 0.85, catchGrip: 1.12 }, "In the last two minutes of a half, his hands arrive with 15% less error and he grips the ball 12% better."),
  skill("moss", "Over You", ["WR", "TE"], "contact", { catchContact: 1.18, catchTiming: 0.92 }, "In contact, he holds the ball through contact 18% better and his hands arrive with 8% less error."),
  skill("yac_monster", "Catch and Go", ["WR", "TE"], "openField", { accel: 1.09, push: 1.08 }, "In open field, he bursts 9% quicker and he pushes 8% harder."),
  skill("rain_gloves", "Rain Gloves", ["WR", "TE"], "badWeather", { catchGrip: 1.18, weatherLoss: 0.78 }, "In bad weather, he grips the ball 18% better and weather costs him 22% less."),
  skill("go_to_guy", "Go-To Guy", ["WR", "TE"], "fourthDown", { catchContact: 1.24, catchTiming: 0.88 }, "On fourth down, he holds the ball through contact 24% better and his hands arrive with 12% less error."),
  skill("comeback_route", "Comebacker", ["WR"], "trailing", { cutLoss: 0.84, hideCatch: 1.15 }, "When behind, he loses 16% less speed on cuts and he hides the catch 15% better."),
  skill("seam_buster", "Seam Buster", ["TE"], "deep", { topSpeed: 1.03, catchContact: 1.15 }, "On deep calls, he runs 3% faster and he holds the ball through contact 15% better."),
  skill("mismatch", "Mismatch", ["TE"], "playAction", { accel: 1.09, catchGrip: 1.12 }, "After a fake, he bursts 9% quicker and he grips the ball 12% better."),
  skill("motion_man", "Quick Fuse", ["WR"], "opening", { topSpeed: 1.02, handSpeed: 1.14 }, "In the first quarter, he runs 2% faster and his hands are 14% faster."),
  skill("chop_feet", "Chop the Feet", [...OL], "always", { balance: 1.12, accel: 1.05 }, "He stays 12% more balanced and he bursts 5% quicker."),
  skill("combo_king", "Combo Block", [...OL], "always", { stuntPickup: 1.2, push: 1.06 }, "He passes off rushers 20% sooner and he pushes 6% harder."),
  skill("quiet_edge", "Quiet Edge", ["OT"], "clean", { anchor: 1.12, accel: 1.08 }, "With time to set his feet, he is 12% harder to move and he bursts 8% quicker."),
  skill("last_line", "Last Line", [...OL, "TE"], "twoMinute", { anchor: 1.16, stuntPickup: 1.18 }, "In the last two minutes of a half, he is 16% harder to move and he passes off rushers 18% sooner."),
  skill("salt_the_game", "Salt It Away", [...OL, "FB"], "leading", { push: 1.13 }, "With a lead, he pushes 13% harder."),
  skill("snow_plow", "Snow Plow", [...OL, "FB"], "badWeather", { push: 1.14, balance: 1.1 }, "In bad weather, he pushes 14% harder and he stays 10% more balanced."),
  skill("own_end_wall", "Back Against the Wall", [...OL], "backedUp", { anchor: 1.17 }, "Deep in the offense's own end, he is 17% harder to move."),
  skill("fourth_shove", "Everybody Push", [...OL, "FB", "TE"], "fourthDown", { push: 1.19 }, "On fourth down, he pushes 19% harder."),
  skill("pull_and_go", "Pull and Go", ["OG", "C"], "openField", { accel: 1.12, topSpeed: 1.03 }, "In open field, he bursts 12% quicker and he runs 3% faster."),
  skill("opening_drive", "Opening Drive", [...OL], "opening", { push: 1.1, handSpeed: 1.1 }, "In the first quarter, he pushes 10% harder and his hands are 10% faster."),
  skill("spin_doctor", "Spin Doctor", ["DE", "OLB"], "contact", { handSpeed: 1.16, balance: 1.12 }, "In contact, his hands are 16% faster and he stays 12% more balanced."),
  skill("dip_and_rip", "Dip and Rip", ["DE", "OLB"], "always", { cutLoss: 0.84, handSpeed: 1.08 }, "He loses 16% less speed on cuts and his hands are 8% faster."),
  skill("two_gapper", "Two-Gapper", ["DT", "DE"], "always", { anchor: 1.13, grip: 1.1 }, "He is 13% harder to move and he holds on 10% harder."),
  skill("interior_storm", "Interior Storm", ["DT"], "pressured", { firstStep: 1.12, push: 1.1 }, "With the rush on him, he is 12% quicker off the snap and he pushes 10% harder."),
  skill("two_minute_rush", "Pin the Ears Back", [...DL, "OLB"], "twoMinute", { firstStep: 1.16, accel: 1.05 }, "In the last two minutes of a half, he is 16% quicker off the snap and he bursts 5% quicker."),
  skill("smell_blood", "Smell Blood", [...DL, ...LB], "leading", { accel: 1.07, hitForce: 1.1 }, "With a lead, he bursts 7% quicker and he hits 10% harder."),
  skill("tone", "Set the Tone", [...DL, ...LB], "opening", { hitForce: 1.15, push: 1.06 }, "In the first quarter, he hits 15% harder and he pushes 6% harder."),
  skill("safety_blitz", "End Zone Hunter", [...DL, ...LB, "SS"], "backedUp", { firstStep: 1.15, hitForce: 1.12 }, "Deep in the offense's own end, he is 15% quicker off the snap and he hits 12% harder."),
  skill("stonewalled", "Not One Yard", [...DL, ...LB], "fourthDown", { anchor: 1.18, grip: 1.15 }, "On fourth down, he is 18% harder to move and he holds on 15% harder."),
  skill("all_weather", "All-Weather Front", [...DL, ...LB], "badWeather", { balance: 1.14, weatherLoss: 0.8 }, "In bad weather, he stays 14% more balanced and weather costs him 20% less."),
  skill("spy_glass", "Spyglass", [...LB], "onTheRun", { reaction: 0.86, accel: 1.06 }, "On the run, he reacts 14% sooner and he bursts 6% quicker."),
  skill("hook_zone", "Hook Zone", [...LB], "clean", { reaction: 0.88, catchGrip: 1.1 }, "With time to set his feet, he reacts 12% sooner and he grips the ball 10% better."),
  skill("wrap_up", "Wrap Up", [...LB, "CB", ...SAF], "openField", { grip: 1.2, balance: 1.08 }, "In open field, he holds on 20% harder and he stays 8% more balanced."),
  skill("film_rat", "Film Rat", ["CB", ...SAF], "opening", { reaction: 0.88, vision: 1.12 }, "In the first quarter, he reacts 12% sooner and he reads the field 12% better."),
  skill("trail_tech", "Trail Technique", ["CB"], "always", { topSpeed: 1.02, accel: 1.05 }, "He runs 2% faster and he bursts 5% quicker."),
  skill("press_bail", "Press and Bail", ["CB"], "deep", { handSpeed: 1.14, topSpeed: 1.02 }, "On deep calls, his hands are 14% faster and he runs 2% faster."),
  skill("centerfield", "Center Field", ["FS"], "deep", { accel: 1.09, reaction: 0.9 }, "On deep calls, he bursts 9% quicker and he reacts 10% sooner."),
  skill("box_hammer", "Box Hammer", ["SS"], "shortYardage", { hitForce: 1.18, accel: 1.08 }, "With two yards or less to go, he hits 18% harder and he bursts 8% quicker."),
  skill("prevent", "No Cheap Ones", ["CB", ...SAF], "twoMinute", { topSpeed: 1.02, reaction: 0.88 }, "In the last two minutes of a half, he runs 2% faster and he reacts 12% sooner."),
  skill("protect_lead", "Lock the Door", ["CB", ...SAF], "leading", { reaction: 0.89, catchGrip: 1.1 }, "With a lead, he reacts 11% sooner and he grips the ball 10% better."),
  skill("must_have_it", "Must Have It", ["CB", ...SAF], "trailing", { catchGrip: 1.2, hitForce: 1.1 }, "When behind, he grips the ball 20% better and he hits 10% harder."),
  skill("drip_drop", "Slick Fingers", ["CB", ...SAF], "badWeather", { catchGrip: 1.18, weatherLoss: 0.8 }, "In bad weather, he grips the ball 18% better and weather costs him 20% less."),
  skill("last_stand_db", "Turnover on Downs", ["CB", ...SAF], "fourthDown", { reaction: 0.85, grip: 1.12 }, "On fourth down, he reacts 15% sooner and he holds on 12% harder."),
  skill("walk_off", "Walk-Off", ["K"], "twoMinute", { kickAim: 0.74 }, "In the last two minutes of a half, his kicks stray 26% less."),
  skill("lead_padder", "Tack It On", ["K"], "leading", { kickAim: 0.84, kickPower: 1.03 }, "With a lead, his kicks stray 16% less and his kicks carry 3% more power."),
  skill("tie_breaker", "From Behind", ["K"], "trailing", { kickAim: 0.8 }, "When behind, his kicks stray 20% less."),
  skill("flip_the_field", "Flip the Field", ["P"], "backedUp", { kickPower: 1.1, kickAim: 0.88 }, "Deep in the offense's own end, his kicks carry 10% more power and his kicks stray 12% less."),
  skill("coffin", "Coffin Corner", ["P"], "leading", { kickAim: 0.76 }, "With a lead, his kicks stray 24% less."),
  skill("warm_leg", "Warm Leg", ["K", "P"], "opening", { kickPower: 1.06, kickAim: 0.9 }, "In the first quarter, his kicks carry 6% more power and his kicks stray 10% less."),
  skill("clean_op", "Clean Operation", ["K", "P", "LS"], "clean", { balance: 1.1, fatigue: 0.86 }, "With time to set his feet, he stays 10% more balanced and he tires 14% more slowly."),
  skill("cold_blood_snap", "Cold-Blooded Snap", ["LS"], "twoMinute", { catchTiming: 0.78 }, "In the last two minutes of a half, his hands arrive with 22% less error."),
  skill("deep_snap", "Deep End Snap", ["LS"], "backedUp", { catchTiming: 0.8, anchor: 1.12 }, "Deep in the offense's own end, his hands arrive with 20% less error and he is 12% harder to move."),
  skill("gunner_ls", "Second Gunner", ["LS"], "fourthDown", { topSpeed: 1.03, grip: 1.18 }, "On fourth down, he runs 3% faster and he holds on 18% harder."),
  ...MORE,
];

type Stat = NonNullable<Ability["earn"]>["stat"];
const takeover = (id: string, name: string, pos: Pos[], when: Ability["when"], effects: Ability["effects"], text: string, earn: [Stat, number, string], lose: Array<[Stat, number, string]>): Ability => ({
  id, name, tier: "takeover", pos, when, effects, text,
  earn: { stat: earn[0], count: earn[1], text: earn[2] },
  lose: lose.map(([stat, count, t]) => ({ stat, count, text: t })),
});

const TAKEOVERS: Ability[] = [
  takeover("deep_sight", "Deep Sight", ["QB"], "deep", { aimDeep: 0.7 }, "His deep throws miss by 30% less.",
    ["deepCompletion", 2, "Complete 2 passes of 20 yards or more."], [["sacked", 2, "He is sacked 2 times."], ["interceptionThrown", 1, "He throws 1 interception."]]),
  takeover("runaway", "Runaway", ["RB", "FB"], "always", { accel: 1.1, balance: 1.15 }, "He bursts 10% quicker and stays 15% more balanced.",
    ["run10", 2, "Break 2 runs of 10 yards or more."], [["stuffed", 3, "He is stuffed 3 times."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("unguardable", "Loose Cannon Hands", ["WR", "TE"], "always", { cutLoss: 0.75, catchGrip: 1.15 }, "He loses 25% less on cuts and grips the ball 15% better.",
    ["catch15", 3, "Make 3 catches of 15 yards or more."], [["drop", 2, "He drops 2 passes."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("brick_house", "Brick House", OL, "always", { anchor: 1.25, handSpeed: 1.1 }, "He is 25% harder to move and 10% faster with his hands.",
    ["pancake", 2, "Knock 2 defenders flat."], [["sackAllowed", 1, "He gives up 1 sack."]]),
  takeover("jailbreak", "Jailbreak", [...DL, "OLB"], "always", { firstStep: 1.2, handSpeed: 1.2 }, "He is 20% quicker off the snap and with his hands.",
    ["sack", 2, "Record 2 sacks."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("heat_seeker", "Heat Seeker", ["MLB", "OLB", "SS", "FS"], "always", { topSpeed: 1.04, hitForce: 1.2 }, "His top speed rises 4% and he hits 20% harder.",
    ["tackleForLoss", 2, "Make 2 tackles for loss."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("lights_out", "Lights Out", ["CB", "FS"], "always", { reaction: 0.75, catchGrip: 1.15 }, "He reacts 25% sooner and grips the ball 15% better.",
    ["passBreakup", 2, "Break up 2 passes."], [["catchAllowed", 3, "He gives up 3 catches."]]),
  takeover("surgeon", "Surgeon", ["QB"], "always", { aimShort: 0.75, aimMedium: 0.8 }, "Short throws miss by 25% less and medium ones by 20% less.",
    ["completionStreak", 8, "Complete 8 passes."], [["interceptionThrown", 1, "He throws 1 interception."], ["sacked", 2, "He is sacked 2 times."]]),
  takeover("wrecking_ball", "Wrecking Ball", ["RB", "FB"], "always", { push: 1.2, balance: 1.15 }, "He pushes 20% harder and stays 15% more balanced.",
    ["brokenTackle", 3, "Break a tackle on 3 plays."], [["stuffed", 3, "He is stuffed 3 times."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("motor", "Motor", [...DL, "OLB"], "always", { firstStep: 1.15, accel: 1.1 }, "He is 15% quicker off the snap and closes 10% quicker.",
    ["pressure", 3, "Pressure the quarterback 3 times."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("above_the_rim", "Above the Rim", ["WR", "TE"], "always", { catchContact: 1.25, accel: 1.06 }, "He holds the ball through contact 25% better and bursts 6% quicker.",
    ["catch15", 2, "Make 2 catches of 15 yards or more."], [["drop", 1, "He drops 1 pass."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("houdini", "Houdini", ["QB"], "onTheRun", { aimMoving: 0.72, accel: 1.12 }, "On the run, he misses by 28% less and bursts 12% quicker.",
    ["run10", 1, "Scramble for 10 yards or more."], [["sacked", 2, "He is sacked 2 times."], ["interceptionThrown", 1, "He throws 1 interception."]]),
  takeover("ice_age", "Ice Age", ["QB"], "pressured", { aimPressure: 0.7, release: 0.86 }, "The rush adds 30% less error and the ball is out 14% sooner.",
    ["completionStreak", 6, "Complete 6 passes."], [["interceptionThrown", 1, "He throws 1 interception."], ["sacked", 2, "He is sacked 2 times."]]),
  takeover("daylight", "Daylight", ["RB"], "always", { vision: 1.2, cutLoss: 0.76 }, "He sees lanes 20% better and loses 24% less speed on cuts.",
    ["run10", 2, "Break 2 runs of 10 yards or more."], [["stuffed", 3, "He is stuffed 3 times."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("vault", "The Vault", ["RB", "FB"], "always", { ballSecurity: 1.38, catchContact: 1.2 }, "It takes a hit 38% harder to free the ball, and he holds catches 20% better.",
    ["brokenTackle", 2, "Break a tackle on 2 plays."], [["stuffed", 3, "He is stuffed 3 times."], ["drop", 1, "He drops 1 pass."]]),
  takeover("bulldozer", "Bulldozer", ["FB", "TE"], "always", { push: 1.22, handSpeed: 1.15 }, "He blocks with 22% more push and 15% faster hands.",
    ["leadRun", 2, "Block on 2 runs of 10 yards or more."], [["stuffed", 3, "His side is stuffed 3 times."]]),
  takeover("chain_gang", "Chain Gang", ["WR", "TE"], "always", { catchGrip: 1.2, push: 1.1 }, "He grips the ball 20% better and pushes 10% harder after the catch.",
    ["catch15", 2, "Make 2 catches of 15 yards or more."], [["drop", 2, "He drops 2 passes."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("burner", "Burner", ["WR"], "always", { topSpeed: 1.05, hideCatch: 1.25 }, "His top speed rises 5% and he hides the catch 25% better.",
    ["catch15", 2, "Make 2 catches of 15 yards or more."], [["drop", 1, "He drops 1 pass."]]),
  takeover("avalanche", "Avalanche", OL, "always", { push: 1.25, accel: 1.1 }, "He pushes 25% harder and gets there 10% quicker.",
    ["leadRun", 2, "Block on 2 runs of 10 yards or more."], [["sackAllowed", 1, "He gives up 1 sack."]]),
  takeover("clean_sheet", "Clean Sheet", OL, "always", { stuntPickup: 1.35, anchor: 1.18 }, "He passes off rushers 35% sooner and is 18% harder to move.",
    ["cleanPocket", 8, "Keep the pocket clean on 8 passes."], [["sackAllowed", 1, "He gives up 1 sack."]]),
  takeover("tone_setter", "Tone Setter", OL, "always", { balance: 1.2, handSpeed: 1.18 }, "He keeps his balance 20% better and his hands are 18% faster.",
    ["pancake", 1, "Knock a defender flat."], [["sackAllowed", 1, "He gives up 1 sack."]]),
  takeover("game_wrecker", "Game Wrecker", DL, "always", { push: 1.22, grip: 1.2 }, "He pushes 22% harder and holds on 20% harder.",
    ["tackleForLoss", 2, "Make 2 tackles for loss."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("immovable", "Immovable", [...DL, "MLB"], "always", { anchor: 1.28, grip: 1.12 }, "He is 28% harder to move and holds on 12% harder.",
    ["runStop", 3, "Stop 3 runs for 3 yards or less."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("radar", "Radar", [...LB, "SS"], "always", { reaction: 0.77, biteOnFakes: 0.7 }, "He reacts 23% sooner and bites on fakes 30% less.",
    ["runStop", 3, "Stop 3 runs for 3 yards or less."], [["catchAllowed", 3, "He gives up 3 catches."]]),
  takeover("enforcer", "Enforcer", ["MLB", "SS"], "always", { hitForce: 1.28, grip: 1.15 }, "He hits 28% harder and holds on 15% harder.",
    ["tackleForLoss", 1, "Make a tackle for loss."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("pickpocket", "Pickpocket", ["CB", ...SAF], "always", { catchGrip: 1.3, hitForce: 1.12 }, "He grips the ball 30% better and hits 12% harder.",
    ["passBreakup", 1, "Break up a pass."], [["catchAllowed", 2, "He gives up 2 catches."]]),
  takeover("blanket", "Blanket", ["CB", "FS"], "always", { topSpeed: 1.04, accel: 1.12 }, "He runs 4% faster and closes 12% quicker.",
    ["coverStop", 3, "Win 3 passes thrown his way."], [["catchAllowed", 2, "He gives up 2 catches."]]),
  takeover("storm_front", "Storm Front", ["CB"], "always", { accel: 1.1, hitForce: 1.22 }, "He closes 10% quicker and hits 22% harder.",
    ["runStop", 1, "Stop a run for 3 yards or less."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("money_leg", "Money Leg", ["K", "P"], "always", { kickAim: 0.7 }, "His kicks stray 30% less.",
    ["goodKick", 3, "Hit 3 good kicks."], [["badKick", 1, "He misses 1 kick."]]),
  takeover("cannon", "The Cannon", ["K", "P"], "always", { kickPower: 1.13 }, "His kicks carry 13% more power.",
    ["goodKick", 2, "Hit 2 good kicks."], [["badKick", 1, "He misses 1 kick."]]),
  takeover("groove", "In the Groove", ["K", "P"], "always", { kickAim: 0.82, kickPower: 1.06 }, "His kicks stray 18% less and carry 6% more power.",
    ["goodKick", 2, "Hit 2 good kicks."], [["badKick", 2, "He misses 2 kicks."]]),
  takeover("storm_king", "Storm King", ["K", "P", "LS"], "always", { weatherLoss: 0.7, fatigue: 0.7 }, "Weather costs him 30% less and he tires 30% more slowly.",
    ["goodKick", 2, "Be part of 2 good kicks."], [["badKick", 1, "One of them goes wrong."]]),
  takeover("bullseye", "Bullseye", ["LS"], "always", { catchTiming: 0.72 }, "His snaps arrive with 28% less error.",
    ["goodKick", 3, "Snap 3 good kicks."], [["badKick", 1, "One of them goes wrong."]]),
  takeover("bank_vault", "Bank Vault", ["LS"], "always", { anchor: 1.3, push: 1.15 }, "He is 30% harder to move and pushes 15% harder.",
    ["goodKick", 2, "Snap 2 good kicks."], [["badKick", 1, "One of them goes wrong."]]),
  takeover("first_responder", "First Responder", ["LS"], "always", { accel: 1.14, grip: 1.25 }, "Covering a kick, he bursts 14% quicker and holds on 25% harder.",
    ["goodKick", 2, "Snap 2 good kicks."], [["badKick", 1, "One of them goes wrong."]]),
  takeover("field_marshal", "Field Marshal", ["QB"], "always", { vision: 1.25, aimMedium: 0.84 }, "He reads the field 25% better and medium throws miss by 16% less.",
    ["completionStreak", 7, "Complete 7 passes."], [["interceptionThrown", 1, "He throws 1 interception."], ["sacked", 3, "He is sacked 3 times."]]),
  takeover("stampede", "Stampede", ["RB", "FB"], "always", { topSpeed: 1.03, push: 1.18 }, "He runs 3% faster and he pushes 18% harder.",
    ["brokenTackle", 2, "Break a tackle on 2 plays."], [["stuffed", 3, "He is stuffed 3 times."], ["fumble", 1, "He fumbles 1 time."]]),
  takeover("velcro", "Velcro", ["WR", "TE"], "always", { catchGrip: 1.28, catchTiming: 0.8 }, "He grips the ball 28% better and his hands arrive with 20% less error.",
    ["catch15", 3, "Make 3 catches of 15 yards or more."], [["drop", 1, "He drops 1 pass."]]),
  takeover("road_crew", "Road Crew", ["OT", "OG", "C"], "always", { push: 1.18, balance: 1.15, stuntPickup: 1.2 }, "He pushes 18% harder, he stays 15% more balanced and he passes off rushers 20% sooner.",
    ["leadRun", 1, "Block on a run of 10 yards or more."], [["sackAllowed", 1, "He gives up 1 sack."]]),
  takeover("meltdown", "Meltdown", ["DE", "DT", "OLB"], "always", { accel: 1.12, push: 1.18 }, "He bursts 12% quicker and he pushes 18% harder.",
    ["pressure", 2, "Pressure the quarterback 2 times."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("hurricane", "Hurricane", ["OLB", "MLB"], "always", { accel: 1.12, hitForce: 1.18 }, "He bursts 12% quicker and he hits 18% harder.",
    ["runStop", 2, "Stop 2 runs for 3 yards or less."], [["missedTackle", 2, "He misses 2 tackles."]]),
  takeover("shutdown", "Closed for Business", ["CB", "FS", "SS"], "always", { reaction: 0.78, accel: 1.08 }, "He reacts 22% sooner and he bursts 8% quicker.",
    ["coverStop", 2, "Win 2 passes thrown his way."], [["catchAllowed", 2, "He gives up 2 catches."]]),
  takeover("zeroed_in", "Zeroed In", ["K", "P"], "always", { kickAim: 0.72, balance: 1.1 }, "His kicks stray 28% less and he stays 10% more balanced.",
    ["goodKick", 2, "Hit 2 good kicks."], [["badKick", 1, "He misses 1 kick."]]),
  takeover("assembly_line", "Assembly Line", ["LS"], "always", { catchTiming: 0.76, fatigue: 0.75 }, "His hands arrive with 24% less error and he tires 25% more slowly.",
    ["goodKick", 2, "Snap 2 good kicks."], [["badKick", 1, "One of them goes wrong."]]),
  takeover("last_word", "The Last Word", ["SS", "FS", "MLB"], "always", { hitForce: 1.22, reaction: 0.84 }, "He hits 22% harder and he reacts 16% sooner.",
    ["passBreakup", 1, "Break up a pass."], [["missedTackle", 2, "He misses 2 tackles."]]),
];

export const ABILITY_LIST: Ability[] = [...TRAITS, ...ABILITIES, ...TAKEOVERS];
export const ABILITY_BY_ID: ReadonlyMap<string, Ability> = new Map(ABILITY_LIST.map((a) => [a.id, a]));
/** The same thing, done better: `needle:2` is half as strong again as `needle`, and `needle:3` twice as strong. Made when first asked for. */
const better = new Map<string, Ability>();
export const LEVELS = [1, 1.5, 2] as const;
/** Bronze is the plain one. Silver, gold and platinum do the same thing by this much more. */
export const METAL_POWER = [1, 1.3, 1.65, 2.1] as const;
function metal(id: string): Ability | undefined {
  const made = better.get(id);
  if (made) return made;
  const [own, level] = id.split("@"), a = ABILITY_BY_ID.get(own), k = METAL_POWER[Number(level) - 1];
  if (!a || !k || a.tier !== "ability") return undefined;
  const out: Ability = { ...a, id, effects: Object.fromEntries(Object.entries(a.effects).map(([e, v]) => [e, 1 + (v! - 1) * k])), text: a.text.replace(/(\d+)%/g, (_x, d: string) => `${Math.round(Number(d) * k)}%`) };
  better.set(id, out);
  return out;
}
export const abilityOf = (id: string): Ability | undefined => {
  const plain = ABILITY_BY_ID.get(id);
  if (plain) return plain;
  if (id.includes("@")) return metal(id);
  if (!id.includes(":")) return undefined;
  const made = better.get(id);
  if (made) return made;
  const [own, level] = id.split(":"), a = ABILITY_BY_ID.get(own), k = LEVELS[Number(level) - 1];
  if (!a || !k || a.tier === "takeover") return undefined;
  const out: Ability = { ...a, id, name: `${a.name} ${"I".repeat(Number(level))}`, effects: Object.fromEntries(Object.entries(a.effects).map(([e, v]) => [e, 1 + (v! - 1) * k])), text: a.text.replace(/(\d+)%/g, (_x, d: string) => `${Math.round(Number(d) * k)}%`) };
  better.set(id, out);
  return out;
};

/** The trait that fits this position and archetype; any trait for the position if the archetype is unknown. */
export function traitFor(pos: Pos, archetype: string): Ability {
  return TRAITS.find((t) => t.pos.includes(pos) && t.archetypes!.includes(archetype)) ?? TRAITS.find((t) => t.pos.includes(pos))!;
}

export const abilitiesFor = (pos: Pos, tier: "ability" | "takeover"): Ability[] => (tier === "ability" ? ABILITIES : TAKEOVERS).filter((a) => a.pos.includes(pos));

/** Most abilities (not counting the trait or takeover) a player of each development level can hold. */
export const ABILITY_SLOTS: Record<DevTrait, number> = { Normal: 1, Star: 2, Superstar: 3 };

/** The next ability this player could learn, picked in an order fixed by his id. */
export function nextAbility(p: { id: number; pos: Pos; attrs?: Attrs }, have: readonly string[]): Ability | null {
  const had = new Set(have.map(plainId)), open = suited(abilitiesFor(p.pos, "ability").filter((a) => !had.has(a.id)), p.attrs);
  // One of the eight that suit him best, so that two men with the same strengths are still two men.
  return open.length ? open[hashSeed("ability", p.id, have.length) % (p.attrs ? Math.min(8, open.length) : open.length)] : null;
}

export function takeoverFor(p: { id: number; pos: Pos; attrs?: Attrs }): Ability | null {
  if (p.attrs) return ABILITY_BY_ID.get(styleOf({ pos: p.pos, attrs: p.attrs }).takeover) ?? null;
  const list = abilitiesFor(p.pos, "takeover");
  return list.length ? list[hashSeed("takeover", p.id) % list.length] : null;
}

/** What a player has when he enters the league: everyone a trait, Stars one ability, Superstars two and a takeover. */
export function startingAbilities(p: { id: number; pos: Pos; archetype: string; dev: DevTrait; attrs?: Attrs }): string[] {
  const out = [traitFor(p.pos, p.archetype).id];
  const n = p.dev === "Superstar" ? 2 : p.dev === "Star" ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const a = nextAbility(p, out);
    if (a) out.push(a.id);
  }
  const t = p.dev === "Superstar" ? takeoverFor(p) : null;
  if (t) out.push(t.id);
  return out;
}
