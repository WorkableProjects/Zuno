import type { Item } from "./types";

/** Vertical-slice items. Ids are permanent. */
export const ITEMS: Item[] = [
  { id: "plain-knot", name: "Plain Knot", pocket: "knots", price: 200, sell: 100, use: "battle", effect: { kind: "knot", mult: 1 }, text: "A cord charm, woven plain. Offered to a kith that trusts you." },
  { id: "sweet-snack", name: "Honey Crumb", pocket: "snacks", price: 50, sell: 25, use: "battle", effect: { kind: "snack", taste: "sweet" }, text: "A sweet crumb. Some kith love it." },
  { id: "salty-snack", name: "Salt Biscuit", pocket: "snacks", price: 50, sell: 25, use: "battle", effect: { kind: "snack", taste: "salty" }, text: "A salty biscuit. Some kith love it." },
  { id: "bitter-snack", name: "Bark Chew", pocket: "snacks", price: 50, sell: 25, use: "battle", effect: { kind: "snack", taste: "bitter" }, text: "A bitter chew. Some kith love it." },
  { id: "tonic", name: "Tonic", pocket: "snacks", price: 100, sell: 50, use: "both", effect: { kind: "heal", hp: 20 }, text: "Restores 20 HP." },
  { id: "verve-tonic", name: "Verve Tea", pocket: "snacks", price: 150, sell: 75, use: "both", effect: { kind: "verve", frac: 0.5 }, text: "Restores half of a kith's Verve." },
  { id: "panacea", name: "Panacea", pocket: "cures", price: 250, sell: 125, use: "both", effect: { kind: "cure", status: "all" }, text: "Cures any status." },
  { id: "wardens-lantern", name: "Warden's Lantern", pocket: "keepsakes", price: 0, sell: 0, use: "key", effect: { kind: "key" }, text: "Your teacher's lantern. Its light shows a kith's Want." },
  // Phase 2
  { id: "braided-knot", name: "Braided Knot", pocket: "knots", price: 600, sell: 300, use: "battle", effect: { kind: "knot", mult: 1.3 }, text: "Three cords braided tight. Kith trust it more readily." },
  { id: "silver-knot", name: "Silver Knot", pocket: "knots", price: 1500, sell: 750, use: "battle", effect: { kind: "knot", mult: 1.7 }, text: "A knot with silver thread. Hard to refuse." },
  { id: "heartknot", name: "Heartknot", pocket: "knots", price: 0, sell: 0, use: "battle", effect: { kind: "knot", mult: 1, heart: true }, text: "Woven by a Warden. Works as if the kith fully trusted you." },
  { id: "feast", name: "Hearth Feast", pocket: "snacks", price: 200, sell: 100, use: "battle", effect: { kind: "snack", taste: "any" }, text: "A little of everything. Every kith's favourite." },
  { id: "tonic-plus", name: "Strong Tonic", pocket: "snacks", price: 300, sell: 150, use: "both", effect: { kind: "heal", hp: 60 }, text: "Restores 60 HP." },
  { id: "tonic-full", name: "Kettle Tonic", pocket: "snacks", price: 800, sell: 400, use: "both", effect: { kind: "heal", hp: 9999 }, text: "Restores all HP." },
  { id: "cool-salve", name: "Cool Salve", pocket: "cures", price: 80, sell: 40, use: "both", effect: { kind: "cure", status: "scorch" }, text: "Cures Scorch." },
  { id: "dry-cloth", name: "Dry Cloth", pocket: "cures", price: 80, sell: 40, use: "both", effect: { kind: "cure", status: "soak" }, text: "Cures Soak." },
  { id: "calm-tea", name: "Calm Tea", pocket: "cures", price: 80, sell: 40, use: "both", effect: { kind: "cure", status: "jitter" }, text: "Cures Jitter." },
  { id: "wake-bell", name: "Wake Bell", pocket: "cures", price: 80, sell: 40, use: "both", effect: { kind: "cure", status: "drowsy" }, text: "Cures Drowsy." },
  { id: "pruning-knife", name: "Pruning Knife", pocket: "cures", price: 80, sell: 40, use: "both", effect: { kind: "cure", status: "rooted" }, text: "Cures Rooted." },
  { id: "quiet-bell", name: "Quiet Bell", pocket: "cures", price: 350, sell: 175, use: "field", effect: { kind: "quiet", steps: 300 }, text: "Wild kith within 6 tiles turn away for 300 steps." },
  { id: "ember-charm", name: "Ember Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "ember" }, text: "Held: Ember moves hit 10% harder." },
  { id: "tide-charm", name: "Tide Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "tide" }, text: "Held: Tide moves hit 10% harder." },
  { id: "bloom-charm", name: "Bloom Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "bloom" }, text: "Held: Bloom moves hit 10% harder." },
  { id: "gale-charm", name: "Gale Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "gale" }, text: "Held: Gale moves hit 10% harder." },
  { id: "stone-charm", name: "Stone Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "stone" }, text: "Held: Stone moves hit 10% harder." },
  { id: "hum-charm", name: "Hum Charm", pocket: "trinkets", price: 1000, sell: 500, use: "held", effect: { kind: "boost", affinity: "hum" }, text: "Held: Hum moves hit 10% harder." },
  { id: "moss-pad", name: "Moss Pad", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "guard" }, text: "Held: takes 10% less damage." },
  { id: "wick-stub", name: "Wick Stub", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "verve" }, text: "Held: regains 2 Verve at the end of each turn." },
  { id: "kite-feather", name: "Kite Feather", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "speed" }, text: "Held: Speed is 10% higher." },
  { id: "lucky-pebble", name: "Lucky Pebble", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "crit" }, text: "Held: clean hits come twice as often." },
  { id: "dew-vial", name: "Dew Vial", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "regen" }, text: "Held: heals 1/16 of its HP at the end of each turn." },
  { id: "bell-bead", name: "Bell Bead", pocket: "trinkets", price: 1200, sell: 600, use: "held", effect: { kind: "held", what: "wake" }, text: "Held: can't be made Drowsy." },
  { id: "trial-seal", name: "Trial Seals", pocket: "keepsakes", price: 0, sell: 0, use: "key", effect: { kind: "key" }, text: "The seals of the Waystone Trials you have passed." },
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string): Item | undefined => byId.get(id);
export const hasItem = (id: string): boolean => byId.has(id);
