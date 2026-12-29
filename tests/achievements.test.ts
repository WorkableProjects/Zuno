import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, GAME_ACHIEVEMENTS, applyEvent, cleanProgress, getProgress, mergeProgress, onUnlock, receiveTrophies, syncTrophies, wasGiven, type AchievementDef, type ProgressMap } from "../src/lib/achievements";
import { PLATINUM_ROWS, RETIRED_ROWS, TROPHY_ROWS } from "../src/lib/trophyData";
import { rarityOf, trophyCase } from "../src/lib/trophies";
import { listEngines } from "../src/games/registry";
import { canEquip, findCosmetic, isAdminEmail, type Inventory } from "../src/lib/cosmetics";
import { parseAvatar } from "../src/components/avatar/avatarData";

const play = (m: ProgressMap, gameType: string) => applyEvent(m, { type: "gameStarted", gameType, online: false }, 1000);

describe("trophies", () => {
  it("tracks incremental progress and unlocks once at the goal", () => {
    let m: ProgressMap = {};
    const first = play(m, "jeopardy");
    expect(first.unlocked.map((a) => a.id)).toContain("first-game");
    m = first.next;
    expect(m.regular.count).toBe(1);
    for (let i = 0; i < 8; i++) m = play(m, "jeopardy").next;
    expect(m.regular).toMatchObject({ count: 9 });
    expect(m.regular.at).toBeUndefined();
    const tenth = play(m, "jeopardy");
    expect(tenth.unlocked.map((a) => a.id)).toEqual(["regular"]);
    expect(tenth.next.regular).toMatchObject({ count: 10, at: 1000 });
    // Never unlocks twice.
    expect(play(tenth.next, "jeopardy").unlocked.map((a) => a.id)).not.toContain("regular");
  });
  it("counts distinct games for Explorer and distinct themes for Stylist", () => {
    let m: ProgressMap = {};
    for (const g of ["jeopardy", "jeopardy", "liar"]) m = play(m, g).next;
    expect(m.explorer.count).toBe(2);
    for (const t of ["ocean", "ocean", "vice", "dark"]) m = applyEvent(m, { type: "themeChanged", theme: t }).next;
    expect(m.stylist.at).toBeTypeOf("number");
  });
  it("ignores irrelevant events without touching progress", () => {
    const { next, unlocked } = applyEvent({}, { type: "builderOpened" });
    expect(unlocked.map((a) => a.id)).toEqual(["builder"]);
    expect(next["first-game"]).toBeUndefined();
  });
  it("cleans network input and merges devices without losing progress", () => {
    expect(cleanProgress({ regular: { count: 999 }, bogus: { count: 1 }, host: "x" })).toEqual({ regular: { count: 10 }, bogus: { count: 1 } });
    const merged = mergeProgress({ regular: { count: 4 }, explorer: { count: 1, seen: ["liar"] } }, { regular: { count: 7, at: 5 }, explorer: { count: 1, seen: ["rpg"] } });
    expect(merged.regular).toEqual({ count: 7, at: 5 });
    expect(merged.explorer.count).toBe(2);
    expect(ACHIEVEMENTS.every((a) => a.goal > 0)).toBe(true);
  });
});

describe("game trophies", () => {
  const fire = (m: ProgressMap, gameType: string, moment: string) => applyEvent(m, { type: "gameMoment", gameType, moment }, 2000);
  /** What a trophy listens for. */
  const momentOf = (a: AchievementDef) => TROPHY_ROWS[a.gameType!].find((r) => r[0] === a.id)![1];
  const winAll = (gameType: string, skip?: string) => {
    let m: ProgressMap = {};
    const won: string[] = [];
    for (const a of GAME_ACHIEVEMENTS.filter((x) => x.gameType === gameType && x.tier !== "platinum" && x.id !== skip)) while (!m[a.id]?.at) { const r = fire(m, gameType, momentOf(a)); m = r.next; won.push(...r.unlocked.map((x) => x.id)); }
    return { m, won };
  };
  it("has unique ids that fit the database rules", () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,24}$/);
    expect(GAME_ACHIEVEMENTS.every((a) => a.goal <= 10000)).toBe(true);
  });
  for (const e of listEngines()) {
    it(`${e.title} has bronze, silver, gold and exactly one platinum`, () => {
      const own = GAME_ACHIEVEMENTS.filter((a) => a.gameType === e.gameType), n = (t: string) => own.filter((a) => a.tier === t).length;
      for (const t of ["bronze", "silver", "gold"]) expect(n(t), t).toBeGreaterThan(0);
      expect(n("platinum")).toBe(1);
      expect(own.find((a) => a.tier === "platinum")!.goal).toBe(own.length - 1);
    });
    it(`${e.title}: the platinum comes with the last of the others, once, and not before`, () => {
      const own = GAME_ACHIEVEMENTS.filter((a) => a.gameType === e.gameType), top = own.find((a) => a.tier === "platinum")!;
      const { m, won } = winAll(e.gameType);
      expect(won.filter((id) => id === top.id)).toHaveLength(1);
      expect(won.at(-2)).toBe(top.id);
      expect(won.at(-1)).toBe("first-platinum");
      expect(m[top.id]).toEqual({ count: top.goal, at: 2000 });
      const last = own.filter((a) => a.tier !== "platinum" && a.tier === "gold").at(-1)!;
      const short = winAll(e.gameType, last.id).m;
      // Skipping one trophy may still earn it on the way (same moment, bigger goal); only a real gap counts.
      if (!short[last.id]?.at) expect(short[top.id]).toEqual({ count: top.goal - 1 });
    });
  }
  it("gives every game 10 to 30, of every metal, with missable, hidden and very hard ones", () => {
    // Cold Aisle is the one exception, asked for by the owner: exactly 200, held to its own numbers in the next test.
    for (const e of listEngines().filter((x) => x.gameType !== "coldaisle")) {
      // Beside its 30, Gridiron GM has one for beating each of the 32 NFL clubs, all bronze.
      const own = GAME_ACHIEVEMENTS.filter((a) => a.gameType === e.gameType && !a.id.startsWith("nfl-")), n = (f: (a: AchievementDef) => unknown) => own.filter(f).length;
      expect(own.length, e.title).toBeGreaterThanOrEqual(10);
      expect(own.length, e.title).toBeLessThanOrEqual(30);
      expect(n((a) => a.missable), `${e.title} missable`).toBeGreaterThanOrEqual(2);
      expect(n((a) => a.missable), `${e.title} missable`).toBeLessThanOrEqual(5);
      expect(n((a) => a.hidden), `${e.title} hidden`).toBeGreaterThanOrEqual(1);
      expect(n((a) => a.hard), `${e.title} hard`).toBeGreaterThanOrEqual(1);
      expect(n((a) => a.hard), `${e.title} hard`).toBeLessThanOrEqual(3);
      expect(n((a) => a.tier === "gold") / own.length, `${e.title} gold`).toBeGreaterThan(0.2);
      // For things worth remembering, not for counting.
      expect(n((a) => a.goal > 1 && a.tier !== "platinum") / own.length, `${e.title} counted`).toBeLessThanOrEqual(1 / 3);
    }
    expect(GAME_ACHIEVEMENTS.filter((a) => a.missable).every((a) => a.goal === 1)).toBe(true);
  });
  it("gives Cold Aisle exactly 200: 100 bronze, 77 silver, 22 gold and a platinum, 24 hidden and 16 missable", () => {
    const own = GAME_ACHIEVEMENTS.filter((a) => a.gameType === "coldaisle"), n = (f: (a: AchievementDef) => unknown) => own.filter(f).length;
    expect(own).toHaveLength(200);
    expect(["bronze", "silver", "gold", "platinum"].map((t) => n((a) => a.tier === t))).toEqual([100, 77, 22, 1]);
    expect([n((a) => a.hidden), n((a) => a.missable), n((a) => a.hard)]).toEqual([24, 16, 5]);
    // The game does the counting, so each is reported once.
    expect(own.every((a) => a.goal === 1 || a.tier === "platinum")).toBe(true);
  });
  it("has names that fit a phone and that no other trophy has", () => {
    const names = [...ACHIEVEMENTS.map((a) => a.label), ...RETIRED_ROWS.map((r) => r[1])];
    for (const n of names) expect(n.length, n).toBeLessThanOrEqual(28);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(names.length);
    for (const a of ACHIEVEMENTS) expect(a.description.length, a.label).toBeLessThanOrEqual(90);
  });
  it("counts the hardest golds twice, and keeps what is not given any more", () => {
    const hard = GAME_ACHIEVEMENTS.find((a) => a.hard && a.tier === "gold")!, soft = GAME_ACHIEVEMENTS.find((a) => !a.hard && a.tier === "gold")!;
    expect([rarityOf(hard), rarityOf(soft)]).toEqual(["Ultra rare", "Very rare"]);
    const at = (id: string) => trophyCase({ [id]: { count: 1, at: 1 } });
    expect(at(hard.id).level + at(hard.id).toNext).toBeGreaterThan(at(soft.id).level + at(soft.id).toNext);
    const old = trophyCase({ "up-own-1000": { count: 1, at: 1 } }, "upcycle");
    expect([old.earned.length, old.counts.gold, old.total]).toEqual([1, 1, 30]);
  });
  it("leaves a platinum with whoever has it when its game gets new trophies", () => {
    const top = PLATINUM_ROWS.liar[0], had = cleanProgress({ [top]: { count: 3, at: 5 }, "liar-first": { count: 1, at: 1 } });
    const next = applyEvent(had, { type: "gameMoment", gameType: "liar", moment: "spottedLie" }, 9).next;
    expect(next[top]).toMatchObject({ at: 5 });
  });
  it("each unlocks at its goal, from its own moment and game only", () => {
    for (const a of GAME_ACHIEVEMENTS.filter((x) => x.tier !== "platinum")) {
      const moment = momentOf(a);
      expect(moment, a.id).toBeDefined();
      let m: ProgressMap = {};
      for (let i = 0; i < a.goal - 1; i++) m = fire(m, a.gameType!, moment).next;
      expect(m[a.id]?.at, a.id).toBeUndefined();
      const last = fire(m, a.gameType!, moment);
      expect(last.unlocked.map((d) => d.id)).toContain(a.id);
      expect(fire({}, a.gameType!, "irrelevant").next[a.id]).toBeUndefined();
      expect(fire({}, "other-game", moment).next[a.id]).toBeUndefined();
      expect(play({}, a.gameType!).next[a.id]).toBeUndefined();
    }
  });
  it("puts what a save already earned on the shelf quietly, and still announces a platinum", () => {
    const seen: string[] = [], off = onUnlock((d) => seen.push(d.id));
    const kw = GAME_ACHIEVEMENTS.filter((a) => a.gameType === "kithward" && a.tier !== "platinum").map((a) => a.id);
    syncTrophies(kw.slice(1));
    expect(seen).toEqual([]);
    expect(getProgress()["kw-platinum"]).toEqual({ count: kw.length - 1 });
    syncTrophies(kw);
    syncTrophies(kw);
    expect(seen).toEqual(["kw-platinum", "first-platinum"]);
    off();
  });
  it("keeps unknown-but-valid ids and drops malformed ones", () => {
    const out = cleanProgress({ "future-win": { count: 3, at: 9 }, "BAD ID": { count: 1 }, ["x".repeat(30)]: { count: 1 }, "tide-mythic": { count: 99 } });
    expect(out["future-win"]).toEqual({ count: 3, at: 9 });
    expect(out["BAD ID"]).toBeUndefined();
    expect(Object.keys(out)).toHaveLength(2);
    expect(out["tide-mythic"].count).toBe(1);
    const merged = mergeProgress({ "future-win": { count: 3 } }, { "future-win": { count: 5 } });
    expect(merged["future-win"].count).toBe(5);
  });
});

describe("cosmetics", () => {
  const inv: Inventory = { granted: { decoration: ["neon"] }, achievements: ["first-game"], admin: false };
  it("mirrors the rules for who may equip what", () => {
    expect(canEquip(findCosmetic("decoration", "ring")!, inv)).toBe(true);
    expect(canEquip(findCosmetic("decoration", "neon")!, inv)).toBe(true);
    expect(canEquip(findCosmetic("decoration", "gold")!, inv)).toBe(false);
    expect(canEquip(findCosmetic("decoration", "first-game")!, inv)).toBe(true);
    expect(canEquip(findCosmetic("decoration", "explorer")!, inv)).toBe(false);
    expect(canEquip(findCosmetic("decoration", "zuno")!, inv)).toBe(false);
    expect(canEquip(findCosmetic("nameStyle", "zuno")!, { ...inv, admin: true })).toBe(true);
  });
  it("recognises only the verified admin email, in any case", () => {
    expect(isAdminEmail("ItzDutchs@gmail.com ", true)).toBe(true);
    expect(isAdminEmail("itzdutchs@gmail.com", false)).toBe(false);
    expect(isAdminEmail("someone@gmail.com", true)).toBe(false);
  });
  it("avatars keep valid cosmetic ids and drop junk", () => {
    expect(parseAvatar({ color: "#112233", deco: "ring", style: "accent" })).toMatchObject({ deco: "ring", style: "accent" });
    const bad = parseAvatar({ color: "#112233", deco: "<script>", style: 5 });
    expect(bad).toEqual({ color: "#112233", emoji: null, photo: null });
  });
});

describe("Given trophies", () => {
  it("puts them on the shelf once and announces each in its own turn, with the platinum they complete last", () => {
    const seen: string[] = [], off = onUnlock((d) => seen.push(d.id));
    const feud = GAME_ACHIEVEMENTS.filter((a) => a.gameType === "feud" && a.tier !== "platinum").map((a) => a.id);
    receiveTrophies([...feud, "no-such-trophy"]);
    expect(seen.slice(0, feud.length)).toEqual(feud);
    expect(wasGiven(getProgress()[feud[0]])).toBe(true);
    expect(seen).toContain("feud-platinum");
    expect(getProgress()["feud-clear"]?.at).toBeTruthy();
    const n = seen.length;
    receiveTrophies(feud);
    expect(seen.length).toBe(n);
    off();
  });
});

describe("The God trophy", () => {
  it("comes with the very last of all the others, after its platinum, and never before", () => {
    const seen: string[] = [], off = onUnlock((d) => seen.push(d.id));
    const rest = ACHIEVEMENTS.filter((a) => a.tier !== "god" && !getProgress()[a.id]?.at).map((a) => a.id), last = "liar-gold";
    receiveTrophies(rest.filter((id) => id !== last && id !== "liar-platinum"));
    expect(seen).not.toContain("zuno-god");
    receiveTrophies([last]);
    expect(seen.slice(-3)).toEqual([last, "liar-platinum", "zuno-god"]);
    expect(ACHIEVEMENTS.filter((a) => a.tier === "god").length).toBe(1);
    off();
  });
});
