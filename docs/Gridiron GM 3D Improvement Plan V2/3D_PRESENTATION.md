# Gridiron GM: UI, Franchise and Animation Specification

Companion to [3D_PLAN.md](3D_PLAN.md). Detail behind Phases 9 to 14.

**Priority:** presentation ranks directly behind physics and 3D. The menus are rewritten from scratch, not restyled.

**References:** your five Madden 27 franchise screenshots, plus EA's [presentation](https://www.ea.com/en/games/madden-nfl/madden-nfl-27/news/madden-27-sights-and-sounds) and [franchise](https://www.ea.com/en/games/madden-nfl/madden-nfl-27/news/madden-27-franchise-mode) articles. EA describes features but does not document how its menus move, so the motion here is designed for this game, not copied.

**Ours, not theirs:** same energy, structure and depth. No NFL, EA or Madden logos, player likenesses, icons or artwork.

## 1. The big idea: one stadium, one camera

Your screenshots all share one backdrop: a dark field with the team's name on it. We make that place real. **The menus happen inside your team's actual 3D stadium, and changing tabs moves the camera through it.** Nothing ever cuts to a blank page.

| Section | Where the camera is |
|---|---|
| Gameday | Midfield, both teams' logos facing off under the lights |
| Week | Tunnel, looking out at the field |
| Roster | Locker room, your players' nameplates lit |
| League | High above the bowl, other games on the big screen |
| Coach | Press box, looking down |
| Kickoff | The camera flies from the menu to the field and the broadcast starts. No loading screen in between |

This is the one place to be bold. Panels stay dark and simple so the content reads.

- It uses the same stadium as the 3D game, so it is built once.
- Time of day, weather, holiday dressing and win streaks change it.
- Phones, reduced motion and 2D mode get a still image of the same spot with a cross-fade.
- The stage draws only while something moves, so an idle menu does not drain a battery.

## 2. Frame around every screen

```
+--------------------------------------------------------------------------------+
| [Q] GAMEDAY  WEEK  ROSTER  LEAGUE  COACH [E]     52/53  Cap $12.4M  Coach  (o) |
|--------------------------------------------------------------------------------|
|                                                                                |
|                     screen content over the live stadium                       |
|                                                                                |
|--------------------------------------------------------------------------------|
| NEWS > headline ticker, moves on every screen            | next game or scores |
| [Enter] Select   [Esc] Back   [N] News   [Ctrl K] Find       changes by screen |
+--------------------------------------------------------------------------------+
```

- Five top tabs replace the 13-item side menu. Options sit behind the gear.
- The bottom strip always shows what the keys do **right now**. It swaps to controller symbols when a controller is used, and to large buttons on touch.
- Anything in the game can be found by name with Ctrl K.
- On phones the tabs move to the bottom, and the ticker shrinks to one line.

**Where today's screens go**

| New section | Contains today's |
|---|---|
| Gameday | Hub's next game, box scores, watch, coach and simulate |
| Week | Hub inbox, training, press, game plan |
| Roster | Roster, depth chart, cap and contracts, free agency, trades, draft room |
| League | Standings, stat leaders, history, recap, awards |
| Coach | Staff, playbook and play editor, job security, goals |

## 3. The screens

### Gameday (screenshot 1)
- Two huge team marks face each other with city, name and record. OVR, OFF and DEF chips sit between them, and the better number in each pair lights up.
- Season strip across the top: last results, this game, what is next. Move along it and the whole matchup changes.
- Three actions that change with the moment. Before: **Coach, Watch, Simulate**. After: **Weekly recap, Box score, Advance**.
- Extra to the reference: one line on why this game matters, and the key matchup.

### Week (screenshot 3)
- Large picture cards for what needs you: practice, upgrades, a player who wants to talk, a contract running hot, injuries.
- Cards come from real events only. A quiet week has few cards.
- Finishing one plays its result, then the next slides up. **Hand to staff** shows what they plan to do first.

### Roster home (screenshot 2)
- Left rail: Upgrade, Lineup, Roster, Contracts, Depth chart, Cap, Injuries, Trade, Free agency, Scouting, Subs, Schemes.
- Closed items show a lock **and the reason**, such as "Trade deadline passed in week 9".
- Center: morale and health rings, cap ring with its breakdown, open talks.
- Right: four players whose mood matters most, with what they want.

### Depth chart (screenshot 4)
- Players stand in formation as cards: portrait, rating, tier trim, upgrade arrows, scheme fit, backups below, position grade.
- Drag a card to swap, or use the keyboard. The grade and team rating roll to the new value **before** you confirm.
- Offense, defense, special teams, specialists. Change formation and the cards run to their new spots.

### Player page (screenshot 5)
- Header with portrait, name, position, number, age, height, weight, college, rating and development progress.
- Rings for morale and health. Interest and patience appear only during talks.
- What he wants, how he feels, archetype ratings, ability badges with real numbers, core ratings with change since last season.
- Actions: goals, talk, captain, contract, release, view in depth chart.
- Tabs: Overview, Personality, Growth, Abilities, Stats and film. **Film** plays his recorded highlights in 3D.

### News center
- Opens over any screen. Filters: my team, league, trades, draft, injuries.
- Every story comes from something that happened. Stories open the game, player or trade behind them.

### Also redesigned to the same level
Trade table, contract talks, free agency, draft night, scouting, standings and bracket, awards, records, play editor, new career setup, save slots.

## 4. Player portraits

The game has none today, and cards need faces. Each player gets a **generated 3D bust** using the same head as his model on the field: skin tone, face shape, hair, facial hair, age lines. It is fixed by his player id, so he looks the same everywhere and ages over a career.

Portraits are rendered once and stored on the device. Because players are fictional, none are modelled on a real person.

## 5. Look

| Element | Choice |
|---|---|
| Ground | Near-black `#0C0F0D` into a deep tone made from **your team's colour**, so each club's menus feel different |
| Panels | Dark glass-free slabs with thin light borders |
| Text | `#F2F4F1`, secondary `#A5ACA8` |
| Good, warning, bad | `#2EE27A`, `#FAD63C`, `#FF5A52`, always with an icon or number too |
| News | Red slab `#D6303F` |
| Selection | White outline and slight lift. One selected thing at a time |
| Type | Saira: extra condensed capitals for names and tabs, normal width for reading, wide numerals for ratings |

Capitals and condensed names are normally something I avoid. Here they come straight from your references and suit sports broadcast, so they stay for names, tabs and buttons. Sentences are never all capitals.

## 6. Animation system

### Rules

1. **Input always wins.** The interface answers within 100 ms. Any animation can be interrupted, and pressing ahead skips to the end state.
2. **Everything moves from somewhere.** A player's card grows into his page. A score flies to the standings. Nothing just appears.
3. **Size matches importance.** A tab change takes a third of a second. A trade gets two seconds. A title gets a full scene.
4. **Long scenes play in full once,** then use a short version. Always skippable.
5. **Reduced motion** swaps movement for fades. Nothing is lost.
6. The result is saved **before** its scene plays, so closing the game mid-animation loses nothing.

| Speed | Time | For |
|---|---|---|
| Instant | 80 ms | Press, focus |
| Quick | 180 ms | Hover, chips, tooltips |
| Move | 320 ms | Tabs, cards, panels |
| Stage | 700 ms | Camera moves between sections |
| Moment | 1.5 to 3 s | Signing, trade, award, upgrade |
| Scene | 5 to 20 s | Draft pick, title, hiring, season opening |

### Catalog

| Where | What moves |
|---|---|
| **Tabs** | Selection slab slides, camera travels, panels leave in the direction you moved |
| **Matchup** | Logos swing in from each side and lock with a light sweep, name slams up from the field, ratings count up |
| **Season strip** | Cards slide past center, the new opponent's colours wash the stadium |
| **Action cards** | Deal in one after another, tilt slightly toward the pointer, picture inside drifts |
| **Rings** | Draw to value, colour shifting on the way |
| **Ratings** | Digits roll. A rise flashes green, a drop falls red |
| **Upgrade** | Bar fills, chevrons stack, badge stamps, tier trim changes from bronze to silver to gold |
| **Depth swap** | Two cards cross, backups shuffle, grade re-rolls |
| **Player page** | Card grows into the page, portrait turns to face you |
| **Ability unlock** | Badge forges from its outline, then a short clip shows what it does |
| **Contract talks** | Meters react live, his expression changes, pen signs on the line |
| **Trade** | Both sides' cards slide across a table, value scale tips, stamp lands |
| **Breaking news** | Picture-in-picture slides in, ticker turns red, then folds into the News button |
| **Free agency** | Hourly clock ticks, bids stack, signed players drop off the board |
| **Draft night** | Clock, card to the podium, name reveal, jersey held up, ticker of picks |
| **Weekly recap** | Studio-style run: scores, player of the week, injuries, award race, playoff picture |
| **Standings** | Rows climb and fall to their new places |
| **Bracket** | Winners travel along the lines |
| **Injury** | Health ring cracks and drains, return week counts up |
| **Awards** | Envelope, spotlight, trophy, shield added to his card |
| **Champions** | Confetti, trophy lift, banner raised in your stadium, where it **stays** |
| **Hired or fired** | Door of the coach's office, nameplate on or off |
| **Retirement, hall of fame** | Highlight reel, number raised to the rafters |
| **New season** | Stadium lights come on bank by bank |
| **Loading** | Never a spinner. The camera keeps flying |

### How it is built

- `motion` (open source, MIT) for shared elements and interruptible springs, plain CSS for small states, three.js for the stadium. The app has no animation library today, so its download cost gets measured before adopting it.
- One `Director` runs scenes in both the menus and the games. It owns skipping, queueing and reduced motion.
- Only position, scale and opacity animate, which keeps it smooth on weak devices.
- Sound: short interface ticks, stadium ambience, a sting per big moment. Separate volume, and off until the first key press or tap.

## 7. Checks

| Check | Pass mark |
|---|---|
| Response to any press | Under 100 ms, even mid-animation |
| Smoothness | 60 fps laptop, 30 fps mid-range phone, during every tab change |
| Mashing keys for 5 minutes | Never stuck, never on the wrong screen |
| Closing mid-scene | Reopens with the result saved |
| Keyboard, controller, touch | Every action reachable with each |
| Screen reader | Every scene has a text summary, and focus lands on the new screen's title |
| Contrast | Passes for all 32 teams' colours |
| Screens at 1920, 1440, 1024 and 390 px | Nothing cut off, no sideways scroll |
| Side by side with your five screenshots | You approve each screen in motion before the next is built |
