# Gridiron GM: 3D, Physics and Broadcast Plan

**Status:** Phases 0 to 15 are built (version 6.0). What was measured, and what still needs a real device, is in [RELEASE_RESULTS.md](RELEASE_RESULTS.md). Builds on [the original Gridiron plan](../gridiron/PLAN.md). Detail lives in [3D_PHYSICS.md](3D_PHYSICS.md) and [3D_PRESENTATION.md](3D_PRESENTATION.md) (menus, franchise, animation).
**Goal:** a new physics-driven engine where 22 real bodies play the call. Every catch stays caught, the routes on the card are the routes that get run, stars change games, both coaches make decisions they can explain, and it is presented like a national broadcast.
**Priorities, in order:** 1. physics and 3D, 2. presentation and animation, 3. everything else.
**Not in scope:** controlling players on the field. You call plays and make every coaching decision, or watch. Madden 27 has the same idea in its Coach Mode. The engine leaves a clean place to add control later.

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

### Missing systems

| # | Finding |
|---|---|
| M1 | **No abilities.** Star and Superstar exist, but only speed up rating growth. They do nothing in a game |
| M2 | **No height or weight** on players, so a 180 lb corner and a 320 lb tackle are the same body |
| M3 | **No motion, laterals or trick plays** in the 45 offensive plays |
| M4 | The play editor draws routes for up to 4 receivers. No alignment, motion, back routes, blocks or ball exchanges |
| M5 | A custom play's result comes from the closest built-in play, not from what you drew. The AI never calls one, even when marked for it |
| M6 | Two limits disagree: 80 custom plays in the game, 200 in the file format |
| M7 | Quarter ends and the two-minute warning are only lines of text. Halftime is an adjustments card that only coaches see |
| M8 | **Reviews are a coin flip.** Every challenge is overturned 45% of the time, whatever happened (`gmEngine.ts:749`). Only 2 to 3% of passes can be challenged, picked at random, and nothing else ever can |
| M9 | The menus are a side bar of 13 plain pages. No portraits, almost no motion, no sense of place |

### Interface

- The play picker shows text cards only, no play art. Above the four plays sit a header, eight tabs, search, two dropdowns, a situation line and a full-width coordinator button.
- It covers the lower half of the field, so you cannot see the defense you are calling against.
- The scorebug is a small box in the top corner, competing with a two-row playback toolbar.
- Routes are off by default and only appear after the snap.

## 3. Decisions this plan makes

1. **A new engine, driven by physics.** This replaces my first version of this plan, which kept the dice and rejected physics. Each watched play is simulated with 22 jointed bodies and a real ball. The outcome is whatever happens. No roll picks the yards, the catch or the tackle first.
2. **Intent stays separate from physics.** A `PlayPlan` fixes alignment, motion, routes, blocks, reads and ball exchanges. Play card, on-field lines and players all read that one object, so they cannot disagree.
3. **Jolt Physics** (open source, MIT). I tested it against Rapier with 22 full bodies: speed was a tie, and Jolt has ragdolls with powered joints ready-made. [Results](3D_PHYSICS.md#1-engine-choice-jolt-physics).
4. **The play is computed first, then shown.** You don't steer players mid-play, so the simulation can run in the background just ahead of what you see. Slow phones get the same result as fast laptops, and frame drops cannot cause physics bugs.
5. **The ball has one owner.** It is `held`, `air`, `loose` or `dead`. Once a catch is complete the ball becomes part of the carrier's body, and only a recorded fumble, handoff, lateral or whistle can release it.
6. **Unwatched games use a fast model** trained on the physics engine. Full physics would take over an hour for one league week.
7. **Three.js directly** for drawing, no React wrapper. The parts needed measured 145 KB gzipped (three 0.188.0). Drawing never decides anything.
8. **Players are built in code**: one rigged body, sized by the player's height and weight, with helmet, pads, number and team colours. The skeleton matches the physics body one to one, so what you see is what collided.
9. **2D stays** as a view of the same play log, for devices without WebGL2 and as a setting.
10. **The menus live in the same 3D stadium as the game.** Changing tabs moves a camera, and kickoff flies you to the field.
11. **Reviews compare the call with what physically happened.** No dice.
12. **Our own branding.** Layout and feel follow the Madden reference. No NFL, EA, Madden or real team logos, names or likenesses, and ability names are our own.

**What gets rewritten**

| Part | Decision |
|---|---|
| `gmEngine.ts` play resolution, `gmPlayScript.ts`, `gmSteering.ts` | Replaced |
| Play calling in `gmPlaybook.ts` | Replaced |
| `gmPlayCatalog.ts`, `gmRoutes.ts`, `gmCustomPlays.ts` | Moved to the new play format |
| Clock, scoring and penalty rules | Moved into a clean rules file with tests |
| `gmCareer.ts`, cap, trades, draft | Kept and connected |
| The old engine | Runs the game until Phase 7 switches over. After that, only its replay code stays, to play old saved highlights |

```
sim/            no React, no three.js. Runs in a worker or in Node
  plan/         play format, legality, routes, motion, exchanges
  brain/        perceive, decide, coordinators, quarterback, evaluator
  physics/      world (only file that touches Jolt), body, motors, grip, ball, contacts
  rules/        ball state, downs, clock, scoring, penalties, reviews
  abilities/    definitions, activation, effects
  fast/         model for unwatched games
  log/          recording and playback format
field3d/        draws a play log
field2d/        draws the same play log
broadcast/      director, scorebug, graphics, cameras
shell/          menus, stadium backdrop, motion, news, portraits
```

**Realistic target:** a clean, stylised broadcast look with believable hits, running smoothly in a browser. It will not match Madden's faces, cloth or motion-captured animation. Physics makes contact look right; everyday running still depends on good animation, which is the biggest visual risk.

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

| Order | Phases |
|---|---|
| One after another | 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 |
| 8, 3D field | Starts after 2, in parallel. Finishes after 7 |
| 9, scorebug | Any time |
| 10, play picker | After 4 and 5 |
| 11, presentation | After 8 and 9 |
| 12, holidays and championships | After 11 |
| 13, menus and franchise UI | **Starts right after 0**, alongside the physics work. Its 3D backdrop joins when 8 is ready |
| 14, living league systems | After 6 and 13 |
| 15, release | Last |

Two tracks run side by side: the engine (1 to 7) and presentation (9, 13, then 10 to 12). You see visible progress while the physics is being tuned.

The current game keeps working the whole way. The new engine stays behind a developer setting until Phase 7.

### Phase 0: Stop the ball vanishing now
*Fixes B1 to B5 and B7 in today's game. Small, and the tests carry over to the new engine.*

- Add the four ball states and a table of allowed changes. After a catch, the only ways out are a tackle, a score, out of bounds, or a recorded fumble.
- Take the final spot from where the carrier actually stops. Remove the end-of-play snap.
- Catch at a real height, and on drawn routes at the point matching the engine's depth.
- Between plays the ball stays with the player, then the official places it. The next snap uses that spot, moved in to the nearest hash mark.
- Reviews never re-animate the snap. Same replay, then a ruling card. The coin flip stays only until Phase 2 replaces it.

**Done when** these hold over 200 seeded games plus 3,000 drawn-route plays:

| Rule | Limit |
|---|---|
| Held ball to its carrier | Never more than 1 yard |
| Carrier changes after a catch without a recorded fumble | 0 |
| Ball movement while carried | No faster than its carrier |
| Next snap vs. previous dead-ball spot | Same yard line, hash rule applied |

B6 (teleporting tacklers) is not patched. It comes from rolling the result first, and Phase 3 removes the cause.

### Phase 1: Physics proof
*A go or no-go test before anything depends on it.*

Build five rough scenes with plain capsule bodies in a real browser: a player running and cutting, a tackle, a block, a throw and catch, and a five-man pile.

**Go if:** players stay on their feet when unhit and fall believably when hit; a caught ball never leaves the hands across 1,000 repeats; the average step stays under 4 ms on a laptop; a mid-range phone can compute a 6-second play in under 10 seconds; the same seed gives the same play in Chrome, Firefox and Safari.

**If not:** try Rapier behind the same file. If upright balance is the failure, use capsule bodies for movement and switch to full ragdolls only on contact. You see the scenes and decide before Phase 2.

### Phase 2: Engine core
*Fixes D1, D2 and M2.*

- The [fixed tick](3D_PHYSICS.md#3-the-tick), the worker, the play log and the physics debug view.
- `PlayPlan` for every catalog play: alignment, every player's job, read order, timing, true left and right flip.
- Officials and the [review system](3D_PHYSICS.md#12-officials-and-replay-review).
- Rules file: downs, clock, scoring, penalties, reviews, ball state. Tested without physics, using hand-written events.
- Height and weight for every player, stable for existing saves.
- The ball: spiral, wobble, wind, bounces, posts.

**Done when:** every catalog play lines up legally and can be snapped and whistled dead; the rules file passes a table of real situations (safety, touchback, muffed punt, fumble out of the end zone, end of half); ball flight and repeatability tests in the physics spec pass.

### Phase 3: Players and contact
*Fixes B6. The largest phase. Detail: [physics spec, sections 5 to 13](3D_PHYSICS.md#5-the-players-body).*

Built and approved in this order: running and grip, blocking, coverage, throwing, catching, tackling, fumbles, kicking and returns.

- Receivers run the drawn route. Contact and coverage can disrupt them, and only for real reasons.
- Every rating does one physical job, listed in the spec.
- Penalties come from what players did, not a dice roll.

**Done when:** the ball and body tests in the physics spec pass over 5,000 plays; receivers with no contact stay within 1 yard of the drawn route until the throw; a stronger, faster or heavier player wins measurably more often in every one-on-one drill.

### Phase 4: AI that decides
*Fixes D3, D4, D5.*

Two levels: coaches choose the call, and all 22 players think for themselves during it.

For the coaches, one evaluator scores any call by expected points and win probability. Everyone uses it: both coordinators, the fourth-down logic and your coach suggestions.

| Role | How it decides |
|---|---|
| Offensive coordinator | Scores every legal play against the coverages it expects. Opens with a script, builds play action off runs that worked, drops what is failing, attacks the weakest defender |
| Defensive coordinator | Sees personnel and formation, **never the actual call**. Learns your tendencies by down, distance and formation, so repeated calls get punished |
| Quarterback | Reads receivers in order. Awareness sets how fast and how accurately. Throws to the open man, checks down, throws it away, scrambles or takes the sack |
| Defenders | Play their assignment, then break on the ball with a delay set by awareness. **They react only to what they can see**, never to the call |
| Runners | Read the first unblocked defender, choose a lane, and know when to cut back, lower a shoulder or get out of bounds |
| Blockers | Identify the rush before the snap, pass off stunts, and help where they are free |
| Game management | Fourth downs, two-point tries, timeouts, kneels and challenges by win probability. A challenge depends on how close the play was |

- **Confident, not perfect.** Coach rating controls how close a team gets to the best call. A clear best option is taken nearly every time; close ones are mixed so teams stay unpredictable.
- Every decision records its options, scores, choice and one-line reason. The picker, commentary and tests all use that record.

**Done when:** the new coordinator beats the old one's calls in at least 58% of 2,000 equal-roster games on the same engine; calling one play all game gains at least 25% less by the fourth quarter; an obvious fourth-down choice (4+ points of win probability) is taken at least 97% of the time; no single play exceeds 12% of a team's calls; quarterbacks throw to an open receiver on at least 85% of clean-pocket throws, rising with awareness; no player reacts to something behind him or before his reaction delay.

### Phase 5: Trick plays, motion and the play editor
*Fixes M3 to M6.*

**One play format does it all.** Every built-in and custom play is a timeline of jobs per player: line up, shift, motion, block, run, route, fake, exchange, throw.

**Motion:** jet, orbit, short, across, return, trade and shifts. The defense really adjusts (bump, follow, rotate), which gives the quarterback a man or zone clue.

**Trick plays shipped:**

| Play | What happens |
|---|---|
| Flea flicker | Handoff, pitch back to the quarterback, deep shot |
| Reverse, double reverse | Second or third exchange going the other way |
| End around, jet sweep, jet touch pass | Receiver takes the ball at full speed |
| Halfback pass | Runner pulls up and throws |
| Double pass | Backward pass, then a forward one |
| Throwback to the quarterback | Direct snap, pitch, pass to the quarterback |
| Hook and ladder | Catch, then a lateral to a trailing player |
| Statue of Liberty | Fake throw, handoff behind the back |
| Fumblerooski-style hidden handoff | Late exchange out of a crowd |
| Fake punt, fake field goal, fake spike | From the matching formation |
| Last-play laterals | Live laterals until someone is tackled |

They succeed or fail physically. Pitches and laterals are real balls that can be dropped, and a backward pass on the ground is live. Defenders bite on fakes depending on awareness and how often you have run the matching normal play, so tricks work best once and need setting up.

**Play editor, rebuilt:**
- Drag any of the 11 players to align them. Draw motion, shifts, routes for backs and ends, blocks, pulls and fakes.
- Add **ball exchanges** on a timeline: who, to whom, when, handoff, pitch, lateral or pass. Any eligible player can be the passer.
- Set the read order and timing, options that change with coverage, and a tempo.
- Defense gets the same: alignment, disguises, blitz paths, zones, spies.
- **Test it:** run the play in the real engine against any defense, up to 50 times, and see average yards and what went wrong.
- Live legality checks in plain words: 11 players, seven on the line, one man in motion and not moving forward at the snap, one forward pass from behind the line, eligible receivers. A quarterback under center cannot be a receiver, so the editor suggests shotgun.
- Start from any built-in play. Share plays by file, as today.

**Your play is simulated exactly as drawn.** No more closest match. The AI may call customs you mark for it. Old custom plays upgrade automatically, and the limit becomes 200 everywhere.

**Done when:** every trick play runs legally and is worth calling in the right spot, yet loses yards on average when called more than 3 times a game; every exchange follows the ball rules over 2,000 runs; every existing custom play still loads; a new flea flicker can be built and tested in under two minutes without instructions.

### Phase 6: Abilities for every player
*Fixes M1.*

**Every player has at least one.**

| Tier | Who | Works |
|---|---|---|
| Trait | Every player | Always on, small, fits his archetype |
| Ability | Star and Superstar, or earned | Strong, but only in its situation |
| Takeover | Superstar only | Must be **earned in the game** by completing a goal, then stays until the defense breaks it |

**Abilities change physical inputs, never results.** None says "win this play". This is the starting set, about 40 at launch:

| Position | Ability | Real effect |
|---|---|---|
| QB | Ice Pocket | Pressure adds less aim error |
| QB | Off Balance | Keeps throw speed on the run |
| QB | Quick Trigger | Faster release |
| RB | Piledriver | Lower shoulder angle, more push at contact |
| RB | Second Wind | Balance recovers faster after a hit |
| WR | Late Hands | Hides the catch, so defenders react later |
| WR | Snap Break | Loses less speed on sharp cuts |
| TE | Traffic Grip | Holds the ball through contact |
| OL | Anchor | Harder to push back once set |
| OL | Stunt Reader | Passes off rushers sooner |
| DL | First Step | Quicker off the snap |
| DL | Hand Fighter | Breaks blocker contact faster |
| LB | Diagnose | Bites less on fakes and trick plays |
| CB | Mirror | Matches cuts with less delay |
| S | Freight | Better hit timing, more force |
| K | Cold Weather Leg | Wind and cold cost less power |

**Takeover example, *Deep Sight* (QB):** complete two passes of 20+ yards to start it. Deep aim error falls sharply. Two sacks or one interception ends it. Defenses can plan for it: double his target, blitz him, or keep him off the field.

- Strength drops with fatigue. Several abilities on one play are capped so they cannot stack into something unbeatable.
- **Earned and lost in franchise** through performance, coaching and age. Abilities raise contract demands and trade value.
- The AI knows its own and its opponent's, and calls plays around them.
- You see them on player cards, in the picker (matchup hints), as a small mark under the player, and as a scorebug moment when a takeover starts or ends.

**Done when:** turning any single ability off changes its target number by a set minimum in 2,000 matched plays; no ability moves a team's win rate by more than 3 points, and no takeover by more than 6; every player in new and existing saves has one.

### Phase 7: Balance and switch over

- Build the [fast model](3D_PHYSICS.md#16-unwatched-games) and pass the parity test, so a star is just as good when you don't watch.
- Tune the physics until league numbers look like football. The new targets are set at the start of this phase from real league averages: points, completion rate, yards per carry, sacks, turnovers and penalties. Today's 47.5 points and 63.9% completions are a reference, not a target.
- Tune physical causes only (grip, reaction, strength). Adding a hidden bonus to hit a number is not allowed.
- Play 50 games side by side on the old and new engines, then make the new engine the default, shown in 2D if the 3D field is not ready, and remove the old resolver.
- Save version goes up. Seasons in progress finish on the new engine, and records are kept.

**Done when:** 300 full physics games (about 7 hours of computing on 4 cores) finish with no stuck plays and pass every ball rule; league averages land in range across 10 simulated seasons; simulating a week takes no more than 1.5 times as long as today; every past save version loads.

### Phase 8: The 3D field
*Can start once Phase 2 can record a play.*

- `field3d/` holds the stage, stadium, players, ball and cameras. It draws a play log, as 2D does, so the two are swappable.
- Turf with stripes, numbers, hashes, end zones in team colours, goal posts, a stadium bowl with an instanced crowd, sideline players and officials. Domes and open stadiums differ.
- Players: the visible skeleton follows the physics body. Stance, stride, throw, catch and celebrate poses are the targets the joints pull toward, so a hit bends the pose naturally. Feet are planted to stop sliding.
- Pre-snap life: huddle break, motion, safeties rotating, quarterback pointing.
- **Routes shown for real:** drawn on the turf before the snap, coloured by role, fading as they are run. On by default on offense. On defense you see them only on replay, so the call stays honest.
- Weather you can see: rain, settling snow, wind on flags. It uses the same values as the physics.
- Replays: best angle picked automatically, slow motion, route trails, orbit camera.
- Cameras: behind the offense (default for live play, as in the reference), sideline broadcast, All-22, and a free replay orbit. The ball must stay in the safe area of the frame on every play.
- Off by default until it passes the checks below and Phase 7 is done, then it becomes the default.

**How engine bugs are kept out**

| Risk | Guard |
|---|---|
| 3D changes a result | `sim/` may not import three.js or anything in `field3d/`. A test enforces it |
| Ball drifts from the hand | It is attached to the hand. The ball rules run on the 3D scene's positions too |
| Different on fast and slow machines | The play is computed ahead; drawing only reads the log at a given time |
| Graphics memory leaks | One scene per game, released on exit. Test: 200 plays with stable geometry and texture counts |
| Graphics context lost, or no WebGL2 | Switch to 2D at the same moment in the play |
| Larger download for everyone | `vite.config.ts` puts all packages in one shared `vendor` file, so three.js and Jolt each need **their own group**, loaded only when a game opens (about 1 MB gzipped together) |
| Offline play breaks | Textures and the Jolt file ship under `assets/`, which the service worker already caches |

**Done when:** 60 fps on a typical laptop at 1440×900 and 30 fps on a mid-range phone, with automatic quality steps; first field visible within 2 s of the files loading; no visible foot sliding or limbs through the ground; no size change to Zuno's start-up files; a full game runs with no console errors.

### Phase 9: Broadcast scorebug

- Full-width bar along the bottom, laid out like the reference: league mark, team panels with record and timeouts, score, quarter, game clock, play clock, down and distance, ball position with direction arrow. A thinner line below carries the round, other games and date.
- Down and distance also painted on the turf beside the ball.
- `bugState()` is a pure function of what the *viewer* has seen, so the bug never spoils a play that is still running.
- One event queue, so animations never overlap. A bigger event interrupts a smaller one, and the bar always returns to the correct state.

| Size | Events |
|---|---|
| Full-width takeover, about 2.5 s | Touchdown, defensive touchdown, safety, final |
| Half-width panel, about 1.8 s | Interception, fumble lost, field goal, turnover on downs, review ruling |
| In-place change, under 1 s | First down, sack, flag, timeout, takeover started or ended, red zone, lead change, play clock under 5 |

- Everyday motion: digits roll, possession slides across, timeout marks drain.
- Playback controls move to an auto-hiding strip, always reachable by keyboard.
- Phone layout: two rows with the same information. Reduced motion: cross-fades only.

**Done when:** every event has a screenshot test at 1440, 1024 and 390 px; 1,000 random event sequences always end on the correct score, clock and down; text contrast passes for all 32 teams.

### Phase 10: Play picker
*Needs Phases 4 and 5.*

- Three large cards per row over the live field, with the scorebug still visible. Each card has **true art drawn from the play plan**, placed on the real yard line with the scrimmage line and line to gain.
- Card footer: Run / Pass tag, play name, formation, times called and average yards this game.
- Tabs: Coach suggestions, Formation, Concept, Play type, Player, Personnel, **Trick plays**, Favorites, Recent. Search and filters move behind one button. Your custom plays appear in every matching tab.
- Motion and ball exchanges are animated on the selected card. Trick plays show how well they have been set up.
- **Matchups:** a card marks a player whose ability fits the play, and warns about a defender whose ability beats it.
- **Coach panel:** the coordinator's pick with its reason and the evaluator's real success estimate, never an invented percentage.
- **Previous play panel:** both calls side by side with the result.
- Controls: arrows to move, 1 to 3 to pick, Q and E for tabs, F to flip, 0 for the coordinator, S to favorite. Standard game controllers work too. Touch swipes by row.
- Same component for defense, showing zones, man matchups and rushers.
- Fourth down, extra point, kickoff and challenge use the same three-card layout.

**Done when:** a suggested play can be called with one key; art matches the run route for every catalog and custom play; the whole picker works by keyboard and screen reader; nothing scrolls sideways at 390 px.

### Phase 11: Broadcast presentation
*Fixes M7. Coaches and watchers both see all of it.*

A **director** decides what goes on air. It reads the game's events, picks the next segment and shares one queue with the scorebug, so nothing overlaps or talks over a live snap.

| Moment | What you see |
|---|---|
| Before the game | Stadium flyover, weather, records and stakes, three keys, starting lineups, captains and coin toss |
| Kickoff | Teams run out, scorebug builds itself on screen |
| After a play | Player card with today's line, drive so far, matchup result, or nothing. Quiet stretches are intentional |
| Big play | Crowd rises, best-angle replay with route trail and throw speed, wipe back to live |
| Red zone, third down | Conversion rates, team tendency, crowd build |
| **End of quarter** | Bug turns over, teams really **switch ends**, quarter summary, scores around the league, next quarter opens on the wind and the situation |
| **Two-minute warning** | Full stop: own title, both teams' timeouts, win probability, what the trailing team needs, each quarterback's record in this spot. The bug then switches to its two-minute look with a larger clock |
| **Halftime** | Teams leave the field, studio-style show: score by quarter, team stats, top performers, three best plays replayed, impact player, playoff race, other games, then adjustments for coaches |
| Second half | Adjustments each coach made, return kickoff |
| Timeout, injury | Reason, sideline shot, expected return |
| **Review** | Red flag or booth buzz, best angles in slow motion, freeze on the deciding instant with the foot, ball and line marked, then the referee's ruling |
| New drive | Drive starter: the last big moment replayed, then what this team needs |
| Turnover, momentum swing | Points off turnovers, win-probability jump |
| Overtime | Rules card, new coin toss |
| Final | Final score, player of the game with highlights, full stats, what it means for the standings |

**Stat graphics** come from real recorded plays, and physics adds new ones: throw speed, air distance, separation, time to throw, top speed, hit force, yards after contact. Every graphic must have something to say (a record, a trend, a mismatch), or it stays off.

- **Cameras:** cuts between kickoff, sideline, end zone, sky, bench and crowd. Never during a throw.
- **Sound:** crowd that follows the situation, whistles, pads, public address, music stings. Commentary stays as captions with an optional browser voice.
- **Your control:** skip any segment with one key. Settings: Full, Short, Off. Reduced motion uses cuts and fades.
- **Quick mode** keeps the camera on the field while you pick a play, so nothing cuts away between snaps.
- **Small living details:** loose mouthguards, shifting helmets, sleeves and flags that move, dirt and sweat that build up, breath in the cold, field that wears down.
- **Team traditions:** each club gets its own run-out and touchdown celebration in the stadium.
- Skipping never changes the clock or the result.

**Done when:** every row above appears in a scripted test game for coaches and watchers; no graphic covers the ball or shows a result early in 200 games; every number matches the box score; the full set adds no more than 6 minutes to a watched game, and Short no more than 2; every segment has a screenshot test at three sizes.

### Phase 12: Holidays, weather and championship packages

Themes change colour, trim, wipes, on-field marks, sound and the Phase 11 segments. They never move information. **Every package is a complete set:** intro, scorebug, quarter banner, touchdown wipe, replay wipe, music, stadium dressing, crowd and menu backdrop.

| Package | When it appears | Treatment |
|---|---|---|
| Regular season | Default | Light plate, team colours |
| Halloween | The week containing October 31 (8 or 9) | Deep orange on black, fog wipe |
| Thanksgiving | The real date: week 12 or 13 depending on the year | Harvest copper and wheat trim, leaf wipe |
| Christmas | The week containing December 25 (16 or 17) | Pine and deep red, frost edge, light string along the ticker |
| St. Patrick's Day | See below | Kelly green and brass, clover wipe |
| Rain, snow, wind | From game weather, on top of any theme | Droplets, frost build-up, wind arrow with speed |
| Wild Card, Divisional | Playoffs | Dark plate, round name, sharper wipes |
| Conference championship | Week 21 | Metallic plate in the conference colour, own intro |
| **Zuno Bowl** | Week 22 | Unique bar shape, foil finish, trophy intro, custom touchdown and final animations, confetti in the winner's colours, painted midfield mark, longer pregame and halftime shows, trophy ceremony |

- Add `gameDate(year, week)`. The game only knows week numbers today. Kickoff is the Thursday after Labor Day, and the rest follows.
- **St. Patrick's Day falls after the season** (the final is in early February). It will show when your device's date is March 17, and any time through a **Broadcast package** setting: Auto, or pick one.

**Done when:** automatic picks are tested for 2026 to 2040; every package passes the contrast check for all 32 teams; each championship animation can be skipped.

### Phase 13: Menus and franchise UI, rebuilt
*Fixes M9. Full detail: [presentation spec](3D_PRESENTATION.md). Modelled on your five franchise screenshots.*

The whole interface outside the game is rewritten, not restyled.

- **One stadium, one camera.** Menus sit inside your team's 3D stadium. Tabs move the camera: midfield, tunnel, locker room, high above the bowl, press box.
- Five top tabs replace 13 side-menu pages: **Gameday, Week, Roster, League, Coach**. News ticker and key hints on every screen.
- New Gameday matchup, action cards, roster home, depth chart in formation, and full player page.
- **Generated 3D portraits** for every player, matching his model on the field.
- About 25 designed animations, from a rating roll to draft night and raising the title banner.

Built in this order, each approved by you in motion before the next:

| Step | What |
|---|---|
| 13a | Motion system, frame, tabs, ticker, still backdrop |
| 13b | Gameday, then Week |
| 13c | Roster home, depth chart, player page, portraits |
| 13d | Contracts, trades, free agency, draft night |
| 13e | League, news center, weekly recap, awards |
| 13f | Live 3D stadium backdrop and the flight to kickoff (needs Phase 8) |

**Done when:** every action in today's menus exists in the new ones; the [checks in the spec](3D_PRESENTATION.md#7-checks) pass; the old screens are deleted.

### Phase 14: Living league systems

| Madden 27 idea | Here |
|---|---|
| Emergent actions | 2 to 4 real decisions a week drawn from actual state (snaps, contract, losses), each with visible stakes. Replaces fixed press questions |
| Upgrades | Players earn progress from practice and games. You choose which ratings to raise, within their potential |
| Moods and goals | Each player has a focus (winning, money, playing time, awards) and a visible mood. You can talk to him, set goals or name him captain |
| Delegation | Hand a decision to staff and preview their plan first |
| Player personas | A few traits per player that drive contract talks, morale and role requests |
| Coordinators with identity | Scheme and tendencies feed the Phase 4 AI. Good ones get hired away |
| Tiered abilities | Phase 6 abilities are earned, upgraded, lost and paid for across a career |
| Wear and tear | Real hit forces from watched games, and matching estimates from the rest, carry across weeks and changes injury risk |
| Holdouts and trade demands | Come from persona and contract, then appear in the news |
| CPU trades | Based on standings, needs and cap, busiest near the deadline and draft |
| Adaptive playbooks | The AI's play mix follows its quarterback and stars |
| Undrafted rookies | Signing window after the draft |

Existing cap, tags, trades, draft, recap and negotiation systems are kept and connected.

**Done when:** old saves load, with tests for each past version; a 10-season simulation keeps cap, rosters and win spread healthy; every weekly decision changes something you can see.

### Phase 15: Release

- Add licence notices for Jolt, three.js and Saira.
- Full accessibility, performance and phone pass. Chrome, Firefox and Safari.
- Update launcher screenshots, achievements, the "live 2D" wording, release notes and the version (which also refreshes the offline cache).
- Automated checks on pull requests. Today the only workflow builds and deploys `main`, **without running the tests**.

## 6. Skills and delegation by phase

Routed through `dutch-master-skill-router`. `dtch-plan-and-delegate` wraps every phase. "Lead" is the main agent; helpers get separate files so they never collide.

| Phase | Lead skill | Support | Who builds |
|---|---|---|---|
| 0, 1 | `dtch-plan-and-delegate` | `code-review` | Lead alone: small and critical |
| 2 | `dtch-plan-and-delegate` | `code-review` | Lead: tick, physics file, ball. Helpers: rules and tests, moving catalog plays |
| 3 | `dtch-plan-and-delegate` | `code-review` | Lead: body, grip, catching. Helpers: one drill and its tests each |
| 4 | `dtch-plan-and-delegate` | `code-review` | Lead: evaluator and quarterback. Helpers: coordinators, defenders, test league |
| 5 | `dtch-plan-and-delegate` for plays, `incredibly-pretty-websites` for the editor | `dtch-ui-ux-studio`, `design:ux-copy` (legality messages) | Lead: play format. Helpers: trick plays, editor screens |
| 6 | `dtch-plan-and-delegate` | `dtch-dutch-designer` (ability badges) | Lead: effect system. Helper: definitions and on/off tests |
| 7 | `dtch-plan-and-delegate` | `code-review`, `dataviz` (balance charts) | Lead |
| 8 | `dtch-plan-and-delegate` | `impeccable` (optimize), `dtch-ultimate-image-generator` (turf and crowd textures) | Lead: stage, ball, players. Helpers: stadium, cameras |
| 9 | `incredibly-pretty-websites` | `impeccable` (animate), `dtch-dutch-designer` (league mark), `design-taste-frontend` (motion checks) | Lead: state and queue. Helper: event animations |
| 10 | `incredibly-pretty-websites` | `impeccable` (layout), `dtch-unslop`, `dtch-ui-ux-studio` (keyboard and accessibility tests) | Lead: art renderer. Helper: tabs and input |
| 11 | `incredibly-pretty-websites` | `motionsites-web-builder` (pregame and halftime opens), `dataviz` (stat graphics), `impeccable` (animate) | Lead: director. Helpers: one segment group each |
| 12 | `dtch-dutch-designer` | `motionsites-web-builder` (championship intro), `impeccable` | One helper per two packages, after the lead builds the first |
| 13 | `incredibly-pretty-websites` | `impeccable` (animate, layout), `dtch-ui-ux-studio` (keyboard and accessibility tests), `motionsites-web-builder` (scene openings), `dtch-unslop`, `design:ux-copy` | Lead: motion system, frame, Gameday. Helpers: one screen each after that |
| 14 | `dtch-plan-and-delegate` | `code-review`, `design:ux-copy` | Lead: systems and saves. Helpers: tests and events |
| 15 | `impeccable` (audit) | `design:accessibility-review`, `scrolltide-ai-studio` (only if the launcher page gets a scroll feature) | Lead |

One visual direction (section 4) applies to every phase. Support skills find faults or add ideas; they do not restyle.

## 7. Main risks

| Risk | Response |
|---|---|
| **Players look drunk or stiff.** The classic failure of physics-driven bodies | Phase 1 tests exactly this and can stop the plan. A capsule-body fallback is ready |
| **Balancing football from physics is slow work** | It gets its own phase. The old engine keeps the game playable until it is done |
| Watched and unwatched games disagree | Parity test on every change |
| Phones are too slow | Plays are computed ahead. If the first play runs long, the walk to the line covers it. 2D view needs no 3D power |
| Jolt's web package is maintained by a small team | Exact version pinned, one file touches it, Rapier is the tested fallback |
| Abilities or trick plays become unbeatable | Win-rate and repeat-use limits are pass or fail tests |
| Scope | Each phase ends in something usable. Phases 0, 9, 10 and 13 improve the game even if physics fails Phase 1, though the picker would then use the old engine's play data |
| So much animation that menus feel slow | Input always interrupts, long scenes shorten after the first time, and response time is a pass or fail test |
| Saves break | Every format carries a version, and old readers are kept |

## 8. Decided

| Question | Your answer | Where |
|---|---|---|
| Can a review overturn a catch? | Yes, with a real process | [Review system](3D_PHYSICS.md#12-officials-and-replay-review) |
| What does "cannot play yet" mean? | No controlling players. Play calling is in | Scope, Phase 10 |
| Franchise reference | Five screenshots, full rewrite, heavy animation | Phase 13, [presentation spec](3D_PRESENTATION.md) |
