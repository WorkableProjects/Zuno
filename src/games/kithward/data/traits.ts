import type { Trait } from "./types";

/** Passive traits. Each species can roll one of its listed traits at Accord. */
export const TRAITS: Trait[] = [
  { id: "kindling", name: "Kindling", text: "Its own-affinity moves hit 1.3× harder below a third of its HP." },
  { id: "steady-wick", name: "Steady Wick", text: "Can't be Scorched." },
  { id: "deep-roots", name: "Deep Roots", text: "Heals 1/16 of its HP at the end of each turn." },
  { id: "thick-moss", name: "Thick Moss", text: "Takes 10% less damage from Force moves." },
  { id: "light-step", name: "Light Step", text: "Moves cost 1 less Verve (never below 0)." },
  { id: "rain-coat", name: "Rain Coat", text: "Can't be Daunted." },
  { id: "shell", name: "Shell", text: "Takes 10% less damage from Force moves." },
  { id: "heavy-sleeper", name: "Heavy Sleeper", text: "Rest restores 60% Verve instead of 40%." },
];
const byId = new Map(TRAITS.map((t) => [t.id, t]));
export const traitById = (id: string): Trait | undefined => byId.get(id);
