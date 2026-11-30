import { describe, expect, it } from "vitest";
import { MAPS, mapById } from "../src/games/kithward/data/maps";
import { DIALOGUE, dialogueById } from "../src/games/kithward/data/dialogue";
import { loadMap, walkable } from "../src/games/kithward/world/map";
import { World, WALK_FRAMES, type WorldEvent, type WorldInput } from "../src/games/kithward/world/world";
import { resolveNode } from "../src/games/kithward/world/dialogue";
import { newSave } from "../src/games/kithward/state/save";
import { VALLEY_TILES } from "../src/games/kithward/art/tiles/valley";
import { TILE_KINDS } from "../src/games/kithward/world/tiles";

const idle: WorldInput = { dir: null, run: false, confirm: false };
function run(w: World, input: WorldInput, frames: number): WorldEvent[] {
  const out: WorldEvent[] = [];
  for (let i = 0; i < frames; i++) out.push(...w.update(input));
  return out;
}

describe("Kithward maps", () => {
  it("parse, stay in bounds and reference real content", () => {
    for (const def of MAPS) {
      const m = loadMap(def);
      expect(m.w * m.h).toBeGreaterThan(0);
      expect(m.w).toBeLessThanOrEqual(64);
      const inb = ([x, y]: [number, number]) => x >= 0 && y >= 0 && x < m.w && y < m.h;
      for (const w of def.warps) {
        expect(inb(w.at), `${def.id} warp`).toBe(true);
        const target = mapById(w.to)!;
        expect(target, `${def.id} → ${w.to}`).toBeTruthy();
        const tm = loadMap(target);
        expect(walkable(tm, w.spawn[0], w.spawn[1], w.facing), `${w.to} spawn ${w.spawn}`).toBe(true);
        // Reciprocal: the target leads back here.
        expect(target.warps.some((b) => b.to === def.id), `${w.to} has no warp back to ${def.id}`).toBe(true);
        // Spawning must not land on a warp (no bounce).
        expect(target.warps.some((b) => b.at[0] === w.spawn[0] && b.at[1] === w.spawn[1])).toBe(false);
      }
      for (const n of def.npcs) {
        expect(inb(n.at)).toBe(true);
        expect(dialogueById(n.dialogue), n.dialogue).toBeTruthy();
        for (const s of Object.values(n.schedule ?? {})) for (const p of s!.path) expect(walkable(m, p[0], p[1], "down"), `${n.id} ${p}`).toBe(true);
      }
      for (const o of def.objects) if (o.dialogue) expect(dialogueById(o.dialogue), o.dialogue).toBeTruthy();
      for (const t of def.triggers) expect(dialogueById(t.dialogue)).toBeTruthy();
      for (const s of def.signs) expect(m.tile(...s.at)?.solid, `${def.id} sign`).toBe(true);
    }
  });
  it("every map has a secret item and uses only known tile art", () => {
    for (const def of MAPS.filter((d) => !d.indoor)) expect(def.items.some((i) => i.hidden), def.id).toBe(true);
    for (const def of MAPS) for (const k of loadMap(def).kinds) expect(Object.keys(VALLEY_TILES)).toContain(TILE_KINDS[k].art);
    expect(Object.keys(VALLEY_TILES)).toContain("tree_top");
  });
  it("dialogue links resolve", () => {
    for (const d of DIALOGUE) {
      for (const a of d.alt ?? []) expect(dialogueById(a.node), `${d.id} → ${a.node}`).toBeTruthy();
      if (d.next) expect(dialogueById(d.next)).toBeTruthy();
      for (const l of d.text) expect(l.length, `${d.id}`).toBeLessThanOrEqual(3 * 38 + 10);
    }
  });
});

describe("Kithward overworld", () => {
  it("walks tile by tile, collides, and turns on a tap", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro");
    const w = new World(s);
    expect([w.player.x, w.player.y]).toEqual([4, 4]);
    run(w, { ...idle, dir: "down" }, 1);
    expect(w.player.facing).toBe("down");
    run(w, idle, WALK_FRAMES + 1);
    expect(w.player.y).toBe(5);
    // Tap left: turn without moving.
    run(w, { ...idle, dir: "left" }, 2);
    run(w, idle, 10);
    expect(w.player.facing).toBe("left");
    expect(w.player.x).toBe(4);
    // Walk up into the house wall row: door at (4,3) is a warp-less object, wall above blocks.
    run(w, { ...idle, dir: "up" }, 40);
    expect(w.player.y).toBe(4);
    const ev = run(w, { ...idle, dir: "up" }, 30);
    expect(ev.some((e) => e.type === "bump")).toBe(true);
  });
  it("fires the intro trigger, warps and finds interactions", () => {
    const s = newSave("A", 1);
    s.pos = [4, 5];
    const w = new World(s);
    const ev = run(w, { ...idle, dir: "up" }, 20);
    expect(ev.find((e) => e.type === "trigger")).toMatchObject({ dialogue: "bf.intro" });
    s.flags.push("story.intro");
    w.enter("brookfield", [22, 7], "right");
    const ev2 = run(w, { ...idle, dir: "right" }, 30);
    const warp = ev2.find((e) => e.type === "warp");
    expect(warp && warp.type === "warp" && warp.warp.to).toBe("mill-run");
    w.enter("brookfield", [6, 6], "up");
    expect(w.interaction()).toMatchObject({ type: "sign" });
  });
  it("reaches the hearthkeeper across the counter", () => {
    const s = newSave("A", 1);
    s.area = "brookfield-hearth";
    s.pos = [2, 4];
    s.facing = "up";
    const w = new World(s);
    expect(w.interaction()).toMatchObject({ type: "npc" });
  });
  it("trainers spot the player in their sightline", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro", "story.starter");
    s.area = "mill-run";
    s.pos = [12, 6];
    const w = new World(s);
    const ev = run(w, { ...idle, dir: "right", run: true }, 30);
    expect(ev.some((e) => e.type === "trainer")).toBe(true);
    s.flags.push("trainer.pim-1");
    expect(w.trainerSees()).toBeNull();
  });
  it("NPCs follow schedules and dialogue changes with flags", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro");
    s.pos = [2, 6];
    const w = new World(s);
    const bryn = w.npcs.find((n) => n.def.id === "bryn")!;
    const start = bryn.x;
    run(w, idle, 400);
    expect(bryn.x).not.toBe(start);
    expect(resolveNode(s, "bf.miller")!.id).toBe("bf.miller");
    s.flags.push("story.seal1");
    expect(resolveNode(s, "bf.miller")!.id).toBe("bf.miller.after");
  });
});

describe("Kithward wanderers", () => {
  const atRun = (pos: [number, number], seed = 1) => {
    const s = newSave("A", 1, { seed });
    s.flags.push("story.intro", "story.starter", "trainer.pim-1");
    s.area = "mill-run";
    s.pos = pos;
    return { s, w: new World(s) };
  };
  it("spawn on tall grass inside their zones, at most 4", () => {
    for (let seed = 1; seed < 20; seed++) {
      const { w } = atRun([2, 6], seed);
      expect(w.wanderers.length).toBeGreaterThan(0);
      expect(w.wanderers.length).toBeLessThanOrEqual(4);
      run(w, idle, 600);
      for (const k of w.wanderers) {
        const z = w.map.def.spawns[k.zone].zone;
        expect(k.x).toBeGreaterThanOrEqual(z[0][0] - 1);
        expect(k.x).toBeLessThanOrEqual(z[1][0] + 1);
        expect(["pebbit", "sodwump"]).toContain(k.species);
      }
    }
  });
  it("no wanderers before the starter or indoors", () => {
    const s = newSave("A", 1);
    s.area = "mill-run";
    s.pos = [2, 6];
    expect(new World(s).wanderers).toHaveLength(0);
  });
  it("walking into one starts a battle; pairs happen", () => {
    let pairs = 0;
    for (let seed = 1; seed < 40; seed++) {
      const { w } = atRun([2, 6], seed);
      pairs += w.wanderers.filter((k) => k.partner).length;
      const k = w.wanderers[0];
      w.player.x = k.x - 1;
      w.player.y = k.y;
      w.player.facing = "right";
      k.wait = 9999;
      const ev = w.update({ dir: "right", run: false, confirm: false });
      expect(ev.some((e) => e.type === "wanderer")).toBe(true);
    }
    expect(pairs).toBeGreaterThan(0);
  });
  it("a straight walk down the road forces at most one encounter a minute", () => {
    for (let seed = 1; seed < 15; seed++) {
      const { w } = atRun([1, 6], seed);
      let forced = 0;
      for (let f = 0; f < 3600; f++) {
        const ev = w.update({ dir: w.player.x < 36 ? "right" : null, run: false, confirm: false });
        if (ev.some((e) => e.type === "wanderer" || e.type === "trainer" || e.type === "rustle")) forced++;
      }
      expect(forced, `seed ${seed}`).toBeLessThanOrEqual(1);
    }
  });
  it("one rustling patch per visit rolls a battle", () => {
    const { w } = atRun([2, 6], 3);
    expect(w.rustle).not.toBeNull();
    const [x, y] = w.rustle!;
    w.wanderers = [];
    w.player.x = x;
    w.player.y = y - 1 >= 0 && w.map.tile(x, y - 1) && !w.map.tile(x, y - 1)!.solid ? y - 1 : y + 1;
    const dir = w.player.y < y ? "down" : "up";
    const ev = run(w, { dir, run: false, confirm: false }, 20);
    expect(ev.some((e) => e.type === "rustle")).toBe(true);
    expect(w.rustle).toBeNull();
  });
});

describe("Kithward input feel", () => {
  it("a short tap moves one tile; a press near the end of a step queues the next", () => {
    const s = newSave("A", 1);
    s.flags.push("story.intro");
    s.pos = [5, 6];
    s.facing = "right";
    const w = new World(s);
    run(w, { ...idle, dir: "right" }, 6);
    run(w, idle, 20);
    expect(w.player.x).toBe(6);
    run(w, { ...idle, dir: "right" }, 6);
    w.update({ ...idle, dir: "right", pressed: "right" });
    run(w, idle, 30);
    expect(w.player.x).toBe(8);
  });
});
