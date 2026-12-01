# Kithward — Game Design

## 1. Identity

**Premise.** Hollowvale is a river valley whose places are alive. Every grove, ford and cave gives rise to **kith** — creatures that
are the *habit* of a place made flesh: the mill-pond's kith keeps the water moving, the cave's kith keeps the dark. Long ago Wardens
walked the valley keeping kith and places in balance, marking the way with **Waystones**. The Waystones have gone dark. Kith are
wandering out of their homes, and places are going quiet.

**Player role.** The last Warden's apprentice (named, any look from 6 presets). You relight the five Waystones by passing each
Waystone **Trial**, befriending kith along the way.

**Conflict.** The **Tidy Guild**, a civic survey company, believes wandering kith are a hazard and is "tidying" them into lantern
jars to make the valley orderly. They are not villains with capes: their leader, Surveyor Odile Marsh, lost a farm to a flood kith.
The final choice is between the Guild's order and the Wardens' balance; the ending reconciles them (the jars become Waystone lamps).

**Why you bond.** Kith choose you. Accord is consent, which shapes the whole tone and makes release meaningful (released kith return
home and the place visibly heals).

**Different from Pokémon and peers:** no thrown capture device (consent instead); visible Wants make befriending a puzzle inside
combat; places change when their kith thrive; 2v2 terrain play.

### Original terminology
| Genre convention | Kithward |
|---|---|
| Monster | **Kith** (singular and plural) |
| Capture device | **Kindred Knot** (woven cord charm, offered at the end of Accord) |
| Capture | **Accord** |
| Gym / leader | **Waystone Trial** / **Warden** (Elder) |
| Pokédex | **Fieldbook** |
| PC box | **The Commons** (meadow behind each Hearth) |
| Pokémon Center | **Hearth** (inn with a kettle; rest heals) |
| Evil team | **The Tidy Guild** |
| PP | **Verve** |
| Evolution | **Ripening** |

## 2. Signature mechanics (evaluated)

| Mechanic | Originality | Fun | Complexity for player | Cost | Verdict |
|---|---|---|---|---|---|
| **A. Accord** — each wild kith shows a Want; fulfil it to raise Trust; offer a Knot | High | High | Low | Medium (data + 6 Want types) | **Ship (identity)** |
| **B. Terrain Weave** — certain moves leave a tile under a side; two tiles combine | Medium-high | High | Medium | Medium | **Ship (battle identity)** |
| C. Place Healing — befriended/released kith restore map tiles | High | Medium | None | Medium | Ship lightly (flavour) |
| D. Kith field skills (light, swim, cut) by affinity | Low (Monster Sanctuary) | High | Low | Low | Ship (exploration) |
| E. Fusion of two kith | Low (Cassette Beasts) | High | High | Very high art | Reject |
| F. Relationship bonds between party kith | Medium | Medium | Medium | Medium | Shipped light: +1 per shared win, ×1.1 damage side by side at 3 |
| G. Skill trees | Low | Medium | High | Medium | Reject |

## 3. Core loop
Explore a route → spot a kith wandering → walk into it → 2v2 battle → read its Want → meet it while not KO'ing it → offer Knot →
new kith joins → its field skill opens a path → reach the Waystone town → Trial → next region.
Session target: a satisfying unit every 5–10 minutes (one new kith, one area, or one Trial step).

## 4. Overworld
- **Grid:** 16×16 px tiles, rendered at an integer scale (3× on desktop, 2× narrow). View 20×12 tiles (320×192 logical).
- **Movement:** 4-directional, tile-locked with smooth interpolation (8 frames per tile walking, 4 running; hold Shift/B to run).
  Input buffering: a direction pressed in the last 4 frames of a step queues the next step, so movement never feels sticky.
  Turning in place: a tap under 80 ms turns without moving.
- **Camera:** centred on player, clamped to map edges, no deadzone (tile-locked movement is already calm).
- **Collision:** per-tile flags on a collision layer (solid, water, ledge-down, tall-grass decor, dark). NPCs reserve their tile.
- **Interaction:** facing tile + Z/Enter/A. Signs, NPCs, items, hidden items (sparkle every ~6 s only when within 3 tiles).
- **Layers:** ground, decor, collision (invisible), overhead (rooftops, canopies drawn above player), events.
- **Time of day:** 4 phases (dawn/day/dusk/night) advancing with in-game steps (1 phase per 600 steps), tinted by palette swap, not
  overlays. Justified because some kith only wander at night. No real-time clock.
- **Weather:** per area and in-game day (rain, sun, fog, wind; clear indoors), `world/weather.ts`. Rain: Tide ×1.2,
  Ember ×0.8; sun the reverse; wind: Gale ×1.2; fog: accuracy ×0.9.
- **Field skills (D):** Ember: light dark caves; Tide: cross shallow fords; Bloom: part bramble; Gale: glide across gaps from
  marked ledges; Stone: push boulders; Hum: power old lifts and doors. Any party kith of that affinity at Lv 8+ enables it; no move slot used.

## 5. World (first release)

```
            [Cindertop Ridge]--[Skyrest Ruins ★5]
                   |
 [Gloamcave]--[Fernhollow Wood]--[Bellmere ★3]
       |            |                 |
 [Saltreach ★4]  [Route: Mill Run]  [Reedmarsh]
       \            |                 /
        `----[Brookfield ★1 start]--[Lantern Ford ★2]
```
★ = Waystone town / Trial order shown by number. Gates: Mill Run needs nothing; Lantern Ford's ford needs Tide; Fernhollow's bramble
needs Bloom; Gloamcave needs Ember; Cindertop needs Gale; Skyrest needs Hum. Order is soft after Trial 2 (two paths).

| Area | Identity | Music | Kith families | Notable |
|---|---|---|---|---|
| Brookfield (town) | Mill village, waterwheel | Town arr. | — | Home, Hearth, first rival |
| Mill Run (route) | Hedgerows, stream | Route arr. | Mossbun, Cindle, Pebbit | Tutorial Accord |
| Lantern Ford (town ★2) | Stilt houses on a river | Town arr. (flute) | Rill family | Tide Trial |
| Reedmarsh | Fog, boardwalks | Route arr. (slow) | Hum, Bloom | Night-only kith |
| Bellmere (town ★3) | Bell-foundry | Town (bells) | — | Hum Trial |
| Fernhollow Wood | Big ferns, shafts of light | Route (woodwind) | Bloom, Gale | Hidden grove |
| Gloamcave | Mines, glow moss | Cave arr. | Stone, Ember | Dark: needs Ember |
| Saltreach (town ★4) | Cliff harbour | Town (accordion) | — | Stone Trial |
| Cindertop Ridge | Warm vents, ash | Route (drums) | Ember, Gale | Boss kith Emberhulk |
| Skyrest Ruins (★5) | Old Warden hall above clouds | Trial arr. | rare | Final Trial + Guild finale |

**Art economy:** 1 base tileset (64 tiles) + per-area palette ramps + 8–12 unique landmark tiles per area.

## 6. Encounters
- **Visible wanderers** (default). Each area defines spawn zones and a table; up to 4 kith visible at once; they wander on simple
  behaviours (graze, patrol, flee, curious-approach). Touching starts battle. You can walk around them.
- **Rustling patches:** a decor tile that rustles near the player once per area visit; holds a rare roll (×3 rare weight).
- **Scripted:** story and boss kith (fixed level, fixed Want).
- **Night-only** and **after-Trial** tables.
- **Repel equivalent:** *Quiet Bell* item — wanderers within 6 tiles turn away for 300 steps.
- Wild battles are 2v2 when the area has a pair spawn (25%), otherwise your 2 vs 1 wild (still a valid 2v2 field with an empty slot).

## 7. Accord (acquisition)
Each wild kith rolls one **Want** from its species list. Its icon is always shown on its battle panel once *Read* (free action,
once per battle; auto-read for species already in the Fieldbook).

| Want | Fulfilled by | Trust gain |
|---|---|---|
| Weary | Bring its HP to ≤ 40% without KO | +35 once |
| Hungry | Use a **Snack** item on it (item matches its taste: sweet/salty/bitter) | +40 (right taste), +15 (wrong) |
| Curious | Hit it with a move of a named affinity (even resisted) | +30 per hit, max 2 |
| Proud | Land a super-effective or critical hit | +30 per hit, max 2 |
| Restless | Survive N turns (N=3) with it on the field | +12 per turn |
| Kindred | Have a kith of the same family on your field | +20 per turn present, max 3 |

Trust 0–100 shown as a 5-pip meter. Any turn you KO it, Accord ends (no reward but EXP).

**Offer a Knot** (action, costs the turn). Chance:
```
p = clamp(0.03, 0.97,
      R(rarity) * (0.35 + 0.65 * Trust/100) * K(knot) * S(status) * (1.25 - 0.5 * hpRatio))
R: common 1.0, uncommon 0.75, rare 0.5, boss 0.3
K: Plain Knot 1.0, Braided 1.3, Silver 1.7, Heartknot 1.0 but Trust counts as 100
S: Drowsy 1.3, any other status 1.1, none 1.0
```
Failure: Trust −10, kith gets a free turn. The UI shows the chance as a word (Unlikely <25 / Maybe <50 / Likely <75 / Sure) and
the exact % on the detail toggle. **Shiny equivalent:** *Lamplit* variant, 1/256 base, sparkle palette, same stats.
Storage: party 6 (2 on field); Commons unlimited in 30-slot meadows. Duplicates allowed; release sends home (+Place Healing).

## 8. Battle system

### 8.1 Format
2v2 field. Each side has two active slots and up to four reserves. Wild single = 2 vs 1.

### 8.2 Stats
HP, Atk (power), Grd (guard), Wit (special power), Spi (special guard), Spd, and **Verve** (stamina, 20–60).
Stat at level L: `stat = floor(base * L / 50 * (1 + bloom/100)) + 5` ; `HP = floor(base * 2 * L / 100) + L + 10`.
`bloom` 0–20 is a per-individual hidden-free roll shown openly as stars (★ 0–4, ★★ 5–9 …). No EV grind.

### 8.3 Turn order
All four choose; resolve by `initiative = priority * 1000 + Spd * stageMult * (0.95 + rng*0.1)`. Ties: player side first, then slot.
Initiative strip shows predicted order (randomness hidden within ±5%, so the strip is ≥ 90% accurate; mismatches are explained in log).

### 8.4 Moves and Verve
Each kith knows up to 4 moves. Each move costs Verve (0–12; 0-cost moves still need Verve above 0). **Rest** (always available) restores 40% max Verve and raises Grd/Spi
one stage until next turn. At 0 Verve a kith can only Rest or Struggle (power 25, 1/4 recoil).

### 8.5 Damage
```
base   = Power * (A / D) ^ 0.8 * (L + 10) / 90
dmg    = floor(base * AFF * STAB * TERR * CRIT * SPREAD * roll) , min 1
A/D    : Atk/Grd for Force moves, Wit/Spi for Knack moves (after stages: ×(2+s)/2 or ×2/(2−s), s∈[−4,4])
AFF    : 1.6 strong, 1.0 neutral, 0.6 weak (dual affinity multiplies, clamp 0.36–2.56)
STAB   : 1.2 if move affinity matches user
TERR   : Terrain Weave multiplier (§8.7), default 1.0
CRIT   : 1.5 ; chance 1/16, +1 stage → 1/8, +2 → 1/3
SPREAD : 0.75 if the move hits both foes
roll   : uniform 0.90–1.00
```
All constants live in `data/balance.ts → BALANCE`.
*Phase 1 change:* the level divisor was 30, which made a neutral 40-power hit at Lv 5 deal ~20 damage against ~20 HP (one-shots
everywhere). At 90, a neutral hit takes about a third of a same-level kith's HP and a strong STAB hit about two thirds.

### 8.6 Affinities (6)
Wheel: **Ember → Bloom → Tide → Ember** (inner triangle) and **Gale → Stone → Hum → Gale** (outer triangle). Cross pairs:
Ember↔Stone neutral, Tide strong vs Stone, Hum strong vs Tide, Bloom strong vs Stone, Gale strong vs Bloom.
One-line explanation shown in tutorial: "Fire burns leaves, leaves drink rivers, rivers drown fire; wind wears stone, stone grounds
the hum, the hum scatters wind."

### 8.7 Terrain Weave
Some moves leave a **tile** on a side for 3 turns (max one tile per side; new replaces old):
| Tile | From | Effect |
|---|---|---|
| Embers | Ember moves with ✦ | Ember moves ×1.2 on that side; Bloom kith there take 1/16 HP per turn |
| Puddle | Tide ✦ | Tide ×1.2; Hum moves *into* this side ×1.3 |
| Thicket | Bloom ✦ | Kith there heal 1/16 per turn; Ember into it ×1.3 |
| Gust | Gale ✦ | +1 Spd stage to that side's kith while present |
| Rubble | Stone ✦ | Force moves into this side −20% |
| Static | Hum ✦ | 20% chance Hum hits cause Jitter |
**Weaves** (tile + specific move): Embers + Gale move → *Wildfire* (Embers renew to 3 turns and every kith on that side
loses 1/8 HP). Puddle + Hum move → *Shock pool* (hits
both). Thicket + Ember → *Burn out* (removes tile, ×1.3). Rubble + Tide → *Mudslide* (−1 Spd both foes). Max 4 Weaves in Phase 2.

### 8.8 Status (one major at a time)
| Status | Effect | Duration |
|---|---|---|
| Scorch | 1/12 HP per turn; Atk ×0.8 | until cured / 5 turns |
| Soak | Spd ×0.75; Hum damage taken ×1.25 | 4 turns |
| Jitter | 25% chance to lose turn | 4 turns |
| Drowsy | skip 1–3 turns; Accord ×1.3 | random 1–3 |
| Rooted | can't switch; heal 1/16 per turn | 3 turns |
| Daunted | −1 Atk and Wit while active | 3 turns |
Accuracy: `hit = moveAcc * accStage / evaStage`, most moves 100.

### 8.9 AI
Utility scoring per action: expected damage × KO bonus + status value + Want-awareness (trainers protect their Weaves). Three tiers
(Wild, Trainer, Warden) differ only by lookahead noise (Wild picks among top 3 randomly, Warden top 1 with 10% noise).

### 8.10 Rewards
`EXP = floor(baseYield * Lf / 7 * (trainer ? 1.4 : 1))` split evenly among kith that were on the field; reserves get 50% (**Field
Notes** — always on, no item). Level curve: `expToNext(L) = floor(0.8 * L^3) - floor(0.8 * (L-1)^3) + 10` (medium); species can be
fast (×0.8) or slow (×1.25). Level cap per Trial (soft): EXP ×0.25 above cap, shown on HUD.

## 9. Progression
- Levels 1–50 (first release cap 40).
- Moves: learned by level from `learnset`; **Move Tutor** in each Trial town lets you re-learn. 4 slots, forget prompt.
- **Ripening**: level threshold + condition (place, time of day, or known move; written `area:`, `phase:`, `knows:` in data).
  Checked after the level-up that reaches the threshold. Stage-3 forms (Beaconhart, Thornwarden, Millrace) are Phase 3. 2 branching kith in roster. Can be undone
  after the finale with *Unripen* at the Skyrest Waystone (keeps level, moves and bloom).
- **Traits:** 1 passive per species, 2 possible, chosen at Accord. 
- **Trinkets** (held items): 1 per kith, 12 in Phase 2.
- Post-game: Rematch Wardens at +10 levels, finish the Fieldbook, *Hollow Heart* boss at Skyrest (Hum/Stone, Lv 40,
  joins after the battle; 22nd Fieldbook entry), Lamplit hunting.

## 10. Initial roster (21)

Affinity abbreviations: Em Ember, Ti Tide, Bl Bloom, Ga Gale, St Stone, Hu Hum. Role: Striker, Bulwark, Weaver (terrain), Support.

| # | Name | Concept → appearance | Aff | Personality | Role | Signature | Habitat | Ripens |
|---|---|---|---|---|---|---|---|---|
| 1 | **Cindle** | A stub of hearth-candle that walked off; wax body, wick tuft, soot paws | Em | Fussy, brave | Striker | *Wickflare* (Embers tile) | starter | → Lanthorn (16) |
| 2 | Lanthorn | Lantern-shouldered beast, shutter jaw | Em | Protective | Striker | *Shutter Beam* | — | → Beaconhart (32) |
| 3 | **Mossbun** | Mossy stone-rabbit whose ears are fern fronds | Bl | Shy, stubborn | Bulwark | *Frond Shield* (Thicket) | starter | → Hedgeloaf (16) |
| 4 | Hedgeloaf | Round hedge with a hare face; birds nest on it | Bl | Placid | Bulwark | *Nestguard* | — | → Thornwarden (32) |
| 5 | **Rillet** | Otter shaped like a water-droplet; tail is a ripple | Ti | Playful | Weaver | *Ripple Step* (Puddle) | starter | → Weirling (16) |
| 6 | Weirling | Otter carrying a little dam of sticks | Ti | Industrious | Weaver | *Floodgate* | — | → Millrace (32) |
| 7 | Pebbit | Pebble beetle; rolls into a stone | St | Timid | Bulwark | *Curl Up* | Mill Run | → Cairnback (18) |
| 8 | Cairnback | Beetle with a stacked-stone cairn shell | St | Patient | Bulwark | *Cairnfall* (Rubble) | Gloamcave | — |
| 9 | Hummoth | Moth whose wings hum like a tuning fork | Hu | Dreamy | Support | *Lull Hum* (Drowsy) | Reedmarsh, night | → Belfry (20) |
| 10 | Belfry | Bell-shaped moth, clapper tongue | Hu | Formal | Weaver | *Peal* (Static) | Bellmere | — |
| 11 | Kestrill | Kestrel with kite-tail streamers | Ga | Show-off | Striker | *Stoop* (priority +1) | Cindertop | — |
| 12 | Thistuft | Thistle-seed puff with tiny feet | Ga/Bl | Anxious | Support | *Drift Seed* | Fernhollow | branch at 14: ripens by day → Galeburr; at dawn, dusk or night → Burrhound |
| 13 | Galeburr | Spinning seed-pod pinwheel | Ga | Restless | Striker | *Whirl* | — | — |
| 14 | Burrhound | Burr-coated hound that sticks to things | Bl | Loyal | Bulwark | *Clingcoat* | — | — |
| 15 | Ashwick | Smouldering newt in cooling vents | Em/St | Grumpy | Weaver | *Vent Hiss* | Cindertop | — |
| 16 | Sodwump | Turf clod that grows mushrooms when asleep | St/Bl | Lazy | Support | *Spore Nap* | Mill Run | — |
| 17 | Glimmerkoi | Koi with lantern-paper fins | Ti/Hu | Vain | Striker | *Paper Flash* | Lantern Ford | rare |
| 18 | Fogsnout | Tapir made of marsh fog, eyes only clear part | Ti | Gentle | Support | *Mistveil* | Reedmarsh | — |
| 19 | Quillamp | Hedgehog whose quills are lit wicks | Em | Curious | Striker | *Quillspark* | Fernhollow, dusk | uncommon |
| 20 | Rookrattle | Crow with a baby-rattle beak; collects shiny things | Ga/Hu | Mischievous | Support | *Pilfer* (steals Trinket) | Bellmere roofs | uncommon |
| 21 | **Emberhulk** | Sleeping hill with a lava heart; first wakes in a rage | Em/St | Grief-struck | Boss | *Heartquake* | Cindertop crater | boss, befriendable post-battle |

Design rule check: every kith has (1) a place-habit origin, (2) one dominant shape (candle=cylinder, Mossbun=dome, Rillet=teardrop,
Pebbit=sphere, Kestrill=triangle), (3) ≤ 3 hues + ink outline, (4) a behaviour shown in its idle (Cindle flickers, Pebbit curls).

## 11. NPCs, Trainers, quests
- **Wardens (5):** Elder Bryn (Bloom, Brookfield; slice team Sodwump Lv 10 + Pebbit Lv 10, soft cap 10 — a double-Bloom team
  left the Tide starter at ~10% in seeded sims), Ama Reed (Tide), Hollis Bell (Hum), Captain Sefa (Stone), Odile Marsh (Guild leader,
  final Trial at Skyrest — mixed). Each Trial = short puzzle room using a field skill + 2 trainers + Warden.
- **Rival:** Pim, your cousin, joins the Guild early believing in it, leaves at Bellmere. First battle (Mill Run): one Pebbit Lv 5,
  since the player has one kith at that point.
- **Trainers:** stand on routes with a sightline (4 tiles); exclamation hop; can be talked to after for tips. 18 in Phase 2.
- **Living world details:** NPCs have 2–4 waypoint schedules by time phase; turn to face you when passing; react to your lead kith
  (kids chase small kith); shopkeepers close at night; Place Healing changes tiles and NPC lines.
- **Quests:** journal with Main / Errands / Fieldwork. 12 errands in Phase 2 (fetch, find lost kith, deliver, photo of a Lamplit).
- **Shops:** Hearth counter (Knots, Snacks, Tonics); town specialty shops (Trinkets per town).
- **Healing:** rest at a Hearth (free), or Tonic items.

## 12. Items (Phase 2 = 28)
Knots (4), Snacks (sweet/salty/bitter + Feast), Tonics (HP 20/60/full, Verve), Cures (5 status + Panacea), Quiet Bell, Trinkets (12),
Key items (Warden's Lantern, Fieldbook, Map, Kettle, Trial Seals).

## 13. Difficulty
Settings: **Gentle** (EXP ×1.3, enemy AI Wild tier, Accord p ×1.2), **Standard**, **Wardened** (no items in Trials, level cap hard).
Changeable anytime except Wardened.

## 14. Scope summary
| | Vertical slice | First release | Later |
|---|---|---|---|
| Areas | Brookfield, Mill Run, Trial 1 room | 10 areas | 2 new regions |
| Kith | 5 (3 starters, Pebbit, Sodwump) | 21 | +25, Lamplit forms |
| Wants | 3 (Weary, Hungry, Curious) | 6 | +2 |
| Terrain | 3 tiles placed by moves (one per starter; all 6 tile effects coded), 0 Weaves | 6 tiles, 4 Weaves | 8 Weaves |
| Trials | 1 | 5 | rematches, Gauntlet |
| Playtime | 30–45 min | 7–9 h | +6 h |
