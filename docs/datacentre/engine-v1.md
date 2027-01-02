# Cold Aisle — Engine, Presentation & Polish Standard v1

**Document type:** Final supplementary engineering and quality specification  
**Companion to:** `Zuno Datacentre game plan.md`, `v0.1 rewrite/cold_aisle_01_rewrite_spec.md`, `supplemental_character_spec_dutch_itzdutchs.md`, `additional-content-progression-spec.md`, and `qol-v1.md`  
**Target branch:** `coldaisle/v1`  
**Target release:** Cold Aisle 1.0, with systems designed to scale through later Eras  
**Status:** Proposed specification — implementation must be verified against the current source tree  

---

## 0. Purpose: Make Cold Aisle Feel Exceptionally Finished

Cold Aisle is not supposed to feel like a collection of menus connected to a basic 3D room. It should feel like a real, carefully authored world that happens to be a datacentre and business simulation.

The ambition is **AAA-level craft in the areas that matter to this game's identity**: lighting, materials, environment detail, object modeling, vehicle presentation, character behavior, animation, sound, interface design, moment-to-moment feedback, responsiveness, and consistency. GTA VI is a reference for the level of intention, world coherence, character presentation, and interface confidence to aspire to. It is not a literal technical or production-scale target, and Cold Aisle must not copy its protected art, icons, names, layouts, assets, or content.

The goal is to make a smaller, focused browser game feel more considered and better finished than a much larger game in the areas Cold Aisle can control. A highly detailed garage, a beautiful rack, one believable vehicle, a memorable contact, and a flawless phone interface are worth more than dozens of generic low-quality assets.

**Do not interpret “polished” as “add glow, particles, blur, or animations everywhere.”** Polish means the correct detail, in the correct place, communicating the correct state, without slowing the game or making it harder to use.

### 0.1 The quality promise

Every important object or interface should answer all of these questions:

1. **What is it?** Its silhouette, proportions, icon, label, or visual language should make it recognizable.
2. **What does it do?** Its purpose should be clear without reading a long paragraph.
3. **What state is it in?** Working, selected, locked, powered off, damaged, hot, connected, unavailable, or complete should be visible.
4. **How do I interact with it?** There should be an obvious action and a consistent input pattern.
5. **What happened when I acted?** The game should react through motion, sound, UI, lighting, character behavior, or simulation feedback.
6. **Does it hold up close?** Important assets should not look unfinished when inspected at their intended interaction distance.
7. **Does it still work everywhere?** Keyboard, mouse, controller, touch, responsive layouts, accessibility settings, and non-WebGL fallbacks must remain usable.

### 0.2 The small-details rule

Do not spend the entire polish effort on large 3D objects. Small features are part of the product, not optional decoration:

- iFruit-inspired but original Zuno app icons.
- Contact portraits, mood variants, monograms, map badges, and notification avatars.
- App open/close transitions, call screens, missed-call indicators, message attachments, typing states, and notification grouping.
- Button hover, focus, pressed, selected, loading, disabled, error, and success states.
- Tiny labels on hardware, cable endpoint tags, warning decals, service stickers, serial plates, and status LEDs.
- Tooltips, contextual prompts, controller glyphs, touch targets, progress indicators, and readable empty states.
- Quality-of-life tools such as Auto-Arrange, Auto-Connect Cables, Undo, shopping lists, quick replacement, and configuration presets.
- Audio variations, subtle haptics, camera easing, and the reaction after a completed action.

A feature is not “done” because its main button exists. It is done when its states, feedback, edge cases, and interaction details are finished.

---

## 1. Existing Project Reality — Inspect Before Building

This document extends the existing project. It does not authorize an unnecessary rewrite.

The current `coldaisle/v1` repository already contains meaningful game code, including:

- `src/games/coldaisle/ColdAislePlay.tsx` — game entry point, title/slot/game flow, input wiring, save handling, drawers, and stage mounting.
- `src/games/coldaisle/field3d/stage.ts` — current 3D stage orchestration, reach detection, scene mounting, camera-mode coordination, and stage lifecycle.
- `src/games/coldaisle/field3d/camera.ts` — existing walk, overview, and station camera behavior.
- `src/games/coldaisle/field3d/heroRoom.ts` — current room construction and shared physical materials.
- `src/games/coldaisle/field3d/textures.ts` — procedural room textures and screen textures.
- `src/games/coldaisle/field3d/hardwareRegistry.ts` — instanced hardware representation and collision boxes. Current generic silhouettes are not the final quality level for hero hardware.
- `src/games/coldaisle/field3d/scales.ts` and `roomLayout.ts` — scene scale and room layout behavior.
- `src/games/coldaisle/ui/` — existing React interfaces, trays, drawers, HUD, workbench, computer, and other components.
- `src/games/coldaisle/tokens/icons.tsx` — an existing original 25-icon SVG family with a consistent 24-unit grid and stroke language.
- `src/games/coldaisle/ui/programs.tsx` and `shell.ts` — current desktop-computer programs and command interface; these are not yet the complete planned Zuno phone OS.
- `src/games/coldaisle/sim/` — current simulation and command system.
- `src/games/coldaisle/sim/engines/01..24/` — modular engine folders that are scaffolded; check each engine's manifest and tests before assuming that it is implemented.
- `src/games/coldaisle/BLOCKERS.md` — current deferred items and external blockers.
- `src/games/coldaisle/CLAUDE.md` — game-specific rules. Its rules remain active.

### 1.1 Important implementation status

At the time this specification was written, the repository tree did **not** contain `src/engine/`. SPARK is comprehensively described in the master plan, but must not be treated as already extracted and working until the actual code exists and is tested.

The vehicle (`11-vehicles-fleet`), staff (`18-staff-social`), and Auto-Arrange (`21-auto-arrange`) engine schemas currently identify themselves as scaffolds. The 3D hardware registry already exists, but its generic instanced models are a placeholder-level representation compared with the final hero-asset standard described below.

The master plan says graphics are a main point of Cold Aisle and must never come at the cost of frame rate. That rule is mandatory.

### 1.2 Audit rules

Before modifying any engine or presentation code:

1. Read the root repository `CLAUDE.md` and `src/games/coldaisle/CLAUDE.md`.
2. Read the datacentre README and all applicable datacentre plans/specs that are actually present in the checked-out branch.
3. Inspect the exact components, simulation engine, schemas, commands, tests, and assets involved in the task.
4. Run the current build and the smallest relevant tests before making changes; record existing failures separately from new failures.
5. Capture baseline screenshots or a short screen recording at fixed viewports and camera positions.
6. Identify what already works, what is incomplete, what is placeholder art, and what is blocked by missing assets or permissions.
7. Do not create duplicate abstractions when an existing function, component, asset registry, or simulation engine can be extended safely.

**The simulation decides, the page asks, the 3D stage shows.** UI, 3D interaction, AI, and animations must not bypass the command path: `validate → apply → emitReaction`.

---

## 2. Product Art Direction

### 2.1 Cold Aisle's visual identity

Preserve the established daylight physical-diorama direction:

- Bright, natural, readable spaces; not a generic dark neon server room.
- A warm lived-in home/garage that gradually becomes a professional lab, office, facility, campus, and advanced datacentre.
- Tactile materials: painted steel, brushed metal, anodized aluminum, glass, rubber, cardboard, wood, concrete, plaster, cable jackets, printed labels, fabric, and real-looking screens.
- Visible scale and physical relationships: a rack should feel tall next to a person; a GPU should fit into its chassis; a vehicle should occupy believable floor space; cable thickness should make sense at the chosen camera distance.
- Restrained color coding with functional meaning. The existing palette is the baseline unless an owner-approved art direction update replaces it:
  - Floor / pale surface: `#DCE3E6`
  - Ink / text / dark structure: `#15222B`
  - Cold / data / safe cooling: `#2F7FD1`
  - Hot / fault / thermal alert: `#E4572E`
  - Copper / crafted accent: `#B8743A`
- Existing font direction: Saira for headings, numeric displays, labels, and technical information; Figtree for body copy and readable UI. Reuse the project's loaded fonts; do not add a new font casually.

### 2.2 Composition and visual hierarchy

- Every scene needs a clear subject, supporting objects, and uncluttered interaction space.
- Use the camera to direct attention instead of covering the scene with panels.
- Use dark outlines, readable contrast, material changes, and light direction to define shapes. Do not outline every object with a neon glow.
- Ensure hot/cold, live/offline, selected/unselected, and safe/warning states are distinguishable through more than color alone.
- Use negative space deliberately. A larger, cleanly composed room feels more premium than an overfilled one.
- Add clutter only where it tells a story or supports play. Every small object needs to look intentional and must not obstruct navigation or selection.
- Use visual variety within a coherent art direction. Different manufacturers, buildings, hardware generations, stores, and characters must not all look like palette swaps of one generic model.

### 2.3 Do not drift stylistically

Avoid:

- Generic AI-looking 3D assets with melted geometry, incoherent labels, or random ports.
- Repeated rounded cards for every interface surface.
- Gratuitous purple gradients, overdone bloom, excessive lens effects, and glow around everything.
- Emoji used as production icons.
- Huge floating UI panels that hide the world.
- Inconsistent shadows, material roughness, proportions, text styles, icon stroke widths, or spacing.
- Fake technical detail that does not match the object's simulation state.

---

## 3. Rendering and Graphics Engine Standard

### 3.1 Rendering architecture

Use the SPARK rendering architecture defined in `Zuno Datacentre game plan.md`. Build it incrementally alongside real Cold Aisle requirements. Extract shared functionality into `src/engine/` only when it has a tested contract and a real consumer. Keep Cold Aisle-specific scenes, materials, data, and behavior under `src/games/coldaisle/`.

The renderer should have clear stages for:

1. Scene and camera setup.
2. Visibility and frustum culling.
3. Shadow preparation.
4. Main opaque geometry.
5. Transparent and emissive surfaces.
6. Optional post-processing.
7. UI/DOM overlays and screen-space feedback.
8. Diagnostic counters and cleanup.

Do not introduce a complex frame graph just to match a proposed folder tree. Implement only the stages needed, with measured value and a small test scene.

### 3.2 Lighting

Lighting must make objects feel grounded and materials easy to read.

- Build a consistent daylight key light with soft fill and environment contribution.
- Use the planned AgX tone mapping and prewarm shader variants so entering a room does not create avoidable shader-compilation stutter.
- Use cascaded or appropriately sized shadows for major grounding forms; use contact shadows selectively for smaller objects.
- Ensure shadows match the light source and do not pop, flicker, or disappear during camera transitions.
- Use indirect lighting / light probes where they provide a measurable improvement within the frame budget.
- Use emissive lighting only for real light sources and meaningful indicators: status LEDs, displays, beacons, lamps, and powered equipment.
- Provide convincing indoor/outdoor exposure transitions. Do not let bright windows wash out the garage or darken the interior beyond readability.
- Lighting presets should support morning, midday, overcast, golden hour, evening, and night as the world expands.
- Weather must affect lighting, wetness, sound, and visibility coherently, not just place a rain overlay over the screen.

### 3.3 Materials and surfaces

Use physically based materials with deliberate roughness, metalness, normal detail, and texture scale.

- Metal should look like metal at grazing angles but not become a mirror everywhere.
- Painted metal should show edge wear only where handling and contact would cause it.
- Plastic should have believable roughness and thickness; avoid a single glossy plastic material on every device.
- Glass should show controlled reflections and transparency without hiding the object behind it.
- Rubber, fabric, cardboard, wood, concrete, and cable jackets each require distinct surface response.
- Use small decals, serial labels, safety marks, fasteners, seams, vents, grilles, and panel gaps to sell scale.
- Texture repetition must be controlled. Use trim sheets, atlases, procedural detail, and KTX2 where appropriate.
- Every texture must have correct color space, mipmaps, filtering, and anisotropy settings.
- Do not add high-resolution textures that cannot be seen at the actual camera distance.

### 3.4 Geometry and detail levels

Use asset tiers so effort is concentrated correctly:

| Tier | Asset types | Required treatment |
|---|---|---|
| Hero | Player vehicle, first-person hands/tools, featured PC, first rack, important character, signature phone, prominent store/room objects | Carefully modeled, correct proportions, detailed materials, close-up readable geometry, full interaction points, polished animation |
| Major | Server racks, servers, desks, vehicles seen repeatedly, major furniture, shop fixtures, staff | Distinct silhouettes, correct proportions, consistent materials, visible functional detail, LODs |
| Background | Distant buildings, parked traffic, warehouse rows, large crowds, distant campuses | Strong silhouette and color/material identity, simplified geometry, LODs or instancing |
| Micro detail | Screws, labels, slots, LED indicators, cable tags, small props | Use geometry only when visible at the intended distance; otherwise use material/normal/decals |

A hero asset must look finished from its interaction camera, not just in a high-resolution asset preview.

### 3.5 Hardware modeling standard

Generic boxes may remain as an intentional far-distance fallback, but they are not acceptable as the final close-up representation of hero hardware.

A featured server, GPU, rack, PC case, or cooling unit should include relevant details such as:

- Correct overall dimensions and recognizable silhouette.
- Front/rear panels and service access.
- Vents, fans, rails, handles, mounting points, and screws where visible.
- Port groups and labels that correspond to the simulated hardware type.
- Power and network connection points at the correct physical locations.
- Status LEDs with live simulation states.
- Brand/model labeling from the game's fictional content catalog.
- Appropriate surface wear and manufacturing variation.
- Correct interaction bounds and collision geometry.

Do not create decorative ports that do not connect to anything in the simulation. Functional visual detail is the priority.

### 3.6 Cables and connectors

Cables are central to the Cold Aisle fantasy and deserve their own quality standard.

- Correct endpoint type, connector shape, jacket color, and approximate thickness.
- Natural curves with enough slack; no sharp impossible bends, floating ends, or clipping through solid objects.
- Power and network cable types must be visually distinguishable.
- Endpoint labels should identify source and destination where useful.
- Cable paths should be stable after moving an object and should not jitter every frame.
- A visible data pulse is allowed only when it communicates actual data flow; it must not be permanently animated decoration.
- Auto-Connect Cables must preview the proposed routes, show failures, respect compatibility, and support Undo.
- Use simplified representations for distant cable runs; reserve detailed geometry for close inspection.

### 3.7 Environment and world building

Every new Era should have a distinct spatial identity while remaining part of the same world.

- Garage: lived-in, compact, resource-constrained, warm daylight, practical tools and personal objects.
- First lab/office: organized but imperfect, visible growth, mixed personal and business equipment.
- Data hall: believable rack rows, cold/hot aisle logic, containment, service access, cable trays, power distribution, and cooling infrastructure.
- Factory: manufacturing stations, material movement, safety zones, storage, staff circulation, and production state.
- Campus/endgame: readable zoning, roads, utility infrastructure, buildings, vehicle routes, and scale landmarks.

Use real layout measurements and gameplay needs to drive geometry. Keep walkable space clear. Every door, panel, cabinet, rack, and workstation should either be interactive or clearly background-only.

### 3.8 Camera and cinematography

- Retain the existing non-trapping Walk / Focus / Overview design.
- Camera transitions should be smooth, intentional, interruptible where appropriate, and never disorienting.
- Avoid clipping through walls, racks, vehicles, desks, or the player.
- Focus framing should show the entire object and the relevant interaction area.
- Vehicle cameras should support useful follow distance, look-ahead, and clear reversing/parking views.
- Conversation cameras should frame faces and body language without blocking the scene.
- Photo mode may expose focal length/FOV, depth of field, exposure, and filters, but must not degrade normal gameplay readability.
- Respect reduced-motion settings and provide immediate transitions when animation is disabled.

---

## 4. Vehicle Quality Standard

Vehicles are one of the largest visible representations of player progress. They cannot be treated as generic mesh props with a speed number.

### 4.1 Vehicle identity

Each vehicle must have:

- A distinct silhouette and believable proportions for its class.
- A clear manufacturer and model identity using fictional brands unless real-world branding is explicitly licensed.
- Correct wheelbase, ride height, track width, cabin proportions, glass area, and cargo dimensions.
- Consistent front/rear lighting design and recognizable light signatures.
- Distinct grille, bumper, mirror, wheel, handle, trim, and window design.
- A coherent interior visible through the glass and during entry/exit.
- Functional doors, hood, trunk, cargo doors, tailgate, or liftgate when that vehicle's interactions require them.
- LODs that preserve the model's signature silhouette.

Do not build one generic car and recolor it for every brand. Manufacturer identity must be visible in the body design, lighting signature, dashboard, wheel language, and interior materials.

### 4.2 Exterior modeling checklist

At normal gameplay distance, and during close inspection where supported:

- Body panels have coherent curvature, thickness, and panel gaps.
- Glass has believable tint and reflections without becoming opaque black.
- Tires have correct proportions, sidewalls, tread treatment, and contact with the ground.
- Wheels have model-specific design, brake visibility, and correct rotation.
- Headlights, taillights, indicators, reverse lights, brake lights, and hazard lights work.
- Mirrors, wipers, door handles, badges, license plates, and trim are placed coherently.
- The underside and wheel wells do not show obvious holes or missing geometry from intended camera angles.
- Paint has controlled clearcoat and highlights; avoid a uniformly wet plastic finish.
- Dirt, scratches, dents, and wear are subtle, state-driven, and do not make new vehicles look damaged.

### 4.3 Interior modeling checklist

For vehicles the player can enter or drive in first-person/close view:

- Dashboard, steering wheel, seats, door cards, floor, pillars, headliner, mirrors, and windows are modeled.
- Instrument cluster and central screen show working information where planned.
- Steering wheel rotates with input; gear selection and indicators respond.
- Pedals, gear selector, buttons, stalks, vents, and seat details are present where visible.
- Interior materials differ from exterior paint and glass.
- Door open/close state, entry/exit camera, and player placement are reliable.
- The player camera must not expose missing geometry or become stuck inside the cabin.

For distant or unenterable vehicles, use an optimized interior silhouette rather than spending hero-asset time unnecessarily.

### 4.4 Vehicle physics and handling

The game uses a browser-friendly, satisfying driving model. It should feel believable and controllable, not simulate every mechanical subsystem at the cost of playability.

- Suspension responds to bumps, braking, cornering, and load.
- Vehicle weight and cargo load affect acceleration, braking distance, steering response, and suspension sag.
- Tire grip changes with speed, surface, weather, and condition within the simplified simulation.
- Steering is speed-sensitive and has a return-to-center response.
- Braking and acceleration are progressive, with configurable assists.
- Weight transfer is visible through body movement and suspension response.
- Wheel rotation follows speed; front wheel steering follows steering input.
- Collision response should communicate mass without causing chaotic launches or repeated physics jitter.
- Parking, reversing, and loading should be more controllable than high-speed driving.
- Reduced vehicle damage and Auto-Drive assists must remain optional settings.
- Vehicle controls must release safely when focus changes, menus open, or the tab loses focus.

Distinct vehicle classes must have different handling and utility trade-offs:

| Class | Expected feel | Gameplay advantage | Cost/trade-off |
|---|---|---|---|
| Compact / sedan | Predictable, easy to park, efficient | Affordable commuting and basic errands | Limited cargo |
| SUV / pickup | Heavier, higher ride, useful traction | Utility and mixed road access | Higher running cost and parking footprint |
| Sports car | Responsive, fast, sharper steering | Personal performance and prestige | High cost, insurance, and limited cargo |
| Cargo van | Heavier, slower, stable under load | Parts pickup and small freight | Large turning circle and parking needs |
| Box truck | Slow, substantial, load-sensitive | Pallet and bulk equipment transport | High upkeep, difficult maneuvering |
| Forklift | Precise low-speed lift vehicle | Pallet handling and warehouse logistics | Limited road use and specialized operation |
| Boat / yacht | Buoyant, water-specific handling | Later lifestyle and transport progression | Mooring, fuel, and maintenance |
| Helicopter / aircraft | Specialized flight controls and inertia | Late-game travel and prestige | Very high ownership and operating costs |

### 4.5 Vehicle interactions and ownership

- Test drives should be short, clear, and safe; return the player to the dealer reliably.
- Purchase, lease, finance, insurance, fuel/charging, condition, upgrades, and repairs must use the existing economy/banking/vehicle systems.
- The trunk, bed, or cargo bay should have a visible capacity and support the planned tool/parts loadout.
- Loading cargo should respect actual volume/weight limits where modeled.
- Vehicle damage and maintenance should be visible and explain their gameplay effect.
- Service garages should show work being performed where reasonable; do not teleport a vehicle's condition to perfect with no feedback.
- Vehicle upgrade menus should compare before/after stats, price, and trade-offs.
- Each manufacturer should have a recognizable brand language, model family, dealer experience, and service characteristics.
- Open vehicle packs must validate asset license, authorship, attribution, schema, and compatibility. A downloadable model is not automatically cleared for redistribution. Real manufacturer logos and trade dress require explicit rights; default to fictional brands.

### 4.6 Vehicle sound and feedback

- Engine pitch and volume respond to RPM/load, not just a fixed loop.
- Tire, brake, suspension, door, window, indicator, lock, and cargo sounds are distinct.
- Interior sound is filtered differently from exterior sound.
- Rain and road surface should subtly affect tire/wet-road sound.
- Avoid exaggerated arcade engine audio unless a specific vehicle class calls for it.
- Keep levels consistent and use the master audio limiter/normalization rules.

---

## 5. Character, NPC, Staff, and AI Quality Standard

Cold Aisle's people must feel like individuals with purpose, memory, and recognizable behavior. They should not wander randomly, repeat the same animation, or act like floating menu buttons.

### 5.1 AI architecture

Use the shared AI/social architecture described in the master plan when extracting SPARK. Keep behavior deterministic and bounded. Use a layered approach:

1. **World state:** current Era, location, weather, time, facilities, available tasks, hazards, and events.
2. **Perception:** what the character can currently see, hear, access, or reasonably know.
3. **Needs and priorities:** work, rest, safety, social interaction, scheduled commitments, and task urgency.
4. **Personality:** stable traits such as integrity, grit, tact, ego, loyalty, competence, and risk tolerance.
5. **Memory:** important interactions, broken promises, favors, successful jobs, and meaningful consequences.
6. **Decision layer:** select a valid action from available choices using utility scoring or bounded behavior trees.
7. **Execution:** pathfind, navigate, interact, animate, speak, and emit game commands.
8. **Outcome:** update trust, morale, reputation, work progress, or other simulation state through the command bus.

Do not run an external LLM for every NPC decision. The game should work offline, remain deterministic, and not spend real API tokens. Dialogue may be authored, selected from contextual variants, or generated from safe templates; simulation outcomes must be structured and testable.

### 5.2 Character presentation

Every important character needs:

- A distinct face/head silhouette, hair, clothing shape, body proportions, and color identity.
- A portrait/contact avatar that remains recognizable at small sizes.
- Idle, walking, turning, standing, listening, talking, reacting, working, and seated animations appropriate to the role.
- Eye/head direction that responds to nearby people and conversation focus.
- Believable posture and hand placement; avoid rigid mannequin behavior.
- Hand IK or grip alignment for tools, boxes, doors, controls, and workstations when those interactions are visible.
- Multiple voice/bark variants where voice is present, with subtitle support and a deterministic fallback.
- Emotion variants that match actual relationship/mood state rather than random facial swaps.

A featured character must be polished from the conversation camera and from normal world distance. Background staff may use lighter rigs and fewer animation layers.

### 5.3 Staff behavior

- Staff must know their role, shift, location, current task, required tools, and task prerequisites.
- They should walk to valid work positions, avoid other people and objects, and recover gracefully if blocked.
- They must not teleport between tasks unless a deliberate time-skip or off-screen abstraction is active.
- Work animations should correspond to the task: inspecting a rack, carrying equipment, using a tablet, moving a box, repairing a unit, or speaking with a colleague.
- Idle behavior should be varied but subtle: checking a device, looking at a rack, stretching, brief conversation, or waiting for work.
- Morale, fatigue, competence, training, and workload should have visible and simulated consequences.
- Managers should delegate only to staff with the appropriate skills, time, and access.
- Staff should not all converge on the same point or perform identical synchronized loops.

### 5.4 AI behavior, trust, and memory

- NPCs only react to actions they could plausibly observe or learn about.
- Major actions should persist in memory; minor ambient events should decay.
- Dialogue choices, late payments, broken promises, successful deals, poor management, and helpful actions should influence relevant relationships.
- Gossip should spread through plausible social links, with bounded propagation and no omniscient knowledge.
- Reputation and relationships must remain separate concepts with distinct feedback and consequences.
- Characters must have limits: they cannot solve problems they lack skill, time, authority, or tools to solve.
- Dutch remains the first fully authored recurring specialist and must follow his supplemental character spec; do not reduce him to a generic vendor.

### 5.5 AI quality gates

- No NPC gets trapped in geometry or walks through walls in normal navigation.
- No character performs an action without the required location, item, skill, and task state.
- No infinite conversational loops or repetitive notifications.
- No hidden relationship changes without a readable consequence or reviewable history.
- No unbounded crowd simulation. Use tiered update frequency and distance-based detail.
- If navigation or animation fails, the NPC should enter a safe idle/recovery state and log a diagnostic, not corrupt the simulation.

---

## 6. UI and UX — Treat It Like a Major Game System

The UI must be as carefully art-directed as the 3D environment. It is not a late-stage layer placed over the game.

### 6.1 Core UI direction

- Strong visual hierarchy, clear typography, restrained surface treatments, and consistent spacing.
- Use the established Zuno/Cold Aisle palette and the existing token/icon style as a foundation.
- Prefer readable typography and meaningful graphic shapes over decorative cards.
- Keep the world visible whenever possible.
- Use panels only when the player needs detailed controls, comparison, or data.
- Use consistent interaction language for inspect, select, buy, configure, connect, move, upgrade, maintain, and cancel.
- Keep disabled actions visible where useful and state exactly why they are disabled.
- Never hide critical information in hover-only content.
- All panels must have a clear close/back route and must not trap mouse, keyboard, or controller focus.

### 6.2 Zuno OS and phone visual quality

The held phone is a hero interface and should receive dedicated design and implementation time.

It needs:

- A believable device frame, buttons, speaker/camera cutouts, glass, subtle reflections, and edge highlights.
- Correct proportions and safe areas for portrait and landscape.
- A lock/home screen with readable clock, wallpaper, notifications, status indicators, and app grid.
- Smooth but brief unlock, app launch, app close, notification, call, and back-navigation transitions.
- An app dock and home-screen organization with consistent icon sizing and spacing.
- Status bar elements for time, signal/service state, battery, and relevant device context where used.
- Consistent text, icon, and tap-target sizes across all apps.
- Crisp DOM/React detail in Focus Mode and an optimized CanvasTexture representation while viewed in the 3D world, following the master plan.
- Correct touch gestures, controller focus, keyboard navigation, and escape/back behavior.
- No unreadably tiny text in the in-world representation; important information can expand into Focus Mode.

The phone should feel like a real device integrated into the world, not a floating browser panel.

### 6.3 Original iFruit-inspired app icon system

The reference to GTA's iFruit icons is about the memorable, instantly recognizable app-icon family. Create an original **Zuno icon system**, not copied iFruit artwork.

Each app icon should:

- Have a clear silhouette and a single recognizable metaphor.
- Use a consistent tile shape, safe area, lighting/material treatment, edge radius, and visual depth.
- Remain readable at small sizes without tiny decorative details.
- Use its own distinctive accent and symbol while belonging to the same family.
- Avoid relying on the app name being printed inside the icon.
- Have light/dark or theme-aware contrast where necessary.
- Include a disabled/locked treatment that still allows the icon to be recognized.
- Use crisp vector source assets where possible; create raster sizes or texture-atlas variants only when necessary for performance.

Recommended design checks:

| Display size | Required check |
|---|---|
| 16–20 px | Silhouette and core glyph still distinguishable |
| 24–32 px | Primary icon readable without text |
| 40–48 px | Fine identity details and material treatment visible |
| 64–96 px | Home-screen hero size; polished lighting and edge treatment |
| 128 px+ | Store listing, app detail, or marketing presentation |

Do not shrink a detailed 128 px illustration and assume it becomes a good 16 px icon. Each icon needs optical-size review and, where required, a simplified small-size variant.

Icon families should cover the planned Zuno OS apps: Phone, Messages, Contacts, Maps, Camera, Gallery, Wallet, Shiftline, Parts Finder, Market, Delivery Tracker, RackWatch, Model Lab, Model Exchange, Internal AI, Research, Blueprints, Company Desk, Staff, Fleet, Factory Link, Community/Showcase, Help, Settings, and optional Bench Trials.

### 6.4 Contact avatars, iFruit-style portraits, and monograms

Contact presentation deserves the same care as app icons.

- Important contacts receive a recognizable portrait or 3D bust rendered into a circular avatar frame.
- Portrait crops must keep the face centered at small sizes and avoid cutting off key identity features.
- Mood variants such as happy, annoyed, worried, or neutral must map to actual character state and be used sparingly.
- Use consistent lighting, crop, scale, outline, background treatment, and avatar diameter across the phone, texts, calls, notifications, map, and staff screens.
- Unknown or missing portrait assets must fall back to a designed monogram/avatar, not a broken image.
- Staff and contacts may use monogram badges on the map and meeting UI, with a stable character color and urgency ring where relevant.
- A contact's avatar must remain recognizable when shown at toast size.
- Respect existing local-only likeness rules in the Dutch spec. Do not upload private reference photographs to external asset hosts.

### 6.5 Map icons, badges, and notification language

- Every map entity category needs a distinct shape and icon family; do not distinguish categories by color alone.
- Use the master plan's badge grammar and colors unless an approved design update replaces them.
- Story beats, stores, banks, work, people, vehicles, hazards, and sidequests must be visually distinct.
- Character/staff icons may show an initial or portrait; mission/sidequest markers can show timed urgency rings.
- Notification toasts should include the correct sender avatar or system icon, short title/message, relevant delta or status, and a clear action when appropriate.
- Money, relationship, reputation, and hazard notifications must use consistent but different visual signals.
- Group repetitive low-priority events instead of flooding the player.

### 6.6 Component state and interaction polish

Every control must have designed states:

- Default.
- Hover.
- Focus-visible.
- Pressed/active.
- Selected.
- Disabled, with explanation.
- Loading/progress.
- Success.
- Warning.
- Error.
- Unavailable/offline.

Transitions should be short, purposeful, and interruptible. Avoid animations that delay repeated tasks. Respect reduced motion.

### 6.7 Responsive and accessible UI

- Desktop keyboard/mouse, Xbox, PlayStation, generic controller, and touch must all be supported through the same action model.
- Dynamic button glyphs must reflect the active input device.
- Controller navigation needs visible focus and logical tab order.
- Touch targets must be generous and must not require hover.
- Text scales cleanly without clipping or destroying layouts.
- Color cannot be the only way to communicate state.
- Reduced motion must remove or shorten nonessential transitions.
- Subtitles and captions must identify speakers and maintain readable contrast.
- The no-WebGL fallback must preserve essential gameplay actions and use the same simulation state; it is a different presentation, not a broken mode.

---

## 7. Animation and Interaction Feel

Cold Aisle should be tactile. Every meaningful action should have a small, precise, believable response.

### 7.1 Character and world animation

- Use animation blending, not abrupt pose swaps.
- Idle movement should be subtle and not make characters look restless.
- Hands should align to tools, boxes, handles, cables, and control surfaces.
- Feet should make believable contact with floors and steps.
- Characters should look toward people and objects they interact with.
- Door, drawer, rack, vehicle, and equipment animation must respect collision and interaction state.
- Avoid overlong interaction animations. The result must become available quickly.

### 7.2 Physical object response

- Boxes must have believable weight, friction, impact, stacking, and settling.
- Carried objects should follow smoothly without jitter or excessive lag.
- Dropping a box should produce sound, a small visual response, and damage only according to clear rules.
- Racks, drawers, vehicles, doors, and tools should have appropriate inertia and stops.
- Small interaction feedback should never move the camera enough to interfere with aiming or precision work.

### 7.3 The reaction rule

Follow the master plan's reaction tiers:

- **Micro:** component snap, button press, cable plug, label change, small meter update.
- **Meso:** server boot, delivery arrival, hire, repair, model deployment.
- **Macro:** first rack online, leaving the garage, major property purchase, campus/factory milestone.
- **Fault:** breaker trip, storm surge, thermal event, equipment failure.

Each action should choose a proportional combination of lighting, camera, audio, physics, UI, and NPC reaction. Do not give every action a cinematic camera shake or loud sound.

---

## 8. Audio, Foley, and Haptics

Audio is part of the simulation feedback, not background decoration.

- Separate master, music, ambience, SFX, UI, voice, and navigation/GPS buses where relevant.
- Use spatial audio for fans, vehicles, footsteps, doors, storms, equipment, and room ambience.
- Use indoor/outdoor acoustic changes and occlusion where they are clearly audible.
- Make server/fan audio respond to actual speed, heat, and load.
- Make vehicle audio respond to throttle, speed, RPM, gear, braking, and interior/exterior camera.
- Use multiple sound variants for frequently repeated events to reduce repetition fatigue.
- Normalize/limit all audio. No clipping, sudden peak jumps, broken loop seams, or unexpectedly loud phone clips.
- UI sounds should be short, quiet, and recognizable; do not play a sound for every pointer movement.
- Calls and voiced dialogue must have subtitle timing and a fallback when audio is unavailable.
- Keep the game understandable with sound muted.
- Route controller haptics through the planned unified haptics layer and reset adaptive triggers safely on blur, disconnect, pause, and unload.
- Test on actual hardware where available; do not claim haptics work based only on code inspection.

The existing `Midnight_Meridian.mp3` license/source confirmation remains a release blocker in `BLOCKERS.md`; do not silently assume the license is resolved.

---

## 9. Quality-of-Life Is Part of the Engine

QoL features must be built with the same care as the renderer and simulation. They are not a later excuse to add dozens of unstructured buttons.

Use `qol-v1.md` as the detailed proposal list when that file is available in the branch. The following are the engine-level interaction requirements:

### 9.1 Auto-Arrange / Optimal Position

- Offer clear presets such as Optimal Position, Maximum Cooling, Cable Efficiency, Maintenance Access, Expansion Ready, and Power Efficiency where supported.
- Show a ghost preview before applying.
- Explain why an item cannot be moved or placed.
- Preserve valid clearances, collisions, service access, cable reach, cooling, power, and room bounds.
- Support category toggles, powered-off staging, and one-click Undo as already planned.
- Never silently rearrange player objects when a background system updates.

### 9.2 Auto-Connect Cables

- Support Power Only, Network Only, and All Connections.
- Detect valid source and destination ports and cable compatibility.
- Choose suitable cable types and lengths from available inventory or ask before consuming stock.
- Generate readable cable routes with sensible bends, slack, and clearance.
- Never connect incompatible ports or exceed power/network limits.
- Show proposed connections in a preview state; failed connections must explain the reason.
- Apply all selected connections as a single validated command transaction where possible.
- Provide Undo and a connection summary.
- Preserve manual cable building as a first-class option.

### 9.3 Other core QoL standards

- Rack/build blueprints and duplication with compatibility checks.
- Bulk configuration with preview and confirmation.
- Quick hardware replacement that preserves valid connections.
- Smart unpacking, sorting, storage presets, and a search/locate function.
- Shopping lists based on missing blueprint components and supplier comparison.
- Inventory thresholds and approval-based restocking.
- Delivery consolidation and order tracking.
- Maintenance scheduler and permission-based fault resolution.
- Staff assignment presets and visible task queues.
- Global search / command palette.
- Notification categories and controls.
- Recent action history and safe Undo for supported operations.
- Tool loadouts and consistent radial menu behavior.

**Assisted automation rule:** Early game preserves manual play. Later Era skills, staff, research, and upgrades unlock assistance or automation. Manual action remains possible. QoL must remove tedium, not erase the core building fantasy.

---

## 10. Asset Creation, Licensing, and Visual Validation

### 10.1 Asset pipeline

- Reuse the project's existing loaders and asset conventions before adding new ones.
- Prefer optimized GLB/GLTF with mesh compression where appropriate and KTX2 textures using the planned ETC1S/UASTC split.
- Use atlases and trim sheets for repeating environment detail.
- Stream assets by Era/location; do not load endgame vehicles, campuses, and factory assets during the first garage session.
- Include fallback models/materials for missing optional assets.
- Keep a single authoritative asset manifest and generated `CREDITS.json`.
- Each third-party asset must record exact source, author, license ID, and attribution requirements.
- Confirm the license permits the intended use and redistribution. “Open source” or “free download” is not a sufficient license record.
- Do not upload private reference photos or likeness files to external hosting.

### 10.2 Asset review

Every new hero asset must be inspected:

- At actual gameplay distance.
- At the closest intended interaction camera.
- In daylight, overcast, and low-light conditions if it appears in those environments.
- On the standard and reduced graphics presets.
- With shadows on and off.
- Against relevant background materials to catch clipping, aliasing, and contrast problems.
- At the target desktop and phone viewports if it appears on mobile.

Reject assets with incorrect proportions, obvious AI artifacts, unreadable text, broken UVs, missing surfaces, inconsistent materials, or visible LOD popping.

---

## 11. Performance and Stability Targets

Quality must be measured on the actual browser renderer. A beautiful screenshot that drops to 12 FPS in motion is not a successful result.

### 11.1 Master-plan targets

Use the master plan's stricter values as the source of truth:

- Target **60 FPS at 1080p** on the defined target desktop/laptop class.
- **At most 100 draw calls** in the target gameplay scene.
- **At most 500,000 triangles** in the target gameplay scene.
- **Under 30 MB initial load**; later Era and location content must stream when needed.
- Stable memory over at least a 10-minute session.
- Use DPR clamping, culling, instancing, LOD, material reuse, and proper disposal.
- Handle `webglcontextlost` and restoration without corrupting saves.

The prompt-phrase pack contains an older 150-draw-call suggestion. The master plan's **100 draw-call target takes precedence** unless the owner explicitly revises it.

### 11.2 Quality tiers

Provide graphics presets based on measured capability, not device-name guesses:

- **Low / Safe:** reduced shadows, particles, reflections, light count, render scale, and distant detail; preserve gameplay and state communication.
- **Balanced:** intended default for ordinary laptops; stable frame pacing and clear visuals.
- **High:** better shadow resolution, reflections, ambient detail, and render scale where supported.
- **Ultra / Capture:** optional higher visual settings for capable desktop hardware and screenshots; never required for gameplay or QA.

When the browser/device cannot sustain its target, degrade optional effects before sacrificing input responsiveness, readable UI, simulation correctness, or save reliability.

### 11.3 Profiling requirements

Measure and record:

- Average FPS, 1% lows, and frame-time spikes.
- Draw calls and triangle count.
- Texture and geometry memory where measurable.
- Shader compile/prewarm time.
- Asset load sizes and time-to-interactive.
- CPU time in simulation, rendering, AI, and physics.
- Worker message volume and dropped/late updates.
- Memory before and after a 10-minute play session.

Do not optimize based on intuition alone. Add a reproducible scene and fixed camera for comparisons.

---

## 12. Testing and Polish Gates

### 12.1 Functional gate

- No visible button or interactable is a silent stub.
- No UI, NPC, vehicle, or animation mutates simulation state outside the command pipeline.
- No missing asset or optional content crashes a save or scene.
- All interactions have input parity across supported devices.
- Save, load, export, import, and migration preserve the complete new state.
- Physics and AI failure paths recover without softlocking the player.

### 12.2 Visual gate

- Capture a fixed camera set: garage wide, bench close, rack front, rack rear/cable detail, phone portrait, phone landscape, character conversation, vehicle exterior, vehicle interior, and overview layout.
- Compare before/after screenshots at identical camera, time, resolution, and graphics preset.
- Inspect typography, icon alignment, spacing, material response, shadows, clipping, animation, and focus states.
- Fix the three most visible defects before moving to a new feature area.
- Do not sign off a hero asset based on a single beauty render.

### 12.3 Interaction gate

- Test the happy path and at least one failure path for every new interaction.
- Check mouse, keyboard, controller, and touch where supported.
- Test rapid repeated input, focus loss, tab changes, and closing/reopening panels.
- Make sure the UI tells the player what happened and what to do next.
- Verify reduced-motion and non-WebGL fallback behavior.

### 12.4 AI gate

- Run seeded scenario tests for staff task selection, navigation, memory, morale, and relationship changes.
- Verify NPCs do not know events they could not observe.
- Verify each staff ability has a limited, measurable effect and cannot stack without bound.
- Verify fallback behavior when a worker, path, animation, or asset is unavailable.

### 12.5 Release and evidence gate

Report exactly:

- Files changed.
- Systems completed and systems still scaffolded.
- Tests run and their results.
- Screenshots or recordings captured and their viewport/settings.
- Performance measurements and hardware/browser used.
- Known bugs and blockers.
- Features intentionally deferred.

Never say “AAA quality,” “GTA-level,” “fully polished,” or “fully tested” as a substitute for evidence.

---

## 13. Execution Strategy for the January 3 Claude Window

The upcoming 2× usage period is a limited implementation window. Use it to produce visible, testable quality improvements and a stable vertical slice—not to attempt every planned feature in one enormous rewrite.

**Assumption:** approximately 14 hours of wall-clock availability, with two main coding windows and a final hardening/recovery window. Actual Claude usage limits and reset times are account-managed; this plan does not assume that a reset grants unlimited work.

### 13.1 Before the window opens

Do this preparation outside the limited Claude coding budget where possible:

- Make sure the `coldaisle/v1` worktree/branch is clean and the latest intended commits are present.
- Confirm all supplementary Markdown files are actually committed into `docs/datacentre/` so Claude can read them.
- Resolve or record known external blockers and asset-license questions.
- Prepare a fresh save or deterministic QA save for the garage, first rack, and current 3D room.
- Prepare the expected desktop/browser and, if available, phone/controller for manual tests.
- Keep PR #84 as a draft; do not merge before the owner-approved 1.0 gate.

### 13.2 Window A — Audit, baseline, and vertical-slice foundation (~5 hours)

**Goal:** establish the existing code's real condition and improve the foundation without destabilizing the game.

1. Read the required plans, rules, relevant source, tests, and blockers. Use the README reading order once it exists in the branch.
2. Run baseline typecheck, build, relevant tests, and browser play scripts. Record failures before editing.
3. Capture fixed baseline screenshots of the garage, bench, rack, HUD, phone/desktop UI, and current hardware.
4. Identify the three biggest visual/interaction defects and the highest-risk architecture gap.
5. Implement only the required rendering/UI foundation for the chosen vertical slice: material consistency, camera behavior, asset loading/cleanup, responsive UI tokens, and diagnostics.
6. Replace or improve one complete hero asset or interaction path rather than making many incomplete placeholders.
7. Run targeted tests and capture matching before/after screenshots.

**Exit gate:** build passes, no new critical regression, one visible quality improvement can be demonstrated, and the next implementation slice is identified.

### 13.3 Window B — High-impact content polish (~5 hours)

**Goal:** deliver the most visible, interconnected player experience improvements.

Choose the actual highest-impact scope based on Window A. Preferred order:

1. **Phone/UI detail:** original app icon family, contact/avatar presentation, notification states, responsive phone interface, and consistent controls.
2. **3D hero object:** a featured rack/server/PC with realistic geometry, labels, ports, indicators, and correct interaction points.
3. **One vehicle or character vertical slice:** if the relevant system is stable enough, fully polish one representative vehicle or one recurring character rather than creating a broad low-quality roster.
4. **One QoL vertical slice:** Auto-Connect Cables with compatibility checks, preview, apply, failure explanations, and Undo; or Auto-Arrange presets with ghost preview and Undo.
5. Integrate the new visuals with the real simulation state and command path.

Do not try to complete the whole vehicle fleet, all NPCs, every app, the entire SPARK architecture, and every QoL idea in this single window. The aim is a reusable, proven standard that can be extended.

**Exit gate:** the chosen feature works end-to-end, looks polished at its real interaction distance, passes targeted tests, and does not break the current core loop.

### 13.4 Final hardening window (~2 hours)

**Goal:** protect the progress and leave the branch in a known-good state.

- Run `npm run build` and the targeted test suite.
- Run the most relevant browser play script(s) and verify the core loop.
- Test at least one keyboard/mouse path and one alternate input path if hardware is available.
- Check console errors, missing assets, broken focus, and state-sync errors.
- Capture final screenshots and a short demonstration of the completed vertical slice.
- Check save/load and one reload/reopen cycle.
- Update `BLOCKERS.md` with anything that remains genuinely blocked.
- Produce a concise handoff with completed work, evidence, known issues, and next priorities.

Do not start a large new system during the final hardening window.

### 13.5 Remaining time is contingency, not scope expansion

Use any remaining time for a repeated failing test, visual regression, or blocker. Do not invent another large feature because time remains. The deadline is a reason to prioritize and verify—not a reason to merge untested code.

---

## 14. Implementation Discipline for Claude

- Work in small, reviewable vertical slices.
- Use concise reasoning for routine implementation and spend deeper effort only on a real architecture or correctness blocker.
- Do not dump the entire repository into context. Read the required documents, then inspect the 2–5 source files directly relevant to the current slice and expand only when needed.
- Do not re-read large files already inspected in the same session unless code changed or a necessary section is missing.
- Do not create a parallel renderer, UI kit, physics engine, vehicle engine, or NPC framework if the existing project can be extended safely.
- Do not add a dependency without explaining bundle size, support, maintenance, and why the existing Three.js/React/Jolt stack is insufficient.
- Keep simulation state deterministic; no `Math.random()` in deterministic simulation code.
- Every action must go through `sim/commands.ts` and produce a clear outcome/reaction.
- Avoid silent stubs. If a dependency or asset is blocked, document it in `BLOCKERS.md` and provide a safe fallback.
- Never replace functional systems with static mockups just to make screenshots look better.
- Never invent test results, FPS measurements, license approvals, or completed features.
- Keep backwards-compatible save migrations and optional new fields.
- Do not merge PR #84 before Cold Aisle 1.0 is complete and Dutch explicitly approves.

### 14.1 Stop conditions

Stop feature work and report rather than spiraling when:

- The same root failure has been attempted three times without a new diagnosis.
- A required asset/license/permission is not available.
- The implementation requires a large architecture change outside the current slice.
- A build/test regression risks save corruption or breaks the core loop.
- The remaining window is needed for verification and recovery.

The report must include: file, command, error, current hypothesis, next useful check, and whether the branch remains buildable.

---

## 15. Definition of Done — Engine and Polish

### Foundation

- [ ] Existing project architecture is preserved and extended deliberately.
- [ ] SPARK shared modules are implemented only where real consumers and tests exist.
- [ ] Rendering setup, asset loading, cleanup, camera, input, and diagnostics are reliable.
- [ ] Build and tests are green or pre-existing failures are clearly documented.

### Graphics and world

- [ ] Daylight diorama art direction is consistent across rooms and Eras.
- [ ] Hero assets have correct geometry, materials, labels, interaction points, and LODs.
- [ ] Lighting and shadows are stable and readable.
- [ ] Environment details support the world and gameplay without visual clutter.
- [ ] The game remains within measured rendering budgets.

### Vehicles

- [ ] At least one representative vehicle is fully modeled and integrated before expanding the roster.
- [ ] Vehicle controls, suspension, handling, camera, lights, audio, cargo, and condition work coherently.
- [ ] Manufacturer identity is expressed through model design, not only a badge or color swap.
- [ ] Vehicle ownership and upkeep use the existing economy and save systems.

### People and AI

- [ ] Important characters have distinct presentation, readable portraits, and contextual behavior.
- [ ] Staff tasks, navigation, animation, morale, and memory are connected to real simulation state.
- [ ] AI outcomes are deterministic, bounded, testable, and do not use required external LLM calls.
- [ ] Dutch's existing character spec is preserved and implemented as the first major recurring contact.

### UI and phone

- [ ] Zuno OS has a consistent visual system and fully designed app icon family.
- [ ] iFruit-inspired contact avatars, mood states, monograms, map badges, and notifications are recognizable and consistent.
- [ ] Every important UI component has all interaction states and clear feedback.
- [ ] Phone interactions work in 3D, Focus Mode, touch, keyboard, and controller paths as supported.
- [ ] Responsive, accessibility, reduced-motion, and fallback behavior are checked.

### QoL and feel

- [ ] Auto-Arrange and Auto-Connect Cables are real validated actions, not decorative buttons.
- [ ] Preview, error explanation, and Undo exist for supported bulk/automatic changes.
- [ ] QoL preserves the manual building fantasy and does not silently spend money or change layouts.
- [ ] Actions have proportional visual, audio, tactile, and simulation feedback.

### Verification and release

- [ ] Master performance targets have been measured on actual target hardware.
- [ ] Visual regression screenshots exist for the required views and viewports.
- [ ] A blind or unfamiliar-player usability check has been performed before release.
- [ ] Known blockers, untested devices, licenses, and incomplete systems are documented honestly.
- [ ] Owner's final approval is received before merging the 1.0 PR.

---

## 16. Claude Kickoff Prompt

Use this prompt after the document is committed to `docs/datacentre/engine-v1.md` and the other relevant supplementary files are present in the branch:

> Read `docs/datacentre/README.md`, `Zuno Datacentre game plan.md`, `v0.1 rewrite/cold_aisle_01_rewrite_spec.md`, `v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md`, `additional-content-progression-spec.md`, `qol-v1.md`, `engine-v1.md`, `primary/economy.md`, `primary/prompt-phrases.md`, and `src/games/coldaisle/CLAUDE.md`. Then inspect the actual source tree and `BLOCKERS.md`. Do not assume planned SPARK modules or scaffolded gameplay engines are implemented. Produce a short audit of the current renderer, 3D stage, assets, UI, simulation/command architecture, vehicle/staff/Auto-Arrange engines, tests, and performance. Capture baseline screenshots and run the current build/tests before editing. Rank the top polish opportunities by player-visible impact, risk, and time. Choose one end-to-end vertical slice that can be completed and verified in the available window. Preserve existing working code, deterministic simulation, save compatibility, the command pipeline, and PR #84's draft status. Aim for exceptional presentation in graphics, UI, phone icons/avatars, vehicles, characters, and QoL, but do not attempt the entire AAA scope at once. Implement the highest-value slice, test it, capture before/after evidence, and finish with changed files, verified behavior, performance results, remaining blockers, and the next priority. Never claim work is complete without evidence.

---

## Final Principle

**Cold Aisle must be detailed where the player looks, polished where the player interacts, believable where the player observes, and fast everywhere.**

A beautiful vehicle is not enough if its controls are poor. A sophisticated AI system is not enough if characters look lifeless. A gorgeous phone mockup is not enough if its icons are inconsistent or its buttons do nothing. A detailed server rack is not enough if the cables are fake or the power simulation disagrees with its labels.

The standard is one coherent experience: graphics, simulation, AI, UI, QoL, audio, animation, and progression all describe the same living world.
