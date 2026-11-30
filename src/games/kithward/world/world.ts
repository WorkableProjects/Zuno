import type { Dir, Phase } from "../data/types";
import { mapById } from "../data/maps";
import { hasFlag, timePhase, type KwSave } from "../state/save";
import { DELTA, loadMap, walkable, type LoadedMap, type NpcDef, type Warp } from "./map";
import { holds } from "./dialogue";
import { TILE } from "../engine/scale";
import { mulberry32, type Rng } from "../engine/rng";
import { encounterById } from "../data/encounters";
import { inZone, rollEntry, spawnWanderers } from "./encounters";
import { fieldSkills } from "./fieldSkills";
import type { Affinity } from "../data/types";

/**
 * Overworld rules (GAME_DESIGN §4). Pure: no DOM. Tile-locked movement with interpolation, input buffering,
 * tap-to-turn, NPC schedules, and interaction lookup. The UI calls update() at 60 Hz and reacts to the events.
 */
export const WALK_FRAMES = 8;
export const RUN_FRAMES = 4;
export const TURN_FRAMES = 5; // ~80 ms
const BUFFER_FRAMES = 4;
const NPC_PAUSE = 90;

export interface Walker {
  x: number;
  y: number;
  facing: Dir;
  /** Movement in progress: from tile, frames done, frames total. */
  move: { fx: number; fy: number; t: number; n: number } | null;
  /** Walk-cycle counter for animation. */
  steps: number;
}
export interface NpcRt extends Walker {
  def: NpcDef;
  wp: number;
  wait: number;
  hidden: boolean;
  phase: Phase;
}
export interface WanderRt extends Walker {
  id: number;
  species: string;
  level: number;
  zone: number;
  wait: number;
  behaviour: "graze" | "patrol" | "flee" | "curious";
  alerted: number;
  /** A second wild kith that joins the battle (pair spawn). */
  partner?: { species: string; level: number };
}

export type WorldEvent =
  | { type: "warp"; warp: Warp }
  | { type: "step"; x: number; y: number }
  | { type: "sign"; text: string }
  | { type: "npc"; npc: NpcRt }
  | { type: "object"; id: string; dialogue?: string }
  | { type: "item"; index: number }
  | { type: "trigger"; dialogue: string }
  | { type: "trainer"; npc: NpcRt }
  | { type: "wanderer"; w: WanderRt }
  | { type: "rustle"; species: string; level: number }
  | { type: "bump" };

export interface WorldInput {
  dir: Dir | null;
  /** A direction newly pressed this frame (input buffering uses presses, not holds). */
  pressed?: Dir | null;
  run: boolean;
  confirm: boolean;
}

export const pixelPos = (w: Walker): { px: number; py: number } => {
  if (!w.move) return { px: w.x * TILE, py: w.y * TILE };
  const k = w.move.t / w.move.n;
  return { px: Math.round((w.move.fx + (w.x - w.move.fx) * k) * TILE), py: Math.round((w.move.fy + (w.y - w.move.fy) * k) * TILE) };
};

export class World {
  map: LoadedMap;
  player: Walker;
  npcs: NpcRt[] = [];
  wanderers: WanderRt[] = [];
  /** Tiles where a warp was just used; ignored until the player steps off. */
  private holdTurn = 0;
  private queued: Dir | null = null;
  frame = 0;
  /** Set while dialogue/battle is open: the world stops moving. */
  frozen = false;
  rng: Rng;
  private wid = 0;
  /** This visit's rustling patch (one per area visit), or null once used. */
  rustle: [number, number] | null = null;

  constructor(public save: KwSave) {
    const def = mapById(save.area) ?? mapById("brookfield")!;
    this.map = loadMap(def);
    this.player = { x: save.pos[0], y: save.pos[1], facing: save.facing, move: null, steps: 0 };
    this.rng = mulberry32(save.rngSeed ^ 0x77);
    this.spawnNpcs();
    this.newVisit();
  }

  /** Fresh wanderers and a new rustling patch for this visit. */
  private newVisit(): void {
    this.wanderers = [];
    this.topUp();
    const grass: Array<[number, number]> = [];
    for (const sp of this.map.def.spawns)
      for (let y = sp.zone[0][1]; y <= sp.zone[1][1]; y++) for (let x = sp.zone[0][0]; x <= sp.zone[1][0]; x++) if (this.map.tile(x, y)?.rustle) grass.push([x, y]);
    this.rustle = grass.length ? grass[Math.floor(this.rng() * grass.length)] : null;
  }

  topUp(): void {
    if (!this.save.flags.includes("story.starter")) return;
    this.wanderers.push(...spawnWanderers(this.map, this.wanderers, timePhase(this.save), this.save, this.rng, (x, y) => this.occupied(x, y), () => ++this.wid));
  }

  /** Enter another map at a spawn point. */
  enter(area: string, pos: [number, number], facing: Dir): void {
    const def = mapById(area);
    if (!def) return;
    this.map = loadMap(def);
    this.save.area = def.id;
    this.player = { x: pos[0], y: pos[1], facing, move: null, steps: 0 };
    this.save.pos = [...pos];
    this.save.facing = facing;
    this.queued = null;
    this.spawnNpcs();
    this.newVisit();
  }

  private spawnNpcs(): void {
    const phase = timePhase(this.save);
    this.npcs = this.map.def.npcs
      .filter((n) => (!n.requires || holds(this.save, n.requires)) && (!n.hiddenIf || !holds(this.save, n.hiddenIf)))
      .map((def) => {
        const sch = def.schedule?.[phase];
        const at = sch?.path[0] ?? def.at;
        return { def, x: at[0], y: at[1], facing: def.facing, move: null, steps: 0, wp: 0, wait: NPC_PAUSE, hidden: !!sch?.hidden, phase };
      });
  }

  /** Re-applies NPC visibility rules after flags change (e.g. a trainer appears after the starter). */
  refreshNpcs(): void {
    const keep = new Map(this.npcs.map((n) => [n.def.id, n]));
    this.spawnNpcs();
    this.npcs = this.npcs.map((n) => keep.get(n.def.id) ?? n);
  }

  occupied(x: number, y: number, except?: Walker): boolean {
    if (this.player !== except && ((this.player.x === x && this.player.y === y) || (this.player.move && this.player.move.fx === x && this.player.move.fy === y))) return true;
    for (const n of this.npcs) if (n !== except && !n.hidden && n.x === x && n.y === y) return true;
    for (const w of this.wanderers) if (w !== except && w.x === x && w.y === y) return true;
    return false;
  }

  facingTile(w: Walker = this.player): [number, number] {
    const [dx, dy] = DELTA[w.facing];
    return [w.x + dx, w.y + dy];
  }

  private tryStep(w: Walker, dir: Dir, frames: number): boolean {
    w.facing = dir;
    const [dx, dy] = DELTA[dir];
    const nx = w.x + dx;
    const ny = w.y + dy;
    const ledge = this.map.tile(nx, ny)?.ledge;
    if ((!walkable(this.map, nx, ny, dir) && !(w === this.player && this.gateOpen(nx, ny))) || this.occupied(nx, ny, w)) return false;
    const land = ledge ? ny + 1 : ny;
    if (ledge && (!walkable(this.map, nx, land, dir) || this.occupied(nx, land, w))) return false;
    w.move = { fx: w.x, fy: w.y, t: 0, n: ledge ? frames * 2 : frames };
    w.x = nx;
    w.y = land;
    w.steps++;
    return true;
  }

  update(input: WorldInput): WorldEvent[] {
    this.frame++;
    const ev: WorldEvent[] = [];
    if (this.frozen) return ev;
    this.updatePlayer(input, ev);
    this.updateNpcs(ev);
    if (!ev.length) this.updateWanderers(ev);
    if (this.frame % 600 === 0) this.topUp();
    return ev;
  }

  private updatePlayer(input: WorldInput, ev: WorldEvent[]): void {
    const p = this.player;
    if (p.move) {
      p.move.t++;
      if (input.pressed && p.move.n - p.move.t < BUFFER_FRAMES) this.queued = input.pressed;
      if (p.move.t < p.move.n) return;
      p.move = null;
      this.save.pos = [p.x, p.y];
      this.save.facing = p.facing;
      ev.push({ type: "step", x: p.x, y: p.y });
      const warp = this.map.def.warps.find((w) => w.at[0] === p.x && w.at[1] === p.y);
      if (warp) {
        this.queued = null;
        ev.push({ type: "warp", warp });
        return;
      }
      const trig = this.map.def.triggers.find((t) => t.at[0] === p.x && t.at[1] === p.y && (!t.requires || holds(this.save, t.requires)) && (!t.unless || !holds(this.save, t.unless)));
      if (trig) {
        this.queued = null;
        ev.push({ type: "trigger", dialogue: trig.dialogue });
        return;
      }
      if (this.rustle && this.rustle[0] === p.x && this.rustle[1] === p.y && this.save.flags.includes("story.starter")) {
        const sp = this.map.def.spawns.find((z) => p.x >= z.zone[0][0] && p.x <= z.zone[1][0] && p.y >= z.zone[0][1] && p.y <= z.zone[1][1]);
        const table = sp && encounterById(sp.table);
        this.rustle = null;
        const roll = table && rollEntry(table, timePhase(this.save), this.save, this.rng, 3);
        if (roll) {
          this.queued = null;
          ev.push({ type: "rustle", ...roll });
          return;
        }
      }
      const seen = this.trainerSees();
      if (seen) {
        this.queued = null;
        ev.push({ type: "trainer", npc: seen });
        return;
      }
    }
    if (input.confirm) {
      this.queued = null;
      const hit = this.interaction();
      if (hit) ev.push(hit);
      return;
    }
    const dir = input.dir ?? this.queued;
    this.queued = null;
    if (!dir) {
      this.holdTurn = 0;
      return;
    }
    if (dir !== p.facing && !p.move && this.holdTurn === 0 && !input.run) {
      p.facing = dir;
      this.save.facing = dir;
      this.holdTurn = 1;
      return;
    }
    if (this.holdTurn > 0 && this.holdTurn < TURN_FRAMES && input.dir) {
      this.holdTurn++;
      return;
    }
    this.holdTurn = 0;
    if (!this.tryStep(p, dir, input.run ? RUN_FRAMES : WALK_FRAMES)) {
      // Walking into a wanderer starts a battle.
      const [fx, fy] = this.facingTile();
      const w = this.wanderers.find((x) => x.x === fx && x.y === fy);
      if (w) ev.push({ type: "wanderer", w });
      else ev.push({ type: "bump" });
    }
  }

  /** A gate tile the party's field skills can pass (fords, bramble). */
  gateOpen(x: number, y: number): boolean {
    const g = this.map.def.gates.find((q) => q.at[0] === x && q.at[1] === y);
    return !!g && fieldSkills(this.save).has(g.needs as Affinity);
  }
  /** The skill a blocking gate in front of the player needs, if any. */
  gateAhead(): string | null {
    const [x, y] = this.facingTile();
    const g = this.map.def.gates.find((q) => q.at[0] === x && q.at[1] === y);
    return g && !this.gateOpen(x, y) ? g.needs : null;
  }

  /** What the player is facing, in priority order: NPC, object, sign, item. Counters are reached across. */
  interaction(): WorldEvent | null {
    let [x, y] = this.facingTile();
    if (this.map.tile(x, y)?.counter) {
      const [dx, dy] = DELTA[this.player.facing];
      x += dx;
      y += dy;
    }
    const npc = this.npcs.find((n) => !n.hidden && n.x === x && n.y === y);
    if (npc) {
      npc.facing = ({ up: "down", down: "up", left: "right", right: "left" } as const)[this.player.facing];
      return { type: "npc", npc };
    }
    const obj = this.map.def.objects.find((o) => o.at[0] === x && o.at[1] === y);
    if (obj) return { type: "object", id: obj.id, dialogue: obj.dialogue };
    const sign = this.map.def.signs.find((s) => s.at[0] === x && s.at[1] === y);
    if (sign) return { type: "sign", text: sign.after && hasFlag(this.save, sign.after.flag) ? sign.after.text : sign.text };
    const idx = this.map.def.items.findIndex((it) => it.at[0] === x && it.at[1] === y && !hasFlag(this.save, it.flag));
    if (idx >= 0) return { type: "item", index: idx };
    return null;
  }

  /** A trainer whose clear sightline (in its facing direction) reaches the player. */
  trainerSees(): NpcRt | null {
    const p = this.player;
    for (const n of this.npcs) {
      const t = n.def.trainer;
      if (!t || n.hidden || t.sight <= 0 || hasFlag(this.save, `trainer.${t.id}`)) continue;
      const [dx, dy] = DELTA[n.facing];
      for (let i = 1; i <= t.sight; i++) {
        const x = n.x + dx * i;
        const y = n.y + dy * i;
        if (x === p.x && y === p.y) return n;
        if (!walkable(this.map, x, y, n.facing) || this.occupied(x, y, p)) break;
      }
    }
    return null;
  }

  /** Wanderer behaviours: graze (idle hops), patrol (roam the zone), flee (back away), curious (approach within 3). */
  private updateWanderers(ev: WorldEvent[]): void {
    const p = this.player;
    for (const w of this.wanderers) {
      if (w.alerted > 0) w.alerted--;
      if (w.move) {
        w.move.t++;
        if (w.move.t >= w.move.n) w.move = null;
        continue;
      }
      const dist = Math.abs(w.x - p.x) + Math.abs(w.y - p.y);
      const quiet = (this.save.quietSteps ?? 0) > 0 && dist <= 6;
      if (--w.wait > 0) continue;
      w.wait = w.behaviour === "graze" ? 90 + Math.floor(this.rng() * 120) : 40 + Math.floor(this.rng() * 60);
      let dir: Dir;
      if (w.behaviour === "curious" && dist <= 3 && !quiet) {
        if (w.alerted === 0) w.alerted = 40;
        dir = Math.abs(p.x - w.x) > Math.abs(p.y - w.y) ? (p.x > w.x ? "right" : "left") : p.y > w.y ? "down" : "up";
        const [dx, dy] = DELTA[dir];
        if (w.x + dx === p.x && w.y + dy === p.y && !p.move) {
          w.facing = dir === "left" || dir === "right" ? dir : w.facing;
          ev.push({ type: "wanderer", w });
          return;
        }
      } else if ((w.behaviour === "flee" && dist <= 3) || quiet) {
        dir = Math.abs(p.x - w.x) > Math.abs(p.y - w.y) ? (p.x > w.x ? "left" : "right") : p.y > w.y ? "up" : "down";
      } else {
        dir = (["up", "down", "left", "right"] as const)[Math.floor(this.rng() * 4)];
        if (w.behaviour === "graze" && this.rng() < 0.6) {
          if (dir === "left" || dir === "right") w.facing = dir;
          continue;
        }
      }
      const [dx, dy] = DELTA[dir];
      const nx = w.x + dx;
      const ny = w.y + dy;
      if (!inZone(this.map, w, nx, ny, w.behaviour === "curious" ? 1 : 0) || !walkable(this.map, nx, ny, dir) || this.map.tile(nx, ny)?.ledge) continue;
      const facing = dir === "left" || dir === "right" ? dir : w.facing;
      if (this.tryStep(w, dir, WALK_FRAMES * 2)) w.facing = facing;
      else w.facing = facing;
    }
  }

  private updateNpcs(ev: WorldEvent[]): void {
    void ev;
    const phase = timePhase(this.save);
    for (const n of this.npcs) {
      if (n.phase !== phase) {
        n.phase = phase;
        n.wp = 0;
        n.hidden = !!n.def.schedule?.[phase]?.hidden;
      }
      if (n.move) {
        n.move.t++;
        if (n.move.t >= n.move.n) n.move = null;
        continue;
      }
      if (n.def.trainer && !hasFlag(this.save, `trainer.${n.def.trainer.id}`)) continue; // trainers hold position
      const path = n.def.schedule?.[phase]?.path;
      if (!path || path.length === 0) continue;
      const [tx, ty] = path[n.wp % path.length];
      if (n.x === tx && n.y === ty) {
        if (path.length === 1) continue;
        if (--n.wait > 0) continue;
        n.wait = NPC_PAUSE;
        n.wp = (n.wp + 1) % path.length;
        continue;
      }
      const dir: Dir = n.x !== tx ? (tx > n.x ? "right" : "left") : ty > n.y ? "down" : "up";
      if (!this.tryStep(n, dir, WALK_FRAMES * 2)) n.facing = dir;
    }
  }
}
