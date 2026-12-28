/** Works out the week's other games in the background, one at a time, and reports how they stand at a given moment. */
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Career, ScheduledGame } from "../gmTypes";
import { leagueGame, otherGames, scoreAt, type LeagueGame, type LeagueScore } from "./league";

export function useLeagueScores(c: Career, game: ScheduledGame): ((at: number) => LeagueScore[]) & { games: () => LeagueGame[] } {
  const games = useRef<LeagueGame[]>([]);
  useEffect(() => {
    const todo = otherGames(c, game);
    games.current = [];
    let id = 0;
    const next = () => {
      const g = todo.shift();
      if (!g) return;
      games.current.push(leagueGame(c, g));
      id = window.setTimeout(next, 140);
    };
    id = window.setTimeout(next, 900);
    return () => window.clearTimeout(id);
    // The other games are fixed once this one starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);
  const read = useCallback((at: number) => games.current.map((g) => scoreAt(g, at)), []);
  return useMemo(() => Object.assign(read, { games: () => games.current }), [read]);
}
