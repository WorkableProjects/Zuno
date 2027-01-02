# Zuno Datacentre (Cold Aisle): Master Game Plan v7.0 — **Cold Aisle 1.0 Release + SPARK Build**

**Date:** Dec 29, 2026 · **Authors:** Dutch + Gemini (Deep Research, SPARK Shared Engine & Full `0.1` Loop Rewrite)

**Target Repo:** `https://github.com/WorkableProjects/Zuno` (`src/engine/` + `src/games/coldaisle/`)

**Status:** **Execution-Ready** (`0.2` / Wave 1 complete on `coldaisle/v1` — **do not merge any PR before 1.0, and only with Dutch's final OK**)

> **Research Scope Note:** `WorkableProjects/Zuno` and `WorkableProjects/ChemistryWorks` were not publicly reachable/indexed during external verification, so all existing repo paths and `0.1`/`0.2` status items below are preserved verbatim from Dutch's Revision 5/6 handoff.
-
> **Insider/Owner Only for 1.0:** For Cold Aisle, Insiders and the Owner can only play Cold Aisle once this PR is merged. Meaning, you need to implement [issue 92](https://github.com/WorkableProjects/Zuno/issues/92) for the owner to designate the Insider ROLE for those who are Insiders in the admin panel and code in how to stop non-insiders or not the owner to access Cold Aisle.
-
> Read ALL files in the /docs/datacentre folder to understand everything! Reading the files, this oplan, loading skills, etc., is NOT optional.

## 0. Introducing **SPARK** — Zuno's Shared Game Engine

**SPARK** = ***S*****imulation, *P*hysics, *A*udio & *R*endering *K*ernel**

* The engine that will lead Cold Aisle and games beyond; even GGM later on.

### SPARK Shared Engine (`src/engine/`) — Master Spec

#### 1. How to Easily Build SPARK Alongside Cold Aisle 1.0 (200%+ Speedup Plan)

Building SPARK *alongside* Cold Aisle 1.0 is faster than building Cold Aisle alone because every subsystem is written **once** as a clean, reusable building block instead of tangled inside game files:

1. **Extract-as-you-go (Zero Idle Engine Work):** Never pause Cold Aisle to "finish the engine." When a Cold Aisle Wave needs a feature (e.g., daylight, Jolt boxes, hold-to-use ring, save locks, spatial fan audio), write the generic leaf inside `src/engine/` first, then plug Cold Aisle into it with a 5–20 line config call.

2. **Data-Driven Game Layer = 2×–3× Less Cold Aisle Code:** Instead of hand-coding 24 racks, 15 tools, 10 properties, and 50 UI screens with custom Three.js/audio/input boilerplate, Cold Aisle passes small typed manifests into SPARK factories (`createLightRig()`, `createInteractable()`, `createPhysicsBody()`, `createSoundZone()`, `createPanel()`). One SPARK leaf replaces dozens of duplicated game snippets.

3. **One Build Order Tied Directly to Cold Aisle Waves:**

   * **Wave 2 (Rewrite `0.1` loop + Boot/Menu):** `core/`, `render/pipeline/`, `render/lighting/`, `input/`, `logo-intro/`, `shell/boot/`, `shell/menus/`, `ui/`, `assets/`, `persist/`

   * **Wave 3 (Physical Feel, Sound & World):** `physics/`, `audio/`, `world/interaction/`, `world/nav/`, `render/environment/`, `render/fx/`

   * **Wave 4 (Living Data Center & Staff):** `animation/`, `world/ai/`, `world/systems/`, `ui/surfaces/`, `qa/`

   * **Wave 5 (Polish, Scale & Reuse Proof):** `render/debug/`, `platform/` interfaces, `qa/automated/` — plus verify a tiny blank "Hello SPARK" test scene boots in `< 30` lines.

4. **Stub-to-Full Leaf Pattern:** Every leaf file starts working on Day 1 with a minimal, typed implementation (10–40 lines) and a passing invariant check. Fancy polish (e.g., volumetric clouds, SSR water, full foot IK) drops into that *exact* file later without touching Cold Aisle.

5. **Kill Copy-Paste Bugs Permanently:** Bug fixes in `input/camera`, `persist/locks`, `audio/mixer`, or `render/recovery` automatically fix every screen, mode, and future Zuno game at the same time—cutting regression debugging time dramatically.

#### 2. Full Structure (All Unified MVP; Cold Aisle uses all of it [and SPARK is fully built])

```text
src/engine/ (SPARK)
├── core/
│   ├── loop/
│   │   ├── clock.ts                  # Fixed-timestep sim (10–60 Hz)
│   │   ├── interpolator.ts           # Smooth 60–120 Hz visual lerp
│   │   ├── timeScale.ts              # Pause, slow-mo, fast-forward (1x–100x)
│   │   └── frameBudget.ts            # Per-frame CPU budget & stutter guard
│   ├── sim/
│   │   ├── rng/
│   │   │   ├── mulberry32.ts         # Deterministic seeded PRNG
│   │   │   ├── streams.ts            # Isolated streams (world, audio, loot, ai)
│   │   │   └── noise.ts              # Seeded Perlin/Simplex noise helpers
│   │   ├── commands/
│   │   │   ├── bus.ts                # validate → apply → emitReaction
│   │   │   ├── queue.ts              # Deferred & replayable command queue
│   │   │   └── middleware.ts         # Logging, God-mode gates, permission hooks
│   │   ├── state/
│   │   │   ├── snapshots.ts          # Immutable state slices
│   │   │   ├── diff.ts               # Structural diff for UI & save deltas
│   │   │   └── undo.ts               # Undo/redo ring buffer
│   │   ├── math/
│   │   │   ├── units.ts              # Metric/imperial, watts, temps, currency
│   │   │   ├── curves.ts             # Easing, lerp, damp, ramp helpers
│   │   │   └── bounds.ts             # AABB, sphere, frustum math helpers
│   │   └── invariants.ts             # NaN, bounds & state-sanity checks
│   └── runtime/
│       ├── events.ts                 # Typed pub/sub event bus
│       ├── registry.ts               # Generic ID → definition registry
│       ├── manifest.ts               # SparkGameManifest boot contract
│       ├── config.ts                 # Feature flags, quality presets & CVars
│       ├── jobs/
│       │   ├── pool.ts               # Web Worker pool
│       │   └── priority.ts           # Task scheduling & cancellation
│       └── memory/
│           ├── pools.ts              # Reusable vector/object pools
│           └── disposable.ts         # Leak-free GPU/CPU cleanup tracker
│
├── render/
│   ├── pipeline/
│   │   ├── renderer.ts               # WebGL2 init, DPR clamp, resize observer
│   │   ├── frameGraph.ts             # Ordered pass runner (shadow → main → post)
│   │   ├── prewarm.ts                # renderer.compileAsync shader warmup
│   │   ├── recovery.ts               # webglcontextlost/restored auto-rebuild
│   │   ├── culling/
│   │   │   ├── frustum.ts            # View frustum culling
│   │   │   ├── distance.ts           # Tiered distance culling
│   │   │   └── occlusion.ts          # Room/portal visibility helper
│   │   └── batching/
│   │       ├── instanced.ts          # InstancedMesh batcher
│   │       ├── merge.ts              # Static geometry baking
│   │       └── matCache.ts           # Material deduplication cache
│   ├── environment/
│   │   ├── sky/
│   │   │   ├── atmosphere.ts         # Rayleigh/Mie sky dome
│   │   │   ├── celestial.ts          # Sun, moon, starfield positions
│   │   │   ├── clouds.ts             # Layered drifting clouds
│   │   │   └── fog.ts                # Exponential & height fog presets
│   │   ├── weather/
│   │   │   ├── controller.ts         # Weather state machine & smooth transitions
│   │   │   ├── precip/
│   │   │   │   ├── rain.ts           # Rain streaks & splash rings
│   │   │   │   └── snow.ts           # Falling snow & accumulation mask
│   │   │   ├── storm/
│   │   │   │   ├── lightning.ts      # Flash timing, sky spike, thunder cue
│   │   │   │   └── wind.ts           # Shared wind vector field
│   │   │   └── wetness.ts            # Wet roughness sheen & puddle buildup
│   │   ├── water/
│   │   │   ├── surface.ts            # Gerstner waves & normal ripples
│   │   │   ├── reflections.ts        # Planar/SSR reflections
│   │   │   ├── caustics.ts           # Shallow water light patterns
│   │   │   └── foam.ts               # Shoreline & wake foam
│   │   └── terrain/
│   │       ├── heightmap.ts          # Chunked heightfields
│   │       ├── splat.ts              # Ground texture blending
│   │       ├── roads.ts              # Spline asphalt/curb decals
│   │       └── foliage/
│   │           ├── grass.ts          # Wind-bent instanced blades
│   │           ├── shrubs.ts         # Bush & hedge clusters
│   │           └── trees.ts          # LOD tree scatter
│   ├── lighting/
│   │   ├── presets.ts                # Daylight, overcast, golden hour, night
│   │   ├── direct/
│   │   │   ├── sun.ts                # Key directional light
│   │   │   ├── localLights.ts        # Pooled point/spot lights (LEDs, lamps)
│   │   │   └── shadows/
│   │   │       ├── cascades.ts       # Cascaded shadow maps (CSM)
│   │   │       └── contact.ts        # Grounding contact shadows
│   │   ├── indirect/
│   │   │   ├── probes.ts             # LightProbeGridWebGL bounce lighting
│   │   │   └── ibl.ts                # PMREM sky/room reflections
│   │   └── materials/
│   │       ├── pbr.ts                # Standard PBR presets (metal, glass, matte)
│   │       ├── emissive.ts           # LED/indicator/screen glow helpers
│   │       ├── textures/
│   │       │   ├── ktx2.ts           # ETC1S / UASTC loader & mipmaps
│   │       │   ├── atlas.ts          # Sprite/trim-sheet packing
│   │       │   └── procedural.ts     # Tileable noise/grid/concrete generators
│   │       └── decals.ts             # Projected scuffs, marks, tire tracks
│   ├── post/
│   │   ├── tonemap.ts                # AgX tone mapping
│   │   ├── exposure.ts               # Smooth auto/manual exposure
│   │   ├── bloom.ts                  # Subtle emissive glow
│   │   ├── ao.ts                     # Contact/ambient occlusion pass
│   │   ├── dof.ts                    # Focus-mode shallow depth of field
│   │   └── grading.ts                # LUT & color temperature curves
│   └── debug/
│       ├── viz.ts                    # Wireframe, bounds, overdraw heatmaps
│       └── stats.ts                  # Draw calls, triangles, texture memory
│
├── vfx/                              # Dedicated visual effects engine
│   ├── particles/
│   │   ├── emitter.ts                # Reusable instanced GPU emitter
│   │   ├── sparks.ts                 # Electrical shorts & impact bursts
│   │   ├── smoke.ts                  # Steam, exhaust, dust motes
│   │   └── debris.ts                 # Small flying chips & scraps
│   ├── trails/
│   │   ├── fiberPulse.ts             # Animated data/power cable pulses
│   │   ├── ribbons.ts                # Motion trails & vehicle streaks
│   │   └── arcs.ts                   # Electric discharge / flash arcs
│   └── shaders/
│       ├── library.ts                # Shared GLSL chunks & uniforms
│       ├── heatHaze.ts               # Air distortion shimmer
│       └── screenFx.ts               # Vignette, flicker, fade curves
│
├── camera/                           # Cinemachine-style virtual camera engine
│   ├── brain.ts                      # Priority stack & smooth cross-blending
│   ├── collision.ts                  # Wall/prop spring-arm avoidance
│   ├── shake.ts                      # Impulse trauma shake (clamped, toggleable)
│   ├── rails.ts                      # Spline tracks for intros & reveals
│   ├── rigs/
│   │   ├── firstPerson.ts            # Walk/carry view
│   │   ├── thirdPerson.ts            # Orbit/follow view
│   │   ├── focus.ts                  # Snap-to-object inspection view
│   │   ├── overview.ts               # Top-down layout camera
│   │   └── conversation.ts           # Framing for 1-on-1 talks & group meetings
│   └── photoMode.ts                  # Free cam, FOV, DOF, filters → Gallery save
│
├── physics/
│   ├── worker/
│   │   ├── jolt.ts                   # Single-threaded Jolt WASM host
│   │   ├── sync.ts                   # Ring-buffer transform bridge to render/
│   │   └── step.ts                   # Fixed substep & pause handling
│   ├── simulation/
│   │   ├── layers.ts                 # Collision layer/mask matrix
│   │   ├── materials.ts              # Friction & bounciness presets
│   │   ├── bodies/
│   │   │   ├── shapes.ts             # Box, sphere, capsule, convex, mesh
│   │   │   ├── rigid.ts              # Dynamic/kinematic/static + CCD
│   │   │   └── sleep.ts              # Idle wake/sleep policy
│   │   ├── constraints/
│   │   │   ├── joints.ts             # Hinges, sliders, springs, ball joints
│   │   │   └── cables.ts             # Slack/tension cable solver
│   │   └── queries/
│   │       ├── raycast.ts            # Interaction picks & line-of-sight
│   │       ├── shapecast.ts          # Placement & clearance sweeps
│   │       └── overlap.ts            # Trigger spheres & volumes
│   └── rigs/
│       ├── character/
│       │   ├── capsule.ts            # Slopes, stairs, ground snap
│       │   └── feel.ts               # Acceleration, friction, coyote time
│       ├── vehicle/
│       │   ├── chassis.ts            # Suspension & weight transfer
│       │   ├── drivetrain.ts         # Torque curve, steering, grip
│       │   └── forklift.ts           # Pallet/lift attachment helper
│       ├── carry.ts                  # Smooth spring-follow held box/item rig
│       ├── buoyancy.ts               # Boats & floating props
│       └── destruction.ts            # Pre-fractured swap & debris lifetime
│
├── animation/
│   ├── character/
│   │   ├── skeletal.ts               # SkinnedMesh & normalized bone map
│   │   ├── mixer.ts                  # Crossfade & layer mask controller
│   │   ├── locomotion.ts             # Idle/walk/run/carry blend trees
│   │   ├── expressions.ts            # Posture, tension, nod, shrug, eye contact
│   │   └── ik/
│   │       ├── foot.ts               # Ground-level foot placement
│   │       ├── lookAt.ts             # Head/eye tracking during conversations
│   │       └── hand.ts               # Grip snapping to handles/tools
│   ├── procedural/
│   │   ├── springs.ts                # Sway, recoil, door bounce, breath
│   │   ├── headbob.ts                # Velocity-scaled camera bob
│   │   └── reveal.ts                 # Unpack/float-upward placement animations
│   └── cinematics/
│       ├── timeline.ts               # Keyframe tracks & event cues
│       └── transitions.ts            # Cut, blend, ease-to-player handoff
│
├── audio/
│   ├── engine/
│   │   ├── unlock.ts                 # First-gesture unlock & focus mute
│   │   └── mixer/
│   │       ├── buses.ts              # Master, SFX, Music, Ambient, Voice
│   │       ├── limiter.ts            # DynamicsCompressorNode peak guard
│   │       └── ducking.ts            # Auto-lower music during voice/alerts
│   ├── spatial/
│   │   ├── hrtf.ts                   # 3D PannerNode & distance rolloff
│   │   ├── doppler.ts                # Pitch shift for moving vehicles/fans
│   │   └── acoustics/
│   │       ├── reverb.ts             # Room/hall/garage impulse zones
│   │       └── occlusion.ts          # Wall/door muffling filter
│   └── playback/
│       ├── sfx/
│       │   ├── pool.ts               # Variance-pitched one-shots
│       │   ├── foley.ts              # Material footsteps, drops & clicks
│       │   └── ui.ts                 # Subtle hover, press, snap, error ticks
│       ├── ambient/
│       │   ├── zones.ts              # Room tone, ambient hum & weather beds
│       │   └── crossfade.ts          # Smooth indoor/outdoor blending
│       ├── music/
│       │   ├── stems.ts              # Adaptive layered loop playback
│       │   ├── scheduler.ts          # Bar-aligned track transitions
│       │   └── loudness.ts           # LUFS target trim & anti-peak guard
│       └── voice/
│           ├── runner.ts             # Clips & subtitle timing sync
│           ├── barks.ts              # Context-aware agent bark selector
│           └── filters.ts            # Phone/radio/intercom EQ chain
│
├── input/                            # PC + Xbox + PS5 DualSense + Haptics
│   ├── devices/
│   │   ├── keyboard.ts               # Key state, remapping & conflict check
│   │   ├── mouse.ts                  # Raw delta, wheel, smoothing & sensitivity
│   │   ├── gamepad/
│   │   │   ├── detector.ts           # Auto-detect Xbox / PS5 DualSense / Generic
│   │   │   ├── glyphs.ts             # Dynamic button prompts (KB / Xbox / PS)
│   │   │   ├── xbox.ts               # XInput mapping + Impulse Trigger check
│   │   │   ├── dualsense.ts          # WebHID DualSense / Edge (Chromium desktop, USB/BT)
│   │   │   └── calibration.ts        # Deadzones, response curves, drift trim
│   │   └── touch.ts                  # Virtual sticks & tap/pinch gestures
│   ├── mapping/
│   │   ├── actions.ts                # Named actions ("interact", "use", "talk")
│   │   ├── contexts.ts               # Menu / Walk / Carry / Focus / Vehicle / Talk
│   │   ├── chords.ts                 # Hold/double-tap/radial modifiers
│   │   └── tools.ts                  # Radial tool belt & held-item slots
│   ├── haptics/
│   │   ├── router.ts                 # Unified haptic event → best available device
│   │   ├── standard.ts               # Gamepad dual-rumble (Chrome/Edge/Safari)
│   │   ├── xboxTriggers.ts           # trigger-rumble (left/right, Chrome/Edge 126+)
│   │   ├── dualsenseTriggers.ts      # 10-zone adaptive triggers (Resistance/Weapon/Buzz)
│   │   ├── dualsenseLights.ts        # Lightbar, player LEDs & mic LED state colors
│   │   ├── presets.ts                # Click, snap, heavy thud, fault buzz, resistance
│   │   └── safety.ts                 # Auto-reset triggers on blur/disconnect/unload
│   ├── pointerLock.ts                # Safe lock + non-trapping drag fallback
│   └── accessibility.ts              # FOV, invert, one-hand, reduced motion
│
├── ai/                               # General-purpose agent & RDR2/GTA-style social engine
│   ├── decision/
│   │   ├── fsm.ts                    # Finite state machines
│   │   ├── behaviorTrees.ts          # Selector/sequence/guard nodes
│   │   └── utility.ts                # Need- & mood-based action scoring
│   ├── life/
│   │   ├── schedules.ts              # Daily routines & activity transitions
│   │   ├── needs.ts                  # Generic agent meters (energy, stress, mood, etc.)
│   │   ├── personality.ts            # Trait axes (-1..+1: integrity, grit, tact, ego, loyalty)
│   │   └── senses.ts                 # Vision cones, hearing radius & proximity
│   ├── social/
│   │   ├── memory/
│   │   │   ├── episodic.ts           # Per-agent log of past player actions & events
│   │   │   ├── decay.ts              # Time decay (minor events fade; major events stick)
│   │   │   └── sentiment.ts          # Trust, respect, fear, resentment & affinity scores
│   │   ├── reputation/
│   │   │   ├── personal.ts           # Player style/honor score (fair vs. ruthless)
│   │   │   ├── group.ts              # Team/faction/community-wide morale & cohesion
│   │   │   └── external.ts           # Broader public reputation score
│   │   ├── witnesses/
│   │   │   ├── detector.ts           # Who actually saw or heard an action happen
│   │   │   ├── gossip.ts             # Timed rumor spread across connected agents
│   │   │   └── fallout.ts            # Downstream reactions (loyalty, grudges, leaks, exits)
│   │   ├── interaction/
│   │   │   ├── verbs.ts              # Configurable verbs (greet, praise, confront, defuse, etc.)
│   │   │   ├── dialogue.ts           # Branching runner gated by memory, traits & reputation
│   │   │   └── bodyLanguage.ts       # Drives posture, gaze & voice bark tone
│   │   └── outcomes/
│   │       ├── feedback.ts           # Structured check-ins, warnings, rewards & status changes
│   │       └── separation.ts         # Generic removal/dismissal modes (private, mutual, public, hostile)
│   └── factions/
│       ├── standing.ts               # Faction/group attitudes & rivalry rules
│       └── relations.ts              # Cross-agent friendships, alliances & cliques
│
├── economy/                          # Reusable financial & market engine
│   ├── ledger.ts                     # Double-entry transaction log & balances
│   ├── pricing.ts                    # Demand/supply curves, markups & discounts
│   ├── depreciation.ts               # Age/wear curves
│   ├── contracts.ts                  # Agreements, SLAs, penalties & bonuses
│   └── billing.ts                    # Recurring bills, interest, late fees & credit
│
├── scripting/                        # Data-driven story, event & tutorial graphs
│   ├── graph.ts                      # JSON node runner (triggers → checks → actions)
│   ├── conditions.ts                 # State/memory/reputation/time predicates
│   ├── quests.ts                     # Objectives, tutorials & ask-before-skip hooks
│   └── cutscenes.ts                  # Orchestrates camera + dialogue + audio cues
│
├── world/
│   ├── layout/
│   │   ├── scenes.ts                 # Additive rooms & seamless switching
│   │   ├── chunks.ts                 # World streaming & origin rebasing
│   │   ├── portals.ts                # Doorway culling & zone handoffs
│   │   └── zones.ts                  # Trigger volumes & indoor/outdoor tags
│   ├── interaction/
│   │   ├── interactables.ts          # Raycast + prompt + hold-to-use ("No Silent Clicks")
│   │   ├── highlights.ts             # Subtle outline/glow on targeted items
│   │   ├── placement/
│   │   │   ├── grid.ts               # Snap & rotation rules
│   │   │   ├── validator.ts          # Overlap/clearance/budget checks
│   │   │   └── ghost.ts              # Valid/invalid collision preview mesh
│   │   └── props.ts                  # Doors, switches, drawers, breakables
│   ├── systems/
│   │   ├── time.ts                   # Calendar, day/night, seasons, sleep skip
│   │   └── pickups.ts                # Containers, stacks, weight, crates
│   └── nav/
│       ├── grid/
│       │   ├── occupancy.ts          # Dynamic 2D grid (< 1 ms re-bake)
│       │   └── navmesh.ts            # Multi-floor stair/elevator links
│       ├── pathfinding.ts            # A* / JPS routing
│       ├── steering.ts               # Crowd avoidance & smooth turns
│       └── rescue.ts                 # Anti-trap unstuck & safe-spawn rescue
│
├── logo-intro/                       # Dedicated SPARK × Game custom logo intro engine (REQUIRED per game)
│   ├── contract.ts                   # SparkLogoIntroPlugin interface (each game supplies its own animation)
│   ├── assets/
│   │   ├── registry.ts               # Loads official SPARK logos from ~/public/SPARK
│   │   └── fallback.ts               # Safe minimal slate if a logo file is missing
│   ├── playback/
│   │   ├── player.ts                 # Timeline runner & WebGL2/SVG/Canvas layer host
│   │   ├── skip.ts                   # Skippable after 0.5 s via Click / Space / Esc
│   │   └── audio.ts                  # Subtle synth sting unlocked on first gesture
│   └── handoff.ts                    # Zero-cut dissolve straight into live 3D main menu
│
├── shell/
│   ├── boot/
│   │   ├── orchestrator.ts           # Runs logo-intro/ while pre-warming in background
│   │   ├── prewarm.ts                # Hidden shader & asset warmup
│   │   └── transitions.ts            # Fades, curtains & scene swaps
│   ├── menus/
│   │   ├── mainMenu.ts               # Live 3D backdrop + slot select
│   │   └── screens/
│   │       ├── settings.ts           # Graphics/audio/input/haptics/access UI
│   │       ├── pause.ts              # Resume/save/exit
│   │       ├── slots.ts              # Load/save/delete/export picker
│   │       └── info.ts               # Credits, changelog, error boundary
│   └── l10n/
│       ├── strings.ts                # Translation table & fallback keys
│       └── format.ts                 # Currency, dates, plurals, RTL
│
├── ui/                               # Dedicated shared UI engine (reusable across ALL Zuno games)
│   ├── theme/
│   │   ├── tokens.ts                 # Colors, fonts, spacing, radii, z-index scale
│   │   └── presets.ts                # Dark, daylight & high-contrast themes
│   ├── kit/
│   │   ├── controls.ts               # Buttons, sliders, toggles, tabs, dropdowns
│   │   ├── overlays.ts               # Modals, drawers, popovers & focus traps
│   │   ├── data.ts                   # Cards, tables, gauges, meters & sparklines
│   │   └── feedback.ts               # Toasts, banners, spinners & hold-to-use rings
│   ├── hud/
│   │   ├── anchors.ts                # Reticle, compass, minimap frame & prompt badges
│   │   └── notifications.ts          # Cooldown-gated alert queue
│   ├── surfaces/
│   │   ├── canvasTexture.ts          # Dirty-flagged in-world 3D screens (monitors, phones)
│   │   └── domOverlay.ts             # Crisp React/DOM Focus-mode overlay handoff
│   └── accessibility/
│       ├── focus.ts                  # Keyboard/gamepad tab order & focus rings
│       └── motion.ts                 # Reduced-motion & text-scaling hooks
│
├── persist/
│   ├── storage/
│   │   ├── adapter.ts                # IndexedDB / OPFS + quota guard
│   │   ├── compression.ts            # Fast delta/gzip encoding
│   │   └── checksum.ts               # Corruption detection on load
│   ├── safety/
│   │   ├── locks.ts                  # Web Locks API two-tab protection
│   │   ├── conflicts.ts              # BroadcastChannel conflict UI
│   │   └── backups.ts                # Rolling auto-backups
│   └── schema/
│       ├── slots.ts                  # Save slots, thumbnails, quick-save
│       ├── migrate.ts                # Versioned upgrade pipeline
│       ├── settings.ts               # Shared user preferences
│       └── export.ts                 # JSON import/export & share codes
│
├── assets/
│   ├── pipeline/
│   │   ├── manifest.ts               # Declarative asset list + progress bar
│   │   ├── loaders/
│   │   │   ├── gltf.ts               # GLB/GLTF + DRACO/Meshopt
│   │   │   ├── env.ts                # HDR / EXR environment maps
│   │   │   └── media.ts              # Audio, fonts & JSON loaders
│   │   └── streaming.ts              # Prefetch, ref-count, LRU eviction
│   ├── geometry/
│   │   ├── lod.ts                    # 3-tier LOD & billboard fallbacks
│   │   └── procedural.ts             # Rounded boxes, pipes, racks, grayboxing
│   └── legal/
│       └── credits.ts                # CC0/CC-BY CREDITS.json validator
│
├── telemetry/                        # Diagnostics, metrics & balance tracking
│   ├── logger.ts                     # Structured leveled logs & ring buffer
│   ├── crashes.ts                    # Error boundary & unhandled-rejection capture
│   ├── balance.ts                    # Economy source/sink & pacing snapshots
│   └── heatmaps.ts                   # Optional playtest position/interaction logs
│
├── platform/
│   ├── net/
│   │   ├── transport.ts              # WebSocket/WebRTC + reconnect
│   │   ├── session.ts                # Lobbies, invite codes, host/client
│   │   ├── sync.ts                   # Delta snapshots & interpolation
│   │   └── services/
│   │       ├── auth.ts               # Profile/token adapter
│   │       ├── leaderboards.ts       # Scores & achievements
│   │       └── cloudSave.ts          # Cross-device sync
│   └── modding/
│       ├── plugins.ts                # Sandboxed hook loader
│       ├── packs.ts                  # Texture/model/audio overrides
│       └── workshop.ts               # Shareable JSON blueprints
│
└── qa/
    ├── automated/
    │   ├── fuzz.ts                   # 100K+ random command fuzzer
    │   ├── soak.ts                   # Multi-era drift soak runner
    │   ├── migrations.ts             # Golden save upgrade tests
    │   └── budgets.ts                # Automated bundle/tri/draw-call checks
    └── interactive/
        ├── replay.ts                 # Deterministic bug-repro recorder
        ├── profiler.ts               # Live FPS, draw calls, tris & memory
        ├── screenshots.ts            # Playwright visual regression snapshots
        ├── console.ts                # Dev/God-mode command console
        └── overlay.ts                # Live HUD stats & invariant checks

src/games/coldaisle/                  # COLD AISLE GAME LAYER (Built ON TOP of SPARK)
├── bootIntro/                        # Cold Aisle's unique SPARK logo intro animation (uses ~/public/SPARK)
├── sim/engines/01..24/               # Cold Aisle's 24 domain-specific gameplay engines (life, banking, racks, AI market, factories, etc.)
├── field3d/                          # Cold Aisle-specific models, rooms, cables, hero hardware, reference layouts
├── ui/                               # Zuno OS (Zuno Home), held 3D phone/tablet apps, diegetic badges, inline tokens
├── trophyData.ts                     # 350+ Cold Aisle trophies & emblems
└── BLOCKERS.md                       # Open external assets, licenses, and deferred items

# Notes:
# - `ai/` stays 100% game-agnostic so every Zuno game plugs into it with its own labels:
#   • Cold Aisle maps `social/interaction/` & `social/outcomes/` to staff talks, praise, reprimands,
#     1-on-1 check-ins, PIPs, raises, and how you fire people (private + severance vs. public/hostile),
#     with witnesses spreading rumors through `gossip.ts` to impact morale, hiring, and company reputation.
#   • Future games (e.g., Gridiron GM) reuse the exact same `ai/` engine for locker-room chemistry,
#     trades/cuts, press conferences, fan approval, and player trust — zero engine rewrites.
# - `input/` haptics follow real browser support automatically via `haptics/router.ts`:
#   • `dual-rumble`: Chrome 68+, Edge 15+, Opera 55+, Safari 16.4+, Chrome Android 68+ (no Firefox).
#   • Xbox `trigger-rumble`: Chrome 126+, Edge 126+, Opera 112+, Chrome Android 126+ (no Firefox/Safari).
#   • PS5 DualSense / Edge (WebHID): desktop Chrome/Edge/Opera (USB or BT) for 10-zone adaptive triggers,
#     RGB lightbar, LEDs, gyro, touchpad & compatibility rumble (browsers cannot drive voice-coil HD
#     haptics over the audio channel). `haptics/safety.ts` MUST reset triggers on disconnect/unload.
# - `economy/`, `camera/`, `vfx/`, `scripting/`, and `telemetry/` are all reusable across Cold Aisle,
#   Gridiron GM, and every future Zuno game — zero duplicated boilerplate.
```

#### 3. Rules for Using SPARK

1. **One-Way Imports Only:** `src/games/*` may import from `src/engine/*`. **`src/engine/*` must NEVER import from `src/games/*`.** Zero game-specific names, IDs, or lore inside SPARK.

2. **Every Game Boots via `SparkGameManifest`:** A game only supplies its ID, title, initial scene, command registry, save schema, and settings defaults. SPARK owns the boot intro, shader pre-warm, save lock, audio unlock, and main menu shell automatically.

3. **No Silent Clicks / No Trapped Cameras:** Every interactable registered in `world/interaction/interactables.ts` must expose a hover prompt, action name, and immediate visual/audio feedback. Camera rigs must always release cleanly on `Esc`, focus loss, or mode switch.

4. **Deterministic Sim, Separate Visuals:** All gameplay math goes through `core/sim/commands/bus.ts` using seeded `core/sim/rng/`. `render/`, `audio/`, and `animation/` only *read* snapshots and never mutate simulation state directly.

5. **Dispose What You Allocate:** Every mesh, geometry, material, texture, render target, and audio node registers with `core/runtime/memory/disposable.ts`. Scene swaps must leave GPU memory flat.

6. **Single-File Barrel Rule:** Every top-level folder exports a clean `index.ts` public API. Game code imports from `@engine/render`, `@engine/physics`, etc.—never deep internal leaf paths—so refactoring internals never breaks games.

7. **Graceful Fallbacks Always:** Missing assets fall back to graybox meshes + logged warning; missing WebGL context triggers `render/pipeline/recovery.ts`; missing audio permissions unlock cleanly on first user gesture; blocked storage degrades gracefully with a clear banner.

8. **Budget Enforcement:** Any PR that pushes a game past its target (`≤ 100` draw calls, `≤ 500K` tris, `60 fps @ 1080p`, `< 30 MB` initial load) must be caught by `qa/automated/budgets.ts` before merge.

9. **Mandatory Unique SPARK Logo Intro (Per-Game Rule):** Every game built on SPARK **must** implement its own custom `bootIntro/` plugin for `src/engine/logo-intro/` using the official SPARK logos in **`~/public/SPARK`**. No two games share a generic logo animation—each game themes the SPARK logo around its own identity (e.g., **Cold Aisle** uses a datacenter/server-rack/LED/fiber-pulse SPARK intro; **Gridiron GM (GGM)** uses a football-based SPARK animation on bootup).

**Why this separation matters:** When a game after Cold Aisle (including GGM later on) starts, it plugs straight into `src/engine/` and immediately gets **AgX daylight lighting, Jolt physics boxes, non-trapping 3-mode controls, HRTF spatial audio, two-tab save locks, custom intro, and live 3D main menu**—with zero copy-pasting.

## 1. Custom Boot Intro → Live 3D Main Menu (`src/engine/logo-intro/` + `src/engine/shell/`)

Every **SPARK** game launches with a crisp, memorable, zero-stutter entry flow:

1. **Custom Boot Intro (3–4 seconds, skippable after 0.5 s via `Click / Space / Esc`):**

* **Unique per-game SPARK animation (loaded from `~/public/SPARK`):** Powered by the dedicated `src/engine/logo-intro/` section—every SPARK game **must** ship its own custom `bootIntro/` animation starring the SPARK logo (e.g., **Cold Aisle** gets a bespoke datacenter-themed animation—server rack power-up, LED sweep, fiber pulse revealing the SPARK mark and **`Zuno`**—while **Gridiron GM** gets a football-based SPARK animation). Subtle synth chime unlocked on first interaction, never loud or jarring.

* **Hidden work behind the intro:** Preloads critical GLB/KTX2 assets, initializes Jolt Worker, runs `await renderer.compileAsync()` off-scene, and pre-warms `AudioContext` so the transition into the menu is **instant with zero stutter**.

2. **Live 3D Main Menu (Zero Static Wallpaper):**

* Renders your actual **active save's garage/datacenter** in gentle AgX daylight orbit (or a crisp starter California garage for brand-new players).

* **Left/Clean Glass Rail:**

  * **Continue** *(instant resume into last played slot, shows Era & cash)*

  * **New Game** *(opens Character, Backstory, Company Name, Logo & Bank Wizard)*

  * **Load Save** *(3 slots + rolling backups + JSON Import/Export)*

  * **Settings** *(Graphics/Performance Governor, Music/SFX/Fan sliders, Controls/Sensitivity, FOV, Camera Shake, Colorblind Shapes, Key Remap)*

  * **Changelog** *(static `changelog.json` notifier)*

  * **Credits** *(auto-rendered from `CREDITS.json` + Music Credits)*

* Pressing **Continue** smoothly glides the orbit camera straight down behind the player's eyes with zero hard black cut.

## 2. CRITICAL: Full `0.1` Gameplay Loop Rewrite Mandate

> **⚠️ Read Before Touching Wave 2:** Do **NOT** patch the new features onto the old `0.1` loop.
>
> As confirmed by the Dec 29 playtest (including the broken **Tutorial `E` to Bench** interaction), achieving the new Cold Aisle vision—life needs, personal care, early 9-to-5 job, real shipping/Jolt boxes, movable furniture, 3-mode non-trapping controls, Zuno OS, and 24 engines—**requires rewriting the full `0.1` gameplay loop from the ground up** on top of the clean Wave 1 (`0.2`) architecture and **SPARK**.

**Rewrite Strategy (Keep What Works, Replace the Loop):**

* **KEEP from `0.1` / `0.2`:** Wave 1 foundation (`sim/schema.ts`, `commands.ts`, `invariants.ts`, `rng.ts`, `pathfinding.ts`, 24 engine scaffolds), God Mode drawer (`G`), `Midnight_Meridian.mp3` audio trim, 200+ trophy art/definitions, 25 inline icons, `economy.md`, `prompt-phrases.md`, and `0.1 → v2+` save migrations.

* **REWRITE from scratch in Wave 2:** The entire player loop (Boot Intro → Main Menu → New-Game Wizard → Wake up in Garage House → Needs/Job/Bills → 3-mode Walk/Focus/Overview controls → Physical Box Delivery & Jolt Unpack → Bench/Rack Assembly → Zuno OS & Held Phone/Tablet → Contextual Ask-Before-Skip Tutorials). This eliminates the broken `E`-to-Bench tutorial bug permanently instead of band-aiding it.

## 3. Locked Decisions (Confirmed by Dutch — Dec 29, 2026)

1. **Competitor Behavior:** **Customers & revenue competition only** (no sabotage, no DDoS, keep it realistic).

2. **All 50 US States Relocation:** **2.0 / Expansions** feature (new locations via carry-over profile). `1.0` starts in **California** and ships the modular Expansion Manifest hook ready for all 50 states in `2.0`.

3. **Storms & Hardware Faults:** **Realistic** frequency and causes (weather/grid surges, NEC 80% continuous breaker trips, thermal throttling, aging parts after \~41 months)—no "Cozy" mode toggle in `1.0`.

4. **Reference Assets & Mood:** `/docs/datacentre/references/` is **authoritative and up to date**—load relevant images at the start of every wave.

5. **Box / Moving / Expansion Feel:** No external video needed; follow the exact Jolt physics, float-upward reveal, hold-to-disassemble ring, and Optimal Position specs below.

6. **`0.1` Baseline Priority:** Main issue in `0.1` is **basic models, flat feel, and rough edges**—Wave 2 (controls/boxes/racks/OS/tools/life/full loop rewrite) + Wave 4 (graphics/lighting/models/audio) replace every placeholder systematically.

## 4. Agent Build Instructions & Guardrails

1. **Do not merge any PR before 1.0**, and only then with Dutch's explicit OK.

2. **Load `/docs/datacentre/references/` early** (16 reference sheets).

3. **Extract reusable systems into `src/engine/` (`SPARK`)** whenever building graphics, physics, audio, input, nav, save locks, intro, or main menu. Keep game-specific logic strictly inside `src/games/coldaisle/`.

4. **Two Non-Negotiable Core Laws:**

* **No Silent Clicks:** Every action triggers a proportional **reaction** (lighting, camera nudge, audio, physics, diegetic UI, staff behavior).

* **Zero Buggy Actions:** UI, 3D clicks, Zuno OS, held phone/tablet, and staff AI **never mutate state directly**—every action goes through `sim/commands.ts` (`validate → apply → emitReaction`).

5. **Shipping & Pre-Builts:** Manual parts ship via `shippingQueue` (never instant). **Pre-builts** can be bought **at any time for any reason** with zero artificial lockouts—while strictly obeying power, port, cooling, and collision limits.

6. **Hard Stop Guardrails:** No silent stubs (log external blockers in `BLOCKERS.md` and gate off); schema-first in `sim/schema.ts` + engine subfolders; backward migration from `0.1` (`coldaisle/v1`); static `changelog.json` fallback independent of any `ChemistryWorks` webhook.

### Files to Inspect Before Writing Code

* `src/games/coldaisle/sim/` — deterministic seeded simulation (`10 Hz`, Web Worker, Zuno math rules).

* `src/games/coldaisle/field3d/` — WebGL2/Three.js scene (`roomLayout.ts` defaults already moved into `sim/schema.ts`).

* `src/games/coldaisle/ui/` — UI components, Zuno Home / Zuno OS shell, inline token renderer.

* `src/games/coldaisle/trophyData.ts` · `economy.md` · `prompt-phrases.md` (330 quality phrases) · `src/games/coldaisle/BLOCKERS.md`.

## 5. Where It Stands (Dec 29, 2026)

Release **`0.2` (Wave 1 complete)** is playable and buildable on `coldaisle/v1`. The pull request is a draft and is not merged before `1.0`.

**Done in `0.2` (Wave 1: `0.1 → 0.2`)**

* $$
  x
  $$

   Core simulation architecture: `sim/schema.ts`, `sim/rng.ts` (`Mulberry32` wrapper), `sim/commands.ts` (atomic `validate → apply → emitReaction` bus with rollback & command log), `sim/invariants.ts`, `sim/pathfinding.ts` (`0.28 m` dynamic A\* with loading-bay anti-trap rescue).

* $$
  x
  $$

   Moved room furniture defaults from `field3d/roomLayout.ts` into `sim/schema.ts` with optional `GameState.roomLayout`, `GameState.engines`, and `GameState.godMode` fields and backward-compatible `0.1` migration (`persist/caSave.ts`, including fixing the dropped `settings.tutorial` bug).

* $$
  x
  $$

   Scaffolded all **24 modular engine folders** under `src/games/coldaisle/sim/engines/` (`schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, `index.ts`), with locked 2026 math in `06-banking-credit`, `07-bills-utilities` (`CA 19.88¢/kWh`), `15-shipping-logistics` (ETAs, fragile rolls, always-on pre-builts), and `16-racks-cabling` (NEC 80%, 3φ PDU, PUE, EIA-310 `24U`/`42U`/`24U-2`, strict auto-wire diagnostics).

* $$
  x
  $$

   **God mode drawer** (`G` hotkey / HUD **God** button) for QA progression & bug hunting: `1×/5×/25×/100×` speed, time warp, cash/RP grants, era jump `1–10`, auto-build bench, unpack all, finish training, repair & cool all, test express shipment, track toggle, and live invariant audit.

* $$
  x
  $$

   **Music & loudness audit:** Restored `public/music/coldaisle/CREDITS.md` (removed in `034c55f`), measured `Midnight_Meridian.mp3` (`173.27 s`, `-12.4 LUFS`, `+0.4 dBFS` true peak vs `Cold Aisle.mp3` `-25.5 LUFS`, `-9.3 dBFS`), and wired calibrated `0.22` (\~`-13.1 dB`) runtime trim in `audio/plan.ts` + `ColdAislePlay.tsx`. Source URL/open license of `Midnight_Meridian.mp3` still needs owner confirmation before `1.0`.

* $$
  x
  $$

   Audited `prompt-phrases.md` (330 phrases) and `references/` (16 sheets); logged Wave 2–5 deferrals & open external items in `src/games/coldaisle/BLOCKERS.md`.

* $$
  x
  $$

   Wave 1 automated verification: golden `0.1` save migration, 100K-command deterministic fuzz test, 10-era soak test, all 24 engine invariant/math tests, zero forbidden non-deterministic calls in `sim/`, and full `tsc --noEmit && vite build`.

**Known Bugs & Architecture Notes (Dec 29, 2026 Playtest)**

* $$
  
  $$

   **Bug — Tutorial `E` to Bench:** Pressing `E` during the tutorial to get to the Bench does not work *(resolved by the full Wave 2 loop rewrite).*

* $$
  
  $$

   **Architecture warning — Full loop rewrite:** Accomplishing the **new gameplay loop** (life needs, personal care, early 9-to-5 job, real shipping/Jolt boxes, movable room objects, 3-mode non-trapping controls, Zuno OS, 24 engines) **WILL** require **rewriting the full `0.1` loop from the ground up** rather than patching on top of the `0.1` flow.

**Done in `0.1`**

* $$
  x
  $$

   The room: walk, look, step up to the bench and sit down at the computer, with mouse, touch, keys or pad. Overview from above. A list instead of the room on devices without WebGL2.

* $$
  x
  $$

   Building by hand: 13 jobs from the case to the power button. Parts are carried to their place, paste is rubbed on, plugs are pulled in one by one, the lid is pressed shut, the system comes from a USB stick.

* $$
  x
  $$

   Deliveries: machines, fans and circuits come in a crate and work once they are unpacked.

* $$
  x
  $$

   The computer on the desk: ten programs, two of them marked as coming later (Skills, Blueprints).

* $$
  x
  $$

   Training one step at a time: size, text, cleaning by hand, training that you stop yourself, deploy.

* $$
  x
  $$

   All ten limits, contracts, eight research projects, seven plots of floor, heat, throttling and burned parts.

* $$
  x
  $$

   42 parts, 8 machines, 50 library entries, the 200 trophies with a picture each. Most trophies wait for what they ask about.

* $$
  x
  $$

   Three save slots, export, earnings while away (80%, at most 8 hours), sound from open recordings, a theme.

* $$
  x
  $$

   A tutorial of 13 steps that is played, not read.

* $$
  x
  $$

   The inline icons (25 of them, each with a live demo) and their dev page.

**Started**

* $$
  
  $$

   The economy: budgets for all ten eras and a simulated player are there. Eras 1 and 2 are tuned; later eras miss some targets (`economy.md`).

* $$
  
  $$

   The skill tree: 193 tiles are budgeted, only the start tile is in the game.

**Not started:** **SPARK** shared engine extraction (`src/engine/`), custom boot intro & live 3D main menu, full `0.1` loop rewrite, UI revamp, graphics overhaul, Jolt physics boxes, real-unit power/network/PUE gameplay, 10+ areas, movable room objects, 100 competitors, blueprints, staff hierarchy & automation, used parts, overclocking, eras 3–10, model families & biases, custom hardware/tech/factories, life needs & personal care, banking/credit/bills, sleep/time-skip, character/mirrors/cameras, properties/leisure/fleet, tools engine, tutorial ask-before-skip, multi-state 2.0 hook, vehicles & early day job, Zuno OS & 3D phone/tablet, multi-era skill trees, changelog notifier, post-1.0 expansions.

**Never checked:** frame rate on a real graphics card, a real phone, sound by ear, and whether ten minutes of building is fun for somebody who did not make it.

## 6. Pitch, Pillars, Reaction Tiers & Roblox References

* **One-frame test:** racks glowing, cables carrying light toward one model at the centre, staff walking between workstations, and empty plots around it waiting to be bought.

* **Roblox Inspirations:** **PC Simulator** (hands-on building, overclocking, workshop) · **Build an AI** (laptop → datacenter, token sales, rebirths, offline earnings) · **Build a Phone Empire** (garage → HQ, custom devices/logos, team hiring, R&D tech line, marketing + critic reviews).

* **Six Pillars:** (1) Always expanding · (2) You build the machines · (3) The model visibly grows · (4) Research & Knowledge · (5) People & Hierarchy · (6) Very long & Smooth (300+ hrs platinum, 60 fps @ 1080p).

| Impact Tier | Example Actions | World / Lighting / Camera | Audio & Tactile Feel | OS / Staff Reaction | 
| ----- | ----- | ----- | ----- | ----- | 
| **Micro** | Seat GPU/RAM/CPU, snap RJ45/power, flatten box, brush teeth | Spring-damped snap, 1–2 px nudge, amber → green LED, cable pulse | Latch click, RJ45 *snap*, hiss, brushing | Diegetic tick (`Link Up 10G`, `+10% Groomed`) | 
| **Meso** | Boot rack, freight arrives, model release, hire/1-on-1 | Staggered LED wave, bay light green, rolling door opens | Fan pitch ramp, relay *thunk*, POST chime | Staff glance/nod, `#wins` ping | 
| **Macro** | Quit day job, buy house/skyscraper, expand plot, factory online | Choreographed camera dolly, row-by-row lights on | Chord swell, transformer hum, applause | Zuno OS banner, ticker spike, trophy, Pillar | 
| **Fault** | Thunder/storm surge, breaker trip, thermal throttle, shutoff | Lights flicker/dim, amber UPS strips, red beacon, smoke | Heavy breaker *CLACK*, thunderclap, UPS chirp, fans 100% | Pinpointed fault badge (heroic recovery) | 

## 7. The 24 Modular Gameplay Engines (`src/games/coldaisle/sim/engines/`)

All 24 engines are **already scaffolded in `0.2`**. Keep each isolated (`schema.ts`, `commands.ts`, `tick.ts`, `invariants.ts`, `tests/`):

* **`01-life-needs`** — Hydration, hunger, hygiene, sleep (0–100), stress, mood buffs.

* **`02-personal-care`** — Toothbrush, razor, shower, soap, deodorant, skincare, **toilet paper** (Budget/Everyday/Luxury); fresh & rested gives **+5% to +20% Presentation & Negotiation Buff** on pay, promotions, APRs, morale, pitches, and customer income.

* **`03-time-sleep`** — GTA-style sleep/time-skip (`1h/4h/8h/Next Morning/Next Delivery`), fade clock sweep, wake-up summary, optional **"Let the Game Decide"** autopilot.

* **`04-character`** — Male/Female, name, pronouns, company name + **custom logo upload**, backstory (*Garage Tinkerer*, *Helpdesk Tech*, *CS Dropout*, *Repair Hustler*), hair/eyes/face/skin/body/outfits.

* **`05-mirrors-cameras`** — Proximity-gated planar `Reflector` mirrors (active only `< 3 m` & facing) + working phone camera saving to **Zuno OS Gallery** for marketing/trophies.

* **`06-banking-credit`** — **Permanent bank/credit union lock** (*Community Credit Union*, *National Megabank*, *Tech-First Online Bank*, *Startup Venture Bank*), credit score (300–850), cards, Personal/Equipment/Auto/Mortgage/Factory loans.

* **`07-bills-utilities`** — Rent/mortgage, Electricity (`kWh × PUE × CA 19.88¢/kWh`), Water, Internet, Trash, Phone, Insurance/Fuel, Payroll, Groceries; escalating late fees → throttle/shutoff.

* **`08-jobs-career`** — Era 1 job-dominated loop (*Electronics Clerk*, *IT Helpdesk*, *Warehouse/Forklift*, *Rideshare/Delivery*, *Junior Dev*); AI ramps past shift wage (`10% → 40% → 75% → 120%+`) until player quits.

* **`09-properties-living`** — Garage House → Duplex → Smart Condo → Office + Loft → Mansion → Industrial Campus → **Skyscraper HQ** (helipad + penthouse).

* **`10-leisure-lifestyle`** — OLED TVs, gaming PCs, Hi-Fi audio, acoustic panels, LEDs, art, plants, espresso bars (mood vs. cash/space/watts/focus).

* **`11-vehicles-fleet`** — Sedan → cargo van → box truck → sports car → SUV → **Speedboat/Yacht** → **Private Helicopter** → **Executive Jet** (2.0 cross-state hook).

* **`12-tools-equipment`** — Radial tool belt (`1–9`): Flashlight, Smartphone, Tablet, Screwdriver/Power Driver, Cable Crimper/Labeler, Electric Air Duster, Box Cutter/Flattener, Dolly (2–4 boxes), Pallet Jack, **Mega Forklift** (drivable Jolt vehicle!), Thermal Scanner, Multimeter.

* **`13-custom-designer`** — Parametric slider/toggle studios: **Custom PCBs/GPUs/CPUs/RAM/Servers**, **Consumer Tech** (phones, watches, earbuds, headphones, monitors, keyboards, mice, laptops, tablets), and **Custom Properties**.

* **`14-manufacturing`** — Board pad prototyping, 3rd-party fab + shipping → **player-owned factories** with staff tasking.

* **`15-shipping-logistics`** — `shippingQueue` (Standard Ground / Express Air / Freight Liftgate), Jolt physics boxes, float-upward reveal, long-hold LMB disassemble ring (large), flatten/recycle upgrade (small), always-on **Pre-Builts**.

* **`16-racks-cabling`** — EIA-310 **`24U`** (600×850×1,158 mm), **`42U`** (600–800×1,000–1,200×2,000 mm), **`24U-2` double-wide** (1,200×850 mm fused unit); **NEC 80%** (`15A/120V` = **1,440 W safe / 1,800 W peak**), 3φ PDU (`5.7 → 17.3 kW/rack`), **PUE** (2026 avg 1.52; CRAC → RDHx → D2C \~1.25 → Immersion \~1.05–1.15), **RoCEv2 400G/800G** vs **InfiniBand NDR/XDR 400G–1.6T**, strict auto-wire diagnostics.

* **`17-os-devices`** — macOS-style **Zuno OS (`Zuno Home`)** + held 3D phone/tablet (hybrid dirty-flagged `CanvasTexture` in Walk → crisp DOM/React overlay in Focus).

* **`18-staff-social`** — Apple-style org hierarchy, dynamic A\* walking staff, strict auto-hooking, **1-on-1 conversations**, **firing/promotions**, **team meetings**.

* **`19-ai-models-market`** — Starts 2026; frontier IPs (**Gemini**, **Claude** 5.6, **ChatGPT** + rivals) & local (**`Quinn`**, **`Mimo`**, **`Muse`**); brainstorm → develop → test/revise → release; emergent bias; II formula: $10 \log_{10}(1+\text{pM}) \cdot \text{quality}_{(0.5\text{–}1.5)} \cdot \text{progress}_{(0\text{–}1)} + \text{RP}$.

* **`20-tutorials`** — First-seen contextual micro-tutorials; **always ask before skipping** (*"Replay anytime in Zuno OS → Help; new 2.0 features will still introduce themselves."*).

* **`21-auto-arrange`** — On-demand **Optimal Position**, cold/hot aisles + CDU pairing, **per-category toggles**, **`Powered off` staging list**, **single-click Undo**.

* **`22-world-events`** — Realistic storms, grid surges, outages, market shifts, product critic reviews.

* **`23-trophies-progression`** — **350+ trophies** (200 original + 150+ new across Life, Banking, Jobs, Properties/Fleet, Custom Tech, Tools/Staff, Looks/UI/Tokens/Sound/Realism), Pillars, 100 rivals (revenue/customers only).

* **`24-asset-attribution`** — Open-source **Poly Haven (`CC0`)**, **Kenney (`CC0`)**, **Sketchfab (`CC0`/`CC-BY`)** GLB/KTX2 pipeline + automated **`CREDITS.json`**.

## 8. SPARK Technical Standards (Shared Across All Zuno Games)

* **Timing & Determinism:** `10 Hz` Web Worker sim (`dt = 0.1s`) + `60–120 Hz` interpolated render (`rawDt <= 0.1s` clamp); **`Mulberry32`** PRNG (zero `Math.random()` in `sim/`); `0.28 m` dynamic A\* grid.

* **WebGL2 Budget:** **`60 fps / 1080p`**, **`≤ 100` draw calls**, **`≤ 500K` tris**, **`< 30 MB` first load**, flat 10-min memory. **`THREE.AgXToneMapping`** (`EffectComposer` + `OutputPass`), fixed light counts + `compileAsync` pre-warm, KTX2 **`ETC1S`** (albedo) / **`UASTC`** (normals/lightmaps on `uv1`), **`LightProbeGridWebGL`** (round-robin 1–2/frame), **`InstancedMesh`**, 3-tier LOD, `setPixelRatio(Math.min(dpr, 2))`, **`DisposableRegistry`**, **`webglcontextlost`/`restored`** recovery.

* **Audio & Music:** First-gesture unlock, master **`DynamicsCompressorNode`**, smooth `AudioParam` ramps, **`PannerNode` (HRTF)** spatial Foley, procedural RPM/temp fan curves, adaptive music bus (`Midnight_Meridian.mp3` trimmed to `0.22` / \~`-13.1 dB`, **owner license/source URL still needed before 1.0**).

* **Save Safety:** **`Web Locks API`** (`ifAvailable: true`) + **`BroadcastChannel`** conflict prompt + 3 slots + rolling backups + JSON export + big numbers past `1e308`.

* **4-Layer QA:** (1) `vitest` 100K-command fuzz + 10-era soak; (2) Golden `0.1` save migrations; (3) `Playwright` E2E WebGL2 + desktop/phone screenshots; (4) **Rule-of-3** manual polish gate.

## 9. Execution Waves (`0.2 → 1.0`)

| Wave | Scope & SPARK Integration | Hard Exit Gate | 
| ----- | ----- | ----- | 
| **Wave 1 (`0.1 → 0.2`)** | Foundation, `commands.ts`, `invariants.ts`, `Mulberry32`, A\*, 24 engines scaffold, God mode, `Midnight_Meridian.mp3` trim | **DONE (Dec 29, 2026)** — automated tests & `vite build` green | 
| **Wave 2 (`0.2 → 0.4`)** | **Extract `SPARK` (`src/engine/`)**, build **Boot Intro + Live 3D Main Menu**, **FULL `0.1` loop rewrite** (fixes tutorial `E`-to-Bench bug!), open-source CC0/CC-BY pipeline + `CREDITS.json`, reference-accurate models, **Engines 01–08, 12, 15–17, 20–21**, 3-mode controls, hybrid 3D OS, Jolt Worker boxes, Pre-Builts, `24U`/`42U`/`24U-2` | Power/port/PUE/banking tests + `Web Locks` two-tab test + Playwright E2E core loop (Boot Intro → Main Menu → New Game → Bench/Rack) | 
| **Wave 3 (`0.4 → 0.7`)** | **Engines 09–11, 13–14, 18–19**: properties, leisure, fleet (cars/boats/helis), parametric Custom Designer (PCBs, consumer tech, properties), manufacturing/factories, staff 1-on-1s/firing/meetings, 2026 market (`Gemini`, `Claude`, `ChatGPT`, `Quinn`, `Mimo`, `Muse`) | Seeded rival/market tests + 41-mo depreciation + factory throughput tests | 
| **Wave 4 (`0.7 → 0.9`)** | **SPARK Render/Audio Pass:** `AgX`, `compileAsync`, KTX2 (`ETC1S`/`UASTC`), `LightProbeGridWebGL`, `InstancedMesh`, DPR clamp, `DisposableRegistry`, `webglcontextlost`, HRTF audio + `DynamicsCompressorNode`, **Engine 22** realistic storms/faults, skill trees, Pillars, 100 rivals + Final Five, Orbit/Moon/sun ring, Paradigm Shift | `≤ 100` draw calls, `≤ 500K` tris, `60 fps @ 1080p`, `< 30 MB` initial load, flat 10-min memory | 
| **Wave 5 (`0.9 → 1.0`)** | `changelog.json` notifier, **Engine 23** (350+ trophies verified reachable), **2.0 50-state expansion manifest**, confirm `Midnight_Meridian.mp3` source license | Rule-of-3 full-size screenshots, real GPU + phone FPS, audio-by-ear check, 10-min blind playtest, **Dutch's final OK** | 
