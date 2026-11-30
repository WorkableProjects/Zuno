# Kithward — Research

Phase 0 document. No game code exists yet. Every platform claim below was checked against the repository on branch
`claude/serene-bell-mftgg4` (Zuno 5.0.0). Statements are marked **[Fact]** (verified in repo or a cited source) or
**[Rec]** (our recommendation).

## Executive summary

- **Name:** *Kithward*. Creatures are **kith**; the player is a **Warden's apprentice** in the river valley of **Hollowvale**.
- **Identity:** a cozy-but-sharp exploration RPG where you don't trap creatures, you **earn their Accord** by meeting a visible
  *Want* during battle. Battles are **2-on-2** with a **Verve** stamina economy and **Terrain Weave** (moves leave tiles on the field
  that combine).
- **Look:** "Lamplit Pixel" — 16 px tiles, 48 px battle sprites, a fixed 32-colour palette, warm lamplight over cool dusk.
  Sprites are authored as palette-indexed text grids in TypeScript, which matches how Zuno already ships art (code, not bitmaps).
- **Tech:** React DOM for UI + one Canvas 2D for world and battle stage. **No new dependencies.** Mirrors Tidewater's split.
- **Integration:** new `gameType: "kithward"`, `players: "solo"`, three IndexedDB slots with localStorage fallback, `.zuno.json`
  export/import, versioned save migrations, `public/music/Kithward.mp3`.
- **First release:** 21 kith, 6 affinities, 9 map areas, 5 Waystone Trials, ~8 hours. Vertical slice first: 1 town, 1 route, 5 kith, 1 Trial.

---

## 1. Repository reconnaissance

### 1.1 How a game is registered [Fact]
- `src/games/registry.ts` holds a `GameEngine[]`. Each entry declares `gameType`, `title`, `schemaVersions`, `validate`,
  `appearance { accentColor, backgroundPreset }`, optional `font`, `players: "solo" | "party"`, `sampleFile`, `summarize`, `stats`,
  `listing`. Tidewater is the solo-game template (`players: "solo"`, `hasBuilder: false`, `artwork: null`).
- **`gameType: "rpg"` is already taken** (Rock Paper Gamble, `src/games/rpg/`). Our type must be `"kithward"`; never "rpg".
- `BACKGROUND_PRESETS` in `src/game-files/schema/common.ts` = `aurora | horizon | tide | spotlight | vegas`. We reuse `horizon`
  for the launcher tile; the in-game backdrop is our own component (see ART_STYLE §9).

### 1.2 How screens mount [Fact]
- `src/app/App.tsx` keeps a screen stack. Tidewater adds a union member `{ name: "tidewater"; file }`, a route→theme mapping
  (`gameType: "tidewater", online: false`), a push on import (`file.gameType === TIDEWATER_TYPE`), a launcher `onLoad` branch that
  opens `blankTidewaterFile()`, and renders `<TidewaterPlay key={stack.length} file={screen.file} onExit={home} />`.
- `key={stack.length}` forces a fresh mount, so cleanup must happen in `useEffect` returns (RAF loops, key listeners, audio).

### 1.3 State and saves [Fact]
- Tidewater keeps a single plain-object save (`TwSave`) mutated by pure engine functions in `twEngine.ts`, rendered by React.
- `twSave.ts`: DB `zuno-tidewater`, store `saves`, localStorage prefix `zuno.tidewater.slot`, `SLOTS = [1,2,3]`. A write reports
  success only after storage confirms; the newest readable copy wins; quota errors are detected; untrusted data is migrated, never executed.
- Save format history is a header comment (v1→v7) with a `saveVersion` field; `TIDEWATER_SAVE_VERSION = 7` lives in the schema file.
- The file schema (`schema/tidewater.ts`) only **shape-checks** (`checkTidewaterSave`); full migration lives in the game folder.

### 1.4 Export/import [Fact]
- A Tidewater `.zuno.json` is a normal `GameFile` whose `content.save` is one save or `null` (null opens the slot screen).
  `validateGameFileText` parses; `parseCommon` checks metadata/appearance.

### 1.5 Offline [Fact]
- `public/sw.js` = cache-first shell, runtime cache for same-origin assets, network-first navigation. Anything under `public/`
  or bundled by Vite is cached after first use. No server is needed for saves.

### 1.6 Accessibility [Fact]
- `src/app/storage.ts` stores `motion`, `text` (TextScale), `contrast`, `cvd` under `zuno.a11y.*`.
- `src/styles/a11y.css` uses `html[data-contrast="high"]`, `html[data-cvd="safe"]`, `html[data-motion="reduced"]`.
- `src/lib/reducedMotion.ts::isReducedMotion()` and `src/lib/motionGovernor.ts` (drops to `data-motion-auto="still"` under ~40 fps).

### 1.7 Audio, fonts, art [Fact]
- `src/lib/audio.ts`: `SoundTheme` union + `TRACKS` map → files in `public/music/`. Missing file = silence, no error.
- Fonts: `@fontsource/*` packages, lazy loaded by `src/games/gameFont.ts`. Tidewater uses Fredoka.
- Art: Tidewater draws everything in code (`twArt.ts`, canvas + SVG); its backdrop `TidewaterVista.tsx` crossfades five
  1600×900 SVG scenes with `slice`, animating only transform/opacity, and is still under reduced motion.
- Prior music prompts live at `docs/<Game>-music-prompt.md` and name the exact target file.

### 1.8 Tests [Fact]
- Vitest. `tests/tidewater.test.ts`, `tidewater-seasons.test.ts`, `tidewater-archive.test.ts`, Gridiron save/engine tests.
  `npm test` and `npm run build` (`tsc --noEmit && vite build`) must stay green.

### 1.9 Consequences [Rec]
1. Copy Tidewater's file layout and save module almost line for line; change names, not guarantees.
2. Keep all rules pure (no DOM) so they can be unit-tested like `twEngine.ts`.
3. Draw art in code (palette-indexed grids), not PNGs — no asset pipeline, offline-safe, diffable.
4. No Phaser/Pixi: the platform already proves Canvas 2D + React is enough (`FishingScene.tsx`).

---

## 2. Genre research

Sources are listed in §5. Facts come from official pages, developer interviews and footage; analysis is ours.

### 2.1 Comparison matrix

| Game | Strongest decision | Weakest / most frustrating | What we learn | Don't copy | Our opportunity |
|---|---|---|---|---|---|
| Pokémon (Gen 1–9) | Type chart readable in one sentence; catch-then-raise loop; region-gated by 8 leaders | Random grass encounters break exploration; long text crawl; HM slaves (pre-Gen 7) | A small, legible type wheel carries enormous depth | Balls, Gyms, Dex, grass, names, the type list | Visible encounters + field abilities that don't eat move slots |
| Coromon | Modern pixel polish; **SP stamina** replaces PP; difficulty presets incl. "Hardcore" | Story generic; creature designs lean on familiar animals | Stamina makes "rest vs attack" a real choice; difficulty settings broaden audience | Its "Potent/Perfect" variant naming | Stamina + a befriending system that uses it |
| Cassette Beasts | **Fusion** of any two forms, 3D-in-2D overworld, voiced music identity, strong characters | Fusion art is procedural and can look muddled; huge type chart with "transmutation" surprises | Original premise *explains* why monsters exist and why you record them | Fusion (too costly, signature of theirs) | Lore reason for kith → Accord system |
| Nexomon: Extinction | Volume: 380+ creatures, comedic writing | Grindy, encounter rate high, many forgettable designs | Quantity without silhouette discipline dilutes attachment | Roster bloat | 21 kith, each with a design brief |
| Temtem | **Doubles by default**, stamina, synergy moves that power up with a partner of a given type | MMO grind; steep for newcomers | 2v2 creates combo thinking without full tactics complexity | MMO systems, breeding-for-stats | 2v2 + Terrain Weave as a gentler synergy |
| Monster Sanctuary | **Monster abilities open the map** (metroidvania); combo meter; skill trees | Side-view platforming rarely mixes with tactics; skill trees are spreadsheets | Exploration gated by *which kith you own* is deeply motivating | Skill trees at launch | Field abilities tied to affinity |
| Dragon Quest Monsters | Recruit by impressing in battle; **synthesis** recipes | Opaque recruit odds; synthesis spreadsheets | Recruitment through behaviour, not projectiles, feels kinder | Opaque math | Show Want + Trust meter openly |
| Digimon Story | Branching digivolution with readable requirements; de-digivolve | Menu-heavy; grind for requirements | Branches give ownership; reversibility removes regret | Full branching webs | 2–3 branches only, conditions shown in Fieldbook |

### 2.2 Why the core loop works (synthesis)
1. **See → want → earn → use → reach new place → see new thing.** Every reference that sustains interest closes this loop in
   under 10 minutes early on (Pokémon's Route 1, Coromon's first route).
2. **Legibility beats count.** Pokémon's fire/water/grass triangle is explained by intuition; Cassette Beasts' larger chart needs a
   reference card. We keep 6 affinities in one wheel.
3. **Stamina > PP.** Coromon and Temtem both use a stamina pool; resting becomes tactical and items stay meaningful.
4. **Visible encounters respect time.** Let's Go / Scarlet-Violet and Coromon's later patches moved toward visible or
   predictable encounters; community feedback on random rates (Nexomon) is consistently negative.
5. **Attachment comes from rationale.** Ken Sugimori and Game Freak interviews and the Cassette Beasts devlogs both describe designs
   starting from a *story about the creature* (where it lives, what it does) rather than parts.

### 2.3 UI references [Fact → Rec]
- **Coromon Remastered battle UI:** moves shown in one 2×2 grid with SP cost and type icon on each — **one press to act.** We copy
  the principle (all moves visible) not the layout.
- **Cassette Beasts:** menus framed as a physical cassette/device — interface belongs to the world. Ours: a field journal.
- **Monster Sanctuary:** party screen shows skill and stat comparisons in-place. Ours: compare drawer on the party screen.
- **Classic handheld menus (GBA era):** 9-slice bordered panels, cursor arrow, never more than ~7 items per list.
- **Chained Echoes:** turn order shown as a visible strip; we show a 4-slot initiative strip in 2v2.

### 2.4 Audio research
- Small leitmotif sets reused across arrangements (Toby Fox's Undertale, Cassette Beasts' recurring motifs) build identity cheaply.
  [Rec] One main theme in four arrangements (title, town, route, Trial). Prompt in `docs/music-prompts/kithward.md`.

## 3. Naming research

Preliminary only — not legal clearance. Conflict notes are from our knowledge and must be re-checked with a live store/USPTO search
before the name is final.

| # | Name | Note |
|---|---|---|
| 1 | **Kithward** | No known game. "Kith" = kin and friends; "ward" = to guard. Shortlist. |
| 2 | Hollowvale | Generic-fantasy feel; used as a place name in our world instead. |
| 3 | Wayfern | Soft, readable logo. Shortlist. |
| 4 | Lanternfold | Shortlist; long. |
| 5 | Mossling | Sounds like a creature, not a game. |
| 6 | Bramblebound | "Bound" titles are crowded. |
| 7 | Rillkin | Shortlist. |
| 8 | Wildspire | Generic. |
| 9 | Echoward | Close to Kithward, weaker. |
| 10 | Tamewild | Implies domination, wrong tone. |
| 11 | Kinroot | Shortlist. |
| 12 | Fernwick | Sounds like a village. |
| 13 | Gloamtide | Too close to Tidewater inside Zuno. |
| 14 | Hearthbeast | Clumsy. |
| 15 | Wayling | Possible app conflicts. |
| 16 | Monstera | Plant species; unsearchable. |
| 17 | Kindlewild | Kindle brand association. |
| 18 | Burrowlight | Cute but narrow. |
| 19 | Mapling | Too small. |
| 20 | Accord | Car model; unsearchable. |
| 21 | Thistlekin | Hard to read in logo. |

**Shortlist:** Kithward, Wayfern, Lanternfold, Rillkin, Kinroot. **Recommendation: Kithward** — two strong syllables, works as a
wordmark, its words *are* the game's verbs (kith = the creatures, ward = what you do), and it scales ("Kithward: Saltreach").

## 4. Conclusions that drive the design
- Accord (befriending by meeting a Want) is our identity mechanic; it reuses battle systems instead of adding a mini-game.
- 2v2 with stamina is the depth sweet spot; Terrain Weave adds combo play without a second resource.
- Field abilities tied to affinity give exploration its reason.
- 21 kith with briefs > 100 without.

## 5. Sources
1. Zuno repository, `WorkableProjects/Zuno` (files listed in §1).
2. Game Developer — "How indies add flavor to monster combat 25 years after Pokémon": https://www.gamedeveloper.com/design/how-indies-add-flavor-to-monster-combat-25-years-after-pokemon
3. Coromon official site: https://coromon.com/games/coromon/
4. Cassette Beasts, Steam: https://store.steampowered.com/app/1321440/Cassette_Beasts/
5. Monster Sanctuary, Steam: https://store.steampowered.com/app/814370/Monster_Sanctuary/
6. Nexomon: Extinction, Steam: https://store.steampowered.com/app/1191580/Nexomon_Extinction/
7. Temtem official site: https://crema.gg/games/temtem/
8. Bytten Studio devlogs (Cassette Beasts): https://www.cassettebeasts.com/
9. Dragon Quest Monsters: The Dark Prince, official: https://www.square-enix-games.com/en_US/games/dragon-quest-monsters-the-dark-prince
10. Digimon Story Cyber Sleuth, Bandai Namco: https://en.bandainamcoent.eu/digimon/digimon-story-cyber-sleuth-complete-edition
11. Bulbapedia, damage and catch-rate mechanics (reference only, not copied): https://bulbapedia.bulbagarden.net/wiki/Damage
12. GDC Vault — "Pokémon: 20 years of design" and related talks: https://gdcvault.com/
13. Derek Yu, "Spelunky" (Boss Fight Books) — on readable pixel silhouettes.
14. Lospec palette list (palette construction reference): https://lospec.com/palette-list
15. Game UI Database (screenshots of Coromon, Cassette Beasts, Chained Echoes menus): https://www.gameuidatabase.com/
16. Chained Echoes, Steam: https://store.steampowered.com/app/1229240/Chained_Echoes/
17. MDN — Canvas API and `imageSmoothingEnabled`: https://developer.mozilla.org/docs/Web/API/Canvas_API
18. Web Content Accessibility Guidelines 2.2: https://www.w3.org/TR/WCAG22/
