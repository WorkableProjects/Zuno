/**
 * Whole-story playthrough under the rules, once per difficulty. Mirrors what ui/GameView.tsx does with dialogue
 * actions (starter, heal, battle, join, shop) so a soft-lock, an unreachable door or gate, a dialogue variant that
 * never resolves, or a battle that can't be won fails here instead of in someone's save.
 */
import { describe, expect, it } from "vitest";
import { MAPS, mapById } from "../src/games/kithward/data/maps";
import { trainerById } from "../src/games/kithward/data/trainers";
import { STARTERS, speciesById } from "../src/games/kithward/data/kith";
import { loadMap, walkable, DELTA, type MapDef } from "../src/games/kithward/world/map";
import { resolveNode, holds } from "../src/games/kithward/world/dialogue";
import { fieldSkills } from "../src/games/kithward/world/fieldSkills";
import { World } from "../src/games/kithward/world/world";
import { startBattle, trainerTeam } from "../src/games/kithward/battle/battle";
import { applyOutcome, levelCap } from "../src/games/kithward/battle/rewards";
import { createKith, heal, movesAt, statsOf } from "../src/games/kithward/kith/instance";
import { ripen, ripenTarget } from "../src/games/kithward/kith/ripen";
import { mulberry32 } from "../src/games/kithward/engine/rng";
import { addKith, markBefriended, newSave, newUid, setFlag, START, type Difficulty, type KwSave } from "../src/games/kithward/state/save";
import { importText, exportText } from "../src/games/kithward/persist/kwSave";
import type { Affinity, Dir } from "../src/games/kithward/data/types";
import { simulate } from "./kithwardSim";

type Pos = { map: string; x: number; y: number };
const key = (p: Pos) => `${p.map}:${p.x},${p.y}`;

/** Multi-map BFS: walk tiles, open gates the party's skills allow, step onto warps. Returns a path length or -1. */
function reach(s: KwSave, from: Pos, goal: (p: Pos) => boolean): Pos | null {
  const skills = fieldSkills(s);
  const seen = new Set([key(from)]);
  const q: Pos[] = [from];
  const loaded = new Map<string, ReturnType<typeof loadMap>>();
  const lm = (id: string) => loaded.get(id) ?? (loaded.set(id, loadMap(mapById(id)!)), loaded.get(id)!);
  while (q.length) {
    const p = q.shift()!;
    if (goal(p)) return p;
    const m = lm(p.map);
    const def = m.def;
    for (const d of Object.keys(DELTA) as Dir[]) {
      const [dx, dy] = DELTA[d];
      const nx = p.x + dx;
      const ny = p.y + dy;
      const gate = def.gates.find((g) => g.at[0] === nx && g.at[1] === ny);
      const ok = walkable(m, nx, ny, d) || (!!gate && skills.has(gate.needs as Affinity));
      if (!ok) {
        // Goal tiles are often solid (NPCs on walkable tiles are fine, objects/signs are solid): allow "facing" them.
        if (goal({ map: p.map, x: nx, y: ny })) return { map: p.map, x: nx, y: ny };
        continue;
      }
      let n: Pos = { map: p.map, x: nx, y: m.tile(nx, ny)?.ledge ? ny + 1 : ny };
      const warp = def.warps.find((w) => w.at[0] === n.x && w.at[1] === n.y);
      if (warp) n = { map: warp.to, x: warp.spawn[0], y: warp.spawn[1] };
      if (seen.has(key(n))) continue;
      seen.add(key(n));
      q.push(n);
    }
  }
  return null;
}

/** Where an NPC or object lives. */
function findTarget(id: string, mapId?: string): { map: MapDef; at: [number, number]; dialogue: string } {
  for (const m of MAPS.filter((x) => !mapId || x.id === mapId)) {
    const n = m.npcs.find((x) => x.id === id);
    if (n) return { map: m, at: n.at, dialogue: n.dialogue };
    const o = m.objects.find((x) => x.id === id);
    if (o) return { map: m, at: o.at, dialogue: o.dialogue ?? "" };
  }
  throw new Error(`no target ${id}`);
}

class Driver {
  s: KwSave;
  log: string[] = [];
  pos: Pos;
  constructor(public difficulty: Difficulty, public starter: string) {
    this.s = newSave("Test", 1, { difficulty, seed: 7 });
    this.pos = { map: START.area, x: START.pos[0], y: START.pos[1] };
  }
  /** Walks to an NPC/object (asserting the route exists with current skills) and talks, playing actions like GameView. */
  talk(id: string, mapId?: string) {
    const t = findTarget(id, mapId);
    const end = reach(this.s, this.pos, (p) => p.map === t.map.id && Math.abs(p.x - t.at[0]) + Math.abs(p.y - t.at[1]) <= 1);
    expect(end, `${this.difficulty}: can't reach ${id} in ${t.map.id} from ${key(this.pos)} with skills [${[...fieldSkills(this.s)].join(",")}]`).not.toBeNull();
    this.pos = end!;
    this.s.area = end!.map;
    this.run(t.dialogue);
  }
  run(id: string) {
    let next: string | undefined = id;
    for (let guard = 0; next && guard < 12; guard++) {
      const node = resolveNode(this.s, next);
      expect(node, `missing dialogue ${next}`).toBeTruthy();
      this.log.push(node!.id);
      for (const f of node!.sets ?? []) setFlag(this.s, f);
      next = node!.choices?.[0]?.next ?? node!.next;
      const act = node!.action;
      if (act === "starter") {
        addKith(this.s, createKith(this.starter, 5, mulberry32(1), newUid(this.s), "brookfield"));
        markBefriended(this.s, this.starter, false);
        setFlag(this.s, "story.starter");
      } else if (act === "heal") this.s.party.forEach(heal);
      else if (act?.startsWith("join:")) {
        const [, sp, lv] = act.split(":");
        addKith(this.s, createKith(sp, Number(lv), mulberry32(2), newUid(this.s), this.s.area));
      } else if (act?.startsWith("battle:")) {
        const tid = act.slice(7);
        const won = this.fight(tid);
        expect(won, `${this.difficulty}/${this.starter}: lost to ${tid} 12 times in a row`).toBe(true);
        setFlag(this.s, `trainer.${tid}`);
        const tr = trainerById(tid)!;
        if (tr.won) next = tr.won;
        if (tr.seal) this.s.seals = Math.max(this.s.seals, tr.seal);
      }
    }
  }
  /** Fights at the current party; on a loss, heals and tries again (like a player who grinds a little). */
  fight(tid: string): boolean {
    for (let attempt = 0; attempt < 12; attempt++) {
      this.s.party.forEach(heal);
      const b = startBattle({ party: this.s.party, foes: trainerTeam(tid, attempt + 3), kind: "trainer", trainerId: tid, seed: attempt * 7919 + 13, difficulty: this.difficulty });
      simulate(b, 120);
      const area = this.s.area;
      applyOutcome(this.s, b);
      this.s.area = area; // defeat moves you to a Hearth; the driver walks back on its own
      if (b.result === "won") return true;
    }
    return false;
  }
  /** Brings the party to the level cap with a kith of each listed affinity (stand-in for exploring and befriending). */
  train(extra: string[]) {
    for (const sp of extra) {
      if (this.s.party.some((k) => k.species === sp || speciesById(k.species)?.family === speciesById(sp)?.family)) continue;
      const k = createKith(sp, 5, mulberry32(this.s.party.length + 3), newUid(this.s), "x");
      // A full party swaps out its most recent non-starter, as a player would at the Commons.
      if (this.s.party.length >= 6) this.s.commons[0].push(this.s.party.splice(this.s.party.length - 1, 1)[0]);
      addKith(this.s, k);
    }
    const cap = levelCap(this.s);
    for (const k of this.s.party) {
      k.level = Math.max(k.level, cap);
      const to = ripenTarget(k, { phase: "day", area: "x" });
      if (to) ripen(k, to);
      k.moves = movesAt(speciesById(k.species)!, k.level);
      k.hp = statsOf(k).hp;
      k.verve = statsOf(k).verve;
    }
  }
}

const DIFFS: Difficulty[] = ["gentle", "standard", "wardened"];

describe("Kithward full playthrough", () => {
  for (const d of DIFFS) {
    for (const starter of STARTERS) {
      it(`${d} · ${starter}: new game to the post-game boss`, () => {
        const g = new Driver(d, starter);
        // Opening: the intro is what GameView fires on mount; it must hand out the starter on every difficulty.
        expect(holds(g.s, "story.intro")).toBe(false);
        g.run("bf.intro");
        expect(g.s.party.map((k) => k.species)).toEqual([starter]);
        expect(holds(g.s, "story.intro")).toBe(true);
        // The world must start with Bryn and the road east (no skills needed for Mill Run).
        const w = new World(g.s);
        expect(w.npcs.some((n) => n.def.id === "bryn")).toBe(true);

        // Trial 1 needs two kith and the lantern puzzle.
        g.talk("pim");
        expect(holds(g.s, "trainer.pim-1")).toBe(true);
        g.train(["pebbit"]);
        expect(resolveNode(g.s, "w1.bryn")!.id).toBe("w1.bryn");
        for (const l of ["lantern-w", "lantern-e", "lantern-h"]) setFlag(g.s, `area.waystone-1.${l}`);
        setFlag(g.s, "area.waystone-1.lit");
        g.talk("bryn-trial");
        expect(g.s.seals).toBe(1);

        // Trial 2: the ford needs a Tide kith at Lv 8+.
        g.train(["rillet"]);
        g.talk("pim-2");
        g.talk("ford-student-1");
        g.talk("ford-student-2");
        g.talk("ama");
        expect(g.s.seals).toBe(2);

        // Trial 3: Reedmarsh to Bellmere; Hum opens the lift doors.
        g.train(["hummoth"]);
        g.talk("pim-3");
        g.talk("bell-student-1");
        g.talk("bell-student-2");
        g.talk("hollis");
        expect(g.s.seals).toBe(3);

        // Trial 4: Bloom through the bramble, Ember into the cave, Stone for the stairs.
        g.train(["mossbun", "cindle", "pebbit"]);
        g.talk("miner");
        g.talk("salt-student-1");
        g.talk("salt-student-2");
        g.talk("sefa");
        expect(g.s.seals).toBe(4);

        // Cindertop needs Gale; Emberhulk joins; Skyrest needs Hum (lift) and Gale (floating stairs).
        g.train(["kestrill"]);
        g.talk("hulk");
        expect(g.s.party.concat(g.s.commons.flat()).some((k) => k.species === "emberhulk")).toBe(true);
        g.talk("guild-1");
        g.talk("guild-2");
        g.talk("odile");
        expect(g.s.seals).toBe(5);
        expect(holds(g.s, "story.finale")).toBe(true);

        // Post-game: Hollow Heart and a Warden rematch both resolve.
        g.train([]);
        g.s.party.forEach(heal);
        g.talk("waystone", "skyrest");
        expect(holds(g.s, "story.hollow")).toBe(true);
        expect(resolveNode(g.s, "w1.bryn.after")!.id).toBe("bryn-1.rematch");

        // The finished save survives export and import with everything in it.
        const back = importText(exportText(g.s));
        expect(back.ok).toBe(true);
        if (back.ok) {
          expect(back.save.seals).toBe(5);
          expect(back.save.difficulty).toBe(d);
          expect(back.save.flags).toEqual(expect.arrayContaining(["story.finale", "story.hollow"]));
        }
      }, 60_000);
    }
  }
});

describe("Kithward map reachability", () => {
  it("every map's warps are reachable from Brookfield with all six field skills", () => {
    const s = newSave("A", 1);
    s.party = (["rillet", "mossbun", "cindle", "kestrill", "belfry", "cairnback"] as const).map((sp, i) => createKith(sp, 20, mulberry32(i + 1), `k${i + 1}`, "x"));
    for (const m of MAPS) {
      const end = reach(s, { map: "brookfield", x: START.pos[0], y: START.pos[1] }, (p) => p.map === m.id);
      expect(end, `can't reach ${m.id}`).not.toBeNull();
    }
  });
  it("without the right skill, the next region stays closed", () => {
    const s = newSave("A", 1);
    s.party = [createKith("cindle", 20, mulberry32(1), "k1", "x")];
    expect(reach(s, { map: "brookfield", x: 4, y: 4 }, (p) => p.map === "lantern-ford")).toBeNull();
    expect(reach(s, { map: "brookfield", x: 4, y: 4 }, (p) => p.map === "mill-run")).not.toBeNull();
  });
});

describe("Kithward regressions from review", () => {
  it("a save with the intro done but no starter is offered the starter again", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro");
    expect(resolveNode(s, "bf.bryn")!.id).toBe("bf.intro");
    expect(mapById("brookfield")!.triggers[0].unless).toBe("story.starter");
  });
  it("a save made on an opened gate tile reloads in place", () => {
    const s = newSave("A", 1);
    s.area = "waystone-2";
    s.pos = [3, 5];
    const back = importText(exportText(s));
    expect(back.ok && `${back.save.area} ${back.save.pos}`).toBe("waystone-2 3,5");
  });
  it("Wardened never levels past the hard cap in one battle", () => {
    const s = newSave("A", 1, { difficulty: "wardened" });
    s.party = [createKith("cindle", 9, mulberry32(1), "k1", "x")];
    const b = startBattle({ party: s.party, foes: trainerTeam("bryn-1", 1), kind: "trainer", trainerId: "bryn-1", seed: 1, difficulty: "wardened" });
    b.phase = "over";
    b.result = "won";
    b.exp = { k1: 100000 };
    applyOutcome(s, b);
    expect(s.party[0].level).toBe(levelCap(s));
  });
});
