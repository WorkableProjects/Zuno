/**
 * The head coaches of the league as people know them from the sideline: hair, beard, build, what is on their heads and what they wear.
 * By name, so a man takes his looks with him to his next job. What is not said here is made up from his name like anybody else's.
 * Where it comes from: hats, clothes and extras marked "reported" are from articles about what he wears; "sold as his" is what
 * shops sell as his sideline gear, which is weaker; the rest, faces and hair among it, is a first drawing from memory.
 */
import type { CoachLook } from "../gmCoachLook";

type Known = Partial<CoachLook>;
const L = (age: number, heightIn: number, build: number, skin: number, hair: CoachLook["hair"], hairColor: number, beard: CoachLook["beard"], hat: CoachLook["hat"], top: CoachLook["top"], more: Known = {}): Known =>
  ({ age, heightIn, build, skin, hair, hairColor, beard, hat, top, topColor: "first", hatColor: "first", legs: "black", shoes: "trainers", glasses: "none", headset: true, card: true, watch: true, whistle: false, wristR: "none", manner: "calm", face: 2, jaw: 2, nose: 2, ...more });
const LOOKS: Record<string, Known> = {
  "Joe Brady": L(0, 72, 2, 1, "short", 2, "stubble", "cap", "quarterzip", { watchKind: "smart", whistle: false }), // reported: shorts and a T-shirt on the field before a cold game
  "Jeff Hafley": L(1, 71, 2, 1, "bald", 1, "stubble", "cap", "hoodie", { watchKind: "sport", topColor: "gray" }), // sold as his: a gray pullover hoodie
  "Mike Vrabel": L(2, 76, 4, 1, "short", 6, "stubble", "none", "vest", { jaw: 4, face: 3, manner: "stern", topColor: "navy", watchKind: "sport", card: false, under: "hoodie", underColor: "gray", shoulders: 4, neck: 4 }), // sold as his: a navy vest over a hoodie
  "Aaron Glenn": L(2, 69, 2, 6, "bald", 0, "goatee", "cap", "hoodie", { manner: "loud", topColor: "black", watchKind: "smart", card: false, sleeve: "none", under: "long", underColor: "black", shoulders: 3 }), // sold as his: sleeveless hoodies in black and green
  "Jesse Minter": L(1, 72, 2, 1, "short", 1, "stubble", "cap", "windbreaker", { hatColor: "black", topColor: "first", watchKind: "smart", trimColor: "black" }), // sold as his: a purple anorak and a black hoodie
  "Zac Taylor": L(1, 74, 1, 0, "short", 3, "none", "cap", "hoodie", { hatColor: "black", topColor: "black", face: 1, watchKind: "smart" }), // sold as his: hoodies in black and white, some without sleeves
  "Todd Monken": L(3, 73, 2, 1, "short", 6, "stubble", "cap", "polo", { manner: "loud", watchKind: "sport" }),
  "Mike McCarthy": L(3, 74, 4, 1, "short", 6, "none", "cap", "vest", { face: 4, jaw: 1, nose: 3, hatColor: "black", topColor: "black", watchKind: "steel", under: "long", underColor: "charcoal", belly: 4 }), // sold as his: a black vest and a quarter-zip
  "DeMeco Ryans": L(1, 73, 3, 6, "short", 0, "full", "none", "hoodie", { jaw: 3, topColor: "black", watchKind: "smart", shoulders: 3 }), // sold as his: black hoodies and red long-sleeve shirts
  "Shane Steichen": L(1, 73, 1, 1, "short", 2, "stubble", "visor", "quarterzip", { hatColor: "white", watchKind: "smart" }),
  "Liam Coen": L(1, 72, 2, 1, "short", 2, "full", "cap", "vest", { hatColor: "black", topColor: "teal", watchKind: "smart", under: "hoodie", underColor: "black", brim: 3 }), // reported: a hooded vest, often teal, and a curved cap, often black
  "Robert Saleh": L(1, 76, 3, 2, "bald", 0, "full", "none", "hoodie", { jaw: 3, nose: 3, manner: "loud", topColor: "sky", watchKind: "sport", card: false, neck: 4, shoulders: 3 }), // sold as his: a blue hoodie
  "Sean Payton": L(3, 71, 2, 1, "side", 6, "none", "visor", "quarterzip", { jaw: 3, nose: 3, hatColor: "white", watchKind: "steel", topColor: "navy" }), // sold as his: a navy half-zip and a bomber jacket
  "Andy Reid": L(3, 75, 4, 1, "short", 7, "mustache", "cap", "jacket", { face: 4, jaw: 1, nose: 3, glasses: "square", hatColor: "red", watchKind: "classic", belly: 4, cheeks: 4, beardLong: 3, cardSize: 4, topColor: "red" }), // reported: red since Kansas City, glasses to read the sheet, a mustache, a Hawaiian shirt early in the season
  "Klint Kubiak": L(0, 72, 2, 1, "short", 2, "stubble", "cap", "quarterzip", { hatColor: "black", topColor: "black", watchKind: "smart", hatMark: "word", brimColor: "cut" }), // reported: a black cap with three white letters on it
  "Jim Harbaugh": L(3, 75, 3, 1, "short", 6, "none", "cap", "polo", { jaw: 3, legs: "khaki", shoes: "white", whistle: true, manner: "loud", topColor: "navy", hatColor: "navy", watchKind: "classic", card: false, under: "long", underColor: "navy", tuck: true, belt: "black", pants: "chino", gloves: "black" }), // reported: khakis, a polo, a cap, a whistle, gloves and cleats
  "Brian Schottenheimer": L(2, 73, 2, 1, "swept", 6, "none", "visor", "quarterzip", { hatColor: "white", topColor: "navy", watchKind: "steel", pen: "hat", hairline: 3 }), // reported: a visor instead of a hat, often backward, with colored pens tucked under it
  "John Harbaugh": L(3, 73, 2, 1, "short", 6, "none", "cap", "windbreaker", { jaw: 3, hatColor: "navy", topColor: "navy", watchKind: "sport", card: false, hatMark: "word" }), // sold as his: a navy anorak and a navy cap
  "Nick Sirianni": L(1, 73, 2, 1, "short", 1, "full", "visor", "hoodie", { manner: "loud", hatColor: "black", topColor: "black", watchKind: "smart" }), // sold as his: a black hoodie, and one in kelly green
  "Dan Quinn": L(2, 72, 3, 1, "bald", 6, "goatee", "cap", "hoodie", { hatColor: "black", topColor: "black", wristR: "rubber", watchKind: "sport", card: false, shoes: "hightops", logoAt: "big", logoKind: "word", neck: 3 }), // reported: a cap worn backward for years, forward this fall, shirts with a slogan and basketball shoes
  "Ben Johnson": L(1, 74, 1, 1, "short", 2, "full", "cap", "hoodie", { manner: "stern", topColor: "navy", hatColor: "navy", watchKind: "smart" }), // sold as his: a navy hoodie and a navy bomber jacket
  "Dan Campbell": L(2, 77, 4, 1, "swept", 2, "goatee", "none", "hoodie", { jaw: 4, face: 3, manner: "loud", topColor: "black", watchKind: "sport", card: false, shoulders: 4, neck: 4, hair: "messy" }), // sold as his: hoodies in black and gray
  "Matt LaFleur": L(1, 74, 1, 1, "swept", 1, "stubble", "none", "hoodie", { jaw: 3, watchKind: "steel", sleeve: "none", under: "long", underColor: "black", pants: "joggers", shoes: "runners" }), // sold as his: a hoodie without sleeves and a white anorak
  "Kevin O'Connell": L(1, 77, 2, 1, "swept", 2, "stubble", "cap", "hoodie", { jaw: 3, topColor: "first", watchKind: "smart", hatColor: "first" }), // reported: a purple hat, a purple hoodie and black pants
  "Kevin Stefanski": L(1, 74, 1, 1, "side", 1, "stubble", "cap", "hoodie", { jaw: 3, hatColor: "white", topColor: "black", watchKind: "smart" }), // sold as his: a black hoodie, with a white cap
  "Dave Canales": L(1, 71, 2, 3, "short", 0, "full", "cap", "hoodie", { manner: "joker", topColor: "black", hatColor: "black", wristR: "beads", watchKind: "smart", shoes: "boots" }), // sold as his: a black hoodie and long-sleeve shirts; a profile of him is about his boots
  "Kellen Moore": L(0, 72, 1, 1, "short", 2, "none", "none", "hoodie", { face: 1, topColor: "black", watchKind: "smart" }), // sold as his: black hoodies and a hooded shirt
  "Todd Bowles": L(3, 74, 2, 6, "bald", 6, "mustache", "cap", "quarterzip", { manner: "stern", topColor: "gray", watchKind: "steel" }),
  "Mike LaFleur": L(0, 74, 1, 1, "swept", 1, "stubble", "cap", "windbreaker", { topColor: "first", hatColor: "black", watchKind: "smart" }), // sold as his: a red anorak
  "Sean McVay": L(1, 70, 2, 1, "swept", 3, "stubble", "none", "hoodie", { jaw: 3, topColor: "first", manner: "loud", watchKind: "steel", sleeve: "pushed", hair: "slick", pantsFit: 0 }), // sold as his: a hooded shirt and a vest
  "Kyle Shanahan": L(1, 75, 1, 1, "short", 2, "stubble", "cap", "hoodie", { hatColor: "white", topColor: "black", manner: "stern", watchKind: "smart" }), // sold as his: a black hoodie
  "Mike Macdonald": L(0, 72, 2, 1, "short", 1, "full", "cap", "quarterzip", { topColor: "navy", hatColor: "navy", watchKind: "smart" }),
};
export const realLook = (name: string | undefined): Known | null => (name ? LOOKS[name] ?? null : null);
export const KNOWN_COACHES = Object.keys(LOOKS);
