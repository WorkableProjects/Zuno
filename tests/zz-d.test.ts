import { it } from "vitest";
import { DEF_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { defPlanOf } from "../src/games/gridiron/plays/pickList";
it("d", () => { const m = new Map<string, string>(); for (const d of DEF_CATALOG) { const k = JSON.stringify(defPlanOf(d).players); if (m.has(k)) console.log("Q", d.id, "=", m.get(k)); else m.set(k, d.id); } });
