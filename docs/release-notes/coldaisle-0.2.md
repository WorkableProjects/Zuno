# Release notes: Cold Aisle 0.2

## Cold Aisle

- **God mode for QA testing.** Press `G` or click **God** in the top bar to adjust simulation speed (`1x`, `5x`, `25x`, `100x`), skip time, grant cash or research points, jump to any era (`1–10`), auto-assemble the bench, unpack all crates, finish training, repair and cool all rigs, queue a test shipment, switch in-game music, or run a live state invariant check.
- **Midnight Meridian gameplay music.** Wired `public/music/coldaisle/Midnight_Meridian.mp3` into gameplay with a measured loudness trim (`0.22`, matching `Cold Aisle.mp3` at `-25.5 LUFS` without clipping) and restored `public/music/coldaisle/CREDITS.md`.
- **Wave 1 core architecture (`0.1 → 0.2`).**
  - Added `sim/schema.ts`, `sim/commands.ts` (atomic `validate → apply → emitReaction` command bus with rollback and command log), `sim/invariants.ts`, `sim/rng.ts` (Mulberry32 wrapper), and `sim/pathfinding.ts` (`0.28 m` dynamic A* with anti-trap rescue to the loading bay).
  - Moved room furniture defaults into `sim/schema.ts` with optional `GameState.roomLayout`, `GameState.engines`, and `GameState.godMode` fields so all `0.1` saves load cleanly.
  - Fixed a `0.1` migration bug in `persist/caSave.ts` that dropped `settings.tutorial`.
  - Scaffolded all 24 modular engine folders under `src/games/coldaisle/sim/engines/` with locked 2026 NEC 80% / 3φ PDU / PUE / EIA-310 / shipping / banking / California `19.88¢/kWh` utility math and strict auto-wire diagnostics.
  - Added `src/games/coldaisle/BLOCKERS.md` documenting Wave 2–5 deferred systems and open asset confirmations.
