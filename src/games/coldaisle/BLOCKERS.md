# Cold Aisle — Blockers & Deferred Items (0.2 / Wave 1)

Honest log of items gated or deferred from Wave 1 (`0.1 → 0.2`) per Section 1 of the Master Game Plan (*no silent stubs*).

## External Assets / Confirmations Needed
- **`public/music/coldaisle/Midnight_Meridian.mp3`:** Added in commit `034c55f` (which also accidentally deleted `CREDITS.md`, restored in `0.2`). Loudness measured via `ffmpeg ebur128`: **I = -12.4 LUFS, LRA = 2.6 LU, True Peak = +0.4 dBFS** vs `Cold Aisle.mp3` (**I = -25.5 LUFS, Peak = -9.3 dBFS**). Runtime trim `0.22` (~ -13.1 dB) applied. Owner must confirm source URL and open license before `1.0`.
- **QA Role (`WorkableProjects/Zuno#92`, parent `#91`):** Account-level `qatester` / `admin` role gating for unreleased games lives in Zuno's console/Firebase auth layer, outside `src/games/coldaisle/`. Needs Firebase console rules + admin panel assignment.
- **Open-source CC0/CC-BY 3D GLB assets (`24-asset-attribution`):** Poly Haven / Kenney / Sketchfab converted GLB/KTX2 models + bespoke 3D held-phone hand rigs deferred to Wave 2 (`0.2 → 0.4`).
- **Static `changelog.json` webhook format:** External `ChemistryWorks` webhook contract undefined; Wave 5 will ship a static versioned `changelog.json` fallback.

## Deferred to Waves 2–5 (Gated as `status: "scaffold"` in `sim/engines/`)
- **Wave 2 (`0.2 → 0.4`):** 3-mode non-trapping camera refactor, hybrid 3D Zuno OS & held phone/tablet CanvasTexture, Jolt WASM physics worker boxes & forklift vehicle controller, full `24U`/`42U`/`24U-2` 3D meshes replacing `0.1` placeholders, active gameplay loops for Engines 01–08, 12, 15–17, 20–21, `Web Locks API` multi-tab save locking, Playwright E2E core loop tests.
- **Wave 3 (`0.4 → 0.7`):** Engines 09–11, 13–14, 18–19 (properties, leisure, fleet, parametric Custom Designer, manufacturing/factories, staff hierarchy/1-on-1s/meetings, 2026 AI market rivals).
- **Wave 4 (`0.7 → 0.9`):** `THREE.AgXToneMapping`, `compileAsync`, KTX2 (`ETC1S`/`UASTC`), `LightProbeGridWebGL`, `DisposableRegistry`, `webglcontextlost`, HRTF Web Audio `PannerNode` + `DynamicsCompressorNode`, Engine 22 realistic storms/surges, full 193-tile skill tree content, 100 rivals, Orbit/Moon/Sun ring.
- **Wave 5 (`0.9 → 1.0`):** `changelog.json` notifier, Engine 23 (350+ trophies verified reachable), 2.0 50-state expansion manifest activation, real GPU/phone/audio-by-ear/10-min blind playtest gates.

## Known 0.1 Items Fixed in 0.2
- `persist/caSave.ts` previously dropped `settings.tutorial` during `migrateInner` — fixed.
- `public/music/coldaisle/CREDITS.md` was accidentally removed in `034c55f` — restored with `Midnight_Meridian.mp3` measurement.
- `roomLayout.ts` furniture defaults moved into `sim/schema.ts` with `GameState.roomLayout` optional migration.
