/**
 * The crest of every school, put together from the shapes, pictures and letters of the logo maker: always the same one for the same
 * school, and never one of a pro club's. A college has a shape, its mascot and its letters. A high school has what fits on a T-shirt.
 */
import type { CrestDesign, CrestLayer } from "../gmCrestDesign";
import { hashSeed } from "../gmRandom";

const ICON: Array<[RegExp, string]> = [
  [/light|lantern|lookout|fire|flame|kiln|smelt/i, "flame"], [/marin|patrol|shipw|surfmen|foghorn/i, "anchor"], [/riverb|ferry|barge|rapid|paddl|wave|seal|whaler|otter|shrimp|ray/i, "wave"], [/marlin|shark/i, "fin"],
  [/thunder|storm|circuit|charger|trembl|weld/i, "bolt"], [/tern|heron|bobwhite|falcon|hawk|pelican|egret|owl|kestrel|condor|swift|bird/i, "bird"], [/barnstorm|weathervane/i, "wing"], [/ram|bison|mule|longhorn|bull(?!dog)/i, "bull"],
  [/fox|panther|lynx|badger|coyote|wildcat|tiger|cougar|bobcat|bulldog|jackrabbit|frog/i, "paw"], [/gator|sidewinder|snake/i, "snake"], [/lancer|sentr|cadet|general|knight/i, "sword"], [/quarry|drill|gearm|millw|railm|clockm|roughneck|loggerh/i, "gear"], [/miner|sawyer|woodsm|logger|shipwright/i, "axe"],
  [/prospect|granite|climb|avalanche|yodel/i, "mountain"], [/icebreak|frost/i, "snow"], [/pick|yucca|harvest|thresh|plow|vint|farm/i, "tree"], [/pioneer|trader|drover|outrider|rover|wayfar|ranger|rider|trotter|mustang|stallion/i, "wheel"], [/twist|dune|comet|rocket|sun/i, "sun"],
  [/king|giant|usher|tollm/i, "crown"], [/bell|drum|trumpet|bandsm|phantom/i, "star"], [/bee|hornet/i, "burst"],
];
const PLATE = ["shield", "circle", "hex", "keystone", "badge", "crest", "home", "diamond", "oval"] as const, SMALL = ["none", "circle", "none", "football", "shield"] as const;
/** The letters on the helmet: GC for Gulf Coast, W for Wheatland. */
const letters = (name: string) => { const w = name.replace(/&/g, " ").split(/[\s.]+/).filter(Boolean); return (w.length > 1 ? w.map((x) => x[0]).join("") : name[0]).toUpperCase().slice(0, 3); };
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
export function schoolMark(s: { name: string; mascot: string; colors: [string, string] }, level: "hs" | "college"): CrestDesign {
  const h = hashSeed("mark", s.name, s.mascot), icon = ICON.find(([r]) => r.test(s.mascot))?.[1] ?? "star", text = letters(s.name), wide = text.length > 1 ? 1 : 0;
  const word = (x: number, y: number, size: number, ink: CrestLayer["ink"], edge: CrestLayer["edge"], width = 3): CrestLayer => ({ art: `text:${text}`, ink, ...(edge ? { edge, width } : {}), x, y, size });
  const pic = (x: number, y: number, size: number, ink: CrestLayer["ink"], edge?: CrestLayer["edge"], width = 0): CrestLayer => ({ art: `icon:${icon}`, ink, ...(edge ? { edge, width } : {}), x, y, size });
  if (level === "hs") {
    const plate = SMALL[h % SMALL.length];
    // Half of them are a letter, half of them the animal with a letter on it.
    if (h % 3 === 0) return { layers: [...(plate === "none" ? [] : [{ art: `shape:${plate}`, ink: "primary", edge: "secondary", width: 4, x: 50, y: 50, size: 92 } as CrestLayer]), word(50, 50, plate === "none" ? (wide ? 92 : 78) : wide ? 60 : 46, plate === "none" ? "primary" : "light", plate === "none" ? "secondary" : "dark", plate === "none" ? 6 : 3)] };
    return { layers: [pic(50, 46, 88, "primary", "secondary", 5), word(50, 64, wide ? 52 : 34, "light", "dark", 5)] };
  }
  // On the dark plate the animal has to show, and so do letters on a white ribbon.
  const show: CrestLayer["ink"] = light(s.colors[1]) < 0.4 ? "light" : "secondary", ink: CrestLayer["ink"] = light(s.colors[0]) > 0.55 ? "dark" : "primary", over: CrestLayer["ink"] = Math.abs(light(s.colors[0]) - light(s.colors[1])) < 0.2 ? "light" : "secondary";
  const plate = PLATE[h % PLATE.length], how = Math.floor(h / 11) % 3, base: CrestLayer[] = [{ art: `shape:${plate}`, ink: "primary", edge: "secondary", width: 5, x: 50, y: 50, size: 96 }];
  if (how === 0) return { layers: [...base, { art: `shape:${plate}`, ink: "dark", x: 50, y: 50, size: 80 }, pic(50, 38, 40, show), word(50, 71, wide ? 42 : 24, "light", "dark", 2)] };
  if (how === 1) return { layers: [...base, pic(50, 47, 62, over, "dark", 3), { art: "shape:ribbon", ink: "light", edge: "dark", width: 3, x: 50, y: 74, size: 92, stretch: 1.04 }, word(50, 74, wide ? 32 : 17, ink, undefined, 0)] };
  return { layers: [...base, word(50, 50, wide ? 74 : 52, "light", "dark", 5), pic(78, 77, 34, "secondary", "dark", 4)] };
}
