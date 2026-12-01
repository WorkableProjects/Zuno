# Kithward — Chapter 2: The Farshore (spec)

Status: **design, not built.** Chapter 1 (Hollowvale) is the shipped release. This document is the source of truth for
Chapter 2 until its rules are folded into GAME_DESIGN, CONTENT_GUIDE and TECHNICAL_PLAN at build time (same priority order
as `start.md`). Everything here must work on a **carried-over Chapter 1 save** (ROADMAP "Chapters"; `state/chapters.ts`).

## 1. Pitch

When the five Waystones relit, the light reached across the sea. A sixth glow answered from the **Farshore**, a chain of
tidal islands nobody in Hollowvale has visited since the Wardens' day. Odile Marsh, now working *with* the Wardens, lends
the apprentice the Guild's survey boat. The Farshore's Waystones are not dark; they are **flooded**: the islands' kith have
been sinking into the tide-caves, and the islanders believe the sea is taking them back.

The chapter's new verb is **Kinseeding** (§5): two kith who trust each other plant a seed that grows into a new kith, and
the pair's moves can **braid** into a move neither parent knows (§6). Chapter 1 was about earning trust; Chapter 2 is about
what trust makes.

| | Chapter 1 (shipped) | Chapter 2 |
|---|---|---|
| Region | Hollowvale (10 areas) | The Farshore (8 areas) |
| Trials | 5 (★1–★5) | 4 (★6–★9) + the Drowned Lamp finale |
| Kith | 22 | +25 (47 total) |
| Level cap | 40 | 55 |
| Wants | 6 | +2 (Lonely, Playful) |
| Weaves | 4 | +4 (8 total) |
| New systems | Accord, Terrain Weave, ripening | Kinseeding, Braided moves, tides, boats |
| Playtime | 7–9 h | +6–8 h |

## 2. Entry and carry-over

- **Unlock:** `story.finale` (already in Chapter 1). Chapter 2 flips to `ready: true` in `data/chapters.ts`.
- **Start:** Saltreach harbour. Harbourmaster Fen hands over the survey boat; the Quests tab offers *Continue to
  Chapter 2* (already built). Start point: `saltreach` (11, 5), then the first boat warp to `farshore-quay`.
- **Kept:** party, Commons, Fieldbook, bag, coins, seals 1–5, bonds, flags, settings, difficulty. Nothing resets.
- **Soft cap:** Chapter 1's cap of 40 is lifted to 43 at the start, then rises per Trial: `[43, 46, 49, 52, 55]`.
- **Hollowvale stays open.** The boat sails both ways from any harbour you've reached; Chapter 1 areas get a few new
  wanderers after `chapter.2.started` (one Chapter 2 kith per area, rare weight) so the old valley isn't dead.
- **A fresh Chapter 2 save is not offered.** Chapter 2 assumes a Chapter 1 party. (A "Skip to Chapter 2" starter pack is a
  possible later addition, not in scope.)

## 3. World: the Farshore

Tides are the region's mechanic. The tide turns with the time of day: **low** at dawn and dusk, **high** at day and night.
Low tide opens sand paths and tide-pool spawns; high tide floods them and opens boat lanes. Tide is derived from
`timePhase()` and never saved.

```
                 [Lightkeep ★9]
                       |
 [Ashen Isle]---[Moonmere ★8]---[Gullwhistle Cliffs]
       |                |                 |
 [Brinehollow]   [Kelpwood ★7]   [Saltglass Flats]
        \               |               /
         `-------[Farshore Quay ★6]----'
                       |
               (boat to Saltreach)
```

| Area | Identity | Gate | Kith families | Notable |
|---|---|---|---|---|
| Farshore Quay (town ★6) | Stilt market over a lagoon | — | — | Hearth, Nest Keeper, Trial 6 (Tide/Gale), boat to Hollowvale |
| Saltglass Flats (route) | Glittering sand, tide pools | Low tide | Shell, Glass | Tutorial Kinseed |
| Kelpwood (town ★7) | Kelp forest you walk *under* at low tide | Tide | Kelp, Shell | Trial 7 (Bloom/Tide) |
| Gullwhistle Cliffs (route) | Wind-carved arches, nesting ledges | Gale | Gull, Kite | Glide chains, Braid tutor |
| Moonmere (town ★8) | Salt lake lit by moon-jellies | — | Jelly, Moth | Trial 8 (Hum) |
| Brinehollow (cave) | Sea caves, half-flooded | Ember (dark) + low tide | Crab, Glow | Sunken Waystone shards |
| Ashen Isle (route) | Black sand, a sleeping volcano | Stone (boulders) | Ash, Ember | Optional boss Cinderwake |
| Lightkeep (★9 finale) | Lighthouse on the last rock | Hum (old lamp lift) | rare | Trial 9 + the Drowned Lamp |

Map rules are unchanged (CONTENT_GUIDE "Maps"): every map ≥ 1 secret, a landmark readable from a screen away, warps both
ways, size ≤ 64×64. New tile kinds: `sand`, `tidepool` (spawns at low tide), `wet_sand` (walkable only at low tide),
`kelp` (overhead), `boat` (warp prop).

## 4. New kith (25)

All follow CONTENT_GUIDE's design gate: a place-habit origin, one dominant shape, ≤ 3 hues + ink, a behaviour that
animates, not a two-animal splice, distinct silhouette, no franchise look-alike. Base-stat bands carry on from Chapter 1
(commons 280–420, stage 2 ~410, stage 3 ~520, boss 600). IDs are permanent from first ship.

| # | Name | Concept → appearance | Aff | Role | Habitat | Ripens |
|---|---|---|---|---|---|---|
| 23 | **Periwisp** | Periwinkle shell with a candle-smoke tail; drifts in tide pools | Ti/Hu | Support | Saltglass Flats (low tide) | → Conchord (24) |
| 24 | Conchord | Big spiral conch that plays one long note | Ti/Hu | Weaver | — | — |
| 25 | **Glasskit** | Fox-shaped lump of sea glass, light bends through it | St/Gale | Striker | Saltglass Flats | → Prismane (26) |
| 26 | Prismane | Tall glass fox with a lighthouse-prism mane | St/Ga | Striker | — | — |
| 27 | **Kelpling** | Kelp-frond sprite with a float-bladder head | Bl/Ti | Support | Kelpwood | → Kelpshroud (22) |
| 28 | Kelpshroud | Drifting curtain of kelp with two lantern eyes | Bl/Ti | Bulwark | — | — |
| 29 | **Barnaclaw** | Crab whose shell is a crust of barnacles | St | Bulwark | Brinehollow | → Wreckguard (28) |
| 30 | Wreckguard | Crab carrying a wrecked rowboat as a shell | St/Ti | Bulwark | — | — |
| 31 | **Gullywhim** | Round gull chick with a single huge flight feather | Ga | Striker | Gullwhistle Cliffs | → Squallgull (25) |
| 32 | Squallgull | Storm gull with a cloud ruff | Ga/Hu | Striker | — | — |
| 33 | **Moonjelly** | Jellyfish that glows like a paper moon | Hu/Ti | Support | Moonmere (night) | — |
| 34 | **Tidemouse** | Mouse that lives in a cockle shell, wears it as a helmet | Ti | Striker | Farshore Quay | → Shellwarden (20) |
| 35 | Shellwarden | Mouse knight in a scallop shield | Ti/St | Bulwark | — | — |
| 36 | **Cindersnail** | Snail with a cooling-lava shell | Em/St | Weaver | Ashen Isle | — |
| 37 | **Driftpup** | Pup made of driftwood and rope | Bl/Ga | Support | Kelpwood beach | → Rafthound (27) |
| 38 | Rafthound | Big dog-raft that ferries smaller kith | Bl/Ga | Bulwark | — | — |
| 39 | **Saltsprite** | Salt-crystal flake with stubby limbs | St/Ga | Support | Saltglass Flats (sun) | — |
| 40 | **Glowcrab** | Crab with a bioluminescent belly | Hu/St | Weaver | Brinehollow (dark) | — |
| 41 | **Pufflantern** | Pufferfish that inflates into a paper lantern | Em/Ti | Striker | Moonmere | — |
| 42 | **Ashmoth** | Moth whose wings are cooled ash | Em/Ga | Support | Ashen Isle (dusk) | — |
| 43 | **Reefwhorl** | Coral whorl that slowly spins | Bl/St | Weaver | Kelpwood | — |
| 44 | **Mistheron** | Heron made of sea mist, only the beak is solid | Ti/Ga | Striker | Gullwhistle Cliffs (fog) | — |
| 45 | **Bellbuoy** | Bobbing buoy with a bell head | Hu | Bulwark | Farshore Quay lagoon | — |
| 46 | **Cinderwake** | Sleeping volcano island with a steam-whale face | Em/Ti | Boss | Ashen Isle | boss, befriendable after |
| 47 | **The Drowned Lamp** | The first Waystone's lamp, grown into a kith in the deep | Hu/Ti | Boss | Lightkeep | finale, joins after |

Ripening conditions use the existing syntax (`area:`, `phase:`, `knows:`) plus one new one: **`tide:low|high`**.
Example: Kelpling ripens at 22 only at low tide.

**Lamplit forms:** every Chapter 2 kith has one (palette remap, 1/256). Chapter 2 also adds the **Lamplit Lure** (item,
§9): doubles Lamplit odds for 300 steps.

**Wants (+2):**

| Want | Fulfilled by | Trust gain |
|---|---|---|
| Lonely | Have a kith of the *same rarity or lower* on your field that is at full HP | +15 per turn, max 4 |
| Playful | Use a non-damaging move on it (status, stage, tile) | +25 per use, max 2 |

**Weaves (+4)** (GAME_DESIGN §8.7 format):
Gust + Ember → *Firewhirl* (both foes Scorched 30%). Static + Tide → *Brine shock* (Jitter 40%, puddle stays).
Thicket + Stone → *Landslip* (clears tile, −1 Grd both foes). Rubble + Gale → *Sandblast* (−1 accuracy both foes).

## 5. Kinseeding (breeding)

**Fantasy:** kith don't lay eggs. Two kith who trust each other sit by a Hearth's fire overnight and leave a **Kinseed**,
a warm stone-like seed with both of their marks. Plant it in the Commons and walk; it sprouts into a young kith.

### 5.1 Requirements
- Both kith in your **party**, both **Lv 15+**, **bond ≥ 3** with each other (Chapter 1 bonds, §`battle.ts BOND_LEVEL`).
- Neither is a boss, and neither has made a seed in the last **1,200 steps** (a kith's "rest" timer).
- Compatible **family groups** (§5.2). Same family always works.
- Done at any Hearth: the keeper offers *"Sit by the fire together"* once a valid pair exists.

### 5.2 Compatibility
Families are grouped into **Kinds** (new `kinds: string[]` on each family in data). Two kith can seed if they share a
Kind. Seven Kinds keep it readable: **Hearth** (wick, vent, hulk), **Field** (frond, sod, burr), **River** (rill, koi,
fog, kelp), **Stone** (cairn, glass, shell, crab), **Sky** (kite, gull, bell, moth), **Shore** (mouse, pup, salt, buoy,
whorl), **Deep** (jelly, glow, puffer). Some families sit in two Kinds (koi: River + Deep; bell: Sky + Hearth) so the
web has bridges. The Fieldbook shows each kith's Kinds.

### 5.3 What sprouts
- **Species:** the **first form** of *one parent's* family. The player chooses which parent's line before planting
  (both shown with their silhouettes; unseen species stay silhouettes). Boss lines can't be chosen.
- **Level:** 1. Sprouts carry `metAt: "kinseed:<area>"` and both parents' uids in a new `parents` field (display only).
- **Affinity:** the species' own. Breeding never creates new dual types; Braided moves (§6) are where crossover lives.
- **Bloom:** `floor((bloomA + bloomB) / 2) + randInt(-2, +4)`, clamped 0–20. A small upward drift rewards careful
  pairing without making it a stat grind; a stretch of good pairs reaches ★★★★ in a few generations, not dozens.
- **Trait:** 50% each parent's trait *if the child's species can have it*; otherwise the child's species roll.
- **Moves:** the species' level-1 moves, plus up to **two inherited moves**: any move both (a) one parent knows and
  (b) is in the child's learnset or tutor list. Then any **Braided move** the pair qualifies for (§6) takes a slot.
- **Lamplit:** 1/256 base; ×4 if either parent is Lamplit (1/64). No chaining beyond that.
- **Want, taste:** from the species.

### 5.4 Sprouting
- Plant in a Commons meadow (it takes a slot). Sprouts after **800 steps** (Kinseed) or **400** if a parent has the
  *Warm Hands* trait (new). Steps tick anywhere, including in Hollowvale.
- At most **3 seeds planted** at once.
- Sprouting shows a short card: the seed cracks (2-frame), the young kith's silhouette, then reveal. Reduced motion:
  crossfade. The Fieldbook marks it seen and befriended.

### 5.5 Why it isn't a grind
No hidden IVs/EVs, no egg moves you can only get one way, no RNG-reset value. Bloom drifts up slowly and is shown openly
as stars. Every species stays catchable in the wild; Kinseeding is a second road, best for Braided moves and good Bloom.

## 6. Braided moves (ability breeding)

**Fantasy:** two kith who've fought side by side teach their seedling a move that's half of each. Mechanically, a
**Braid** is a single move that counts as **two affinities at once**.

### 6.1 Rules
- A Braid is unlocked for a Kinseed when **parent A knows move X** and **parent B knows move Y**, and `(X, Y)` (in either
  order) is a recipe in `data/braids.ts`.
- The seedling learns it **only if its species has one of the two affinities**. A Kelpling (Bloom/Tide) can carry an
  Ember/Tide braid; a Barnaclaw (Stone) can't.
- **Damage:** a braided move uses **both affinities**: effectiveness is the **better** of the two against the target,
  STAB applies if the user has *either* affinity, and it can trigger a Weave for *either* tile match. It does **not**
  multiply both (no 2.56× spikes).
- **Cost:** Verve = the higher of the two parents' moves + 1. Power = the higher + 10, capped at 100. Accuracy = the lower.
- A braid's ✦ tile (if any) comes from the recipe.
- Braids are re-learnable from the **Braid Tutor** in Gullwhistle Cliffs once you've sprouted one (Fieldbook tracks
  "braids seen").
- AI uses braids normally; Chapter 2 Wardens' teams include a few.

### 6.2 Recipes (launch set: 16)
Names follow the CONTENT_GUIDE rule (≤ 14 chars, describes the thing, no numbers). "Fireball + Snowball" in this world
becomes something like **Kettle Hiss**: fire meeting water makes steam.

| Braid | Parents' moves | Affinities | Effect / tile |
|---|---|---|---|
| Kettle Hiss | Wickflare + Ripple Step | Ember/Tide | 25% Soak; ✦ Puddle |
| Lantern Bloom | Shutter Beam + Bloom Burst | Ember/Bloom | Heals user 1/8 on hit |
| Ember Gale | Flare Up + Squall | Ember/Gale | Hits both foes; ✦ Embers |
| Kilnstone | Scorch Paw + Cairnfall | Ember/Stone | 20% Scorch; ✦ Rubble |
| Bell Flame | Kindle + Peal | Ember/Hum | Raises own Wit 1; ✦ Static |
| Mangrove Wave | Floodgate + Thorn Lash | Tide/Bloom | 30% Rooted |
| Sea Spray | Wave Crash + Kite Cut | Tide/Gale | +1 priority if user is faster |
| Tidestone | Undertow + Boulder Roll | Tide/Stone | −1 Spd target |
| Deep Toll | Dew Drink + Toll | Tide/Hum | Hits both foes; user heals 1/16 |
| Seedstorm | Drift Seed + Petal Swirl | Bloom/Gale | Hits both foes; ✦ Thicket |
| Root and Rock | Root Bind + Quake Step | Bloom/Stone | 50% Rooted |
| Lullaby Grove | Spore Cloud + Lull Hum | Bloom/Hum | 40% Drowsy |
| Grit Gale | Grit Spray + Gust Wing | Gale/Stone | −1 acc target; ✦ Gust |
| Windchime | Updraft + Chime | Gale/Hum | Raises own Spd 1 and heals 1/8 |
| Cairnbell | Stone Skin + Resonance | Stone/Hum | Raises own Grd 1 |
| Wishbone | Headbutt + Nestle | none/none | Neutral; user heals 1/4 (the "kith hug" braid) |

### 6.3 Discoverability
- The Hearth screen previews **"Your seedling may learn: Kettle Hiss"** before you plant, so braids are planned, not
  guessed.
- Unknown recipes show as **"? + ?"** in the Fieldbook's new *Braids* tab until you've seen both parent moves.
- Gullwhistle's Braid Tutor sells hints for coins (one recipe per seal).

## 7. Trials and story

| ★ | Town | Warden | Affinity | Puzzle | Cap |
|---|---|---|---|---|---|
| 6 | Farshore Quay | **Harbourwife Oona Brack** | Tide/Gale | Ride the tide: doors open at low tide only, time it with the Rest bench | 46 |
| 7 | Kelpwood | **Keeper Wren Fallow** | Bloom/Tide | Kelp maze that grows back each turn you stand still | 49 |
| 8 | Moonmere | **Astronomer Ilan Vey** | Hum | Light moon-jellies in the order of the phases (dawn → night) | 52 |
| 9 | Lightkeep | **The last Warden, Maro** | Mixed | Climb the lighthouse; each floor needs a different field skill | 55 |

**Story beats:**
1. *Quay*: islanders think the sea is reclaiming kith; Odile's survey shows the tide-caves are **draining Waystone light**.
2. *Kelpwood*: first Kinseed tutorial with Keeper Wren; a kith pair you raised in Chapter 1 can seed here.
3. *Gullwhistle*: Pim arrives as Odile's new surveyor (no longer a rival battle; he becomes the Braid Tutor's assistant).
4. *Moonmere*: the moon-jellies are the old Wardens' message system; they point to Lightkeep.
5. *Ashen Isle* (optional): Cinderwake, a volcano-island kith grieving like Emberhulk did; Emberhulk in your party
   unlocks a special scene and an easier calm.
6. *Lightkeep*: the **Drowned Lamp** is the first Waystone's flame, sunk when the Wardens left. The finale isn't a fight
   to win; the battle ends when its Want (*Lonely*) is met. Every Waystone in both regions lights at once.

Post-game: Farshore Warden rematches (+10), the **Tide Gauntlet** (5 back-to-back Wardens from both chapters, no Hearth
between), finishing the 47-entry Fieldbook, Lamplit hunting, all 16 braids.

## 8. Systems touched (data + rules)

**Data (CONTENT_GUIDE additions):**
```ts
// kith.ts: KithSpecies gains
kinds: string[];               // via family; e.g. ["River", "Deep"]
seedable?: boolean;            // false for bosses
// braids.ts
interface Braid { id: string; name: string; from: [string, string]; affinities: [Affinity, Affinity | "none"];
  kind: "force" | "knack"; power: number; accuracy: number; verve: number; target: Move["target"];
  tile?: TileId; effect?: Effect[]; text: string }
// encounters.ts: entries gain
tide?: "low" | "high";
```
Braids are ordinary moves in `MOVES` with an extra `affinity2` field, so battles, HUD, AI and saves need no special path.
`damage()` takes the better of the two effectiveness values when `affinity2` is set.

**Rules (new modules, no React):** `kith/kinseed.ts` (validate pair, preview, plant, sprout), `world/tide.ts` (tide from
phase, wet-sand walkability), `data/braids.ts` + `kith/braid.ts` (recipe lookup, eligibility).

**Save (format v3, migrated from v2):**
```ts
seeds: Array<{ id: string; a: string; b: string; line: string; plantedAt: number; braid?: string; meadow: number }>;
lastSeed: Record<kithUid, number>;   // step count of last seed per kith
braidsSeen: string[];
// KithInstance gains: parents?: [string, string]
```
Unknown braid ids in old files are dropped with a note (existing `migrateSave` pattern). v2 → v3 adds empty fields.

**UI:** Hearth *"Sit by the fire"* screen (pick pair → line choice → braid preview → confirm), Commons shows seeds with a
step countdown, Fieldbook *Kinds* line and *Braids* tab, kith detail shows parents and braid badges. Same Field Journal
look; ≤ 7 items per list; every action ≤ 2 presses.

**Art:** 25 kith × (front, blink, back, 2 overworld) as text grids, same pipeline; 2 boss sprites at 80×80; one new
tileset ("shore", ~40 tiles); Kinseed sprite (16×16 + 2 crack frames); 3 Vista scenes (Quay at dawn, Moonmere at night,
Lightkeep in a storm).

**Audio:** cries for 25 kith (parameter sets); a sea arrangement of the main theme as `Kithward Farshore.mp3`, played only
after `TRACKS` supports per-area switching.

## 9. Items (+10)
Lamplit Lure, Tide Chart (key: shows tide clock), Survey Boat (key), Warm Stone (Kinseed sprouts 25% faster when held by
either parent), Kin Thread (lets a pair seed at bond 2), Braid Notes (one random recipe hint), Shell Knot (Knot ×1.5,
×2 at low tide), Sea Salt Snack (salty, +60 if right taste), Lighthouse Oil (field: lights dark caves without Ember for
300 steps), Tide Charm (held: +10% in matching tide).

## 10. Balance targets
- Seeded sims per Trial as in Chapter 1: Standard 55–90% average across starter-line teams at the cap, Gentle ≥ 85%.
- A braid's damage at equal level should land within 0.95–1.10× a same-power single-affinity move on neutral targets;
  its value is coverage, not raw power.
- Kinseed Bloom: from two ★★ parents, median ★★★ in two generations, ★★★★ needs four or more. Sims check the drift.
- Time to first seedling: ≤ 25 min into the chapter.

## 11. Tests (Vitest, same style)
Pair validation (bond, level, Kinds, cooldown, bosses), sprout outcome determinism per seed, Bloom drift sims, trait/move
inheritance, braid eligibility and damage (better-of-two, STAB either, Weave either), tide walkability per phase, v2 → v3
migration and unknown-braid recovery, Chapter 1 save carried into Chapter 2 keeps everything, Trial balance sims,
map validator for all new maps, palette test for all new sprites.

## 12. Build order (Chapter 2 phases)
1. Save v3 + tide + shore tileset + Farshore Quay + boat both ways.
2. Kinseeding (no braids) + Saltglass Flats tutorial + 6 kith.
3. Braids (8 recipes) + Kelpwood + Trial 6–7.
4. Remaining kith, braids, Wants, Weaves; Gullwhistle, Moonmere, Brinehollow, Ashen Isle; Trials 8.
5. Lightkeep, Trial 9, Drowned Lamp finale, post-game Gauntlet.
6. Balance sims, Vista scenes, QA matrix.
**Exit gate:** a Chapter 1 save reaches the Chapter 2 finale with no blockers; 5 playtesters plant and sprout a Kinseed
and use a braid without help.

## 13. Open questions
- Should seedlings be allowed in Chapter 1 areas before the finale for players who never finish? (Proposed: no.)
- One braid per seedling, or allow a second slot at bond 6+? (Proposed: one; revisit after playtest.)
- Is the *Lonely* Want on the final boss clear enough as "not a fight to win"? Needs a playtest.
