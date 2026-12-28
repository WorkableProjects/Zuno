/**
 * The head coaches of the league as people know them from the sideline: hair, beard, build, what is on their heads and what they wear.
 * By name, so a man takes his looks with him to his next job. What is not said here is made up from his name like anybody else's.
 */
import type { CoachLook } from "../gmCoachLook";

type Known = Partial<CoachLook>;
const L = (age: number, heightIn: number, build: number, skin: number, hair: CoachLook["hair"], hairColor: number, beard: CoachLook["beard"], hat: CoachLook["hat"], top: CoachLook["top"], more: Known = {}): Known =>
  ({ age, heightIn, build, skin, hair, hairColor, beard, hat, top, topColor: "first", hatColor: "first", legs: "black", shoes: "trainers", glasses: "none", headset: true, card: true, watch: true, whistle: false, wristR: "none", manner: "calm", face: 2, jaw: 2, nose: 2, ...more });
const LOOKS: Record<string, Known> = {
  "Joe Brady": L(0, 72, 2, 1, "short", 2, "stubble", "cap", "quarterzip", { watchKind: "smart" }),
  "Jeff Hafley": L(1, 71, 2, 1, "bald", 1, "stubble", "cap", "hoodie", { watchKind: "sport" }),
  "Mike Vrabel": L(2, 76, 4, 1, "short", 6, "stubble", "none", "hoodie", { jaw: 4, face: 3, manner: "stern", topColor: "navy", watchKind: "sport", card: false }),
  "Aaron Glenn": L(2, 69, 2, 6, "bald", 0, "goatee", "cap", "hoodie", { manner: "loud", topColor: "black", watchKind: "smart", card: false }),
  "Jesse Minter": L(1, 72, 2, 1, "short", 1, "stubble", "cap", "quarterzip", { hatColor: "black", topColor: "black", watchKind: "smart" }),
  "Zac Taylor": L(1, 74, 1, 0, "short", 3, "none", "cap", "quarterzip", { hatColor: "black", topColor: "black", face: 1, watchKind: "smart" }),
  "Todd Monken": L(3, 73, 2, 1, "short", 6, "stubble", "cap", "polo", { manner: "loud", watchKind: "sport" }),
  "Mike McCarthy": L(3, 74, 4, 1, "short", 6, "none", "cap", "jacket", { face: 4, jaw: 1, nose: 3, hatColor: "black", topColor: "black", watchKind: "steel" }),
  "DeMeco Ryans": L(1, 73, 3, 6, "short", 0, "full", "none", "quarterzip", { jaw: 3, topColor: "navy", watchKind: "smart" }),
  "Shane Steichen": L(1, 73, 1, 1, "short", 2, "stubble", "visor", "quarterzip", { hatColor: "white", watchKind: "smart" }),
  "Liam Coen": L(1, 72, 2, 1, "short", 2, "full", "cap", "quarterzip", { hatColor: "black", topColor: "black", watchKind: "smart" }),
  "Robert Saleh": L(1, 76, 3, 2, "bald", 0, "full", "none", "hoodie", { jaw: 3, nose: 3, manner: "loud", topColor: "navy", watchKind: "sport", card: false }),
  "Sean Payton": L(3, 71, 2, 1, "side", 6, "none", "visor", "quarterzip", { jaw: 3, nose: 3, hatColor: "white", watchKind: "steel" }),
  "Andy Reid": L(3, 75, 4, 1, "short", 7, "mustache", "cap", "jacket", { face: 4, jaw: 1, nose: 3, glasses: "square", hatColor: "first", watchKind: "classic" }),
  "Klint Kubiak": L(0, 72, 2, 1, "short", 2, "stubble", "cap", "quarterzip", { hatColor: "black", topColor: "black", watchKind: "smart" }),
  "Jim Harbaugh": L(3, 75, 3, 1, "short", 6, "none", "cap", "quarterzip", { jaw: 3, legs: "khaki", shoes: "white", whistle: true, manner: "loud", topColor: "navy", hatColor: "navy", watchKind: "classic", card: false }),
  "Brian Schottenheimer": L(2, 73, 2, 1, "swept", 6, "none", "visor", "quarterzip", { hatColor: "white", topColor: "navy", watchKind: "steel" }),
  "John Harbaugh": L(3, 73, 2, 1, "short", 6, "none", "cap", "quarterzip", { jaw: 3, hatColor: "first", topColor: "first", watchKind: "sport", card: false }),
  "Nick Sirianni": L(1, 73, 2, 1, "short", 1, "full", "visor", "hoodie", { manner: "loud", hatColor: "black", topColor: "first", watchKind: "smart" }),
  "Dan Quinn": L(2, 72, 3, 1, "bald", 6, "goatee", "cap", "hoodie", { hatColor: "black", topColor: "black", wristR: "rubber", watchKind: "sport", card: false }),
  "Ben Johnson": L(1, 74, 1, 1, "short", 2, "full", "cap", "quarterzip", { manner: "stern", topColor: "navy", hatColor: "navy", watchKind: "smart" }),
  "Dan Campbell": L(2, 77, 4, 1, "swept", 2, "goatee", "none", "hoodie", { jaw: 4, face: 3, manner: "loud", topColor: "black", watchKind: "sport", card: false }),
  "Matt LaFleur": L(1, 74, 1, 1, "swept", 1, "stubble", "none", "quarterzip", { jaw: 3, watchKind: "steel" }),
  "Kevin O'Connell": L(1, 77, 2, 1, "swept", 2, "stubble", "none", "quarterzip", { jaw: 3, topColor: "black", watchKind: "smart" }),
  "Kevin Stefanski": L(1, 74, 1, 1, "side", 1, "stubble", "cap", "quarterzip", { jaw: 3, hatColor: "black", topColor: "black", watchKind: "smart" }),
  "Dave Canales": L(1, 71, 2, 3, "short", 0, "full", "cap", "hoodie", { manner: "joker", topColor: "black", hatColor: "black", wristR: "beads", watchKind: "smart" }),
  "Kellen Moore": L(0, 72, 1, 1, "short", 2, "none", "none", "quarterzip", { face: 1, topColor: "black", watchKind: "smart" }),
  "Todd Bowles": L(3, 74, 2, 6, "bald", 6, "mustache", "cap", "quarterzip", { manner: "stern", topColor: "gray", watchKind: "steel" }),
  "Mike LaFleur": L(0, 74, 1, 1, "swept", 1, "stubble", "cap", "quarterzip", { topColor: "black", hatColor: "black", watchKind: "smart" }),
  "Sean McVay": L(1, 70, 2, 1, "swept", 3, "stubble", "none", "quarterzip", { jaw: 3, topColor: "navy", manner: "loud", watchKind: "steel" }),
  "Kyle Shanahan": L(1, 75, 1, 1, "short", 2, "stubble", "cap", "hoodie", { hatColor: "white", topColor: "black", manner: "stern", watchKind: "smart" }),
  "Mike Macdonald": L(0, 72, 2, 1, "short", 1, "full", "cap", "quarterzip", { topColor: "navy", hatColor: "navy", watchKind: "smart" }),
};
export const realLook = (name: string | undefined): Known | null => (name ? LOOKS[name] ?? null : null);
export const KNOWN_COACHES = Object.keys(LOOKS);
