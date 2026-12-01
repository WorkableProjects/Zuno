# Kithward — UX/UI Spec

## 1. Philosophy
The interface is the apprentice's **field journal**. Panels are paper on a leather cover; selections are lamp-amber; information is
written, not dashboarded. Every screen answers: *what can I do right now, and what will it cost?*
Rules: ≤ 7 items per list, one primary action per screen, every action reachable in ≤ 2 presses from its screen, no dead controls.

## 2. Input
| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | Arrows / WASD | D-pad / stick | Virtual D-pad (left thumb, 120 px) |
| Confirm / interact | Z, Enter, Space | A | Tap (button A on right) |
| Back | X, Esc, Backspace | B | B button |
| Run (hold) | Shift | B (hold while moving) | Double-tap and hold D-pad |
| Journal (pause) | Tab / M | Start | ☰ corner button |
| Quick party | P | Y | — |
Gamepad via the Gamepad API (polling in the existing RAF). All menus are focus-managed lists; arrow keys move focus, focus ring is the
amber frame; mouse hover moves focus; click = confirm. Key repeat: 300 ms delay, 80 ms rate.

## 3. Layout and scaling
Logical 320×192 canvas centred, integer-scaled; DOM panels are positioned in the same logical units × scale so canvas and DOM align.
- **Desktop ≥ 1024 px:** scale 3–4, side space shows the Vista.
- **Tablet 600–1023:** scale 2–3, menus overlay the canvas.
- **Narrow < 600:** scale 2 (portrait: canvas top, touch controls below in their own band, never over the play area).
Fullscreen toggle in Settings and Journal (`requestFullscreen` on the game root). Dialogue and menus never require hover.

## 4. Screens
For each: purpose · layout · hierarchy · interactions · states.

1. **Title** — set mood, start. Vista full-bleed; wordmark centre-top; list *Continue / New Game / Load / Settings / Exit to Zuno*.
   Continue = most recent slot, disabled with reason if none. States: first launch (no Continue), corrupt slot notice.
2. **Save slots** — 3 journal cards side by side (stacked on narrow): apprentice name, lead kith sprite, Trials (5 seals), playtime,
   area, last saved. Actions per card: Play, Export, Import into, Delete (confirm by typing nothing — two-step "Delete? / Yes, delete").
   Corrupt slot: shows reason + Export raw + Clear.
3. **New game** — name (≤ 12), look (6 presets), difficulty (3, with one-line consequence each). Review → Begin.
4. **Character creation** — merged into 3 (no stats; avoid friction).
5. **Starter choice** — Elder Bryn's table: three kith stand on the table, idle animating. Focus shows a journal page: name, affinity
   glyph, a 2-line personality note, battle role, and *which field skill it gives*. Confirm twice ("Cindle chooses you too.").
6. **Overworld HUD** — minimal: area name toast on entry (2 s), time phase glyph top-right, Quiet Bell timer if active, quest pin
   arrow (optional). Nothing else permanently. Low-HP party warning is a tiny heart in the corner.
7. **Dialogue** — bottom paper box 3 lines, portrait left, name tab. Text speed setting; confirm completes line then advances; hold
   Back to fast-forward. Choices appear as a right-side list. Log (last 40 lines) on L.
8. **NPC interactions** — NPC turns to face; shop/heal/quest NPCs show a 12 px icon above head when approachable.
9. **Wild encounter transition** — wanderer hops "!" → journal page-turn wipe → battle slides in. 900 ms total; reduced: 300 ms.
10. **Battle** — see §5.
11. **Battle action selection** — §5.
12. **Party** — 6 cards (2 marked "Field"); each: sprite, name, Lv, HP bar, Verve bar, status glyph, affinity glyphs. Actions: Swap
    order (select two), Detail, Use item, Trinket. Compare drawer: select a kith, press Y → stat deltas vs another.
13. **Kith detail** — tabs: *Notes* (Fieldbook entry, trait, origin place), *Stats* (bars + ★bloom), *Moves* (Verve, power, accuracy,
    tile ✦), *Ripening* (condition, progress). L/R to next kith.
14. **Fieldbook** — grid of 21 silhouettes; seen = coloured silhouette, befriended = sprite. Filters: area, affinity, befriended.
    Entry: habitat map pins, Wants, taste, ripening, Lamplit seen flag. Completion % top.
15. **Inventory** — 5 pockets (Knots, Snacks & Tonics, Cures, Trinkets, Keepsakes). Left list, right description + "Use on…".
    Sort: recent, name, count.
16. **Commons (storage)** — meadow pages of 30 slots, kith drawn grazing; cursor picks up/places; party strip at bottom. Search by name,
    filter by affinity; release (two-step, shows "returns to <place>").
17. **Map** — hand-drawn valley page, current area pinned, fog for unvisited, gates shown with the needed field-skill glyph, quest pins.
18. **Quest journal** — Main / Errands / Fieldwork tabs; each entry: giver portrait, next step in one sentence, location pin.
19. **Shop** — counter view: list with price and owned count; quantity stepper; total; confirm. Can't afford = disabled + reason.
20. **Pause (Journal)** — ring of tabs on the journal's edge: Party, Fieldbook, Bag, Map, Quests, Save, Settings, Quit. Remembers last tab.
21. **Settings** — Text speed, Battle animations (Full/Fast/Off), Music, SFX, Difficulty, Controls remap, Touch layout (left/right),
    Fullscreen. Zuno's motion, text size, contrast and CVD are read from the shell; a line says "Change in Zuno Settings".
22. **Victory / defeat** — Victory: EXP bars fill per kith (skippable), level-up card with stat deltas, new move prompt. Defeat:
    "You hurry back to the Hearth" — lose 10% coins, no progress loss.
23. **Boss encounter** — 80×80 sprite, name banner, a two-line Warden-style intro; boss HP bar segmented in 3 phases; boss Want is
    revealed only after phase 2.

## 5. Battle UI
```
┌──────────────────────────────────────────────────────┐
│ [Foe A panel: name Lv  HP▬▬▬  status  Want? ●●●○○]  │
│ [Foe B panel]                      (foe sprites)     │
│ ─ terrain tile strip (their side) ─                  │
│        (your sprites, backs)                         │
│ ─ terrain tile strip (your side) ─                   │
│ Initiative: [you A][foe B][you B][foe A]             │
├───────────────┬──────────────────────────────────────┤
│ Cindle  Lv9   │  ▸ Wickflare  ✦Em  6V  80           │
│ HP▬▬▬ 31/40   │    Scorch Paw   Em  4V  55           │
│ Verve ▬▬ 18   │    Tackle         —  0V  35           │
│               │    Rest                               │
│  Bag  Swap  Read  Knot  Flee                         │
└───────────────┴──────────────────────────────────────┘
```
- **All four moves always visible** with affinity glyph, Verve cost, power. Effectiveness preview appears next to the move once the
  target is focused: ▲ strong / ▼ weak / — neutral, plus "Weave!" when it would trigger one.
- Target selection only when ambiguous: default target is the last foe targeted; Left/Right changes; spread moves highlight both.
- Command order: choose for kith A, then B; Back returns to A. "Repeat last turn" on R.
- **Want panel:** after Read, an icon + 5-pip Trust meter on the foe panel; hovering/focusing shows the fulfil rule in one line.
- Knot opens a mini-list of owned Knots with the chance word next to each.
- Messages: one-line log above the command bar, auto-advance 1.2 s (setting), full log on L.
- HP bars: drain at 60 px/s, colour thresholds green/amber/red **plus** bar pattern change at < 25% for CVD.

## 6. Interaction states (all controls)
Default, focus (amber frame + cursor), hover (=focus), pressed (1 px inset, 80 ms), selected/toggled (filled Ink square marker),
disabled (hatch + reason on focus), loading (journal "ink drying" 3-dot animation, ≥ 200 ms before shown), error (red-earth text
`#8C3A1E` + glyph, focus moves to it). Confirmation dialogs only for destructive or irreversible actions (release, delete, overwrite
slot, forget move).

## 7. Accessibility
- `data-motion` reduced → §ART 7 reductions; Battle animations default to Fast.
- `data-contrast="high"` → panels switch to Pure/Ink, borders 2 px, Vista dimmed.
- `data-cvd="safe"` → patterns on tiles/HP, glyph-first affinities.
- Text scale: Zuno offers 100/115/130% (`zuno.a11y.text`); all supported without overlap. When the battle field drops
  to 1×, foe panels move from over the field into the command bar.
- All screens keyboard-complete; focus never lost after modal close; `aria-live="polite"` region mirrors battle messages for screen
  readers; canvas has an `aria-label` describing area and nearby interactables.
- No time-pressured input anywhere.
