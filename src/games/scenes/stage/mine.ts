import { getPlayStats } from "../../../lib/playStats";
import { readIndex } from "../../gridiron/gmSave";
import { FISH_KEY } from "./fishKey";
import type { Personal } from "./painter";

/** What a scene shows of you: the games you played, your team's colors, the fish you caught. */
export function mineIn(game: string): Personal {
  const count = getPlayStats()[game]?.sessions ?? 0;
  if (game === "gridiron") {
    const last = readIndex().filter((s) => !s.corrupt).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    return last ? { count: 9, colors: last.colors } : { count };
  }
  if (game === "tidewater") {
    try {
      return { count: Math.max(0, Math.floor(Number(localStorage.getItem(FISH_KEY)) || 0)) };
    } catch {
      return { count: 0 };
    }
  }
  return { count };
}
