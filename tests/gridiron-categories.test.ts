import { describe, expect, it } from "vitest";
import { DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { customToOffDef, createCustomPlay, draftFromBuiltIn, type CustomOffPlay } from "../src/games/gridiron/gmCustomPlays";
import { getDefensivePlays, getOffensivePlays } from "../src/games/gridiron/gmPlaybook";
import { categoriesOf, sectionsFor, tabsFor, type PlayDef, type ViewTab } from "../src/games/gridiron/plays/pickList";
import { buildDefense, buildPlan, checkDefense } from "../src/games/gridiron/sim/plan/build";
import { PACKAGE_ROLES } from "../src/games/gridiron/gmCustomPlays";

/** A copy of every trick play, as a coach would make them. */
const copies = TRICK_CATALOG.map((t, i) => {
  const r = createCustomPlay([], draftFromBuiltIn(t.id)!);
  if (!r.ok) throw new Error(t.id);
  return { ...customToOffDef(r.play as CustomOffPlay), id: `custom-off-c${i}` };
});

describe("play categories", () => {
  for (const unit of ["offense", "defense"] as const) {
    const plays: PlayDef[] = unit === "offense" ? [...getOffensivePlays({}), ...copies] : getDefensivePlays({});
    it(`puts every ${unit} play under exactly the headings it belongs to, in every tab`, () => {
      for (const [tab] of tabsFor(unit)) {
        if (tab === "suggested" || tab === "mine" || tab === "starred" || tab === "recent") continue;
        const view = tab as ViewTab;
        const sections = sectionsFor(tab, plays, [], []);
        for (const p of plays) {
          const got = sections.flatMap((s) => s.plays.filter((x) => x.id === p.id).map(() => s.name));
          expect(got.sort(), `${p.id} ${tab}`).toEqual([...categoriesOf(p, view)].sort());
          if (view !== "trick") expect(got.length, `${p.id} ${tab}`).toBeGreaterThan(0);
        }
      }
    });
  }
  it("shows the same trick plays everywhere, copies included", () => {
    const plays = [...getOffensivePlays({}), ...copies];
    const ids = (tab: "trick" | "type" | "concept") => sectionsFor(tab, plays, [], []).find((s) => s.name === "Trick plays")!.plays.map((p) => p.id);
    expect(ids("trick")).toHaveLength(TRICK_CATALOG.length * 2);
    expect(ids("type")).toEqual(ids("trick"));
    expect(ids("concept")).toEqual(ids("trick"));
  });
});

describe("the named defenses", () => {
  it("line up eleven legal defenders against every formation, and no two calls play alike", () => {
    const looks = OFF_CATALOG.filter((p) => ["inside-zone", "mesh", "power-o", "gl-dive", "four-verticals"].includes(p.id)).map((p) => buildPlan(p.call));
    const seen = new Map<string, string>();
    for (const d of DEF_CATALOG) {
      const films = looks.map((look) => {
        const plan = buildDefense(d.call, look, PACKAGE_ROLES[d.call.pkg], () => 0.45);
        // The older all-out blitzes may leave a back free; the named calls may not.
        if (d.like) expect(checkDefense(plan, look), d.id).toEqual([]);
        expect(plan.players, d.id).toHaveLength(11);
        return plan.players.map((p) => JSON.stringify([p.at, p.job])).sort();
      });
      const key = JSON.stringify(films);
      expect(seen.get(key), `${d.id} plays like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, d.id);
    }
  });
});
