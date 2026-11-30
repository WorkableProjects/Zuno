/** Shared map legend: one char per tile kind (world/tiles.ts). */
export const LEGEND: Record<string, string> = {
  ".": "grass", ",": "grass2", "*": "flowers", "=": "dirt", g: "tallgrass", h: "hedge", T: "tree", r: "rock", f: "fence", S: "sign",
  "~": "water", n: "shore_n", s: "shore_s", b: "bridge", W: "wall", w: "window", D: "door", d: "door_shut", R: "roof", e: "roof_edge",
  o: "floor", u: "rug", c: "counter", H: "hearth", z: "bed", K: "wall", F: "stone_floor", Q: "stone_wall",
  y: "waystone_top", Y: "waystone_base", A: "wheel_tl", B: "wheel_tr", C: "wheel_bl", E: "wheel_br", M: "mill", l: "ledge", x: "bramble", L: "lantern", k: "dark",
};
