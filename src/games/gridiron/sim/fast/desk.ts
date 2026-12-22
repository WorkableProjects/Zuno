/**
 * Working notes that belong to one game: lineups, matchup tables, what the staffs have noticed. They sit on the game itself
 * under one hidden key, so saves, copies and snapshots never see them and they vanish with the game. (WeakMaps would do the
 * same job, but they keep every finished game alive until the next full garbage collection, which doubles the cost of a season.)
 * Each kind of note has its own numbered place on the desk, which is much quicker to reach than a key of its own.
 */
const DESK = Symbol("desk");
type Desk = Record<symbol, unknown[] | undefined>;
let places = 0;
export function noteKey<T extends object>(): { get: (g: object) => T | undefined; set: (g: object, v: T) => T } {
  const place = places++;
  return {
    get: (g) => (g as Desk)[DESK]?.[place] as T | undefined,
    set: (g, v) => {
      let desk = (g as Desk)[DESK];
      if (!desk) Object.defineProperty(g, DESK, { value: (desk = new Array<unknown>(places).fill(undefined)), enumerable: false, configurable: true, writable: true });
      desk![place] = v;
      return v;
    },
  };
}
