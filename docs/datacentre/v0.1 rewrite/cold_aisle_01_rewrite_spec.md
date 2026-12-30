# Cold Aisle — Full `0.1` Gameplay Loop Rewrite Spec (Era 1 → Era 2)

**Companion to:** `COLD_AISLE_MASTER_PLAN_v7.md` (**SPARK** Shared Engine + **Cold Aisle 1.0**)

**Date:** Dec 30, 2026 · **Purpose:** Exact, build-ready blueprint for **rewriting the `0.1` gameplay loop from the ground up** in Wave 2 (`0.2 → 0.4`) instead of patching over `0.1`'s flat room, instant boxes, and broken `E`-to-Bench tutorial.

## 0. What Gets Kept vs. What Gets Replaced

| Keep from `0.1` / `0.2` (Do NOT Rewrite) | Rewrite From Scratch on SPARK (Wave 2) | 
| ----- | ----- | 
| `sim/schema.ts`, `sim/rng.ts` (`Mulberry32`), `sim/commands.ts`, `sim/invariants.ts`, `sim/pathfinding.ts` (`0.28 m` A\*) | Entry flow: **Cold Aisle × SPARK `bootIntro/` → Live 3D Main Menu → New-Game Wizard** | 
| All 24 scaffolded engine folders (`sim/engines/01..24/`) | First-person player loop inside the **half-home / half-server California Garage House** | 
| God Mode drawer (`G`), `Midnight_Meridian.mp3` (`0.22` trim), `0.1 → v2+` save migrations | **3-mode non-trapping controls** (Walk/Carry · Focus · Overview) + PC/Xbox/PS5 haptics | 
| 200+ trophy definitions, 25 inline icons, `economy.md`, `prompt-phrases.md` (330 phrases) | **Shipping + Jolt physical boxes + hold-to-disassemble ring + always-on Pre-Builts** | 
| `BLOCKERS.md` & reference sheets in `/docs/datacentre/references/` | **Contextual ask-before-skip Tutorial engine** (kills the Dec 29 `E`-to-Bench bug permanently) | 
| — | **Phone Messages (`comms/`), iFruit-style avatars, Cutscenes (`scripting/cutscenes.ts`), GTA VI–style Minimap + unique map/mission icons** | 

> **Golden Rule:** Every single button, 3D click, OS app, phone tap, message reply, and NPC talk goes through `sim/commands.ts` (`validate → apply → emitReaction`). **Zero direct state mutations. Zero silent clicks.**

## 1. Story (Era 1: "The Garage & The Paycheck")

You don't wake up as a billionaire datacenter CEO. You wake up in **2026 California** in a cramped, sunlit **Garage House**—half bedroom/bathroom/kitchenette, half oil-stained single-car garage with one rattling desk PC and a single `15A/120V` wall circuit (`1,440 W` continuous safe / `1,800 W` peak).

### Opening Arc (Playable in 60 Seconds — Light, Atmospheric Intro)

1. **The Spark (`bootIntro/` → Menu → Wizard):**
   * Cold Aisle's unique **SPARK** boot intro fires (server rack power-up, coral/white ribbon fold `S` assembling with LED sweep → dissolves straight into your sunlit California garage).
   * Quick **New-Game Wizard**: Name, gender/body/hair/outfits, pronouns, **Company Name + optional custom logo upload**, **Backstory** (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, or *Repair Hustler* — each gives tiny realistic starting perks like a free power driver or slightly higher Day-Job wage), and **Permanent Bank / Credit Union** choice (*Community Credit Union*, *National Megabank*, *Tech-First Online Bank*, or *Startup Venture Bank* — **locked for the whole game!**).

2. **The Reality Check (Day 1 Morning):**
   * A short **silent in-engine morning beat** (sunlight drifting across the garage floor, dust motes, desk PC spinning alive) eases straight into your first-person view.
   * You wake up with real human meters (**Hydration, Hunger, Hygiene, Sleep**) and a phone already holding **2–3 weeks of lived-in backstory texts** (family, old coworker, landlord, best friend), plus fresh notifications: **rent is due**, **electricity is `19.88¢/kWh`**, and your starter bank balance won't cover a single GPU cluster.
   * To keep the lights on, you work a **real 9-to-5 Day Job** (*Electronics Clerk*, *IT Helpdesk*, *Warehouse/Forklift*, *Rideshare/Delivery*, or *Junior Dev*) while running your first tiny AI training jobs at night in the garage.

3. **The Hook (Crossing the Line):**
   * At first, your **Day Job pays ~90–100%** of your bills and your tiny garage rig earns pennies (`10%` of shift wage).
   * You watch the ratio climb — **`10% → 40% → 75% → 100%+`** — every time you ship a real part, wrestle a Jolt box through the garage door, snap in a cable, dodge a `1,440 W` breaker trip, clean up your data, and release a smarter model into the **2026 AI market** (competing for **customers & revenue only** against realistic frontier & local models).
   * **The Era 1 Climax:** The moment your AI revenue consistently beats your paycheck — and you finally **quit your day job** (short dialogue cutscene option with your boss or clean notice via phone, chord swell, family/friend text pings, Zuno OS banner, trophy!).

## 2. How It Works (The Rewritten Core Loop)

Every real minute of Era 1 runs smoothly on SPARK's **`10 Hz` deterministic sim** + **`60–120 Hz` interpolated render**:

### 2.1 Entry & Session Flow

1. **`src/engine/logo-intro/`** plays Cold Aisle's unique **SPARK** animation (loading master logos from `~/public/SPARK`) while `shell/boot/prewarm.ts` silently runs `compileAsync`, loads critical GLB/KTX2 assets, wakes Jolt Worker, and warms `AudioContext`.
2. **Live 3D Main Menu** orbits your actual active save's garage/datacenter (no static wallpaper). Pressing **Continue** glides smoothly down behind your player's eyes with zero black cut.

### 2.2 The 3-Mode Non-Trapping Control Loop (`input/` + `camera/`)

Fixes the #1 complaint from `0.1` ("the controls suck ass"):

* **Walk / Carry Mode (`WASD` + mouse look):** Walk freely through house & garage, pick up boxes/parts with spring-damped carry physics, drive vehicles/forklifts, talk to NPCs. Pointer lock **never traps you** — `Esc` or tab blur always releases cleanly with a drag-orbit fallback.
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

5. **Train, Test & Ship (`19-ai-models-market` + `17-os-devices`):**
   * Open **Zuno OS** on your desk monitor (dirty-flagged `CanvasTexture` while walking → crisp DOM/React overlay in Focus Mode) or pull out your **held 3D Phone / Tablet**.
   * Brainstorm → clean dataset → train → stop at peak → deploy to start earning real recurring revenue.

6. **Bills, Credit & Sleep (`06-banking-credit`, `07-bills-utilities`, `03-time-sleep`):**
   * Pay Rent, Electricity (`kWh × PUE × CA 19.88¢/kWh`), Water, Internet, Phone, Trash, Fuel/Insurance, Groceries. Missed bills escalate into late fees → throttling → shutoff!
   * Use **Credit Cards** or **Equipment/Personal Loans** (tied to your permanent bank's perks & 300–850 credit score) to bridge cash flow.
   * **Sleep / Time-Skip** (`1h / 4h / 8h / Next Morning / Next Delivery`) with fade clock sweep, wake-up summary, and optional **"Let the Game Decide"** autopilot for routine errands.

## 3. Tutorials (Replacing the Broken `0.1` 13-Step Flow)

### Why `0.1` Broke (and Why the Rewrite Kills It Permanently)

In `0.1`, pressing **`E`** during the tutorial to reach the Bench failed because the tutorial listened to ad-hoc UI state instead of the real interaction contract.

In the rewrite, tutorials live inside **`src/engine/scripting/quests.ts`** + **`src/games/coldaisle/sim/engines/20-tutorials/`**:

1. **Single Source of Truth:** Tutorial step completion fires **only** from `commands.ts` post-apply events (e.g., `ENTER_FOCUS_MODE(targetId: "bench_01")`, `BOX_UNPACKED`, `PART_SEATED`). If a player presses `E` on the Bench, the real `interactables.ts` prompt highlights it, transitions `camera/brain.ts` to Focus Mode, dispatches the command, and the tutorial advances automatically—**it cannot desync**.
2. **Play First, Never Wall-of-Text:** Short contextual micro-tutorials trigger the *first time* you actually encounter a system (Bench, First Delivery, First Breaker Trip, First Bill, First Day-Job Shift, First Personal Care Buff, First Hire/1-on-1). Zero 13-step forced hallway!
3. **Always Ask Before Skipping:**
   * Every tutorial offers a clean **Skip** action that **always asks once** before confirming:
     > *"Skip this tutorial? You can replay anytime in **Zuno OS → Help**. New 2.0 features will still introduce themselves."*
   * No silent accidental skips, and fixing the dropped `settings.tutorial` bug from `0.1` keeps your choice persisted cleanly across saves.
4. **Input-Aware Prompts:** Prompts automatically show the right icon from `input/devices/gamepad/glyphs.ts` — **`[E]`** on PC keyboard, **`[X]`** on Xbox, **`[□]`** on PS5 DualSense, or tap button on touch.

## 4. Small Things (All Systems & Details That Make It Feel Alive)

These are the exact details that turn a basic tycoon into a handcrafted, living world—kept **game-agnostic in `src/engine/` (`SPARK`)** and populated with Cold Aisle data in `src/games/coldaisle/`.

### 4.1 Phone Messages App & Backstory System (`src/engine/comms/` + `src/games/coldaisle/data/messages/`)

Messaging runs as its own event-driven **comms engine** wired into `sim/commands.ts` and `src/engine/ai/`:

* **Thread & Message Engine (`comms/threads.ts`):** Persistent threads with `participants[]`, `messages[]`, `unreadCount`, `isPinned`, `isMuted`, `typingState`, and `category` (`family`, `friends`, `work`, `vendor`, `landlord`, `client`, `bank`, `spam`).
* **Real-Time Pacing & Read Receipts:** NPCs move through `queued → typing ("...") → delivered → read`, scaled by `timeScale` (`1x–100x`). Leaving your landlord, boss, or a staff member on *Read* for 2 in-game days slightly nudges `ai/` trust downward.
* **Rich Message Payloads:**
  * Plain text + reactions (thumbs up, heart, laugh, `??`)
  * **Photo/image attachments** (delivery porch proof photos, Mom's blurry broken Wi-Fi router photo, boss schedule photo)
  * **Action cards** (inline *Pay Rent*, *Accept Overtime*, *Track Package*, *Set GPS Waypoint*)
  * **Voice notes** (compact waveform + audio/transcript for hands-full moments)
  * **Reply chips (2–3 quick options):** Tone-coded (`Warm`, `Neutral`, `Short/Blunt`, `Professional`, `Pushback`) that dispatch through `commands.ts` and update `ai/` episodic memory & relationship score.
* **Trigger Rules (`comms/triggers.ts`):** Threads unlock from **Day 1 backstory**, time-of-day, sim events (breaker trip, missed bill, late shift, first model launch), or relationship thresholds.
* **GTA VI–Style Day 1 Backstory Inbox (Already Lived-In):**
  * **Mom / Dad / Sibling:** Checking if you're unpacked, teasing about electricity bills, asking when you'll visit, Dad mentioning an old toolbox he left in your trunk.
  * **Family / Garage Group Chat:** Light banter, a birthday reminder, jokes about your PC sounding like a jet engine.
  * **Current Boss & Coworker:** Covered shifts, petty work drama, Tuesday reminder.
  * **Landlord:** Polite-but-firm note about the `15A` garage outlet, trash day, and quiet hours after 10 PM.
  * **Best Friend / Rival:** Tied directly to your chosen backstory (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, *Repair Hustler*); reacts when you quit your job or hit Era 2.
  * **Realism Noise Threads:** Carrier alerts, bank fraud checks, delivery SMS updates, and occasional obvious spam/scam texts (delete/block or ignore).
* **iFruit / GTA VI–Style Family & Contact Avatars:**
  * Stylized **3D clay/sculpted floating head-and-shoulders busts** inside crisp circular badges with **soft pastel gradient backdrops**, clean white rim, and subtle drop shadow—readable even at `32–48 px` notification toast size.
  * Distinct silhouettes & accessories (glasses, caps, beanies, hoop earrings, sunglasses, facial hair, unique hair styles).
  * **Color-coded backdrops by circle:** Warm peach/pink (**Family**), lavender (**Friends/Close**), sky blue (**Work/Clients**), mint (**Vendors/Delivery**), neutral gray (**Bank/Automated/Spam**).
  * **Mood-reactive variants (stretch polish):** 2–3 expression tags (`happy`, `annoyed`, `worried`) swapped cleanly from `ai/` trust/relationship tier.

### 4.2 Cutscenes — With & Without Dialogue (`src/engine/scripting/cutscenes.ts` + `camera/brain.ts`)

100% live **in-engine** using your real lighting, customized character, outfits, and room layout (zero pre-rendered video bloat keeping initial load `< 30 MB`). Built on one shared JSON/TS track runner (`cameraKeys[]`, `actorMarks[]`, `animTriggers[]`, `audioCues[]`, `dialogueLines[]`, `letterbox`):

* **Silent / No-Dialogue Cutscenes (Pure Atmosphere, `3–8 s`):**
  * **First Morning / Boot Handoff:** Sun creeps across the garage floor, dust motes float in the light shaft, desk PC spins alive, camera eases into first-person view.
  * **First Rack Power-On:** Breaker flips → sequential amber-to-green LED cascade → fiber pulse ripples up the chassis → slow pull-back showing your glowing corner.
  * **Storm Blackout:** Rain hits the window, lightning flashes, lights drop, UPS strips glow amber, fans wind down.
  * **Era 1 → Era 2 Move-Out:** Quick montage—taping the final box, setting keys on the counter, headlights pulling out, echoing empty new space.
  * Subtle `Hold [Space / A] to Skip` hint fades in after 1 second.
* **Dialogue Cutscenes (Character Beats):**
  * Used for quitting your day job, big client pitches, first hire / firing / hard 1-on-1s, landlord noise warnings, and family visits.
  * Subtle letterbox bars, shallow DOF nudge, automatic over-the-shoulder / shot-reverse-shot framing synced to the active speaker.
  * Performance driven by `animation/character/expressions.ts` (eyebrows, head tilt, posture, gaze/blink) + crisp 1–2 line subtitles and tone-matched voice barks.
  * Optional mid-scene choice wheel (`Greet / Coach / Negotiate / Push Back / Walk Away`) feeding directly into `ai/` episodic memory & reputation.
* **Ambient "Soft" Moments (Never Steal Control):** Delivery drivers waving after dropping a crate, coworkers muttering after you miss a shift, or your phone buzzing on the desk while rain drums on the roof.

### 4.3 Minimap + GTA VI–Friendly UI (`src/engine/ui/hud/` + `world/nav/`)

Clean, glanceable, controller-friendly, and gets out of your way when you're walking around:

* **Bottom-Left Rounded Glass Minimap:**
  * Translucent rounded-rectangle frame, crisp vector walls/roads, faint dim tint on rooms you aren't currently inside.
  * **Context-Aware Auto-Zoom:** Tight architectural floorplan **indoors** (racks, bench, doors, breaker panel, bed, bath, loading bay) → medium neighborhood radius **walking outdoors** → velocity-based pull-back + look-ahead when **driving** (cargo van, box truck, forklift).
  * **Human Need Micro-Bars:** Slim horizontal/curved strips hugging the bottom edge (**Energy/Sleep**, **Hydration/Hunger**, **Focus/Care**) plus a compact **Cash / Power Load %** pill that only brightens when cash runs low or load crosses `≥ 70%`.
  * **Live GPS Line:** Bright coral/cyan breadcrumb path inside the minimap mirrored by optional soft floor chevrons in 3D powered by the `0.28 m` dynamic A\* grid (`< 1 ms` update when furniture moves).
* **Friendly, Uncluttered HUD Principles:**
  * **Contextual Auto-Fade:** Fades to ~20–30% opacity while exploring calmly; brightens on value changes, phone peeks, or interaction focus.
  * **Non-Blocking Phone Toasts:** Slide in neatly above the minimap / top-right with sender's **iFruit-style circular avatar**, 1-line preview, and `[Tab / D-Pad ↑]` jump shortcut.
  * **Single Glyph Language:** Auto-switches PC (`[E]`, `[Esc]`), Xbox (`[X]`, `[B]`), and PS5 (`[□]`, `[○]`).
  * **Focus Ring & Short Verb Prompts:** Clean highlight ring + 1–2 word verb (`Unpack`, `Flip Breaker`, `Talk`, `Plug In`)—never paragraph tooltips over 3D space.
  * **Quick Radial Wheel (`Q` / `LB` / `L1`):** Smooth slow-mo backdrop (`0.25x` feel) for tools, phone, flashlight, and Overview mode.

### 4.4 GTA VI–Style Unique Map & Name-Based Mission Icons (`src/engine/ui/hud/mapIcons.ts`)

Every single entity, location, and mission on the minimap and full GPS map gets its **own unique, high-contrast icon**—zero generic duplicate dots!

* **Visual Grammar (Thick-Outlined Badges):**
  * Bold thick dark outline (`2.5–3 px` scaled) over distinct container shapes (rounded square, chamfered octagon, circle) so icons pop on both sunlit daylight and dark-mode map tiles.
  * **Strict Category Color Coding:**
    * **Gold / Warm Yellow** — Story beats, Era milestones, VIP client meetings, special events
    * **Green Octagon (with `$` accent when buyable/payable)** — Banks, ATMs, leased/buyable properties, revenue drop-offs, cash deals
    * **Sky Blue** — Work, hardware/parts shops, utilities, transit, tools, garage services, active tech objectives
    * **Peach / Coral** — Personal care, clothes/barber, food/coffee, family/social hangouts
    * **Lavender / Purple** — Leisure, wellness, side hustles, optional hangouts, trophies/photo spots
    * **Alert Red (pulsing triangle/ring)** — Breaker trips, overheating racks, overdue shutoffs, urgent faults
    * **White / Neutral** — Saved gallery spots, notes/mail, doors, parked personal vehicles
* **Name-Based Monogram Mission Icons (Like GTA VI's `M7`, `Kx`, `W`, `S`, `V` Badges):**
  * Opening story missions and **every named NPC/staff meeting** render a stylized **bold monogram badge derived from their name or code**—automatically generated so every new hire gets an instant recognizable map marker:
    * **Opening / Story & Early Contacts:** `B` (Current Boss — Day-Job Shift / Quitting Talk), `LL` (Landlord — Lease/Noise Check-In), `M` / `D` (Mom/Dad — Family Visit or Drop-Off), `Z` (Zuno OS / Era Milestone Beat), `R` (Best Friend / Rival from your backstory).
    * **Dynamic Staff Meeting Beacons (Era 2+):** Whenever a hired employee needs a **1-on-1**, raise negotiation, burnout check-in, conflict mediation, or firing/offboarding talk, their monogram badge (e.g., `K7`, `AL`, `J`, `T`) pops up over their desk/meeting room with a subtle **status ring** (`Amber` = wants to talk, `Coral/Red` = urgent conflict/quit risk, `Mint` = idea/breakthrough ready).
    * **Client & Vendor Meetings:** Big-ticket pitches show a company monogram (e.g., `VX`, `N1`) in **Gold**.
* **Every Map Object Has a Unique Icon (Zero Generic Dots):**
  * **Home & Life:** Bed, Shower/Sink, Mirror, Fridge/Kitchen, Trash/Recycling Bin, Mailbox/Doormat, Leisure TV/Hi-Fi.
  * **Garage & Compute:** Workbench, Server Rack (`24U` / `42U` / `24U-2` variants), Breaker Panel (bolt), Active Delivery Crate (amber box), Staging/Unpowered Pile, Thermal Hotspot, Wi-Fi/Router Point.
  * **Fleet & Equipment:** Personal Car, Cargo Van, Box Truck, Dolly, Pallet Jack, Mega Forklift (each has its own distinct silhouette glyph + tiny parked/in-use tint).
  * **Neighborhood & City:** Day Job building, Hardware/PC Shop, Grocery/Coffee, Gym/Barber/Clothing, Bank Branch (permanent locked bank gets a subtle star/crown rim), Available Properties (`$` green octagon), Fuel/EV Charger, Loading Bay.

### 4.5 Other Core "Small Things" & Realism Polish

* **Character & Company Customization (`04-character`, `05-mirrors-cameras`):** Male/Female, name, pronouns, hair/eyes/skin/face/body/outfits, **company name + custom logo upload** (appears on desk wallpaper, rack badges, box labels, invoices, custom hardware). Working bathroom mirror + phone camera saving snapshots to **Zuno OS Gallery** (usable for marketing posts & trophies).
* **Radial Tool Belt (`12-tools-equipment`, Keys `1–9` / D-Pad):** **Flashlight** (lights dark breaker panels during blackouts), **Smartphone**, **Tablet**, **Screwdriver / Power Driver** (faster assembly + haptic torque), **Cable Crimper / Labeler**, **Electric Air Duster** (clears dust → lowers temps), **Box Cutter / Flattener**, **Dolly**, **Pallet Jack**, **Mega Forklift** (drivable Jolt vehicle), **Thermal Scanner** (live heat overlay), **Multimeter** (circuit draw check).
* **Movable Everything + Auto-Arrange (`21-auto-arrange`):** Every desk, bed, shelf, lamp, rack, and plant lives inside `GameState.roomLayout`. One-click **Optimal Position** rearranges cleanly into cold/hot aisles with per-category toggles, a **`Powered off` staging list**, and **single-click Undo**.
* **Leisure vs. Grind Tradeoffs (`10-leisure-lifestyle`):** OLED TVs, gaming PCs, Hi-Fi speakers, acoustic panels, LEDs, art, plants, and espresso bars boost mood/stress recovery at the cost of cash, space, wall watts, and focus.
* **RDR2 / GTA-Style Living NPCs (`src/engine/ai/`):** Delivery drivers, landlord, repair visitors, and later employees remember **how you treat them** (individual episodic memory + org morale + witness gossip). Contextual **Greet / Praise / Coach / Reprimand / Antagonize / Defuse / Negotiate** verbs drive posture, gaze, and bark tone.
* **Phone & Daily Life Micro-Touches:**
  * **Missed calls & voicemails** (ignore landlord/client → voicemail badge + *"call me back"* text)
  * **Bank & security SMS alerts** (rent auto-pay, card decline, `80%` credit warning, invoice deposits)
  * **Delivery tracking app + porch proof photo** (*Label Created → Out for Delivery → Left by Garage Door*)
  * **In-game phone music/radio bar** controlling `Midnight_Meridian.mp3` + future tracks tied to 3D speaker position
  * **Camera roll → marketing loop** (post clean rack/cable photos for small organic reputation/customer bumps)
* **Physical Environment & Tactile Juice:**
  * **Physical mail & sticky notes** (bills on doormat; yellow sticky notes slapped on racks like *"Swap PSU soon"*)
  * **Trash & clutter buildup** (flattened cardboard stacks near recycling; empty coffee mugs on desk until tossed)
  * **Realistic weather & power details** (rain/storms outside garage window, grid surges dimming lights/flickering UPS strips, sagging long cables, subtle thermal shimmer over overloaded racks, steam-fogged bathroom mirror after a shower, dust buildup & RPM-scaled HRTF fan noise)
  * **Neighborhood life** (distant traffic hum, golden-hour orange bounce light, neighbor lights at night, wet driveway puddles reflecting bay lights)
  * **Signature chimes & audio mix** (distinct toast chime per app category; heavy box drop = low thud + micro camera dip + rumble; RJ45 snap = crisp click + brief tick; opening Zuno OS/pause applies subtle low-pass filter to outdoor rain)
* **Safety & Dev QoL:** **Web Locks API** prevents two open tabs from corrupting saves (`BroadcastChannel` warning UI), **3 save slots + rolling auto-backups + JSON export/import**, and **God Mode drawer (`G`)** always available.

## 5. How Getting to Era 2 Works ("Leaving the Garage Behind")

Era 2 is your **first true company milestone** — moving from *"person with a day job and servers in their garage"* to *"independent AI startup in a dedicated space."*

### 5.1 Clear Progress Track (Visible on Zuno OS → Career / Goals)

Players never have to guess what's next. A clean **Era 2 Readiness Card** tracks 4 concrete real-world conditions:

| Gate | Exact Requirement | Why It Matters | 
| ----- | ----- | ----- | 
| **1. Revenue Crossover** | AI recurring revenue averages **≥ 100% of your Day-Job shift wage** for 3 consecutive in-game days *(no lucky 1-hour spike)* | Proves you can actually afford to quit without going broke next rent cycle | 
| **2. First Shipped Model** | At least **1 deployed model** meeting Era 1 quality & uptime baseline in the 2026 market | Teaches the full brainstorm → clean → train → release loop before scaling | 
| **3. Power / Space Pressure** | Either hit **≥ 80% load** on your garage `15A/120V` circuit (`≥ 1,152 W`) **OR** install your first **24U rack** | Introduces real-world NEC 80% limits & cooling pressure naturally | 
| **4. Financial Runway** | Cash + available credit covers **1st month's lease + deposit** on an Era 2 space *(Duplex / Smart Condo / Small Office + Loft)* | Teaches budgeting, banking relationship & loan/credit choices | 

*(Note: Quitting your day job early is **allowed** once you click it in Zuno OS — you're warned if AI revenue is still below 100% of bills, keeping the sandbox honest instead of artificially locked.)*

### 5.2 The Era 2 Transition Sequence (No Progress Lost!)

When you trigger **Move Up to Era 2** from Zuno OS (after locking in your new property via **`09-properties-living`** & **`06-banking-credit`**):

1. **Quit-Your-Job Moment (Dialogue Cutscene / Macro Reaction):** Optional final conversation with your boss (respectful notice vs. burning bridges — feeds directly into `src/engine/ai/` personal memory & reputation!). Chord swell, family/friend congratulation texts, Zuno OS banner, **`Out of the Garage`** trophy unlocked.
2. **Physical Moving Flow (Zero Teleport Magic):**
   * Short **silent moving-day montage** + choose **Hire Movers** *(fast, costs cash, boxes arrive cleanly at the new loading bay)* OR **Haul Yourself** *(use your own car/cargo van/dolly to save cash!)*.
   * All owned racks, parts, saved `roomLayout` props, leisure items, trained models, customers, bank/credit score, cash, loans, message history, and active bills carry over **100% intact**.
3. **What Unlocks Immediately in Era 2:**
   * **3-Phase Power & Higher Ceilings:** Upgrade from a single `15A/120V` garage wall outlet (`1,440 W` safe) to dedicated **`20A/120V` & 3φ `208V` PDUs** (`5.7 → 8.6 kW/rack`), unlocking proper **`24U` / `42U`** racks and early aisle containment.
   * **First Staff Hiring (`18-staff-social` + `ai/` + Monogram Map Icons):** Post job listings (shaped by your **External Reputation**!), interview candidates, hire your first junior tech/assistant (gets their own **iFruit-style avatar** + **name-based mission/meeting monogram icon** on the minimap!), hold real **1-on-1 check-ins**, and assign them to unpack/wire/maintain while you focus on bigger models.
   * **Expanded Tools & Fleet:** Cargo van / box truck access, **Pallet Jack**, faster shipping tiers, and early **Custom Designer (`13-custom-designer`)** prototyping.
   * **Skill Tree Opens:** Your **Era 2 skill tree branches** unlock right inside Zuno OS (replacing the `0.1` "coming later" stub).
   * **Live 3D Main Menu Upgrades Automatically:** Next time you launch Cold Aisle, the live 3D menu orbits your **new Era 2 office/lab** instead of the starter garage.

## 6. Wave 2 Definition of Done (Checklist for Claude)

* [ ] **Boot Flow:** Cold Aisle unique `bootIntro/` using `~/public/SPARK` → Live 3D Main Menu → New-Game Wizard → Garage House spawn with zero stutter (`compileAsync` hidden behind intro).
* [ ] **Controls:** Walk/Carry, Focus (`E`/Click), Overview (`Tab`) all work smoothly on **PC, Xbox (`trigger-rumble`), and PS5 DualSense (`WebHID` + safe reset on close)** — `Esc` always unlocks cleanly.
* [ ] **Zero Tutorial Bugs:** Pressing `E` at the Bench transitions cleanly into Focus Mode and advances the tutorial via `commands.ts` (Playwright E2E verified).
* [ ] **Physical Loop:** Needs, personal care buff, permanent bank lock, bills, Day Job, `shippingQueue` + Jolt boxes, hold-to-disassemble ring, always-on Pre-Builts, NEC 80% `1,440 W` breaker trips, Zuno OS + 3D phone, GPS waypoints, and Sleep/Time-Skip all wired end-to-end.
* [ ] **Phone, Avatars & Cutscenes:** `comms/` Messages app with Day 1 lived-in backstory threads, typing/read receipts, attachments, action cards, reply chips feeding `ai/`, **iFruit-style circular 3D avatars**, and both **silent** and **dialogue** in-engine cutscenes.
* [ ] **GTA VI–Style Minimap & Unique Icons:** Bottom-left rounded glass minimap with auto-zoom, human need micro-bars, non-blocking avatar toasts, **unique thick-outlined category-coded icons for every map entity**, and **name-based monogram mission/staff meeting icons** with urgency rings.
* [ ] **Era 2 Bridge:** All 4 readiness gates visible in Zuno OS; quitting day job, moving to an Era 2 property, keeping all saves/models/cash/messages, and unlocking first hire + `24U`/`42U` 3φ power all pass automated soak + manual check.