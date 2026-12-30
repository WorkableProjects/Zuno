# Zuno Datacentre (Cold Aisle): Master Game Plan v1.0 Revision 5 (UNIFIED & LOCKED)

**Date:** Dec 29, 2026 · **Authors:** Dutch + Gemini (Deep Research, Zero-Bug Engineering & 24-Engine Expansion)  
**Target Repo:** `https://github.com/WorkableProjects/Zuno` (`src/games/coldaisle/`)  
**Status:** **Unified & Execution-Ready** (`0.1` playable on `coldaisle/v1` — **do not merge any PR before 1.0, and only with Dutch's final OK**)

> **Research Scope Note:** `WorkableProjects/Zuno` and `WorkableProjects/ChemistryWorks` were not publicly reachable/indexed during external verification, so all existing repo paths and `0.1` status items below are preserved verbatim. All rendering, physics, audio, PRNG, pathfinding, electrical/cooling/network, 2026 EIA energy rates, open-source 3D asset licensing, and QA specifications are grounded in current public standards and official documentation.

---

## 0. Locked Decisions (Confirmed by Dutch — Dec 29, 2026)

1. **Competitor Behavior:** **Customers & revenue competition only** (no sabotage, no DDoS, keep it realistic).
2. **All 50 US States Relocation:** **2.0 / Expansions** feature (new locations via carry-over profile). `1.0` starts in **California** and ships the modular Expansion Manifest hook ready for all 50 states in `2.0`.
3. **Storms & Hardware Faults:** **Realistic** frequency and causes (weather/grid surges, NEC 80% continuous breaker trips, thermal throttling, aging parts after ~41 months)—no "Cozy" mode toggle in `1.0`.
4. **Reference Assets & Mood:** `/docs/datacentre/references/` is **authoritative and up to date**—load relevant images at the start of every wave.
5. **Box / Moving / Expansion Feel:** No external video needed; follow the exact Jolt physics, float-upward reveal, hold-to-disassemble ring, and Optimal Position specs below.
6. **`0.1` Baseline Priority:** Main issue in `0.1` is **basic models, flat feel, and rough edges**—Wave 2 (controls/boxes/racks/OS/tools/life) + Wave 4 (graphics/lighting/models/audio) replace every placeholder systematically while Waves 1–5 lock down zero-bug execution.

---

## 1. Agent Build Instructions (Read First — Claude Quick-Start)

You are the next Claude agent working on **Zuno Datacentre (Cold Aisle)** inside `src/games/coldaisle/`.

1. **Do not merge any PR before 1.0**, and only then with Dutch's explicit OK.
2. **Load `/docs/datacentre/references/` early** — match filenames to the models, materials, UI, and room lighting you are touching.
3. **Fix the controls completely:** Replace mandatory pointer-lock FPS mode with the 3-mode non-trapping control system before building new 3D content.
4. **Shipping is real for manual parts; pre-builts are always available:** Manual parts must ship via `shippingQueue` and arrive physically (never instant teleport to hand), with rewarding tactile installation. **Pre-builts** can be bought **at any time for any reason** with zero artificial lockouts—while still obeying real power, port, cooling, and collision limits.
5. **Two Non-Negotiable Core Laws:**
   - **No Silent Clicks:** Every action triggers a proportional **reaction** across lighting, camera, audio, physics, diegetic UI, and staff behavior.
   - **Zero Buggy Actions:** UI, 3D clicks, Zuno OS, held phone/tablet, and staff AI **never mutate state directly**. Every action dispatches through `sim/commands.ts` (`validate → apply → emitReaction`).

### Files to Inspect Before Writing Code
- `src/games/coldaisle/sim/` — deterministic seeded simulation (ticks 10/sec, Web Worker, Zuno math rules).
- `src/games/coldaisle/field3d/` — WebGL2/Three.js scene; specifically `roomLayout.ts` (hardcoded furniture positions must move into the save state first).
- `src/games/coldaisle/ui/` — UI components, Zuno Home / Zuno OS shell, inline token renderer.
- `src/games/coldaisle/trophyData.ts` — trophy definitions and emblems.
- `economy.md` — budgets and simulator outputs across all ten eras.
- `prompt-phrases.md` — Dutch's 330 quality phrases (audit `0.1` against this before finalizing `0.2`).

### Hard Stop & Deferral Guardrails (For Unattended Claude Runs)
- **No silent stubs:** If a feature requires an external asset, schema contract, or art decision not defined here (e.g., bespoke 3D held-phone hand rigs, final `ChemistryWorks` diff webhook format, or missing trophy emblem art), **stop, log a clear blocker note in `BLOCKERS.md`, and keep the feature gated off** rather than committing broken UI or fake data.
- **Schema-first rule:** Define TypeScript interfaces and save-migration defaults inside `src/games/coldaisle/sim/schema.ts` (and each engine subfolder) before writing UI or 3D code.
- **Backward save safety:** Any change to save JSON must include a migration path from `0.1` (`coldaisle/v1`) so existing saves load cleanly without data loss.
- **Strict constraint enforcement:** Auto-wire, staff auto-hook, pre-builts, and Optimal Auto-Arrange may **never** bypass electrical (continuous vs. peak), Ethernet/IB port, thermal, or physical collision limits.
- **Static changelog fallback:** Model the in-game changelog notifier on a static versioned `changelog.json` contract so offline/static builds always work independently of any `ChemistryWorks` webhook.

---

## 2. Where It Stands (Dec 29, 2026)

Release **`0.2` (Wave 1 complete)** is playable and buildable on `coldaisle/v1`. The pull request is a draft and is not merged before `1.0`.

**Done in `0.2` (Wave 1: `0.1 → 0.2`)**
- [x] Core simulation architecture: `sim/schema.ts`, `sim/rng.ts` (Mulberry32 wrapper), `sim/commands.ts` (atomic `validate → apply → emitReaction` bus with rollback & command log), `sim/invariants.ts`, `sim/pathfinding.ts` (`0.28 m` dynamic A* with loading-bay anti-trap rescue).
- [x] Moved room furniture defaults from `field3d/roomLayout.ts` into `sim/schema.ts` with optional `GameState.roomLayout`, `GameState.engines`, and `GameState.godMode` fields and backward-compatible `0.1` migration (`persist/caSave.ts`, including fixing the dropped `settings.tutorial` bug).
- [x] Scaffolded all **24 modular engine folders** under `src/games/coldaisle/sim/engines/` (`schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, `index.ts`), with locked 2026 math in `06-banking-credit`, `07-bills-utilities` (`CA 19.88¢/kWh`), `15-shipping-logistics` (ETAs, fragile rolls, always-on pre-builts), and `16-racks-cabling` (NEC 80%, 3φ PDU, PUE, EIA-310 `24U`/`42U`/`24U-2`, strict auto-wire diagnostics).
- [x] **God mode drawer** (`G` hotkey / HUD **God** button) for QA progression & bug hunting: `1×/5×/25×/100×` speed, time warp, cash/RP grants, era jump `1–10`, auto-build bench, unpack all, finish training, repair & cool all, test express shipment, track toggle, and live invariant audit.
- [x] **Music & loudness audit:** Restored `public/music/coldaisle/CREDITS.md` (removed in `034c55f`), measured `Midnight_Meridian.mp3` (`173.27 s`, `-12.4 LUFS`, `+0.4 dBFS` true peak vs `Cold Aisle.mp3` `-25.5 LUFS`, `-9.3 dBFS`), and wired calibrated `0.22` (~`-13.1 dB`) runtime trim in `audio/plan.ts` + `ColdAislePlay.tsx`. Source URL/open license of `Midnight_Meridian.mp3` still needs owner confirmation before `1.0`.
- [x] Audited `prompt-phrases.md` (330 phrases) and `references/` (16 sheets); logged Wave 2–5 deferrals & open external items in `src/games/coldaisle/BLOCKERS.md`.
- [x] Wave 1 automated verification: golden `0.1` save migration, 100K-command deterministic fuzz test, 10-era soak test, all 24 engine invariant/math tests, zero forbidden non-deterministic calls in `sim/`, and full `tsc --noEmit && vite build`.

**Known Bugs & Architecture Notes (Dec 29, 2026 Playtest)**
- [ ] **Bug — Tutorial `E` to Bench:** Pressing `E` during the tutorial to get to the Bench does not work.
- [ ] **Architecture warning — Full loop rewrite:** Accomplishing the **new gameplay loop** (life needs, personal care, early 9-to-5 job, real shipping/Jolt boxes, movable room objects, 3-mode non-trapping controls, Zuno OS, 24 engines) **WILL** require **rewriting the full `0.1` loop from the ground up** rather than patching on top of the `0.1` flow.

**Done in `0.1`**
- [x] The room: walk, look, step up to the bench and sit down at the computer, with mouse, touch, keys or pad. Overview from above. A list instead of the room on devices without WebGL2.
- [x] Building by hand: 13 jobs from the case to the power button. Parts are carried to their place, paste is rubbed on, plugs are pulled in one by one, the lid is pressed shut, the system comes from a USB stick.
- [x] Deliveries: machines, fans and circuits come in a crate and work once they are unpacked.
- [x] The computer on the desk: ten programs, two of them marked as coming later (Skills, Blueprints).
- [x] Training one step at a time: size, text, cleaning by hand, training that you stop yourself, deploy.
- [x] All ten limits, contracts, eight research projects, seven plots of floor, heat, throttling and burned parts.
- [x] 42 parts, 8 machines, 50 library entries, the 200 trophies with a picture each. Most trophies wait for what they ask about.
- [x] Three save slots, export, earnings while away (80%, at most 8 hours), sound from open recordings, a theme.
- [x] A tutorial of 13 steps that is played, not read.
- [x] The inline icons (25 of them, each with a live demo) and their dev page.

**Started**
- [ ] The economy: budgets for all ten eras and a simulated player are there. Eras 1 and 2 are tuned; later eras miss some targets (`economy.md`).
- [ ] The skill tree: 193 tiles are budgeted, only the start tile is in the game.

**Not started:** the UI revamp, the graphics overhaul, the loop as Dutch wants it (boxes with physics, power and network in real units/steps, ten and more areas, everything can be moved, 100 competitors), blueprints, staff hierarchy & automation, used parts, overclocking, eras 3 to 10, model families & biases, custom hardware/tech/factories, life needs & personal care, banking/credit/bills, sleep/time-skip, character/mirrors/cameras, properties/leisure/fleet, tools engine, tutorial ask-before-skip, multi-state 2.0 hook, vehicles & early day job, Zuno OS & 3D phone/tablet, multi-era skill trees, changelog notifier, post-1.0 expansions.

**Never checked:** frame rate on a real graphics card, a real phone, sound by ear, and whether ten minutes of building is fun for somebody who did not make it. That last one is the gate of `0.1`.

---

## 3. Pitch, Pillars & Reference Games

**Cold Aisle** (working title) is a 3D life-sim + datacentre + tech-empire incremental for Zuno, scoped like a $1M studio project and running entirely in the browser. You start as a regular citizen working a 9-to-5 job, managing basic human needs and bills in a half-home/half-server garage, screwing together one local-AI computer—and scale into custom silicon, consumer tech, player-owned factories, skyscrapers, yachts, helicopters, and global expansion.

- **One-frame test:** racks glowing, cables carrying light toward one model at the centre, staff walking between workstations, and empty plots around it waiting to be bought.
- **Roblox Reference Inspirations:**
  - **PC Simulator:** Hands-on PC building, overclocking, server farms, dream workshop customization, trading/selling builds.
  - **Build an AI:** Laptop → massive datacenter climb, token production/sales, RAM/PSU/cooling upgrades, model training & version rebirths, offline earnings.
  - **Build a Phone Empire:** Garage-to-HQ arc, designing custom devices (screen size, cameras, corners, buttons, color, finish, logo), setting prices, team hiring, R&D tech unlocks (watches, earbuds, laptops, monitors), marketing launches + critic reviews.

**Six Pillars (Progressively Unlocked)**
1. **Always expanding** — from a garage house to offices, data centers, factories, skyscrapers, new states (2.0), and other planets.
2. **You build the machines** — part by part, including custom GPUs, silicon, consumer tech, and custom properties.
3. **The model visibly grows** — in size, intelligence, skills, families, and unique biases.
4. **Research & Knowledge** — required pillar unlocked progressively to push generations and unlock tools.
5. **People & Hierarchy** — staff are your #1 force multiplier, from your first helper to Apple-style executive teams with 1-on-1s and meetings.
6. **Very long & Smooth** — 300+ hours to platinum target (not yet simulated); 60 fps at 1080p in a browser.

---

## 4. Reaction Tiers ("No Silent Clicks")

| Impact Tier | Example Actions | World / Lighting / Camera | Audio & Tactile Feel | OS / Staff Reaction |
| :--- | :--- | :--- | :--- | :--- |
| **Micro** (Seconds) | Seat GPU/RAM/CPU, snap RJ45/power plug, flatten box, brush teeth | Magnetic spring-damped snap, 1–2 px micro-nudge, amber → green LED, cable pulse | Latch click, RJ45 *snap*, cardboard hiss, brushing Foley | Diegetic tick badge (`+120 W capacity`, `Link Up 10G`, `+10% Groomed`) |
| **Meso** (Minutes) | Boot full `24U`/`42U`/`24U-2` rack, freight arrives, release AI model, hire/1-on-1 | Staggered rack LED wave, loading bay green, rolling door opens | Staggered fan pitch ramp, relay *thunk*, POST chime | Staff glance/nod, upbeat `#wins` ping in Zuno OS |
| **Macro** (Hours / Eras) | Quit 9-to-5 job, buy house/skyscraper, plot expansion, factory online, launch consumer tech | Choreographed camera dolly reveal, row-by-row bay lights on | Chord swell, transformer hum, applause pulse | Company-wide Zuno OS banner, ticker spike, trophy reveal, Pillar unlocked |
| **Dramatic Fault** (Realistic) | Thunder/storm grid surge, breaker trip, thermal throttle, burned GPU, utility shutoff | Lights flicker/dim, amber UPS emergency strips, red beacon, smoke | Heavy breaker *CLACK*, thunderclap, UPS chirp, fans 100% | Pinpointed fault badge so **recovery feels heroic** |

---

## 5. Core Architecture: 24 Modular Engines & Zero-Bug Protocol

### Directory Map (`src/games/coldaisle/sim/engines/`)
Each engine subfolder owns `schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, and `tests/`. Zero cross-engine global mutations.

```text
src/games/coldaisle/sim/engines/
├── 01-life-needs/           # Hydration, hunger, hygiene, sleep, stress, mood buffs
├── 02-personal-care/        # Toothbrush, razor, shower, soap, TP, grooming income buffs
├── 03-time-sleep/           # GTA-style sleep/time-skip, "End Day", autopilot summary
├── 04-character/            # Gender (M/F), face/hair/eyes/skin/body, backstory, outfit
├── 05-mirrors-cameras/      # Working mirrors (proximity-gated), phone camera, Gallery
├── 06-banking-credit/       # Permanent bank/credit union lock, loans, cards, score 300-850
├── 07-bills-utilities/      # Rent/mortgage, power (NEC/PUE), water, internet, trash, late fees
├── 08-jobs-career/          # Era 1 realistic jobs, shifts, promotions, quit-day crossover
├── 09-properties-living/    # Garage-house → condos → mansions → campus → skyscraper HQ
├── 10-leisure-lifestyle/    # Pleasure tech, sound, decor (comfort vs. datacenter focus)
├── 11-vehicles-fleet/       # Cars, vans, trucks, boats, helicopters, commute & hauling
├── 12-tools-equipment/      # Flashlight, phone, tablet, dolly, pallet jack, mega forklift
├── 13-custom-designer/      # Parametric slider/toggle studio (PCBs, phones, properties)
├── 14-manufacturing/        # Board placement, prototyping, 3rd-party fab → player factories
├── 15-shipping-logistics/   # Ground/Express/Freight ETAs, Jolt boxes, fragile damage
├── 16-racks-cabling/        # 24U / 42U / 24U-2, C13/C19, NEC 80%, 3φ PDU, PUE, RoCEv2/IB XDR
├── 17-os-devices/           # Zuno OS (Zuno Home), held 3D phone & tablet, apps
├── 18-staff-social/         # 1-on-1 talks, hiring/firing, team meetings, org hierarchy
├── 19-ai-models-market/     # Quinn/Mimo/Muse local → frontier families, 2026 market
├── 20-tutorials/            # Contextual tutorials + mandatory "Ask Before Skipping" gate
├── 21-auto-arrange/         # Optimal Position, category toggles, Powered off staging, Undo
├── 22-world-events/         # Realistic storms, grid surges, outages, market shifts, reviews
├── 23-trophies-progression/ # Expanded 350+ trophies, pillars, eras, secrets, stats
└── 24-asset-attribution/    # Open-source CC0/CC-BY GLB registry, CREDITS.json, LOD caps
```

### Core TypeScript Contracts (`sim/commands.ts` & `sim/schema.ts`)
```ts
export type ImpactTier = 'micro' | 'meso' | 'macro' | 'fault';

export interface CommandResult<T = void> {
  ok: boolean;
  reasonCode?:
    | 'NO_FUNDS' | 'NO_POWER_PORT' | 'NO_C19_PORT' | 'NO_NET_PORT'
    | 'BREAKER_CONT_LIMIT' | 'BREAKER_PEAK_LIMIT' | 'COLLISION'
    | 'THERMAL_LIMIT' | 'LOCKED_ERA' | 'LOW_CREDIT_SCORE' | 'UTILITY_SHUTOFF';
  userMessage?: string;
  data?: T;
  reactions: ReactionEvent[];
}

export interface ReactionEvent {
  tier: ImpactTier;
  type: string;
  targetId?: string;
  worldPos?: [number, number, number];
  sfx?: string;
  badgeText?: string;
}

export interface ShippingOrder {
  id: string;
  tier: 'ground' | 'express' | 'freight_liftgate';
  orderedAtTick: number;
  etaTick: number;
  cargoWeightKg: number;
  boxType: 'small' | 'medium' | 'large' | 'pallet';
  fragile: boolean;
  contents: Array<{ sku: string; qty: number; isPreBuilt?: boolean }>;
}
```

### Timing, Determinism, Pathfinding & Zero-Bug QA
- **Single Atomic Command Bus:** `validate(state, cmd) → apply(draft, cmd) → emitReaction(event)`. Full atomic rollback on failure; logs `{ seed, tick, cmd }` for exact bug reproduction.
- **Fixed-Timestep Accumulator + Interpolation:** `10 Hz` Web Worker sim (`dt = 0.1s`) decoupled from `60–120 Hz` render loop interpolating smoothly via `alpha`. Clamp `rawDt <= 0.1s` on tab wake. Offline earnings (> 10s away): 80%, max 8 hrs.
- **Deterministic PRNG (`Mulberry32`):** Ban `Math.random()` inside `sim/`. Store 32-bit `rngState` in save JSON.
- **Dynamic Grid A* Pathfinding (`sim/pathfinding.ts`):** `0.25–0.30 m` 2D occupancy grid rebuilt in `< 1 ms` when furniture/racks move; anti-trap safeguard rescues enclosed staff to loading bay.
- **Economic Anti-Soft-Lock Floor:** Players can never stall permanently at `$0`—day job shifts, spare-part recycling, and shutting down rigs always recover.
- **Runtime Invariants (`sim/invariants.ts`):** Zero `NaN`/overflow (`> 1e308`), zero overlapping AABBs, zero orphaned cables, zero negative ports/inventory, zero stuck `shippingQueue` orders, zero out-of-bounds boxes (`y < -0.5` returns to bay).
- **4-Layer QA Pipeline:** (1) `vitest` 100K-command fuzzing + 10-era soak; (2) Golden `0.1` (`coldaisle/v1`) save migrations; (3) `Playwright` E2E WebGL2 tests & desktop/phone screenshots; (4) Wave Exit **Rule-of-3** manual polish gate (real GPU, real phone, audio-by-ear, 10-min blind playtest).

---

## 6. Extensive Feature & Gameplay Specifications

### Life Needs, Personal Care & Time Skipping (`01–03`)
- **Needs (0–100):** **Hydration** (tap/bottled/electrolytes/espresso), **Hunger** (ramen → home-cooked → takeout → chef), **Hygiene** (shower, soap, deodorant, **toilet paper** stocked in bathroom!), **Sleep/Fatigue** (affects carry speed & drop/mistake risk).
- **Personal Care Consumables:** Toothbrush/toothpaste, razor/shaver, face wash, shampoo, deodorant, skincare, TP (Budget / Everyday / Luxury). Freshly groomed + rested = **+5% to +20% Presentation & Negotiation Buff** on job pay/promotions, loan APRs, staff morale, pitches, and customer income.
- **GTA-Style Sleep & Time Skip:** Sleep `1h / 4h / 8h / Next Morning / Next Delivery` with fade clock sweep, daylight shift, and wake-up summary (AI revenue, utilities, deliveries, bills, staff progress). Optional **"Let the Game Decide"** autopilot pays covered bills, consumes stocked needs, and keeps rigs thermally safe.

### Character Customization, Mirrors & Working Cameras (`04–05`)
- **New-Save Profile:** Male/Female, name, pronouns, **company name & custom logo upload** (shown on Zuno OS, signage, products, fleet), **backstory** (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, *Repair Hustler*), skin/face/eyes/hair/facial hair/makeup/body/outfits.
- **Working Mirrors & Cameras:** Bathroom/dressing `Reflector` mirrors **active only within 3 m & facing mirror** (zero global frame cost). Handheld phone camera saves real screenshots to **Zuno OS Gallery** for marketing posts & trophies.

### Permanent Bank Lock, Credit, Loans & Bills (`06–07`)
- **Permanent Institution Choice (Locked Whole Save):**
  - *Community Credit Union* (lowest APR, forgiving grace period, hardware/grocery cashback)
  - *National Megabank* (huge early credit limits, business loans, steeper APR)
  - *Tech-First Online Bank* (highest APY, zero fees, utility/power cashback)
  - *Startup Venture Bank* (equipment financing tied to model launches, higher dip risk)
- **Credit Score (300–850), Cards & Loans:** Secured → Rewards → Metal cards (`> 30%` utilization warns, `> 80%` hits score); Personal, Equipment (rack collateral), Auto, Mortgage, Factory Bond loans.
- **Recurring Bills:** Water, Electricity (`kWh × PUE × CA 19.88¢/kWh`), Internet, Rent/Mortgage, Trash, Phone, Insurance/Fuel, Payroll, Groceries/Toiletries. Escalating late notices → late fees → service throttle/shutoff.

### Realistic Early Jobs & Founder Crossover (`08`)
- Era 1 is **job-dominated** (*Electronics Clerk*, *IT Helpdesk*, *Warehouse/Forklift Operator*, *Rideshare/Delivery Driver*, *Junior Dev*). Local AI (`Quinn`/`Mimo`/`Muse`) ramps from `10% → 40% → 75% → 120%+` of shift wage; player chooses when to quit with a Macro reaction.

### Properties, Leisure Tech & Luxury Fleet (`09–11`)
- **Properties:** Garage House (half home / half servers) → Duplex → Smart Condo (separate facility) → Office + Loft → Mansion → Industrial Campus → **Skyscraper HQ** (rooftop helipad + penthouse).
- **Leisure & Pleasure Tech:** OLED TVs, gaming PCs, Hi-Fi speakers, acoustic panels, LEDs, art, plants, espresso bars—boost mood/rest while competing for cash, space, watts, and time.
- **Fleet:** Starter sedan → cargo van → box truck → sports car → SUV → **Speedboat/Yacht** → **Private Helicopter** → **Executive Jet** (2.0 cross-state hook).

### Extensive Tools Engine (`12`)
Radial tool belt (`1–9` + scroll, in-hand animations & Foley): **Flashlight**, **Smartphone**, **Tablet**, **Screwdriver/Power Driver**, **Cable Crimper/Labeler**, **Electric Air Duster**, **Box Cutter & Flattener**, **Hand Truck/Dolly** (2–4 boxes), **Pallet Jack**, **Mega Forklift** (drivable Jolt vehicle lifting multiple boxes or `24U-2`/CDU pallets!), **Thermal Scanner**, **Multimeter/Clamp Meter**.

### Universal Custom Designer & Manufacturing (`13–14`)
Typed JSON slider/toggle studios (predictable to code, endlessly customizable):
- **Custom Hardware & PCBs:** GPUs, CPUs, RAM, motherboards, PSUs, coolers, full servers—place dies/VRAM/VRM/fans/RGB on valid board pads, tune clocks/voltage/cooling, inspect live watts/yield/score → order via **3rd-party fab + shipping** or **player-owned factory** → install or sell!
- **Custom Consumer Tech:** Phones, watches, earbuds, headphones, monitors, keyboards, mice, laptops, tablets—screen/camera/corner/material/logo sliders + pricing + marketing launches + critic reviews.
- **Custom Properties:** Sliders/toggles for W/D/height, walls, floor, windows, loading bays, solar roof, helipad, residential wing, HVAC tier (re-bakes A* nav grid deterministically).

### Staff Social, Hierarchy & Tutorials (`18, 20`)
- **Apple-style Org Hierarchy:** Execs → Website, Research, QA/Revision, Marketing, Hardware/Factory, Support. Dynamic A* walking staff, workstations, office bonuses, strict auto-hooking.
- **Staff Social:** **1-on-1 conversations** (workload, morale, pay, praise/coaching), **firing/layoffs/promotions** (severance + morale ripple), **team meetings** (standups, launch syncs, storm post-mortems).
- **Tutorial Engine (`20`):** Plays contextual micro-tutorials the first time each major feature unlocks. Clicking Skip **always asks first** (*"Skip this tutorial? Replay anytime in Zuno OS → Help. New 2.0 features will still introduce themselves."*) — veteran toggle planned for `2.0`.

---

## 7. Controls, Hybrid 3D Screens, Shipping, Racks & Auto-Arrange

- **3 Non-Trapping Camera Modes:** (1) **Walk/Carry** (`WASD` + RMB-drag look; optional `Tab` pointer-lock), (2) **Rack/Bench Focus** (smooth zoom, normal OS cursor unlocked, `Esc`/RMB exits), (3) **Overview/Build** (drag `24U`/`42U`/`24U-2`, heatmaps, Optimal Position).
- **Tactile & Accessible:** Outline vs. pointer cursor separation (avoid 0.5–0.8 m handoff zone), hold-to-disassemble reticle ring, magnetic spring-damped snapping, motherboard bench pre-assembly, colorblind-safe catenary cables (**Green + ●**, **Amber + ▲**, **Red + ■**), mouse sensitivity, FOV (60°–100°), camera-shake slider, key remapping.
- **Hybrid 3D Screens (`Zuno OS` & Held Phone/Tablet):** Dirty-flagged `CanvasTexture` (10–15 Hz cap, zero per-frame stalls) in Walk view; cross-fades to crisp native DOM/React overlay in Focus view. Features custom logo, Orders tracker, Remote Auto-Wire, Team Org, Gallery, Credits, `changelog.json` notifier, installable apps.
- **Shipping & Always-On Pre-Builts:** Manual parts ship via `shippingQueue` (Ground / Express / Freight Liftgate). Pre-builts (desktops, servers, populated racks) purchasable anytime from Era 1 onward—still physically delivered to **PCs & Servers → `Powered off`** and limit-bound.
- **Jolt Physics Boxes:** Single-threaded **`jolt-physics` WASM (~1.4 MB)** in Web Worker (no mandatory `COOP`/`COEP`; pThreads gated behind `crossOriginIsolated`). Float-upward item reveal; long-hold LMB disassemble for large boxes; flatten/stack upgrade for small boxes; wheeled vehicle controller reused for commute + Mega Forklift.
- **EIA-310 Racks:** `24U` (600×850×1,158 mm, 123 lb empty), `42U` (600–800×1,000–1,200×2,000 mm), **`24U-2` double-wide** (two `24U` racks fused into one movable `1,200×850 mm` unit, `2×24U` slots). Front-panel strict auto-wire + diagnostics.
- **Optimal Position (on-demand only):** Cold/hot aisles, CDUs paired beside high-density racks, **per-category toggles**, **`Powered off` staging list**, **single-click Undo**.

---

## 8. Power, Cooling, Network & AI Market (Real 2026 Specs)

- **Electrical Power (NEC 80% Continuous Load):** `15A/120V` = **1,440 W safe continuous / 1,800 W peak trip**. 3φ PDU formula: $I = \frac{\text{kW} \times 1000}{\sqrt{3} \times V \times \text{PF}}$ ($\text{PF} \approx 0.90\text{–}0.95$, 80% derated):
  - Step 1: Wall socket (`15A/120V`, **1.44 kW cont.** / 1.8 kW peak, NEMA 5-15P)
  - Step 2: Dedicated panel (`20A/120V` **1.92 kW** → `208V 3φ 20A` **5.7 kW**, L15-20P)
  - Step 3: Rack PDUs + UPS (`208V 3φ 30–50A`, **8.6–14.4 kW/rack**, 50 kW UPS, C13/C19)
  - Step 4: High-density 3φ + Gen (`208V 60A` / `415V Wye 30A`, **17.3 kW/rack**, 500 kW+ backup, IEC 60309 A+B)
  - Step 5: Solar & battery field (**5 MW**) · Step 6: Substation → SMR/Reactor (**100 MW+**)
- **Cooling & PUE (`totalFacilityWatts = itWatts × PUE`; Uptime Institute 2026 avg PUE 1.52, modal rack 7.8 kW, server lifespan ~41 mo):**
  - Room Air (**1.60–1.85**, 3–8 kW) → Aisle Containment + CRAC (**1.35–1.52**, 14–17 kW critical / ~40 kW max) → **RDHx** (**1.28–1.38**, ~80 kW) → **D2C Liquid** (**~1.25**, 60–130 kW) → **Immersion** (**1.05–1.15**, fanless).
- **Network & AI Fabrics:** `1G` → `10G` → `40G` → **`400G/800G` RoCEv2** (~5–10 μs typical / 1–2 μs RDMA, inference/cloud) → **`400G–1.6T` InfiniBand NDR/XDR** (< 2 μs typical / 0.5–1.0 μs RDMA, SHARP collectives for giant LLM training) → `1.6T → 100 Tbps+` global fibre/satellites.
- **Strict Auto-Wire Diagnostics:** Never bypass limits—exact error strings (*"no open power port (requires C19)"*, *"no open Ethernet/IB port"*, *"continuous circuit limit exceeded: draw X W / safe limit Y W; peak trip Z W"*).
- **AI Model Families & 2026 Market:** Starts in **2026**; frontier IPs (**Gemini**, **Claude** 5.6 family, **ChatGPT** + original rivals) and local models (**`Quinn`**, **`Mimo`**, **`Muse`**). Brainstorm → develop → test/revise → release loop with emergent bias.
  $$\text{II} = 10 \times \log_{10}(1 + \text{pM}) \times \text{data quality}_{(0.5\text{–}1.5)} \times \text{training progress}_{(0\text{–}1)} + \text{research points}$$
- **2.0 Expansion Hook (All 50 US States):** Starts in **California** (2026 EIA avg **19.88¢/kWh**; U.S. avg **8.89¢/kWh**). Modular carry-over profile unlocks all 50 states in `2.0` (e.g., New Mexico **5.41¢**, Texas **6.65¢**, Virginia **10.08¢**, Hawaii **37.26¢**).

---

## 9. Graphics, Audio, Open-Source Assets & Save Protection

- **WebGL2 / Three.js Budget:** **60 fps / 1080p**, **≤ 100 draw calls**, **≤ 500K triangles**, **< 30 MB first load**, flat 10-min memory.
- **Lighting & Shaders:** **`THREE.AgXToneMapping`** locked early (`EffectComposer` + `OutputPass`); **fixed light counts** (unused at `intensity = 0`) + `await renderer.compileAsync(model, camera, scene)` pre-warming; 1 directional sun shadow map; baked **`uv1`** (`channel = 1`, `flipY = false`) lightmaps; built-in **`LightProbeGridWebGL`** (`Data3DTexture`, round-robin 1–2 probes/frame); 1 cubemap; contact shadows.
- **Textures, Batching & Stability:** KTX2 **`ETC1S`** (albedo) vs. **`UASTC`** (normals/lightmaps); **`InstancedMesh`** over `BatchedMesh` for repeated parts; 3-tier LOD; `setPixelRatio(Math.min(dpr, 2))` + Performance Governor; **`DisposableRegistry`** (free geometries/materials/textures); **`webglcontextlost`/`webglcontextrestored`** recovery.
- **Web Audio API:** First-gesture unlock, master **`DynamicsCompressorNode`** limiter, smooth `AudioParam` ramps, **`PannerNode` (HRTF)** spatial audio, procedural RPM/temp fan curves, layered Foley.
- **Open-Source 3D Assets (`24-asset-attribution`):** **Poly Haven (`CC0`)**, **Kenney (`CC0`)**, **Sketchfab (`CC0`/`CC-BY` filtered)** converted to GLB/KTX2 with automated **`CREDITS.json`** displayed in Zuno OS → About & Credits.
- **Save Safety:** **`Web Locks API`** (`navigator.locks.request("coldaisle-slot-{n}", { mode: "exclusive", ifAvailable: true })`) + **`BroadcastChannel`** conflict banner + 3 rolling backup slots + JSON export + big-number type past `1e308`.

---

## 10. 350+ Trophies & Execution Waves (`0.1 → 1.0`)

- **Trophies:** Keep all **200 original trophies** + **150+ new trophies**: Life & Personal Care (25+), Banking & Bills (25+), Jobs & Transition (15+), Properties/Fleet/Leisure (25+), Custom Designer/Tech Empire (30+), Tools/Staff/Meetings (20+), Looks/UI/Tokens (`:imageGen:`, `:speech:`, `:video:`, `:reason:`, `:agent:`, `:gpu:`, `:heat:`, `:power:`)/Sound/Realism (20+).
- **In-Game Changelog:** Static `changelog.json` notifier inside Zuno OS (modeled on `ChemistryWorks` UX).

| Wave | Scope & Engines | Hard Exit Gate (Do Not Advance Until Green) |
| :--- | :--- | :--- |
| **Wave 1 (`0.1 → 0.2`)** | Move `roomLayout.ts` → `sim/schema.ts`; build `commands.ts`, `invariants.ts`, `rng.ts` (`Mulberry32`), `pathfinding.ts`; scaffold all **24 engine folders**; lock NEC/PDU/PUE/shipping/bank math; audit `prompt-phrases.md` + God mode + `Midnight_Meridian.mp3` trim | **DONE (Dec 29, 2026):** Golden `0.1` saves migrate cleanly + 100K-command fuzz test + 10-era soak + 24-engine math/invariant tests + `tsc --noEmit && vite build` green (real GPU/phone/by-ear & QA playtest pending) |
| **Wave 2 (`0.2 → 0.4`)** | Open-source CC0/CC-BY pipeline + `CREDITS.json`; replace basic `0.1` models via `/docs/datacentre/references/`; **Engines 01–08, 12, 15–17, 20–21**; 3-mode controls, hybrid 3D OS screens, Jolt Worker boxes, Pre-Builts, `24U`/`42U`/`24U-2`, strict auto-wire | Power/port/PUE/banking unit tests + `Web Locks` two-tab test + Playwright E2E core loop pass |
| **Wave 3 (`0.4 → 0.7`)** | **Engines 09–11, 13–14, 18–19**: properties, leisure, fleet (cars/boats/helis), parametric Custom Designer (PCBs, consumer tech, properties), manufacturing/factories, staff 1-on-1s/firing/meetings, 2026 market (`Gemini`, `Claude`, `ChatGPT`, `Quinn`, `Mimo`, `Muse` — revenue/customers only) | Deterministic seeded rival/market tests + 41-mo depreciation + factory throughput tests |
| **Wave 4 (`0.7 → 0.9`)** | `AgX`, `compileAsync`, KTX2 (`ETC1S`/`UASTC`), `LightProbeGridWebGL`, `InstancedMesh`, DPR clamp, `DisposableRegistry`, `webglcontextlost`; HRTF audio + `DynamicsCompressorNode`; **Engine 22** realistic storms/faults; skill trees, Pillars, 100 rivals + Final Five, Orbit/Moon/sun ring, Paradigm Shift | `≤ 100` draw calls, `≤ 500K` tris, `60 fps @ 1080p`, `< 30 MB` initial load, flat 10-min `renderer.info.memory` |
| **Wave 5 (`0.9 → 1.0`)** | `changelog.json` notifier, **Engine 23** (350+ trophies verified reachable via scripted test save), **2.0 50-state expansion manifest** | Rule-of-3 full-size screenshot review, real GPU + real phone FPS check, audio-by-ear check, 10-min blind playtest, **Dutch's final OK** |

---
## 11. QA System & MSZ
- See this issue since we want QA testers to access the game w/o others getting in -- requuires to see this issuue & the parent. https://github.com/WorkableProjects/Zuno/issues/92 *(parent #91: admin/dev team messaging; QA role gating lives in Zuno auth/Firebase console outside `src/games/coldaisle/` — logged in `BLOCKERS.md`)*
- There is music for the game in `public/music/coldaisle/Midnight_Meridian.mp3` — **measured in 0.2:** `I = -12.4 LUFS`, `LRA = 2.6 LU`, `True Peak = +0.4 dBFS`, `173.27 s`, `192 kbps` (13.1 dB louder than `Cold Aisle.mp3` at `-25.5 LUFS`). Wired into gameplay with gain trim `0.22`; `public/music/coldaisle/CREDITS.md` restored. Owner to confirm source URL/open license before `1.0`.
