# Kithward — Roadmap

## Phase 0 — Research & design (this package) ✅
RESEARCH, GAME_DESIGN, UX_UI_SPEC, ART_STYLE, CONTENT_GUIDE, TECHNICAL_PLAN, ROADMAP, `docs/music-prompts/kithward.md`.
Exit: name re-checked with a live search; user sign-off.

## Phase 1 — Vertical slice (≈ 30–45 min of play)
Order matters; each step ends with tests green and `npm run build` passing.
1. Schema + registry + App wiring + sample file + empty `KithwardPlay` with slot screen and save module (copy of twSave guarantees).
2. Palette, sprite rasteriser, pixel font, palette-compliance test.
3. **KithwardVista** (2 of 5 scenes) behind title and slots.
4. Engine loop, input (keys + gamepad + touch), camera, integer scaling.
5. Map loader; Brookfield + Mill Run; collision; warps; signs; NPC with schedule.
6. Dialogue box + Starter selection (3 starters art: front/back/overworld).
7. Battle core: 2v2 state machine, damage, order, Verve/Rest, 3 statuses, 2 terrain tiles, AI Wild/Trainer.
8. Battle HUD per UX §5; transitions; victory EXP/level-up.
9. Accord: Weary, Hungry, Curious; Plain Knot; Fieldbook basic.
10. Wanderers + 2 extra kith (Pebbit, Sodwump); 1 trainer (Pim); Trial 1 room + Elder Bryn.
11. Autosave, export/import, migration v1 test.
12. SFX set; music wired (`public/music/Kithward.mp3`).
**Exit gate:** 5 playtesters finish the slice; ≥ 4 say they'd keep playing; no blocker bugs; Accord understood without help.

## Phase 2 — First release (≈ 7–9 h)
- Remaining 7 areas, 4 Trials, Guild story, finale.
- 21 kith, ~70 moves, 28 items, 6 Wants, 6 tiles, 4 Weaves, 6 statuses, ripening incl. 1 branch.
- Party, Detail, Commons, Bag, Map, Quests, Shop, Journal, Settings screens complete.
- Time of day, Place Healing, Lamplit variant, field skills & gates.
- Remaining 3 Vista scenes; full SFX; accessibility pass; difficulty modes.
- Balance sims; save migration to v2 if Phase 1 shape changed.
**Exit gate:** full QA matrix pass; accessibility audit; perf ≥ 55 fps on a 2019 Chromebook.

**Progress (in order of delivery):**
- Done: all 21 kith (data, sprites, cries, ripening incl. the Thistuft branch), 68 moves, 27 items, 6 Wants, 6 tiles,
  4 Weaves, 6 statuses, held charms, field skills and gates, Quiet Bell, Hearth shop with stock by seals, dialogue choices,
  Lantern Ford + its Hearth + Trial 2 (Ama Reed, two students, flooded hall) and Pim's second battle; Reedmarsh
  (boardwalks, night Hummoth, Pim leaves the Guild) and Bellmere + its Hearth + Trial 3 (Hollis Bell, Hum-gated lift doors);
  balance sims for Trials 2–4; Fernhollow (Bloom bramble from Bellmere), Gloamcave (dark passage an Ember kith
  lights), Saltreach + its Hearth + Trial 4 (Captain Sefa, Stone-gated stairs).
- Next: Cindertop (Emberhulk),
  Skyrest (Trial 5 + finale); Detail, Commons, Map and Quests screens; Place Healing; Lamplit hunting; remaining 3 Vista
  scenes; accessibility pass; difficulty-change UI.

## Phase 3 — Expansion (candidates)
New region (Saltreach coast), +25 kith, unripening, kith bonds, rematch gauntlet, weather, post-game Hollow Heart arc,
illustrated portraits. Online trading: **not planned** (no compelling reason; Zuno saves are local).

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Art volume (21 kith × ~16 frames) | Schedule | Text-grid authoring + palette-swap variants; slice proves pipeline with 5 kith first |
| Creature quality reads "AI-made" | Identity | Design gate in CONTENT_GUIDE; silhouette lineup review per batch |
| Battle depth too much for newcomers | Retention | Tutorial Trial; Gentle mode; effectiveness preview |
| Save corruption | Trust | twSave guarantees; migration tests; export |
| Bundle size | Load | Lazy-load game chunk via dynamic import from App |
| Name conflict | Rename | Live check before Phase 1 step 1 |
| Scope creep | Never ships | Phase gates; Phase 3 list absorbs ideas |

## QA matrix (manual, each release)
Movement/collision on every map · every warp both ways · NPC schedules by phase · encounter density (≤ 1 forced encounter per 60 s on
a straight path) · every move once · every Weave · each Want fulfilled · Knot odds sampled · ripening paths · party/commons edge cases
(full party, last kith, release) · save/load each slot · autosave after each trigger · export→import round-trip · old-version import
· corrupted file · unknown IDs · 360/768/1440 widths · text 100/125/150% · reduced motion · high contrast · CVD · keyboard-only ·
gamepad-only · touch-only · offline reload · open/close game 10× (no leaked listeners/RAF) · other games unaffected · `npm test` ·
`npm run build`.

## Final prioritized checklist
1. Live name check → lock "Kithward".
2. Schema, registry, App, sample, save module (+ tests).
3. Art foundation (palette, sprite, font) + Vista.
4. Engine loop/input/render.
5. Maps + dialogue.
6. Battle core + HUD.
7. Accord + Fieldbook.
8. Slice content + Trial 1 → playtest gate.
9. Phase 2 content waves (area + its kith + its Trial per wave).
10. Polish, accessibility, balance sims, QA matrix, release notes.
