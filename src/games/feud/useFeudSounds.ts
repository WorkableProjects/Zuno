import { reportEvent } from "../../lib/achievements";
import { useSoundOnChange } from "../../lib/useGameSounds";
import type { FeudOnline } from "./feudEngine";

type Watched = Pick<FeudOnline, "phase" | "strikes" | "board" | "round" | "guesser"> & {
  /** Set by screens that skip the online "show" step: the board was cleared. */
  cleared?: boolean;
};

/**
 * Answer reveal, strike and round-win sounds. A board cleared with no strikes
 * counts as a sweep. Pass `me` on a phone to chime when it becomes your turn.
 */
export function useFeudSounds(game: Watched, me?: string | null): void {
  const found = game.board.filter(Boolean).length;
  useSoundOnChange(`${game.phase}|${game.strikes}|${found}|${game.board.length}|${game.round}`, (a, b) => {
    const [p0, s0, f0, , r0] = a.split("|");
    const [p1, s1, f1, len1, r1] = b.split("|");
    if (p1 === "roundEnd" && p0 !== "roundEnd") {
      const cleared = game.cleared ?? (Number(len1) > 0 && Number(f0) === Number(len1));
      if (cleared) reportEvent("feud", "cleared");
      if (cleared && Number(s1) === 0) reportEvent("feud", "sweep");
      return cleared ? "win" : Number(f1) > Number(f0) ? "reveal" : null;
    }
    if (Number(r1) === Number(r0) && p1 !== "roundEnd" && Number(f1) > Number(f0)) return "reveal";
    if (Number(r1) === Number(r0) && Number(s1) > Number(s0)) return "wrong";
    if (p1 !== p0 && p1 === "over") return "applause";
    if (p1 !== p0 && p1 === "guess" && me != null && game.guesser === me) return "turn";
    return null;
  });
}
