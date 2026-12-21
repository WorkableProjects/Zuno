# UPCYCLE — Game Plan and Roadmap

**Status:** Design draft v0.1 (2026-12-21). Not started. Planned as a solo game in Zuno.
**Planned owner files:** `src/games/upcycle/`, `src/game-files/schema/upcycle.ts`, `tests/upcycle*.test.ts`.
**Music:** [`docs/music-prompts/upcycle.md`](../music-prompts/upcycle.md) (file: `public/music/UPCYCLE.mp3`).
**Still to write (same pattern as Tidewater):** `ART_STYLE.md` (mandatory for every visual change), `CONTENT_GUIDE.md` (adding industries, tools, bots).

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
- **Honest pacing:** the player always sees the next goal within 10–15 minutes.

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

**Profit band** means the floor income per second when the Act is finished. This meaning is an assumption; see §19.

| Act | Name | Profit band | Accent palette | Industries (5, sequential) | Target pacing | New system (§8) |
|---|---|---|---|---|---|---|
| **1** | Street Hustle | `$0.01 → $250/s` | Warm sepia, dull slate | 1 Soda Can Collecting · 2 Stray Coin Sweeping · 3 Cardboard Bundling · 4 Gum Scraping & Resale · 5 Lost-Item Pawn Drops | 10–15 min | Appraisal scratch-offs |
| **2** | Curbside & Yard | `$250 → $10K/s` | Dusty ochre, rust | 6 Lawn Clippings · 7 Junk Mail Pulping · 8 Garage Sale Flipping · 9 Pallet Wood Chopping · 10 Copper Wire Stripping | 20–30 min | Compost and pulp feeds |
| **3** | The Salvage Yard | `$10K → $500K/s` | Foundry amber, charcoal | 11 Appliance Smashing · 12 E-Waste PCB Desoldering · 13 Battery Reclamation · 14 Junker Car Crushing · 15 Scrap Ingot Smelting | ~40 min | Alloy Heat Band |
| **4** | Micro-Manufacturing | `$500K → $25M/s` | Fluorescent cyan, steel | 16 Rubber Duck Molding · 17 Fidget Spinner Stamping · 18 Box Folding · 19 Neon Sign Bending · 20 Novelty Merch Assembly | ~1 hr | Hype Ticker |
| **5** | Heavy Industry | `$25M → $1B/s` | Industrial lime, gunmetal | 21 Concrete Batching · 22 Steel Beam Rolling · 23 Petrochemical Cracking · 24 Diesel Generator Farms · 25 Automated Freight Ports | ~1.5 hr | Power grid and freight routes |
| **6** | Tech & Attention | `$1B → $100B/s` | Electric indigo, white | 26 Phone Refurbishing · 27 Wafer Etching · 28 Algorithm Slop · 29 Ad-Tech Attention Mining · 30 Cloud Server Racks | ~2 hr | Cross-Act retroactive multipliers |
| **7** | High Finance | `$100B → $50T/s` | Mahogany, emerald gold | 31 Penny-Stock Boiler Room · 32 Mortgage Stamping · 33 High-Frequency Bond Shredding · 34 Hostile Buyouts · 35 Sovereign Derivatives | ~3 hr | Market bubble and Liquidate |
| **8** | Planetary Engineering | `$50T → $10Qa/s` | Volcanic crimson, obsidian | 36 Deep-Crust Diamond Bore · 37 Oceanic Desalination · 38 Geothermal Mantle Taps · 39 Weather Futures · 40 Space Elevator | ~4–5 hr | Staged megastructure builds |
| **9** | Solar Megastructures | `$10Qa → $100Sx/s` | Ultraviolet magenta, chrome | 41 Lunar Helium-3 · 42 Asteroid Belt Towing · 43 Dead Satellite Herding · 44 Ringworld Forging · 45 Dyson Swarm Mirrors | ~6–8 hr | Orbital mechanics (light) |
| **10** | Cosmic Equity | `$100Sx → ∞/s` | Iridescent void black, pure gold | 46 Solar Flare Harvesting · 47 Dark-Matter Futures · 48 Hawking Arbitrage · 49 Timeline Patent Licensing · 50 **Universal Liquidation** | ~10–15+ hr | Gravity-well compression (genre shift) |

**Pacing check:** the Target pacing column adds up to about 29–37 hours to Industry 50. This conflicts with the "15–35+ hours" pill and the "12–20 hr main completion" target. See §19, decision 1.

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

### 7.1 Floors, costs and income

- Each industry is a *floor* with `owned`, `baseCost`, `baseRate`, and a `growth` factor for its cost curve.
- Cost to buy the next unit: `cost = baseCost × growth^owned`.
- Income per second: `owned × baseRate × multipliers`.
- Starting growth values (to be tuned by simulation): **1.07** in Acts 1–3, **1.10** in Acts 4–7, **1.13** in Acts 8–10.
- Manual actions (the minigame) pay a fixed share of the floor's rate plus a skill bonus. This keeps hands-on play worth doing when automation is running.

### 7.2 Automation and the passive floor

- An Act is *cleared* when all five of its industries are owned and automated.
- A cleared Act's floors run without the player and pay a **ledger dividend** (×2 by default; tunable).
- Bots are linked with one click. Each bot type handles one job:
  - **Haul bot** moves piles to the sorter.
  - **Feeder bot** fills hoppers.
  - **Sorter bot** routes output by quality.
- Bot slots start at 2 and grow with each 10th industry (the major automation tier, §7.3).

### 7.3 Multipliers and milestones

- Every 5th industry (the end of each Act) gives a trophy pinned to the backdrop and a permanent passive mechanic.
- Every 10th industry unlocks a major automation tier.
- Anomaly jackpots (rare floating crates or flares) pay a multiple of current income, rolled from a published table.

### 7.4 Number formatting

- Suffixes: `K, M, B, T, Qa, Qi, Sx`, then `Sp, Oc, No, Dc`, then scientific notation (for example `1.23e45`).
- **Gap to fix:** the source plan stops at `Sx` (10²¹), but Act 10 begins at `$100Sx` (10²³). The list above extends it.
- Numbers use JetBrains Mono with tabular figures so counters never shift.
- Doubles are safe to about 10³⁰⁸. Act 10's peak (about 10²³ per second, before ledger dividends) is well inside that, so the engine does not need BigInt or a decimal library. The engine should still clamp at `Number.MAX_VALUE` and log it.

---

## 8. Act rule shifts and cross-Act systems

Every Act adds one genuine rule change. This is what keeps the climb from being `price × 10`.

1. **Appraisal scratch-offs (Act 1).** Items are rolled for value. The scratch-off reveal is the act's main moment.
2. **Compost and pulp feeds (Act 2).** Side products feed the next floor. Output no longer goes straight to cash.
3. **Alloy Heat Band (Act 3).** A band the player must hold. Heat sets purity and value. This is the first skill-based pricing.
4. **Hype Ticker (Act 4).** A surge meter. Hype multiplies every floor while it is high, then decays. The player decides when to ride it.
5. **Power grid and freight routes (Act 5).** Generators must match demand. Freight routes give bonuses across all unlocked Acts.
6. **Cross-Act retroactive multipliers (Act 6).** An Act 6 upgrade multiplies earlier Acts. Example: the Algorithm upgrade gives Rubber Duck molding ×12. This rewards returning to old floors.
7. **Market bubble and Liquidate (Act 7).** A market index inflates while the player holds a position. Liquidate before the crash to bank Equity. Hold too long and the crash removes a share of the floor's cash.
8. **Staged megastructures (Acts 8–9).** Builds are shown in visible stages. Each stage is a clip-ready milestone.
9. **Gravity-well compression (Act 10).** The screen itself is compressed. The game's rules change toward one goal, the finale.

### 8.1 Supply Chain Feedback

- Later floors can send output back to earlier floors, and this is shown on the Supply Chain Ribbon.
- Example: Act 6 Ad-Tech output boosts Act 4 Rubber Duck molding.
- The ribbon shows which floors are feeding which, so the player can see the chain. This is the Factorio lesson in §3.

### 8.2 Tool ladder

Manual tools upgrade by Act. Each new tool makes manual play faster in that Act.

| Tool | Unlocked | Role |
|---|---|---|
| Tongs | Act 1 (start) | Pick up single items |
| Broom and putty knife | Acts 1–2 | Sweep, scrape |
| Mallet | Act 3 | Heavy hits with hit-stop |
| Stamp | Act 4 | Stamp runs and combos |
| Magnet | Act 5 | Pull metal across the screen |
| Physics crane | Act 5 | Clears a whole room in seconds (the "heavy physics" tool from the brief) |
| Wrecking ball | Act 8 | Clears a megastructure site |

### 8.3 Anomaly jackpots

- Rare anomalies appear in any Act: a golden crate, a lucky flare, a bubble. Each pays a multiple of current income.
- They appear on a fixed-seed schedule so a save replays the same way.

### 8.4 Bubbles and Liquidate (Act 7 onward)

- The market index rises while positions are held. The player can *Liquidate* at any time to bank value as Equity.
- The bubble has a peak and then a crash. A crash removes a share of unliquidated cash but never sends the player below the last liquidation.
- Universal Liquidation (Industry 50) is the final version of this mechanic.

### 8.5 Equity and Smuggled Tool NG+

- **Equity** is the prestige currency. It comes from Liquidation (Act 7 onward) and the finale.
- Equity buys **Legacy tools** that persist through reset. Their names are intentionally similar to the Tidewater Legacy tree, so the two games feel related.
- **Finishing Industry 50** unlocks **Smuggled Tool NG+**: the player keeps cosmic gear and returns to the alley with it. NG+ changes the opening (faster Act 1, new bubbles, new anomaly table).

---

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
5. **Metadata pills:** `One screen` · `1` · `15–35+ hours` (pending §19 decision 1), under the logo.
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
- The background never goes lighter than `#1A1F2C` behind the logo, so the logo keeps contrast.
- The logo has a 2 px ink outline (`#0D111A`) and a soft shadow.
- Low Motion removes parallax and reduces rain to the far layer only.

### 9.3 In-game HUD details

- Industry cards show: owned count, next cost, income per second, a progress ring for the minigame's current streak, and a bot slot if one is free.
- Locked industries show their unlock requirement in plain words ("Clear Act 2 to unlock").
- A "next goal" line sits under the ribbon at all times. It is never more than 10–15 minutes away (§2).
- Achievements: the list is in Phase 5. Target 60 achievements, one per industry plus cross-Act ones.

---

## 10. Animation and background

### 10.1 Background engine

- One layered Canvas backdrop, driven by two values: `currentAct` (1–10) and `actionHeat` (0.0–1.0). `actionHeat` rises on clicks, combos and unlocks and decays over about 2 seconds.
- **Acts 1–2 (cozy):** slow rain or dust, warm flickering streetlamp glow, parallax silhouette drift.
- **Acts 3–5 (industrial):** rising ember sparks, faint gear and conveyor silhouettes, a furnace heat haze along the bottom edge. Drift speed scales with `$/sec`.
- **Acts 6–7 (digital and financial):** faint data-stream columns, diagonal light beams, gold ticker ribbons that surge up on a combo or buyout.
- **Acts 8–10 (cosmic):** multi-layer starfield, orbital rings, a gravitational-lensing wave on unlock or high `actionHeat`. Act 10 adds a shimmering prism gradient.
- **Performance:** a dynamic particle cap. The target is 60 fps on a mid-range laptop at Industry 50, and a `Low Motion` toggle drops the cap further.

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

- Use the Zuno settings already in place: `data-motion`, `data-contrast`, `data-cvd` and `zuno.a11y.text` (see `docs/kithward/start.md` §3).
- `Low Motion / Reduced Effects` toggle: caps particles, removes shake and chromatic flashes, and keeps all information.
- Every number has a text equivalent for screen readers (for example "1.2 billion dollars per second").
- Keyboard: every minigame has a keyboard control. Tongs, mallet, stamp and crane each have a key.
- Colour is never the only signal: heat bands also have a pattern, and bubble phases have labels.
- Tap targets are at least 44 px on phones. Layout is checked at 390 px (Zuno rule).

---

## 13. Architecture

Mirrors Tidewater's split: content tables, a pure engine, a save module, a schema, and thin React shells.

| File | Role |
|---|---|
| `upData.ts` | All static tables: 10 Acts, 50 industries, tools, bots, anomalies, number suffixes. Ids are permanent. |
| `upEngine.ts` | Pure rules over a plain JSON save (`UpSave`): tick, buy, automate, liquidate, claim milestones. Every random roll takes an `rng`. |
| `upMarket.ts` | Act 7 bubble model: index, peak, crash, Liquidate. Pure. |
| `upSave.ts` | Slots, migration (`migrateSave`), export and import. Mirrors `tidewater/twSave.ts`. |
| `upArt.ts` | The only place pictures are drawn (industries, tools, bots, Act icons). |
| `UpcyclePlay.tsx` | The play page and shell (§9.2). |
| `UpcycleScene.tsx` | The canvas backdrop plus the active Act's floor scene. |
| `UpcycleHud.tsx` | Act Rail, Supply Chain Ribbon, next-goal line. |
| `upcycle.css` | Styles. Accent palettes come from CSS variables set per Act. |
| `src/game-files/schema/upcycle.ts` | Validation for imports. Never executes file content. |
| `tests/upcycle.test.ts` | Content integrity, engine, market, save round-trip and repair, number formatting. |

**Engine rules**

- Fixed-step tick (10 Hz) with an accumulator. Offline catch-up runs the same tick at a coarser step.
- Pure functions only. No `Date.now()` or `Math.random()` inside the engine. Time and randomness come in as arguments.
- Registration: add an entry in `src/games/registry.ts` with `gameType: "upcycle"` and `players: "solo"`, then map the screens in `src/app/App.tsx`. Do not modify other games' files.

---

## 14. Save and export

- Three browser save slots. IndexedDB with a localStorage fallback. Autosave after every change.
- Export and import as `.zuno.json`, validated before use and never executed.
- Versioned: bump `UPCYCLE_SAVE_VERSION`, add a step in `migrateSave`, add a test that loads the previous format. Never remove an id; mark it retired.
- Save format 1 is the first release. Every later change needs a migration.

---

## 15. Offline progress

- Offline time accrues at **50% rate, capped at 8 hours** (tunable; see §19 decision 2).
- On return, a short "while you were away" card shows the total, the cap and the best floor.
- No timer takes anything away. Bubbles do not crash while the game is closed.

---

## 16. Testing and QA

- **Content integrity:** every industry has a unique id, a cost curve, an Act, an unlock tier and a minigame key.
- **Bot simulation:** a headless bot plays Act 1 to Industry 50 with a fixed seed and reports time-to-each-Act. The result must sit inside the §5 pacing bands. This is the main balance gate.
- **Engine determinism:** the same seed and inputs always produce the same save.
- **Save round-trip and repair:** export, import, and migrate old and damaged saves.
- **Number formatting:** every suffix from §7.4, including the boundaries (999, 1000, 10²¹, 10²³, `Number.MAX_VALUE`).
- **Render checks:** 390 px phone, 1440 px desktop, Low Motion on and off, light and high-contrast modes.
- **Performance:** frame time at Industry 50 with the particle cap on a throttled laptop profile.

---

## 17. Roadmap

Phases follow the Kithward pattern: each phase has a gate that must pass before the next one starts.

### Phase 0 — Foundations
- Data tables for all 50 industries, 7 tools and the bot types. Ids fixed.
- Pure engine: tick, buy, automate, number formatting, save slots, tests.
- **Gate:** the bot sim runs Act 1 → 10 with no errors. Pacing is reported, not yet tuned.

### Phase 1 — Vertical slice (Acts 1–2)
- Play page (§9.2), shell, Act Rail, Supply Chain Ribbon, Act 1–2 backdrop, music file wired.
- Industries 1–10 with their minigames and tier-1 animations.
- **Gate:** 390 px check passes. Three playtesters reach Act 3 without help, and each says what they were doing when they stopped.

### Phase 2 — Industrial (Acts 3–5)
- Alloy Heat Band, Hype Ticker, power grid, freight routes, the physics crane and magnet.
- Tier-2 animations. Bots and the first major automation tier.
- **Gate:** the heat band and power grid are readable at a glance. Bot sim still inside pacing.

### Phase 3 — Markets (Acts 6–7)
- Cross-Act retroactive multipliers, the Algorithm upgrade, the market bubble, Liquidate, Equity.
- Tier-3 animations and the Act 6–7 backdrop.
- **Gate:** a bubble peak and crash are each readable in under 3 seconds. Equity is earned on every playtest run.

### Phase 4 — Cosmos (Acts 8–10)
- Staged megastructures, the wrecking ball, Act 9 starfield and rings, Act 10 gravity compression.
- Industry 50 Universal Liquidation finale and its 4-second animation.
- Smuggled Tool NG+.
- **Gate:** the finale animation runs at 60 fps on the throttled profile.

### Phase 5 — Balance, polish, achievements
- Simulation tuning, achievements (60), accessibility pass, Low Motion pass, sound mix.
- **Gate:** full playtest of the 20–30 hour path with at least three testers, and no open blocker bugs.

### After 1.0 (ideas, not commitments)
- **1.1:** daily market seed, the same for every player, with a local leaderboard of time-to-Act-10 (no accounts).
- **1.2:** speedrun timer with splits per Act.
- **1.3:** endless mode after Industry 50, with new anomalies only.

Every update must pass: all tests, the art checklist in `ART_STYLE.md` (once written), and the 390 px check.

---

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

## 19. Open decisions

1. **Length.** The source brief gives "15–35+ hours" on the pill, "12–20 hr main completion" as the Steam target, and a pacing table that adds up to about 29–37 hours. **Recommendation:** target 20–30 hours for the main path and 35+ for 100%, change the pill to `20–30+ hours`, and compress Acts 6–10 by about 30%. Needs your decision before Phase 5.
2. **Offline cap.** This plan uses 50% rate for up to 8 hours. Alternatives: 100% for 4 hours, or no cap.
3. **Profit band meaning.** This plan reads `$/sec` as the income of a finished Act. If the bands are meant as total cash held, the balance changes a lot.
4. **Names I chose.** "Equity" (prestige currency), "Legacy tools", "ledger dividend" and "Physics crane" are working names. Say if you want different ones.

---

## 20. Changes from the source brief

- Pitch now says **50 industries across 10 Acts**. The brief said "10 industries".
- Typo fixed: "HFrequency" → **High-Frequency**.
- Number suffixes extended past `Sx` so Act 10 can be displayed (§7.4).
- Pacing mismatch is flagged, not silently changed (§19 decision 1).
- **Removed as out of scope:** the monetization section (price tiers, unit targets, supporter bundle, DLC and Act 11–12 expansion), the web-demo funnel, and the creator-outreach list. These can be planned separately.
- The music file is already produced. The placement spec (`public/music/UPCYCLE.mp3`) is in [`docs/music-prompts/upcycle.md`](../music-prompts/upcycle.md); the prompts were dropped.
- Added: per-industry mechanics (§6), research (§3), economy formulas (§7), architecture, saves, offline rules, testing, roadmap gates and open decisions.
