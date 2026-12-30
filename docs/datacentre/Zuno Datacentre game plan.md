# Zuno Datacentre (Cold Aisle): Master Game Plan v6.0 — **SPARK Engine Edition**

**Date:** Dec 29, 2026 · **Authors:** Dutch + Gemini (Deep Research, SPARK Shared Engine & Full `0.1` Loop Rewrite)  
**Target Repo:** `https://github.com/WorkableProjects/Zuno` (`src/engine/` + `src/games/coldaisle/`)  
**Status:** **Execution-Ready** (`0.2` / Wave 1 complete on `coldaisle/v1` — **do not merge any PR before 1.0, and only with Dutch's final OK**)

> **Research Scope Note:** `WorkableProjects/Zuno` and `WorkableProjects/ChemistryWorks` were not publicly reachable/indexed during external verification, so all existing repo paths and `0.1`/`0.2` status items below are preserved verbatim from Dutch's Revision 5 handoff.

---

## 0. Introducing **SPARK** — Zuno's Shared Game Engine

**SPARK** = ***S*imulation, *P*hysics, *A*udio & *R*endering *K*ernel**  
*(Like Rockstar's **RAGE**—not built from raw silicon/GLSL scratch, but a unified, reusable engine layer wrapped over Three.js WebGL2, Jolt WASM, Web Audio API, Web Locks, and Zuno's deterministic command bus. Cold Aisle is the flagship title built on **SPARK**; every future Zuno game inherits its exact same lighting, controls, physics, audio, boot intro, main menu, and save safety for free.)*

> *Alternate names if you ever want to swap:* **ZAGE** (*Zuno Advanced Game Engine*), **PRISM** (*Portable Real-time Interactive Simulation & Media*), **STRATA** (*Structured Real-time Architecture for Tools & Apps*).

### Reusable Engine Boundary (`src/engine/` vs. `src/games/coldaisle/`)
```text
src/engine/                          # SHARED ZUNO ENGINE ("SPARK") — Reusable across ALL Zuno games
├── core/                            # Fixed-timestep accumulator (10 Hz sim / 60-120 Hz lerp), Mulberry32 PRNG, command bus, invariants
├── render/                          # Three.js WebGL2, AgX tone map, compileAsync pre-warm, LightProbeGridWebGL, KTX2 (ETC1S/UASTC), InstancedMesh, DPR clamp, DisposableRegistry, webglcontextlost recovery
├── physics/                         # Single-threaded Jolt WASM Web Worker, CCD, wheeled vehicle controller, sleep policy
├── audio/                           # First-gesture unlock, DynamicsCompressorNode limiter, HRTF PannerNode, adaptive music stems & volume trim
├── input/                           # 3-mode non-trapping camera (Walk/Carry, Focus, Overview), radial tool belt, key remapping, accessibility
├── nav/                             # Dynamic 2D occupancy grid + A* pathfinding (< 1 ms re-bake) + anti-trap rescue
├── persist/                         # Web Locks API two-tab protection, BroadcastChannel conflict UI, 3 slots + rolling backups + JSON export
├── shell/                           # Custom Boot Intro ("Powered by SPARK"), live 3D Main Menu, hybrid CanvasTexture/DOM screens, Settings, Credits, Changelog
├── assets/                          # GLB/KTX2 loader, 3-tier LOD helper, open-source CC0/CC-BY CREDITS.json registry
└── qa/                              # Headless fuzz harness, golden save migration runner, Playwright screenshot hooks, invariant overlay

src/games/coldaisle/                 # COLD AISLE GAME LAYER (Built ON TOP of SPARK)
├── sim/engines/01..24/              # Cold Aisle's 24 domain-specific gameplay engines (life, banking, racks, AI market, factories, etc.)
├── field3d/                         # Cold Aisle-specific models, rooms, cables, hero hardware, reference layouts
├── ui/                              # Zuno OS (Zuno Home), held 3D phone/tablet apps, diegetic badges, inline tokens
├── trophyData.ts                    # 350+ Cold Aisle trophies & emblems
└── BLOCKERS.md                      # Open external assets, licenses, and deferred items
```

**Why this separation matters:** When a game after Cold Aisle starts, it plugs straight into `src/engine/` and immediately gets **AgX daylight lighting, Jolt physics boxes, non-trapping 3-mode controls, HRTF spatial audio, two-tab save locks, custom intro, and live 3D main menu**—with zero copy-pasting.

---

## 1. Custom Boot Intro → Live 3D Main Menu (`src/engine/shell/`)

Every **SPARK** game launches with a crisp, memorable, zero-stutter entry flow:

1. **Custom Boot Intro (3–4 seconds, skippable after 0.5 s via `Click / Space / Esc`):**
   - Clean minimalist dark/daylight slate → **`Zuno`** mark → **`Powered by SPARK`** sting (subtle synth chime unlocked on first interaction, never loud or jarring).
   - **Hidden work behind the intro:** Preloads critical GLB/KTX2 assets, initializes Jolt Worker, runs `await renderer.compileAsync()` off-scene, and pre-warms `AudioContext` so the transition into the menu is **instant with zero stutter**.
2. **Live 3D Main Menu (Zero Static Wallpaper):**
   - Renders your actual **active save's garage/datacenter** in gentle AgX daylight orbit (or a crisp starter California garage for brand-new players).
   - **Left/Clean Glass Rail:**
     - **Continue** *(instant resume into last played slot, shows Era & cash)*
     - **New Game** *(opens Character, Backstory, Company Name, Logo & Bank Wizard)*
     - **Load Save** *(3 slots + rolling backups + JSON Import/Export)*
     - **Settings** *(Graphics/Performance Governor, Music/SFX/Fan sliders, Controls/Sensitivity, FOV, Camera Shake, Colorblind Shapes, Key Remap)*
     - **Changelog** *(static `changelog.json` notifier)*
     - **Credits** *(auto-rendered from `CREDITS.json` + Music Credits)*
   - Pressing **Continue** smoothly glides the orbit camera straight down behind the player's eyes with zero hard black cut.

---

## 2. CRITICAL: Full `0.1` Gameplay Loop Rewrite Mandate

> **⚠️ Read Before Touching Wave 2:** Do **NOT** patch the new features onto the old `0.1` loop.  
> As confirmed by the Dec 29 playtest (including the broken **Tutorial `E` to Bench** interaction), achieving the new Cold Aisle vision—life needs, personal care, early 9-to-5 job, real shipping/Jolt boxes, movable furniture, 3-mode non-trapping controls, Zuno OS, and 24 engines—**requires rewriting the full `0.1` gameplay loop from the ground up** on top of the clean Wave 1 (`0.2`) architecture and **SPARK**.

**Rewrite Strategy (Keep What Works, Replace the Loop):**
- **KEEP from `0.1` / `0.2`:** Wave 1 foundation (`sim/schema.ts`, `commands.ts`, `invariants.ts`, `rng.ts`, `pathfinding.ts`, 24 engine scaffolds), God Mode drawer (`G`), `Midnight_Meridian.mp3` audio trim, 200+ trophy art/definitions, 25 inline icons, `economy.md`, `prompt-phrases.md`, and `0.1 → v2+` save migrations.
- **REWRITE from scratch in Wave 2:** The entire player loop (Boot Intro → Main Menu → New-Game Wizard → Wake up in Garage House → Needs/Job/Bills → 3-mode Walk/Focus/Overview controls → Physical Box Delivery & Jolt Unpack → Bench/Rack Assembly → Zuno OS & Held Phone/Tablet → Contextual Ask-Before-Skip Tutorials). This eliminates the broken `E`-to-Bench tutorial bug permanently instead of band-aiding it.

---

## 3. Locked Decisions (Confirmed by Dutch — Dec 29, 2026)

1. **Competitor Behavior:** **Customers & revenue competition only** (no sabotage, no DDoS, keep it realistic).
2. **All 50 US States Relocation:** **2.0 / Expansions** feature (new locations via carry-over profile). `1.0` starts in **California** and ships the modular Expansion Manifest hook ready for all 50 states in `2.0`.
3. **Storms & Hardware Faults:** **Realistic** frequency and causes (weather/grid surges, NEC 80% continuous breaker trips, thermal throttling, aging parts after ~41 months)—no "Cozy" mode toggle in `1.0`.
4. **Reference Assets & Mood:** `/docs/datacentre/references/` is **authoritative and up to date**—load relevant images at the start of every wave.
5. **Box / Moving / Expansion Feel:** No external video needed; follow the exact Jolt physics, float-upward reveal, hold-to-disassemble ring, and Optimal Position specs below.
6. **`0.1` Baseline Priority:** Main issue in `0.1` is **basic models, flat feel, and rough edges**—Wave 2 (controls/boxes/racks/OS/tools/life/full loop rewrite) + Wave 4 (graphics/lighting/models/audio) replace every placeholder systematically.

---

## 4. Agent Build Instructions & Guardrails

1. **Do not merge any PR before 1.0**, and only then with Dutch's explicit OK.
2. **Load `/docs/datacentre/references/` early** (16 reference sheets).
3. **Extract reusable systems into `src/engine/` (`SPARK`)** whenever building graphics, physics, audio, input, nav, save locks, intro, or main menu. Keep game-specific logic strictly inside `src/games/coldaisle/`.
4. **Two Non-Negotiable Core Laws:**
   - **No Silent Clicks:** Every action triggers a proportional **reaction** (lighting, camera nudge, audio, physics, diegetic UI, staff behavior).
   - **Zero Buggy Actions:** UI, 3D clicks, Zuno OS, held phone/tablet, and staff AI **never mutate state directly**—every action goes through `sim/commands.ts` (`validate → apply → emitReaction`).
5. **Shipping & Pre-Builts:** Manual parts ship via `shippingQueue` (never instant). **Pre-builts** can be bought **at any time for any reason** with zero artificial lockouts—while strictly obeying power, port, cooling, and collision limits.
6. **Hard Stop Guardrails:** No silent stubs (log external blockers in `BLOCKERS.md` and gate off); schema-first in `sim/schema.ts` + engine subfolders; backward migration from `0.1` (`coldaisle/v1`); static `changelog.json` fallback independent of any `ChemistryWorks` webhook.

### Files to Inspect Before Writing Code
- `src/games/coldaisle/sim/` — deterministic seeded simulation (`10 Hz`, Web Worker, Zuno math rules).
- `src/games/coldaisle/field3d/` — WebGL2/Three.js scene (`roomLayout.ts` defaults already moved into `sim/schema.ts`).
- `src/games/coldaisle/ui/` — UI components, Zuno Home / Zuno OS shell, inline token renderer.
- `src/games/coldaisle/trophyData.ts` · `economy.md` · `prompt-phrases.md` (330 quality phrases) · `src/games/coldaisle/BLOCKERS.md`.

---

## 5. Where It Stands (Dec 29, 2026)

Release **`0.2` (Wave 1 complete)** is playable and buildable on `coldaisle/v1`. The pull request is a draft and is not merged before `1.0`.

**Done in `0.2` (Wave 1: `0.1 → 0.2`)**
- [x] Core simulation architecture: `sim/schema.ts`, `sim/rng.ts` (`Mulberry32` wrapper), `sim/commands.ts` (atomic `validate → apply → emitReaction` bus with rollback & command log), `sim/invariants.ts`, `sim/pathfinding.ts` (`0.28 m` dynamic A* with loading-bay anti-trap rescue).
- [x] Moved room furniture defaults from `field3d/roomLayout.ts` into `sim/schema.ts` with optional `GameState.roomLayout`, `GameState.engines`, and `GameState.godMode` fields and backward-compatible `0.1` migration (`persist/caSave.ts`, including fixing the dropped `settings.tutorial` bug).
- [x] Scaffolded all **24 modular engine folders** under `src/games/coldaisle/sim/engines/` (`schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, `index.ts`), with locked 2026 math in `06-banking-credit`, `07-bills-utilities` (`CA 19.88¢/kWh`), `15-shipping-logistics` (ETAs, fragile rolls, always-on pre-builts), and `16-racks-cabling` (NEC 80%, 3φ PDU, PUE, EIA-310 `24U`/`42U`/`24U-2`, strict auto-wire diagnostics).
- [x] **God mode drawer** (`G` hotkey / HUD **God** button) for QA progression & bug hunting: `1×/5×/25×/100×` speed, time warp, cash/RP grants, era jump `1–10`, auto-build bench, unpack all, finish training, repair & cool all, test express shipment, track toggle, and live invariant audit.
- [x] **Music & loudness audit:** Restored `public/music/coldaisle/CREDITS.md` (removed in `034c55f`), measured `Midnight_Meridian.mp3` (`173.27 s`, `-12.4 LUFS`, `+0.4 dBFS` true peak vs `Cold Aisle.mp3` `-25.5 LUFS`, `-9.3 dBFS`), and wired calibrated `0.22` (~`-13.1 dB`) runtime trim in `audio/plan.ts` + `ColdAislePlay.tsx`. Source URL/open license of `Midnight_Meridian.mp3` still needs owner confirmation before `1.0`.
- [x] Audited `prompt-phrases.md` (330 phrases) and `references/` (16 sheets); logged Wave 2–5 deferrals & open external items in `src/games/coldaisle/BLOCKERS.md`.
- [x] Wave 1 automated verification: golden `0.1` save migration, 100K-command deterministic fuzz test, 10-era soak test, all 24 engine invariant/math tests, zero forbidden non-deterministic calls in `sim/`, and full `tsc --noEmit && vite build`.

**Known Bugs & Architecture Notes (Dec 29, 2026 Playtest)**
- [ ] **Bug — Tutorial `E` to Bench:** Pressing `E` during the tutorial to get to the Bench does not work *(resolved by the full Wave 2 loop rewrite).*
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

**Not started:** **SPARK** shared engine extraction (`src/engine/`), custom boot intro & live 3D main menu, full `0.1` loop rewrite, UI revamp, graphics overhaul, Jolt physics boxes, real-unit power/network/PUE gameplay, 10+ areas, movable room objects, 100 competitors, blueprints, staff hierarchy & automation, used parts, overclocking, eras 3–10, model families & biases, custom hardware/tech/factories, life needs & personal care, banking/credit/bills, sleep/time-skip, character/mirrors/cameras, properties/leisure/fleet, tools engine, tutorial ask-before-skip, multi-state 2.0 hook, vehicles & early day job, Zuno OS & 3D phone/tablet, multi-era skill trees, changelog notifier, post-1.0 expansions.

**Never checked:** frame rate on a real graphics card, a real phone, sound by ear, and whether ten minutes of building is fun for somebody who did not make it.

---

## 6. Pitch, Pillars, Reaction Tiers & Roblox References

- **One-frame test:** racks glowing, cables carrying light toward one model at the centre, staff walking between workstations, and empty plots around it waiting to be bought.
- **Roblox Inspirations:** **PC Simulator** (hands-on building, overclocking, workshop) · **Build an AI** (laptop → datacenter, token sales, rebirths, offline earnings) · **Build a Phone Empire** (garage → HQ, custom devices/logos, team hiring, R&D tech line, marketing + critic reviews).
- **Six Pillars:** (1) Always expanding · (2) You build the machines · (3) The model visibly grows · (4) Research & Knowledge · (5) People & Hierarchy · (6) Very long & Smooth (300+ hrs platinum, 60 fps @ 1080p).

| Impact Tier | Example Actions | World / Lighting / Camera | Audio & Tactile Feel | OS / Staff Reaction |
| :--- | :--- | :--- | :--- | :--- |
| **Micro** | Seat GPU/RAM/CPU, snap RJ45/power, flatten box, brush teeth | Spring-damped snap, 1–2 px nudge, amber → green LED, cable pulse | Latch click, RJ45 *snap*, hiss, brushing | Diegetic tick (`Link Up 10G`, `+10% Groomed`) |
| **Meso** | Boot rack, freight arrives, model release, hire/1-on-1 | Staggered LED wave, bay light green, rolling door opens | Fan pitch ramp, relay *thunk*, POST chime | Staff glance/nod, `#wins` ping |
| **Macro** | Quit day job, buy house/skyscraper, expand plot, factory online | Choreographed camera dolly, row-by-row lights on | Chord swell, transformer hum, applause | Zuno OS banner, ticker spike, trophy, Pillar |
| **Fault** | Thunder/storm surge, breaker trip, thermal throttle, shutoff | Lights flicker/dim, amber UPS strips, red beacon, smoke | Heavy breaker *CLACK*, thunderclap, UPS chirp, fans 100% | Pinpointed fault badge (heroic recovery) |

---

## 7. The 24 Modular Gameplay Engines (`src/games/coldaisle/sim/engines/`)

All 24 engines are **already scaffolded in `0.2`**. Keep each isolated (`schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, `tests/`):

- **`01-life-needs`** — Hydration, hunger, hygiene, sleep (0–100), stress, mood buffs.
- **`02-personal-care`** — Toothbrush, razor, shower, soap, deodorant, skincare, **toilet paper** (Budget/Everyday/Luxury); fresh & rested gives **+5% to +20% Presentation & Negotiation Buff** on pay, promotions, APRs, morale, pitches, and customer income.
- **`03-time-sleep`** — GTA-style sleep/time-skip (`1h/4h/8h/Next Morning/Next Delivery`), fade clock sweep, wake-up summary, optional **"Let the Game Decide"** autopilot.
- **`04-character`** — Male/Female, name, pronouns, company name + **custom logo upload**, backstory (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, *Repair Hustler*), hair/eyes/face/skin/body/outfits.
- **`05-mirrors-cameras`** — Proximity-gated planar `Reflector` mirrors (active only `< 3 m` & facing) + working phone camera saving to **Zuno OS Gallery** for marketing/trophies.
- **`06-banking-credit`** — **Permanent bank/credit union lock** (*Community Credit Union*, *National Megabank*, *Tech-First Online Bank*, *Startup Venture Bank*), credit score (300–850), cards, Personal/Equipment/Auto/Mortgage/Factory loans.
- **`07-bills-utilities`** — Rent/mortgage, Electricity (`kWh × PUE × CA 19.88¢/kWh`), Water, Internet, Trash, Phone, Insurance/Fuel, Payroll, Groceries; escalating late fees → throttle/shutoff.
- **`08-jobs-career`** — Era 1 job-dominated loop (*Electronics Clerk*, *IT Helpdesk*, *Warehouse/Forklift*, *Rideshare/Delivery*, *Junior Dev*); AI ramps past shift wage (`10% → 40% → 75% → 120%+`) until player quits.
- **`09-properties-living`** — Garage House → Duplex → Smart Condo → Office + Loft → Mansion → Industrial Campus → **Skyscraper HQ** (helipad + penthouse).
- **`10-leisure-lifestyle`** — OLED TVs, gaming PCs, Hi-Fi audio, acoustic panels, LEDs, art, plants, espresso bars (mood vs. cash/space/watts/focus).
- **`11-vehicles-fleet`** — Sedan → cargo van → box truck → sports car → SUV → **Speedboat/Yacht** → **Private Helicopter** → **Executive Jet** (2.0 cross-state hook).
- **`12-tools-equipment`** — Radial tool belt (`1–9`): Flashlight, Smartphone, Tablet, Screwdriver/Power Driver, Cable Crimper/Labeler, Electric Air Duster, Box Cutter/Flattener, Dolly (2–4 boxes), Pallet Jack, **Mega Forklift** (drivable Jolt vehicle!), Thermal Scanner, Multimeter.
- **`13-custom-designer`** — Parametric slider/toggle studios: **Custom PCBs/GPUs/CPUs/RAM/Servers**, **Consumer Tech** (phones, watches, earbuds, headphones, monitors, keyboards, mice, laptops, tablets), and **Custom Properties**.
- **`14-manufacturing`** — Board pad prototyping, 3rd-party fab + shipping → **player-owned factories** with staff tasking.
- **`15-shipping-logistics`** — `shippingQueue` (Standard Ground / Express Air / Freight Liftgate), Jolt physics boxes, float-upward reveal, long-hold LMB disassemble ring (large), flatten/recycle upgrade (small), always-on **Pre-Builts**.
- **`16-racks-cabling`** — EIA-310 **`24U`** (600×850×1,158 mm), **`42U`** (600–800×1,000–1,200×2,000 mm), **`24U-2` double-wide** (1,200×850 mm fused unit); **NEC 80%** (`15A/120V` = **1,440 W safe / 1,800 W peak**), 3φ PDU (`5.7 → 17.3 kW/rack`), **PUE** (2026 avg 1.52; CRAC → RDHx → D2C ~1.25 → Immersion ~1.05–1.15), **RoCEv2 400G/800G** vs **InfiniBand NDR/XDR 400G–1.6T**, strict auto-wire diagnostics.
- **`17-os-devices`** — macOS-style **Zuno OS (`Zuno Home`)** + held 3D phone/tablet (hybrid dirty-flagged `CanvasTexture` in Walk → crisp DOM/React overlay in Focus).
- **`18-staff-social`** — Apple-style org hierarchy, dynamic A* walking staff, strict auto-hooking, **1-on-1 conversations**, **firing/promotions**, **team meetings**.
- **`19-ai-models-market`** — Starts 2026; frontier IPs (**Gemini**, **Claude** 5.6, **ChatGPT** + rivals) & local (**`Quinn`**, **`Mimo`**, **`Muse`**); brainstorm → develop → test/revise → release; emergent bias; II formula: $10 \log_{10}(1+\text{pM}) \cdot \text{quality}_{(0.5\text{–}1.5)} \cdot \text{progress}_{(0\text{–}1)} + \text{RP}$.
- **`20-tutorials`** — First-seen contextual micro-tutorials; **always ask before skipping** (*"Replay anytime in Zuno OS → Help; new 2.0 features will still introduce themselves."*).
- **`21-auto-arrange`** — On-demand **Optimal Position**, cold/hot aisles + CDU pairing, **per-category toggles**, **`Powered off` staging list**, **single-click Undo**.
- **`22-world-events`** — Realistic storms, grid surges, outages, market shifts, product critic reviews.
- **`23-trophies-progression`** — **350+ trophies** (200 original + 150+ new across Life, Banking, Jobs, Properties/Fleet, Custom Tech, Tools/Staff, Looks/UI/Tokens/Sound/Realism), Pillars, 100 rivals (revenue/customers only).
- **`24-asset-attribution`** — Open-source **Poly Haven (`CC0`)**, **Kenney (`CC0`)**, **Sketchfab (`CC0`/`CC-BY`)** GLB/KTX2 pipeline + automated **`CREDITS.json`**.

---

## 8. SPARK Technical Standards (Shared Across All Zuno Games)

- **Timing & Determinism:** `10 Hz` Web Worker sim (`dt = 0.1s`) + `60–120 Hz` interpolated render (`rawDt <= 0.1s` clamp); **`Mulberry32`** PRNG (zero `Math.random()` in `sim/`); `0.28 m` dynamic A* grid.
- **WebGL2 Budget:** **`60 fps / 1080p`**, **`≤ 100` draw calls**, **`≤ 500K` tris**, **`< 30 MB` first load**, flat 10-min memory. **`THREE.AgXToneMapping`** (`EffectComposer` + `OutputPass`), fixed light counts + `compileAsync` pre-warm, KTX2 **`ETC1S`** (albedo) / **`UASTC`** (normals/lightmaps on `uv1`), **`LightProbeGridWebGL`** (round-robin 1–2/frame), **`InstancedMesh`**, 3-tier LOD, `setPixelRatio(Math.min(dpr, 2))`, **`DisposableRegistry`**, **`webglcontextlost`/`restored`** recovery.
- **Audio & Music:** First-gesture unlock, master **`DynamicsCompressorNode`**, smooth `AudioParam` ramps, **`PannerNode` (HRTF)** spatial Foley, procedural RPM/temp fan curves, adaptive music bus (`Midnight_Meridian.mp3` trimmed to `0.22` / ~`-13.1 dB`, **owner license/source URL still needed before 1.0**).
- **Save Safety:** **`Web Locks API`** (`ifAvailable: true`) + **`BroadcastChannel`** conflict prompt + 3 slots + rolling backups + JSON export + big numbers past `1e308`.
- **4-Layer QA:** (1) `vitest` 100K-command fuzz + 10-era soak; (2) Golden `0.1` save migrations; (3) `Playwright` E2E WebGL2 + desktop/phone screenshots; (4) **Rule-of-3** manual polish gate.

---

## 9. Execution Waves (`0.2 → 1.0`)

| Wave | Scope & SPARK Integration | Hard Exit Gate |
| :--- | :--- | :--- |
| **Wave 1 (`0.1 → 0.2`)** | Foundation, `commands.ts`, `invariants.ts`, `Mulberry32`, A*, 24 engines scaffold, God mode, `Midnight_Meridian.mp3` trim | **DONE (Dec 29, 2026)** — automated tests & `vite build` green |
| **Wave 2 (`0.2 → 0.4`)** | **Extract `SPARK` (`src/engine/`)**, build **Boot Intro + Live 3D Main Menu**, **FULL `0.1` loop rewrite** (fixes tutorial `E`-to-Bench bug!), open-source CC0/CC-BY pipeline + `CREDITS.json`, reference-accurate models, **Engines 01–08, 12, 15–17, 20–21**, 3-mode controls, hybrid 3D OS, Jolt Worker boxes, Pre-Builts, `24U`/`42U`/`24U-2` | Power/port/PUE/banking tests + `Web Locks` two-tab test + Playwright E2E core loop (Boot Intro → Main Menu → New Game → Bench/Rack) |
| **Wave 3 (`0.4 → 0.7`)** | **Engines 09–11, 13–14, 18–19**: properties, leisure, fleet (cars/boats/helis), parametric Custom Designer (PCBs, consumer tech, properties), manufacturing/factories, staff 1-on-1s/firing/meetings, 2026 market (`Gemini`, `Claude`, `ChatGPT`, `Quinn`, `Mimo`, `Muse`) | Seeded rival/market tests + 41-mo depreciation + factory throughput tests |
| **Wave 4 (`0.7 → 0.9`)** | **SPARK Render/Audio Pass:** `AgX`, `compileAsync`, KTX2 (`ETC1S`/`UASTC`), `LightProbeGridWebGL`, `InstancedMesh`, DPR clamp, `DisposableRegistry`, `webglcontextlost`, HRTF audio + `DynamicsCompressorNode`, **Engine 22** realistic storms/faults, skill trees, Pillars, 100 rivals + Final Five, Orbit/Moon/sun ring, Paradigm Shift | `≤ 100` draw calls, `≤ 500K` tris, `60 fps @ 1080p`, `< 30 MB` initial load, flat 10-min memory |
| **Wave 5 (`0.9 → 1.0`)** | `changelog.json` notifier, **Engine 23** (350+ trophies verified reachable), **2.0 50-state expansion manifest**, confirm `Midnight_Meridian.mp3` source license | Rule-of-3 full-size screenshots, real GPU + phone FPS, audio-by-ear check, 10-min blind playtest, **Dutch's final OK** |
