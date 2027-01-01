# Cold Aisle + SPARK ENGINE 1.0 — Release Gap Audit

**Project:** Zuno  
**Target branch:** `coldaisle/v1`  
**Scope:** Cold Aisle (CA) gameplay, SPARK ENGINE, supporting documentation, quality-of-life, release readiness  
**Audit basis:** Repository and documentation review of the `docs/datacentre` materials and available source-tree/recon information.

---

## 1. Executive Summary

Cold Aisle already has a broad documented vision. The planning material covers the main game experience, shared engine ambitions, phone and communication systems, vehicles, progression, quality-of-life, and supporting world systems.

The main risk is not necessarily that the project lacks ideas. It is that the documented vision may be broader than what is implemented, integrated, tested, and ready to ship. The 1.0 effort should therefore focus on closing implementation gaps, proving that SPARK is genuinely reusable, and validating the complete player experience.

The most important release question is:

> Can Cold Aisle ship as a complete, polished game, while SPARK ENGINE can independently power a separate experience without depending on Cold Aisle?

If the answer to the second part is no, SPARK may currently be a collection of CA-specific systems rather than a proven reusable engine.

This audit is based on documentation and repository inspection. It is **not** a complete runtime audit: the game was not launched and every system, button, interaction, or test was not independently verified. A documented feature or a status in a blocker file should not be treated as proof that the feature is implemented and working.

---

## 2. What the Documentation Already Covers

The existing documentation provides a substantial foundation. The following areas are already represented in the planning material:

- SPARK shared-engine systems and architecture.
- Phone, communications, contacts, map, and settings.
- Quality-of-life features and usability improvements.
- Progression and additional content.
- Vehicles and related interactions.
- Staff, AI, and supporting simulation systems.
- Cold Aisle-specific gameplay and world systems.
- Visual references and reconnaissance material.

These are good foundations. The next step is to compare each documented requirement against actual source code, in-game behaviour, and test evidence.

### Important distinction

For every planned feature, establish which state it is in:

1. **Documented** — described in a plan or specification.
2. **Designed** — interaction, states, edge cases, and behaviour are defined.
3. **Implemented** — code exists.
4. **Integrated** — the feature works with the rest of the game.
5. **Verified** — it has been tested in the running game.
6. **Release-ready** — it is stable, polished, accessible, and has no known blocking defects.

A feature should not be called complete merely because its documentation exists or because an initial implementation has been committed.

---

## 3. Potential Cold Aisle Feature Gaps

The following are areas worth checking against the current implementation. They are audit targets, not claims that every item is definitely absent.

### 3.1 Phone and communications ecosystem

The phone should feel like a coherent in-world system rather than a collection of disconnected screens.

Potential gaps and checks:

- Notification centre with clear read/unread states.
- Unread badges and notification indicators.
- Call history, including missed, incoming, and outgoing calls where applicable.
- Message history and clear conversation states.
- Message attachments, links, or other supported content types.
- Contact portraits, status indicators, and fallback images or monograms.
- Phone wallpaper and visual customization.
- Quick settings or shortcuts for commonly used phone features.
- Consistent navigation between phone applications.
- Notifications that take the player to the relevant message, contact, mission, or activity.
- Clear empty states when there are no messages, calls, or notifications.
- Audio and visual feedback for incoming calls and notifications.
- Notification behaviour when the player is in a menu, mission, vehicle, or transition.

**Release expectation:** Phone interactions should be understandable, consistent, and reliable. Notifications should not become stuck, disappear incorrectly, or interrupt important gameplay without a clear reason.

### 3.2 Mission and activity management

Mission systems should make it easy to understand what the player is doing, what remains, and what happens after completion.

Potential gaps and checks:

- Separate active, available, and completed activities.
- Mission history or replay support, if intended by the design.
- Clear objective and sub-objective tracking.
- Optional objectives and their reward handling.
- Visible mission rewards and progression changes.
- Abandon, restart, or retry behaviour where appropriate.
- Activity tracking and completion feedback.
- Consistent objective updates across HUD, map, and phone.
- Clear success and failure states.
- Recovery when the player leaves an activity area or interrupts a mission.
- Prevention of duplicate rewards or inconsistent mission states.

**Release expectation:** The player should never be left unsure whether an activity has started, progressed, failed, or completed.

### 3.3 Character and NPC interactions

Character interactions should be more than proximity-based dialogue triggers.

Potential gaps and checks:

- Contextual interaction prompts.
- Introductions and dialogue choices where appropriate.
- Clear feedback when an NPC is unavailable.
- Character schedules or availability, if included in the design.
- Relationship or reputation notifications.
- Contact status and portraits in the phone.
- Consistent NPC interaction rules across the world.
- Dialogue cancellation and recovery.
- Interaction feedback for success, failure, or unavailable actions.
- NPC behaviour that does not leave the player blocked or trapped.

**Release expectation:** Interactions should be discoverable, predictable, and recover gracefully when an NPC or interaction is unavailable.

### 3.4 Vehicle completeness

Vehicles are a major part of the experience and should be checked as complete gameplay systems, not just drivable objects.

Potential gaps and checks:

- Vehicle damage and repair.
- Vehicle condition and maintenance, if part of the intended design.
- Vehicle persistence between sessions.
- Parking and stored-vehicle behaviour.
- Door and entry/exit interactions.
- Interior camera and camera transitions.
- Seat switching, if supported by the design.
- Radio presets and reliable station switching.
- Vehicle customization.
- Clear feedback for locked, unavailable, damaged, or inaccessible vehicles.
- Consistent vehicle controls across keyboard, controller, and other supported input methods.
- Recovery when the player exits or enters a vehicle during an unusual game state.
- Audio behaviour when entering, exiting, or switching vehicles.

**Release expectation:** Vehicle controls and state should remain reliable through normal play, transitions, and save/load cycles.

### 3.5 World atmosphere and environmental systems

The world should feel active and cohesive, not like a static collection of gameplay objects.

Potential gaps and checks:

- Day/night transitions.
- Weather transitions.
- Interior and exterior lighting consistency.
- Ambient NPC activity.
- Environmental audio and location-specific sound.
- Traffic and general world activity.
- Weather effects on the world or gameplay, if intended.
- Smooth transitions between indoor and outdoor spaces.
- Consistent visual and audio ambience across locations.
- Sensible behaviour when time or weather changes during an activity.

**Release expectation:** World systems should feel connected and should not cause abrupt visual, audio, or gameplay inconsistencies.

---

## 4. Reconnaissance and Reference Coverage

The available reconnaissance material is useful and already covers several important interfaces and gameplay views, including:

- Settings.
- Minimap and subtitles.
- Tool wheel.
- Vehicle controls and radio.
- Pause menu.
- Full map.
- First-person driving.

The reconnaissance should be expanded to cover other systems that can be difficult to implement accurately from text alone.

### Recommended additional recon categories

1. **Phone**
   - Home screen.
   - Notifications.
   - Messages and conversations.
   - Contacts.
   - Call history.
   - Phone settings and customization.
   - Incoming-call and notification states.

2. **Inventory and contextual interactions**
   - Inventory screens.
   - Item details.
   - Item selection and use.
   - Contextual prompts.
   - Interaction success and failure states.

3. **Character customization and wardrobe**
   - Clothing selection.
   - Character appearance.
   - Preview and confirmation states.
   - Locked or unavailable customization options.

4. **Mission feedback**
   - Mission start.
   - Objective updates.
   - Optional objective feedback.
   - Completion and failure screens.
   - Reward presentation.
   - Retry or restart states.

5. **Dealerships and garages**
   - Vehicle browsing.
   - Purchase or unlock states.
   - Vehicle selection.
   - Garage management.
   - Repair and customization interfaces.

6. **Loading, transitions, and cutscenes**
   - Loading screens.
   - Transition animations.
   - Loading failures or delays.
   - Cutscene presentation.
   - Skip and interruption behaviour.
   - Return-to-game transitions.

7. **Save and load presentation**
   - Save feedback.
   - Autosave indicators.
   - Load selection.
   - Recovery and error states.
   - New-game and returning-player flows.

**Recommendation:** Treat reconnaissance as a living reference set. Capture both the normal screen and important states such as hover, focus, disabled, loading, error, success, and confirmation.

---

## 5. SPARK ENGINE — The Biggest Release Concern

SPARK should be treated as a separate product milestone, not simply as the internal code that happens to make Cold Aisle run.

The documentation describes a shared engine direction, including an intended engine structure under `src/engine/`. However, the source-tree inspection did not clearly expose that expected path. This is an audit concern that needs verification; it does **not** prove that SPARK is absent. The code may be elsewhere, renamed, or organized differently.

### 5.1 Verify that systems are genuinely reusable

Check whether each system is implemented as a reusable engine capability rather than being tightly coupled to Cold Aisle.

Areas to verify:

- Fixed-timestep game loop.
- Rendering and frame interpolation.
- Deterministic command handling.
- Random-number generation and reproducibility.
- Physics abstraction.
- Lighting and visual effects.
- Audio mixer and spatial audio.
- Audio interruption and recovery.
- Keyboard, controller, and touch input abstraction.
- Persistence and save/load interfaces.
- Shared UI primitives and navigation.
- AI and behaviour systems.
- Animation systems.
- Asset loading and resource management.
- Error handling and diagnostics.
- QA and automated testing infrastructure.
- Browser and platform compatibility.

For each subsystem, ask:

- Can another game use it without importing Cold Aisle-specific code?
- Are its public interfaces clearly defined?
- Does it have documented ownership and lifecycle rules?
- Does it handle errors and cleanup?
- Can it be tested independently?
- Does it have a minimal example?
- Are its dependencies explicit?
- Can it be replaced or extended without rewriting the game?

### 5.2 Independent SPARK proof

The most valuable validation is an independent **Hello SPARK** scene or sample project.

It should:

1. Boot SPARK without loading Cold Aisle.
2. Create a scene using the documented engine entry point.
3. Render basic objects.
4. Accept input.
5. Play audio.
6. Demonstrate the relevant timing/update loop.
7. Load and release an asset.
8. Demonstrate a basic UI component.
9. Save and load a small test state if persistence is part of the engine scope.
10. Run without importing CA-specific gameplay systems.

If SPARK cannot boot independently of Cold Aisle, the reusable-engine milestone has not yet been proven.

### 5.3 Engine acceptance criteria

SPARK 1.0 should have:

- A documented entry point and lifecycle.
- Clear module boundaries.
- Stable public interfaces.
- Defined asset and resource ownership.
- Consistent error reporting.
- A minimal independent example.
- Automated tests for core systems.
- Compatibility expectations documented.
- No hidden dependency on Cold Aisle content or game state.
- A clear process for adding a second game or sample.

**Release expectation:** SPARK must be demonstrably reusable, not merely described as reusable.

---

## 6. Release Acceptance and QA Gaps

A feature-complete game can still fail release readiness if saves, browser behaviour, performance, accessibility, or recovery paths are unreliable.

### 6.1 Save integrity and recovery

Test:

- Corrupted-save detection.
- Recovery from invalid or incomplete save data.
- Save-version migration.
- Backups or recovery points, if supported.
- Interrupted saves.
- Refreshing during a save.
- Missing optional data.
- Returning-player saves.
- Fresh-install behaviour.
- Multiple tabs attempting to use the same save.
- Loading a save from an older version.
- Clear player-facing save errors.

**Acceptance:** A failed or interrupted save must not silently destroy valid player progress.

### 6.2 Performance and browser stability

Measure on representative hardware and browsers:

- CPU usage.
- GPU usage.
- Memory use.
- Frame time and frame pacing.
- Loading time.
- Asset-loading performance.
- Long-session memory growth.
- Performance in busy scenes.
- Performance during transitions.
- Behaviour when the browser tab loses focus.

Also test:

- WebGL context loss and recovery.
- Unsupported or partially supported graphics features.
- Graceful fallback behaviour.
- Browser refresh and reload.
- Returning to a suspended tab.
- Audio recovery after browser interruptions.

**Acceptance:** The game should remain responsive and recover gracefully from common browser interruptions.

### 6.3 Audio

Test:

- Overall audio balance.
- Music, effects, ambience, and dialogue levels.
- Audio ducking where needed.
- Audio interruption and recovery.
- Repeated sound triggers.
- Entering and exiting vehicles.
- Menu and gameplay audio transitions.
- Mute and volume settings.
- Missing or failed audio assets.
- Spatial audio behaviour, if implemented.

### 6.4 Accessibility and input compatibility

Test:

- Keyboard navigation.
- Controller navigation.
- Touch support, if supported.
- Focus visibility.
- Consistent interaction prompts.
- Controller-specific button glyphs.
- Subtitle visibility and customization.
- Text readability.
- Colour contrast.
- Reduced-motion preferences.
- Remappable controls, if included in scope.
- Menu navigation without a mouse where applicable.

**Acceptance:** Core gameplay and menus should be usable through every input method that the release claims to support.

### 6.5 Full playthrough testing

Complete a start-to-finish playthrough and record:

- Every progression gate.
- Every required mission or activity.
- Every major world transition.
- Every vehicle-related progression step.
- Every required interaction.
- Every save/load boundary.
- Every ending or completion state.
- Any point where the player can become stuck.

Do not rely only on isolated feature tests. A system may work on its own and still fail when connected to another system.

### 6.6 Economy and progression testing

Test for:

- Duplicate rewards.
- Repeated reward exploits.
- Negative or invalid balances.
- Unreachable progression requirements.
- Broken unlock conditions.
- Softlocks.
- Incorrect mission reward handling.
- Save/load inconsistencies.
- Progression that can be skipped unintentionally.
- Activities that become permanently unavailable.

### 6.7 Content and asset validation

Run checks for:

- Missing assets.
- Broken asset paths.
- Invalid registry entries.
- Duplicate identifiers.
- Unreferenced or obsolete content.
- Incorrect file casing.
- Broken links.
- Missing fallback assets.
- Invalid configuration values.
- Placeholder content.
- Dead buttons and unfinished interactions.

### 6.8 Access and security checks

Verify:

- Insider access enforcement.
- Owner or privileged access enforcement, if applicable.
- Restricted information is not exposed through client-side UI alone.
- Access checks cannot be bypassed by simply changing local state.
- Unauthorized users receive clear and safe feedback.
- Access behaviour remains consistent after refresh and across sessions.

---

## 7. Small Details and Quality-of-Life Polish

Small details often distinguish a functional prototype from a polished 1.0 release. These should be tracked explicitly instead of being left until the end.

### UI states and feedback

- Button hover states.
- Pressed states.
- Disabled states.
- Focused states.
- Loading indicators.
- Progress indicators.
- Empty states.
- Skeleton loading where appropriate.
- Success and failure feedback.
- Destructive-action confirmations.
- Undo or recovery where appropriate.
- Clear tooltips.
- Consistent focus management.

### Navigation and interaction

- Consistent menu navigation.
- Contextual interaction prompts.
- No dead buttons.
- No placeholder actions.
- No controls that appear active but do nothing.
- Clear back and close behaviour.
- Predictable escape/cancel behaviour.
- Consistent interaction range and availability feedback.

### Phone, map, and notifications

- Notification sounds and badges.
- Distinct, recognizable phone icons.
- Contact portraits and fallback monograms.
- Map categories and visual badges.
- Clear active objective indicators.
- Consistent map labels and symbols.
- Reliable navigation from notifications to relevant content.

### Visual and motion polish

- Smooth camera transitions.
- Consistent typography.
- Consistent spacing and alignment.
- Responsive layouts.
- Appropriate animation timing.
- Reduced-motion support.
- Consistent icon style.
- Graceful handling of missing images.
- Clear visual hierarchy.

### Audio polish

- Audio ducking.
- Balanced sound levels.
- Consistent menu sounds.
- Reliable subtitle timing.
- No overlapping or stuck audio.
- Correct audio behaviour during transitions.

### Player confidence

- Save and autosave feedback.
- Clear first-launch experience.
- Clear loading and transition feedback.
- Clear explanation when an action is unavailable.
- Useful error messages.
- No unexplained loss of player progress.

---

## 8. Recommended Release Audit Document

Create a dedicated document:

`docs/datacentre/release-acceptance-audit-v1.md`

It should be the final acceptance checklist for the combined Cold Aisle + SPARK ENGINE 1.0 release.

Recommended sections:

1. Cold Aisle core gameplay.
2. SPARK independent-engine acceptance.
3. Visuals and presentation.
4. UI/UX and interaction polish.
5. Vehicles and world simulation.
6. Phone and communications.
7. Save/load integrity and recovery.
8. Accessibility and input compatibility.
9. Security and Insider/Owner access.
10. Performance and browser stability.
11. Content and asset validation.
12. QA and full-playthrough testing.
13. Known issues and release blockers.
14. Final sign-off.

Each checklist item should have:

- Requirement.
- Implementation location or subsystem.
- Status.
- Test method.
- Evidence or test result.
- Known limitations.
- Owner, if applicable.

Suggested statuses:

- `NOT STARTED`
- `IN PROGRESS`
- `IMPLEMENTED`
- `INTEGRATED`
- `VERIFIED`
- `BLOCKED`
- `DEFERRED`

Only `VERIFIED` should count as accepted for release, unless a documented and explicitly approved exception exists.

---

## 9. Release Priorities

### P0 — Must be proven before 1.0

- SPARK can boot and operate independently of Cold Aisle.
- Cold Aisle has a complete, playable core experience.
- Core progression cannot softlock.
- Critical save/load behaviour is reliable.
- Insider/Owner access enforcement works as intended.
- No critical crashes, data loss, or progression blockers.
- All required release paths have been tested.

### P1 — Should be completed for a strong 1.0

- Save integrity and recovery.
- Graphics, performance, and browser stability.
- Phone, map, and mission experience.
- Core vehicle interactions.
- Audio balancing and recovery.
- Accessibility and input consistency.
- Full start-to-finish QA.
- Missing-asset and invalid-content validation.

### P2 — Polish and expanded experience

- More detailed vehicle and NPC behaviour.
- Additional world-life and atmosphere.
- Further phone and communications polish.
- Micro-interactions and UI refinements.
- Additional quality-of-life improvements.
- Additional content and progression depth.

P2 items should not be ignored, but they should not distract from P0 release blockers.

---

## 10. Recommended Final Approach

Do not endlessly expand the feature list just because more ideas can be added. The project already has a substantial documented vision.

The strongest path to 1.0 is:

1. Audit every documented requirement against the actual code.
2. Mark what is documented, implemented, integrated, and verified.
3. Close the missing core gameplay and integration work.
4. Prove SPARK independently with a minimal sample.
5. Expand reconnaissance for under-documented screens and states.
6. Complete save, performance, accessibility, and recovery testing.
7. Polish the smaller UI, audio, and quality-of-life details.
8. Run a complete playthrough.
9. Resolve all P0 blockers.
10. Sign off against the release acceptance document.

### Final recommendation

The biggest risk is shipping Cold Aisle while SPARK's reusability is still an assumption. The biggest opportunity is to turn the existing plans into measurable acceptance criteria and then prove each one in the running product.

**Do not define 1.0 as “the planned features have been written and most of the code exists.” Define it as “the experience works, the engine is independently reusable, the important edge cases have been tested, and the release has evidence behind it.”**

---

## 11. Audit Limitations

This document is a planning and release-readiness audit based on the repository and documentation reviewed. It does not certify that a listed feature is missing, nor that a documented feature is implemented.

In particular:

- The game was not executed as part of this audit.
- Every screen and interaction was not manually tested.
- Every source file and subsystem was not independently traced.
- The expected `src/engine/` location requires confirmation against the actual repository layout.
- Blocker-document statuses are not equivalent to runtime verification.
- Proposed gaps are audit targets and should be checked against the current implementation before being classified as defects.

Use this document to guide a source-level and runtime audit, then update each item with concrete implementation references and test evidence.
