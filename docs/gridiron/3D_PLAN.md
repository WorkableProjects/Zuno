# Gridiron GM: 3D and Broadcast Plan

**Status:** proposed, nothing built yet. Builds on [PLAN.md](PLAN.md).
**Goal:** a watched game looks like a real broadcast in 3D, every catch stays caught, the routes on the play card are the routes that get run, and both teams make decisions they can explain.
**Not in scope:** controlling players on the field. You coach (call plays, timeouts, challenges, fourth downs) or watch. There is no stick control, user passing or user kicking in any phase.

## 1. How it works today

| Layer | File | What it does |
|---|---|---|
| Career | `gmCareer.ts` | Calendar, contracts, results. `gamesThisWeek` → `simWeek` or a live game |
| Play calling | `gmPlaybook.ts` | `aiOffCall` / `aiDefCall`: weighted random picks from 45 offensive and 22 defensive plays |
| Result | `gmEngine.ts` | `step()` rolls the outcome (yards, target, tackler) and stores it as a `PlaySpec` |
| Animation | `gmPlayScript.ts` | `buildPlayScript(spec)` invents 22 paths and a ball path that end on the rolled result, at 10 frames a second |
| Drawing | `FieldView.tsx`, `fieldRender.ts` | 2D canvas: discs with numbers, a camera, overlays |
| Screen | `screens/GameDay.tsx`, `PlayPicker.tsx` | Scorebug, controls, call sheet, side panels |

The core idea is sound: the engine is pure, seeded and repeatable, and drawing never changes a result. The weakness is the order. **The result is rolled first and the football is made up afterwards to match it.** Most of the bugs below come from that.

## 2. What the investigation found

Measured by running the real engine: 60 full AI games, 9,362 plays, 2,678 completions. The test suite passes (826 passed, 18 skipped), so none of this is covered by a test today.

### Ball and pass bugs

| # | Finding | Measured | Cause |
|---|---|---|---|
| B1 | On a two-point catch the ball jumps out of the receiver's hands to the original spot | 6 of 6 | `gmPlayScript.ts:346` sets the final spot to the line of scrimmage, then `:543` snaps the ball there |
| B2 | With a hand-drawn route, the catch happens at the end of the drawing, not where the engine says. The receiver then runs backwards | 1,400 of 1,849 catches were 3+ yards off (76%). Example: a 6-yard gain caught at +20 | `:264-269` never reconciles the drawing with `airYards` |
| B3 | After a play ends, the ball leaves the player and reappears at mid-field width | Typically 7 yards sideways, over 21 in the worst tenth | `idleBall={[idleLos, 26.6]}` in `GameDay.tsx:630`; the next snap then picks a random spot (`gmPlayScript.ts:60`) |
| B4 | An overturned review replays the whole snap with a different ending, so a pass you saw caught is now dropped | 27 in 60 games | `resolveReview` returns a new play record, which the screen animates as a new snap |
| B5 | Every catch happens at turf level | Ball height 0.00 on all 2,678 | `gmPlayScript.ts:554`. Invisible in 2D, obvious in 3D |
| B6 | The tackler teleports to the runner | Over 12 yards/s in 1,625 of 3,154 plays (52%). A real sprinter peaks near 11 | `:506-511` drags one chosen player any distance in the last 1.2 s |
| B7 | The ball also jumps on flagged runs and spikes | 45 penalties, 2 spikes | Same final-spot snap as B1 |

### Decision bugs

| # | Finding | Evidence |
|---|---|---|
| D1 | **Most pass plays are the same play.** The engine reads the play *type*, not the concept | Slant-Flat, Mesh and Stick all give exactly 4.012 yards and 61.5% against man. Verticals, Post-Wheel and Deep Cross are also identical to each other |
| D2 | The route overlay can be untrue. The target's route is swapped or stretched to fit the rolled depth | `gmPlayScript.ts:272-277` |
| D3 | The quarterback does not read anything. The target is a weighted roll on rating | `gmEngine.ts:644-650` |
| D4 | Both coordinators have code for weather, timeouts and opponent tendency that never runs, because the engine never passes those values | `gmEngine.ts:339`, `:422-423` |
| D5 | Fourth downs and challenges are partly coin flips | `aiFourth` uses `rand(g) < …`; `aiChallenge` is a flat 70% whatever the evidence |

### Interface

- The play picker shows text cards only, no play art. Above the four plays sit a header, eight tabs, search, two dropdowns, a situation line and a full-width coordinator button.
- It covers the lower half of the field, so you cannot see the defense you are calling against.
- The scorebug is a small box in the top corner, competing with a two-row playback toolbar.
- Routes are off by default and only appear after the snap.

## 3. Decisions this plan makes

1. **Plan, then resolve, then perform.** A new `PlayPlan` fixes alignments, routes, assignments, reads and timing *before* any dice. The dice then use that plan (how open is each receiver when he breaks?). The animation performs the plan and may not contradict it. Play card, pre-snap lines and the run route all read the same object, so they cannot disagree.
   *Rejected:* letting 22 free-running agents decide the result. It would put pass completion back at the mercy of physics, need every league statistic rebalanced, and be much slower for simulating a whole week.
2. **The ball has one owner.** It is in exactly one state: `held`, `air`, `loose` or `dead`. Its position is *calculated* from that state and never set directly. In 3D a held ball is attached to the player's hand.
3. **Three.js directly, no React wrapper.** `FieldView` is already an imperative animation loop, so it fits. The parts needed measured 145 KB gzipped (three 0.188.0). It loads only when a game opens.
4. **Players are built in code**: one rigged low-detail body with helmet, pads, jersey number and team colours, animated from actual movement. No licensed models, and strides match speed so feet do not slide. A modelled character can replace it later using the same bone names.
5. **2D stays** as the fallback for devices without WebGL2 and as an option in settings.
6. **Our own branding.** The layout and feel follow the Madden reference. No NFL, EA, Madden or real team logos, names or likenesses, matching the existing fictional league.

**Realistic target:** a clean, stylised broadcast look that runs smoothly in a browser. It will read as a real football game at broadcast distance. It will not match Madden's faces, cloth or motion-captured animation.

## 4. Look and feel

**Subject:** one coach watching their own broadcast. **Job:** know the situation in half a second and make the next call.

| Token | Value | Used for |
|---|---|---|
| Plate | `#E6E7E3` | Scorebug body, as in the reference |
| Ink | `#0C0F0D` | Clock and down plates, picker ground |
| Turf | `#2F6B3A` | The field and play-card backgrounds |
| Broadcast yellow | `#FAD63C` | Line to gain and selected card only (already the game's signature) |
| Pass blue / Run red | `#2F6BFF` / `#D6303F` | Play type tags and route lines |

- **Type:** Saira variable (free licence, self-hosted). Its width axis gives wide numerals for the scorebug and condensed names for the picker from one family. Graduate stays for the game title.
- **Team colour** does the rest of the work. The interface itself stays neutral.
- **The one memorable moment:** the scorebug opening up into a full-width touchdown wipe, then settling back with the new score.

```
Gameplay                                       Play call
+------------------------------------------+   +------------------------------------------+
|                                          |   | Coach + reason             Previous play |
|               3D field                   |   |        (field, dimmed, still live)       |
|      [1st & 10] painted on the turf      |   | Suggestions Formation Concept Type ...   |
|                                          |   | +----------+ +----------+ +----------+   |
| Controls fade out until the mouse moves  |   | | play art | | play art | | play art |   |
+------------------------------------------+   | +----------+ +----------+ +----------+   |
| LEAGUE | AWAY 0 x 7 HOME | 1st 2:18 | 2&8|   | Iso          PA Waggle    Zone Weak      |
| round | other scores              | date  |   | scorebug stays visible                   |
+------------------------------------------+   +------------------------------------------+
```

## 5. Phases

Order: **0 → 1**, then **2, 3 and 5 can run side by side**, then **4** (needs 1 and 2), **6** (needs 5), **7** (needs 3; its field scenery needs 5), **8**, **9**. Each phase ships on its own and leaves the game playable.

### Phase 0: The ball stays caught
*Fixes B1 to B7 in the current 2D game, before any 3D.*

- Add `gmBall.ts` with the four ball states and a table of allowed changes. After a catch, the only ways out are a tackle, a score, out of bounds, or a fumble the engine recorded.
- Take the final spot from where the carrier actually stops. Remove the end-of-play snap.
- Catch at a real height for the throw (roughly 0.4 to 2.8 yards) instead of on the turf.
- For drawn routes, catch at the point on the drawing that matches the engine's depth.
- Between plays: the ball stays with the player, then the official places it. The next snap starts from that spot, moved in to the nearest hash mark as in real rules.
- Reviews: never re-animate the snap. Show the same replay, then a ruling card, and apply the result.
- Tacklers start pursuing earlier, with a speed limit. Any that still cannot arrive in time are solved in Phase 1.

**Done when** these hold as automated tests over 200 seeded games plus 3,000 drawn-route plays:

| Rule | Limit |
|---|---|
| Held ball to its carrier | Never more than 1 yard |
| Carrier changes after a catch without a recorded fumble | 0 |
| Catch spot vs. engine depth | Within 1 yard |
| Ball movement while carried | No faster than its carrier |
| Next snap vs. previous dead-ball spot | Same yard line, hash rule applied |
| Players over 12 yards/s | Under 5% of plays (100% clean in Phase 1) |

### Phase 1: Real routes
*Fixes D1, D2, and the rest of B6.*

- `gmPlayPlan.ts`: `planPlay(offCall, defCall, players, spot, seed)` returns alignments, every route, blocks, coverage assignments, the quarterback's read order and break times.
- Target depth comes from the route. A 12-yard dig is thrown at about 12 yards.
- Openness is worked out per receiver from route, coverage, leverage and both players' ratings, so Mesh beats man and Four Verticals stresses Cover 3.
- The tackler is chosen from players who can physically get there, before the play is scored.
- **Routes shown for real:** drawn on the field before the snap, coloured by role (primary, other reads, blocker, runner), fading as each is run. On by default on offense. Watching, or on defense, you see routes only on replay so the defense's call stays honest.
- Working left/right flip for every play.
- Highlights in existing saves keep replaying through the old builder, chosen by a version number on the play.

**Done when:** each receiver's path stays within 1 yard of the displayed route until the throw; every concept differs measurably against at least two coverages; league averages stay in range (today: 47.5 points a game, 63.9% completions; allowed 42 to 50 and 60 to 67%); 0% of plays exceed the speed limit.

### Phase 2: AI that decides
*Fixes D3, D4, D5.*

One evaluator scores any call by expected points and win probability. Everyone uses it: both coordinators, the fourth-down logic and your coach suggestions.

| Role | How it decides |
|---|---|
| Offensive coordinator | Scores every legal play against the coverages it expects. Opens with a script, builds play action off runs that worked, drops what is failing, attacks the weakest defender |
| Defensive coordinator | Sees personnel and formation, **never the actual call**. Learns your tendencies by down, distance and formation, so repeated calls get punished |
| Quarterback | Reads receivers in order. Awareness sets how fast and how accurately. Throws to the open man, checks down, throws it away, scrambles or takes the sack |
| Defenders | Play their assignment, then break on the ball at a speed set by awareness |
| Game management | Fourth downs, two-point tries, timeouts, kneels and challenges by win probability. A challenge depends on how close the play was |

- **Confident, not perfect.** Coach rating controls how close a team gets to the best call. A clear best option is taken nearly every time; close ones are mixed so teams stay unpredictable.
- Every decision records its options, scores, choice and one-line reason. The picker, commentary and tests all use that record.

**Done when:** the new AI beats the old one in at least 58% of 2,000 equal-roster games; calling one play all game gains at least 25% less by the fourth quarter; an obvious fourth-down choice (4+ points of win probability) is taken at least 97% of the time; no single play exceeds 12% of a team's calls; a simulated week takes no more than 1.5 times as long as today.

### Phase 3: Broadcast scorebug

- Full-width bar along the bottom, laid out like the reference: league mark, team panels with record and timeouts, score, quarter, game clock, play clock, down and distance, ball position with direction arrow. A thinner line below carries the round, other games and date.
- Down and distance also painted on the turf beside the ball.
- `bugState()` is a pure function of what the *viewer* has seen, so the bug never spoils a play that is still running.
- One event queue, so animations never overlap. A bigger event interrupts a smaller one, and the bar always returns to the correct state.

| Size | Events |
|---|---|
| Full-width takeover, about 2.5 s | Touchdown, defensive touchdown, safety, final |
| Half-width panel, about 1.8 s | Interception, fumble lost, field goal, turnover on downs, review ruling |
| In-place change, under 1 s | First down, sack, flag, timeout, two-minute warning, red zone, lead change, quarter end, play clock under 5 |

- Everyday motion: digits roll, possession slides across, timeout marks drain.
- Playback controls move to an auto-hiding strip, always reachable by keyboard.
- Phone layout: two rows with the same information. Reduced motion: cross-fades only.

**Done when:** every event has a screenshot test at 1440, 1024 and 390 px; 1,000 random event sequences always end on the correct score, clock and down; text contrast passes for all 32 teams.

### Phase 4: Play picker
*Needs Phases 1 and 2.*

- Three large cards per row over the live field, with the scorebug still visible. Each card has **true art drawn from the play plan**, placed on the real yard line with the scrimmage line and line to gain.
- Card footer: Run / Pass tag, play name, formation, times called and average yards this game.
- Tabs: Coach suggestions, Formation, Concept, Play type, Player, Personnel, Favorites, Recent. Search and filters move behind one button. Your custom plays appear in every matching tab.
- **Coach panel:** the coordinator's pick with its reason and the evaluator's real success estimate, never an invented percentage.
- **Previous play panel:** both calls side by side with the result.
- Controls: arrows to move, 1 to 3 to pick, Q and E for tabs, F to flip, 0 for the coordinator, S to favorite. Standard game controllers work too. Touch swipes by row.
- Same component for defense, showing zones, man matchups and rushers.
- Fourth down, extra point, kickoff and challenge use the same three-card layout.

**Done when:** a suggested play can be called with one key; art matches the run route for every catalog and custom play; the whole picker works by keyboard and screen reader; nothing scrolls sideways at 390 px.

### Phase 5: The 3D field

- `field3d/` holds the stage, stadium, players, ball and cameras. It takes the same inputs as `FieldView`, so the two are swappable.
- Turf with stripes, numbers, hashes, end zones in team colours, goal posts, a stadium bowl with an instanced crowd, sideline players and officials. Domes and open stadiums differ.
- Players: stance, run, cut, block, throw, catch, carry, tackle and celebrate, blended by speed and event.
- Cameras: behind the offense (default for live play, as in the reference), sideline broadcast, All-22, and a free replay orbit. The ball must stay in the safe area of the frame on every play.
- Play data goes from 10 to 30 samples a second with smooth interpolation, so cuts look sharp.
- Off by default in this phase, behind a setting.

**How engine bugs are kept out**

| Risk | Guard |
|---|---|
| 3D changes a result | Engine files may not import three.js or anything in `field3d/`. A test enforces it |
| Ball drifts from the hand | It is attached to the hand bone. The Phase 0 rules run on the 3D scene's positions too |
| Different on fast and slow machines | The engine finishes before drawing starts; drawing only reads the play at a given time |
| Graphics memory leaks | One scene per game, released on exit. Test: 200 plays with stable geometry and texture counts |
| Graphics context lost, or no WebGL2 | Switch to 2D at the same moment in the play |
| Larger download for everyone | `vite.config.ts` puts all packages in one shared `vendor` file, so three.js needs **its own group**, and `FieldView3D` must be lazy-loaded |
| Offline play breaks | Textures ship under `assets/`, which the service worker already caches |

**Done when:** 60 fps on a typical laptop at 1440×900 and 30 fps on a mid-range phone, with automatic quality steps; first field visible within 2 s of the files loading; no size change to Zuno's start-up files; a full game runs with no console errors.

### Phase 6: 3D becomes the default

- Contact: wrap tackles, falls, piles, pancakes, contested and sideline catches, one- and two-handed grabs chosen by ball position.
- Pre-snap life: huddle break, motion, safeties rotating, quarterback pointing.
- Replays: automatic best angle for big plays, slow motion, route trails and the throwing window.
- Weather you can see: rain, snow that settles, wind on flags and long throws. It can change mid-game, and the AI and scorebug react.
- Compare 2D and 3D on the same 50 plays, then switch the default.

**Done when:** all Phase 0 rules hold in 3D across 200 games; no limbs through the ground or players through each other beyond a 0.3-yard overlap outside tackles; performance limits from Phase 5 still hold.

### Phase 7: Holidays, weather and championship packages

Themes change colour, trim, wipes, on-field marks and sound. They never move information.

| Package | When it appears | Treatment |
|---|---|---|
| Regular season | Default | Light plate, team colours |
| Thanksgiving | The real date: week 12 or 13 depending on the year | Harvest copper and wheat trim, leaf wipe |
| Christmas | The week containing December 25 (16 or 17) | Pine and deep red, frost edge, light string along the ticker |
| St. Patrick's Day | See below | Kelly green and brass, clover wipe |
| Rain, snow, wind | From game weather, on top of any theme | Droplets, frost build-up, wind arrow with speed |
| Wild Card, Divisional | Playoffs | Dark plate, round name, sharper wipes |
| Conference championship | Week 21 | Metallic plate in the conference colour, own intro |
| **Zuno Bowl** | Week 22 | Unique bar shape, foil finish, trophy intro, custom touchdown and final animations, confetti in the winner's colours, painted midfield mark |

- Add `gameDate(year, week)`. The game only knows week numbers today. Kickoff is the Thursday after Labor Day, and the rest follows.
- **St. Patrick's Day falls after the season** (the final is in early February). It will show when your device's date is March 17, and any time through a **Broadcast package** setting: Auto, or pick one.

**Done when:** automatic picks are tested for 2026 to 2040; every package passes the contrast check for all 32 teams; each championship animation can be skipped.

### Phase 8: Franchise hub and living league

*Based on EA's Madden 27 article. That page describes systems but has no interface screenshots, so the layout here is our own.*

**8a. Layout**
- Hub becomes a weekly desk: next opponent, decisions waiting, league news. The 13 side-menu items group into **Week, Roster, League, Staff and Playbook**.
- **Roster center**: roster, depth chart, free agency, scouting and trades as tabs around one shared player table and side card, instead of separate pages.
- News Center with filters (my team, trades, draft, injuries), and a score ticker on every screen.

**8b. Systems**

| Madden 27 idea | Here |
|---|---|
| Emergent actions | 2 to 4 real decisions a week drawn from actual state (snaps, contract, losses), each with visible stakes. Replaces fixed press questions |
| Delegation | Hand a decision to staff and preview their plan first |
| Player personas | A few traits per player that drive contract talks, morale and role requests |
| Coordinators with identity | Scheme and tendencies feed the Phase 2 AI. Good ones get hired away |
| Wear and tear | Workload carries across weeks and changes injury risk |
| Holdouts and trade demands | Come from persona and contract, then appear in the news |
| CPU trades | Based on standings, needs and cap, busiest near the deadline and draft |
| Adaptive playbooks | The AI's play mix follows its quarterback and stars |
| Undrafted rookies | Signing window after the draft |

Existing cap, tags, trades, draft, recap and negotiation systems are kept and connected.

**Done when:** old saves load, with tests for each past version; a 10-season simulation keeps cap, rosters and win spread healthy; every weekly decision changes something you can see.

### Phase 9: Release

- Full accessibility, performance and phone pass. Chrome, Firefox and Safari.
- Update launcher screenshots, achievements, the "live 2D" wording, release notes and the version (which also refreshes the offline cache).
- Automated checks on pull requests. Today the only workflow builds and deploys `main`, **without running the tests**.

## 6. Skills and delegation by phase

Routed through `dutch-master-skill-router`. `dtch-plan-and-delegate` wraps every phase. "Lead" is the main agent; helpers get separate files so they never collide.

| Phase | Lead skill | Support | Who builds |
|---|---|---|---|
| 0 | `dtch-plan-and-delegate` | `code-review` | Lead alone: small and critical |
| 1 | `dtch-plan-and-delegate` | `code-review` | Lead writes the plan format and resolver. Helper: route data and tests |
| 2 | `dtch-plan-and-delegate` | `code-review` | Lead writes the evaluator. Helpers: coordinators, quarterback, test league |
| 3 | `incredibly-pretty-websites` | `impeccable` (animate), `dtch-dutch-designer` (league mark), `design-taste-frontend` (motion checks) | Lead: state and queue. Helper: event animations |
| 4 | `incredibly-pretty-websites` | `impeccable` (layout), `dtch-unslop`, `dtch-ui-ux-studio` (keyboard and accessibility tests) | Lead: art renderer. Helper: tabs and input |
| 5, 6 | `dtch-plan-and-delegate` | `impeccable` (optimize), `dtch-ultimate-image-generator` (turf and crowd textures) | Lead: stage, ball, players. Helpers: stadium, cameras |
| 7 | `dtch-dutch-designer` | `motionsites-web-builder` (championship intro), `impeccable` | One helper per two packages, after the lead builds the first |
| 8 | `incredibly-pretty-websites` | `dtch-ui-ux-studio`, `dtch-unslop`, `design:ux-copy` | Lead: systems and saves. Helpers: one screen each |
| 9 | `impeccable` (audit) | `design:accessibility-review`, `scrolltide-ai-studio` (only if the launcher page gets a scroll feature) | Lead |

One visual direction (section 4) applies to every phase. Support skills find faults or add ideas; they do not restyle.

## 7. Main risks

| Risk | Response |
|---|---|
| Phases 1 and 2 shift league statistics | Range tests run on every change. Tune one number at a time |
| Player animation looks stiff | Judge it early in Phase 5 with one run, throw, catch and tackle. If it fails, switch to a modelled character then, not in Phase 6 |
| Phone performance | Automatic quality steps, with 2D always available |
| Saves break | Play and save formats carry versions, and old readers are kept |

## 8. Open questions

1. **Overturned catches.** Default: a review can still overturn a catch, shown as an official ruling and never by replaying a different ending. The stricter option is that catches can never be overturned.
2. **Play calling.** Default: you call plays and do not control players. If "cannot play yet" also means no play calling, the picker ships in watch-only form showing each coordinator's choice.
3. **Franchise screenshot.** Two images arrived, the picker and gameplay. If there is a third, it should guide Phase 8a.
