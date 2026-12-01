import { sprite, type SpriteDef } from "../sprite";

/**
 * Valley tileset (Brookfield / Mill Run), 16×16 (ART_STYLE §4–§5). No Ink outlines on tiles; light from upper-left.
 * Water is the only dithered material. Animated tiles are arrays in frame order.
 */
const L = { D: "leaf0", E: "earth3", G: "leaf1", P: "bloom2", Q: "paper0", S: "stone1", T: "stone3", V: "water3", W: "water1", Y: "lamp3", a: "lamp0", b: "lamp1", d: "earth1", e: "earth2", g: "leaf2", l: "leaf3", m: "bloom0", n: "night0", o: "earth0", p: "bloom1", q: "paper1", s: "stone0", t: "stone2", v: "water2", w: "water0", y: "lamp2" } as const;

export const TILE_VALLEY_GRASS = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglgggggggggggg
  ggGGGggggggggggg
  gggggggggggggggg
  gggggggggggggggg
  gggggggggggggggg
  ggggggglgggggggg
  ggggggGGGggggggg
  gggggggggggggglg
  gggggggggggggGGG
  gggggggggggggggg
  gglggggggggggggg
  gGGGgggggglggggg
  gggggggggGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_GRASS2 = sprite(16, 16, `
  gggggggggggggggg
  ggggglgggggggggg
  ggggGGGggggggggg
  gggggggggggggggg
  ggggggggglgggggg
  ggggggggggggglgg
  ggglggggggggGGGg
  gggggggggggggggg
  gglggggggggggggg
  gGGGgggggggGgggg
  gggggggggggggggg
  gggggGggglgggggg
  ggggggggGGGggggg
  gggggggggggggglg
  gggggggggggggggg
  gggggglggggggggg`, L);

export const TILE_VALLEY_FLOWERS_0 = sprite(16, 16, `
  gggggggggggggggg
  ggggglgggggggggg
  gggPGGGggggggggg
  ggPYPggggggQgggg
  gggPGgggglQyQggg
  gggggggggggQGlgg
  ggglggggggggGGGg
  gggggggggggggggg
  gglggggPgggggggg
  gGGGggPYPggGgggg
  gggggggPGggggggg
  gggggGggglgggQgg
  gggpggggGGGgQyQg
  ggpYpggggggggQGg
  gggpGggggggggggg
  gggggglggggggggg`, L);

export const TILE_VALLEY_FLOWERS_1 = sprite(16, 16, `
  gggggggggggggggg
  ggggglgggggggggg
  ggggPGGggggggggg
  gggPYPgggggggggg
  ggggPGggglgQgggg
  ggggggggggQyQlgg
  ggglgggggggQGGGg
  gggggggggggggggg
  gglgggPggggggggg
  gGGGgPYPgggGgggg
  ggggggPGgggggggg
  gggpgGggglggggQg
  ggpYpgggGGGggQyQ
  gggpGgggggggggQG
  gggggggggggggggg
  gggggglggggggggg`, L);

export const TILE_VALLEY_DIRT = sprite(16, 16, `
  eeeeeeeeeeeeeeee
  eeeeeeeeeeeeEeee
  eeddeeeeeeeeedee
  eeeeeeeeeddeeeee
  eeeeeeeeeeeeeeee
  eeeeEeeeeeeeeeee
  eeeeedeeeeeeeeee
  eeeeeeeeeeeeedde
  eeeeeeeeEeeeeeee
  eeeeeddeedeeeeee
  eeeeeeeeeeeeeeee
  eeeEeeeeeeeeeeee
  eeeedeeeeeeddeee
  eeeeeeeeeeeeeeEe
  eddeeeeeeeeeeeed
  eeeeeeeddeeeeeee`, L);

export const TILE_VALLEY_TALLGRASS_0 = sprite(16, 16, `
  DDDgDDDgDDDlDDDg
  ggggggggggGGGggg
  glglglggglggglgg
  lglGlglglglglglg
  GgGgGgGgGgGgGgGg
  GGGgGGGgGGGgGGGg
  DDDgDDDgDDDgDDDg
  ggglggglggglgggl
  lglglglGlglglglg
  GgGgGgGgGgGgGgGg
  GgGGGgGGGgGGGGGG
  DgDDDgDDDgDDDgDD
  gllgglggglggglgg
  lGlGlglglglglglg
  GgGgGgGgGgGGGgGg
  GGGgGGGgGGGgGGGg`, L);

export const TILE_VALLEY_TALLGRASS_1 = sprite(16, 16, `
  DDDgDDDgDDDlDDDg
  ggggggggggGGGggg
  ggllgglggglggglg
  glGlGlglglglglgl
  gggGgggGgggGgggG
  GGGgGGGgGGGgGGGg
  DDDgDDDgDDDgDDDg
  gglgggllgglggglg
  glglglGlGlglglgl
  gGgggGgggGgggGlg
  GgGGGgGGGgGGGGGG
  DgDDDgDDDgDDDgDD
  gglggglggglggglg
  glGlglglglllglgl
  gggGgggGggGGgggG
  GGGgGGGgGGGgGGGg`, L);

export const TILE_VALLEY_HEDGE = sprite(16, 16, `
  ggggggggggglgggg
  ggggGggGGGggGggg
  gGGgllgggggGGggg
  GglGGGggGGGggGGG
  GgGGggGGGggGGGgg
  GGggGGGggGGGggGG
  ggGGGggGGGggGGGg
  GGGggGGGggGGGggG
  GgGGGGgGGGGgGGGG
  GGDGgGGGGDGGGGgG
  GGgGDGGgGGGDgGGG
  GGGGGGDGGGGGGDGG
  GDGGGGGGDGGGGGGD
  GGGDGGGGGGDGGGGG
  DDDDDDDDDDDDDDDD
  GGGGGGGGGGGGGGGG`, L);

export const TILE_VALLEY_TREE_TOP = sprite(16, 16, `
  ................
  ................
  ................
  ................
  ....lllllggg....
  ...lllllGgggg...
  ..lllllgggggGG..
  .lllllgggGggGGG.
  lllllgggggGGGGGG
  llllgggggGGGGGGG
  lllggGggGGGGgGDG
  llgggggGgGGGGGGD
  lgggggGGGGGGGGDD
  gGgggGGGGGGDGDDD
  ggggGGGGGgGGDDDD
  ggGGGgGGGGGDDDDD`, L);

export const TILE_VALLEY_TREE_TRUNK = sprite(16, 16, `
  ggGGGGGGDGDDDDDg
  ggGGGGGGGDDDDDgg
  gggGGGgGDDDDDggg
  ggGGGDGDDDDDgggg
  ggggggeddogggggg
  ggggggeddogggggg
  ggggggeddogggggg
  ggggggeodogggggg
  ggggggeddogggggg
  ggggggeddogggglg
  ggggggedeogggGGG
  ggggggeddogggggg
  ggGGGdeddooGGGGg
  gGGGGGGGGGGGGggg
  gggggggggGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_ROCK = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglgggggggggggg
  ggGGGggggggggggg
  gggggSSSSSSggggg
  ggggSttTtSSSgggg
  gggStTTttSSSSggg
  ggStTttttSSSSsgg
  ggSttttSSSSSssgg
  ggSttSSSSSSssslg
  ggSSSSSSSSssssGG
  gggSSSSSsssssggg
  gglgssssssssgggg
  gGGGGGGGGGGGGggg
  gggggggggGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_FENCE = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglgggggggggggg
  ggGGGgEedggggggg
  ggggggEedggggggg
  EEEEEEEedEEEEEEE
  eeeeeeEedeeeeeee
  ddddddEedddddddd
  ggggggEedggggggg
  ggggggEedggggglg
  EEEEEEEedEEEEEEE
  eeeeeeEedeeeeeee
  ddddddEedddddddd
  gGGGggEedglggggg
  gggggGGGGGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_SIGN = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggEEEEEEEEEEEdgg
  ggEeeeeeeeeeedgg
  ggEeoooooooeedgg
  ggEeeeeeeeeeedgg
  ggEeoooooeeeedgg
  ggEeeeeeeeeeedgg
  ggddddddddddddgg
  gggGGGGGGGGGGGGg
  gggggggddggggGGG
  gggggggddggggggg
  gglggggddggggggg
  gGGGgggddglggggg
  ggggggGGGGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_WATER_0 = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  WWVWWWWWWWWWWWWW
  WvvvvWWWWWWWWWWW
  WWWWWWwWwWWWWWWW
  WWWWWWWwWWWWWWWW
  WWWWWWWWWWVWWWWW
  WwWwWWWWWvvvWWWW
  WWwWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  wWWWWVWWWWWWWWwW
  WWWWvvvvWWWWWWWw
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWVWW
  WWWWWWWWWWWWvvvW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_WATER_1 = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  WWWVWWWWWWWWWWWW
  WWvvvvWWWWWWWWWW
  WWWWWWwWwWWWWWWW
  WWWWWWWwWWWWWWWW
  WWWWWWWWWVWWWWWW
  WwWwWWWWvvvWWWWW
  WWwWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  wWWWWWVWWWWWWWwW
  WWWWWvvvvWWWWWWw
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWVWWW
  WWWWWWWWWWWvvvWW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_WATER_2 = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  WWWWVWWWWWWWWWWW
  WWWvvvvWWWWWWWWW
  WWWWWWwWwWWWWWWW
  WWWWWWWwWWWWWWWW
  WWWWWWWWVWWWWWWW
  WwWwWWWvvvWWWWWW
  WWwWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  wWWWWWWVWWWWWWwW
  WWWWWWvvvvWWWWWw
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWVWWWW
  WWWWWWWWWWvvvWWW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_WATER_3 = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  WWWWWVWWWWWWWWWW
  WWWWvvvvWWWWWWWW
  WWWWWWwWwWWWWWWW
  WWWWWWWwWWWWWWWW
  WWWWWWWVWWWWWWWW
  WwWwWWvvvWWWWWWW
  WWwWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  wWWWWWWWVWWWWWwW
  WWWWWWWvvvvWWWWw
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWVWWWWW
  WWWWWWWWWvvvWWWW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_SHORE_N = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  WWVWWWWWWWWWWWWW
  WvvvvWWWWWWWWWWW
  WWWWWWwWwWWWWWWW
  WWWWWWWwWWWWWWWW
  WvWWWvvWWWVvWWvW
  VVVVVVVVVVVVVVVV
  EEEEEEEEEEEEEEEE
  eedeeeedeeeedeee
  lggglgggglggglgg
  gggggggggggggggg
  gglggggggggggggg
  gGGGgggggglggggg
  gggggggggGGGgggg
  gggggggggggggggg`, L);

export const TILE_VALLEY_SHORE_S = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglgggggggggggg
  ggGGGggggggggggg
  gggggggggggggggg
  gggggggggggggggg
  GGGGGGGGGGGGGGGG
  dddeddddeddddedd
  oooooooooooooooo
  wwwwwwwwwwwwwwww
  wWVWWVWWWVWWWWwW
  WWWWvvvvWWWWWWWw
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWVWW
  WWWWWWWWWWWWvvvW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_BRIDGE = sprite(16, 16, `
  WWWWWWWWWWWWWWWW
  WWWWWWWWWWWWWWWW
  oooooooooooooooo
  EEEoEEEEEEEoEEEE
  dEeedEeedEdedEee
  dEdedEeedEeedEee
  dEeedEeedEeedEee
  dEeedEeedEeedEee
  dEeedEeedEeedEee
  dEeedEdedEeedEee
  dEeedEeedEeedEde
  dEeedEeedEeedEee
  dEeodEeedEeodEee
  oooooooooooooooo
  wwwwwwwwwwwwwwww
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_HOUSE_WALL = sprite(16, 16, `
  dEEEEEEEEEEEEEEo
  deeeedeeeeeeeeeo
  deeeeeeeeeeeeeeo
  dddddddddddddddo
  dEEEEEEEEEEEEEEo
  deeeeeeeeeeeeeeo
  deeeeeeeeeedeeeo
  dddddddddddddddo
  dEEEEEEEEEEEEEEo
  deeeeeeeeeeeeeeo
  deedeeeeeeeeeeeo
  dddddddddddddddo
  dEEEEEEEEEEEEEEo
  deeeeeeeedeeeeeo
  deeeeeeeeeeeeeeo
  dddddddddddddddo`, L);

export const TILE_VALLEY_WINDOW = sprite(16, 16, `
  dEEEEEEEEEEEEEEo
  deeeedeeeeeeeeeo
  deeeeeeeeeeeeeeo
  dddooooooooooddo
  dEEoYYYddYYyoEEo
  deeoYYYddYYyoeeo
  deeoYYYddyyyoeeo
  dddoddddddddoddo
  dEEoyyyddyyyoEEo
  deeoyyyddyyyoeeo
  deeoyyyddyyyoeeo
  dddooooooooooddo
  dEEEEEEEEEEEEEEo
  deddddddddddddeo
  deeeeeeeeeeeeeeo
  dddddddddddddddo`, L);

export const TILE_VALLEY_DOOR = sprite(16, 16, `
  dEEEEEEEEEEEEEEo
  deeeedeeeeeeeeeo
  deeooooooooooeeo
  dddoeeeeeeeeoddo
  dEEoedoddoddoEEo
  deeoedoddoddoeeo
  deeoedoddoddoeeo
  dddoedoddoddoddo
  dEEoedoddoddoEEo
  deeoedoddoYdoeeo
  deeoedoddoddoeeo
  dddoedoddoddoddo
  dEEoedoddoddoEEo
  deeoedoddoddoeeo
  deeoedoddoddoeeo
  dddttttSSSSSSddo`, L);

export const TILE_VALLEY_ROOF = sprite(16, 16, `
  aEEEaEEEaEEEaEEE
  aEeeaEeeaEeeaEee
  eeeaeeeaeeeaeeea
  aaaaaaaaaaaaaaaa
  EEaEEEaEEEaEEEaE
  eeaEeeaEeeaEeeaE
  eaeeeaeeeaeeeaee
  aaaaaaaaaaaaaaaa
  aEEEaEEEaEEEaEEE
  aEeeaEeeaEeeaEee
  eeeaeeeaeeeaeeea
  aaaaaaaaaaaaaaaa
  EEaEEEaEEEaEEEaE
  eeaEeeaEeeaEeeaE
  eaeeeaeeeaeeeaee
  aaaaaaaaaaaaaaaa`, L);

export const TILE_VALLEY_ROOF_EDGE = sprite(16, 16, `
  aEEEaEEEaEEEaEEE
  aEeeaEeeaEeeaEee
  eeeaeeeaeeeaeeea
  aaaaaaaaaaaaaaaa
  EEaEEEaEEEaEEEaE
  eeaEeeaEeeaEeeaE
  eaeeeaeeeaeeeaee
  aaaaaaaaaaaaaaaa
  aEEEaEEEaEEEaEEE
  aEeeaEeeaEeeaEee
  eeeaeeeaeeeaeeea
  eeeeeeeeeeeeeeee
  eEeEeEeEeEeEeEeE
  aoaeoeaoaeoeaoae
  oooooooooooooooo
  oooooooooooooooo`, L);

export const TILE_VALLEY_FLOOR_WOOD = sprite(16, 16, `
  EEEEEEEEEEEdEEEE
  eeeeeeeeeeedeeee
  eedeeeeeeeedeeee
  dddddddddddddddd
  EEEEdEEEEEEEEEEE
  eeeedeeeeeeeedee
  eeeedeeeeeeeeeee
  dddddddddddddddd
  EEEEEEEEEEEdEEEE
  eeeeeeeeeeedeeee
  eeeeeeedeeedeeee
  dddddddddddddddd
  EEEEdEEEEEEEEEEE
  eeeedeeeeeeeeeee
  edeedeeeeeeeeeee
  dddddddddddddddd`, L);

export const TILE_VALLEY_RUG = sprite(16, 16, `
  YpPpypPpYpPpypPp
  pPpypypPpPpypypP
  PpypppypPpypppyp
  pypppppypypppppy
  ypppppppyppppppp
  pypppppypypppppy
  PpypppypPpypppyp
  pPpypypPpPpypypP
  YpPpypPpYpPpypPp
  pPpypypPpPpypypP
  PpypppypPpypppyp
  pypppppypypppppy
  ypppppppyppppppp
  pypppppypypppppy
  PpypppypPpypppyp
  pPpypypPpPpypypP`, L);

export const TILE_VALLEY_COUNTER = sprite(16, 16, `
  eeeeeeeeeeeeeeee
  EEEEEEEEEEEEEEEE
  EEEEEEEEEEEEEEEE
  EEEeEEEEEEEEEEEE
  EEEEEEEEEEEEEEEE
  EEEEEEEEEEeEEEEE
  EEEEEEEEEEEEEEEE
  eeeeeeeeeeeeeeee
  oooooooooooooooo
  dddddddddddddddd
  deeeodeeeodeeeod
  deeeodeeeodeeeod
  deeeodeeeodeeeod
  doooodoooodooood
  dddddddddddddddd
  oooooooooooooooo`, L);

export const TILE_VALLEY_STONE_WALL = sprite(16, 16, `
  tttttttsttttttts
  tSSSSSSstSSSSSSs
  SSSSSSSsSSSSSSSs
  ssssssssssssssss
  tttstttttttstttt
  SSSstSSSSSSstSSS
  SSSsSSSSSSSsSSSS
  ssssssssssssssss
  tttttttsttttttts
  tSSSSSSstSSSSSSs
  SSSSSSSsSSSSSSSs
  ssssssssssssssss
  tttstttttttstttt
  SSSstSSSSSSstSSS
  SSSsSSSSSSSsSSSS
  ssssssssssssssss`, L);

export const TILE_VALLEY_HEARTH_FIRE_0 = sprite(16, 16, `
  tttttttsttttttts
  tSSSSSSstSSSSSSs
  SSSSSSSsSSSSSSSs
  sTTTTTTTTTTTTTTs
  tttttttttttttttt
  SSssnnnnnnnnssSS
  SSsnnnnnnnnnnsSS
  sssnnbnnnynnnsss
  ttsnbynnyynnnsts
  tSsnbynyYynnnsSs
  SSsnyYyyYYynnsSs
  sssnbyYYYYybnsss
  ttsnbyyYYyybnstt
  SSsnnbbyybbnnsSS
  SSsneeeeeeeensSS
  sssndddoddddnsss`, L);

export const TILE_VALLEY_HEARTH_FIRE_1 = sprite(16, 16, `
  tttttttsttttttts
  tSSSSSSstSSSSSSs
  SSSSSSSsSSSSSSSs
  sTTTTTTTTTTTTTTs
  tttttttttttttttt
  SSssnnnnnnnnssSS
  SSsnnnnnnnnnnsSS
  sssnnnnynnnbnsss
  ttsnnnyynnbynsts
  tSsnnyYynbyynsSs
  SSsnnyYYyyYynsSs
  sssnbyYYYYybnsss
  ttsnbyyYYyybnstt
  SSsnnbbyybbnnsSS
  SSsneeeeeeeensSS
  sssndddoddddnsss`, L);

export const TILE_VALLEY_BED = sprite(16, 16, `
  EEddddddddddddEE
  eeoQQQQQQQQQQoee
  eeoQQQQQQQQQQoee
  ddoQQQQQQQQQQodd
  EEoqqqqqqqqqqoEE
  eeoVVVVVVVVVVoee
  eeovWWWWWWWWwoee
  ddovWWWWWWWWwodd
  EEovvvvvvvvvwoEE
  eeovWWWWWWWWwoee
  eeovWWWWWWWWwoee
  ddovvvvvvvvvwodd
  EEovWWWWWWWWwoEE
  eeovWWWWWWWWwoee
  edovvvvvvvvvwoee
  ddoooooooooooodd`, L);

export const TILE_VALLEY_STONE_FLOOR = sprite(16, 16, `
  TTTTTTTTtSTTTTTt
  TttttttttSTttttt
  tttttttttStttttt
  tttttttttStttttt
  ttttttSttStttttt
  tttttttttStttttt
  tttttttttStttttt
  SSSSSSSSSSSSSSSS
  TTtSTTTTTTTTTTTt
  TttSTttttttttttt
  tttStttttttttttt
  tttSttttttttSttt
  tttStttttttttttt
  tttStttttttttttt
  tttStttttttttttt
  SSSSSSSSSSSSSSSS`, L);

export const TILE_VALLEY_WAYSTONE_TOP = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglggTtSsgggggg
  ggGGGTTSSSsggggg
  ggggTTSSSSSsgggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSsSsSSSsggg
  gggttSsssSSSsggg
  gggttSSsSSSSsglg
  gggttSSSSSSSsGGG
  gggttSsSSsSSsggg
  gglttSssssSSsggg
  gGGttSsSSsSSsggg
  gggttSSSSSSSsggg
  gggttSSssSSSsggg`, L);

export const TILE_VALLEY_WAYSTONE_BASE = sprite(16, 16, `
  gggttSsSSsSSsggg
  gggttSSssSSSsggg
  gggttSSSSSSSsggg
  ggGttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsglg
  gggttSSSSSSSsGGG
  gggttSSSSSSSsggg
  gglttSSSSSSSsggg
  gGGssssssssssGGg
  ggGGGGGGGGGGGGGg
  gggDDDDDDDDDDDgg`, L);

export const TILE_VALLEY_WAYSTONE_TOP_LIT = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglggTtSsgggggg
  ggGGGTTSSSsggggg
  ggggTTSSSSSsgggg
  gggttSSSSSSSsggg
  gggttSSSSSSSsggg
  gggttSySySSSsggg
  gggttyYYYSSSsggg
  gggttSSySSSSsglg
  gggttSSSSSSSsGGG
  gggttSySSySSsggg
  gglttSYYYYySsggg
  gGGttSySSySSsggg
  gggttSSSSSSSsggg
  gggttSSyySSSsggg`, L);

export const TILE_VALLEY_MILL_WALL = sprite(16, 16, `
  ttttttstttttsttt
  tTSSSSstTSSSstTS
  tSSSSSstSSSSstSS
  tSSSSSstSSSSstSS
  ssssssssssssssss
  ttttsttttttstttt
  tTSSstTSSSSstTSS
  tSSSstSSSSSstSSS
  tSSSstSSSSSstSSS
  ssssssssssssssss
  sttttttsttttsttt
  stTSSSSstTSSstTS
  stSSSSSstSSSstSS
  stSSSSSstSSSstSS
  stSSSSSstSSSstSS
  ssssssssssssssss`, L);

export const TILE_VALLEY_WHEEL_TL_0 = sprite(16, 16, `
  ttttttstttttsttt
  tTSSSSstTSdSstTS
  tSSSSSstEddSstSS
  tSSSSSstSEdSeeee
  sssssssssEeeeEEE
  ttttsttteeEEEssE
  tTSSdtTeeEsssssE
  tSSdddeeEssssssE
  tSSEEeeEEEssssss
  ssssseEssEEsssss
  sttteEssssEEssss
  stTSeEsssssEssss
  stSeeEssssssEsss
  stSeEssssssssEoo
  dddeEssssssssoot
  EEEeEEEEEEEEsotT`, L);

export const TILE_VALLEY_WHEEL_TL_1 = sprite(16, 16, `
  ttttttstttttstdt
  tTSSSSstTSSSEddS
  tSSSSSstSSSSEddS
  tSSSSSstSSSSeeee
  sssssEddsseeeEEE
  ttttsEEdeeEEEEss
  tTSSstEeeEsssEEs
  tSSSsteeEssssEEs
  tSSSseeEsssssEEs
  ssssseEsssssssEs
  sdddeEEEEsssssEs
  sEEdeEsEEEssssEs
  stSeeEsssEEsssss
  stSeEssssssEEsoo
  stSeEssssssssoot
  ssseEssssssssotT`, L);

export const TILE_VALLEY_WHEEL_TR_0 = sprite(16, 16, `
  Edttttstttttsttt
  EdSSSSstTSSSstTS
  EdSSSSstSSSSstSS
  eeeesssEdSSSstSS
  EEEeeesEddssssss
  EssEEEeedststttt
  EssssseeessstTSS
  EsssssseeesssSSS
  EsssssseeddssESS
  EssssseesddEEdss
  Esssseesssdddddt
  EssseessssddsssS
  sssessssssdddsss
  ooessssssssddsss
  toossssssssddsss
  ttossssseeeddsss`, L);

export const TILE_VALLEY_WHEEL_TR_1 = sprite(16, 16, `
  ttttttstttttsttt
  tTSSEdstTSSSstTS
  tSSSEdstSSSSstSS
  eeeeddstSSSSstSS
  EEEeeessssssssss
  sssEEEeesstEtttt
  sssssEeeesEdtTSS
  ssssEEseeeddsSSS
  ssssEEsseddssSSS
  sssEEssssddsssss
  sssEssssssddssst
  ssEsssssssddsssS
  ssEsssssssdddEEs
  oossssseeeedddds
  tooseeeeeesddddd
  ttossssssssddsss`, L);

export const TILE_VALLEY_WHEEL_BL_0 = sprite(16, 16, `
  ttteEEEEsssssott
  tTSeEssssssssoot
  tSSeEsssssssseoo
  tSSeeEssssssesss
  sssseEssssEessse
  tdddeEsssEesssse
  tTdEEeesEessssse
  tSESseeeesssssse
  VVVVVVeeeVVVVVVe
  WWWWWWVeddWWWWWe
  wWWWWVWdVddddWwe
  WWWWvvddEWddVddd
  WWWWWWWdEWWWdddd
  WWWWWWWWWWWWWVdE
  WWWWWWWWWWWWvvdE
  WWWWWWWWWWWWWWdE`, L);

export const TILE_VALLEY_WHEEL_BL_1 = sprite(16, 16, `
  ttteEssssssssott
  dddeEsEEEEEEsoot
  tddeEEEEEsssssoo
  tEEeeEsssssssess
  sssseEsssssssess
  tttseEssssssesss
  tTSsseesssseesss
  tSSSseeesseessss
  VVVVddeeeVeeVVVV
  WWWWdEEVddeWWWWW
  wWWWEEWVdVdddWwW
  WWWWWWvvvvdddVdd
  WWWWWWWWWWdddddd
  WWWWWWWWWWdEWWWW
  WWWWWWWWWWdEvWWW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_WHEEL_BR_0 = sprite(16, 16, `
  ttoseeeeeeeddEEE
  toossssssssddddd
  ooessssssssddsss
  sssessssssdddsss
  ssssesssssddssss
  sssseessssddssss
  ssssseessddsssss
  sssssseedddEEssS
  eVVVVVVddddddVVV
  eWWWWWdVdWWdWWWW
  eWWdddddWVWWWWwW
  dddVddEvWWWWWWWw
  ddddWdEWWWWWWWWW
  WWWWWddEWWWWWVWW
  WWWWWdWWWWWWvvvW
  WWWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_WHEEL_BR_1 = sprite(16, 16, `
  ttossssssssddsss
  toossssssssddsss
  ooseessssssddsss
  ssssseesssdddsss
  sesssseeesdddEEs
  sessssseeeddddds
  sesssssssddsssss
  seesssssdddssssS
  VeeVVVVdddVVVVVV
  WeeWWWddVEWWWWWW
  wWeddddddEVWWWwW
  ddddVdvvddEWWWWw
  ddddWWWWWWWWWWWW
  WddEWWWWWWWVWWWW
  WddEWWWWWWvvvWWW
  WdWWWWWWWWWWWWWW`, L);

export const TILE_VALLEY_LEDGE = sprite(16, 16, `
  ggggggggggglgggg
  ggggggggggGGGggg
  ggglgggggggggggg
  ggGGGggggggggggg
  gggggggggggggggg
  gggggggggggggggg
  gggggggggggggggg
  ggggggglgggggggg
  ggggggGGGggggggg
  gggggggggggggglg
  llllllllllllllll
  ddeddddeddddeddd
  dddoddddoddddodd
  oooooooooooooooo
  GGGGGGGGGGGGGGGG
  gggggggggggggggg`, L);

export const TILE_VALLEY_BRAMBLE = sprite(16, 16, `
  ggggggggggglgggg
  gggGDGGDDDGGDggg
  gDDGggGGGGGDDGGg
  DGgDDDEGDDDGGDDD
  DGDDGGDoDGGDDEGG
  DDEGPpDGGDDDGGoD
  GGDopmGDDDEGDDDG
  DDDGGDDDGGDoDGGD
  DGDDDDGDDDPpDDDD
  DDDDEDDDDDpmDDGD
  DDGDDoDGDDDDEDDD
  DEDDDDPpDDDDDoDD
  DDoDDDpmEDDDDDDD
  DDDDDDDDDoDDDDDD
  DDDDDDDDDDDDDDDD
  GGGGGGGGGGGGGGGG`, L);

export const TILE_VALLEY_LANTERN_POST = sprite(16, 16, `
  gggggoooooolgggg
  gggggoYYyyoGGggg
  ggglgoYYyyoggggg
  ggGGGoyyyyoggggg
  gggggoyyyyoggggg
  gggggooooooggggg
  gggggggedggggggg
  gggggggedggggggg
  ggggggGedggggggg
  gggggggedggggglg
  gggggggedggggGGG
  gggggggedggggggg
  gglggggedggggggg
  gGGGgggedglggggg
  gggggGGGGGGGgggg
  gggggggggggggggg`, L);

export const VALLEY_TILES: Record<string, SpriteDef | SpriteDef[]> = {
  grass: TILE_VALLEY_GRASS,
  grass2: TILE_VALLEY_GRASS2,
  flowers: [TILE_VALLEY_FLOWERS_0, TILE_VALLEY_FLOWERS_1],
  dirt: TILE_VALLEY_DIRT,
  tallgrass: [TILE_VALLEY_TALLGRASS_0, TILE_VALLEY_TALLGRASS_1],
  hedge: TILE_VALLEY_HEDGE,
  tree_top: TILE_VALLEY_TREE_TOP,
  tree_trunk: TILE_VALLEY_TREE_TRUNK,
  rock: TILE_VALLEY_ROCK,
  fence: TILE_VALLEY_FENCE,
  sign: TILE_VALLEY_SIGN,
  water: [TILE_VALLEY_WATER_0, TILE_VALLEY_WATER_1, TILE_VALLEY_WATER_2, TILE_VALLEY_WATER_3],
  shore_n: TILE_VALLEY_SHORE_N,
  shore_s: TILE_VALLEY_SHORE_S,
  bridge: TILE_VALLEY_BRIDGE,
  house_wall: TILE_VALLEY_HOUSE_WALL,
  window: TILE_VALLEY_WINDOW,
  door: TILE_VALLEY_DOOR,
  roof: TILE_VALLEY_ROOF,
  roof_edge: TILE_VALLEY_ROOF_EDGE,
  floor_wood: TILE_VALLEY_FLOOR_WOOD,
  rug: TILE_VALLEY_RUG,
  counter: TILE_VALLEY_COUNTER,
  stone_wall: TILE_VALLEY_STONE_WALL,
  hearth_fire: [TILE_VALLEY_HEARTH_FIRE_0, TILE_VALLEY_HEARTH_FIRE_1],
  bed: TILE_VALLEY_BED,
  stone_floor: TILE_VALLEY_STONE_FLOOR,
  waystone_top: TILE_VALLEY_WAYSTONE_TOP,
  waystone_base: TILE_VALLEY_WAYSTONE_BASE,
  waystone_top_lit: TILE_VALLEY_WAYSTONE_TOP_LIT,
  mill_wall: TILE_VALLEY_MILL_WALL,
  wheel_tl: [TILE_VALLEY_WHEEL_TL_0, TILE_VALLEY_WHEEL_TL_1],
  wheel_tr: [TILE_VALLEY_WHEEL_TR_0, TILE_VALLEY_WHEEL_TR_1],
  wheel_bl: [TILE_VALLEY_WHEEL_BL_0, TILE_VALLEY_WHEEL_BL_1],
  wheel_br: [TILE_VALLEY_WHEEL_BR_0, TILE_VALLEY_WHEEL_BR_1],
  ledge: TILE_VALLEY_LEDGE,
  bramble: TILE_VALLEY_BRAMBLE,
  lantern_post: TILE_VALLEY_LANTERN_POST,
};

/** Every tile sprite above, keyed by export name. */
export const TILE_DEFS: Record<string, SpriteDef> = {
  TILE_VALLEY_GRASS,
  TILE_VALLEY_GRASS2,
  TILE_VALLEY_FLOWERS_0,
  TILE_VALLEY_FLOWERS_1,
  TILE_VALLEY_DIRT,
  TILE_VALLEY_TALLGRASS_0,
  TILE_VALLEY_TALLGRASS_1,
  TILE_VALLEY_HEDGE,
  TILE_VALLEY_TREE_TOP,
  TILE_VALLEY_TREE_TRUNK,
  TILE_VALLEY_ROCK,
  TILE_VALLEY_FENCE,
  TILE_VALLEY_SIGN,
  TILE_VALLEY_WATER_0,
  TILE_VALLEY_WATER_1,
  TILE_VALLEY_WATER_2,
  TILE_VALLEY_WATER_3,
  TILE_VALLEY_SHORE_N,
  TILE_VALLEY_SHORE_S,
  TILE_VALLEY_BRIDGE,
  TILE_VALLEY_HOUSE_WALL,
  TILE_VALLEY_WINDOW,
  TILE_VALLEY_DOOR,
  TILE_VALLEY_ROOF,
  TILE_VALLEY_ROOF_EDGE,
  TILE_VALLEY_FLOOR_WOOD,
  TILE_VALLEY_RUG,
  TILE_VALLEY_COUNTER,
  TILE_VALLEY_STONE_WALL,
  TILE_VALLEY_HEARTH_FIRE_0,
  TILE_VALLEY_HEARTH_FIRE_1,
  TILE_VALLEY_BED,
  TILE_VALLEY_STONE_FLOOR,
  TILE_VALLEY_WAYSTONE_TOP,
  TILE_VALLEY_WAYSTONE_BASE,
  TILE_VALLEY_WAYSTONE_TOP_LIT,
  TILE_VALLEY_MILL_WALL,
  TILE_VALLEY_WHEEL_TL_0,
  TILE_VALLEY_WHEEL_TL_1,
  TILE_VALLEY_WHEEL_TR_0,
  TILE_VALLEY_WHEEL_TR_1,
  TILE_VALLEY_WHEEL_BL_0,
  TILE_VALLEY_WHEEL_BL_1,
  TILE_VALLEY_WHEEL_BR_0,
  TILE_VALLEY_WHEEL_BR_1,
  TILE_VALLEY_LEDGE,
  TILE_VALLEY_BRAMBLE,
  TILE_VALLEY_LANTERN_POST,
};
