/**
 * How long the map of the country takes: the states come together, then every game gets time to be found, read and taken in, and at the end
 * the camera pulls back and all of the scores stand there at once.
 */
export const MAP_GAMES = 6, MAP_IN = 2.4, MAP_EACH = 3, MAP_OUT = 3.4;
export const mapMs = (games: number) => Math.round((MAP_IN + Math.min(MAP_GAMES, games) * MAP_EACH + MAP_OUT) * 1000);
/** Seconds each game really gets when the map was `late` seconds in coming: the time is shared out, so the last one is never the one that pays. */
export const eachFor = (games: number, late: number) => Math.max(1.6, Math.min(MAP_EACH, (mapMs(games) / 1000 - late - MAP_IN - MAP_OUT) / Math.max(1, Math.min(MAP_GAMES, games))));
