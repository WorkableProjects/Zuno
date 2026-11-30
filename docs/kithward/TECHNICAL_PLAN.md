# Kithward — Technical Plan

## 1. Engine choice
| Option | Render perf | Tilemaps | Bundle | Fit with Zuno | Verdict |
|---|---|---|---|---|---|
| **React DOM UI + Canvas 2D (custom)** | Ample for 320×192 at 60 fps | ~200 LOC | +0 KB deps | Same as Tidewater `FishingScene.tsx`; uses existing a11y, audio, saves | **Chosen** |
| Phaser 3 | Excellent | Built-in (Tiled) | ~1 MB | Own scene/input/audio stacks fight React + Zuno audio; new dep | Rejected |
| PixiJS | Excellent (WebGL) | Plugin | ~450 KB | Overkill for low-res pixel art | Rejected |
| Pure DOM/CSS sprites | Fine for menus, poor for scrolling tilemaps | Painful | 0 | — | UI only |
Rationale: the rendering load (≤ 300 tiles + ≤ 20 sprites per frame at 320×192) is trivial for Canvas 2D; the hard parts are rules,
data and UI, which React and plain TS already serve. No new packages.

## 2. File layout
```
src/game-files/schema/kithward.ts        KITHWARD_TYPE, KITHWARD_SAVE_VERSION, checkKithwardSave, validateKithward, blankKithwardFile
src/games/kithward/
  KithwardPlay.tsx       root: slot screen ⇄ game; owns save + autosave; cleanup
  KithwardVista.tsx, kithwardVista.css   animated background
  kithward.css           journal UI tokens (palette as CSS vars, a11y overrides)
  engine/  loop.ts (RAF, fixed 60 Hz step, pauses on hidden), input.ts (keys, gamepad, touch → actions),
           scene.ts (stack: World | Battle | Menu | Cutscene), camera.ts, render.ts (integer scaling, sprite cache)
  world/   map.ts (load MapDef, collision), actors.ts (player, NPC schedules, wanderers), events.ts (warps, signs, triggers),
           encounters.ts (spawns, rustle), fieldSkills.ts
  kith/    species.ts (lookup), instance.ts (create, stats, exp, learn), ripen.ts, accord.ts (Want, Trust, chance)
  battle/  state.ts (state machine), turn.ts (order, resolve), damage.ts, status.ts, terrain.ts, ai.ts, rewards.ts
  state/   save.ts (KwSave type, newSave, pure reducers), flags.ts, quests.ts, inventory.ts
  persist/ kwSave.ts (slots, autosave, migrate, export/import — modelled on twSave.ts)
  ui/      screens/*.tsx (Title, Slots, NewGame, Starter, Dialogue, BattleHud, Party, Detail, Fieldbook, Bag, Commons, Map,
           Quests, Shop, Journal, Settings, Victory), widgets (Panel9, List, Bar, Glyph)
  art/     palette.ts, sprite.ts (grid → canvas cache), font.ts, kith/*.ts, tiles/*.ts, ui/*.ts
  data/    balance.ts, affinities.ts, kith.ts, moves.ts, items.ts, maps/*.ts, encounters.ts, npcs.ts, dialogue/*.ts, quests.ts
  audio/   kwSfx.ts (WebAudio synthesised SFX like twSfx.ts; cries = per-species parameter set)
public/samples/kithward.zuno.json
public/music/Kithward.mp3   (provided separately; see docs/music-prompts/kithward.md)
```
Rule: `engine/`, `world/`, `kith/`, `battle/`, `state/` import no React and no DOM except `engine/render.ts`, `engine/input.ts`.

## 3. Battle state machine
`Intro → Choose(A) → Choose(B) → FoeChoose → Resolve(queue) → EndOfTurn(tiles, status ticks) → CheckFaint → Replace? → Choose…`
→ `Victory | Defeat | Accord | Fled`. Each resolved action emits **events** (`{type:"damage", target, amount, eff}`) consumed by the
presentation queue; rules never wait on animation. RNG: seeded `mulberry32` stored in battle state → deterministic tests and replays.

## 4. Platform integration (exact touch points)
1. `src/game-files/schema/kithward.ts` — mirror `tidewater.ts`: `content.save: Record<string, unknown> | null`.
2. `src/games/registry.ts` — new entry: `gameType: "kithward"`, `title: "Kithward"`, `players: "solo"`, `hasBuilder: false`,
   `artwork: null`, `appearance: { accentColor: "#F2A23A", backgroundPreset: "horizon" }`, `sampleFile: "kithward.zuno.json"`,
   `fileHolds: "a saved apprentice"`, summarize "Saved apprentice · <name> · <n> seals" / "Three save slots".
3. `src/app/App.tsx` — `KithwardPlay` is loaded with `React.lazy` (own chunk); screen union `{ name: "kithward"; file }`, theme mapping `{ gameType: "kithward", online: false }`, import push,
   launcher `onLoad` → `blankKithwardFile()`, backdrop mapping, render `<KithwardPlay key={stack.length} file={…} onExit={home} />`.
4. `src/lib/audio.ts` — add `"kithward"` to `SoundTheme` and `kithward: ["Kithward.mp3"]` to `TRACKS`.
5. Launcher vista hook where Tidewater's Vista is used: `src/games/scenes/GameScene.tsx` (scene id `kithward`), plus the
   solo-game "Play opens your three save slots" line in `GameDetail.tsx`.
6. `public/samples/kithward.zuno.json` with `content.save: null`.
No changes to other games' files.

## 5. Persistence
- DB `zuno-kithward`, store `saves`, LS prefix `zuno.kithward.slot`, `SLOTS = [1,2,3]` — copy `twSave.ts` guarantees (confirmed write,
  newest readable wins, quota detection, untrusted data migrated not executed).
- `KwSave`: `{ version: 1, saveVersion, slot, chapter, name, look, difficulty, playMs, area, pos, facing, phaseSteps, party: KithInstance[],
  commons: KithInstance[][], bag: Record<itemId, n>, coins, fieldbook: Record<kithId, {seen, befriended, lamplit}>, flags: string[],
  quests: Record<id, step>, seals: number, rngSeed, nextUid, settings, notices: string[], updatedAt }` (source: `state/save.ts`).
  `slot` mirrors Tidewater; `nextUid` issues kith uids; `settings` holds text speed, battle animations, SFX and touch side;
  `notices` carries one-time migration messages to the UI. Save format v2 (chapters) added `chapter`; v1 saves migrate to
  Chapter 1. Chapters live in `data/chapters.ts`; `state/chapters.ts` continues a save into the next chapter.
- `KithInstance`: `{ uid, species, nick?, level, exp, hp, verve, status?, moves: string[4], trait, bloom, trinket?, lamplit, metAt }`.
- **Autosave:** on map warp, after battle end, after Accord, after shop/heal, and every 2 minutes of play — debounced, never mid-battle.
  Manual save in Journal. Save indicator: small journal glyph bottom-right for 1 s.
- **Migration:** `migrate(raw)` steps `v1 → … → current`; unknown species/move/item IDs are mapped via `RENAMES` or dropped with a
  recorded note shown once ("1 kith couldn't be read and rests in the Commons as a Lost Note"). Never throws to UI.
- **Export/import:** slot → `.zuno.json` (`gameType: "kithward"`, `content.save`). Import validates via schema shape check, then
  migrates, then asks which slot.

## 6. Performance and lifecycle
- One RAF; fixed-step update, render once per frame; stop on `visibilitychange` hidden and on unmount.
- All listeners added in `useEffect` with returned cleanup; test asserts no leaked listeners after unmount.
- Sprite cache built lazily per area; memory budget < 30 MB.
- Respect `motionGovernor`: if `data-motion-auto="still"`, render world animations at half rate and disable Vista motion.

## 7. Testing
- Unit (Vitest): damage formula fixtures, turn order, status ticks, terrain + Weaves, Accord chance bounds, EXP/level curve, ripening,
  map loader (warps reciprocal, collision bounds), data validators (IDs unique, refs resolve, palette keys), save migrate/round-trip,
  corrupt/unknown-ID recovery, schema validator.
- Component (Testing setup like `gridiron-screens.test.tsx`): slot screen, battle HUD keyboard flow, unmount cleanup.
- Deterministic battle sims: 1,000 seeded battles per Trial to check win-rate bands (Gentle ≥ 85%, Standard 55–75% at level cap).
- Manual QA matrix in ROADMAP.
