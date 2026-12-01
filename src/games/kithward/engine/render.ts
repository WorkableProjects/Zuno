import { ACTOR_SPRITES, BUBBLE_EXCLAIM, PLAYER_LOOKS } from "../art/actors";
import { KITH_SPRITES } from "../art/kith";
import { PALETTE, REMAPS, type Remap } from "../art/palette";
import { flipX, spriteCanvas, type SpriteDef } from "../art/sprite";
import { VALLEY_TILES } from "../art/tiles/valley";
import type { Phase } from "../data/types";
import { hasFlag, type KwSave } from "../state/save";
import { TILE_KINDS } from "../world/tiles";
import { pixelPos, type Walker, type World } from "../world/world";
import { cameraFor } from "./camera";
import { TILE } from "./scale";

/** Draws the overworld at logical resolution (320×192). The caller scales the canvas by an integer factor. */

const tileFrame = (art: string, frame: number, slow: boolean): SpriteDef | undefined => {
  const t = VALLEY_TILES[art];
  if (!t) return undefined;
  if (!Array.isArray(t)) return t;
  const rate = slow ? 30 : 15; // frames per animation step at 60 Hz (4 fps, half rate when still)
  return t[Math.floor(frame / rate) % t.length];
};

const lookCache = new Map<string, SpriteDef>();
function withLook(d: SpriteDef, look: number, key: string): SpriteDef {
  const id = `${key}|${look}`;
  let s = lookCache.get(id);
  if (!s) lookCache.set(id, (s = { ...d, legend: { ...d.legend, ...(PLAYER_LOOKS[look] ?? {}) } }));
  return s;
}
const flipCache = new WeakMap<SpriteDef, SpriteDef>();
const flipped = (d: SpriteDef) => {
  let f = flipCache.get(d);
  if (!f) flipCache.set(d, (f = flipX(d)));
  return f;
};

function blit(g: CanvasRenderingContext2D, d: SpriteDef | undefined, x: number, y: number, remap?: Remap, remapId = "") {
  if (!d) return;
  const c = spriteCanvas(d, remap, remapId);
  if (c) g.drawImage(c as CanvasImageSource, Math.round(x), Math.round(y));
}

function actorFrame(set: SpriteDef[], w: Walker): SpriteDef {
  if (!w.move) return set[0];
  const half = w.move.t < w.move.n / 2;
  if (set.length >= 3) return half ? set[1 + (w.steps % 2)] : set[0];
  return half ? set[1] : set[0];
}

export interface RenderOpts {
  phase: Phase;
  still: boolean;
  exclaim?: { x: number; y: number } | null;
  weather?: "clear" | "rain" | "sun" | "fog" | "wind";
}

export function drawWorld(g: CanvasRenderingContext2D, world: World, save: KwSave, frame: number, o: RenderOpts): void {
  // The view is the canvas: it grows with the window (GameView sizes it), so the camera shows more map, never a frame.
  const VIEW_W = g.canvas.width;
  const VIEW_H = g.canvas.height;
  const m = world.map;
  const indoor = !!m.def.indoor;
  const remap = indoor ? undefined : REMAPS[o.phase];
  const rid = indoor ? "" : o.phase;
  const { px, py } = pixelPos(world.player);
  const cam = cameraFor(px + 8, py + 8, m.w * TILE, m.h * TILE, VIEW_W, VIEW_H);
  g.imageSmoothingEnabled = false;
  g.fillStyle = PALETTE.night0;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(m.w - 1, Math.floor((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(m.h - 1, Math.floor((cam.y + VIEW_H) / TILE));
  const HEAL: Record<string, string> = { brookfield: "story.seal1", "mill-run": "story.seal1", "lantern-ford": "story.seal2", reedmarsh: "story.seal2", bellmere: "story.seal3", fernhollow: "story.seal3", saltreach: "story.seal4", gloamcave: "story.seal4", cindertop: "story.hulk" };
  // Place Healing (GAME_DESIGN §2C): lit Waystones and released kith bring flowers back to the grass.
  const healed = hasFlag(save, `healed.${m.def.id}`) || (!!HEAL[m.def.id] && hasFlag(save, HEAL[m.def.id]));
  const lit = (id: string) => hasFlag(save, `area.${m.def.id}.${id}`) || hasFlag(save, `area.${m.def.id}.lit`);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const kind = m.kindAt(x, y)!;
      let art = TILE_KINDS[kind].art;
      if (art === "grass2" && healed) art = "flowers";
      if (art === "waystone_top" && hasFlag(save, "story.seal1")) art = "waystone_top_lit";
      const obj = kind === "lantern" ? m.def.objects.find((ob) => ob.at[0] === x && ob.at[1] === y && ob.id.startsWith("lantern")) : undefined;
      const unlit = !!obj && !lit(obj.id);
      const prop = indoor && (kind === "lantern" || kind === "sign" || kind === "waystone_top" || kind === "waystone_base");
      const r = prop ? { ...REMAPS.onStone, ...(unlit ? REMAPS.unlit : {}) } : unlit ? REMAPS.unlit : remap;
      const rKey = prop ? (unlit ? "stone-unlit" : "stone") : unlit ? "unlit" : rid;
      let tf = tileFrame(art, frame, o.still);
      if (art === "tallgrass") {
        const rs = world.rustle;
        const near = rs && rs[0] === x && rs[1] === y && Math.abs(x - world.player.x) + Math.abs(y - world.player.y) <= 4;
        tf = (VALLEY_TILES.tallgrass as SpriteDef[])[near && !o.still ? Math.floor(frame / 6) % 2 : 0];
      }
      blit(g, tf, x * TILE - cam.x, y * TILE - cam.y, r, rKey);
    }
  // Items: a tied paper bundle; hidden ones only sparkle when near (every ~6 s).
  for (const it of m.def.items) {
    if (hasFlag(save, it.flag)) continue;
    const ix = it.at[0] * TILE - cam.x;
    const iy = it.at[1] * TILE - cam.y;
    if (!it.hidden) {
      g.fillStyle = PALETTE.ink;
      g.fillRect(ix + 4, iy + 6, 8, 7);
      g.fillStyle = PALETTE.paper0;
      g.fillRect(ix + 5, iy + 7, 6, 5);
      g.fillStyle = PALETTE.lamp1;
      g.fillRect(ix + 7, iy + 7, 2, 5);
    } else if (Math.abs(it.at[0] - world.player.x) + Math.abs(it.at[1] - world.player.y) <= 3 && frame % 360 < 24) {
      g.fillStyle = PALETTE.pure;
      const s = frame % 360 < 12 ? 1 : 2;
      g.fillRect(ix + 8 - s, iy + 8, s * 2 + 1, 1);
      g.fillRect(ix + 8, iy + 8 - s, 1, s * 2 + 1);
    }
  }
  type Draw = { y: number; fn: () => void };
  const draws: Draw[] = [];
  for (const n of world.npcs) {
    if (n.hidden) continue;
    const set = ACTOR_SPRITES[n.def.sprite]?.[n.facing];
    if (!set) continue;
    const p = pixelPos(n);
    draws.push({ y: p.py, fn: () => blit(g, actorFrame(set, n), p.px - cam.x, p.py - 8 - cam.y, remap, rid) });
    if (n.def.icon) {
      draws.push({ y: p.py + 0.1, fn: () => drawIcon(g, n.def.icon!, p.px - cam.x + 4, p.py - 16 - cam.y, frame) });
    }
  }
  for (const w of world.wanderers) {
    const s = KITH_SPRITES[w.species];
    if (!s) continue;
    const p = pixelPos(w);
    const f = s.ow[Math.floor(frame / (o.still ? 40 : 20)) % 2];
    const d = w.facing === "left" ? flipped(f) : f;
    draws.push({ y: p.py, fn: () => blit(g, d, p.px - cam.x, p.py - cam.y, remap, rid) });
    if (w.alerted > 0) draws.push({ y: 9999, fn: () => blit(g, BUBBLE_EXCLAIM, p.px - cam.x + 4, p.py - 10 - cam.y) });
  }
  {
    const set = ACTOR_SPRITES.player[world.player.facing];
    const d = withLook(actorFrame(set, world.player), save.look, `${world.player.facing}|${set.indexOf(actorFrame(set, world.player))}`);
    draws.push({ y: py, fn: () => blit(g, d, px - cam.x, py - 8 - cam.y, remap, rid) });
  }
  draws.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
  for (const oh of m.overhead) {
    if (oh.x < x0 - 1 || oh.x > x1 + 1 || oh.y < y0 - 1 || oh.y > y1 + 1) continue;
    blit(g, tileFrame(TILE_KINDS[oh.kind].art, frame, o.still), oh.x * TILE - cam.x, oh.y * TILE - cam.y, remap, rid);
  }
  if (!indoor && o.weather && o.weather !== "clear") {
    if (o.weather === "rain") {
      g.fillStyle = PALETTE.water3;
      for (let i = 0; i < 60; i++) {
        const x = (i * 53 + frame * 3) % VIEW_W;
        const y = (i * 37 + frame * 6) % VIEW_H;
        g.fillRect(x, y, 1, 3);
      }
    } else if (o.weather === "fog") {
      g.fillStyle = PALETTE.paper0;
      for (let y = 0; y < VIEW_H; y += 2) for (let x = (y / 2) % 2; x < VIEW_W; x += 4) g.fillRect(x, y, 1, 1);
    } else if (o.weather === "wind") {
      g.fillStyle = PALETTE.paper1;
      for (let i = 0; i < 14; i++) g.fillRect((i * 71 + frame * 4) % VIEW_W, (i * 43) % VIEW_H, 6, 1);
    }
  }
  if (o.exclaim) blit(g, BUBBLE_EXCLAIM, o.exclaim.x * TILE - cam.x + 4, o.exclaim.y * TILE - 18 - cam.y);
}

/** 12px heal/shop marker drawn above helpful NPCs. */
function drawIcon(g: CanvasRenderingContext2D, kind: "heal" | "shop" | "quest", x: number, y: number, frame: number) {
  const bob = Math.floor(frame / 30) % 2;
  g.fillStyle = PALETTE.ink;
  g.fillRect(x, y + bob, 8, 8);
  g.fillStyle = PALETTE.paper0;
  g.fillRect(x + 1, y + 1 + bob, 6, 6);
  g.fillStyle = kind === "heal" ? PALETTE.bloom1 : PALETTE.lamp1;
  if (kind === "heal") {
    g.fillRect(x + 3, y + 2 + bob, 2, 4);
    g.fillRect(x + 2, y + 3 + bob, 4, 2);
  } else g.fillRect(x + 2, y + 2 + bob, 4, 4);
}
