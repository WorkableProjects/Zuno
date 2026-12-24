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

const MOVE_WORDS: Partial<Record<MoveName, string>> = {
  juke: " after a juke", spin: " after a spin move", stiffarm: " behind a stiff-arm", hurdle: ", hurdling a tackler", truck: ", running through a tackler", slip: ", slipping on the cut", bighit: ", stopped by a huge hit", gangtackle: ", gang tackled", laststand: ", caught by the last man",
  hesitate: " after a hesitation move", dive: " on a dive", reach: ", reaching the ball out", slide: " and a slide", stepout: " and out of bounds",
  pumpfake: " after a pump fake", onehand: " on a one-handed catch", jumpcut: " after a jump cut", sidearm: " on a sidearm throw", jumpthrow: " on a jump throw", divethrow: " on a throw as he went down",
  divecatch: " on a diving catch", jumpcatch: " on a leaping catch", toetap: " on a toe-tap catch",
};
/** Worth a mention even when the play went nowhere. */
const ANY_GAIN: MoveName[] = ["hurdle", "slide", "stepout", "divecatch", "jumpcatch", "toetap", "onehand", "sidearm", "jumpthrow", "divethrow"];

/** `off` and `def` are the names on the field, in lineup order. `passer` is who threw it. */
export function describePlay(o: PlayOutcome, call: OffCall, off: string[], def: string[], more: { passer?: number; tackler?: number; assist?: number; handoff?: number; flea?: boolean; move?: MoveName | null } = {}): string {
  const who = (i: number | undefined, list: string[]) => (i !== undefined ? (list[i] ?? "") : "");
  const passer = who(more.passer ?? 0, off);
  const target = who(o.targetIdx, off);
  const runner = who(o.carrierIdx ?? 6, off);
  const by = who(o.tacklerIdx, def);
  const stop = by && !o.touchdown ? `, ${by} on the tackle` : "";
  // Only when it fits how the play was ruled in the end.
  const did = more.move && (o.yards >= 3 || ANY_GAIN.includes(more.move)) ? (MOVE_WORDS[more.move] ?? "") : "";
  switch (o.kind) {
    // On an option the ball may go the other way from the call: the back inside when it is handed off.
    case "run": if ((o.carrierIdx ?? 6) !== 0 && (call.concept === "Read Keep" || call.concept.startsWith("RPO"))) call = { ...call, gap: "A" };
      return `${runner} ${call.concept === "Tush Push" ? "is pushed" : call.concept === "Sneak" ? "sneaks" : "runs"} ${dirWord(call)} for ${yardText(o.yards)}${did}${stop}`;
    case "scramble": return `${runner} scrambles for ${yardText(o.yards)}${did}${stop}`;
    case "sack": return `${runner} sacked by ${who(o.defenderIdx, def)} for ${yardText(o.yards)}`;
    case "complete": return `${passer} pass ${depthWord(o.airYards ?? 0)} to ${target} for ${yardText(o.yards)}${did}${stop}`;
    case "incomplete": return `${passer} pass ${depthWord(o.airYards ?? 0)} to ${target} incomplete${o.dropped ? ", dropped" : o.deflected && o.defenderIdx !== undefined ? `, broken up by ${who(o.defenderIdx, def)}` : ""}`;
    case "interception": return `${passer} pass ${depthWord(o.airYards ?? 0)} intended for ${target} INTERCEPTED by ${who(o.defenderIdx, def)}${o.defTouchdown ? ", returned for a TOUCHDOWN" : `, returned ${o.returnYards ?? 0} yards`}`;
    case "fumble": return o.targetIdx !== undefined ? `${passer} pass to ${target} for ${yardText(o.yards)}` : `${runner} carries for ${yardText(o.yards)}`;
    case "kneel": return `${runner || off[0]} kneels`;
    case "spike": return `${off[0]} spikes the ball`;
    default: return "";
  }
}
