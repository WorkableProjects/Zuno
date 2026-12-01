import { KITH_SPRITES } from "../art/kith";
import { PALETTE, REMAPS, type PaletteKey } from "../art/palette";
import { spriteCanvas, type SpriteDef } from "../art/sprite";
import { affinityIcon } from "../art/icons";
import type { Battle, SlotRef } from "../battle/battle";
import type { Phase, TileId } from "../data/types";
import { VIEW_H as STAGE_H, VIEW_W as STAGE_W } from "../engine/scale";

/** Presentation state the HUD updates while it plays battle events (rules never wait on this). */
export interface StageAnim {
  /** uid → effect and the frame it started. */
  fx: Map<string, { kind: "lunge" | "hit" | "faint" | "enter"; t0: number; dir: 1 | -1 }>;
  shake: number;
  /** uids currently hidden (fainted and gone). */
  gone: Set<string>;
  wipe: number;
}
export const newAnim = (): StageAnim => ({ fx: new Map(), shake: 0, gone: new Set(), wipe: 0 });

const FOE_POS: Array<[number, number]> = [[178, 22], [244, 40]];
const MY_POS: Array<[number, number]> = [[34, 100], [102, 116]];
export const slotPos = (r: SlotRef): [number, number] => (r.side === 1 ? FOE_POS : MY_POS)[r.slot];

const TILE_COL: Record<TileId, [PaletteKey, PaletteKey]> = {
  embers: ["lamp1", "lamp3"], puddle: ["water1", "water3"], thicket: ["leaf1", "leaf3"], gust: ["paper1", "water3"], rubble: ["stone1", "stone3"], static: ["hum1", "hum2"],
};
const TILE_AFF: Record<TileId, string> = { embers: "ember", puddle: "tide", thicket: "bloom", gust: "gale", rubble: "stone", static: "hum" };

function blit(g: CanvasRenderingContext2D, d: SpriteDef, x: number, y: number, remap?: Record<string, string>, id = "") {
  const c = spriteCanvas(d, remap as never, id);
  if (c) g.drawImage(c as CanvasImageSource, Math.round(x), Math.round(y));
}

function rects(g: CanvasRenderingContext2D, list: Array<[number, number, number, number, PaletteKey]>) {
  for (const [x, y, w, h, k] of list) {
    g.fillStyle = PALETTE[k];
    g.fillRect(x, y, w, h);
  }
}

/** A stepped ellipse platform. */
function platform(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, top: PaletteKey, rim: PaletteKey) {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    g.fillStyle = PALETTE[y > ry - 2 ? rim : top];
    g.fillRect(cx - w, cy + y, w * 2, 1);
  }
}

/** Tile strip: colour band plus a pattern (stripes, dots, waves) so it never relies on colour alone. */
function tileStrip(g: CanvasRenderingContext2D, x: number, y: number, w: number, tile: TileId, frame: number) {
  const [a, b] = TILE_COL[tile];
  rects(g, [[x, y, w, 5, a]]);
  g.fillStyle = PALETTE[b];
  for (let i = 0; i < w; i++) {
    const on = tile === "puddle" || tile === "gust" ? (i + Math.floor(frame / 20)) % 6 < 2 && (i % 6 < 3 ? 1 : 3) : tile === "embers" || tile === "static" ? (i % 4 === 0 ? 2 : 0) : (i + (tile === "rubble" ? 0 : 2)) % 5 === 0 ? 1 : 0;
    if (on) g.fillRect(x + i, y + (on as number), 1, 1);
  }
  const icon = affinityIcon(TILE_AFF[tile]);
  rects(g, [[x + w - 15, y - 4, 14, 14, "ink"], [x + w - 14, y - 3, 12, 12, "paper0"]]);
  blit(g, icon, x + w - 14, y - 3);
}

export function drawBattle(g: CanvasRenderingContext2D, b: Battle, anim: StageAnim, frame: number, phase: Phase, still: boolean): void {
  g.imageSmoothingEnabled = false;
  // The battle stage is laid out at 320x192 and centred on a canvas that fills the screen; the field extends to the edges.
  const VIEW_W = g.canvas.width;
  const VIEW_H = g.canvas.height;
  const ox = Math.floor((VIEW_W - STAGE_W) / 2);
  const oy = Math.floor((VIEW_H - STAGE_H) / 2);
  const sky: PaletteKey[] = phase === "night" ? ["night0", "night1"] : phase === "dusk" ? ["bloom0", "lamp1"] : phase === "dawn" ? ["hum1", "bloom2"] : ["water2", "water3"];
  rects(g, [[0, 0, VIEW_W, oy + 40, sky[0]], [0, oy + 40, VIEW_W, 24, sky[1]], [0, oy + 64, VIEW_W, VIEW_H - oy - 64, phase === "night" ? "leaf0" : "leaf1"]]);
  // Far hedge line and grass texture, across the whole width.
  g.fillStyle = PALETTE.leaf0;
  for (let x = 0; x < VIEW_W; x += 8) g.fillRect(x, oy + 58 + ((x / 8) % 3), 8, 8);
  g.fillStyle = PALETTE.leaf2;
  for (let i = 0; i < Math.ceil((VIEW_W * VIEW_H) / 1000); i++) g.fillRect((i * 53) % VIEW_W, oy + 70 + ((i * 37) % Math.max(1, VIEW_H - oy - 70)), 2, 1);
  g.save();
  g.translate(ox, oy);
  platform(g, 232, 70, 70, 9, "leaf2", "leaf0");
  platform(g, 92, 166, 86, 11, "leaf2", "leaf0");
  if (b.sides[1].tile) tileStrip(g, 164, 82, 140, b.sides[1].tile.id, still ? 0 : frame);
  if (b.sides[0].tile) tileStrip(g, 12, 180, 160, b.sides[0].tile.id, still ? 0 : frame);
  const sx = anim.shake > 0 && !still ? (anim.shake % 2 ? 1 : -1) : 0;
  if (anim.shake > 0) anim.shake--;
  for (const side of [1, 0] as const) {
    for (const slot of [0, 1] as const) {
      const i = b.sides[side].active[slot];
      const f = i === null ? null : b.sides[side].team[i];
      if (!f || anim.gone.has(f.k.uid)) continue;
      const set = KITH_SPRITES[f.k.species];
      if (!set) continue;
      let [x, y] = slotPos({ side, slot });
      const fx = anim.fx.get(f.k.uid);
      let remap: Record<string, string> | undefined = f.k.lamplit ? REMAPS.lamplit : undefined;
      let rid = f.k.lamplit ? "lamplit" : "";
      let sprite: SpriteDef = side === 1 ? set.front : set.back;
      // Idle: breathe (1px) and blink every few seconds.
      const idle = still ? 0 : Math.floor((frame + slot * 17 + side * 31) / 10) % 4;
      if (side === 1 && !still && (frame + slot * 97) % 240 < 8) sprite = set.frontBlink;
      if (idle === 2 || idle === 3) y += 1;
      if (fx) {
        const t = frame - fx.t0;
        if (fx.kind === "lunge") {
          const dx = side === 0 ? 1 : -1;
          x += t < 6 ? -2 * dx : t < 14 ? 4 * dx : 0;
          y += t < 6 ? 0 : t < 14 ? -2 * dx : 0;
          if (t > 27) anim.fx.delete(f.k.uid);
        } else if (fx.kind === "hit") {
          if (t < 8 && Math.floor(t / 2) % 2 === 0) {
            remap = REMAPS.flash;
            rid = "flash";
          }
          x += t < 8 && !still ? (side === 1 ? 2 : -2) : 0;
          if (t > 8) anim.fx.delete(f.k.uid);
        } else if (fx.kind === "faint") {
          const k = Math.min(1, t / 24);
          y += Math.round(8 * k);
          remap = REMAPS.faint;
          rid = "faint";
          if (t > 24) {
            anim.gone.add(f.k.uid);
            anim.fx.delete(f.k.uid);
          }
        } else if (fx.kind === "enter") {
          x += Math.round((1 - Math.min(1, t / 12)) * (side === 1 ? 60 : -60));
          if (t > 12) anim.fx.delete(f.k.uid);
        }
      }
      blit(g, sprite, x + sx, y, remap, rid);
    }
  }
  g.restore();
  if (anim.wipe > 0) {
    // Page-turn: a diagonal paper edge sweeping off.
    const k = anim.wipe / 30;
    g.fillStyle = PALETTE.paper0;
    g.beginPath();
    const edge = (1 - k) * (VIEW_W + VIEW_H);
    g.moveTo(edge, 0);
    g.lineTo(VIEW_W + VIEW_H, 0);
    g.lineTo(VIEW_W + VIEW_H, VIEW_H);
    g.lineTo(edge - VIEW_H, VIEW_H);
    g.closePath();
    g.fill();
    anim.wipe = Math.max(0, anim.wipe - (still ? 10 : 1));
  }
}
