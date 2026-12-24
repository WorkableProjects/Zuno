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
export const traditionFor = (team: Pick<StadiumTeam, "abbr" | "name" | "city">): Tradition => NFL_WAYS[`${team.abbr} ${team.name}`] ?? traditionOf(team, NAMES[team.abbr] === team.name);


/** The real clubs run out to what their own fans know, with the props this game has. */
const NFL_WAYS: Record<string, Tradition> = {
  "BUF Bills": t("Let's Go Buffalo", "drifts", "storm", ["snow", "fog"], "The stands bounce, the snow flies and Buffalo runs out.", "The whole building is jumping for the fourth."),
  "MIA Dolphins": t("Fins Up", "wave", "wedge", ["water", "smoke2"], "Water arches over the tunnel and every hand makes a fin.", "Fins up, all four sides."),
  "NE Patriots": t("The Muskets", "cannons", "lines", ["smoke"], "The militia in the end zone fires a volley as the team runs out.", "Another volley. The lighthouse beam turns red."),
  "NYJ Jets": t("The Chant", "towers", "wedge", ["smoke", "streamers"], "Four letters, one at a time, louder each time, and then they run.", "The chant goes round the bowl again."),
  "BAL Ravens": t("The Nest", "towers", "march", ["smoke", "flame"], "Purple smoke, a dance at the mouth of the tunnel, then the rest of them.", "Seventy thousand voices, one low roar."),
  "CIN Bengals": t("Rule the Jungle", "towers", "wedge", ["leaves", "smoke2"], "The jungle opens and the orange helmets come through it.", "Who dey think is going to beat them in the fourth?"),
  "CLE Browns": t("The Pound", "towers", "storm", ["dust", "smoke"], "The end zone barks them all the way to midfield.", "The Pound is on its feet, barking."),
  "PIT Steelers": t("The Towels", "anvil", "march", ["gold", "embers"], "A sea of gold towels turns before the first man is out.", "The towels come out for the fourth and do not stop."),
  "HOU Texans": t("Bull Pen", "towers", "storm", ["flame", "smoke2"], "Flames on both sides and the horns up in every row.", "The horns go up for the fourth."),
  "IND Colts": t("The Anvil", "anvil", "lines", ["sparks", "smoke"], "A guest swings the hammer, the anvil rings, and they run.", "The hammer comes down again."),
  "JAX Jaguars": t("Duval", "wave", "wedge", ["water", "smoke2"], "One long shout of the county's name, and they are out.", "The shout goes up again, longer."),
  "TEN Titans": t("The Sword", "towers", "lines", ["flame", "smoke"], "A sword goes into the ground at midfield and the fire answers.", "The flames go up for the fourth."),
  "DEN Broncos": t("Thunder", "towers", "storm", ["dust", "smoke"], "A white horse goes the length of the field and they follow the dust.", "The south stands stamp until the steel shakes."),
  "KC Chiefs": t("The Drum", "bell", "wedge", ["flame", "embers"], "One guest beats the drum and the loudest stadium there is joins in.", "The drum starts again for the fourth."),
  "LV Raiders": t("The Torch", "beacon", "march", ["flame", "smoke"], "The torch is lit above the end zone and the black shirts walk out.", "The torch burns higher for the fourth."),
  "LAC Chargers": t("Bolt Up", "towers", "storm", ["smoke2", "sparks"], "The lights go out, one crack of thunder, and they are there.", "Lightning runs round the ring of lights."),
  "DAL Cowboys": t("The Star", "towers", "lines", ["smoke", "gold"], "The curtain lifts, the star lights up and they run through it.", "The big screen fills with stars."),
  "NYG Giants": t("Big Blue", "towers", "lines", ["smoke", "streamers"], "The blue helmets come out of the smoke in two straight lines.", "The defense chant starts at both ends."),
  "PHI Eagles": t("Fly", "towers", "wedge", ["smoke", "streamers"], "An eagle comes down out of the upper deck and the song starts.", "They sing it again. All of them."),
  "WAS Commanders": t("The March", "towers", "march", ["smoke", "gold"], "The band plays them out of the tunnel.", "The band strikes up for the fourth."),
  "CHI Bears": t("Bear Down", "towers", "lines", ["fog", "smoke"], "Fog off the lake, the old fight song, and the wishbone on every sleeve.", "The song again. The lake wind does the rest."),
  "DET Lions": t("The Roar", "towers", "storm", ["flame", "smoke"], "Blue flame, one roar, and the oldest fight song in the league.", "The roof holds all of the noise in."),
  "GB Packers": t("The Tundra", "drifts", "lines", ["fog", "snow"], "Out over the old bricks in the tunnel and onto the grass.", "Breath hangs over every row for the fourth."),
  "MIN Vikings": t("Skol", "mast", "march", ["smoke", "snow"], "The great horn sounds and every pair of hands claps once.", "One clap. Then another. Then seventy thousand."),
  "ATL Falcons": t("Rise Up", "towers", "wedge", ["flame", "smoke"], "The roof opens like a lens and the train horn blows.", "The horn blows for the fourth."),
  "CAR Panthers": t("Keep Pounding", "bell", "wedge", ["smoke2", "sparks"], "A guest beats the drum six times and the crowd answers.", "Keep. Pounding. Both sides of the ground."),
  "NO Saints": t("Who Dat", "towers", "march", ["beads", "gold"], "A brass band, a chant older than the roof, and beads from every deck.", "The horns come back in for the fourth."),
  "TB Buccaneers": t("The Ship", "mast", "storm", ["smoke", "gold"], "The guns on the ship go off, once for every point.", "All guns for the fourth."),
  "ARI Cardinals": t("The Nest", "towers", "wedge", ["dust", "flame"], "The desert light goes red and they come through it.", "Red all the way round for the fourth."),
  "LAR Rams": t("The Horn", "towers", "wedge", ["gold", "smoke2"], "One long note on the horn and the lights chase it round the bowl.", "The horn sounds for the fourth."),
  "SF 49ers": t("The Foghorn", "bell", "lines", ["fog", "gold"], "The foghorn from the bay, low and long, and then red and gold.", "The foghorn again."),
  "SEA Seahawks": t("The Twelfth", "towers", "wedge", ["rain", "smoke2"], "A flag goes up at the south end, a hawk flies ahead of them, and it is already too loud.", "The ground is shaking. They measure it."),
};
