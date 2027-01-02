# Cold Aisle Documentation Index

This is the entry point for developers and coding agents working on Cold Aisle. Read this file first, then follow the reading order below. The tree in this document reflects the files present in the repository at commit `ff12be661e6409d860a461eda76dcdb20d7b6060` (`ff12be6`). It does not treat planned features as proof of implementation. **Just keep in mind that the files may only go up to Era 2 (v0.2), and you must fill in the gaps from 0.3 (Era 3) and on; but everything you do in Era 1 and 2 carries over--however you make it.

## 1. Current documentation structure

```text
docs/datacentre/
├── README.md                                           # This index
├── Zuno Datacentre game plan.md                        # Master game plan, SPARK architecture, engines, waves
├── additional-content-progression-spec.md              # Apps, stores, characters, vehicle brands, unlocks
├── engine-v1.md                                        # Engine, presentation, graphics, UI, AI, QoL, polish standard
├── qol-v1.md                                           # Dedicated quality-of-life feature proposals
│
├── primary/
│   ├── (old) economy.md                                # Archived economy notes and simulation assumptions
│   └── prompt-phrases.md                               # Claude implementation and quality-review checklist
│
├── references/                                         # Visual reference assets
│   ├── 3d WorldBuilding Ref Sheet.jpeg
│   ├── AI Training and Models Ref Sheet.jpeg
│   ├── Characters Ref Sheet.jpeg
│   ├── ConsumerTech Ref Sheet.jpeg
│   ├── Env Ref Sheet.jpeg
│   ├── Factories Ref Sheet.jpeg
│   ├── GTAVI-ifruit-icons.png
│   ├── GTAVIiconos.png
│   ├── HUD and Non-First Person UI Ref Sheet.jpeg
│   ├── Hardware Ref Sheet.jpeg
│   ├── Maintenance Ref Sheet.jpeg
│   ├── People Ref Sheet.jpeg
│   ├── RBXGame.3dTablet.png
│   ├── RBXGame.ThunderWeather.Example.png
│   ├── Vehicles Ref Sheet.jpeg
│   ├── Visuals Ref Sheet.jpeg
│   ├── Weather Ref Sheet.jpeg
│   └── ZUNO-OS Ref Sheet.jpeg
│
└── v0.1 rewrite/
    ├── cold_aisle_01_rewrite_spec.md                   # Full gameplay-loop rewrite, Era 1 to Era 2
    ├── supplemental_character_spec_dutch_itzdutchs.md  # Dutch character, deals, relationships, assets
    └── dutch/                                          # Local likeness/reference photos
        ├── IMG_5124.heic
        ├── IMG_5270.HEIC
        ├── IMG_5311.HEIC
        └── Image.jpg
```

**Contents at this commit:** 31 files, including 7 Markdown documents, 18 visual reference assets, and 4 Dutch reference photos. Preserve the exact filenames and paths. Do not move, rename, or split these files during an ordinary feature task; existing prompts and source references may depend on them.

## 2. Document roles and authority

When requirements overlap, use the following hierarchy and distinctions:

1. **Latest explicit owner decisions** take priority. Respect their date and approval status. Brainstorming ideas, examples, and recommendations are not automatically approved requirements.
2. **`Zuno Datacentre game plan.md` is the master plan.** It governs the overall vision, SPARK architecture, 24 gameplay engines, locked decisions, technical budgets, and release waves. A supplementary document must not silently replace its architecture or change release scope.
3. **`v0.1 rewrite/cold_aisle_01_rewrite_spec.md` is the detailed core-loop specification.** It defines the gameplay-loop rewrite, controls, physical interactions, calls/texts, map, sidequests, Internal AI, and Era 1-to-Era 2 transition.
4. **`engine-v1.md` is the quality and presentation standard.** Use it to guide the implementation and review of graphics, rendering, vehicles, characters and AI, UI/UX, icons, animation, audio, accessibility, performance, and overall polish. Its quality ambition does not authorize copying GTA VI assets/designs or ignoring the master plan's browser-performance budgets.
5. **`qol-v1.md` is the dedicated QoL proposal list.** It expands features such as Auto-Connect Cables, Auto-Arrange presets, rack duplication, inventory organization, automation, and Undo. Treat priorities and suggested mechanics as design proposals unless the owner has explicitly approved them. Keep manual gameplay meaningful; assistance and automation should follow the progression rules.
6. **`additional-content-progression-spec.md` is the additional world-content specification.** It covers the phone app ecosystem, retailers, suppliers, specialist characters, vehicle manufacturers/models, community content packs, and unified unlock progression. Example names and optional ideas are proposals, not locked canon by default.
7. **`v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md` is the focused Dutch specification.** It is the detailed reference for Dutch's identity, local assets, broker role, relationship scaling, deals, and cross-Era story presence. Preserve its likeness-photo privacy restrictions.
8. **`primary/prompt-phrases.md` is a review checklist, not a separate master plan.** Select relevant phrases for the task; do not paste all 431 lines into every prompt.
9. **`primary/(old) economy.md` is an archived economy document.** Its simulated curve and assumptions are historical context, not proof of measured player behavior or necessarily the current balance source. For actual values, inspect the current economy implementation and the latest master-plan decisions. Do not refer to this file as `primary/economy.md`; that path does not exist at this commit.
10. **`references/` contains visual guidance, not implementation requirements or usage rights.** Use the relevant sheets for the task, create original Zuno assets, and verify the license/permission of every asset used in the game. Reference images do not grant permission to copy protected logos, characters, vehicles, or trade dress.
11. **Source code, tests, and `src/games/coldaisle/BLOCKERS.md` establish implementation status.** Documentation defines intended behavior. Before reporting a feature as implemented, inspect the owning code and tests. Report disagreements between plans and implementation instead of assuming either one is current.

If two owner-approved decisions conflict and there is no clear newer decision, report the exact paths and conflicting statements. Do not invent a resolution.

## 3. Recommended reading order

### For every Cold Aisle task

1. Read this `README.md`.
2. Read `Zuno Datacentre game plan.md` for architecture, engine ownership, locked decisions, performance budgets, and release waves.
3. Read `src/games/coldaisle/CLAUDE.md` and `src/games/coldaisle/BLOCKERS.md` before implementation. The former contains game-specific coding rules; the latter records deferred work and external blockers.
4. Read only the focused specifications relevant to the task:
   - Core loop, controls, physical interactions, phone/comms, map, sidequests, Internal AI, Era 1-to-2: `v0.1 rewrite/cold_aisle_01_rewrite_spec.md`.
   - Graphics, 3D assets, visual fidelity, vehicles, characters/AI, UI/icons, animation, audio, performance, QA, and polish: `engine-v1.md`.
   - Auto-Arrange, Auto-Connect, cable management, rack duplication, inventory, maintenance, staff automation, and general QoL: `qol-v1.md`.
   - Phone apps, stores, suppliers, specialist contacts, vehicle manufacturers, content packs, and unlock progression: `additional-content-progression-spec.md`.
   - Dutch-specific work: `v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md`.
5. Read `primary/(old) economy.md` only when its historical assumptions are relevant. Verify current costs, limits, and formulas in the actual economy code and master plan before changing balance.
6. Consult `primary/prompt-phrases.md` as a targeted review checklist. Do not load the entire file unless performing a full audit.
7. Inspect only the relevant assets under `references/`, preserving exact filenames and paths.
8. Inspect the current implementation, owning engine, schemas, commands, tests, and save migrations. Establish whether the feature is implemented, partially implemented, scaffolded, deferred, or blocked before coding.

### For a full game or documentation audit

Read every Markdown file listed in this index, inspect the complete reference-asset list, and compare the specifications against the actual implementation and tests. Do not dump binary images into the prompt; open only the relevant reference images. Include an explicit discrepancy list and distinguish planned behavior from verified behavior.

## 4. Non-negotiable implementation rules

- **Preserve the existing project.** Inspect current files and APIs before editing. Extend existing systems where they already own the behavior; do not create duplicate architecture simply because a spec describes a capability.
- **Respect SPARK and the 24 gameplay-engine boundaries.** The master plan defines the intended shared/game-specific separation. Do not create a second rendering, input, physics, AI, save, or UI framework without a documented reason and owner approval.
- **Simulation owns truth; UI presents it; the 3D stage visualizes it.** All state-changing actions must use the existing simulation command path: `validate → apply → emitReaction`. UI components, phone apps, 3D interactions, NPCs, and automation must not mutate simulation state directly.
- **Preserve determinism.** Use the existing seeded RNG and deterministic simulation rules for randomized offers, AI decisions, outcomes, and repeatable tests. Do not add `Math.random()` to deterministic simulation code.
- **Preserve save compatibility.** New fields must have safe defaults and versioned migrations. Do not remove or rename persisted IDs without a migration. Missing optional assets/content must not corrupt saves.
- **Manual first; assistance later.** Keep the hands-on building and physical interaction fantasy. QoL may reduce needless repetition, but early helpers and automation must respect the master plan and progression design. Manual play must remain possible.
- **Polish both the large and small details.** Do not focus only on 3D scenery or headline features. Icons, contact portraits, map badges, button states, labels, prompts, transitions, sound cues, readability, accessibility, and tiny interaction feedback are part of the quality bar.
- **Performance is a hard constraint.** Meet the master plan's measured WebGL2 budgets and profile real behavior. Do not add expensive effects, models, shadows, or UI updates just because they look better in one screenshot.
- **Use original, rights-cleared assets.** GTA VI/iFruit and other references are inspiration for broad interaction patterns only. Create original Zuno icons, app art, vehicle identities, characters, and interface layouts. Track asset sources and licenses.
- **No silent stubs or false completion claims.** A button must work, be clearly disabled with an explanation, or be explicitly marked as unavailable/planned. Do not report scaffolds as finished features.
- **Keep work scoped and reviewable.** Use the smallest useful implementation slice, targeted tests, then typecheck/build and relevant browser checks. Do not rewrite unrelated systems or expand scope during a deadline window.

## 5. Reference image index

| Reference file | Primary use |
|---|---|
| `ZUNO-OS Ref Sheet.jpeg` | Zuno OS and phone/tablet visual direction |
| `GTAVI-ifruit-icons.png`, `GTAVIiconos.png` | App-icon inspiration only; create original Zuno icon artwork and layouts |
| `RBXGame.3dTablet.png` | In-world 3D tablet proportions and presentation |
| `Characters Ref Sheet.jpeg`, `People Ref Sheet.jpeg` | Character, NPC, and people presentation |
| `ConsumerTech Ref Sheet.jpeg` | Consumer electronics and device catalogue |
| `Vehicles Ref Sheet.jpeg` | Vehicle classes and visual direction |
| `Factories Ref Sheet.jpeg` | Manufacturing and production environments |
| `Hardware Ref Sheet.jpeg` | PC/server hardware and infrastructure |
| `Maintenance Ref Sheet.jpeg` | Maintenance, repair, tools, and service spaces |
| `3d WorldBuilding Ref Sheet.jpeg`, `Env Ref Sheet.jpeg`, `Visuals Ref Sheet.jpeg` | World composition, environments, and rendering style |
| `HUD and Non-First Person UI Ref Sheet.jpeg` | HUD, map, and non-first-person interfaces |
| `Weather Ref Sheet.jpeg`, `RBXGame.ThunderWeather.Example.png` | Weather and storm presentation |
| `AI Training and Models Ref Sheet.jpeg` | Model training and AI-market visual direction |

Use exact repository filenames. Not every task needs every reference; load only the relevant images.

## 6. Compact Claude task prompt

```text
Start with docs/datacentre/README.md and follow its authority, reading-order, and implementation rules. Read the master plan and src/games/coldaisle/CLAUDE.md. Read the focused spec(s) relevant to this task, plus src/games/coldaisle/BLOCKERS.md. Treat documents as intended behavior, not proof that features exist.

Before editing, inspect the actual owning implementation, engine schema, commands, tests, and save/migration code. State what is already implemented, scaffolded, missing, or blocked. Do not invent file paths or APIs, duplicate existing systems, or rewrite unrelated code.

Implement the smallest complete, polished slice. Preserve the SPARK/Cold Aisle architecture, the command pipeline (validate -> apply -> emitReaction), deterministic simulation, save compatibility, the hands-on-first gameplay direction, and the master-plan performance budgets. Make both major features and small UI/QoL details feel finished. Keep all assets original or rights-cleared with attribution.

Run focused tests, then typecheck/build and relevant browser checks. Report changed files, verified behavior, test evidence, visual/performance checks, remaining gaps, blockers, and migration impact. Clearly distinguish implemented, partial, scaffolded, deferred, and untested work. Do not claim completion without evidence.
```

## 7. Keeping this index current

When a new document or asset is added to `docs/datacentre/`, update the tree, document-role section, and reading order here. Remove or relabel entries only after confirming the file was actually moved, renamed, or deleted in the target commit. Never list proposed files or folders as existing repository content.
