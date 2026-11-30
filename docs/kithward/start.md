# Kithward — Start Here (agent instructions)

You are building **Kithward**, a solo creature-befriending RPG inside Zuno. The design is finished; your job is to implement it.

## 1. Read first, in this order
1. `docs/kithward/RESEARCH.md` — executive summary + repo reconnaissance (how Zuno registers, mounts and saves games).
2. `docs/kithward/GAME_DESIGN.md` — mechanics, formulas, world, roster. Source of truth for rules.
3. `docs/kithward/TECHNICAL_PLAN.md` — file layout, integration touch points, persistence, tests.
4. `docs/kithward/ART_STYLE.md` — palette, pixel rules, sprite authoring, animated background (§9).
5. `docs/kithward/UX_UI_SPEC.md` — every screen, input, battle HUD, accessibility.
6. `docs/kithward/CONTENT_GUIDE.md` — data schemas and writing rules.
7. `docs/kithward/ROADMAP.md` — phases, build order, exit gates, QA matrix.
8. `docs/music-prompts/kithward.md` — music file must be `public/music/Kithward.mp3`.

Then study the reference implementation: `src/games/tidewater/` (especially `twSave.ts`, `TidewaterPlay.tsx`, `TidewaterVista.tsx`),
`src/game-files/schema/tidewater.ts`, `src/games/registry.ts`, `src/app/App.tsx`, `src/lib/audio.ts`, `tests/tidewater*.test.ts`.

## 2. What to do
- Work through **ROADMAP.md → Phase 1**, steps 1–12, in order. Do not start Phase 2 until the Phase 1 exit gate is met and the user agrees.
- After each step: `npm test` and `npm run build` must pass. Commit per step with a clear message.
- If the docs disagree, priority is: GAME_DESIGN > TECHNICAL_PLAN > UX_UI_SPEC > ART_STYLE > CONTENT_GUIDE. Fix the losing doc in the same commit and say so.
- If you change a rule, formula or schema, update the doc that owns it first.

## 3. Hard rules
- `gameType` is `"kithward"` (`"rpg"` is taken). Register as `players: "solo"`.
- No new npm dependencies. React DOM for UI + one Canvas 2D. Rules code (`engine/ world/ kith/ battle/ state/`) has no React.
- Do not modify other games' files. Only touch shared files listed in TECHNICAL_PLAN §4.
- All art drawn in code from the 32-colour palette (ART_STYLE §3, §6). No bitmaps, no emoji, no copyrighted/Pokémon names, art, audio or terms.
- Saves: copy `twSave.ts` guarantees (3 slots, IndexedDB + localStorage fallback, confirmed writes, versioned migration, `.zuno.json` export/import).
- Respect Zuno a11y: `data-motion`, `data-contrast`, `data-cvd`, `zuno.a11y.text`. Clean up every RAF and listener on unmount.
- Content IDs are permanent once shipped.

## 4. Delegation (optional)
Independent chunks that parallelise well: data tables (kith, moves, items), sprite grids per kith, map files, battle math + tests.
Give each sub-agent the relevant doc section, the target files, and the acceptance tests. Review and run tests before merging their work.

## 5. Before you finish a session
Report: steps completed, tests/build status, open questions, and any doc changes.
