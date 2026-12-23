/**
 * How each club comes out of the tunnel and what its crowd waits for: the thing that stands by the tunnel at home, how the
 * team runs out, what goes off, and the words that go with it. Plain data, so the show boards and the 3D field agree.
 */
import { DEFAULT_TEAMS } from "../gmLeague";
import type { StadiumTeam } from "./look";

/** How the team that is not being introduced comes out: two lines, a wedge, a half circle, a slow march, or all at once. */
export type Entrance = "lines" | "wedge" | "circle" | "march" | "storm";
/** What stands by the tunnel at home. */
export type Prop =
  | "drifts" | "wave" | "bell" | "towers" | "cannons" | "steamboat" | "doghouse" | "anvil" | "derrick" | "checkers" | "jaws" | "wagon" | "peaks" | "throne" | "dice" | "stars"
  | "horns" | "castle" | "columns" | "fans" | "engine" | "logs" | "beacon" | "wings" | "coil" | "masks" | "mast" | "claws" | "fault" | "bridge" | "pines";
/** What goes off with it. */
export type Fx = "snow" | "steam" | "water" | "sparks" | "flame" | "gold" | "beads" | "dust" | "smoke" | "smoke2" | "shells" | "embers" | "fog" | "rain" | "leaves" | "streamers";
export interface Tradition {
  /** What the club calls it. */
  name: string;
  /** One sentence for the entrance. */
  line: string;
  /** What happens as the fourth quarter starts at home. */
  fourth: string;
  entrance: Entrance;
  prop: Prop;
  fx: Fx[];
}
const t = (name: string, prop: Prop, entrance: Entrance, fx: Fx[], line: string, fourth: string): Tradition => ({ name, prop, entrance, fx, line, fourth });

export const TRADITIONS: Record<string, Tradition> = {
  BUF: t("The Whiteout", "drifts", "storm", ["snow", "fog"], "They run out through a wall of snow, whatever the weather is doing.", "The snow guns start up again. Nobody in Buffalo sits down from here."),
  MIA: t("The Bite", "wave", "wedge", ["water", "smoke2"], "Water arches over the tunnel and the team runs under it.", "The jets go off and the whole ground snaps its jaws."),
  NE: t("Eight Bells", "bell", "lines", ["fog", "smoke"], "A ship's bell is rung once for every captain before the team runs.", "Eight bells: the last watch of the night."),
  NYE: t("Lights Up", "towers", "march", ["gold", "smoke"], "The towers beside the tunnel light one floor at a time, then the team walks out.", "Every light in the skyline comes on for the fourth."),
  BAL: t("The Broadside", "cannons", "lines", ["smoke", "flame"], "Two deck guns fire over the field as the first man steps out.", "Both guns run out. One shot for every point of the lead they want."),
  CIN: t("All Aboard", "steamboat", "march", ["steam", "smoke"], "The riverboat blows its stacks and the team comes down the gangway.", "The whistle blows for the last trip upriver."),
  CLE: t("Off the Leash", "doghouse", "storm", ["smoke2", "dust"], "The doors of the kennel drop and everybody comes out at once.", "The kennel howls for a full minute."),
  PIT: t("The Pour", "anvil", "march", ["sparks", "embers"], "A captain strikes the anvil and the sparks come down behind him.", "Three strikes on the anvil. The furnace is open."),
  HOU: t("The Gusher", "derrick", "wedge", ["flame", "smoke"], "The derrick by the tunnel comes in with a column of fire.", "The well blows again to start the fourth."),
  IND: t("Green Flag", "checkers", "storm", ["smoke", "streamers"], "The flag drops and they are off the line before the smoke clears.", "White flag: one lap to go."),
  JAX: t("Feeding Time", "jaws", "wedge", ["water", "fog"], "The team swims out through the jaws of a forty-foot shark.", "The jaws open. The crowd claps along, slowly, then faster."),
  TEN: t("High Noon", "wagon", "march", ["dust", "embers"], "They walk out side by side through the dust, in no hurry at all.", "The clock on the big screen strikes twelve."),
  DEN: t("The Summit", "peaks", "wedge", ["snow", "smoke"], "A horn sounds from the peaks and they climb out of the clouds.", "The horn sounds again. The air is thin up here for visitors."),
  KC: t("The Coronation", "throne", "march", ["gold", "flame"], "The crown is lifted and the team walks out on either side of the throne.", "All rise."),
  LV: t("Let It Ride", "dice", "circle", ["gold", "streamers"], "The dice are down, the lights go up, and the house never loses.", "Double or nothing."),
  LAS: t("The Premiere", "stars", "lines", ["gold", "smoke2"], "Red carpet, searchlights, and every starter gets his close-up.", "Final act. Searchlights up."),
  DAL: t("The Drive", "horns", "storm", ["dust", "smoke"], "They come through the horns like cattle through a gate.", "The horns light up and the ground shakes to the stomp."),
  NYK: t("Raise the Gate", "castle", "march", ["flame", "smoke2"], "The gate goes up, the torches are lit, and the guard marches out.", "The torches burn high. The gate comes down behind the visitors."),
  PHI: t("Ring It", "bell", "circle", ["embers", "smoke"], "A guest rings the great bell and the team circles up around the sound.", "The bell rings until the snap."),
  WAS: t("Changing of the Guard", "columns", "march", ["smoke2", "streamers"], "They come out between the columns in step, two by two.", "The guard changes for the last watch."),
  CHI: t("The Gale", "fans", "wedge", ["snow", "fog"], "The great fans spin up and they lean into the wind.", "The wind turns. So does the game."),
  DET: t("Ignition", "engine", "storm", ["flame", "smoke"], "The block turns over, the pipes catch, and they are gone.", "Redline."),
  GB: t("Timber", "logs", "lines", ["leaves", "fog"], "The saw goes through the log and the first cut is held up to the crowd.", "Another log goes on the stand."),
  MIN: t("True North", "beacon", "circle", ["snow", "gold"], "One light finds the star over the tunnel and the team gathers under it.", "The star is lit. It stays lit until the end."),
  ATL: t("Rise", "wings", "wedge", ["flame", "embers"], "The wings open, the fire goes up between them, and they run through it.", "Out of the ashes for the fourth."),
  CAR: t("The Strike", "coil", "storm", ["smoke2", "dust"], "The rattle builds and builds, and then they strike.", "The rattle starts in one corner and goes around the ground."),
  NO: t("The Parade", "masks", "march", ["beads", "gold"], "The masks light up, the beads fly, and the whole krewe dances out.", "Second line: the parade starts over."),
  TB: t("Landfall", "mast", "storm", ["rain", "smoke"], "The sky cracks, the flags stand straight out, and the storm comes ashore.", "The warning flags go up. Two of them."),
  ARI: t("The Sting", "claws", "circle", ["dust", "embers"], "The claws open over the tunnel and the desert blows out of it.", "The tail comes up."),
  LAT: t("Magnitude", "fault", "storm", ["dust", "smoke2"], "The ground splits by the tunnel and they come up out of it.", "The whole ground jumps together. The needle moves."),
  SF: t("Gold Rush", "bridge", "lines", ["gold", "fog"], "They come across the bridge out of the fog, into a shower of gold.", "The fog rolls back in, and the gold with it."),
  SEA: t("The Sighting", "pines", "circle", ["fog", "leaves"], "The trees move first. Then something comes out of them.", "Footsteps on the big screen, getting closer."),
};

const OTHERS: Tradition[] = [
  t("First Light", "beacon", "circle", ["smoke", "gold"], "The beacon is lit and the team gathers under it.", "The beacon is lit again for the fourth."),
  t("The Gate", "castle", "march", ["flame", "smoke2"], "The gate goes up and they walk out together.", "The gate comes down behind the visitors."),
  t("The Bell", "bell", "lines", ["smoke", "embers"], "The bell rings once and they run.", "The bell rings for the last quarter."),
  t("The Charge", "horns", "storm", ["dust", "smoke2"], "Nobody waits for his name. They all come at once.", "The ground shakes to the stomp."),
  t("The Forge", "anvil", "wedge", ["sparks", "smoke"], "A captain strikes the anvil and the team comes through the sparks.", "Three strikes on the anvil."),
  t("Lift Off", "towers", "wedge", ["shells", "gold"], "The towers light up and the sky goes off above them.", "The towers light up for the fourth."),
];
/** A nickname often says enough: a new club called the Miners should not get a shark. */
const HINTS: Array<[RegExp, string]> = [
  [/shark|fish|marlin|ray/i, "JAX"], [/dog|wol(f|ves)|hound|coyote/i, "CLE"], [/bear|bigfoot|yeti|ranger/i, "SEA"], [/king|royal|emperor|monarch/i, "KC"], [/knight|crusader|guard/i, "NYK"], [/miner|gold|49/i, "SF"],
  [/steel|iron|smith|forge/i, "PIT"], [/bull|steer|bronco|mustang|horse|stallion|long/i, "DAL"], [/storm|thunder|bolt|hurricane|cyclone|tornado/i, "TB"], [/fire|flame|phoenix|inferno|blaze|dragon/i, "ATL"],
  [/snake|cobra|viper|rattler|python/i, "CAR"], [/pilot|captain|sailor|navy|admiral|pirate|raider|buccaneer/i, "BAL"], [/snow|ice|frost|polar|blizzard/i, "BUF"], [/star|cosmo|rocket|comet/i, "LAS"], [/wind|gale|air|jet/i, "CHI"], [/racer|speed|motor|piston/i, "IND"],
];
/** The club's own tradition, or one that fits its name when it is a club somebody made up. */
export function traditionOf(team: Pick<StadiumTeam, "abbr" | "name" | "city">, original = true): Tradition {
  const own = original ? TRADITIONS[team.abbr] : undefined;
  if (own) return own;
  const hint = HINTS.find(([r]) => r.test(team.name));
  if (hint) return TRADITIONS[hint[1]];
  let h = 7;
  for (const ch of team.city + team.name) h = (h * 31 + ch.charCodeAt(0)) % 100003;
  return OTHERS[h % OTHERS.length];
}
const NAMES = Object.fromEntries(DEFAULT_TEAMS.map((x) => [x.abbr, x.name]));
/** A club's tradition as it stands today: its own while it keeps its name, a fitting one once it has been renamed. */
export const traditionFor = (team: Pick<StadiumTeam, "abbr" | "name" | "city">): Tradition => traditionOf(team, NAMES[team.abbr] === team.name);
