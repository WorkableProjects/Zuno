# Tidewater — Game Plan and Roadmap

**Status:** v1.0 shipped in Zuno (solo library). **Owner files:** `src/games/tidewater/`, `src/game-files/schema/tidewater.ts`.
**Related:** [ART_STYLE.md](ART_STYLE.md) (mandatory for every visual change), [CONTENT_GUIDE.md](CONTENT_GUIDE.md) (adding fish, rods, pets).

## 1. What it is

A single-player, 2D fishing RPG that runs entirely in the browser. You cast, hook and reel in a painted canvas scene, sell
your catch, build and enchant custom rods, hatch pets, wear gear sets, buy boats to reach new waters, and fill a Fishdex.
It follows Gridiron GM's model: three save slots in the browser, autosave, and export/import as a `.zuno.json` file.

Design pillars:

1. **The cast feels good.** Charging, waiting for the plunge, striking and holding tension are the whole game; everything else feeds it.
2. **Always one more goal.** A new species, a bounty, a part, an enchant level, a boat. Never more than a few casts from progress.
3. **Your rod, your angler.** Custom names, colours, parts, enchantments, pets and gear make every save different.
4. **Respect the player.** No timers that punish being away, no real-money anything, saves the player owns as files.
5. **One art style, forever.** Flat Ink (see ART_STYLE.md).

## 2. Research: comparable games

| Game | Released | Platform | What it does well | How its life went after launch | What Tidewater takes |
|---|---|---|---|---|---|
| **Stardew Valley** (fishing minigame) | Feb 2016 | PC, then consoles/mobile | A bar-in-a-zone reel minigame that is easy to learn and hard to master; seasonal/time/weather fish; bundles give fish a purpose | Free content updates for years (1.1 2016 … 1.5 Dec 2020, 1.6 Mar 2024) that added fish, tackle and fish ponds | Time-of-day and weather fish, tackle slots, a reason to keep each fish (aquarium) |
| **Cat Goes Fishing** | 2015 | PC | Pure, quiet loop: cast, wait, upgrade gear, go deeper | Small updates; long tail on the strength of the loop | Patience as a mood; depth/biome gating by gear |
| **Ridiculous Fishing** | 2013 | iOS | Short, punchy sessions; huge juice on every catch | Mostly finished at launch | Catch-card "moment"; strong feedback sounds |
| **DREDGE** | Mar 2023 | PC/consoles | Moody regions, a clear upgrade ladder, mysteries per biome | DLC: *The Pale Reach* (Nov 2023), *The Iron Rig* (Aug 2024, delayed from Q4 2023) | Each water has its own identity and a legendary to chase; content drops as new regions |
| **WEBFISHING** | Oct 2024 | PC | Cosy, social, cheap; tiny scope with lots of charm | Patch 1.11 (Dec 31 2024) and fixes; the developer said future plans were uncertain | Cosy tone; cosmetics as motivation; small, frequent patches |
| **Fisch** (Roblox) | 2024 | Roblox | Rod collection, enchantments, rod masteries, huge bestiary, regions and events | Very frequent updates; public quarterly roadmaps (e.g. three large "Mythical" updates April–June 2026, Fischfest June 2026, a Nov 28 2026 minor update with new rod masteries and holiday content) | Enchantments, rarity tiers, rod collecting, seasonal events, published roadmaps |

Lessons:

- **Live games win on cadence, not size.** Fisch and Stardew both kept players with steady, announced drops. Tidewater ships small updates often and keeps this roadmap public.
- **Regions are the unit of content.** DREDGE's DLC and Fisch's updates are new places with new fish and one headline creature. Tidewater's roadmap is organized the same way.
- **The minigame must be readable.** Stardew's and Fisch's reels work because the state is one bar. Tidewater uses a single horizontal tension gauge with one safe zone.
- **Delays happen; promise windows, not dates.** DREDGE's Iron Rig slipped about nine months. Roadmap items below are versions, not calendar promises.

Sources: Pet Simulator Wiki (Golden/Rainbow Machine pages), u7buy PS99 beginner guide, Wikipedia (Dredge, Webfishing), DREDGE Steam news, WEBFISHING wiki version history, PC Gamer (Nov 2024), Fisch official X posts and allthings.how 2026 roadmap coverage, Sportskeeda Fisch patch notes (Nov 28 2026).

## 3. What v1.0 contains

- **Fishing:** hold-to-charge cast (perfect-cast window), bobber with fake nibbles, strike window, tension reel with surges, stamina, line-strength vs fish weight, star rating (1–3) for clean catches. Hold or tap reel modes, reel-assist slider.
- **World:** 10 waters (Willow Pond → Cloudharbor) gated by level and 5 boats; day/night clock; weather (clear, rain, fog, storm, snow, aurora) that changes every 6 in-game hours.
- **Fish:** 65 species in 6 rarities, with time and weather rules, weights, fight ratings; junk and treasure (Sunken Chest can hold an egg).
- **Rods:** custom rods from 4 part slots (10 blanks, 6 reels, 5 lines, 5 hooks), name and colour, up to 8 rods, free re-fitting.
- **Enchanting:** 12 enchantments with levels, clashes (Midas vs Scholar, Frostbite vs Blaze), slots by blank tier, Sea Glass currency, refunds.
- **Pets:** 12 pets from 4 eggs, 6 rarities, levels 1–20, passive bonuses, fed by catches or by fish from the bucket, renameable.
- **Equipment:** 5 slots, 20 items, 3 sets with 2- and 4-piece bonuses.
- **Economy:** daily market prices with a "hot fish", bucket capacity upgrades, aquarium (3–12 tanks) with daily income, shop prices affected by skills.
- **Progression:** levels 1–70, skill tree (13 skills in 3 branches) with respec, 18 achievements with coin rewards, daily bounties (4), tournaments (10 casts vs 4 rivals; every third win gives an egg).
- **Saves:** 3 slots, IndexedDB with localStorage fallback, autosave after every change, migration of old/damaged saves, export/import `.zuno.json`, validated before use and never executed.

## 3b. v1.1: RNG and long-term progression (shipped)

Modelled on the loops that keep Pet Simulator 99 players coming back (eggs, golden/rainbow machines, upgrades, rebirth), without any real money:

- **Pets are pure RNG.** Eggs are opened in the Hatchery for coins and roll a pet from a published odds table. Egg luck (upgrade + legacy) lifts every rarity above common. Every hatch has a 1 in 150 shiny chance (Shiny charm improves it). Multi-hatch opens 3 or 8 at once.
- **Golden and rainbow machines.** Feed 1–10 pets of the same kind; each adds 10% (plus Machine tuning), so 10 is guaranteed. Pets are used up either way. Golden ×1.75, rainbow ×2.75, shiny ×1.5. In PS99 the machines take 10 pets and always succeed; Tidewater keeps 10 as a sure thing but lets players gamble with fewer.
- **Several pets at once:** 1 slot, up to 4 with upgrades and the Pet bond legacy perk. Storage holds 60; release pets for coins.
- **Enchantments are rolled, not bought.** The altar rolls a random enchantment and level into a chosen slot for Sea Glass. Odds are shown and weighted by enchantment rarity; Altar luck tilts them. Clashing enchantments are never offered together. Rerolling replaces the slot.
- **Harbour upgrades** (coins, 8 tracks), kept through rebirth.
- **Rebirth** at level 35: level, coins, skills, boat and location reset; rods, pets, gear, Fishdex, aquarium and upgrades stay. +15% coins and XP per rebirth for good, plus Pearls.
- **Legacy tree** (Pearls, 8 perks with prerequisites), never resets.
- Save format 2 migrates v1 saves (one active pet becomes the active-pets list).

## 3c. v1.3: fish modifiers and auto-fishing (shipped)

- **Modifiers** roll on every catch, rarest first, one per fish, lifted by luck: Silver (8%, ×1.5), Gold (4%, ×2.5), Diamond (1.5%, ×4), Emerald (1%, ×5), Ruby (0.6%, ×7), Radioactive (0.3%, ×12), Digitized (0.1%, ×25), Godlike (0.02%, ×100). They also raise XP. Each is drawn as a tint over the Flat Ink fish (Digitized on a pixel grid, Godlike with a ring of rays) and the Fishdex records which modifiers you've found per species.
- **Auto-fish (AFK):** a switch on the fishing scene. The game casts, strikes and reels for you quickly (shorter waits, faster reel) but never above two stars. **Ultra fish** runs the same at 2× speed, and those catches sell for 23% less. Ordinary catches go to a quiet feed; rare ones show their card for a moment and fishing carries on.
- Save format 5.

## 3d. v1.4: 250 fish, giants, stacking mutations, Usain (shipped)

- **50 fish per water** (250 total). Hand-made species plus generated ones from fixed word lists (ids are stable). About a quarter are big "Giant" variants.
- **A giant in every water**, very rare and absurdly heavy: Catfish King, Glacier Behemoth, Megalodon (up to 18 t), Abyssal Titan (up to 30 t), Magma Leviathan.
- **30 mutations** that roll independently, so two or more on one fish is normal; their values multiply (Silver ×1.3 up to Godlike ×60).
- **Usain** auto mode: 3× speed, catches sell for 40% less (alongside Auto and Ultra 2× at −23%).
- Save format 6 (single `mod` migrated into the `mods` list).

## 4. Architecture

| File | Role |
|---|---|
| `twData.ts` | All static content tables. Ids are permanent. |
| `twEngine.ts` | Pure rules over a plain JSON save (`TwSave`). Every random roll takes an `rng`. |
| `twSave.ts` | Slots, migration (`migrateSave`), export/import. Mirrors `gridiron/gmSave.ts`. |
| `twArt.ts` | The only place pictures are drawn (fish, pets, angler, scenes). |
| `FishingScene.tsx` | Canvas minigame + DOM HUD. |
| `twScreens.tsx`, `TidewaterPlay.tsx` | Menus and the shell. |
| `schema/tidewater.ts` | File validation for imports. |
| `tests/tidewater.test.ts` | Content integrity, engine, save round-trip and repair. |

Save versioning: bump `TIDEWATER_SAVE_VERSION`, add a step in `migrateSave`, add a test that loads the previous format. Never remove an id; mark it retired.

## 5. Roadmap

Each update is one theme, shipped small. Version numbers, not dates.

### 1.2 — Polish and feel
- Haptics (Vibration API) on bite and snap; controller support (Gamepad API) for cast/reel.
- Fish "personalities": some dart, some dive, some sulk (different surge curves per shape).
- Catch photos: export a PNG of the catch card.
- Onboarding: a three-cast guided first session.

### 1.3 — Seasons (shipped in Zuno 5.0)

Shipped in 5.0: four 7-day seasons that change fish pools and market prices, and festivals on days 6 and 7 of each season that give cosmetic colour and title rewards.
- Four seasons (7 days each) changing fish pools and market prices.
- Seasonal festivals as limited-time tournaments with cosmetic rewards (rod skins, hats). Nothing power-locked.

### 1.4 — Rod mastery (shipped in Zuno 5.0)

Shipped in 5.0: rods level up through catches with five mastery tiers, perk track, and a trim per tier. Rod colours unlock through festivals.
- Each rod levels up with catches and unlocks a perk track (like Fisch's masteries), with a visual trim per mastery tier.
- Rod skins and line colours as cosmetics.

### 1.5 — The Sunken Archive (new water) (shipped in Zuno 5.0)

Shipped in 5.0: the Sunken Archive water, six bottle notes that unlock the legendary Archivist (8 species, Scribe Crab pet, Echo enchantment).
- New region below the Abyss with a mystery chain: notes found in bottles unlock a legendary hunt.
- 8 species, a new pet, a new enchantment (Echo: shows the fish's silhouette before strike).

### 1.6 — Cooking and crafting (shipped in Zuno 5.0)

Shipped in 5.0: a kitchen with seven recipes that give timed buffs, and four bait crafts from fish.
- Cook fish into meals that give timed buffs. Craft bait from junk.

### 1.7 — Collections (shipped in Zuno 5.0)

Shipped in 5.0: per-water completion claims, a trophy room of up to 12 mounted record fish, and equippable angler titles.
- Fishdex completion rewards per water, trophy room with mounted record fish, angler titles.

### 2.0 — Huge pets and trading cards
- Huge pets (1 in 50,000 from any egg) with their own art pass; pet enchant machine (rolled pet traits).
- Optional shared leaderboards via the existing Firebase project (opt-in, name only).

### Ongoing
- A minor patch every two to three weeks: balance, 2–4 new fish, bug fixes. Release notes in `docs/tidewater/RELEASE_NOTES.md`.
- Every update must pass: all tests, the art checklist in ART_STYLE.md, and a 390 px phone check.

## 6. Balance notes

- Early game: a starter rod lands every Willow Pond fish; Copper River's Old Sturgeon (15–90 kg) needs better line (heft warning shows above 1.2).
- Sea Glass comes from rare+ fish, treasure, bounties and first discoveries; enchant costs scale linearly per level.
- Pet bonuses are percent per level; a level-20 mythic pet gives +100% of its stat (luck is halved when applied).
- Watch-list for 1.1: aquarium income at 12 tanks with mythics, tournament rival scaling at high levels.
