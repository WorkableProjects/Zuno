import { expect, it } from "vitest";
import { draftFromBuiltIn, exportCustomPlaysJson, mergePlays, readPlayFiles, createCustomPlay, type CustomPlay } from "../src/games/gridiron/gmCustomPlays";

const make = (ids: string[]): CustomPlay[] => ids.reduce<CustomPlay[]>((list, id) => { const r = createCustomPlay(list, draftFromBuiltIn(id, list)!); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.plays; }, []);

it("brings in many files at once, and says what each play is first", () => {
  const theirs = make(["mesh", "power-o", "bk-trips-dagger", "tampa-2", "st-punt-standard"]);
  const mine = make(["mesh"]);
  const files = [{ name: "a.json", text: exportCustomPlaysJson(theirs.slice(0, 3)) }, { name: "b.json", text: exportCustomPlaysJson(theirs.slice(2)) }, { name: "c.json", text: "hello" }];
  const { plays, problems } = readPlayFiles(files, mine);
  expect(plays.map((x) => x.state)).toEqual(["same", "new", "new", "new", "new"]);
  expect(problems.map((p) => p.from)).toEqual(["c.json"]);
  const r = mergePlays(mine, plays.slice(1).map((item) => ({ item })));
  expect(r).toMatchObject({ added: 4, replaced: 0, left: 0 });
  expect(new Set(r.plays.map((p) => p.id)).size).toBe(5);
});
it("can take the place of a play with the same name", () => {
  const mine = make(["mesh"]);
  const other = make(["power-o"]).map((p) => ({ ...p, name: mine[0].name, plan: { ...p.plan, name: mine[0].name } }) as CustomPlay);
  const { plays } = readPlayFiles([{ name: "x", text: exportCustomPlaysJson(other) }], mine);
  expect(plays[0].state).toBe("name");
  const r = mergePlays(mine, [{ item: plays[0], replace: true }]);
  expect(r.plays).toHaveLength(1);
  expect(r.plays[0].id).toBe(mine[0].id);
  expect(JSON.stringify(r.plays[0].plan)).not.toBe(JSON.stringify(mine[0].plan));
});
