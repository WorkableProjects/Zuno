# Cold Aisle Documentation Index

This is the entry point for developers and coding agents working on Cold Aisle. Read this file first, then follow the reading order below. This index describes the files that exist in `docs/datacentre/`; it does not assume that planned features are already implemented.

## 1. Existing documentation structure

```text
docs/datacentre/
├── README.md                                  # This index (new)
├── Zuno Datacentre game plan.md               # Master game plan
├── additional-content-progression-spec.md     # Additional content and progression spec (new)
├── primary/
│   ├── economy.md                              # Economy assumptions and simulation results
│   └── prompt-phrases.md                       # Implementation and quality checklist
├── references/                                 # Existing visual reference assets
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
└── v0.1 rewrite/
    ├── cold_aisle_01_rewrite_spec.md           # Full gameplay-loop rewrite spec
    ├── supplemental_character_spec_dutch_itzdutchs.md # Dutch character spec
    └── dutch/                                  # Local likeness/reference photos
        ├── IMG_5124.heic
        ├── IMG_5270.HEIC
        ├── IMG_5311.HEIC
        └── Image.jpg
```

Do not move, rename, or split these files as part of an ordinary feature task. Existing prompts and documents may depend on their current paths.

## 2. Document authority

When requirements conflict, apply the following rules:

1. **Latest explicit owner decisions** take priority. Respect the date and approval status; an idea or suggestion is not automatically an approved decision.
2. **`Zuno Datacentre game plan.md`** is the master source for the overall vision, architecture, engines, technical guardrails, locked decisions, and release waves.
3. **Focused implementation specs** provide detailed behavior for their named systems. In particular, `v0.1 rewrite/cold_aisle_01_rewrite_spec.md` defines the gameplay-loop rewrite, and `v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md` defines Dutch.
4. **`additional-content-progression-spec.md`** is an additive proposal for apps, stores, specialist characters, vehicle brands, content packs, and their connected progression. Treat illustrative names and optional ideas as proposals unless explicitly approved. It must not silently override the master plan or existing locked decisions.
5. **`primary/economy.md`** is the economy reference for its stated assumptions and simulations. Check the master plan for later changes and do not treat simulated results as measured player behavior.
6. **`primary/prompt-phrases.md`** is a quality/review checklist, not an independent feature spec or replacement for technical requirements.
7. **`references/`** contains visual references. These images guide art direction; they do not automatically grant permission to copy protected brands, logos, characters, or designs.
8. **Source code and tests** establish what is currently implemented. A plan describes intended behavior, not proof of implementation. Report discrepancies between docs and code instead of silently assuming either one is current.

If two owner-approved decisions conflict and there is no clear newer decision, report the exact file paths and conflicting requirements. Do not invent a resolution.

## 3. Recommended reading order

### For every Cold Aisle task

1. Read this `README.md`.
2. Read `Zuno Datacentre game plan.md` for overall context, architecture, engine ownership, guardrails, and release scope.
3. Read only the focused specs relevant to the task:
   - Gameplay loop, phone/comms, map, sidequests, Era 1–2: `v0.1 rewrite/cold_aisle_01_rewrite_spec.md`.
   - Dutch, his deals, relationship progression, and character assets: `v0.1 rewrite/supplemental_character_spec_dutch_itzdutchs.md`.
   - Apps, retailer/store specialities, people with abilities, vehicle manufacturers/brands, content packs, and unified unlocks: `additional-content-progression-spec.md`.
4. Read `primary/economy.md` whenever the task changes costs, income, training, research, facilities, contracts, or progression pacing.
5. Consult `primary/prompt-phrases.md` as a review checklist. Use relevant phrases; do not paste the entire file into every prompt.
6. Inspect only the relevant assets under `references/` and preserve the exact filenames and paths.
7. Inspect the actual implementation, schemas, tests, and `src/games/coldaisle/BLOCKERS.md` before coding. Confirm whether the requested feature exists, is partial, or is still planned.

### For a full documentation or game audit

Read all Markdown documents listed in this index, inspect the full reference-asset list, and compare the plans against the actual code and tests. Do not dump binary reference images into the prompt; inspect the relevant images directly.

## 4. Implementation rules for coding agents

- Preserve the existing SPARK / Cold Aisle architecture and the 24 gameplay-engine boundaries defined in the master plan.
- All state-changing actions must use the simulation command pipeline: **validate → apply → emitReaction**. UI components, phone apps, 3D interactions, and NPC behaviors must not mutate game state directly.
- Preserve deterministic simulation rules and use the existing seeded RNG for randomized outcomes.
- Preserve existing save compatibility and migrations. Do not remove or rename persisted IDs without a migration.
- Do not create a duplicate system when an existing engine already owns the behavior. Extend the existing owner or document why a new boundary is necessary.
- Distinguish implemented, partially implemented, planned, deferred, and blocked work in reports.
- Do not invent owner approval, silently change locked decisions, or claim completion without tests or other verification.
- Keep changes scoped. Inspect the smallest relevant set of files, run targeted tests, then run typecheck/build and broader checks when appropriate.
- Report changed files, verified behavior, test results, known gaps, blockers, and migration impact.

## 5. Reference image index

| Reference file | Primary use |
|---|---|
| `ZUNO-OS Ref Sheet.jpeg` | Zuno OS and phone/tablet visual direction |
| `GTAVI-ifruit-icons.png`, `GTAVIiconos.png` | General app-icon inspiration only; create original Zuno icons |
| `RBXGame.3dTablet.png` | In-world 3D tablet proportions and presentation |
| `Characters Ref Sheet.jpeg`, `People Ref Sheet.jpeg` | Character and NPC visual direction |
| `ConsumerTech Ref Sheet.jpeg` | Consumer electronics and device catalogue |
| `Vehicles Ref Sheet.jpeg` | Vehicle classes and design direction |
| `Factories Ref Sheet.jpeg` | Manufacturing and production environments |
| `Hardware Ref Sheet.jpeg` | PC/server hardware and infrastructure |
| `Maintenance Ref Sheet.jpeg` | Maintenance, repair, tools, and service spaces |
| `3d WorldBuilding Ref Sheet.jpeg`, `Env Ref Sheet.jpeg`, `Visuals Ref Sheet.jpeg` | World composition, environments, and rendering style |
| `HUD and Non-First Person UI Ref Sheet.jpeg` | HUD, map, and non-first-person interfaces |
| `Weather Ref Sheet.jpeg`, `RBXGame.ThunderWeather.Example.png` | Weather and storm presentation |
| `AI Training and Models Ref Sheet.jpeg` | Model training and AI market visual direction |

Use the exact repository filenames. The references are not required for every task; load only the relevant ones.

## 6. Compact Claude task prompt

```text
Start with docs/datacentre/README.md and follow its document-authority and reading-order rules.
Read docs/datacentre/Zuno Datacentre game plan.md, then the focused specs relevant to this task. Treat plans as requirements, not proof that features already exist. Inspect the actual source code, schemas, tests, and src/games/coldaisle/BLOCKERS.md before changing anything.

Implement only the requested scope. Preserve existing SPARK and Cold Aisle architecture, deterministic simulation, save compatibility, and the command pipeline (validate -> apply -> emitReaction). Do not invent owner approvals, silently change locked decisions, or rewrite unrelated systems. Identify documentation/code conflicts and external blockers explicitly.

Run targeted tests, then typecheck/build and relevant browser checks as appropriate. Report files inspected and changed, verified behavior, test results, remaining gaps, blockers, and migration impact. Do not claim a feature is complete unless it is implemented and verified.
```

## 7. Keeping this index current

When a new canonical document is added to `docs/datacentre/`, update the tree, authority section, and reading order in this README. Do not list proposed folders or documents as existing until they have actually been added to the repository.
