/**
 * What the league's quarterbacks are heard to say at the line, where somebody has written it down. The words are theirs as reported;
 * the voices are ours. Anybody who is not here has one made up for him like everybody else.
 */
import type { Cadence } from "../gmCadence";

const c = (voice: number, pitch: number, pace: number, body: Cadence["body"], ...lines: Array<[number, ...string[]]>): Cadence => ({ voice, pitch, pace, body, lines: lines.map(([odds, ...words], i) => ({ id: i + 1, words, odds })) });
export const CADENCES: Record<string, Cadence> = {
  // "Here we go" tells his line to stop talking and get set; "kill" goes to the second play.
  "Dak Prescott": c(3, 52, 46, "none", [5, "Yeah, here we go!", "Set!", "Hut!"], [3, "Yeah, here we go!", "Hut!"], [1, "Kill, kill, kill!", "Yeah, here we go!", "Hut!"]),
  "Patrick Mahomes": c(1, 34, 62, "none", [5, "White eighty!", "White eighty!", "Hut, hut!"], [2, "White eighty!", "Set, hut!"], [1, "Easy, easy!", "White eighty!", "Hut!"]),
  "Aaron Rodgers": c(0, 46, 40, "none", [5, "Green nineteen!", "Green nineteen!", "Set, hut!"], [3, "Green nineteen!", "Hut, hut!"], [2, "White eighty!", "Set!", "Hut!"]),
  "Josh Allen": c(3, 48, 56, "none", [4, "White eighty!", "Set!", "Hut!"], [2, "LeBron James! LeBron James!", "Set, hut!"], [2, "Blue eighty!", "Set, hut!"]),
  "Matthew Stafford": c(5, 44, 50, "none", [4, "Blue eighty!", "Set!", "Hut!"], [2, "Kershaw! Kershaw!", "Set, hut!"], [2, "Easy, easy!", "Set, hut!"]),
};
