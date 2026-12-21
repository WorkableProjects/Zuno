# UPCYCLE — Game Plan and Roadmap

**Status:** Design draft v0.2 (2026-12-21). Phases 0–6 implemented; every [HUMAN] gate is still open.
**Planned owner files:** `src/games/upcycle/`, `src/game-files/schema/upcycle.ts`, `tests/upcycle*.test.ts`.
**Music:** [`docs/music-prompts/upcycle.md`](../music-prompts/upcycle.md) (file: `public/music/UPCYCLE.mp3`).
**Still to write (same pattern as Tidewater):** `ART_STYLE.md` (mandatory for every visual change), `CONTENT_GUIDE.md` (adding industries, tools, bots).

---

## Reading order for coding agents

Read in this order. Constraints and contracts come before prose.

1. §19 **Locked decisions** (the numbers and names the code depends on).
2. §7 **Economy generator and stacking**, §8.0 **Resource registry and tick order**.
3. Appendix A **Engine and data contracts**, Appendix D **Repo interfaces**.
4. §6 **Industries** and Appendix B **Minigame archetypes and keyboard map**.
5. §8.3–8.8 **Act systems and Act 10 compression**.
6. §9 **Screens** (the Shaft landing page and the active play screen).
7. §14–15 **Save and offline rules**, §16 **Tests and bot sim**, §17 **Gates** (each tagged `[AUTO]` or `[HUMAN]`).

---

## 1. What it is

A single-screen, offline, single-player idle-and-action game. You start as one kid with a bent penny and a pair of tongs in a rainy alley. You clear junk by hand, automate it, and climb ten Acts (fifty industries) until you liquidate the universe.

The loop is **act to earn, automate to scale, climb to unlock**. Every industry is a small hands-on minigame first and a passive floor second, so the game is never just waiting. When a floor is automated, the player moves on to the next one, and the next Act's tools make the old floors matter again.

The title is a pun on the premise: every stage recycles the last one's waste into the next one's raw material, all the way up to the cosmos, and the satire is that the cycle never stops.

Design pillars:

1. **Every industry is a different verb.** No floor is "click for money". Fifty industries means fifty distinct tactile mechanics (see §6). This is the main difference from ordinary idle games.
2. **Automation is a reward, not a replacement.** Automated floors keep paying, but the hands-on minigame still pays more and matters for rare finds, bubbles and milestones.
3. **Each Act changes the rules.** Every Act adds one new system (see §8). Act 10 should feel like a different game, not a bigger number.
4. **Big numbers, readable always.** The number on screen must never jitter, overflow or lie about the rate (see §7.4).
5. **Nothing punishes leaving.** No timers that take things away, no real-money anything. Offline progress is capped and shown on return (see §15).
6. **Satire with a light touch.** The Acts parody speculation, attention farming and finance. The tone is wry and warm, never cruel to the player.

---

## 2. Target: what "best solo idle game" means here

This is a goal statement, not a claim. Each line is checked in playtests (§17).

- **Clip-ready moments every few minutes:** an overflowing duck pile, a furnace burst, a bubble crash, a Universal Liquidation cube. Each should be readable as a short video.
- **Hands-on time that feels good for the first hour**, then stays meaningful because automation never fully replaces the minigames.
- **A real endgame:** Act 10 is a genre shift with its own mechanics, not a repeat of Act 9.
- **Replay value through NG+:** Smuggled Tool NG+ keeps cosmic tools and changes the opening, so the second climb plays differently.
- **Honest pacing:** the player always sees a next micro-milestone within 15 minutes. Acts can take hours; the ladder of smaller goals inside them cannot (§9.3).

---

## 3. Research: comparable games

| Game | Released | What it does well | Lesson for UPCYCLE |
|---|---|---|---|
| **Cookie Clicker** (Orteil) | 2013 | A number that never stops growing; prestige ("Heavenly Chips") gives permanent multipliers; achievements as a long ladder | Prestige should be the core reset loop. Equity (§8.5) plays this role. Keep a visible milestone ladder. |
| **AdVenture Capitalist** (Hyper Hippo) | 2014 (mobile) | Business tiers that cascade; managers that automate each tier; unlock thresholds per tier | Maps to 50 floors with bots (§7.2). Cascade thresholds are a clear progress signal. |
| **Universal Paperclips** (Frank Lantz) | 2017 | The genre changes mid-game (wire, then market, then space); a short, dense text narrative | Act 10 should change the game's rules, not just its scale. The cosmic finale is the change. |
| **Factorio** (Wube) | Early access 2013; 1.0 in 2020 | Supply chains where one bottleneck is visible; satisfying throughput | Supply Chain Feedback (§8.1): later floors feed earlier ones. Throughput should be visible on the ribbon. |
| **Dyson Sphere Program** (Youthcat Studio) | Early access Jan 2021 | A megastructure as the endgame; building in stages you can watch | Act 9 (Ringworld, Dyson Swarm) should be built in visible stages. |
| **shapez** (Tobias Springer) | 2020 | Minimal chrome; a loop that is satisfying with no failure state | Keep the shell quiet. Don't punish the player. |

**Where UPCYCLE is different:** most idle games use identical rows (a generic "buy another one" loop with a bigger number). UPCYCLE uses one distinct minigame per industry, a satirical arc from alley to orbit, and a genre change in Act 10.

*Sources: general design knowledge, not re-verified for this draft. Check dates before any public use.*

---

## 4. Core verbs

These are the four player actions, shown on the play page as cards (§9.2).

- **Scavenge.** Manual play in every Act with the current tools (tongs, mallets, stamps, magnets, then heavy physics tools).
- **Escalate.** Unlock the five industries of each Act in order. Each Act adds one system (§8).
- **Automate.** Link helper bots to haul piles, feed hoppers and sort output. Completed Acts leave a passive floor.
- **Liquidate.** Ride rare anomaly jackpots, alloy heat bands and market bubbles. Time the cash-out before the market buries the office. Liquidation is how Equity is earned.

---

## 5. The 10 Acts

Acts unlock in order. Completing Act N turns its five industries into a passive automated floor that feeds Act N+1.

**Profit band** means the floor income per second when the Act is finished. This meaning is locked in §19, decision 3.

| Act | Name | Profit band | Accent palette | Industries (5, sequential) | Target pacing | New system (§8) |
|---|---|---|---|---|---|---|
| **1** | Street Hustle | `$0.01 → $250/s` | Warm sepia, dull slate | 1 Soda Can Collecting · 2 Stray Coin Sweeping · 3 Cardboard Bundling · 4 Gum Scraping & Resale · 5 Lost-Item Pawn Drops | 10–15 min | Appraisal scratch-offs |
| **2** | Curbside & Yard | `$250 → $10K/s` | Dusty ochre, rust | 6 Lawn Clippings · 7 Junk Mail Pulping · 8 Garage Sale Flipping · 9 Pallet Wood Chopping · 10 Copper Wire Stripping | 20–30 min | Compost and pulp feeds |
| **3** | The Salvage Yard | `$10K → $500K/s` | Foundry amber, charcoal | 11 Appliance Smashing · 12 E-Waste PCB Desoldering · 13 Battery Reclamation · 14 Junker Car Crushing · 15 Scrap Ingot Smelting | ~40 min | Alloy Heat Band |
| **4** | Micro-Manufacturing | `$500K → $25M/s` | Fluorescent cyan, steel | 16 Rubber Duck Molding · 17 Fidget Spinner Stamping · 18 Box Folding · 19 Neon Sign Bending · 20 Novelty Merch Assembly | ~1 hr | Hype Ticker |
| **5** | Heavy Industry | `$25M → $1B/s` | Industrial lime, gunmetal | 21 Concrete Batching · 22 Steel Beam Rolling · 23 Petrochemical Cracking · 24 Diesel Generator Farms · 25 Automated Freight Ports | ~1.5 hr | Power grid and freight routes |
| **6** | Tech & Attention | `$1B → $100B/s` | Electric indigo, white | 26 Phone Refurbishing · 27 Wafer Etching · 28 Algorithm Slop · 29 Ad-Tech Attention Mining · 30 Cloud Server Racks | ~1.4 hr | Cross-Act retroactive multipliers |
| **7** | High Finance | `$100B → $50T/s` | Mahogany, emerald gold | 31 Penny-Stock Boiler Room · 32 Mortgage Stamping · 33 High-Frequency Bond Shredding · 34 Hostile Buyouts · 35 Sovereign Derivatives | ~2.1 hr | Market bubble and Liquidate |
| **8** | Planetary Engineering | `$50T → $10Qa/s` | Volcanic crimson, obsidian | 36 Deep-Crust Diamond Bore · 37 Oceanic Desalination · 38 Geothermal Mantle Taps · 39 Weather Futures · 40 Space Elevator | ~3 hr | Staged megastructure builds |
| **9** | Solar Megastructures | `$10Qa → $100Sx/s` | Ultraviolet magenta, chrome | 41 Lunar Helium-3 · 42 Asteroid Belt Towing · 43 Dead Satellite Herding · 44 Ringworld Forging · 45 Dyson Swarm Mirrors | ~4.5 hr | Orbital mechanics (light) |
| **10** | Cosmic Equity | `$100Sx → $10^26/s` | Iridescent void black, pure gold | 46 Solar Flare Harvesting · 47 Dark-Matter Futures · 48 Hawking Arbitrage · 49 Timeline Patent Licensing · 50 **Universal Liquidation** | ~7–10 hr | Gravity-well compression (genre shift) |

**Pacing check (locked, §19):** Acts 1–5 take about 2.2–3.4 hours in total. Acts 6–10 are compressed by about 30% from the first draft, to about 18–21 hours. Together that is about 20–24 hours to Industry 50, which fits the 20–30 hour main path. The bot sim (§16) must confirm this before Phase 5.

---

## 6. Industry mechanics (one verb per industry)

Each industry has one core minigame. The mechanic is what the player touches. The unlock tier is the animation tier from §10.3.

### Act 1 — Street Hustle (tier 1: dust puff and stamp)
| # | Industry | Core mechanic |
|---|---|---|
| 1 | Soda Can Collecting | Tap cans scattered across alley tiles; crushed cans pay in cents. Tongs grab from a distance. |
| 2 | Stray Coin Sweeping | Drag a broom over the drain grate; coins fall by rarity and a rare penny glints. |
| 3 | Cardboard Bundling | Drop boxes into a baler; bales are sold by weight. Wet boxes weigh more. |
| 4 | Gum Scraping & Resale | Scrape gum off the pavement with a putty knife; rare flavours sell higher. |
| 5 | Lost-Item Pawn Drops | Pawn-shop scratch-off appraisal; every item is rolled, not priced. |

### Act 2 — Curbside & Yard (tier 1)
| # | Industry | Core mechanic |
|---|---|---|
| 6 | Lawn Clippings | Sweep mower lanes; clippings feed a compost bin that gives a mulch bonus. |
| 7 | Junk Mail Pulping | Shred-and-sort timing; pulp goes into slurry tanks that fill over time. |
| 8 | Garage Sale Flipping | Haggle meter: buy low, sell at the right moment before the buyer walks. |
| 9 | Pallet Wood Chopping | Axe timing on the grain line; clean splits make planks, misses make kindling. |
| 10 | Copper Wire Stripping | Strip-speed rhythm; copper output pushes a small price tick on the ribbon. |

### Act 3 — The Salvage Yard (tier 2: hydraulic slam, sparks, steam)
| # | Industry | Core mechanic |
|---|---|---|
| 11 | Appliance Smashing | Mallet hits with a short hit-stop; parts fall into bins by type. |
| 12 | E-Waste PCB Desoldering | Heat-gun temperature band; overheating burns the board's value. |
| 13 | Battery Reclamation | Charge-balance minigame; leaking cells cause a small fire penalty. |
| 14 | Junker Car Crushing | Press cycle; stacked cubes raise a pressure bonus for the next cube. |
| 15 | Scrap Ingot Smelting | **Alloy Heat Band** introduced: keep the furnace in the green band for purer ingots. |

### Act 4 — Micro-Manufacturing (tier 2, Hype Ticker)
| # | Industry | Core mechanic |
|---|---|---|
| 16 | Rubber Duck Molding | Mould cycles; overflowing duck piles are the act's clip-ready moment. |
| 17 | Fidget Spinner Stamping | Stamp press; a Hype surge boosts all stamps for a short time. |
| 18 | Box Folding | Conveyor sequencing; folding streaks multiply output. |
| 19 | Neon Sign Bending | Bend tolerance; each finished letter lights a tube on the sign. |
| 20 | Novelty Merch Assembly | Kit assembly to fill Hype orders; late orders drop value. |

### Act 5 — Heavy Industry (tier 2)
| # | Industry | Core mechanic |
|---|---|---|
| 21 | Concrete Batching | Mix-ratio dial; a wrong ratio spoils the batch. |
| 22 | Steel Beam Rolling | Roller pass count; beams are sold by tonnage. |
| 23 | Petrochemical Cracking | Pressure–temperature band (reuses the heat-band system); fractions sort into tiers. |
| 24 | Diesel Generator Farms | **Power grid:** generators must match the floors' demand, or everything in Act 5 slows. |
| 25 | Automated Freight Ports | Route planner; shipments give a bonus across all unlocked Acts. |

### Act 6 — Tech & Attention (tier 3: circuit ripple)
| # | Industry | Core mechanic |
|---|---|---|
| 26 | Phone Refurbishing | Screen-stack and battery tests; a passed test is a clean sale. |
| 27 | Wafer Etching | Mask-alignment timing; a yield meter sets the output. |
| 28 | Algorithm Slop | A content queue; engagement from the queue feeds Ad-Tech. |
| 29 | Ad-Tech Attention Mining | Attention meter; the **Algorithm upgrade** multiplies Act 4's Rubber Duck value ×12 (cross-Act synergy). |
| 30 | Cloud Server Racks | Rack balancing; uptime tiers set the rate. |

### Act 7 — High Finance (tier 3, market volatility)
| # | Industry | Core mechanic |
|---|---|---|
| 31 | Penny-Stock Boiler Room | A hype cycle you pump and then exit; the timing is the minigame. |
| 32 | Mortgage Stamping | Stamp tranches; each tranche has a rating that sets its payout. |
| 33 | High-Frequency Bond Shredding | Micro-trade ticks; latency upgrades widen the timing window. |
| 34 | Hostile Buyouts | A takeover bid meter; buying out a rival floor gives a permanent bonus. |
| 35 | Sovereign Derivatives | Layered options; this is where the Act's bubble peaks. |

### Act 8 — Planetary Engineering (tier 3, staged builds)
| # | Industry | Core mechanic |
|---|---|---|
| 36 | Deep-Crust Diamond Bore | Drill depth in stages; core heat must be vented. |
| 37 | Oceanic Desalination | Membrane stacks; freshwater unlocks a tier of bonuses. |
| 38 | Geothermal Mantle Taps | Valve pressure; too much pressure trips a shutdown. |
| 39 | Weather Futures | Forecast bets; storms are volatility events. |
| 40 | Space Elevator | Tether segments are built one by one; each segment is a visible step up the screen. |

### Act 9 — Solar Megastructures (tier 4: orbital ring burst, vignette, bass drop)
| # | Industry | Core mechanic |
|---|---|---|
| 41 | Lunar Helium-3 | Rover path on a lunar map; Helium-3 is the fuel for the rest of Act 9. |
| 42 | Asteroid Belt Towing | Tow-line tension; rocks caught at the right angle give big payouts. |
| 43 | Dead Satellite Herding | Orbital nudges move dead satellites into collector orbits. |
| 44 | Ringworld Forging | Ring segments are built and joined; the ring is the act's visible progress bar. |
| 45 | Dyson Swarm Mirrors | Each placed mirror adds sunlight income; the swarm fills the backdrop. |

### Act 10 — Cosmic Equity (tier 4, gravity-well compression)
| # | Industry | Core mechanic |
|---|---|---|
| 46 | Solar Flare Harvesting | Flare timing; chained flares form a combo. |
| 47 | Dark-Matter Futures | Bets on unseen mass; the payout is a probability you can see. |
| 48 | Hawking Arbitrage | Radiation bets against an evaporation timer. |
| 49 | Timeline Patent Licensing | Patents licensed across timelines; licences multiply earlier Acts (retroactive). |
| 50 | **Universal Liquidation** | Finale: the whole universe is compressed into one Pure Equity cube (§10.3). |

---

## 7. Economy

### 7.1 Economy generator (seed rows are derived, not typed)

Notation: global industry index `g` runs 1–50. Act `a = ceil(g / 5)`. Position in the Act is `i = g − 5(a − 1)`, from 1 to 5.

**Target income per floor at Act clear.** Each Act's band `[lo_a, hi_a]` comes from §5, in $/s for the whole cleared Act. The five floors spread geometrically across it:

```
target(g) = (lo_a / 5) × (hi_a / lo_a)^((i − 1) / 4)
```

The five floor targets sum to roughly `[lo_a, hi_a]`. The bot sim checks the exact sum.

**Reference owned count.** `N_ref(a) = 25` for Acts 1–5 and `40` for Acts 6–10. This is the count a typical run has when the Act clears.

**Derived values:**

```
baseRate(g) = target(g) / N_ref(a)
growth(a)   = 1.07 (Acts 1–3), 1.10 (Acts 4–7), 1.13 (Acts 8–10)
baseCost(g) = target(g) × 50 / growth(a)^N_ref(a)
```

So the next unit at reference scale costs about 50 seconds of that floor's target income. Only the shape of the curve is fixed here. Tuning changes the constants, not the formulas.

**Tuned (Phase 2–5):** the 50 became a per-Act constant, `COST_SECONDS` in `upEconomy.ts` = `[38.8, 134, 351, 2620, 2520, 18900, 24500, 109000, 123000, 261000]` (re-tuned in Phase 6 for manual levels and Drive), set by the bot sim so each Act lands in its §5 band on all five seeds. Late Acts need large values because the stacked multipliers (Hype, ledger dividend, freight, retro edges) run income far above the band targets.

**Validation rules for the generator (Phase 0, `[AUTO]`):**
- Within each Act, `baseRate` and `baseCost` increase with `i`.
- Across Acts, `target` at `g = 50` is at least 1000× the value at `g = 1`.
- Every value is finite and positive. A value that fails is a build error, not a clamp.

### 7.2 Multiplier stacking (one formula for every floor)

```
floorRate(g) = owned × baseRate × (1 + A) × M × s
```

- **A (additive, summed):** Hype bonus (0 to +3.0, so the total stays under ×4), Purity bonus (0 to +0.5), Feeder bot (+0.10 for that floor), constellation rate nodes, Legacy rate ranks.
- **M (multiplicative, multiplied):** ledger dividend (×2 when the Act is cleared, else ×1), freight routes (×1.25 each, up to 3, Act 5 onward), cross-Act retro edges (§8.0), the market index (Act 7 floors only), anomaly multipliers (timed).
- **s (power satisfaction):** 1 everywhere except Act 5 floors, where `s = max(0.25, min(1, supply / demand))` (§8.7).

Multiplicative effects are never added to each other, and additive effects are never multiplied by each other. This keeps the order of purchases from changing the final number.

**Cross-floor terms read the previous tick's snapshot** (`prevTickRates`, §8.0). Same-floor terms read current state.

### 7.3 Buy modes and manual payout

**Buy modes** (cycled with `B`, Appendix B). With `o` owned, `n` to buy, and growth `r`:

```
bulkCost(o, n)      = baseCost × r^o × (r^n − 1) / (r − 1)
maxAffordable(o, C) = floor( log(1 + C × (r − 1) / (baseCost × r^o)) / log(r) )
```

- `×1`, `×10`, `×100`: buy exactly that many if `bulkCost` is affordable. If not, the button shows "need X more" and does nothing.
- `Max`: buys `maxAffordable(o, C)` units. If that is 0, the button is disabled.

**Manual payout:**

```
effectiveRate = max(floorRate, baseRate × (1 + A) × M × s)
manualPayout  = max(baseRate, effectiveRate × MANUAL_SHARE × (1 + quality × SKILL_MULT) × streakMult)
streakMult    = min(STREAK_CAP, 1 + 0.02 × streak)      (STREAK_CAP = 2.0, Legacy can raise it)
```

- `MANUAL_SHARE = 5`: one tap pays five seconds of the floor's effective income.
- `SKILL_MULT = 1.0`. `quality` is in `[0, 1]`.
- The `max(baseRate, …)` term means an owned-zero floor always pays on manual play. This resolves the `owned === 0` edge case.
- **Rate limit:** each floor accepts at most 5 manual actions per second. Extra actions in the same second are dropped with a `rateLimited` event. This stops an autoclicker from beating the bots.

### 7.4 Bots and automation

- **Haul bot** (automates a floor): one-time purchase at `baseCost × 20`. Once assigned, the floor pays `0.5 × manualPayout(quality = 0.5)` every 2 seconds with no player input. **A floor is automated when it has a Haul bot.** An Act is cleared when all five of its floors are automated and owned ≥ 1.
- **Feeder bot:** `baseCost × 35`, one per floor. Adds +0.10 to that floor's A.
- **Sorter bot:** `baseCost × 60`, one per floor. Adds +0.25 to `quality` on that floor's manual actions, and +5% to the rare-draw chance for anomalies.
- **Slots:** Haul bots have no slot limit, so the first Act can always be cleared. Feeder and Sorter bots share slots: `2 + floor(ownedIndustries / 10)`, which gives 2 to 7 slots. This ends the slot deadlock in the first draft.
- Bot costs do not grow. Bots are one-time purchases.

### 7.5 Milestones

- Every 5th industry (the end of each Act) pins a trophy to the backdrop and grants a permanent passive mechanic.
- Every 10th industry adds one Feeder/Sorter slot (the major automation tier).
- Anomaly jackpots (§8.3) pay a multiple of current total $/s.

### 7.6 Number formatting

- Suffixes: `K, M, B, T, Qa, Qi, Sx`, then `Sp, Oc, No, Dc`, then scientific notation (for example `1.23e45`).
- The first draft stopped at `Sx` (10²¹), but Act 10 starts at `$100Sx` (10²³). This list fixes that.
- Numbers use JetBrains Mono with tabular figures, so counters never shift.
- Doubles are safe to about 10³⁰⁸. Act 10's Industry 50 peak is `10^26 $/s` before compression (§19, decision 7). That is well inside the range, so the engine needs no BigInt or decimal library.
- Every rate is clamped to `[0, Number.MAX_VALUE]`, and any clamp emits a `warning` event. No value ever becomes `NaN` or `Infinity`.

## 8. Act rule shifts and cross-Act systems

Every Act adds one genuine rule change. This is what keeps the climb from being `price × 10`.

1. **Appraisal scratch-offs (Act 1).** Items are rolled for value. The scratch-off reveal is the act's main moment.
2. **Compost and pulp feeds (Act 2).** Side products feed the next floor. Output no longer goes straight to cash.
3. **Alloy Heat Band (Act 3).** A band the player must hold. Heat sets purity and value. This is the first skill-based pricing.
4. **Hype Ticker (Act 4).** A surge meter. Hype multiplies every floor while it is high, then decays. The player decides when to ride it.
5. **Power grid and freight routes (Act 5).** Generators must match demand. Freight routes give bonuses across all unlocked Acts.
6. **Cross-Act retroactive multipliers (Act 6).** An Act 6 upgrade multiplies an earlier Act's floor. Example: the Algorithm upgrade gives Rubber Duck molding ×12. Act 4 income is about 0.3% of Act 6 income, so each old floor also gets a non-cash buff that stays relevant: its output feeds Hype gain, anomaly chance and the purity cap. A scaled Algorithm Mk II at Act 8 multiplies the Act 4 duck floor by ×1000.
7. **Market bubble and Liquidate (Act 7).** A market index inflates while the player holds a position. Liquidate before the crash to bank Equity. Hold too long and the crash removes a share of the floor's cash.
8. **Staged megastructures (Acts 8–9).** Builds are shown in visible stages. Each stage is a clip-ready milestone.
9. **Gravity-well compression (Act 10).** Cleared Acts are compressed into a singularity one at a time, and the currency changes from coins to Mass. The full mechanics and win condition are in §8.8.

### 8.0 Resource registry and tick order

**Resource registry** (one row per id; the table is generated from `upData.ts`):

| id | Shown as | Source | Kind | Persists offline | Reset by NG+ |
|---|---|---|---|---|---|
| `coins` | $ | all Acts | currency | yes | yes |
| `scrap` | scrap | Act 1 | resource | yes | yes |
| `compost` | compost | Act 2 (Lawn Clippings) | resource, feeds Act 2 floors | yes | yes |
| `pulp` | pulp | Act 2 (Junk Mail) | resource, feeds Act 2 floors | yes | yes |
| `copper` | copper | Act 2 (Copper Wire) | resource, moves the price tick | yes | yes |
| `ingots` | ingots | Act 3 (Smelting) | resource | yes | yes |
| `helium3` | He-3 | Act 9 (Lunar) | fuel for Act 9 floors | yes | yes |
| `freight` | freight credits | Act 5 (Freight) | currency for route bonuses | yes | yes |
| `attention` | attention | Act 6 (Ad-Tech) | resource, feeds Act 4 buffs | yes | yes |
| `engagement` | engagement | Act 6 (Algorithm Slop) | resource, feeds Ad-Tech | yes | yes |
| `mass` | Mass | Act 10 (compression) | currency for Acts 10 floors | yes | yes |
| `equity` | Equity | Act 7 (liquidation) | prestige currency | yes | no (persists) |
| `constellationPoints` | CP | all Acts | currency for constellation | yes | no (persists) |

Meters (`hype`, `purity`, `power`, `heat`, market `index`) are not resources. They never pay out directly. Hype, purity and heat reset offline (§15).

**Feedback edges** are declared rows in `upData.ts`:

```ts
type FeedbackEdge = {
  id: string;
  fromIndustry: string;     // source floor id
  toIndustry: string;       // target floor id
  resourceId: ResourceId;   // what flows along the edge
  mode: "produce" | "multiply" | "meter";
  formulaId: string;        // a named formula in upEconomy.ts, never inline code
};
```

Example: `{ id: "algorithm_to_duck", fromIndustry: "ind_28_algorithm_slop", toIndustry: "ind_16_rubber_duck", resourceId: "attention", mode: "multiply", formulaId: "retro_x12" }`.

**Tick order (one 10 Hz `step`):**
1. Apply queued commands from this tick, in the order received.
2. Read `prevTickRates`, the settled rates from the previous tick, for every cross-floor term.
3. Integrate income for every floor, using step 2 for cross-floor terms and current state for same-floor terms.
4. Update meters: hype, purity, heat, power, market index.
5. Spawn or expire anomalies from the seeded RNG.
6. Write this tick's rates to `prevTickRates`, clamped to `[0, Number.MAX_VALUE]`.

Because cross-floor terms never read the current tick, the dependency graph within one tick is a DAG. Circular feedback (Act 6 boosting Act 4, Act 10 patents boosting earlier Acts) cannot loop or produce `NaN` spikes.

### 8.1 Supply Chain Feedback

- Later floors can send output back to earlier floors, and this is shown on the Supply Chain Ribbon.
- Example: Act 6 Ad-Tech output boosts Act 4 Rubber Duck molding.
- The ribbon shows which floors are feeding which, so the player can see the chain. This is the Factorio lesson in §3.

### 8.2 Tool ladder

Manual tools upgrade by Act. Each new tool makes manual play faster in that Act.

| Tool | Unlocked | Role |
|---|---|---|
| Tongs | Act 1 (start) | Pick up single items |
| Broom | Acts 1–2 | Sweep |
| Putty knife | Acts 1–2 | Scrape |
| Mallet | Act 3 | Heavy hits with hit-stop |
| Stamp | Act 4 | Stamp runs and combos |
| Magnet | Act 5 | Pull metal across the screen |
| Physics crane | Act 5 | Clears a whole room in seconds (the "heavy physics" tool from the brief) |
| Wrecking ball | Act 8 | Clears a megastructure site |

### 8.3 Anomaly jackpots

- **Spawn:** every 90–180 seconds of active play, drawn from the seeded RNG. Anomalies never spawn while the game is closed (§15).
- **Visible:** 12 seconds. The crate fades out when the time runs out.
- **Payout:** a multiple of current total $/s, drawn once at spawn from this table: ×3 (60%), ×10 (30%), ×50 (9%), ×250 (1%). A Sorter bot raises the ×250 chance by 5% of its value.
- **Claim:** click or tap the crate, or press `X` to claim the oldest active anomaly. A claim is single-use. Expired anomalies are removed without payout.
- **NG+:** the ×250 chance becomes 3% (§8.5).

### 8.4 Market bubble and Liquidate (Act 7 onward)

A state machine. Phase changes are the only place the market changes shape.

| Phase | Condition | Index growth per second | Label shown |
|---|---|---|---|
| `accumulate` | `index < 0.35 × peakTarget` | 0.02 | "Quiet" |
| `hype` | `0.35 × peakTarget ≤ index < 0.8 × peakTarget` | 0.05 | "Hype" |
| `peak` | `0.8 × peakTarget ≤ index < peakTarget`, or 45 seconds in this phase | 0.01 | "Peak" (flickers) |
| `crash` | `index ≥ peakTarget`, or the 45-second limit above is reached | −1.0 (one-shot) | "Crash" |
| `cooldown` | 10 seconds after a crash or liquidation | 0 | "Reset" |

- `index` starts at 1.0. `peakTarget` is drawn from the seeded RNG each cycle, uniformly from `[2.5, 4.0]` (`[3.5, 6.0]` in NG+).
- **Market factor M** on Act 7 floors is `index`.
- **Position:** the Act 7 income accrued while `index > 1`. It is held until the player liquidates or the market crashes.
- **Liquidate** (`L`, or `liquidateMarket`): converts the position into cash at the current index, grants Equity (§8.5), and starts `cooldown`.
- **Crash:** removes 25% of the position and sets the position to 0. The cash balance never falls below `lastLiquidatedValue`, so a crash cannot undo earlier liquidations.
- **Offline:** the market is frozen. It does not grow, crash or pay out (§15).
- **Bot sim policy:** liquidate when `index ≥ 0.9 × expectedPeak` (§16).

### 8.5 Equity, Legacy tools and NG+

**Equity** is the prestige currency. Each liquidation grants:

```
equityGained = floor( sqrt( liquidatedValue / EQUITY_BASE ) ),   EQUITY_BASE = 1e12
```

So 10¹² liquidated gives 1 Equity, 10¹⁵ gives 31, and 10¹⁸ gives 1000.

**Legacy tools** are bought with Equity and persist through NG+. Each has five ranks. Rank `r` costs `3 × 2^(r − 1)` Equity (3, 6, 12, 24, 48), for 93 Equity per tool at full rank.

| Legacy tool | Effect per rank |
|---|---|
| Golden Tongs | +4% manual payout |
| Ledger Accord | +0.05 to the ledger dividend multiplier (×2 becomes ×2.25 at rank 5) |
| Steady Hands | +0.02 to manual `quality` |
| Long Streak | +0.1 to the streak cap (2.0 becomes 2.5) |
| Hype Reservoir | +0.2 to the Hype cap |
| Bubble Sense | −2% to the crash loss (25% becomes 15% at rank 5) |
| Feeder Discount | −4% to bot costs |
| Offline Heart | +30 minutes to the offline cap |

**NG+ matrix:**

| Persists through NG+ | Resets on NG+ |
|---|---|
| Legacy tools and their ranks | Coins, floors owned, bots, Act progress |
| Total Equity (spent and unspent) | Market state, anomalies, meters |
| Constellation points and nodes | Current save's industries and resources |
| Achievements (global, §14) | `currentAct` (back to Act 1) |
| Smuggled Tools (bought with Equity in NG+) | |

**NG+ modifiers:**
- Acts 1–2 floor `baseCost × 0.5`.
- Market `peakTarget` draws from `[3.5, 6.0]`.
- The ×250 anomaly chance is 3%.
- **Smuggled Tools** (bought with Equity, NG+ only): **Pocket Crane** claims the first two anomalies in each cycle automatically. **Cosmic Tongs** let manual actions reach any unlocked floor. **Singularity Pebble** doubles the retro-edge multiplier of one Act 6+ upgrade.

### 8.6 Upgrade constellation

- **60 nodes, 6 per Act.** Each Act's nodes are: 3 rate or manual nodes, 1 bot node, 1 cross-Act node (from Act 6), and 1 choice node that holds two options.
- **Node types:** rate (+0.05 to A for that Act's floors), manual (+0.05 to `quality` for that Act's manual actions), bot (+10% to Feeder/Sorter effects for that Act), cross-Act (adds a retro edge for that Act).
- **Costs:** 1, 2 or 3 constellation points (CP). Earn 1 CP per automated floor and 5 CP per cleared Act. Clearing all Acts earns 100 CP, enough for the whole constellation with a few left over.
- **Tab** opens the constellation as an overlay. It does **not** pause the tick. While it is open, floor input is disabled until the overlay closes.

### 8.7 Act 3–5 state machines

**Alloy Heat Band (Act 3, floors 11–15):**
- Heat `h ∈ [0, 100]`. Holding Space or the pointer raises `h` at 35 per second. Releasing lowers it at 20 per second.
- The green band is `[c − w/2, c + w/2]`. Its centre `c` drifts ±8 on a 2-second seeded wobble.
- Band width `w` by floor: 40 (floor 11), 30 (12), 24 (13), 18 (14), 12 (15).
- **Purity** gains 0.1 per second while `h` is inside the band, up to 1.0 per run. Purity adds up to +0.5 to A.
- **Overheat:** reaching `h = 100` locks the floor for 3 seconds and cuts the current run's value by 25%.
- The run's `quality` is the fraction of its time spent inside the band.
- Band rules are shown with a pattern as well as colour (§12).

**Hype Ticker (Act 4):**
- Hype `H ∈ [0, HYPE_CAP]`, with `HYPE_CAP = 3.0` (raised by Hype Reservoir).
- Each manual action adds 0.4. Each completed order adds 1.2.
- Decay is proportional: `H` falls by 10% per second after 2 seconds with no action. It is set to 0 below 0.02.
- Hype adds `H` to A, so the displayed multiplier is `×(1 + H)`, capped at ×4 in total.

**Power Grid (Act 5):**
- Each owned Act 5 floor demands 1 unit: `D = owned Act 5 floors`.
- Each generator (Diesel Generator Farms, floor 24) supplies 2.5 units. Up to 3 generators.
- `s = max(0.25, min(1, S / D))`, where `S` is the total generator supply.
- Below `s = 1`, the grid shows amber. Below `s = 0.5`, the bar pulses. No state ever stops a floor completely.

**Freight (Act 5, floor 25):** each route multiplies M by 1.25 for every unlocked floor. Up to 3 routes.

### 8.8 Act 10: gravity-well compression

- **Trigger:** after Industry 49 (Timeline Patent Licensing) is automated.
- **Compression:** the player compresses each cleared Act (1–9) into the singularity, one at a time. Compressing Act `n` gives `10 × n` Mass and turns that Act's floors into sinks. A sink pays Mass instead of coins at `floorIncome / 1e20` Mass per second.
- **Currency switch:** after the first compression, the ribbon shows **Mass/s** for Acts 6–10 and **$/s** for compressed Acts. Industries 46–49 are priced in Mass.
- **Universal Liquidation (Industry 50):** available when all 49 floors are automated, all nine Acts are compressed, and `Mass ≥ 450`. `triggerUniversalLiquidation` starts the 4-second compression animation (§10.3).
- **Win condition:** Universal Liquidation completes. This is the only win condition.
- **End state:** a "Credits" screen shows the run's totals, awards 1000 Equity, and offers NG+. Nothing is lost. Choosing NG+ runs the §8.5 reset.
- **What changes in state:** `currency` switches from coins to Mass for Act 10, and `compressedActs` records each compression. Nothing else changes shape.

## 9. Screens and UI

### 9.1 Shell

- **Act Rail (left edge, collapsible):** compact icons I–X, each with a radial progress ring. Locked Acts are frosted silhouettes so the climb stays visible.
- **Supply Chain Ribbon (top right):** live `$/sec` for each unlocked Act, plus the feeding arrows from §8.1.
- **Tab constellation:** holding `Tab` shows the upgrade constellation for the current Act.
- **Top bar:** platform logo, icon nav (Home, Games, Settings, Achievements), profile chip.

### 9.2 Play page: "The Shaft"

The play page is not a centred title over a background, and it is not a Zuno standard hero. It is a vertical shaft you start at the bottom of and look up through. Four things make it different: the hero is an animated logo, the Play control is a lever, the Acts form a staircase, and the background is the game's map.

Reading order, top to bottom on desktop:

1. **Top bar** (unchanged): logo, icon nav, profile chip and quick switcher.
2. **Floating `← Back` pill** (unchanged), top left.
3. **The shaft** (background, see below).
4. **Animated logo** (replaces the text title in item 5 of the brief): the `UPCYCLE` mark, centre stage.
5. **Metadata pills:** `One screen` · `1` · `20–30+ hours` (locked, §19), under the logo.
6. **Two-line pitch:** *"Start with a bent penny in a rainy alley and climb 50 industries across 10 Acts to the edge of space. Automate every floor, ride the market bubbles, and liquidate the entire universe."* (Corrected from the brief, which said "10 industries".)
7. **Lever and secondary link:** the solid `▶ Play` is a lever on the right edge of the logo's baseline (see below). The dark outlined `Acts & Roadmap` sits left, under the pitch, and previews the 10-Act climb with no spoilers.
8. **Save note** (micro-copy under the lever): `Play opens your three save slots. Autosaves stay in this browser; export any save to .json anytime.`
9. **Scroll cue:** centred `How to play ⌄` at the bottom edge. The chevron moves down like a belt, not a bounce.
10. **Section heading:** `HOW UPCYCLE WORKS`, with the caption *"Automate 50 industries across 10 Acts. Each cleared floor keeps printing while you climb."*
11. **Staircase of cards:** the five cards step up a staircase, not a grid. Card 1 sits lowest on the left and card 5 highest on the right, joined by a dotted conveyor line behind them.
    - **1 SCAVENGE:** Start manual in every Act with tongs, mallets, stamps and magnets. Heavy physics tools clear whole rooms later.
    - **2 ESCALATE:** Unlock five industries per Act across ten tiers, from soda cans and rubber ducks to Dyson mirrors and Hawking arbitrage.
    - **3 AUTOMATE:** Link helper bots with one click to haul piles and feed hoppers. Every cleared Act becomes a permanent passive engine.
    - **4 LIQUIDATE:** Ride rare anomaly jackpots, alloy heat bands and market bubbles. Time your cash-out before the market buries your office.
    - **5 SAVES & NG+:** Three browser save slots with `.json` export. Finishing Industry 50 unlocks Smuggled Tool NG+.
12. **Bottom CTA:** standalone `▶ Play UPCYCLE` pill, centred at the end of the page.

#### The hero logo

The logo is one inline SVG. Each letter is a salvage object, drawn in code, and each letter moves on its own spring:

| Letter | Built from | What it does in the loop |
|---|---|---|
| **U** | A bent copper pipe | Holds the penny (see signature beat) |
| **P** | A paint-can lid with a handle | Spins once when it lands |
| **C** | A cog | Turns, and drives the chasing arrow |
| **Y** | A magnet-crane claw | Emits the magnetic pulse that pulls letters in |
| **C** | A crushed can | Compresses, then rebounds |
| **L** | A steel girder | Slams down with a short hit-stop |
| **E** | A stack of coins | Grows and shrinks with a bob |

**Intro (14-second loop, plays once per visit; any key or click skips it):**

1. **0–2.5 s, scrap rain:** each letter falls from above on its own damped spring. They overshoot, settle, and arrive out of order.
2. **2.5–4 s, magnet snap:** a pulse ring leaves the Y. Letters in reach slide to their slots along curved paths, not straight lines, then lock with a squash-and-stretch.
3. **4–6 s, machines run:** the cog turns and the crushed can compresses and rebounds. The P's lid spins once.
4. **6–9 s, recycle loop:** a chasing arrow traces a loop around the wordmark like a conveyor belt. Sparks fly off each letter it passes.
5. **9–14 s, idle life:** each letter breathes on its own phase. Letters lean toward the cursor on a spring (up to 6 px). The E's coin stack bobs.

**Glint:** a specular highlight travels along each letter's outline, computed from its path. It is not a flat sweep across the box.

**Signature beat:** the bent penny from the pitch flips in 3D and drops into the gap inside the U, then rings once. It is the game's mascot. After the intro, the penny sits in the U and can be clicked for a clink sound and a short spark. It does nothing else.

**Interaction:**
- Hover pulls nearby letters toward the cursor.
- Click or tap a letter and it pops out with hit-stop, tumbles, and re-seats on a second spring.
- Focus the logo and press Enter to replay the intro.

**Reduced motion:** shows the final locked frame. The cog and arrow stop, and the glint is off.

**Performance:** one `requestAnimationFrame` loop, paused when the logo is off-screen. No new dependencies. Sparks are drawn on the backdrop canvas.

#### The lever (Play)

- A chunky lever on the right edge of the logo's baseline. The handle is labelled `▶ Play`.
- Click or drag down. It swings through about 60°, a gear clunks, and the page drops through the shaft into the Act 1 alley over 0.8 s. Then the game opens.
- Hover lifts the handle. Keyboard: `Space` or `Enter` when focused.
- The handle's colour shifts with the current Act's warmth, as in the brief.
- On phones (under 640 px), the lever becomes a full-width handle at the bottom of the hero.

#### The shaft (background)

**Idea:** the viewer stands at the bottom of a mine shaft and looks up. Act 1 is the floor (the alley). Every scroll step climbs through the ten Act bands, and the palette changes as you pass each one. The shaft is the Act Rail from §9.1, made into scenery.

**At first open (the bottom 40% of the screen):**
- Wet alley ground reflecting a warm streetlamp. Gradient `#3A2A1C` to `#1A130D`.
- Silhouettes of cans and crates at three depths.
- Rain in three layers: slanted fast streaks near the viewer, thin mid-speed lines, and far drizzle dots.

**Above the logo:**
- A dusk slate gradient, `#131824` to `#0D111A`, with no stars.
- A single thin vertical light beam rises from the streetlamp toward the top of the screen. It is the only hint of Act 10 on the first screen.
- Ten faint rings run up the left edge, marked I–X. The current Act's ring glows.

**Depth and motion:**
- The cursor moves each layer at a different rate: far 0.02, mid 0.05, near 0.12 of the cursor offset. The logo moves 0.03, so it floats above the scene.
- Scrolling shifts the palette through the Act colours from §5: amber, ochre, rust, foundry, cyan, indigo, mahogany, crimson, ultraviolet, then void black with gold.
- Hovering an Acts item cross-fades the alley silhouette to that Act's.

**Budget and contrast:**
- At most three particle systems visible at once. Rain is capped at 120 streaks on desktop and 40 on phones.
- **Logo contrast (zones):** the warm alley gradient is allowed only in the lowest 40% of the viewport. Behind the logo sits a dark scrim: a radial gradient of `#0D111A` at 85% opacity, centred on the logo, radius 1.4× the logo width. Logo text holds at least 4.5:1 contrast against the scrim.
- Behind the logo the background never goes lighter than `#1A1F2C`, so the scrim and the rule agree.
- The logo has a 2 px ink outline (`#0D111A`) and a soft shadow.
- Low Motion removes parallax and reduces rain to the far layer only.

### 9.3 Active play screen (single-floor focus)

**Rule:** one active floor viewport at a time. Every other unlocked floor is a collapsed ledger row. This keeps 50 floors and six systems readable on a 390 px phone (§17, Phase 1 gate).

**Desktop (1024 px and up):**

```
+-------------------------------------------------------------------------+
| top bar                                                                 |
+------+----------------------------------------------+-------------------+
| ACT  |  ACTIVE FLOOR VIEWPORT (minigame, 16:9)      |  SUPPLY RIBBON    |
| RAIL |                                              |  $/s per Act      |
| I–X  |                                              |  feeding arrows   |
|      +----------------------------------------------+-------------------+
|      |  SYSTEM PANEL (Heat / Hype / Power / Market / Anomalies)         |
|      +----------------------------------------------+-------------------+
|      |  NEXT GOAL line                              |  FLOOR LEDGER     |
+------+----------------------------------------------+-------------------+
```

**Phone (390 px):**
- The top bar stays. The ribbon collapses to one line: `$/s · next goal`.
- The viewport is full width. The system panel becomes an accordion below it.
- The Act Rail becomes a horizontal strip of ten chips at the bottom, scrollable.
- The floor ledger is a drawer, opened from the next-goal line.

**Floor card (the active floor):** owned count, next cost in the current buy mode, income per second, a progress ring for the current streak, a bot badge for each assigned bot, and the unlock requirement if locked ("Clear Act 2 to unlock").

**Collapsed ledger row (every other floor):** name, owned count, $/s, and bot badges. One line each. Tapping a row makes it the active floor.

**Next goal line (micro-milestone ladder):** replaces the old "next goal" promise. The engine keeps an ordered ladder of micro-milestones and shows the first unfinished one. Each rung is one of: next floor unlock, next bot slot, next trophy, next affordable constellation node, next megastructure segment, or a generic upgrade. The ladder is built so no gap between rungs is longer than 15 minutes of play. The bot sim measures this (§16, `[AUTO]`).

**Focus and input:** keyboard map in Appendix B. Switching floor moves focus to the floor card heading. Closing an overlay returns focus to whatever opened it.

**Screen readers:** the counters are `aria-live="off"`. A polite region announces Act changes, milestones, market phase changes, anomaly spawns, and Universal Liquidation. `R` reads the current $/s and the next goal (§12).

## 10. Animation and background

### 10.1 Background engine

- One layered Canvas backdrop, driven by two values: `currentAct` (1–10) and `actionHeat` (0.0–1.0). `actionHeat` rises on clicks, combos and unlocks and decays over about 2 seconds.
- **Acts 1–2 (cozy):** slow rain or dust, warm flickering streetlamp glow, parallax silhouette drift.
- **Acts 3–5 (industrial):** rising ember sparks, faint gear and conveyor silhouettes, a furnace heat haze along the bottom edge. Drift speed scales with `$/sec`.
- **Acts 6–7 (digital and financial):** faint data-stream columns, diagonal light beams, gold ticker ribbons that surge up on a combo or buyout.
- **Acts 8–10 (cosmic):** multi-layer starfield, orbital rings, a gravitational-lensing wave on unlock or high `actionHeat`. Act 10 adds a shimmering prism gradient.
- **Performance:** the target is 60 fps on a mid-range laptop at Industry 50. Particle caps are set per layer:

| Layer | Desktop cap | Phone cap | Low Motion |
|---|---|---|---|
| Rain streaks | 120 | 40 | 30 (far layer only) |
| Embers (Acts 3–5) | 60 | 20 | 0 |
| Sparks (logo, interactions) | 80 | 30 | 10 |
| Data-stream columns (Acts 6–7) | 12 | 6 | 4 |
| Orbital debris (Acts 8–9) | 40 | 16 | 8 |
| Act 10 lensing waves (concurrent) | 2 | 1 | 0 |

Total particles drawn per frame: at most 400 on desktop and 150 on phones.

### 10.2 Act transitions

- Moving to a new Act: a camera depth push plus a colour-wash wipe over 0.8 s. The old Act shrinks into a glowing ledger node on the Supply Chain Ribbon while the new palette fades in.
- Acts 1–3: a mechanical shutter slide. Acts 4–7: conveyor and ticker sweeps. Acts 8–10: shockwave rings and chromatic flash edges.

### 10.3 Unlock animations (escalating by industry)

- **Tier 1 (industries 1–10):** card pop, dust puff, one metallic stamp sound.
- **Tier 2 (11–25):** hydraulic slam, sparks and steam, a rising progress beam, a pitch-rising chime.
- **Tier 3 (26–40):** a brief micro hit-stop, a ripple across adjacent cards, a glowing circuit trace that fires toward the Act header.
- **Tier 4 (41–50):** full-screen vignette dim, pulsing orbital ring burst, gold leaf and debris shower, a bass drop.
- **Industry 50 (Universal Liquidation):** a bespoke 4-second compression animation. The screen collapses into one glowing Pure Equity cube.

### 10.4 Milestone visuals

- Each 5th industry pins a visual trophy to the backdrop. Each 10th unlocks a major automation tier with a larger animation.

---

## 11. Audio

- **Music:** the finished track is already made. Place it at `public/music/UPCYCLE.mp3` and wire it through `src/lib/audio.ts` like the other games. Until the file exists, the game is silent. Placement spec: [`docs/music-prompts/upcycle.md`](../music-prompts/upcycle.md).
- **Sound effects:** coin clinks and mechanical clicks (Acts 1–2), hydraulic and furnace sounds (Acts 3–5), digital blips (Acts 6–7), orbital hums and a bass drop (Acts 8–10). Each tier from §10.3 has its own stamp sound.
- **Mix:** SFX sit above music. Bubble crashes and Universal Liquidation duck the music for their length.
- **Reduced audio:** a master volume and a separate SFX toggle in Settings.

---

## 12. Accessibility and settings

- Use the Zuno settings already in place: `data-motion`, `data-contrast`, `data-cvd` and `zuno.a11y.text` (see `docs/kithward/start.md` §3). Global, not per save slot (§14).
- `Low Motion / Reduced Effects`: caps particles at the Low Motion column of §10.1, removes shake and chromatic flashes, and keeps every piece of information.
- Every number has a text equivalent for screen readers, for example "1.2 billion dollars per second".
- **Live regions:** counters are `aria-live="off"`, because a 10 Hz counter would make a screen reader unusable. Only milestones, Act changes, market phase shifts, anomaly spawns and Universal Liquidation are announced, in a polite region.
- **Keyboard:** every minigame has a keyboard control (Appendix B). Tools and floors each have keys.
- **Timing assist modes** (timing_band and hold_in_zone archetypes): (1) wider sweet spot, ×1.5 band width; (2) slower meter, heat and drift at 50% speed; (3) hold-to-auto-hit, which keeps the meter in the band while Space is held. Assist modes cost nothing and do not change payouts unless the player chooses them, in which case `quality` is capped at 0.8.
- **Colour is never the only signal.** Heat bands have hatch patterns. Market phases have labels. Power has text ("Brownout 60%").
- Tap targets are at least 44 px on phones. Layout is checked at 390 px (Zuno rule).

## 13. Architecture

Mirrors Tidewater's split: content tables, a pure engine, a save module, a validator, and thin React shells.

| File | Role |
|---|---|
| `upData.ts` | Static tables: 10 Acts, 50 industries, 8 tools, bots, anomaly table, resource registry, feedback edges, micro-milestone ladder. Ids are permanent. |
| `upRng.ts` | Mulberry32 (Appendix A). The only source of randomness. |
| `upCommands.ts` | The `UpCommand` and `UpEvent` unions (Appendix A). |
| `upEngine.ts` | Pure `step(save, commands, dtTicks)`. Tick order in §8.0. |
| `upEconomy.ts` | Generator, stacking, buy modes, manual payout (§7). Pure. |
| `upMarket.ts` | The §8.4 state machine. Pure. |
| `upSave.ts` | Slots, migration, export/import. Mirrors `tidewater/twSave.ts`. |
| `upValidate.ts` | `validateUpSave` and the §14 repair policy. Hand-written, no new dependencies. |
| `upArt.ts` | The only place pictures are drawn: industries, tools, bots, Act icons, logo letters. |
| `UpcyclePlay.tsx` | The landing page and shell (§9.2). |
| `UpcycleFloor.tsx` | The active floor viewport and its minigame, rendered at 60 fps (§13 engine rules). |
| `UpcycleHud.tsx` | Act Rail, Supply Ribbon, system panel, ledger, next-goal line. |
| `UpcycleScene.tsx` | The single `requestAnimationFrame` loop: backdrop canvas, logo sparks, floor effects. |
| `upcycle.css` | Styles. Accent palettes come from CSS variables set per Act. |
| `src/game-files/schema/upcycle.ts` | Import validation. It wraps `validateUpSave` and never executes file content. |
| `tests/upcycle*.test.ts` | Contracts, economy, market, bot sim, save round-trip and repair, number formatting. |

**Engine rules**

- **Two clocks.** Economic settlement runs at a fixed 10 Hz tick, the pure `step` function. The view layer runs at 60 fps. Minigames judge input timing and draw hit-stop, particles and feedback immediately in the view layer.
- **Commands are queued, not applied.** A minigame's result becomes a `manualAction` command with the tick it was made on. The next 10 Hz tick applies it. This gives snappy feedback without moving economic state off the engine.
- **Pure engine.** `step` takes time and randomness as arguments. It never reads `Date.now()` or `Math.random()`.
- **One RAF loop.** `UpcycleScene.tsx` owns the only RAF loop for the page: backdrop, logo, sparks and floor effects. The logo pauses when off-screen.
- **Registration.** Add the `GameEngine` entry in `src/games/registry.ts` with `gameType: "upcycle"`, `players: "solo"`, `artwork: null`, `hasBuilder: false`. Add `upcycle` to `SoundTheme` and `TRACKS` in `src/lib/audio.ts`. Map the screens in `src/app/App.tsx`. Do not modify other games' files. Excerpts are in Appendix D.

## 14. Save and export

**Slots and scoping**
- Three save slots, mirroring `tidewater/twSave.ts`: IndexedDB first, then a localStorage fallback under `zuno.upcycle.slot{1..3}`.
- **Per slot:** the whole `UpSave` (§Appendix A).
- **Global, per browser:** audio volume and mute, `data-motion`, `data-contrast`, `data-cvd`, text size, Low Motion. Stored under `zuno.upcycle.settings` and the `zuno.a11y.*` keys already in use.
- **Global, per browser:** achievements, stored under `zuno.upcycle.achievements`. They are not in any save file and do not travel with exports. Decision: achievements are cosmetic, and tying them to one slot would make them easy to lose.

**Import and collisions**
- Import validates the file first (§ repair policy below). Nothing is written until it passes.
- If a slot is free, the import goes there and the slot name is shown.
- If all three slots are full, a slot picker opens. Each slot shows its summary (Act, time played). Each overwrite is a button labelled "Overwrite slot 2 (Act 6, 4 h 12 m)". Cancel is the default focus. Nothing is overwritten without an explicit choice.

**Autosave cadence (replaces "after every change")**
- A discrete player action (buy, automate, liquidate, claim, assign bot, buy node) saves after a 300 ms debounce.
- Passive ticks save every 7 seconds if anything changed.
- `visibilitychange` and `pagehide` trigger a best-effort flush.
- A failed write shows a toast and keeps the in-memory state. The game never silently drops progress.

**Versioning**
- Bump `UPCYCLE_SAVE_VERSION` when the shape changes. Add a step in `migrateSave`. Add a test that loads the previous format. Never remove an id. Retired ids go in a `retiredIds` map (see repair policy).
- Save format 1 is the first release.

**Repair policy (`validateUpSave`, hand-written, pure, returns `{ ok, save, warnings }` or `{ ok: false, errors }`)**

| Case | Action |
|---|---|
| Not an object, or no `saveVersion` | Reject. Slot shows "damaged" with Export raw and Delete. |
| `saveVersion` newer than supported | Reject with a message to update the game. |
| Retired industry, tool or node id | Map through `retiredIds` if there is a replacement. Otherwise drop it and warn. |
| Unknown id | Drop it and warn. |
| `NaN`, `Infinity` or non-numeric value | Replace with the field's default and warn. |
| Negative currency, owned, or count | Clamp to 0 and warn. |
| Value above `Number.MAX_VALUE` | Clamp and warn. |
| Non-integer count | Floor it and warn. |
| `owned > 0` but not unlocked | Set unlocked and warn. |
| `automated` without a Haul bot | Clear `automated` and warn. |
| `clearedActs` not a subset of `unlockedActs` | Remove the extra entries and warn. |
| `currentAct` not unlocked | Set it to the highest unlocked Act and warn. |
| `rngState` missing or invalid | Reseed from `createdAt` and warn. |

A repaired save loads. A rejected one is never half-written. Every repair is listed in the warnings the player can see.

## 15. Offline progress

- **Coarse step:** 60 seconds, so 8 hours is at most 480 steps. Each step runs the same `step` function with `dtTicks = 600`.
- **Cap:** `offlineCap = 8 h + 30 min × OfflineHeartRanks`, and the rate is 50% of the online rate for Haul-bot and passive income.
- **Delta:** `delta = clamp(now − lastSavedAt, 0, offlineCap)`. If the clock has moved backwards (`now < lastSavedAt`), delta is 0, `lastSavedAt` is set to `now`, and a warning is logged. Clock skew never adds time.
- **Non-linear systems, offline:**

| System | Offline behaviour |
|---|---|
| Market (Act 7) | Frozen. No growth, crash or liquidation. |
| Hype (Act 4) | Decays to 0. No benefit offline. |
| Heat band (Act 3) | Manual only. Purity resets to 0. |
| Power grid (Act 5) | Bot income runs at the steady-state satisfaction `s` for the window. No brownout events. |
| Anomalies | None spawn. Existing ones are removed without payout. |
| Constellation, Legacy | Unchanged. |

- **Return card:** shows total earned, time away (after the cap), and the **best floor**, defined as the floor with the highest offline earnings. Ties go to the lower Act number. Earnings are applied on return, and the card shows them, so nothing is claimed silently.

## 16. Testing and QA

Each gate in §17 is tagged. `[AUTO]` checks run in CI or the CLI. `[HUMAN]` checks need a person.

**`[AUTO]` suite**
- **Contract tests:** every `UpCommand` and `UpEvent` variant round-trips through `step`. Unknown command types are rejected, not ignored.
- **Content integrity:** 50 unique ids, each industry has an archetype from Appendix B, one unlock tier, one minigame key. Industry 50 is the special `triggerUniversalLiquidation` case.
- **Economy generator (§7.1):** the monotonicity and bounds rules.
- **Bulk-buy:** the closed forms in §7.3 agree with iterative buying for `n` up to 100 and `o` up to 200.
- **Number formatting:** every suffix (§7.6), including the boundaries 999, 1000, 10²¹, 10²³, 10²⁶ and `Number.MAX_VALUE`.
- **Save round-trip and repair:** every row of the §14 repair table has a test. Export, import and migrate each previous format.
- **Determinism:** the same seed and command list give the same save, bit for bit, within one JS runtime. Across Node and browser, floats are compared with a relative tolerance of `1e-9`. Strict equality is used only inside one runtime.
- **Micro-milestone gap:** no gap longer than 15 minutes of simulated play (§9.3).
- **Frame budget:** engine ticks per millisecond at Industry 50 on the test runner, as a proxy for the 60 fps target. The real measurement is a `[HUMAN]` profile on a throttled laptop.
- **Bot sim pacing:** the §5 bands, on five fixed seeds (below).

**Bot sim decision policy** (deterministic, so pacing results mean something)
- **Buy:** the unlocked floor with the lowest payback time (`nextCost / marginalRate`). Use `×10` when affordable.
- **Automation:** assign a Haul bot as soon as it is affordable.
- **Manual play:** 0.75 actions per second at `quality = 0.6`, on the frontier floor (the first non-automated floor of the highest unlocked Act).
- **Heat band:** holds the band at `quality = 0.6`.
- **Hype:** one manual action per 1.5 seconds.
- **Anomalies:** claimed immediately.
- **Constellation:** the first affordable node in listed order.
- **Liquidation:** when `index ≥ 0.9 × expectedPeak`.
- **Seeds:** five fixed seeds. Report the median and the 90th percentile of time-to-each-Act.

**`[HUMAN]` checks**
- Feel: the cast, strike, hit-stop and pop moments land as intended.
- Readability at a glance: heat band, power grid, market peak and crash.
- The 390 px phone layout.
- A screen reader pass on the active play screen.
- Clip-ready moments: the overflowing duck pile, the furnace burst, the bubble crash, the finale cube.

## 17. Roadmap

Each phase has a gate. Gates are tagged `[AUTO]` or `[HUMAN]` (§16). No phase starts until the previous gate passes.

### Phase 0 — Contracts and engine (no UI)
- Data tables: 50 industries, **8 tools** (Tongs, Broom, Putty Knife, Mallet, Stamp, Magnet, Physics Crane, Wrecking Ball), bot types, resource registry, feedback edges, micro-milestone ladder. Ids fixed.
- `upRng`, `upCommands`, `upEngine`, `upEconomy`, `upMarket`, `upValidate`, `upSave`.
- Bot sim (§16).
- **Gate `[AUTO]`:** contract, economy, bulk-buy, number-format and repair tests pass. The bot sim completes Act 1 → 10 on all five seeds, and pacing is reported against §5.

### Phase 1 — Vertical slice (Acts 1–2)
- Landing page (§9.2), shell, Act Rail, Supply Ribbon, Act 1–2 backdrop, music wired (`public/music/UPCYCLE.mp3`).
- Industries 1–10 with their minigames and tier-1 animations.
- Active play screen (§9.3), phone and desktop.
- **Gate `[AUTO]`:** 390 px and 1440 px snapshot tests. Reduced-motion snapshot of the logo.
- **Gate `[HUMAN]`:** three playtesters reach Act 3 without help, and each says what they were doing when they stopped.

### Phase 2 — Industrial (Acts 3–5)
- Heat band (§8.7), Hype Ticker, power grid, freight, the physics crane and magnet.
- Tier-2 animations. Bots and the first major automation tier.
- **Gate `[AUTO]`:** pacing within the §5 bands for Acts 1–5.
- **Gate `[HUMAN]`:** the heat band and power grid read at a glance.

### Phase 3 — Markets (Acts 6–7)
- Cross-Act retro edges and the Algorithm upgrade (§8 rule shift 6), market state machine (§8.4), Liquidate, Equity, Legacy tools.
- Tier-3 animations and the Act 6–7 backdrop.
- **Gate `[AUTO]`:** the market cycle simulates correctly for 100 cycles. Equity is earned on every simulated cycle above the threshold.
- **Gate `[HUMAN]`:** a peak and a crash are each readable in under 3 seconds.

### Phase 4 — Cosmos (Acts 8–10)
- Staged megastructures, the wrecking ball, Act 9 starfield and rings, Act 10 compression (§8.8).
- Universal Liquidation finale and its 4-second animation. Smuggled Tool NG+ (§8.5).
- **Gate `[AUTO]`:** the finale frame budget holds in the test runner. The Act 10 compression sequence completes in the bot sim.
- **Gate `[HUMAN]`:** the finale feels like an ending.

### Phase 5 — Balance, polish, achievements
- Simulation tuning, 60 achievements (global, §14), accessibility pass, Low Motion pass, sound mix.
- **Gate `[AUTO]`:** all tests pass. Achievement count is 60. Pacing matches §5 on all five seeds.
- **Gate `[HUMAN]`:** a full playtest of the 20–30 hour path with at least three testers, and no open blocker bugs.

### Phase 6 — Full Polish
**Brief (as written by the owner):**

> When you’re done, make sure the gameplay includes new features, such as QTEs on certain floors. Use the keys and mouse to control the floors, and make each floor incremental so you progress manually. You can get upgrades to improve your performance, then unlock automation at a certain point. However, you’ll need to adjust it each time because harder floors raise the ceiling. There’s no max level, but the ceiling gets higher with each one.
>
> Run through the game, its gameplay, and the UI. Make them better and more unique. Don’t borrow too much from the original Zuno home; make the design truly original.
>
> Espcially the animation of the PLAY button and the background!

**Breakdown:**

**Gameplay**
- **QTEs on certain floors.** Quick-time events interrupt a floor's minigame at key moments (a furnace burst, a press jam, a market spike, a tether snap). Each QTE is a short prompt using the keys and the mouse together, for example: hold Space while dragging a valve, then click the marked point. Success pays a burst and raises quality; failure costs a little time, never progress. Which floors get QTEs, and their prompts, live in `upData.ts` as rows.
- **Keyboard and mouse control on every floor.** Each floor's controls use both inputs where it helps, so playing by hand feels like operating machinery, not clicking a button.
- **Manual progression per floor.** Each floor has its own incremental level, earned only by playing it by hand. Levels have no maximum.
- **Performance upgrades.** Manual play earns floor upgrades that make you better at that floor: wider timing windows, slower drift, bigger payouts, longer streaks.
- **Automation unlocks at a level threshold.** A floor's Haul bot unlocks only once the floor reaches a set manual level, not just one unit owned.
- **A rising ceiling.** Automation runs up to the floor's current ceiling. Harder floors and higher levels raise the ceiling, so an automated floor needs adjusting again: you return, play by hand to raise its level, and re-tune its bots. There is no max level; each level's ceiling is higher than the last.

**Design pass**
- Play the whole game from the alley to Universal Liquidation and review the gameplay and UI at every step. Make it better and more unique.
- Do not borrow from the Zuno home screen. Give UPCYCLE its own visual language: panels, type, buttons and motion that belong to its salvage-to-cosmos world.
- **The PLAY button animation and the backgrounds get the most attention.** The lever and the page drop should feel physical and bespoke; every Act backdrop should be its own scene, not a tinted variant of the last.

**Decided and implemented (Phase 6):**
- Floor level and XP come only from manual actions: XP per action = 1 + quality, +4 on a QTE success, 0 on a QTE failure. `xpNeed(L) = ceil(8 × 1.22^L)`. No maximum level.
- `ceiling(L) = round(12 × 1.25^L)` units. A manual floor runs `min(owned, ceiling(level))`; an automated floor runs `min(owned, tunedCeiling)`. Units above that sit idle.
- §7.4 changes: a Haul bot needs floor level `AUTO_LEVEL = 3` (not just one unit owned), and it is tuned to the floor's ceiling when assigned. `retuneFloor` raises the tuned ceiling to the current one after a level up (free).
- One upgrade point per level: Precision (+0.03 quality, windows ×1.1 per rank up to ×2), Yield (+10% manual and Haul pay), Drive (+0.05 to A). No caps.
- QTE success pays ×3 the action; failure pays nothing and costs only time. QTE floors are rows in `QTE_FLOORS`.
- Save format 2 adds `level`, `xp`, `tunedCeiling` and `upgrades` per floor. Format-1 saves migrate with enough levels that nothing they own goes idle.

**Decisions this needed (plan edits first, per §19):** the Haul-bot rule in §7.4 (owned ≥ 1) becomes a manual-level threshold; floor levels and ceilings need fields in `UpSave` (a save-format bump with a migration step, §14); the bot sim (§16) needs a policy for manual levelling and re-tuning, and pacing must be re-checked against §5.
- **Gate `[AUTO]`:** all tests pass, the save migrates from format 1, pacing still matches §5 on all five seeds, and the micro-milestone gap stays under 15 minutes.
- **Gate `[HUMAN]`:** testers say manual play still matters in Act 10, the QTEs read at a glance, and the game no longer looks like the Zuno home screen.


Every update must pass all `[AUTO]` gates, the art checklist in `ART_STYLE.md` (once written), and the 390 px check.

## 18. Balance notes and watch list

- **Early game:** the first five minutes should be almost all manual. The first bot must arrive before minute 15.
- **Act 3 heat band:** too hard to hold makes Act 3 a wall. Start with a wide green band and narrow it over the Act.
- **Act 4 hype:** hype decay must not be so fast that players never see the full multiplier.
- **Act 5 power grid:** a grid that can't keep up should slow floors, not stop them.
- **Act 7 bubble:** the crash must be survivable. Players should always keep at least the last liquidation.
- **Act 9–10 costs:** growth values of 1.13 might be too steep. Tune with the bot sim, not by feel.
- **Cross-Act multipliers (×12, Act 6 → Act 4):** this is the biggest single balance risk. Test it early.
- **Watch-list for 1.0:** bot-slot pacing across Acts 5–8 and whether the ledger dividend makes old floors feel obsolete.

---

## 19. Locked decisions

These were open in v0.1. They are locked in v0.2. Changing one needs a plan edit first, and the code depends on the value.

| # | Decision | Locked value |
|---|---|---|
| 1 | Length | Main path 20–30 hours. 100% is 35+ hours. Pill reads `20–30+ hours`. Acts 6–10 compressed by about 30% (§5). |
| 2 | Offline | 50% of online rate, 8-hour cap (plus Offline Heart ranks), 60-second steps (§15). |
| 3 | Profit band | Cumulative $/s of the Act's five floors, when the Act is cleared. Reference owned counts in §7.1. |
| 4 | Names | `Equity`, `Legacy tools`, `ledger dividend`, `Physics crane`. Permanent once Phase 0 ships. |
| 5 | Tool count | **8**. Broom and Putty Knife count separately. |
| 6 | "Next goal" promise | A micro-milestone ladder, never more than 15 minutes apart (§9.3). Not an Act completion. |
| 7 | Act 10 ceiling | Peak `10^26 $/s` for Industry 50, before compression. `Number.MAX_VALUE` is the clamp (§7.6). |
| 8 | Save scoping | Per slot: the save. Global: audio, accessibility, achievements (§14). |
| 9 | Cross-Act feedback | Old floors get a non-cash buff (Hype, anomaly chance, purity cap) as well as the ×12 multiplier. The Algorithm Mk II upgrade at Act 8 multiplies the Act 4 duck floor by ×1000 (§8 rule shift 6). |
| 10 | Tick | 10 Hz economic settlement. 60 fps view layer. Manual results enter as queued commands (§13). |
| 11 | Dependencies | No new npm packages. The validator is hand-written (§14). |
| 12 | Act 10 end state | Universal Liquidation completes the run. The Credits screen then offers NG+ (§8.8). |

## 20. Changes from the source brief

- Pitch now says **50 industries across 10 Acts**. The brief said "10 industries".
- Typo fixed: "HFrequency" → **High-Frequency**.
- Number suffixes extended past `Sx` so Act 10 can be displayed (§7.4).
- Pacing mismatch is flagged, not silently changed (§19 decision 1).
- **Removed as out of scope:** the monetization section (price tiers, unit targets, supporter bundle, DLC and Act 11–12 expansion), the web-demo funnel, and the creator-outreach list. These can be planned separately.
- The music file is already produced. The placement spec (`public/music/UPCYCLE.mp3`) is in [`docs/music-prompts/upcycle.md`](../music-prompts/upcycle.md); the prompts were dropped.
- Added: per-industry mechanics (§6), research (§3), economy formulas (§7), architecture, saves, offline rules, testing, roadmap gates and open decisions.

- **Round 2 (v0.2):** applied the unified improvement review. Each of its Tier 0–2 items is answered in the section named in §19, or in the table below.
  - Pacing numbers are reconciled to one locked value (§5, §19 decision 1). The "next goal" promise is a micro-milestone ladder (§9.3).
  - Economy has a derivation formula and stacking order (§7), buy-mode closed forms, and a manual-payout formula that pays on owned-zero floors.
  - Resource registry and tick order with the one-tick-delay rule (§8.0).
  - Engine, RNG, command, event, save and validator contracts (Appendix A). Repo interfaces (Appendix D).
  - Systems specified as state machines: heat band, hype, power grid, market, anomalies, Act 10 compression (§8.3–8.8). Equity formula, Legacy table and NG+ matrix (§8.5). Constellation (§8.6).
  - Minigame archetypes covering all 50 industries, and a keyboard map (Appendix B).
  - Offline edge cases, clock skew, best-floor rule (§15). Autosave cadence and the repair table (§14).
  - Logo contrast is a scrim zone (§9.2). Particle caps (§10.1). Live-region policy and assist modes (§12). Tool count fixed to 8.
  - Bot-sim decision policy and float tolerance (§16). Every gate tagged `[AUTO]` or `[HUMAN]` (§17).
  - Architecture gaps A–D from the review: secondary buffs for old floors (§8 rule 6), 60 fps view layer over 10 Hz settlement (§13), one focused floor on screen (§9.3), and global-versus-slot scoping with full-slot import (§14).
  - Reading order for coding agents added at the top of the plan.

---

## Appendix A — Engine and data contracts

Types are TypeScript. Ids are strings and permanent once Phase 0 ships.

```ts
export type ResourceId =
  | "coins" | "scrap" | "compost" | "pulp" | "copper" | "ingots" | "helium3"
  | "freight" | "attention" | "engagement" | "mass" | "equity" | "constellationPoints";

export interface IndustryState {
  owned: number;
  unlocked: boolean;
  automated: boolean;                       // true when bots.haul is assigned
  bots: { haul: boolean; feeder: boolean; sorter: boolean };
  streak: number;
  bestQuality: number;                      // 0..1
}

export interface MarketState {
  phase: "accumulate" | "hype" | "peak" | "crash" | "cooldown";
  index: number;                            // starts at 1.0
  peakTarget: number;                       // drawn per cycle
  position: number;                         // held value, §8.4
  lastLiquidatedValue: number;              // floor for cash, §8.4
  phaseStartedTick: number;
}

export interface AnomalyState {
  nextSpawnTick: number;
  active: Array<{ id: string; spawnTick: number; multiple: number; expiresTick: number }>;
}

export interface UpSave {
  saveVersion: number;
  slotId: 1 | 2 | 3;
  createdAt: string;                        // ISO 8601
  lastSavedAt: string;                      // ISO 8601
  tick: number;

  currency: number;                         // coins
  lifetimeEarnings: number;
  peakIncomePerSec: number;

  currentAct: number;                       // 1..10
  unlockedActs: number;                     // highest unlocked Act
  clearedActs: number[];

  industries: Record<string, IndustryState>;   // keyed by permanent id
  resources: Record<ResourceId, number>;
  meters: { hype: number; purity: number; power: number; heat: number };

  equity: number;
  legacyTools: Record<string, number>;      // tool id -> rank 0..5
  constellationNodes: string[];
  constellationPoints: number;

  market: MarketState;
  anomalies: AnomalyState;
  compressedActs: number[];                 // Act 10, §8.8
  ngPlus: { count: number; smuggledTools: Record<string, number>; modifiers: string[] };

  rngState: number;                         // uint32, Mulberry32
  microMilestoneCursor: number;
}

// Mulberry32. Same state in, same output, on every platform.
export interface RngStep { value: number; nextState: number }   // value in [0, 1)
export function mulberry32(state: number): RngStep;

export type UpCommand =
  | { type: "manualAction"; tick: number; industryId: string; quality: number; meta?: { heatRun?: number; hitStop?: boolean } }
  | { type: "buyFloor"; industryId: string; mode: 1 | 10 | 100 | "max" }
  | { type: "assignBot"; industryId: string; bot: "haul" | "feeder" | "sorter" }
  | { type: "buyLegacyTool"; toolId: string }
  | { type: "buyConstellation"; nodeId: string }
  | { type: "liquidateMarket" }
  | { type: "triggerUniversalLiquidation" }
  | { type: "claimAnomaly"; anomalyId: string }
  | { type: "startNgPlus" };

export type UpEvent =
  | { type: "income"; amount: number; sourceId: string }
  | { type: "milestone"; id: string }
  | { type: "rateLimited"; industryId: string }
  | { type: "marketPhase"; phase: UpSave["market"]["phase"] }
  | { type: "anomalySpawned"; id: string }
  | { type: "warning"; message: string };

/** dtTicks: 1 at the normal 10 Hz tick; 600 for one 60-second offline step (§15). */
export function step(save: UpSave, commands: UpCommand[], dtTicks: number):
  { save: UpSave; events: UpEvent[] };

export type LoadOutcome =
  | { ok: true; save: UpSave; warnings: string[] }
  | { ok: false; errors: string[] };
export function validateUpSave(raw: unknown): LoadOutcome;

// Constants (upEconomy.ts). Tuning changes these values, never the formulas.
export const TICK_HZ = 10;
export const MANUAL_SHARE = 5;
export const SKILL_MULT = 1.0;
export const MANUAL_RATE_LIMIT = 5;         // per floor, per second
export const STREAK_CAP = 2.0;
export const HYPE_CAP = 3.0;
export const PURITY_CAP = 0.5;
export const EQUITY_BASE = 1e12;
export const OFFLINE_CAP_S = 8 * 3600;
export const OFFLINE_RATE = 0.5;
export const OFFLINE_STEP_S = 60;
```

---

## Appendix B — Minigame archetypes and keyboard map

Every industry uses exactly one archetype, so there are eight implementations, not fifty. Parameters live in `upData.ts` as rows.

| Archetype | What the player does | Cooldown | Streak rule | Industries |
|---|---|---|---|---|
| `scatter_tap` | Taps targets as they appear, 1–4 per second | 0.10 s | +1 per hit within 2.5 s | 1 Soda Cans, 16 Rubber Duck, 19 Neon Sign |
| `sweep_drag` | Drags across a path or area | continuous | +1 per 2 s of contact | 2 Coins, 4 Gum, 6 Lawn, 7 Junk Mail, 41 Lunar Rover, 43 Satellite Herding |
| `timing_band` | Presses on a moving marker, inside a window | 0.6 s | +1 per in-window hit | 9 Pallet, 10 Copper, 14 Car Crush, 17 Stamp, 22 Steel Beam, 32 Mortgage, 33 Bond Shredding, 46 Solar Flare |
| `hold_in_zone` | Holds to keep a meter inside a band | continuous | +1 per second in band | 12 PCB, 15 Smelting, 23 Cracking, 36 Diamond Bore, 37 Desalination, 38 Geothermal, 42 Towing |
| `sort_queue` | Routes items to bins, one at a time | 0.4 s | +1 per correct route | 3 Cardboard, 11 Appliance, 13 Battery, 18 Box Folding, 20 Merch, 26 Phone, 28 Algorithm Slop, 29 Ad-Tech, 49 Patent Licensing |
| `scratch_reveal` | Reveals a hidden value, one cell at a time | 1.5 s | none | 5 Pawn Drops, 39 Weather Futures, 47 Dark-Matter Futures |
| `ratio_dial` | Sets a dial to a target ratio, then confirms | 1.0 s | +1 per confirmed ratio | 24 Diesel Farms, 27 Wafer Etching, 30 Cloud Racks |
| `stage_build` | Places or joins stages in order | 1.0 s | +1 per stage | 21 Concrete, 25 Freight Routes, 40 Space Elevator, 44 Ringworld, 45 Dyson Mirrors |
| `market_exit` | Chooses when to exit a rising market | 2.0 s | none | 8 Garage Sale, 31 Penny-Stock, 34 Hostile Buyout, 35 Sovereign Derivatives, 48 Hawking |
| *(special)* | Triggered by `triggerUniversalLiquidation`, not a minigame | — | — | 50 Universal Liquidation |

**Keyboard map**

| Key | Action |
|---|---|
| `←` / `→` | Previous / next unlocked Act |
| `↑` / `↓` | Previous / next floor within the Act |
| `1`–`5` | Select floor 1–5 of the current Act |
| `Space` | Primary action: tap, strike, press, or start a hold. Hold archetypes keep it pressed. |
| `Enter` | Confirm: buy, claim in menus, confirm a ratio dial or stage |
| Arrow keys | Direction for sweep, dial and stage moves |
| `Q` / `E` | Previous / next tool |
| `B` | Cycle buy mode: ×1, ×10, ×100, Max |
| `X` | Claim the oldest active anomaly |
| `L` | Liquidate (Act 7 onward) |
| `Tab` (hold) | Open the constellation. Does not pause the tick. |
| `Esc` | Close the open overlay and return focus to its opener |
| `R` | Read current $/s and the next goal into the polite live region |

---

## Appendix C — Revision notes

- The brief's suggested restructure (§1–2 vision, §3 resolved decisions, §4 acts, §5 contracts, §6 archetypes, §7 state machines, §8 screens, §9 gates) is applied through the **Reading order** block at the top. Sections are kept in place so existing links still resolve. The appendices hold the contracts.

---

## Appendix D — Repo interfaces (excerpts from the current repo)

```ts
// src/games/registry.ts — GameEngine (excerpt)
export interface GameEngine {
  gameType: string;                 // "upcycle"
  title: string;
  schemaVersions: readonly number[];
  hasBuilder: boolean;              // false for UPCYCLE
  appearance: { accentColor: string; backgroundPreset: BackgroundPreset };
  validate: (raw: Record<string, unknown>) => ValidationResult<GameFile>;
  artwork: "board" | "cards" | "statements" | "hands" | "deck" | "sketch" | "survey" | null;   // null for UPCYCLE
  players?: "solo" | "party";       // "solo"
  sampleFile: string;
  fileHolds: string;
  buildTitle: string;
  // ...remaining fields as in the repo
}
```

```ts
// src/lib/audio.ts — the change UPCYCLE needs
export type SoundTheme = "jeopardy" | /* ... */ | "tidewater" | "kithward" | "upcycle";

const TRACKS: Record<SoundTheme, string[]> = {
  // ...
  upcycle: ["UPCYCLE.mp3"],         // public/music/UPCYCLE.mp3
};
// A missing or broken file means silence. A game never borrows another game's theme.
```

```ts
// src/games/tidewater/twSave.ts — the pattern upSave.ts mirrors
export const SLOTS = [1, 2, 3] as const;
export function migrateSave(raw: unknown, slot?: number): MigrateResult;
export async function writeSave(s: TidewaterSave): Promise<SaveResult>;
export async function loadSave(slot: number): Promise<LoadResult>;
export async function deleteSave(slot: number): Promise<void>;
export async function listSlots(): Promise<Array<SlotInfo | null>>;
export function buildExportFile(s: TidewaterSave): unknown;
export function importText(text: string): ImportResult;   // { ok, save, warnings } | { ok: false, errors }
// localStorage prefix: "zuno.tidewater.slot". UPCYCLE uses "zuno.upcycle.slot".
```

```md
<!-- docs/kithward/start.md §3 — shell rules UPCYCLE must follow -->
Respect Zuno a11y: data-motion, data-contrast, data-cvd, zuno.a11y.text.
Clean up every RAF and listener on unmount.
```
