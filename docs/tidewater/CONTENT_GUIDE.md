# Adding Tidewater content

All content lives in `src/games/tidewater/twData.ts`. **Ids are permanent**: saves store them. Add new ids; never rename or delete one (migration drops unknown ids, which would silently remove items from players).

- **Fish:** add to `SPECIES` with a biome id, rarity, weight range (kg), price per kg, a `shape` from `FishShape`, three colours (body, belly, fin), fight 1–10 and a one-line note. Optional `times` / `weather`. Every biome needs at least one common fish with no time/weather rule (tested).
- **Biome:** add to `BIOMES` with level, boat tier, fee, two water and two sky colours and its weathers.
- **Rod part:** `PARTS` with a slot, cost, level and stats. Blanks need a colour. Blank level sets enchant slots (8 → 2, 20 → 3, 40 → 4).
- **Enchantment:** `ENCHANTS`. If it changes a stat, give `stats(lv)`; otherwise read `rod.enchants.<id>` in `twEngine.ts`. Add a glow colour.
- **Pet:** `PETS` (kind must be one `drawPet` knows) and put it in an `EGGS` table.
- **Gear:** `GEAR`; sets in `GEAR_SETS`.
- **New shape or pet kind:** draw it in `twArt.ts` following ART_STYLE.md.

Then run `npm test` (content integrity and save round-trip) and look at the Fishdex and Shop pages.
