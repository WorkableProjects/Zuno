/** How long the map of the country takes: in, then each game, then a breath. */
export const MAP_GAMES = 6, MAP_IN = 1.9, MAP_EACH = 1.55;
export const mapMs = (games: number) => Math.round((MAP_IN + Math.min(MAP_GAMES, games) * MAP_EACH + 0.7) * 1000);
