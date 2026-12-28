import { useEffect, useRef } from "react";
import { reportEvent } from "../achievements";
import { getRoom } from "../room";
import type { Night } from "./party";

/** What each game remembers of tonight, for each room, or for this screen. Closing Zuno ends the night. */
const nights = new Map<string, Night>();
export function nightOf(game: string, room = getRoom()?.path ?? "here"): Night {
  const key = `${game} ${room}`;
  let n = nights.get(key);
  if (!n) nights.set(key, (n = {}));
  return n;
}

/** Watches a game and reports what happens in it. `read` is one of the functions in party.ts. */
export function useFeats<T>(game: string, now: T | null | undefined, me: string | null, read: (a: T | null, b: T, me: string | null, night: Night) => string[]): void {
  const was = useRef<T | null>(null);
  useEffect(() => {
    if (!now || now === was.current) return;
    const before = was.current;
    was.current = now;
    try {
      for (const id of new Set(read(before, now, me, nightOf(game)))) reportEvent(game, id);
    } catch {
      /* trophies are optional */
    }
  });
}
