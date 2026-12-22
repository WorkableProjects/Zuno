/** One plain sentence for a finished play, from its result alone. */
import type { OffCall, PlayOutcome } from "./gmTypes";
import type { MoveName } from "./sim/log/playlog";

export const yardText = (y: number) => (y === 0 ? "no gain" : y < 0 ? `a loss of ${-y}` : `${y} yard${y === 1 ? "" : "s"}`);
export function dirWord(off: Pick<OffCall, "gap" | "side">): string {
  if (off.gap === "A") return "up the middle";
  if (off.gap === "B") return off.side === -1 ? "left guard" : "right guard";
  if (off.gap === "C") return off.side === -1 ? "left tackle" : "right tackle";
  return off.side === -1 ? "around left end" : "around right end";
}
const depthWord = (air: number) => (air >= 16 ? "deep" : air >= 8 ? "over the middle" : air <= 0 ? "behind the line" : "short");

/** `off` and `def` are the names on the field, in lineup order. `passer` is who threw it. */
export function describePlay(o: PlayOutcome, call: OffCall, off: string[], def: string[], more: { passer?: number; tackler?: number; assist?: number; handoff?: number; flea?: boolean; moves?: MoveName[] } = {}): string {
  const who = (i: number | undefined, list: string[]) => (i !== undefined ? (list[i] ?? "") : "");
  const passer = who(more.passer ?? 0, off);
  const target = who(o.targetIdx, off);
  const runner = who(o.carrierIdx ?? 6, off);
  const by = who(o.tacklerIdx, def);
  const stop = by && !o.touchdown ? `, ${by} on the tackle` : "";
  const move = more.moves?.find((m) => ["juke", "spin", "stiffarm", "hurdle", "truck", "hesitate", "dive", "reach", "slide", "stepout"].includes(m));
  const moveWord: Partial<Record<MoveName, string>> = {
    juke: "cuts on a juke", spin: "spins away", stiffarm: "gets free with a stiff-arm", hurdle: "hurdles the tackler",
    truck: "trucks through contact", hesitate: "hesitates and finds room", dive: "dives forward",
    reach: "reaches for the line", slide: "slides down", stepout: "steps out of bounds",
  };
  const withMove = (line: string) => move && moveWord[move] ? `${line}; ${moveWord[move]}` : line;
  switch (o.kind) {
    case "run": return withMove(`${runner} ${call.concept === "Sneak" ? "sneaks" : "runs"} ${dirWord(call)} for ${yardText(o.yards)}${stop}`);
    case "scramble": return withMove(`${runner} scrambles for ${yardText(o.yards)}${stop}`);
    case "sack": return `${runner} sacked by ${who(o.defenderIdx, def)} for ${yardText(o.yards)}`;
    case "complete": return `${passer} pass ${depthWord(o.airYards ?? 0)} to ${target} for ${yardText(o.yards)}${stop}`;
    case "incomplete": return `${passer} pass ${depthWord(o.airYards ?? 0)} to ${target} incomplete${o.dropped ? ", dropped" : o.deflected && o.defenderIdx !== undefined ? `, broken up by ${who(o.defenderIdx, def)}` : ""}`;
    case "interception": return `${passer} pass ${depthWord(o.airYards ?? 0)} intended for ${target} INTERCEPTED by ${who(o.defenderIdx, def)}${o.defTouchdown ? ", returned for a TOUCHDOWN" : `, returned ${o.returnYards ?? 0} yards`}`;
    case "fumble": return o.targetIdx !== undefined ? `${passer} pass to ${target} for ${yardText(o.yards)}` : `${runner} carries for ${yardText(o.yards)}`;
    case "kneel": return `${runner || off[0]} kneels`;
    case "spike": return `${off[0]} spikes the ball`;
    default: return "";
  }
}
