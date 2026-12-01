# Kithward Art Style: "Lamplit Pixel"

The visual contract. If a change breaks a rule here, change the rule here first, on purpose.

## 1. The idea
Handcrafted pixel art on a strict grid, lit like a valley at dusk: cool blue-green shadows, warm lamp-amber highlights. The world is
the bright, detailed layer; the interface is a **field journal** — paper, ink and stitched leather — framing it. Mood: *walking home
at dusk with a lantern, something rustling in the hedge.*

## 2. Why this direction (options evaluated)
| Option | Pros | Cons | Verdict |
|---|---|---|---|
| A. Handcrafted pixel art | Readable at small sizes; huge genre literacy; tiny files; can be authored as text grids in code (no binary pipeline, diffable) | Needs strict palette discipline; can read "retro clone" | **Chosen**, with a distinct palette and lighting rule |
| B. Modern illustrated 2D | Expressive creatures | Each creature needs painted art + animation rigs; inconsistent if produced quickly; no in-repo precedent for bitmaps | Rejected |
| C. Hybrid (pixel world + illustrated portraits) | Best of both | Two styles to keep consistent; doubles creature cost | Rejected for v1; portraits possible in Phase 3 |

Reference study: Coromon (clean 16px world, generous negative space), Chained Echoes (16px tiles with strong lighting), Eastward
(warm/cool palette split). We take *lighting and restraint*, not their sprites.

## 3. Palette — 32 colours + Pure, fixed
Every pixel in the game uses one of these. Ramps run dark→light. The ramps below hold 32 colours plus Pure white, so the
palette has **33 entries** (`art/palette.ts`; a test enforces the count).

| Ramp | Hexes |
|---|---|
| Ink (outline) | `#1A1626` |
| Night | `#24223A` `#33355A` `#4A5584` |
| Water | `#1E4D6B` `#2B7A8F` `#4FB0B0` `#9AE0D0` |
| Leaf | `#1F3D2E` `#2E6B3A` `#5A9B3E` `#A6CF58` |
| Earth | `#3B2A2A` `#6B4632` `#A06A3E` `#D9A066` |
| Stone | `#4A4B57` `#76788A` `#A9AAB8` `#DADBE5` |
| Lamp | `#8C3A1E` `#D4632A` `#F2A23A` `#FFD878` |
| Bloom | `#6B2E4F` `#B04A6E` `#E88AA0` |
| Hum | `#4A3A8C` `#7A68D0` `#BFB2F5` |
| Paper | `#F4E9D4` `#E3D2B0` |
| Pure | `#FFFFFF` |
Affinity keys: Ember=Lamp, Tide=Water, Bloom=Bloom+Leaf, Gale=Paper+Water light, Stone=Stone, Hum=Hum.
**CVD safe mode** (`html[data-cvd="safe"]`): affinity is never colour-only — every affinity has a glyph (§8) and battle tiles get a
pattern overlay (stripes, dots, waves).

## 4. Pixel rules
1. **One outline colour, Ink `#1A1626`**, 1 px, on the outside of characters and kith only. Tiles have no outlines (selout allowed on
   kith: interior outline may use the darkest ramp colour of the adjacent fill).
2. **Light from upper-left**, always. Shade with the next ramp step down; max 3 steps per material.
3. **No anti-aliasing** against transparency; manual AA inside shapes only, max 1 px.
4. No gradients, dithering only on sky and water (2-colour checker, 50% max).
5. **No sub-pixel motion.** Positions round to whole logical pixels before scaling.
6. Eyes: 2×2 or 2×3 with a 1 px Pure highlight top-left. Every kith has visible eyes or a clear "face" read.
7. **Silhouette test:** fill a sprite with Ink; it must be identifiable at 1× among the other 20.

## 5. Sizes and scale
| Asset | Logical size | Frames |
|---|---|---|
| Tile | 16×16 | water 4, flowers 2 |
| Player / NPC | 16×24 | 4 dirs × (idle 2, walk 4) ; run reuses walk at 1.5× |
| Overworld kith | 16×16 | 2 idle, 2 walk (left/right flipped) |
| Battle kith (front) | 48×48 (boss 80×80) | idle 4, attack 3, hit 2, faint 3 |
| Battle kith (back) | 48×48 | idle 2 |
| Icons (items, affinity, status) | 12×12 | 1 |
| Portrait (dialogue) | 32×32 | 2 expressions minimum |
The canvas picks the **largest integer scale** at which a 320×192 view fits, then grows its logical size to fill the whole
screen at that scale (the camera shows more map; battles centre a 320×192 stage and extend the field to the edges).
`imageSmoothingEnabled = false`; never stretched. Any remainder under one scaled pixel shows the backdrop (§9).

## 6. How sprites are authored
Sprites are text grids in TypeScript, one character per pixel, mapped to palette indices:
```ts
// src/games/kithward/art/kith/cindle.ts
export const CINDLE_FRONT_IDLE_0 = sprite(48, 48, `
  ......................KK........................
  .....................KLLK.......................
  ...`, { K: "ink", L: "lamp3", W: "paper0", ... });
```
`sprite()` rasterises once to an offscreen canvas and caches it. Palette swaps (time of day, Lamplit variant) are a remap table, not
new art. This keeps every pixel reviewable in a diff and guarantees palette compliance (a unit test rejects unknown keys).

## 7. Animation
- Idle: 4 frames at 6 fps; breathing = 1 px vertical squash on frames 2–3; blink every 3–6 s (random).
- Attack: anticipation (1 frame back 2 px) → strike (forward 4 px) → recover. Total ≤ 450 ms.
- Hit: 2-frame white flash (Pure remap) + 2 px knockback, 120 ms screen shake of 1 logical px (off under reduced motion).
- Faint: sink 8 px and fade to Night ramp over 400 ms.
- Ripening: silhouette pulse in Ink/Pure alternating, slowing over 2 s, then reveal. Reduced motion: crossfade 300 ms.
- Encounter transition: the journal page "turns" (diagonal wipe, 500 ms). Reduced motion: 150 ms fade.
- UI: 120 ms ease-out for panel slides; cursor bob 1 px at 2 Hz.
- Under `data-motion="reduced"` or motion governor `still`: no shake, no idle bob on UI, world idle animations keep at half rate.

## 8. UI art: "Field Journal"
- Panels: 9-slice paper `#F4E9D4` with 1 px Ink border and a 2 px stitched leather band (`#6B4632`) on the top edge of primary panels.
  Inner padding 6 logical px. No rounded corners beyond a 1 px notch.
- Selection: Lamp-amber `#F2A23A` 1 px inset frame + an Ink cursor arrow; never colour alone.
- Disabled: paper `#E3D2B0`, text 50% Ink, a diagonal 1 px hatch.
- Affinity glyphs (12×12): Ember flame, Tide wave, Bloom leaf, Gale spiral, Stone hex, Hum tuning fork.
- Status glyphs: Scorch flame-small, Soak droplet, Jitter zigzag, Drowsy "z", Rooted root, Daunted downward chevron.
- Forbidden by default: glass blur, glows, gradient text, emoji, pill buttons, drop shadows larger than 1 px.

## 9. Animated background — "Kithward Vista"
Behind the launcher page, the title screen and the save-slot screen (and filling letterbox space in-game). Follows the proven
`TidewaterVista.tsx` pattern.
- **Component:** `src/games/kithward/KithwardVista.tsx` + `kithwardVista.css`.
- **Five scenes**, each a 1600×900 SVG (`preserveAspectRatio="xMidYMid slice"`), drawn with **pixel-snapped rects** (each "pixel" =
  10 SVG units, so 160×90 virtual pixels, `shape-rendering="crispEdges"`):
  1. *Brookfield at dawn* — waterwheel turning, mist band, Mossbun on a wall.
  2. *Lantern Ford at dusk* — stilt houses, lanterns reflecting, Glimmerkoi rising.
  3. *Fernhollow at noon* — light shafts, Thistuft seeds drifting.
  4. *Gloamcave* — glow-moss pulses, Cindle's light moving through the dark.
  5. *Skyrest at night* — the Waystone relit, Hummoth crossing the moon.
- **Layers per scene:** sky, far, mid, near, foreground; parallax drift 4/8/16/24 px over the hold.
- **Timing:** hold 9 s each, 1.2 s crossfade, slow 1.04× push-in. Small loops inside a scene (waterwheel 4 frames at 4 fps,
  lanterns flicker, seeds drift) animate via CSS `transform`/`opacity` and `steps()` timing for pixel-honest motion.
- **Time-of-day sync:** in-game, the letterbox Vista shows the scene matching the current area at the current phase.
- **Performance:** only transform and opacity animate; scenes not visible are `display:none` after fade; stops when tab hidden.
- **Reduced motion / governor still:** first scene, still, no push-in. **High contrast:** Vista dims to 35% behind a solid Night panel.
- Loop seams: scene timing is 5 × 10.2 s ≈ 51 s; the music prompt asks for sections that can sit under that rhythm but does not need sync.

## 10. Typography
- Pixel body face: an original 5×7 bitmap font (`art/font.ts`, `#`/`.` rows) for in-canvas labels. The 6×9 face is Phase 2;
  until then canvas labels are kept short and anything longer is DOM text.
- Display face: **Kithward Pixel**, an original proportional font built from the same 5×7 glyphs
  (`fonts/kithward-pixel.woff`, generated once with fontTools; no package). Used for the wordmark, the game page title, area
  banners and Victory headings. Every bundled display font is already used by another game (Alfa Slab One is Survey Feud's).
  DOM body text stays in the shell Figtree at the user's text scale.
- Respect `zuno.a11y.text`: DOM text scales; canvas text switches to the 6×9 face at 125%+ and to DOM overlay dialogue at 150%+.

## 11. Naming conventions
`art/kith/<kithId>.ts` exports `<KITHID>_<VIEW>_<ANIM>_<FRAME>` (e.g. `CINDLE_FRONT_IDLE_0`). Tiles: `art/tiles/<set>.ts`,
`TILE_<SET>_<NAME>`. Icons: `ICON_<KIND>_<NAME>`. Palette keys: `<ramp><step>` (`lamp2`).

## 12. QA checklist (every asset)
- [ ] Only palette keys (test enforces).
- [ ] Ink outline, light upper-left, ≤ 3 shade steps.
- [ ] Silhouette test passed at 1×.
- [ ] Frame counts match §5.
- [ ] Readable at 2× on a 360 px wide screen.
- [ ] CVD: affinity readable by glyph/pattern alone.
- [ ] Reduced motion variant behaves per §7.
- [ ] No resemblance to an existing franchise creature (side-by-side check with references).
