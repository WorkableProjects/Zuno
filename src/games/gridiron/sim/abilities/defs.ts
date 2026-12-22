/**
 * Every ability in the game, and which ones a new player starts with. Traits are always on and small. Abilities are
 * stronger but only work in their situation. Takeovers have to be earned during a game and can be broken.
 * The percentages in each sentence are the multipliers below: "8% faster" is 1.08, and for numbers where lower is
 * better (errors, delays, losses) "8% less" is 0.92.
 */
import { hashSeed } from "../../gmRandom";
import type { DevTrait, Pos } from "../../gmTypes";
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
  skill("second_wind", "Second Wind", ["RB"], "contact", { balanceRecover: 1.3 }, "After a hit, his balance comes back 30% faster."),
  skill("crease_finder", "Crease Finder", ["RB"], "openField", { vision: 1.15, accel: 1.06 }, "In open field, he sees lanes 15% better and bursts 6% quicker."),
  skill("late_hands", "Late Hands", ["WR", "TE"], "always", { hideCatch: 1.3 }, "He hides the catch 30% better, so defenders react later."),
  skill("snap_break", "Snap Break", ["WR"], "always", { cutLoss: 0.8 }, "He loses 20% less speed on sharp cuts."),
  skill("sky_reach", "Sky Reach", ["WR", "TE"], "deep", { catchGrip: 1.18, catchTiming: 0.88 }, "On deep balls, he grips 18% better with 12% less timing error."),
  skill("traffic_grip", "Traffic Grip", ["TE", "WR"], "contact", { catchContact: 1.25, grip: 1.1 }, "Through contact, he keeps the ball 25% better and grips 10% harder."),
  skill("anchor", "Anchor", OL, "contact", { anchor: 1.2 }, "Once set, he is 20% harder to push back."),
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
  takeover("runaway", "Runaway", ["RB"], "always", { accel: 1.1, balance: 1.15 }, "He bursts 10% quicker and stays 15% more balanced.",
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
];

export const ABILITY_LIST: Ability[] = [...TRAITS, ...ABILITIES, ...TAKEOVERS];
export const ABILITY_BY_ID: ReadonlyMap<string, Ability> = new Map(ABILITY_LIST.map((a) => [a.id, a]));
export const abilityOf = (id: string): Ability | undefined => ABILITY_BY_ID.get(id);

/** The trait that fits this position and archetype; any trait for the position if the archetype is unknown. */
export function traitFor(pos: Pos, archetype: string): Ability {
  return TRAITS.find((t) => t.pos.includes(pos) && t.archetypes!.includes(archetype)) ?? TRAITS.find((t) => t.pos.includes(pos))!;
}

export const abilitiesFor = (pos: Pos, tier: "ability" | "takeover"): Ability[] => (tier === "ability" ? ABILITIES : TAKEOVERS).filter((a) => a.pos.includes(pos));

/** Most abilities (not counting the trait or takeover) a player of each development level can hold. */
export const ABILITY_SLOTS: Record<DevTrait, number> = { Normal: 1, Star: 2, Superstar: 3 };

/** The next ability this player could learn, picked in an order fixed by his id. */
export function nextAbility(p: { id: number; pos: Pos }, have: readonly string[]): Ability | null {
  const open = abilitiesFor(p.pos, "ability").filter((a) => !have.includes(a.id));
  return open.length ? open[hashSeed("ability", p.id, have.length) % open.length] : null;
}

export function takeoverFor(p: { id: number; pos: Pos }): Ability | null {
  const list = abilitiesFor(p.pos, "takeover");
  return list.length ? list[hashSeed("takeover", p.id) % list.length] : null;
}

/** What a player has when he enters the league: everyone a trait, Stars one ability, Superstars two and a takeover. */
export function startingAbilities(p: { id: number; pos: Pos; archetype: string; dev: DevTrait }): string[] {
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
