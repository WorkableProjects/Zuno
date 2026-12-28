/** The control sheets, exactly as Madden lays them out. The controls screen draws them, the hints read them, and tests hold the game to them. */
import type { Btn } from "./pad";

export type Key = Btn | "ls" | "rs" | "ls-lr" | "ls-down" | "rs-up" | "rs-down" | "rs-lr" | "rs-roll" | "rs-high" | "rs-low";
export interface Row { keys: Key[]; text: string; note?: "tap" | "hold" | "double" | "flick"; /** More things on the same button. */ more?: string[] }
export type SheetId = "ballcarrier" | "passing" | "preoff" | "predef" | "air" | "engaged" | "pursuit" | "coverage" | "blocking" | "receiver" | "kicking";
export interface Sheet { id: SheetId; name: string; rows: Row[] }
const r = (text: string, ...keys: Key[]): Row => ({ keys, text });
const n = (note: Row["note"], text: string, ...keys: Key[]): Row => ({ keys, text, note });

export const SHEETS: Sheet[] = [
  { id: "ballcarrier", name: "Ballcarrier", rows: [
    r("Celebration", "cross", "r2", "l2"), r("Effort reach", "l2", "rs-up"), r("Pitch", "l1"), r("Sprint", "r2"), r("Protect ball", "r1"), { keys: ["triangle"], text: "Hurdle", more: ["Higher and harder, hold"] },
    { keys: ["square"], text: "Slide (QB), tap", more: ["Give up (others), tap twice", "Dive, hold", "Longer and harder, hold longer"] }, r("Spin", "circle"), r("Stiff arm", "cross"), r("Truck", "rs-up"), r("Dead leg", "rs-down"), r("Juke", "rs-lr"), r("Spin", "rs-roll"),
  ] },
  { id: "passing", name: "Passing", rows: [
    r("Free form (placement)", "l2"), { keys: ["l1"], text: "Tight end, tap", more: ["High pass, hold and press another receiver"] }, { keys: ["cross"], text: "Any receiver: let go in the gold", more: ["First gold: lob", "Second: touch pass", "Third: bullet"] }, n("double", "Pump fake", "square", "triangle", "cross", "circle", "r1"), r("Scramble", "ls", "r2"),
    r("Running back", "r1"), r("Inside left receiver", "triangle"), r("Far left receiver", "square"), r("Far right receiver", "circle"), r("Inside right receiver", "cross"), n("flick", "Playmaker", "rs"), r("Throw ball away", "r3"),
  ] },
  { id: "preoff", name: "Preplay offense", rows: [
    r("Pass protection", "l2"), r("Custom adjustments", "l1"), r("Call timeout", "touch"), r("Camera zoom in", "up"), r("Coach vision", "left"), r("Camera zoom out", "down"), r("Preplay subs", "right"), n("hold", "Motion player", "ls-lr"), n("double", "Player lock", "l3"),
    r("Show play art", "r2"), r("Fake hut", "r1"), r("Hot route", "triangle"), r("Audible", "square"), r("Switch player", "circle"), r("Snap ball", "cross"), r("Pre-play menu", "r3"), r("Quiet crowd", "rs-down"),
  ] },
  { id: "predef", name: "Preplay defense", rows: [
    r("Global coverage", "l2"), r("Custom adjustments", "l1"), r("Camera zoom in", "up"), r("Coach vision", "left"), r("Preplay subs", "right"), r("Camera zoom out", "down"), n("double", "Player lock", "l3"), r("Call timeout", "touch"),
    r("Show play art", "r2"), r("Defensive keys", "r1"), r("Coverage audible", "triangle"), r("Audible", "square"), r("Switch player", "circle"), r("Defensive hot route", "cross"), r("Pre-play menu", "r3"), r("Line shift, linebacker shift", "rs-lr"),
  ] },
  { id: "air", name: "Ball in air", rows: [
    r("Strafe", "l2"), { keys: ["l1"], text: "Defense: defensive assist", more: ["Offense: spectacular catch"] }, r("Sprint", "r2"), { keys: ["triangle"], text: "Offense: aggressive catch", more: ["Defense: ball hawk"] },
    { keys: ["square"], text: "Offense: run after catch", more: ["Defense: swat"] }, r("Switch player", "circle"), { keys: ["cross"], text: "Offense: possession catch", more: ["Defense: play receiver"] },
  ] },
  { id: "engaged", name: "Defensive engaged", rows: [
    r("Player movement", "ls"), r("Block steer, effort", "r2"), r("Swat", "triangle"), r("Switch player", "cross"), r("Disengage", "circle"), r("Bull rush", "rs-up"), r("Club", "rs-high"), r("Rip", "rs-lr"), r("Spin", "rs-roll"), r("Swim", "rs-low"), r("Long arm", "rs-down"),
  ] },
  { id: "pursuit", name: "Defensive pursuit", rows: [
    r("Strafe", "l2"), r("Defensive assist", "l1"), r("Sprint", "r2"), r("Strip ball", "r1"), r("Dive tackle", "square"), r("Switch player", "circle"), r("Breakdown tackle", "cross"), r("Hit stick", "rs-up"), r("Cut stick", "rs-down"), n("flick", "Blow-up blocker", "rs"),
  ] },
  { id: "coverage", name: "Defensive coverage", rows: [
    r("Strafe", "l2"), r("Defensive assist", "l1"), r("Player movement", "ls"), r("Takeoff stance (toward the line)", "ls-down"), r("Break up the pass, attempt interception", "triangle"), r("Switch player", "circle"), r("Press, chuck receiver", "cross", "ls"),
  ] },
  { id: "blocking", name: "Blocking", rows: [
    r("Player movement, block on collision", "ls"), r("Block steer, effort", "r2"), r("Switch player", "circle"), r("Aggressive impact block", "rs-up"), r("Aggressive cut block", "rs-down"),
  ] },
  { id: "receiver", name: "Player locked receiver", rows: [
    r("Foot fire release", "l2"), r("Take off (before the snap, toward the line)", "ls"), n("double", "Player lock", "l3"), r("Route running, move player", "ls"), r("Just-go release", "r2"), r("Conservative change-up release", "cross"), r("Hop step release", "rs"),
  ] },
];
SHEETS.push({ id: "kicking", name: "Kicking and punting", rows: [
  r("Aim, and how far or how high", "ls"), r("Where the foot meets the ball", "rs"), n("hold", "Press in the green, let go at the power you want", "cross"), r("Start over", "circle"), r("Spin, or the kind of onside kick", "l1", "r1"), r("Next ready-made kick (corners, sky, squib, pooch)", "triangle"), r("Punt: run left or right first", "square"), r("Aim slowly", "l2"),
] });
export const sheetOf = (id: SheetId): Sheet => SHEETS.find((s) => s.id === id)!;
/** Every button a pass can go to. Who has which is worked out from where they line up. */
export const TARGETS: Btn[] = ["square", "triangle", "cross", "circle", "l1", "r1"];
