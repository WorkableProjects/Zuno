import { reportEvent } from "../../lib/achievements";
import { useSoundOnChange } from "../../lib/useGameSounds";
import type { DrawOnline } from "./drawEngine";

type Watched = Pick<DrawOnline, "phase" | "chat" | "drawer">;

/**
 * Brush start when a turn begins drawing, a chime for each correct guess, a
 * buzzer when time runs out, and a fanfare at the end. A correct guess counts as
 * a guessed drawing for the achievement: pass `me` on a phone to report it only
 * for the drawer, or leave it out on a shared screen.
 */
export function useDrawItSounds(game: Watched, me?: string | null): void {
  const last = game.chat[game.chat.length - 1];
  const timeUp = game.phase === "reveal" && game.chat.some((l, i) => i >= game.chat.length - 3 && l.kind === "system" && l.text.startsWith("Time's up"));
  useSoundOnChange(`${game.phase}|${last?.id ?? 0}|${last?.kind ?? ""}|${last?.by ?? ""}|${timeUp ? 1 : 0}`, (a, b) => {
    const [p0, i0] = a.split("|");
    const [p1, i1, k1, , t1] = b.split("|");
    if (p1 !== p0) return p1 === "draw" ? "turn" : p1 === "reveal" ? (t1 === "1" ? "timeUp" : "reveal") : p1 === "over" ? "win" : null;
    if (i1 !== i0 && k1 === "correct") {
      if (me == null || game.drawer === me) reportEvent("drawit", "guessed");
      return "correct";
    }
    return null;
  });
}
