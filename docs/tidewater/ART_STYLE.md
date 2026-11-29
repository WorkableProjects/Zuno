# Tidewater Art Style: "Flat Ink"

This is the visual contract for Tidewater and every future update. If a change breaks a rule here, change the rule here first, on purpose.

## The idea

Painted-by-hand picture-book shapes, outlined in one ink colour, set inside a quiet ink-neutral interface. The painted scene is the
one bright thing on each screen; the chrome around it stays calm. Mood: *patient, salty, a little warm* — a harbour bait shop at dawn.

## Pictures (canvas and SVG)

All pictures are drawn in code in `src/games/tidewater/twArt.ts` (and the tile/launcher scene SVGs). No bitmaps.

1. **Flat fills** from the palette. Gradients only for sky and water, two stops, vertical.
2. **One outline colour, `#14202E` (ink)**, stroke width ≈ size / 22, round joins and caps. Every shape is outlined.
3. **Three tones per subject:** body, belly/highlight, fin/accent. No textures, noise, grain or glow.
4. **Soft silhouettes** built from ellipses and quadratic curves. Fish face right by default.
5. **Eyes:** white disc, ink pupil, one white specular dot. The same eye is used on fish, pets and the angler.
6. **Light:** a sun or moon disc with an ink outline; night darkens sky and water toward `#0D1433` / `#03060F`.
7. **Weather** is drawn as simple marks: rain strokes, snow dots, fog bands, aurora ribbons.
8. **Undiscovered** fish are drawn as the same shape in `#3A4656 / #4A5869 / #2C3644`.

### Picture palette

| Token | HEX | Use |
|---|---|---|
| Ink | `#14202E` | every outline |
| Paper | `#EFE6D2` | specimen tag, bobber, lighthouse |
| Coral | `#E0533D` | bobber top, angler coat, lighthouse band |
| Sun | `#FFD56B` | sun, hat |
| Wood | `#A27A4B` / `#7A5A3A` | dock, posts |
| Sea teal | `#3CC3CF` | brand fish, accent |

Fish, pets and biomes take their own colours from `twData.ts`; keep them saturated but not neon, and readable against both the light sky and dark water.

Rarity colours (dots only, never fills of chrome): common `#9AA6B2`, uncommon `#4FC38A`, rare `#3D8BFD`, epic `#A45CFF`, legendary `#F2A93B`, mythic `#FF4F8B`.

## Interface (chrome)

- **Neutrals:** ink ramp — sidebar `#07080D`, page `#0B0D14`, card `#11141C`, raised `#1A1E28`, hairline text at 8%.
- **Text:** primary `#EEF0F5`, secondary `#A3A9B8`, muted `#7A8296`.
- **One accent:** sea teal `#3CC3CF` for the selection, active nav icon and progress. Primary buttons are off-white with dark text.
- **Type:** Figtree for the interface (400/500/600), Fredoka for the game name only, a system mono for weights, stats and counts. Sentence case. No exclamation marks in interface text.
- **Spacing:** 4 px grid. Controls 32 px high, nav rows 36 px, card padding 16–20 px, panel radius 16, card 12, control 8.
- **Signature:** the *specimen tag* — a paper label with a punched hole that carries a fish's weight (`.tw-spec`). Use it only for weights.
- **Motion:** colour/opacity/transform only, 120–240 ms, one easing (`cubic-bezier(.2,.7,.2,1)`). One entrance (catch card, modal, toast). Respect reduced motion.
- **Never:** gradients on chrome, glows, coloured shadows, emoji, uppercase tracked labels, pills on everything.

## Checklist for every visual change

- [ ] Drawn in `twArt.ts` (or matching SVG) with the ink outline and flat fills
- [ ] Reads at 48 px and in silhouette
- [ ] Chrome stays ink-neutral; colour lives in the picture
- [ ] Copy in sentence case, no exclamation marks
- [ ] Checked at 1440 px and 390 px
