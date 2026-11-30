/** Map registry. Areas are added in Phase 1 step 5. */
const MAP_IDS = new Set<string>(["brookfield"]);
export const hasMap = (id: string): boolean => MAP_IDS.has(id);
