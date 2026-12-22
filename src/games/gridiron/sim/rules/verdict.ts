/** How a review can end, and how an assistant upstairs would rate a challenge. No physics needed, so the engine can use it. */
export type Verdict = "confirmed" | "stands" | "overturned";

/** `skill` 0 to 1: a sharp staff reads the replay right, a poor one hedges. */
export function chanceOf(verdict: Verdict, skill: number): { chance: number; say: string } {
  const truth = verdict === "overturned" ? 0.94 : verdict === "stands" ? 0.3 : 0.05;
  const chance = truth * (0.45 + 0.55 * skill) + 0.35 * (0.55 - 0.55 * skill);
  return { chance, say: chance > 0.6 ? "I like our chances. Throw the flag." : chance > 0.33 ? "It's close. It could go either way." : "I wouldn't. It looks like they got it right." };
}
