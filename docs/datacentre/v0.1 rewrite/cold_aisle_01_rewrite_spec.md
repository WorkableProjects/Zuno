# Cold Aisle — Full `0.1` Gameplay Loop Rewrite Spec (Era 1 → Era 2) v5

**Companion to:** `COLD_AISLE_MASTER_PLAN_v7.md` (**SPARK** Shared Engine + **Cold Aisle 1.0**)

**Date:** Dec 30, 2026 · **Purpose:** Exact, build-ready blueprint for **rewriting the `0.1` gameplay loop from the ground up** in Wave 2 (`0.2 → 0.4`)—including **Calls & Texts** (with all required phone assets in `public/coldasile`; note: trim/normalize gain at runtime since source files peak), the **GTA VI–style Consequence & Notification Center** (5-tier relationship knockoffs, reputation knockoffs, green/red deltas, Yasmani-style toasts), **Era Cutscenes + Animated Logos**, **Full Map & Guided GPS + Filters**, **GTA VI–style Settings & Accessibility Menu**, **Extra GTA VI–inspired Systems**, **Token-Efficient Claude 1.0 Execution Rules**, **Whole-Game Sidequests** (including missable & long-term impactful arcs), and **Self-Using Your Own AI** (internal personal & company use across the entire game, not just selling to customers).

**Map Size:** Make it as big as GTA VI's map (or as big as CA, maybe bigger than GTA VI's map, whichever is larger) , able to be expanded into multiple different states in 2.0+ (Ch II). Fictious city names always.

**Trophies:** Make names more funny + make trophies layed out across the game (not 10 in one min for example) + game-specific-custom designs for them

## 0. What Gets Kept vs. What Gets Replaced

| Keep from `0.1` / `0.2` (Do NOT Rewrite) | Rewrite From Scratch on SPARK (Wave 2) | 
| ----- | ----- | 
| `sim/schema.ts`, `sim/rng.ts` (`Mulberry32`), `sim/commands.ts`, `sim/invariants.ts`, `sim/pathfinding.ts` (`0.28 m` A\*) | Entry flow: **Cold Aisle × SPARK `bootIntro/` → Live 3D Main Menu → New-Game Wizard** | 
| All 24 scaffolded engine folders (`sim/engines/01..24/`) | First-person player loop inside the **half-home / half-server California Garage House** | 
| God Mode drawer (`G`), `Midnight_Meridian.mp3` (`0.22` trim), `0.1 → v2+` save migrations | **3-mode non-trapping controls** (Walk/Carry · Focus · Overview) + PC/Xbox/PS5 haptics | 
| 200+ trophy definitions, 25 inline icons, `economy.md`, `prompt-phrases.md` (330 phrases) | **Shipping + Jolt physical boxes + hold-to-disassemble ring + always-on Pre-Builts** | 
| `BLOCKERS.md` & reference sheets in `/docs/datacentre/references/` | **Contextual ask-before-skip Tutorial engine** (kills the Dec 29 `E`-to-Bench bug permanently) | 
| — | **Calls & Texts (`comms/` using `public/coldasile`), Consequence & Notification Center (`consequences/`), Era Cutscenes + Animated Logo Stingers (`eraTransitions/`), Full Map + Guided GPS + Filters (`map/`), GTA VI–style Settings (`settings/`), Whole-Game Sidequests (`sidequests/`), Internal Self-Use AI Mode (`19-ai-models-market/internalUse`), GTA VI–inspired micro-systems** | 

> **Golden Rule:** Every single button, 3D click, OS app, call/text action, consequence delta, GPS route, setting toggle, sidequest transition, internal AI action, and NPC talk goes through `sim/commands.ts` (`validate → apply → emitReaction`). **Zero direct state mutations. Zero silent clicks.**

> **Asset Path Mandate (Phone):** All files needed for the phone system (ringtones, alert chimes, call voice clips/barks, voicemail audio, iFruit-style contact avatars, wallpaper/UI textures, and MMS/photo attachments) live in **`public/coldasile`** (note exact spelling: `public/coldasile`, separate from `~/public/SPARK` master boot logos). Do not invent alternate phone asset folders or hardcode external URLs. **Audio note:** normalize/attenuate phone audio output in `audio/` since source clips in `public/coldasile` peak too loud.

## 0.5 Claude Token-Efficiency & Anti-Spiral Spec (1.0 Build Mandate)

Every session, prompt, subagent, and PR in the 1.0 build must enforce **strict token efficiency and fast decision-making**—no 10-minute extended-thinking spirals, no re-reading huge trees, and no speculative rewrites:

* **Reasoning Budget Cap (Hard Default):** Use low/concise thinking for routine wiring, UI tweaks, schema fields, and test fixes; reserve higher effort only for **one** isolated blocker after a failed reproduction. Never loop on open-ended architecture debates mid-build.

* **Action-First Decision Rule:** Pick the simplest deterministic implementation that satisfies the invariant, write the diff, run the targeted test, and move on. Do not ask multi-paragraph clarifying questions when a sensible default exists—record the assumption in 1 line.

* **Context Hygiene (No Full-Repo Dumps):**
  * Load only the 2–5 files directly touched by the task (`commands.ts`, target engine, schema, test).
  * Use compact `grep`/symbol slices and **compressed state snapshots** (`< 1.5 KB` JSON) instead of pasting logs, transcripts, or full `sim/` dumps.
  * Keep **one** canonical spec delta per turn; never restate unchanged sections of `COLD_AISLE_MASTER_PLAN_v7.md`.

* **Diff & Tool Discipline:**
  * Batch independent reads/edits; avoid redundant re-reads of files already written in the same turn.
  * Target scoped Playwright/Vitest commands instead of full-suite reruns until a milestone boundary.
  * **Stop-on-Green / Escalation Gate:** If a fix fails twice with the same root cause, emit a 5-line diagnostic summary (file, command, error, hypothesis, next check) instead of burning tokens on blind retries.

## 1. Story (Era 1: "The Garage & The Paycheck")

You don't wake up as a billionaire datacenter CEO. You wake up in **2026 California** in a cramped, sunlit **Garage House**—half bedroom/bathroom/kitchenette, half oil-stained single-car garage with one rattling desk PC and a single `15A/120V` wall circuit (`1,440 W` continuous safe / `1,800 W` peak).

### Opening Arc (Playable in 60 Seconds — Light, Atmospheric Intro)

1. **The Spark (`bootIntro/` → Menu → Wizard):**
   * Cold Aisle's unique **SPARK** boot intro fires (server rack power-up, coral/white ribbon fold `S` assembling with LED sweep → dissolves straight into your sunlit California garage).
   * Quick **New-Game Wizard**: Name, gender/body/hair/outfits, pronouns, **Company Name + optional custom logo upload**, **Backstory** (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, or *Repair Hustler* — each gives tiny realistic starting perks like a free power driver or slightly higher Day-Job wage), and **Permanent Bank / Credit Union** choice (*Community Credit Union*, *National Megabank*, *Tech-First Online Bank*, or *Startup Venture Bank* — **locked for the whole game!**).

2. **The Reality Check (Day 1 Morning):**
   * A short **silent in-engine morning beat** (sunlight drifting across the garage floor, dust motes, desk PC spinning alive) eases straight into your first-person view.
   * You wake up with real human meters (**Hydration, Hunger, Hygiene, Sleep**) and a phone already holding **2–3 weeks of lived-in backstory texts & missed-call logs** (family, old coworker, landlord, best friend), plus fresh notifications: **rent is due**, **electricity is `19.88¢/kWh`**, and your starter bank balance won't cover a single GPU cluster.
   * To keep the lights on, you work a **real 9-to-5 Day Job** (*Electronics Clerk*, *IT Helpdesk*, *Warehouse/Forklift*, *Rideshare/Delivery*, or *Junior Dev*) while running your first tiny AI training jobs at night in the garage.

3. **The Hook (Crossing the Line):**
   * At first, your **Day Job pays ~90–100%** of your bills and your tiny garage rig earns pennies (`10%` of shift wage).
   * You watch the ratio climb — **`10% → 40% → 75% → 100%+`** — every time you ship a real part, wrestle a Jolt box through the garage door, snap in a cable, dodge a `1,440 W` breaker trip, clean up your data, and release a smarter model into the **2026 AI market** (competing for **customers & revenue only** against realistic frontier & local models).
   * **The Era 1 Climax:** The moment your AI revenue consistently beats your paycheck — and you finally **quit your day job** (short dialogue cutscene option with your boss or clean notice via phone/call, chord swell, family/friend text pings, Zuno OS banner, trophy!), followed by the **Era 1 → Era 2 animated logo stinger & cutscene**.

## 2. How It Works (The Rewritten Core Loop)

Every real minute of Era 1 runs smoothly on SPARK's **`10 Hz` deterministic sim** + **`60–120 Hz` interpolated render**:

### 2.1 Entry & Session Flow

1. **`src/engine/logo-intro/`** plays Cold Aisle's unique **SPARK** animation (loading master logos from `~/public/SPARK`) while `shell/boot/prewarm.ts` silently runs `compileAsync`, loads critical GLB/KTX2 assets, wakes Jolt Worker, and warms `AudioContext`.
2. **Live 3D Main Menu** orbits your actual active save's garage/datacenter (no static wallpaper). Pressing **Continue** glides smoothly down behind your player's eyes with zero black cut.

### 2.2 The 3-Mode Non-Trapping Control Loop (`input/` + `camera/`)

Fixes the #1 complaint from `0.1` ("the controls suck ass"):

* **Walk / Carry Mode (`WASD` + mouse look):** Walk freely through house & garage, pick up boxes/parts with spring-damped carry physics, drive vehicles/forklifts, talk/call NPCs. Pointer lock **never traps you** — `Esc` or tab blur always releases cleanly with a drag-orbit fallback.
* **Focus Mode (`E` or Click on Bench / Rack / Monitor / Mirror):** Camera smoothly blends (`camera/brain.ts`) straight to the workbench, server rack, or Zuno OS monitor. Cursor unlocks automatically so clicking screws, paste, plugs, and UI feels effortless. Press `Esc` or `Q` to lean right back out.
* **Overview Mode (`Tab`):** Smooth top-down tactical view for moving furniture, planning cold/hot aisles, running **Auto-Arrange (Optimal Position)**, and checking room layouts.

### 2.3 Minute-to-Minute Era 1 Cycle

1. **Wake & Prep (`01-life-needs`, `02-personal-care`, `05-mirrors-cameras`):**
   * Grab water/food, shower, brush teeth, shave, use deodorant/skincare/TP (**Budget / Everyday / Luxury** tiers). Being **Fresh & Rested** grants a **+5% to +20% Presentation & Negotiation Buff** (better shift tips/promotions, slightly lower loan APRs, better client pitches, higher customer conversion).
   * Glance in the bathroom mirror (proximity-gated `Reflector`, only active `< 3 m` and facing) or snap a phone photo to **Zuno OS Gallery**.

2. **Work the Day Job (`08-jobs-career`):**
   * Check your shift schedule on your phone/Zuno OS, drive or commute (time-skip with fade clock sweep + shift summary + pay deposited through your chosen bank).
   * Option to **negotiate raise / pick up overtime** (boosted by Personal Care buff & reputation) or spend time on your garage AI instead (risking missed shifts).

3. **Order, Wait & Unpack (`15-shipping-logistics` + `physics/`):**
   * **Manual parts NEVER teleport in:** Ordering a GPU, PSU, RAM, fan, or rack puts it in `shippingQueue` (Standard Ground / Express Air / Freight Liftgate) with realistic ETA and fragile roll risk.
   * Boxes physically arrive outside the garage door as **Jolt physics rigid bodies** you carry in (by hand, **Dolly** for 2–4 boxes, **Pallet Jack**, or **Mega Forklift** later!).
   * **Small boxes:** flatten/recycle upgrade ring. **Large crates:** long-hold LMB disassemble ring → **float-upward reveal** of the hardware.
   * **Pre-Builts:** Always buyable **at any time for any reason** with zero artificial lockouts—still strictly obeying power (`1,440 W` continuous on `15A/120V`), port, cooling, and collision checks!

4. **Build, Wire & Tune (`16-racks-cabling` + `haptics/`):**
   * Seat parts on the bench (13 tactile jobs with snap feedback, thermal paste, cables, USB OS install) or slot into **`24U` / `42U` / `24U-2` racks**.
   * **Strict auto-wire diagnostics:** Shows exact watts, amps, PUE, port links (`10G` / `400G`), and warns *before* NEC 80% continuous breaker trips (`1,440 W` safe / `1,800 W` peak).
   * **PC + Xbox + PS5 Haptics:** Snap clicks, breaker-trip *CLACK* thuds, screw/torque trigger resistance (DualSense `10-zone` adaptive triggers + Xbox `trigger-rumble` + `dual-rumble` fallback, auto-reset on close!).

5. **Train, Test, Ship & Self-Use (`19-ai-models-market` + `17-os-devices`):**
   * Open **Zuno OS** on your desk monitor (dirty-flagged `CanvasTexture` while walking → crisp DOM/React overlay in Focus Mode) or pull out your **held 3D Phone / Tablet**.
   * Brainstorm → clean dataset → train → stop at peak → deploy **externally** (paying customers) **and/or internally** (self-using your own AI to help run your life & company—see **Section 4.10**).

6. **Bills, Credit & Sleep (`06-banking-credit`, `07-bills-utilities`, `03-time-sleep`):**
   * Pay Rent, Electricity (`kWh × PUE × CA 19.88¢/kWh`), Water, Internet, Phone, Trash, Fuel/Insurance, Groceries. Missed bills escalate into late fees → throttling → shutoff!
   * Use **Credit Cards** or **Equipment/Personal Loans** (tied to your permanent bank's perks & 300–850 credit score) to bridge cash flow.
   * **Sleep / Time-Skip** (`1h / 4h / 8h / Next Morning / Next Delivery`) with fade clock sweep, wake-up summary, and optional **"Let the Game Decide"** autopilot for routine errands.

## 3. Tutorials (Replacing the Broken `0.1` 13-Step Flow)

### Why `0.1` Broke (and Why the Rewrite Kills It Permanently)

In `0.1`, pressing **`E`** during the tutorial to reach the Bench failed because the tutorial listened to ad-hoc UI state instead of the real interaction contract.

In the rewrite, tutorials live inside **`src/engine/scripting/quests.ts`** + **`src/games/coldaisle/sim/engines/20-tutorials/`**:

1. **Single Source of Truth:** Tutorial step completion fires **only** from `commands.ts` post-apply events (e.g., `ENTER_FOCUS_MODE(targetId: "bench_01")`, `BOX_UNPACKED`, `PART_SEATED`). If a player presses `E` on the Bench, the real `interactables.ts` prompt highlights it, transitions `camera/brain.ts` to Focus Mode, dispatches the command, and the tutorial advances automatically—**it cannot desync**.
2. **Play First, Never Wall-of-Text:** Short contextual micro-tutorials trigger the *first time* you actually encounter a system (Bench, First Delivery, First Breaker Trip, First Bill, First Day-Job Shift, First Personal Care Buff, First Sidequest, First Self-Use AI Toggle, First Hire/1-on-1). Zero 13-step forced hallway!
3. **Always Ask Before Skipping:**
   * Every tutorial offers a clean **Skip** action that **always asks once** before confirming:
     > *"Skip this tutorial? You can replay anytime in **Zuno OS → Help**. New 2.0 features will still introduce themselves."*
   * No silent accidental skips, and fixing the dropped `settings.tutorial` bug from `0.1` keeps your choice persisted cleanly across saves.
4. **Input-Aware Prompts:** Prompts automatically show the right icon from `input/devices/gamepad/glyphs.ts` — **`[E]`** on PC keyboard, **`[X]`** on Xbox, **`[□]`** on PS5 DualSense, or tap button on touch.

## 4. Small Things (All Systems & Details That Make It Feel Alive)

These are the exact details that turn a basic tycoon into a handcrafted, living world—kept **game-agnostic in `src/engine/` (`SPARK`)** and populated with Cold Aisle data in `src/games/coldaisle/`.

### 4.1 Phone Calls & Texts System (`src/engine/comms/` + `src/games/coldaisle/data/comms/`)

Both **Voice Calls** and **Text Messages** are first-class gameplay systems wired into `sim/commands.ts`, `src/engine/ai/`, `audio/`, and the held 3D Phone / Zuno OS UI. **All phone media/asset files required by the agent live in `public/coldasile`** (ringtones, SMS/call chimes, voice clips/barks, voicemails, avatars, wallpapers, and photo attachments—with manifest-driven fallback if a specific optional file isn't present yet, and **output volume attenuation** in `audio/` because source clips peak).

* **Voice Calls Engine (`comms/calls.ts`):**
  * **Inbound / Outbound / Missed Calls & Voicemails:** Real ringtone + haptics + caller ID (**iFruit-style avatar** + category color). Answer via speaker/earpiece/AirPods-style cue, decline, send to voicemail (generates transcribed voicemail note + follow-up text), or dial directly from Contacts/Threads. Audio sourced from `public/coldasile`.
  * **Voices & Story Integration:** Character-specific voice profiles (pitch, cadence, filter/radio compression for speakerphone vs. indoor/outdoor acoustics, short **TTS/voice-line clips + synthesized/barked syllables** with deterministic fallback so offline builds never stall).
  * **Interactive Call Choices:** Live 2–4 dialogue options during story calls (e.g., *Accept Shift*, *Push Deadline*, *Apologize*, *Negotiate Terms*, *Hang Up*) that emit `commands.ts` events, update `ai/` episodic memory, and fire **Consequence System** deltas.
  * **Story Beats on Calls:** Opening boss check-in, landlord utility warning, bank fraud/credit alert, first VIP client pitch, **quitting your day job**, **sidequest triggers**, and Era-transition briefings.

* **Thread & Text Engine (`comms/threads.ts`):** Persistent threads with `participants[]`, `messages[]`, `unreadCount`, `isPinned`, `isMuted`, `typingState`, and `category` (`family`, `friends`, `work`, `vendor`, `landlord`, `client`, `bank`, `spam`).
* **Real-Time Pacing & Read Receipts:** NPCs move through `queued → typing ("...") → delivered → read`, scaled by `timeScale` (`1x–100x`). Leaving your landlord, boss, or a staff member on *Read* for 2 in-game days slightly nudges `ai/` trust downward.
* **Rich Message Payloads:**
  * Plain text + reactions (thumbs up, heart, laugh, `??`)
  * **Photo/image attachments** (delivery porch proof photos, Mom's blurry broken Wi-Fi router photo, boss schedule photo — loaded from `public/coldasile`)
  * **Action cards** (inline *Pay Rent*, *Accept Overtime*, *Track Package*, *Set GPS Waypoint*, *Call Back*, *Accept Sidequest*)
  * **Voice notes** (compact waveform + audio/transcript from `public/coldasile` for hands-full moments)
  * **Reply chips (2–3 quick options):** Tone-coded (`Warm`, `Neutral`, `Short/Blunt`, `Professional`, `Pushback`) that dispatch through `commands.ts` and update `ai/` episodic memory & relationship score.
* **Trigger Rules (`comms/triggers.ts`):** Threads and calls unlock from **Day 1 backstory**, time-of-day, sim events (breaker trip, missed bill, late shift, first model launch), or relationship thresholds.
* **GTA VI–Style Day 1 Backstory Inbox (Already Lived-In):**
  * **Mom / Dad / Sibling:** Checking if you're unpacked, teasing about electricity bills, asking when you'll visit, Dad mentioning an old toolbox he left in your trunk.
  * **Family / Garage Group Chat:** Light banter, a birthday reminder, jokes about your PC sounding like a jet engine.
  * **Current Boss & Coworker:** Covered shifts, petty work drama, Tuesday reminder.
  * **Landlord:** Polite-but-firm note about the `15A` garage outlet, trash day, and quiet hours after 10 PM.
  * **Best Friend / Rival:** Tied directly to your chosen backstory (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, *Repair Hustler*); reacts when you quit your job or hit Era 2.
  * **Realism Noise Threads:** Carrier alerts, bank fraud checks, delivery SMS updates, and occasional obvious spam/scam texts (delete/block or ignore).
* **iFruit / GTA VI–Style Family & Contact Avatars:**
  * Stylized **3D clay/sculpted floating head-and-shoulders busts** inside crisp circular badges with **soft pastel gradient backdrops**, clean white rim, and subtle drop shadow—readable even at `32–48 px` notification toast size (sourced from `public/coldasile`).
  * Distinct silhouettes & accessories (glasses, caps, beanies, hoop earrings, sunglasses, facial hair, unique hair styles).
  * **Color-coded backdrops by circle:** Warm peach/pink (**Family**), lavender (**Friends/Close**), sky blue (**Work/Clients**), mint (**Vendors/Delivery**), neutral gray (**Bank/Automated/Spam**).
  * **Mood-reactive variants (stretch polish):** 2–3 expression tags (`happy`, `annoyed`, `worried`) swapped cleanly from `ai/` trust/relationship tier.

### 4.2 Consequence System & GTA VI–Style Notification Center (`src/engine/consequences/`)

Modeled directly on the **GTA VI HUD/toast grammar** (right-side cash delta stack and bottom-right Yasmani-style avatar payout banner), every meaningful action surfaces **immediately, deterministically, and without blocking gameplay**:

* **Dual-Zone Presentation:**
  * **Right-Side Delta Stack (`+$...` / `-$...`):** Shows live **Money** deltas in **green** on gain and **red** on loss, paired with compact **Relationship** & **Reputation** delta ticks and currency/badge icons.
  * **Bottom-Right Avatar Toast Bar (Yasmani-Style):** Compact dark pill with circular **iFruit-style avatar** (from `public/coldasile`), sender/system label, and 1-line outcome (e.g., *"Yasmani · Bucked You \$122,760"*, *"Lease Autopay · Paid \$1,450"*, *"Garage Van · Parked at Bay 1"*). Stacks cleanly (`max 3` visible, oldest collapses to counter) and logs to **Zuno OS → Activity**.

* **Relationships — 5-Tier GTA VI Knockoff Icons (Not 4):**
  * Expands the 4-icon demon/angel spectrum into **5 distinct tiers** with thick dark outlines and readable silhouettes:
    1. **Rival / Hostile** (deep violet/crimson horned scowl)
    2. **Strained / Cold** (amber-orange horn frown)
    3. **Neutral / Acquaintance** (flat slate/yellow horn expression)
    4. **Trusted / Close** (warm cream/white happy horn-smile)
    5. **Devoted / Halo Ally** (bright haloed cream/gold smile)
  * Each relationship shift triggers a directional **green** (up) or **red** (down) delta badge + optional brief note in the notification center.

* **Reputation — GTA VI Knockoff Icons (Distinct Twist):**
  * Tracks **Street/Market Reputation** (`-100` to `+100`) using a **knockoff badge set with a different silhouette/color twist** from Relationships (e.g., **hex/shield signal crests** instead of horn-heads: *Blacklisted*, *Sketchy*, *Unknown*, *Respected*, *Iconic*—shifting **green** on rep gains and **red** on rep hits).
  * Drives Day-Job promotions, loan APRs, client inbound leads, and Era 2 hiring pools.

* **Non-Crazy Important Notification Center (Vehicles & World State):**
  * Acts as the single feed for grounded operational alerts—never spammy per-frame noise:
    * **Vehicles & Fleet:** Delivery arrived at curb, van/forklift towed or low-fuel, cargo loaded/unloaded, parking/bay assignment.
    * **Power & Hardware:** Circuit approaching `80%` (`1,152 W`), breaker tripped, UPS on battery, thermal throttle warning.
    * **Comms & Finance:** Missed call/voicemail, invoice paid, credit limit `80%`, upcoming rent/utility window.
  * **Token-Efficient Sim Contract:** Emit **structured delta events** (`{ kind, delta, tierBefore, tierAfter, actorId, ts }`) from `commands.ts`; UI renders icons/colors locally with zero LLM calls.

### 4.3 Full Map System, Guided GPS & Filter Drawer (`src/engine/map/` + `src/engine/ui/hud/mapIcons.ts`)

Inspired by GTA VI's world/pause map + turn-by-turn navigation, the **Full Map (`M` / Touchpad / Options → Map)** pairs with the bottom-left minimap so you always know **where to go and what to do next**:

* **Interactive Full Map Canvas:**
  * Smooth pan, zoom (garage interior → district → full metro/county), **3D map rotation toggle**, quick **Center on Player**, **Clear Waypoint**, and **Fast/Auto-Drive** (optional cinematic auto-drive to a set destination when toggled in Settings/Gameplay).
  * **Location Info Card (Hover / Select):** Shows venue name, open/closed hours, distance & ETA, parking/loading bay status, active perks, and **carry/inventory value preview** (e.g., *"Pawn/Hardware Shop · Buyback ready"*, *"Active Lease · Due in 3d"*).

* **Guided GPS ("GPS Telling You What to Do"):**
  * **Smart Objective Routing:** One-click *Route to Next Step* automatically picks the highest-priority real task (e.g., *"Unpack Crate at Bay 1"*, *"Pay Power Bill Before Shutoff"*, *"Clock In at Day Job"*, *"Meet Boss (B)"*) and draws the live GPS breadcrumb line + optional 3D floor/road chevrons.
  * **Turn Indicators & Audio Cues:** Optional upcoming turn badge (`Turn Left in 120 m`), subtle GPS chime/voice tone (configurable in UI/Audio settings), and dynamic rerouting when you miss a turn.

* **Filter Options (Bring You Straight to What You Need):**
  * **Quick Filter Pills (One-Tap All-Around Highlighting):** *Clothing Stores*, *Barber & Personal Care*, *Hardware & Racks*, *Banks & ATMs*, *Day Job & Clients*, *Food & Coffee*, *Properties & Leases*, *Vehicles & Chargers*, *Pawn / Collectibles / Fences*, *Story, Sidequests & Staff Monograms*.
  * **Multi-Select Filter Drawer + "Nearest Match" Button:** Filter by category, open-now status, or *Set GPS to Nearest [Filter]* (dims non-matching blips so you can spot every clothing store or bank across the map at a glance).

* **GTA VI–Style Unique Map & Name-Based Mission Icons:**
  * **Visual Grammar (Thick-Outlined Badges):** Bold `2.5–3 px` scaled dark outlines over distinct shapes (rounded square, chamfered octagon, circle) with strict category color coding (**Gold** story/era beats, **Green Octagon** banks/leases/`$`, **Sky Blue** work/shops/utilities, **Peach/Coral** personal care/family, **Lavender/Purple** leisure/hangouts/sidequests, **Alert Red** breaker trips/overheating/shutoffs, **White/Neutral** gallery/vehicles).
  * **Name-Based Monogram Mission Icons:** Auto-generated badges for story contacts, sidequest givers, and staff meetings (`B` Boss, `LL` Landlord, `M`/`D` Parents, `Z` Zuno/Era milestone, `R` Backstory friend/rival; dynamic Era 2+ staff 1-on-1 badges with `Amber` / `Coral-Red` / `Mint` status rings; **missable sidequests** show a subtle sweeping **clock/expiry ring**).
  * **Every Map Object Has a Unique Icon:** Home/life fixtures, garage/compute hardware, fleet/equipment silhouettes (car, van, box truck, dolly, pallet jack, mega forklift), and neighborhood/city POIs.

### 4.4 Era Transition Cutscenes & Animated Logo Stingers (`src/engine/scripting/cutscenes.ts` + `eraTransitions/`)

Every **Era transition** (e.g., **Era 1: Garage & Paycheck → Era 2: First Lease / Startup Lab**, and subsequent 1.0 Eras) plays a **two-part live in-engine sequence** inspired by GTA VI's region/chapter transitions (such as *Keys to Gellhorn → Vice City* style framing and pacing, referenced around `9:15+` of `https://www.youtube.com/watch?v=O0TGMmuaaUE`):

1. **Animated Era Logo Stinger (`logo-intro/eraStinger.ts`):**
   * Full-screen kinetic emblem/wordmark animation for the **incoming Era** (custom vector/shader reveal, wipe/mask transition, typography lockup, and audio sting/chord swell—kept lightweight in-engine with zero heavy video blobs).

2. **Era Transition Cutscene (Live In-Engine):**
   * Seamless handoff from the stinger into a **dialogue or atmospheric montage cutscene** (loading keys, packing/handing over the old garage, arriving at the new space, dynamic lighting & camera tracks).
   * Respects the **skip rule** (subtle `Hold [Space / A] to Skip` after 1s; never blocks saves).

3. **Silent / Atmospheric & Dialogue Cutscenes (General Gameplay):**
   * **Silent / No-Dialogue Cutscenes (`3–8 s`):** First Morning / Boot Handoff, First Rack Power-On, Storm Blackout, Era Move-Out montage.
   * **Dialogue Cutscenes:** Quitting your day job, big client pitches, first hire / firing / hard 1-on-1s, landlord noise warnings, family visits, major sidequest finales—with subtle letterbox, shallow DOF nudge, `expressions.ts`, 1–2 line subtitles, voice barks, and optional choice wheel feeding `ai/` + **Consequence System**.
   * **Ambient "Soft" Moments:** Delivery drivers waving, coworkers muttering, rain on the roof—zero control theft.

### 4.5 GTA VI–Style Settings & Accessibility Menu (`src/engine/settings/`)

Accessible from **Pause Menu → Settings** (and persisted in saves/local storage with **Restore Default** and **Restore All**):

* **Control Scheme & Controller:** Tailored layouts (*On Foot*, *Focus/Bench*, *Land Vehicles*, *Forklift/Cargo*, *Camera*), **Default / Classic / Left-Handed** presets, look/aim sensitivity, deadzones, response curve (*Standard / Linear / Precision / Aggressive*), invert toggles (including **3D map rotation**), vibration/haptics strength, and **DualSense Adaptive Trigger** resistance.
* **Gameplay & Assists:** Optional **Auto-Drive** (*Off / Restricted / Unrestricted*), **Simplified Interactions** (hold-to-tap / tap-to-hold, hold-time multiplier, auto-focus assist), **Reduced Vehicle/Cargo Damage**, and **24h / 12h Clock**.
* **Display & Camera:** Motion blur strength, camera shake, camera bob, high-contrast shaders, FOV/comfort framing, and **dirty-flagged `CanvasTexture` / render-scale** presets.
* **UI, Navigation & Readability:** Text size, HUD & blip/icon scaling, minimap size/rotation, **GPS turn indicator + voice/tone toggle**, **granular HUD visibility** (toggle individual bars, toasts, prompts, clock), **Colorblind modes**, and **Subtitles/Closed Captions** (speaker names, background opacity, in-world vs. mission-only).
* **Audio:** Per-channel sliders (Master, SFX, UI, Voice/Calls, Radio/Music, GPS), **Mono Output**, and **Tinnitus Reduction**.

### 4.6 Minimap + GTA VI–Friendly HUD (`src/engine/ui/hud/` + `world/nav/`)

Clean, glanceable, controller-friendly, and gets out of your way when you're walking around:

* **Bottom-Left Rounded Glass Minimap:**
  * Translucent rounded-rectangle frame, crisp vector walls/roads, faint dim tint on rooms you aren't currently inside.
  * **Context-Aware Auto-Zoom:** Tight architectural floorplan **indoors** (racks, bench, doors, breaker panel, bed, bath, loading bay) → medium neighborhood radius **walking outdoors** → velocity-based pull-back + look-ahead when **driving** (cargo van, box truck, forklift).
  * **Human Need Micro-Bars:** Slim horizontal/curved strips hugging the bottom edge (**Energy/Sleep**, **Hydration/Hunger**, **Focus/Care**) plus a compact **Cash / Power Load %** pill that only brightens when cash runs low or load crosses `≥ 70%`.
  * **Live GPS Line:** Bright coral/cyan breadcrumb path inside the minimap mirrored by optional soft floor chevrons in 3D powered by the `0.28 m` dynamic A\* grid (`< 1 ms` update when furniture moves).
* **Friendly, Uncluttered HUD Principles:**
  * **Contextual Auto-Fade:** Fades to ~20–30% opacity while exploring calmly; brightens on value changes, phone peeks, or interaction focus.
  * **Non-Blocking Phone & Consequence Toasts:** Slide in cleanly with sender's **iFruit-style circular avatar** (from `public/coldasile`), 1-line preview, green/red delta badge where applicable, and `[Tab / D-Pad ↑]` jump shortcut.
  * **Single Glyph Language:** Auto-switches PC (`[E]`, `[Esc]`), Xbox (`[X]`, `[B]`), and PS5 (`[□]`, `[○]`).
  * **Focus Ring & Short Verb Prompts:** Clean highlight ring + 1–2 word verb (`Unpack`, `Flip Breaker`, `Talk`, `Call`, `Plug In`)—never paragraph tooltips over 3D space.
  * **Quick Radial Wheel (`Q` / `LB` / `L1`):** Smooth slow-mo backdrop (`0.25x` feel) for tools, phone, flashlight, and Overview mode.

### 4.7 More GTA VI–Inspired Systems ("Small Is Big")

Grounded, optional/ambient systems adapted to Cold Aisle's garage-to-datacenter world without bloating core 1.0 scope:

* **Vehicle Storage & Condition:** Fuel gauge, engine/chassis health, **trunk/bed loadout** (stash tools, spare PSUs, cable spools, boxes), lock/unlock, key-clone/jump-start mini-event if dead battery, and tow/impound recovery.
* **Pawn Shops, Collectibles & Scrap/Surplus:** Legitimate **hardware/collectible counters** (vintage CPUs, server badges, trading cards, rare scrap) vs. **gray-market surplus/fences** (decommissioned/unlabeled enterprise pulls that pay more or risk compliance heat if audited).
* **Heat / Compliance Profile (Grounded Enterprise Twist):** Instead of 6-star police shootouts, zoning/HOA/OSHA/utility inspectors track **what they actually saw** (noise after 10 PM, unpermitted rack stack, exposed high-voltage wiring, van blocking curb)—shake heat by swapping vehicles, cleaning the bay, paying permits, or keeping a low profile.
* **Contextual Greet / Pitch / Pushback:** RDR2/GTA-style quick social verbs around town and offices (`Greet`, `Compliment`, `Pitch`, `Haggle`, `Brush Off`, `Escalate`) tied to your **Personal Care Buff** and **5-tier Relationship**.
* **World Micro-Activities & "Focus" Moments:** Quick basketball/hoop toss or coffee break outside for stress/Focus recovery, **photo/camera-roll marketing** (snap clean cable management for organic reputation), **sticky-note rack reminders**, **porch delivery photos**, and **low-pass rain/interior audio ducking**.

### 4.8 Other Core "Small Things" & Realism Polish

* **Character & Company Customization (`04-character`, `05-mirrors-cameras`):** Male/Female, name, pronouns, hair/eyes/skin/face/body/outfits, **company name + custom logo upload** (desk wallpaper, rack badges, box labels, invoices, custom hardware). Working mirror + phone camera saving to **Zuno OS Gallery**.
* **Radial Tool Belt (`12-tools-equipment`, Keys `1–9` / D-Pad):** Flashlight, Smartphone, Tablet, Screwdriver / Power Driver, Cable Crimper / Labeler, Electric Air Duster, Box Cutter / Flattener, Dolly, Pallet Jack, Mega Forklift, Thermal Scanner, Multimeter.
* **Movable Everything + Auto-Arrange (`21-auto-arrange`):** Every desk, bed, shelf, lamp, rack, and plant lives inside `GameState.roomLayout` with one-click **Optimal Position**, `Powered off` staging list, and single-click Undo.
* **Leisure vs. Grind Tradeoffs (`10-leisure-lifestyle`):** OLED TVs, gaming PCs, Hi-Fi speakers, acoustic panels, LEDs, art, plants, espresso bars.
* **RDR2 / GTA-Style Living NPCs (`src/engine/ai/`):** Episodic memory + org morale + witness gossip; contextual verbs (`Greet`, `Praise`, `Coach`, `Reprimand`, `Antagonize`, `Defuse`, `Negotiate`).
* **Phone & Daily Life Micro-Touches:** Missed calls & voicemails, bank/security SMS alerts, delivery tracking + porch photo, phone music/radio bar (`Midnight_Meridian.mp3`), camera roll → marketing loop.
* **Physical Environment & Tactile Juice:** Mail & sticky notes, trash/clutter buildup, weather/power surges, sagging cables, thermal shimmer, fogged mirror, RPM-scaled HRTF fan noise, neighborhood life, signature chimes & low-pass audio ducking.
* **Safety & Dev QoL:** **Web Locks API** (`BroadcastChannel` warning), **3 save slots + rolling auto-backups + JSON export/import**, **God Mode drawer (`G`)**.

### 4.9 Whole-Game Sidequests System (`src/engine/scripting/sidequests.ts` + `src/games/coldaisle/data/sidequests/`)

Optional **in-game sidequests** that run across **every Era** (Era 1 Garage → Era 2 Lab → Era 3+ Datacenter). They never block the main progression path, **some are permanently missable**, and **choices echo forward** into later Eras.

* **Core Contract (Deterministic, Zero Bloat):**
  * Lives alongside tutorials on `scripting/quests.ts` and mutates strictly via `commands.ts` (`START_SIDEQUEST`, `ADVANCE_SIDEQUEST`, `COMPLETE_SIDEQUEST`, `EXPIRE_SIDEQUEST`).
  * Tracks `id`, `eraRange`, `availabilityWindow` (`permanent | timedDays | beforeEraTransition | reputationGate`), `isMissable`, `stage`, `expiryTs`, `choices[]`, and `worldFlags[]`.
  * **Fair Missable Signposting (Zero Unfair Silent Fails):** Missable sidequests trigger via an inbound **call/text** (with an inline *Accept / Remind Later / Decline* card) and display a subtle **sweeping clock ring** around their **name-based monogram or category icon** on the minimap/full map (`4.3`). Ignoring them past the deadline expires them cleanly with a realistic follow-up text (e.g., *"No worries, I hired someone else"* / *"Auction sold"*).

* **Three Sidequest Types:**
  1. **Immediate-Impact One-Offs (Now):** Fast cash, free/discounted tools, rare parts, relationship jumps, or stress relief (e.g., fixing a neighbor's router or clearing a jam).
  2. **Missable Window Arcs (Gone If You Skip):** Tied to a specific day, storm, Era, or NPC call window—missing them permanently locks out a unique reward, contact, or outcome while keeping the main story playable.
  3. **Slow-Burn Domino Arcs (Later Payoff):** Small favors or risky calls made in **Era 1** that quietly pay off **in Era 2, Era 3, or endgame** (e.g., loyal early-hire recruit, permanent wholesale hardware discount, friendly utility/inspector leniency, VIP enterprise intro, or extra reputation/trophy routes).

* **Starter Sidequest Roster (Cross-Era Examples):**
  * **Era 1 — *Mom's Dead Router* (Missable before Era 2 move-out · Impact: Now + Later):** She texts a blurry photo (`public/coldasile`). Drive over with a spare cable/tool or ignore her. Doing it boosts Family **5-tier Relationship** + unlocks a wholesome family backup-cash safety net in tough months.
  * **Era 1 — *The Midnight Auction Rig* (Missable — 48h window · Impact: Now):** Backstory friend calls about a decommissioned workstation at a local liquidation lot. Win/haggle using your **Personal Care Buff** for cheap early VRAM—or risk a sketchy PSU / gray-market compliance heat.
  * **Era 1 — *Neighbor's Quiet Hours* (Missable if left on Read · Impact: Later):** After your first loud rack night, a neighbor texts complaining about fan hum. Install acoustic foam / offer free Wi-Fi help → **prevents HOA/noise compliance heat** later; antagonize them → recurring inspection complaints in Era 1–2.
  * **Era 1 — *Coworker's Side Hustle* (Domino → Era 2):** Help a burned-out coworker fix their small-business site or mentor them during lunch. Leave on good terms when you quit, and they apply as a **loyal discounted first hire** in Era 2 with pre-built trust!
  * **Era 2+ — *Storm Surge Rescue* (Timed Live Event):** A local clinic or indie studio calls during a California blackout needing emergency rack hosting. Successfully absorb the load on your UPS/3φ PDUs for a huge **Reputation crest jump** and a recurring enterprise retainer.
  * **Era 2+ — *Vintage Silicon Collector* (Multi-Era Chain):** Track down rare decommissioned CPUs/server badges across pawn/surplus shops for unique office display pieces, cash, and hidden late-game trophies.

### 4.10 Self-Using Your Own AI (Personal & Company Mode, Whole-Game) (`19-ai-models-market/internalUse`)

Your trained models aren't just numbers on a market leaderboard you sell to strangers. Across **Era 1, Era 2, and every later Era**, you can toggle **any deployed model you own** into **Internal / Self-Use Mode** so your own AI actually helps run **your life and your company**.

* **Where It Lives:** A dedicated **`Internal AI` tab** inside **Zuno OS** and a compact **`Ask My AI` button** on your **held 3D Phone**—always tied to a real deployed model sitting on your actual hardware.

* **Scale by Era (What Your Own AI Can Actually Do):**
  * **Era 1 — Personal Assistant (Garage Scale):**
    * **Smart Reply Assist (Comms):** Suggests tone-safe draft tags when replying to landlord, boss, or client texts/calls (reduces accidental relationship drops).
    * **Finance & Bill Radar:** Projects end-of-month electricity (`kWh × PUE × 19.88¢/kWh`), flags sneaky subscription drains, and recommends loan payoff timing.
    * **Breaker & Thermal Guard:** Warns earlier before hitting `80%` NEC continuous load (`1,152 W`) or fan dust overheating, plus suggests the exact rack/GPU tweak.
    * **Dataset Clean Assist:** Speeds up dataset prep and highlights obvious overfitting spikes during training runs.
  * **Era 2+ — Company Operations Copilot (Startup & Datacenter Scale):**
    * **Support Ticket & Bug Triage:** Automatically handles routine customer issues, cutting churn and freeing your time/staff for higher-tier builds.
    * **Staff Productivity & Morale Helper:** Assists hired techs with diagnostics and SOP lookup (small work-speed boost + reduced burnout when paired with fair leadership).
    * **Hiring & Applicant Screening:** Summarizes candidate strengths, red flags, and wage expectations (faster interview flow; smarter models give more accurate ratings).
    * **Power, PUE & Anomaly Forecasting:** Predicts storm-surge/heatwave cooling spikes and flags failing PSUs/fans *before* downtime hits.
    * **Marketing & Gallery Copy:** Turns your Zuno OS Gallery photos into higher-converting launch posts and client pitch decks.
    * **Research & Eval Acceleration:** Drafts test suites and surfaces bottleneck hints for your next model generation.

* **Honest Real-World Tradeoffs (Compute Isn't Free):**
  * **Dedicated Allocation Slider (`0% – 50%` internal compute):** Every watt and GPU slice running *your own AI* is compute **not** earning direct customer API revenue—forcing real choices between short-term cash vs. long-term efficiency/safety.
  * **Quality Scales With Model Tier (Real Hallucination / Error Risk):**
    * *Early Era 1 Tiny Model:* Cheap to run, helpful for basic checklists, but occasionally **hallucinates** (slightly off electricity forecast, awkward reply suggestion, missed dust alert).
    * *Mid/Era 2 Specialized Model:* Reliable diagnostics, solid ticket triage, clean scheduling help.
    * *Frontier Era 3+ Custom Model:* High-accuracy automation, real competitive edge over rivals, deep anomaly forecasting—until you need even more racks to serve both yourself and your customers.
  * **Deterministic Privacy & Zero Token Waste:** Simulated entirely through structured quality/accuracy formulas inside `19-ai-models-market` + `commands.ts`—**zero runtime external LLM API calls required**.

## 5. How Getting to Era 2 Works ("Leaving the Garage Behind")

Era 2 is your **first true company milestone** — moving from *"person with a day job and servers in their garage"* to *"independent AI startup in a dedicated space."*

### 5.1 Clear Progress Track (Visible on Zuno OS → Career / Goals)

| Gate | Exact Requirement | Why It Matters | 
| ----- | ----- | ----- | 
| **1. Revenue Crossover** | AI recurring revenue averages $\ge 100\%$ **of your Day-Job shift wage** for 3 consecutive in-game days *(no lucky 1-hour spike)* | Proves you can actually afford to quit without going broke next rent cycle | 
| **2. First Shipped Model** | At least **1 deployed model** meeting Era 1 quality & uptime baseline in the 2026 market | Teaches the full brainstorm → clean → train → release loop before scaling | 
| **3. Power / Space Pressure** | Either hit $\ge 80\%$ **load** on your garage `15A/120V` circuit ($\ge 1{,}152\text{ W}$) **OR** install your first **24U rack** | Introduces real-world NEC 80% limits & cooling pressure naturally | 
| **4. Financial Runway** | Cash + available credit covers **1st month's lease + deposit** on an Era 2 space *(Duplex / Smart Condo / Small Office + Loft)* | Teaches budgeting, banking relationship & loan/credit choices | 

*(Note: Quitting your day job early is **allowed** once you click it in Zuno OS — you're warned if AI revenue is still below 100% of bills, keeping the sandbox honest instead of artificially locked.)*

### 5.2 The Era 2 Transition Sequence (No Progress Lost!)

When you trigger **Move Up to Era 2** from Zuno OS (after locking in your new property via **`09-properties-living`** & **`06-banking-credit`**):

1. **Quit-Your-Job Moment (Call / Dialogue Cutscene + Consequence Delta):** Final conversation with your boss (respectful notice vs. burning bridges — feeds `ai/` memory, **5-tier Relationship**, **Reputation**, and green/red toast). Chord swell, family/friend congratulation texts & calls, Zuno OS banner, **`Out of the Garage`** trophy.
2. **Era Stinger & Cutscene Handoff:** **Era 2 Animated Logo Stinger** → live in-engine moving-day cutscene → choose **Hire Movers** or **Haul Yourself**. All owned racks, parts, saved `roomLayout` props, leisure items, trained models, **internal AI allocations**, customers, bank/credit score, cash, loans, calls/texts history, **active/completed sidequest flags**, and active bills carry over **100% intact** (any unaccepted Era-1-only missable sidequests close gracefully with follow-up texts).
3. **What Unlocks Immediately in Era 2:**
   * **3-Phase Power & Higher Ceilings:** `20A/120V` & 3φ `208V` PDUs (`5.7 → 8.6 kW/rack`), unlocking proper **`24U` / `42U`** racks and early aisle containment.
   * **First Staff Hiring (`18-staff-social` + `ai/` + Monogram Map Icons):** Shaped by **External Reputation** (plus any loyal coworker recruit unlocked via Era 1 sidequest!); hires get **iFruit-style avatars**, **monogram map/meeting icons**, 1-on-1s, and task delegation.
   * **Company-Level Self-Use AI:** Expands your personal assistant into **support triage, applicant screening, staff assist, PUE forecasting, and marketing drafts** (`4.10`).
   * **Expanded Tools & Fleet:** Cargo van / box truck, **Pallet Jack**, faster shipping tiers, early **Custom Designer (`13-custom-designer`)**.
   * **Skill Tree Opens:** Era 2 skill tree branches inside Zuno OS.
   * **Live 3D Main Menu Upgrades Automatically:** Orbits your **new Era 2 office/lab**.

## 6. Wave 2 Definition of Done (Checklist for Claude)

* [ ] **Token-Efficient Build Discipline:** Low/concise thinking default, scoped file reads, compressed state snapshots, stop-on-green escalation gate (no 10-minute thinking loops).
* [ ] **Boot Flow:** Cold Aisle unique `bootIntro/` using `~/public/SPARK` → Live 3D Main Menu → New-Game Wizard → Garage House spawn with zero stutter (`compileAsync` hidden behind intro).
* [ ] **Controls:** Walk/Carry, Focus (`E`/Click), Overview (`Tab`) all work smoothly on **PC, Xbox (`trigger-rumble`), and PS5 DualSense (`WebHID` + safe reset on close)** — `Esc` always unlocks cleanly.
* [ ] **Zero Tutorial Bugs:** Pressing `E` at the Bench transitions cleanly into Focus Mode and advances the tutorial via `commands.ts` (Playwright E2E verified).
* [ ] **Physical Loop:** Needs, personal care buff, permanent bank lock, bills, Day Job, `shippingQueue` + Jolt boxes, hold-to-disassemble ring, always-on Pre-Builts, NEC 80% `1,440 W` breaker trips, Zuno OS + 3D phone, GPS waypoints, and Sleep/Time-Skip all wired end-to-end.
* [ ] **Calls, Texts, Avatars & Cutscenes:** `comms/` loads phone assets from **`public/coldasile`** (with peak-safe gain trim), supports **voice calls (voices, voicemails, story choices)** + **texts** with Day 1 backstory threads, typing/read receipts, attachments, action cards, reply chips feeding `ai/`, **iFruit-style circular 3D avatars**, and both **silent** and **dialogue** in-engine cutscenes.
* [ ] **Consequence & Notification Center:** GTA VI–style green/red **Money** deltas, **5-tier Relationship** knockoff icons, **Reputation** knockoff icons, Yasmani-style avatar toasts, and grounded **vehicle/power/finance** notifications.
* [ ] **Full Map, Guided GPS & Filters:** Interactive map (`M`), one-click objective routing + turn cues, category/store filter pills (clothing stores, banks, hardware, etc.), and **Nearest Match** GPS routing.
* [ ] **GTA VI–Style Settings & Micro-Systems:** Granular Controls/Camera/Display/UI/Audio/Accessibility settings (with Restore Default), vehicle storage & condition, pawn/surplus trading, and grounded compliance heat.
* [ ] **Sidequests (Whole-Game, Missable & Impactful):** `sidequests/` wired to `commands.ts`, `comms/`, and `map/` with fair expiry signposting (sweeping clock ring + follow-up text), immediate and cross-Era domino flags persisting across Era transitions.
* [ ] **Self-Use Internal AI (Whole-Game):** `Internal AI` Zuno OS tab + Phone `Ask My AI` button allowing deployed player models to serve personal & company tasks with real compute/watt allocation tradeoffs and tier-based accuracy/hallucination risk (deterministic, zero runtime LLM calls).
* [ ] **Era Transitions:** Every new Era ships with an **animated logo stinger** + **in-engine cutscene** handoff.
* [ ] **GTA VI–Style Minimap & Unique Icons:** Bottom-left rounded glass minimap with auto-zoom, human need micro-bars, non-blocking avatar toasts, **unique thick-outlined category-coded icons for every map entity**, and **name-based monogram mission/staff meeting/sidequest icons** with urgency & expiry rings.
* [ ] **Era 2 Bridge:** All 4 readiness gates visible in Zuno OS; quitting day job, moving to an Era 2 property, keeping all saves/models/internal AI/cash/comms/sidequest flags, and unlocking first hire + `24U`/`42U` 3φ power all pass automated soak + manual check.
