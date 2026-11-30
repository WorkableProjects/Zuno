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
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string): Item | undefined => byId.get(id);
export const hasItem = (id: string): boolean => byId.has(id);
