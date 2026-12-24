/**
 * What each club's own people do, and when: after a touchdown at home, and on a third down they want to win. The names are the
 * ones their fans use. The sounds are made here (gmVoices); nothing is a recording of the real thing.
 */
import type { ChantId } from "../gmVoices";

/** What the stands look like doing it: things whirled overhead, hands meeting, arms up, everybody jumping, phones lit. */
export type Rite = "towels" | "claps" | "arms" | "bounce" | "lights";
export interface Ritual {
  /** After a touchdown. */
  score: { name: string; words: string; chant: ChantId; rite: Rite };
  /** On defense, when it matters. */
  stand: { chant: ChantId; rite: Rite };
  /** What is waved, when something is. */
  cloth?: string;
}
const r = (name: string, words: string, chant: ChantId, rite: Rite, stand: ChantId, standRite: Rite, cloth?: string): Ritual => ({ score: { name, words, chant, rite }, stand: { chant: stand, rite: standRite }, cloth });

export const NFL_RITUALS: Record<string, Ritual> = {
  "BUF Bills": r("Shout", "The whole lower bowl is jumping and singing it back.", "buffalo", "bounce", "buffalo", "bounce"),
  "MIA Dolphins": r("Fins Up", "Every pair of hands goes over a head and makes a fin.", "finsup", "arms", "finsup", "arms"),
  "NE Patriots": r("The End Zone Militia", "The militia fires a volley for the points.", "muskets", "arms", "defense", "claps"),
  "NYJ Jets": r("J-E-T-S", "One letter at a time, and then the whole word three times.", "jets", "arms", "jets", "arms"),
  "BAL Ravens": r("The Ohs", "Seventy thousand people singing one long O.", "ohs", "bounce", "ohs", "bounce"),
  "CIN Bengals": r("Who Dey", "Who dey think is going to beat them?", "whodey", "bounce", "whodey", "claps"),
  "CLE Browns": r("The Dawg Pound", "He goes to the wall, and the Pound barks the paint off it.", "barks", "arms", "barks", "arms"),
  "PIT Steelers": r("The Terrible Towel", "Gold towels, every one of them, all the way round.", "here", "towels", "here", "towels", "#FFB612"),
  "HOU Texans": r("The Bull Pen", "Horns up in the north end zone.", "letsgo", "arms", "defense", "claps"),
  "IND Colts": r("The Anvil", "The hammer comes down on the anvil.", "anvil", "arms", "defense", "claps"),
  "JAX Jaguars": r("Duuuval", "One word. It takes them five seconds to say it.", "duval", "arms", "duval", "arms"),
  "TEN Titans": r("Flameheads", "The flames go up behind both end zones.", "letsgo", "arms", "defense", "claps"),
  "DEN Broncos": r("Thunder", "The white horse runs the length of the field.", "stomp", "bounce", "incomplete", "bounce"),
  "KC Chiefs": r("The Drum", "The big drum at Arrowhead, and the sea of red answers it.", "bigdrum", "arms", "noise", "arms"),
  "LV Raiders": r("The Black Hole", "The south end takes him in and does not give him back.", "raiders", "arms", "raiders", "arms"),
  "LAC Chargers": r("The Cannon", "The cannon goes off, as it did in San Diego.", "cannon", "arms", "boltup", "arms"),
  "DAL Cowboys": r("The Star", "The biggest screen in football shows it eleven more times.", "letsgo", "lights", "defense", "claps"),
  "NYG Giants": r("Big Blue", "They start the defense chant before the kick is even up.", "letsgo", "claps", "defense", "claps"),
  "PHI Eagles": r("Fly", "They sing the song, and then they spell it.", "fly", "arms", "defense", "claps"),
  "WAS Commanders": r("The Band", "The marching band plays it all the way through.", "dub", "claps", "defense", "claps"),
  "CHI Bears": r("Bear Down", "The oldest song in the league, by heart.", "beardown", "claps", "beardown", "claps"),
  "DET Lions": r("Gridiron Heroes", "Written in 1938, and they still know every word.", "letsgo", "claps", "noise", "arms"),
  "GB Packers": r("The Lambeau Leap", "Up over the wall and into the arms of the front row.", "gopackgo", "arms", "gopackgo", "claps"),
  "MIN Vikings": r("The Gjallarhorn", "The great horn, and then the clap.", "gjallar", "claps", "skol", "claps"),
  "ATL Falcons": r("Rise Up", "The train horn blows the roof open.", "riseup", "bounce", "riseup", "arms"),
  "CAR Panthers": r("Keep Pounding", "The drum, and four words that mean more than football.", "pounding", "arms", "pounding", "claps"),
  "NO Saints": r("Who Dat", "The horns come in, and the whole dome gets out of its seats.", "whodat", "towels", "whodat", "bounce", "#FFFFFF"),
  "TB Buccaneers": r("Fire the Cannons", "The ship fires once for every point.", "guns", "arms", "defense", "claps"),
  "ARI Cardinals": r("Big Red", "Big. Red. All the way round the desert.", "bigred", "towels", "bigred", "claps", "#B0063A"),
  "LAR Rams": r("Whose House", "Whose house? They already know.", "whosehouse", "arms", "ramhorn", "arms"),
  "SF 49ers": r("The Foghorn", "The foghorn sounds across the bay.", "foghorn", "lights", "niners", "claps"),
  "SEA Seahawks": r("The Twelfth Man", "One side shouts sea. The other side answers.", "seahawks", "bounce", "seahawks", "bounce"),
};
/** Everybody else has the ones that belong to nobody, a different one each time. */
export const ANYBODY: Ritual[] = [
  r("On Their Feet", "Nobody in the ground is sitting down.", "letsgo", "claps", "defense", "claps"),
  r("The Stomp", "You can feel this one through the floor.", "stomp", "bounce", "stomp", "bounce"),
  r("The Song", "They have been singing since the warmups.", "ohs", "arms", "ohs", "arms"),
  r("The Wall", "One noise, and no gaps in it.", "noise", "arms", "noise", "arms"),
];
export const ritualOf = (t: { nfl?: boolean; abbr: string; name: string }, turn = 0): Ritual => (t.nfl ? NFL_RITUALS[`${t.abbr} ${t.name}`] : undefined) ?? ANYBODY[Math.abs(turn) % ANYBODY.length];
