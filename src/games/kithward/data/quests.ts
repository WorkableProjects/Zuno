import type { KwSave } from "../state/save";

/** Errands and fieldwork (GAME_DESIGN §11, CONTENT_GUIDE "Quests"). Claimed in the Quests tab. Ids are permanent. */
export interface Errand {
  id: string;
  kind: "errand" | "fieldwork";
  title: string;
  giver: string;
  /** One imperative sentence, ≤ 60 chars. */
  step: string;
  done: (s: KwSave) => boolean;
  reward: { coins?: number; item?: string };
  /** Shown once this holds. */
  opens?: (s: KwSave) => boolean;
}

const fb = (s: KwSave, id: string) => !!s.fieldbook[id]?.befriended;
const owns = (s: KwSave, sp: string) => [...s.party, ...s.commons.flat()].some((k) => k.species === sp);
const flag = (s: KwSave, f: string) => s.flags.includes(f);
const after = (n: number) => (s: KwSave) => s.seals >= n;

export const ERRANDS: Errand[] = [
  { id: "miller-rillet", kind: "errand", title: "The slow wheel", giver: "Miller Tam", step: "Befriend a Rillet to clear the mill-race", done: (s) => owns(s, "rillet") || fb(s, "weirling"), reward: { coins: 300 } },
  { id: "nell-pebbit", kind: "errand", title: "Counting stones", giver: "Nell", step: "Befriend a Pebbit for Nell to count", done: (s) => fb(s, "pebbit"), reward: { item: "sweet-snack" } },
  { id: "sodwump-nap", kind: "fieldwork", title: "Mushroom season", giver: "Fieldbook", step: "Befriend a Sodwump", done: (s) => fb(s, "sodwump"), reward: { coins: 200 } },
  { id: "teo-koi", kind: "errand", title: "Lanterns on the water", giver: "Teo", step: "Befriend a Glimmerkoi at Lantern Ford", done: (s) => fb(s, "glimmerkoi"), reward: { item: "silver-knot" }, opens: after(1) },
  { id: "ilse-fog", kind: "errand", title: "Fog on the boardwalk", giver: "Boatwright Ilse", step: "Befriend a Fogsnout in Reedmarsh", done: (s) => fb(s, "fogsnout"), reward: { coins: 600 }, opens: after(1) },
  { id: "wyn-night", kind: "fieldwork", title: "Night humming", giver: "Angler Wyn", step: "Befriend a Hummoth after dusk", done: (s) => fb(s, "hummoth"), reward: { item: "wake-bell" }, opens: after(2) },
  { id: "lark-button", kind: "errand", title: "The shiny button", giver: "Lark", step: "Befriend a Rookrattle in Bellmere", done: (s) => fb(s, "rookrattle"), reward: { item: "lucky-pebble" }, opens: after(2) },
  { id: "cass-bell", kind: "errand", title: "Ring true", giver: "Founder Cass", step: "Ripen a Hummoth into a Belfry", done: (s) => fb(s, "belfry"), reward: { item: "bell-bead" }, opens: after(2) },
  { id: "bel-quills", kind: "fieldwork", title: "Lights in the ferns", giver: "Forager Bel", step: "Befriend a Quillamp at dusk", done: (s) => fb(s, "quillamp"), reward: { item: "ember-charm" }, opens: after(3) },
  { id: "dov-cairn", kind: "errand", title: "Old mine paths", giver: "Miner Dov", step: "Befriend or ripen a Cairnback", done: (s) => fb(s, "cairnback"), reward: { coins: 1200 }, opens: after(3) },
  { id: "fen-kestrill", kind: "errand", title: "Open jars", giver: "Harbourmaster Fen", step: "Befriend a Kestrill on the cliffs", done: (s) => fb(s, "kestrill"), reward: { item: "kite-feather" }, opens: after(4) },
  { id: "lamplit-photo", kind: "fieldwork", title: "Lamplight", giver: "Fieldbook", step: "Meet a Lamplit kith anywhere", done: (s) => Object.values(s.fieldbook).some((e) => e.lamplit), reward: { item: "heartknot" }, opens: (s) => flag(s, "story.starter") },
];
export const errandOpen = (s: KwSave, e: Errand) => !e.opens || e.opens(s);
export const errandClaimed = (s: KwSave, e: Errand) => s.flags.includes(`quest.${e.id}.done`);
