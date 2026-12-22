/**
 * Working notes that belong to one game: lineups, matchup tables, what the staffs have noticed. They sit on the game itself
 * under hidden keys, so saves, copies and snapshots never see them and they vanish with the game. (WeakMaps would do the same
 * job, but they keep every finished game alive until the next full garbage collection, which doubles the cost of a season.)
 */
export function noteKey<T extends object>(name: string): { get: (g: object) => T | undefined; set: (g: object, v: T) => T } {
  const key = Symbol(name);
  return {
    get: (g) => (g as Record<symbol, T | undefined>)[key],
    set: (g, v) => {
      Object.defineProperty(g, key, { value: v, enumerable: false, configurable: true, writable: true });
      return v;
    },
  };
}
