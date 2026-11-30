import type { Move } from "./types";

/** Vertical-slice moves. Ids are permanent. */
export const MOVES: Move[] = [
  { id: "tackle", name: "Tackle", affinity: "none", kind: "force", power: 35, accuracy: 100, verve: 0, priority: 0, target: "foe", text: "A plain shove with the whole body." },
  { id: "glare", name: "Glare", affinity: "none", kind: "status", power: 0, accuracy: 90, verve: 2, priority: 0, target: "foe", effect: [{ kind: "status", status: "daunted", chance: 1 }], text: "A hard stare that leaves the target Daunted." },
  { id: "brace", name: "Brace", affinity: "none", kind: "status", power: 0, accuracy: 0, verve: 3, priority: 0, target: "self", effect: [{ kind: "stage", who: "self", stage: "grd", by: 1 }], text: "Plants its feet and raises its Guard." },
  { id: "struggle", name: "Struggle", affinity: "none", kind: "force", power: 25, accuracy: 0, verve: 0, priority: 0, target: "foe", text: "Out of Verve, it flails and hurts itself a little." },

  { id: "wickflare", name: "Wickflare", affinity: "ember", kind: "knack", power: 50, accuracy: 95, verve: 6, priority: 0, target: "foe", tile: "embers", text: "Flares its wick at the target and leaves Embers on their side." },
  { id: "scorch-paw", name: "Scorch Paw", affinity: "ember", kind: "force", power: 45, accuracy: 100, verve: 4, priority: 0, target: "foe", effect: [{ kind: "status", status: "scorch", chance: 0.2 }], text: "A sooty swipe that may Scorch." },
  { id: "soot-puff", name: "Soot Puff", affinity: "ember", kind: "knack", power: 30, accuracy: 100, verve: 4, priority: 0, target: "foes", text: "A warm cloud of soot over both foes." },

  { id: "frond-shield", name: "Frond Shield", affinity: "bloom", kind: "status", power: 0, accuracy: 0, verve: 5, priority: 0, target: "side", tile: "thicket", effect: [{ kind: "stage", who: "self", stage: "grd", by: 1 }], text: "Raises its fern ears, grows a Thicket on its own side and braces." },
  { id: "leaf-nip", name: "Leaf Nip", affinity: "bloom", kind: "force", power: 40, accuracy: 100, verve: 3, priority: 0, target: "foe", text: "A quick bite with leaf-sharp teeth." },
  { id: "spore-nap", name: "Spore Nap", affinity: "bloom", kind: "status", power: 0, accuracy: 75, verve: 6, priority: 0, target: "foe", effect: [{ kind: "status", status: "drowsy", chance: 1 }], text: "Shakes out sleepy spores. The target turns Drowsy." },

  { id: "ripple-step", name: "Ripple Step", affinity: "tide", kind: "knack", power: 45, accuracy: 100, verve: 5, priority: 0, target: "foe", tile: "puddle", text: "Skips across the target in rings of water and leaves a Puddle on their side." },
  { id: "splash-jab", name: "Splash Jab", affinity: "tide", kind: "force", power: 40, accuracy: 100, verve: 3, priority: 1, target: "foe", text: "A fast wet jab that goes first." },

  { id: "curl-up", name: "Curl Up", affinity: "stone", kind: "status", power: 0, accuracy: 0, verve: 3, priority: 0, target: "self", effect: [{ kind: "stage", who: "self", stage: "grd", by: 2 }], text: "Rolls into a pebble. Guard rises sharply." },
  { id: "pebble-toss", name: "Pebble Toss", affinity: "stone", kind: "force", power: 45, accuracy: 95, verve: 4, priority: 0, target: "foe", text: "Flicks a pebble with a back leg." },
  { id: "sod-slam", name: "Sod Slam", affinity: "stone", kind: "force", power: 55, accuracy: 90, verve: 6, priority: 0, target: "foe", text: "Flops its whole turf body down on the target." },
];

const byId = new Map(MOVES.map((m) => [m.id, m]));
export const moveById = (id: string): Move | undefined => byId.get(id);
export const hasMove = (id: string): boolean => byId.has(id);
