# Zuno Datacentre: game plan

Dec 29, 2026 · Dutch + Gemini (Assisted)

## Agent Build Instructions (Read First)

You are the next Claude agent working on **Zuno Datacentre (Cold Aisle)** inside the [Zuno repo](https://github.com/WorkableProjects/Zuno) (`src/games/coldaisle/`). Do not merge any PR before 1.0, and only then with Dutch's OK. There ARE reference images for certain things in the game, just based off the file name read the image when it's needed (I tried to make it as close as possible for this), in /docs/datacentre/references , they are SUPER important to see what they are for full understanding--hell, even loading them at the start is not a bad idea. Also, make gthe controls WAY BETTER - they suck ass. When purchasing manual parts, ensure that they arrive, and isnt instant to get then manual install; make the gameplay of putting in cables and hardware etc. feels good and rewarding.

### Files to Inspect Before Writing Code

* `src/games/coldaisle/sim/` — deterministic seeded simulation (ticks 10/sec, Web Worker, Zuno math rules).
* `src/games/coldaisle/field3d/` — WebGL2/three.js scene; specifically check `roomLayout.ts` (hardcoded furniture positions must move into the save state first).
* `src/games/coldaisle/ui/` — UI components, Zuno Home / Zuno OS shell, inline token renderer.
* `src/games/coldaisle/trophyData.ts` — trophy definitions and emblems.
* `economy.md` — budgets and simulator outputs across all ten eras.
* `prompt-phrases.md` — Dutch's 330 quality phrases (audit 0.1 against this before finalizing 0.2).

### Hard Stop & Deferral Guardrails (For Unattended Claude Runs)

To prevent half-wired stubs or broken schemas during autonomous runs:

* **No silent stubs:** If a feature requires an external asset, schema contract, or art decision not defined here (e.g., bespoke 3D held-phone hand rigs, final `ChemistryWorks` diff webhook format, or missing trophy emblem art), **stop, log a clear blocker note in `BLOCKERS.md`, and keep the feature gated off** rather than committing broken UI or fake data.
* **Schema-first rule:** Before writing UI or 3D code for any new system (custom hardware, factories, `24U-2` racks, model families, auto-arrange toggles, state transitions), define its TypeScript interface and save-migration default inside `src/games/coldaisle/sim/schema.ts`.
* **Backward save safety:** Any change to the save JSON must include a migration path from `0.1` (`coldaisle/v1`) so existing saves load cleanly without data loss.
* **Strict constraint enforcement:** Auto-wire, staff auto-hook, and optimal auto-arrange may **never** bypass electrical, Ethernet, thermal, or physical collision limits.

### Recommended Order to Reach 1.0

1. **State & Layout Migration:** Move all room/furniture positions out of `field3d/roomLayout.ts` into the save schema (`sim/schema.ts`) so build mode, moving objects, plot expansion animations, and Optimal Auto-Arrange work reliably.
2. **Core Economy & Limits:** Finalize the simulator (`economy.md`) for eras 1–10 including expanded limits, power/network real units, upkeep, and generation locks.
3. **Boxes, Racks (`24U` / `42U` / `24U-2`) & Strict Auto-Wire:** Upgrade Jolt physics boxes (float-upward item spawn, long-hold LMB disassemble for large boxes, flatten & recycle upgrade for small boxes). Implement real rack height/width slots (standard `24U`/`42U` 1-slot wide; `24U-2` double-wide = two `24U` racks combined in one movable unit), front-panel auto-wire/power buttons with explicit failure diagnostics, and server/GPU insertion.
4. **3D Phone/Tablet & Zuno OS (`Zuno Home`):** Build the held 3D phone/tablet and macOS-inspired Zuno Home OS with custom company branding, logo, remote auto-wire/power panel, and installable apps.
5. **Early Loop, Local AI, Vehicles & Day Job:** Wire up the 9-to-5 job + vehicle commute alongside early local AI bootstrapping (`Quinn`, `Mimo`, `Muse`) and company profile setup.
6. **Staff Hierarchy & Auto-Hooking:** Build the Apple-style team hierarchy (executives, website, research, QA/revision, marketing, hardware/factory), physical walking staff, workstations, and constraint-respecting auto-install QoL for open rack/office slots.
7. **AI Model Families & 2026 Market:** Implement model families, size/purpose tiers, brainstorming → develop → test/revise → release loop, skill biases, and the 2026 dynamic market featuring premier frontier IPs (`Gemini`, `Claude`, `ChatGPT`, plus original rivals) and local models (`Quinn`, `Mimo`, `Muse`).
8. **Custom Hardware, Consumer Tech & Factories (Core 1.0 Endgame Loop):** Add custom AI models, custom server parts (GPUs, RAM, CPUs), consumer tech (phones, watches, earbuds, headphones, monitors, keyboards, mice), and player-owned factories with staff tasking.
9. **Graphics Overhaul, UI Revamp & Audio:** Implement the WebGL2/Three.js lighting, instancing/LOD, and material pipeline below, environmental diegetic UI, and layered audio recordings (doors, fans, garage door, PC boot).
10. **Skill Trees (Per Era/Tool), 100 Competitors & Pillars:** Ship multi-era/tool skill trees, the full 100-rival ladder (with story beats and final showdown), and the progressive Pillar unlock system (Research + Competitors falling).
11. **Multi-State Transition, Changelog, Trophies & 2.0/Expansions Framework:** Implement Orbit/Moon/sun ring, Paradigm Shift, the **New State relocation transition** (e.g., starting in California and moving to a new state with a carry-over profile for expansions/2.0), `WorkableProjects/ChemistryWorks`-style in-game changelog notifier, 200+ trophies, and the modular expansion manifest.

### Subhierarchy: "Go from 0.1 straight to a 1.0 release"

Execute in strict vertical waves without stopping for intermediate draft demos, verifying each wave before advancing:

* **Wave 1 — Foundation & Sim Lock (0.1 → 0.2)**
  * Refactor `roomLayout.ts` → save state with undo/reset.
  * Lock `sim/` math, big-number handling (`> 1e308`), Web Worker catch-up, offline parity, and all expanded limits.
  * **Test:** Run economy simulator headless across all 10 eras (no dead stretches, no `NaN`/overflow).
* **Wave 2 — Physical Workshop, Racks & OS (0.2 → 0.4)**
  * Physics boxes (float-upward item reveal, LMB-hold disassemble, flatten/recycle), real-unit power & network chains, `24U`/`42U`/`24U-2` racks with strict auto-wire + diagnostic messages, expandable Optimal Auto-Arrange (with per-machine toggles & "Powered off" staging).
  * Zuno OS (`Zuno Home`) desktop + held 3D phone/tablet + company profile/logo + early vehicles & 9-to-5 job + local AI bootstrap.
  * **Test:** Unit tests for socket/watt/port constraints, failure-message output, save/load round-trip across 3 slots, and two-tab conflict safety.
* **Wave 3 — Staff, Models, Market & Factories (0.4 → 0.7)**
  * Staff hierarchy (execs → teams), physical AI walking, workstation assignment, strict auto-hooking.
  * Model families (size/purpose/bias), full R&D loop, 2026 dynamic market (frontier + local IPs), random shop items, generation locks, "Upgrade All", custom hardware & consumer tech, player-owned factories.
  * **Test:** Deterministic seeded rival & market simulation tests; verify skill/bias formulas and factory throughput.
* **Wave 4 — Content, Visuals, Audio & Pillars (0.7 → 0.9)**
  * Graphics overhaul (baked lightmaps, incremental probes, contact shadows, instancing/LOD, era lighting), diegetic UI revamp, layered audio cues.
  * Multi-era/tool skill trees, Research & progressive Pillars, all 100 competitors + Final Five showdown, Orbit/Moon/sun ring, Paradigm Shift, New State transition hook.
  * **Test:** Performance budget check (≤ 150 draw calls, ≤ 500K triangles, 60 fps target at 1080p, < 30 MB first load, flat memory over 10 min).
* **Wave 5 — Completion, Changelog & 2.0/Expansion Hooks (0.9 → 1.0)**
  * In-game changelog notifier (`WorkableProjects/ChemistryWorks` style), post-1.0/2.0 expansion manifest with state carry-over profile, 200+ trophies (verified reachable via scripted test save), secrets & missables.
  * **Testing & CI Pipeline:**
    * **Local (per commit/wave):** `tsc --noEmit` + targeted unit tests for `sim/`, unknown inline tokens (`:imageGen:` etc.), and trophy reachability.
    * **CI (automated):** Full test suite, economy simulation soak test, bundle size check (< 30 MB initial), headless WebGL/screenshot sanity checks on desktop, phone landscape, and phone portrait.
    * **Manual Gate Before 1.0 Merge:** Full-size screenshot review (fix worst 3 issues per pass), audio-by-ear check, real GPU/phone frame rate check, and Dutch's final OK.

## Where it stands (Dec 29, 2026)

Release 0.1 is playable on `coldaisle/v1`: eras 1 and 2, from the old computer to the Garage. The pull request is a draft and is not merged before 1.0.

**Done**

* [x] The room: walk, look, step up to the bench and sit down at the computer, with mouse, touch, keys or pad. Overview from above. A list instead of the room on devices without WebGL2.
* [x] Building by hand: 13 jobs from the case to the power button. Parts are carried to their place, paste is rubbed on, plugs are pulled in one by one, the lid is pressed shut, the system comes from a USB stick.
* [x] Deliveries: machines, fans and circuits come in a crate and work once they are unpacked.
* [x] The computer on the desk: ten programs, two of them marked as coming later (Skills, Blueprints).
* [x] Training one step at a time: size, text, cleaning by hand, training that you stop yourself, deploy.
* [x] All ten limits, contracts, eight research projects, seven plots of floor, heat, throttling and burned parts.
* [x] 42 parts, 8 machines, 50 library entries, the 200 trophies with a picture each. Most trophies wait for what they ask about.
* [x] Three save slots, export, earnings while away (80%, at most 8 hours), sound from open recordings, a theme.
* [x] A tutorial of 13 steps that is played, not read.
* [x] The inline icons (25 of them, each with a live demo) and their dev page.

**Started**

* [ ] The economy: budgets for all ten eras and a simulated player are there. Eras 1 and 2 are tuned; later eras miss some targets (`economy.md`).
* [ ] The skill tree: 193 tiles are budgeted, only the start tile is in the game.

**Not started:** the UI revamp, the graphics overhaul, the loop as Dutch wants it (boxes with physics, power and network in real units/steps, ten and more areas, everything can be moved, 100 competitors), blueprints, staff hierarchy & automation, used parts, overclocking, eras 3 to 10, model families & biases, custom hardware/tech/factories, New State transition, vehicles & early day job, Zuno OS & 3D phone/tablet, multi-era skill trees, changelog notifier, post-1.0 expansions.

**Never checked:** frame rate on a real graphics card, a real phone, sound by ear, and whether ten minutes of building is fun for somebody who did not make it. That last one is the gate of 0.1.

## Pitch and rules

**Cold Aisle** (working title) is a 3D tycoon incremental for Zuno, scoped like a $1M studio project and running entirely in the browser. You start working a regular 9-to-5 job and screwing together one local-AI computer in a garage, build custom hardware, consumer tech, and player-owned factories, and expand across states and worlds.

**One-frame test:** racks glowing, cables carrying light toward one model at the centre, staff walking between workstations, and empty plots around it waiting to be bought.

**Pillars (Progressively Unlocked)**

1. **Always expanding** — from a desk and garage to offices, data centers, factories, new states, and other planets.
2. **You build the machines** — part by part, including GPUs, custom silicon, and consumer tech.
3. **The model visibly grows** — in size, intelligence, skills, families, and unique biases.
4. **Research & Knowledge** — a required pillar unlocked progressively to push generations and unlock tools.
5. **People & Hierarchy** — staff are your #1 force multiplier, from your first helper to Apple-style executive teams.
6. **Very long & Smooth** — 300+ hours to platinum target (not yet simulated); 60 fps at 1080p in a browser.

## The loop, as Dutch wants it (Dec 29, 2026)

### Early Life: 9-to-5 Job, Vehicles & Local AI

* [ ] **Vehicles early in the game:** Start as a regular citizen driving to a 9-to-5 job to earn seed money while building local LLMs at home. Gradually transition full-time into your own company.
* [ ] **Local AI bootstrap:** Early stages require running local AI (e.g., `Quinn`, `Mimo`, `Muse`) on your own PC with real GPU/VRAM limits before going independent.
* [ ] **Company Profile & Branding (Early):** Customize your company name, appearance, state location (e.g., starting in California), and upload custom logos/items early on. Your logo appears on the **Zuno OS** desktop background and boot/launcher icon.

### Boxes with physics

* [ ] Everything you order comes in a real box: it falls, slides, stacks and can be thrown. Weight counts, and a hard drop can damage what is in it.
* [ ] **Float-upward item reveal:** Opening a box makes the item inside **float upwards slightly** so it is always easy to grab.
* [ ] **Large vs. Small Boxes:** Large boxes require a **long hold press of LMB** to disassemble; smaller boxes require recycling, with an **upgrade** to **flatten and hold multiple boxes** at once.
* [ ] Jolt physics; only nearby boxes stay awake, and out-of-reach boxes return to the door.

### Power, Network & Strict Auto-Wire Rules

Both use **real electrical and speed units** (W, kW, MW, A, V; Mbps, Gbps, Tbps):

| Step | Power (Real Units) | Network (Real Units) |
| --- | --- | --- |
| 1 | Wall socket & power strip (1.8 kW / 15A) | Home router (1 Gbps) |
| 2 | More circuits, larger breaker panel (10 kW) | Switch & patch panel (10 Gbps) |
| 3 | Backup battery / UPS (50 kW) | Fibre line, rack switch (40 Gbps) |
| 4 | Generator, three-phase power (500 kW) | Several lines, core router (100–400 Gbps) |
| 5 | Solar & battery field (5 MW) | Own fibre between buildings (1.6 Tbps) |
| 6 | Substation, then reactor (100 MW+) | Exchange, then satellites (100 Tbps+) |

**Strict Auto-Wire & Staff Authority (Never Bypass Limits):**

* Auto-wire buttons (on racks, PCs, Zuno OS, and 3D phone/tablet) and staff auto-hook **must never bypass cable, outlet, watt, or Ethernet port limits**.
* The system always attempts to fit and wire valid connections first.
* If it cannot complete a hookup, it moves the machine to the best available safe position and displays an explicit diagnostic message explaining **exact blockers**, e.g.:
  * *"Cannot hook up server automatically: no open power port."*
  * *"Cannot hook up server automatically: no open Ethernet port."*
  * *"Cannot hook up server automatically: circuit limit exceeded (draw X W / limit Y W)."*

### Racks (`24U`, `42U`, and Double-Wide `24U-2`)

* [ ] Players insert servers directly into racks using real height units (`24U`, `42U`).
* [ ] **`24U-2` custom rack:** A `24U-2` is **two normal `24U` racks combined into a single movable double-wide unit** (not an offset). It holds double the U capacity (`2 × 24U`) and power/port slots, and moves/rotates as one entity.
* [ ] **Front-panel auto-wire & power button:** Turns on all servers inside and runs strict auto-wiring to available wall power and Ethernet. Same behavior applies to PCs.
* [ ] Inspection block shows units used, watts, outlets, ports, and link status (green/amber/red).

### Expandable Optimal Auto-Arrange & "Powered Off" Staging

Clicking **"Optimal Position"** (on plot expansion or anytime in a room/data center) arranges equipment cleanly with walkable rows (including water-cooling units paired neatly with servers) and **only runs when the user chooses**.

* [ ] **Per-machine & category toggles:** Players control exactly what auto-arrange may touch (e.g., toggles for *24U Racks*, *42U Racks*, *24U-2 Racks*, *Standalone PCs*, *Water Cooling Units*, *Desks/Workstations*, *Newly Ordered Hardware*).
* [ ] **"Powered off" newly ordered list:** Machines that were just ordered/delivered appear in a concise **PCs & Servers** list marked **`Powered off`**. If toggled on and open spots exist, auto-arrange automatically places them into those open spots (respecting collision and walkway rules) before wiring is attempted.
* [ ] **Undo / Revert:** Every auto-arrange pass supports single-click Undo so layouts can never trap the player.

### Zuno OS (`Zuno Home`) & 3D Held Phone/Tablet

* [ ] **Zuno OS** runs **Zuno Home**—a macOS-inspired interface based on the existing Zuno homepage UI, featuring your custom company logo on the desktop and app launcher.
* [ ] **3D Held Phone / Tablet:** Renders in 3D in the player's hands with a live interactive screen.
* [ ] **Remote Control Panel:** Both Zuno OS and the 3D phone/tablet allow strict auto-wiring and powering on all PCs, servers, and devices remotely (displaying exact failure reasons if a port/power cap blocks any unit).

### Staff Hierarchy & Auto-Hooking

* [ ] Early hire in Era 1 (capped per era/generation, starting at 1 in the garage).
* [ ] **Apple-style org hierarchy:** Executives at the top, overseeing Website, Research, QA/Revision, Marketing, and Hardware/Factory teams.
* [ ] **Physical Presence:** Staff walk around, require workstations, gain bonuses from offices, and have short conversations/random events.
* [ ] **Auto-hook QoL:** Staff automatically carry and hook up new servers to open rack slots (obeying the same strict outlet/Ethernet diagnostic rules).

### Custom Hardware, Consumer Tech & Factories (Core 1.0 Endgame Loop)

Custom consumer tech and player-owned factories are **fully included in 1.0** as the culminating gameplay loop before relocating to a new state / 2.0:

* [ ] **Custom Server Parts:** GPUs, RAM, CPUs, motherboards, and full custom servers.
* [ ] **Custom Consumer Tech:** Phones, watches, earbuds, headphones, monitors, keyboards, and mice.
* [ ] **Manufacturing Progression:** Start by ordering custom designs from third-party manufacturers; later build **player-owned factories** and assign staff tasks like *"Build workstations for new staff"* or fabricate/assemble consumer tech lines.

### Multi-State Transition (End of 1.0 → Expansions / 2.0)

* After finishing the last era and generation, players enter a **new state** rather than starting a brand-new game from zero (e.g., starting in **California** and moving/expanding to another state).
* Moving requires setting up a fresh location profile while carrying over eligible assets, unlocks, brand, and progress into **2.0 / post-1.0 expansions**.

### AI Model Families & 2026 Market (With IPs)

* **Dynamic Market (Starts in 2026):** Coding models and local models dominate early demand, shifting over time.
* **Frontier & Local IPs (Non-Commercial):** Because this game makes no money, premier frontier model families and local options are included directly:
  * **Premier Frontier Models:** **Gemini**, **Claude** (e.g., 5.6 family: Opus, Sonnet, Haiku), **ChatGPT**, plus additional frontier/original rival families.
  * **Local Models:** **`Quinn`**, **`Mimo`**, **`Muse`** (runnable on player hardware in early eras).
* **Model Families & Purposes:** Grouped by family with size tiers (small/medium/large), purposes (internal testing, marketing, info, public API), non-inference market spend, and full **brainstorm → develop → test/revise → release** loop.
* **Model Bias:** Emerges from training data, research choices, and build configuration (e.g., coding specialist, data specialist, design/all-rounder).
* **Formula:** Intelligence Index (II) = $10 \times \log_{10}(1 + \text{pM}) \times \text{data quality} (0.5\text{ to }1.5) \times \text{training progress} (0\text{ to }1) + \text{research points}$.

## Graphics Overhaul: WebGL2 / Three.js Engineering Spec

To deliver **light-driven daylight realism** at **60 fps / 1080p** within **≤ 150 draw calls** and **≤ 500K triangles**:

* **No shadow-casting point lights in gameplay:** Point lights cost 6 shadow passes each and blow the frame budget. Use **1 directional sun shadow map** (cascaded or tightly fitted to the active room) plus baked room lightmaps.
* **Baked Room Lightmaps + Incremental Probes:** Static walls, floor, and ceiling use pre-baked bounced light per area and time-of-day. Movable objects (racks, PCs, desks, boxes, staff) sample a sparse **3D light-probe grid** refreshed *round-robin* (1–2 probes per frame max, never all at once) plus cheap projected **contact shadow decals** beneath each footprint.
* **Single Environment Reflection Cubemap:** Capture 1 room cubemap and only re-bake when a major architectural change or plot expansion occurs.
* **Instancing & LOD Strategy:**
  * Use `InstancedMesh` for repeated server blades, drives, fans, outlets, cable clips, and floor tiles.
  * **3-tier LOD:** *Near (< 4 m)* shows screws, plug collars, labels, and port LEDs; *Mid (4–12 m)* merges small hardware into textured bevel boxes; *Far (> 12 m)* uses low-poly rack silhouettes with emissive data-flow strips.
* **Materials & Damage:** Shared PBR texture atlas (painted steel with worn edges, brushed aluminum, oak, cardboard, rubber) paired with shader-driven dirt/dust, heat glow, and burn decals driven directly from simulation state.
* **Performance Governor:** Automatically toggles post-processing (SSAO, soft bloom, subtle DoF, cold-aisle haze) while preserving baked light, probes, and contact shadows on low-end GPUs.

## In-Game Changelog (`ChemistryWorks` Style)

* [ ] Notify players inside Zuno OS / the game whenever a new update is pushed, surfacing exact changes modeled on `WorkableProjects/ChemistryWorks`.

## 200+ Trophies (Looks, UI, Tokens & Sound Additions)

All 200 original trophies remain intact, expanded with dedicated categories for:

* **Looks:** Custom company logo applied, optimal room layout arranged, custom-lit era room, clean `24U-2` rack showcase.
* **UI:** First Zuno OS app installed, 3D phone/tablet remote auto-wire used, first "Upgrade All" click, Changelog read.
* **Tokens:** Trigger every inline capability demo (`:imageGen:`, `:speech:`, `:video:`, `:reason:`, `:agent:`, `:gpu:`, `:heat:`, `:power:`).
* **Sound:** Experience full dynamic audio set (garage door opening, PC boot chime, fan ramp-up, relay click, vehicle commute).

## Build Plan & Performance Budget

* **Browser only:** Static files on Zuno, WebGL2, < 30 MB first load (later eras & expansions lazy-loaded), flat memory over 10 minutes, big-number type past `1e308`.
* **Still needed from you:**
  * [ ] Short recording of PC Simulator's boxes, moving things, and expanding.
  * [ ] One or two pictures of games whose light you like.
  * [ ] Confirm whether competitors may sabotage or only take customers and money.
  * [ ] Finalize the state list for the post-1.0 relocation transition (starting in California).
