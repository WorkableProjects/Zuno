# Next update: Gridiron GM looks and moves like the real thing

The only active plan. Work top to bottom; the order is the priority. Everything is for both the Zuno league and NFL mode unless it says otherwise. Put all commits in the branch `claude/decembersNXTupdate` that will be merged into `main` later on. **DO NOT USE SUBAGENTS. period.**
## Rules for the whole update

1. **One commit per phase**, green and merged before the next starts. Each is playable on its own.
2. **Speed is a feature.** Before Phase 1, record frames per second and frame time for a snap, a pile, a replay and a wide crowd shot, on a fast machine and on a slow one (no graphics card, or 4x slowed CPU). No phase may end slower than that baseline on the slow one.
3. **The simulation stays fair and repeatable.** The same seed gives the same play. Season-average tests (completion %, yards a carry, sacks, flags, injuries, field goals) are re-tuned in the same commit that moves them.
4. **Old saves keep working.** New fields are optional and get a default on load.
5. **Look at it.** Every visual item is finished only with before and after pictures from the same camera, day and night, clear and snow, and a short film checked frame by frame. Dev pages: `src/games/gridiron/broadcast/dev/index.html` (`?life=1`, `?show=`, `?game=`) and `gridiron-lab.html`.
6. **Reduced motion, a controller, a phone and all six Zuno themes** are checked in every phase.
7. No made-up claims in release notes: what was not tried is listed as not tried.
8. **If it is new, it is animated. Extremely.** The Zuno home screen is the bar: nothing just appears, and nothing just vanishes. For every new screen, panel, card, button, list, number, picture and graphic, in Zuno and in every game:
   - **In:** parts arrive one after another, from where they belong (a panel grows out of its button, a page comes from the side you moved to).
   - **Out:** it leaves the way it came, a little quicker.
   - **Pointed at and pressed:** it answers at once, with a mouse, a finger, the keyboard and a controller.
   - **Changing:** numbers count, bars grow, icons turn into each other, switches spring, lists move their rows instead of jumping.
   - **Resting:** something small stays alive where it is the center of attention, and only there.
   - **Its own idea:** each new feature gets one moment nobody expects, made for what it is. Not the same fade everywhere.
   - **With sound** on the moments that matter, on the same frame.
   - **Never in the way:** a press works during any animation, everyday ones are over in under half a second, and long shows can be skipped.
   - **Fast:** only position, size, turn and opacity move (never a `filter`), at 60 pictures a second on a normal laptop. Slower computers get fewer parts moving, not none. Reduced motion is always respected.
   - **Checked, not guessed:** the motion audit from the home screen (every visible part must move in, out, on hover and on press; the last run found nothing missing) becomes a script in the repository and is run on every new screen.

## Where it stands today

| Area | Today | Files |
|---|---|---|
| Body | 14 rigid parts (pelvis, spine, chest, head, two arms of 2, two legs of 3), drawn as one skin | `sim/physics/body.ts`, `field3d/{anatomy,bodyShape,limbs,suit,head,gear3d}.ts` |
| Physics | Jolt 1.1.2, own muscles, grips and balance on top | `sim/physics/{world,stage,ball}.ts`, `sim/play/football.ts` |
| Picture | three.js 0.188, one shadow light, glow and color grade. No normal maps, no ambient occlusion, no skin scattering, no caustics | `field3d/{stage,finish,turf,weather,wet,atmosphere}.ts` |
| Quality | Automatic steps, plus a High / Medium / Low setting | `field3d/stage.ts` (`STEPS`), `broadcast/settings.ts` |
| Coach and officials | One plain body each, no choice of looks; three officials on the field, seven in the rules | `field3d/{sidelineBody,between}.ts`, `sim/rules/officials.ts` |
| Broadcast | 10 Zuno networks, 5 real stations | `broadcast/networks/` |
| Draft, contracts | 2D screens with portraits | `shell/{Draft,Talks,Contracts}.tsx` |

---

## Priority Z. Zuno (basic): music, startup, backgrounds, trophies, the Welcome page

Small next to the football, and seen by everybody on every visit. **Do it first**, in eight commits.

### Z1. Zuno Music: loop options

Today (`src/lib/audio.ts`, `src/components/console/RadioPlayer.tsx`): when a song ends, the next one from the shuffle plays. The 13+ songs only play when somebody picks one. Nothing can repeat.

- **One loop button** beside the other keys, with three states: **Off** (as it is now), **Loop** (the whole list, over and over), **Song** (this one, over and over). The icon, the label and a small turn of the arrows change with it.
- **A PG / 13+ switch** that shows while Loop is on:
  - **PG:** the 13 songs for everybody. This is the default, always.
  - **13+:** the 8 songs marked 13+.
- The first time 13+ is turned on it says what it is in one line ("Crude humor. Plays out loud.") and asks once. It never turns itself on, and switching to PG skips a 13+ song that is playing.
- Song repeats whatever was picked, 13+ or not. Next and Previous still move on, and the new song is the one that repeats.
- A loop goes through every song before any plays twice, and the last one is never the first of the next round. Repeats have no gap and no click.
- Remembered on this device. The same in the Media page, the control center and the small keys on the home card. A game's own music still takes over and gives back.
- Reached by mouse, touch, keyboard and controller, and read out ("Loop: song").

**Done when:** tests cover all three states, both lists, a song that fails to load, a list of one, and that no 13+ song can start by itself with PG on.

### Z2. The startup, much bigger, with sound

**What the best ones have in common** (sources at the end of this section):

| Lesson | From | What Zuno does with it |
|---|---|---|
| Picture and sound are one thing: every movement has its note | GameCube, one note for each turn of the cube | Every hit below has a named sound on the same frame |
| Low notes you nearly feel, then a shimmer as the logo lands | The first PlayStation | A deep hit at the lock, glass above it |
| Tension, then release, in about three seconds, with a short tag that works alone | Netflix, Xbox 360 | The last two seconds are the **Zuno tag**, used again elsewhere |
| Real, physical sounds under the electronic ones | Netflix: a ring knocked on wood | A knock, a metal ring, a breath, recorded or modeled |
| A secret worth finding | GameCube: other tunes with buttons held | Hold a button for another version |
| The same sound at the same moment, every time | Netflix | One melody, never shuffled |

Learn from them and copy none of them: the melody, sounds and shapes are Zuno's own.

**Why it is often silent now:** a browser plays no sound until somebody has clicked or pressed something. A `boot` sound exists in `src/lib/sfx.ts`, but on a normal visit nothing has been pressed yet, so it is skipped.
- **Fix:** a first screen with the mark breathing in the dark and "Press any button". That press unlocks the sound and *is* the first beat of the startup. On a first visit the device question does the same job.
- Nobody there for 8 seconds: it plays silently, so it can never get stuck.

**The show, about 6 seconds.** Times are from the press.

| Time | Picture | Sound |
|---|---|---|
| 0.0 | The press sends a ring of light across black; everything is pulled in to one point | A knock on wood, then air sucked backwards |
| 0.3 | We fall through a tunnel made of Zuno: shards of every game fly past (a football, a wave, playing cards, a pencil line, a creature's eye, coins), each lit in its own color | A rising tone, and one short note for each game as it passes |
| 1.8 | The shards turn as one and race into two storms, orange and violet | Drums that speed up, left and right |
| 2.5 | **Everything stops.** Half a second of near black, two halves of the mark hanging apart | Silence, one heartbeat |
| 3.0 | **The lock.** The halves slam together; the shock bends the picture, light bursts through the cut of the Z, sparks bounce off the edges of the screen | A deep hit, metal, and the full chord |
| 3.4 | The camera swings around the solid, shining mark; the name is cut out of light letter by letter | Four notes, one for each letter: the Zuno melody |
| 4.6 | The light opens out and becomes the real background; the mark flies to its corner and the profiles land one by one | The chord opens up, a soft note for each profile |
| 6.0 | Ready | It fades into the home theme, in the same key |

**Versions**
- **Full** once a day. **Short** (2 seconds: lock, name, tag) on other visits that day and when switching player. A setting: Full, Short, Off.
- Any press after the first half second skips to the profiles, and the sound ends cleanly instead of being cut.
- **Colors and extras:** each of the six themes has its own light. Birthdays, holidays and a new platinum change the shards. Two or three secrets for buttons held at the start.
- **The Zuno tag** returns for a platinum trophy and when a room fills up.

**How it is built**
- Drawn with WebGL in one canvas, on one clock that the sound also follows. Bloom, bent light and trails, chosen by timing one small picture first.
- No graphics card, or a slow one: the same beats with plain shapes. With reduced motion: the mark fades in with a soft version of the tag, and no flashes.
- **Flashes:** never more than three in a second, and none that fill the screen with red.
- **Never animate a CSS `filter` on something that moves** (see Priority 7).
- Sounds are made in `sfx.ts` like the others, plus at most 150 KB of recorded ones that Zuno may use. They follow the sound switch and the volume, and are balanced against the home theme.
- It never makes anybody wait: Zuno loads behind it.

**Done when:** each hit and its sound are within one frame of each other in a recording; it has been watched and *heard* on a computer and a phone; 25 openings in a row in Safari's engine all reach the profiles; 60 pictures a second on a normal laptop; and three quite different versions of the melody were tried before one was kept.

**Sources:** [GameCube startup analysis](https://medium.com/@vehemently/the-gamecube-startup-a-critical-analysis-2bec019a7519), [console startup sounds ranked](https://www.digitaltrends.com/gaming/video-game-console-startup-sounds-ranked/), [how the Netflix sound was made](https://www.20k.org/episodes/netflix), [the Netflix sound's layers](https://www.molecularsound.com/blog/netflix-tudum-sonic-logo), [the Xbox startup sound](https://www.20k.org/episodes/xboxstartupsound), [when browsers allow sound](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay).

### Z3. Moving backgrounds on every game's page, and faster

Every game has a living scene behind its page (a jetty in the rain, a lamp over a table, a stadium). They cost more than everything else on the screen together: with them, one step along the row used to drop to 1 to 14 pictures a second in the slowest test. Now the game's color comes first and the scene follows half a second later, and on a computer Zuno finds slow it stands still.

**Goal: the scene is there at once, and it always moves, also on a slow computer.**

- **A picture first.** Each scene gets a small still of itself (WebP, about 30 KB, light and dark), made by a script. It slides in with the page on the first frame, so there is never an empty color. The moving scene takes over from it without a visible change.
- **One canvas instead of hundreds of shapes.** Redraw the scenes on a single canvas: a few layers painted once, then only moved. Today each is hundreds of separate shapes, and that is what is slow. If a scene looks better as it is, record it as a short silent loop instead (under 400 KB).
- **Drawn off to the side.** Where the browser allows it, a worker draws the scene, so it can never hold up a click.
- **The next one is ready.** The scenes left and right of the chosen tile are prepared while nothing is happening, and the last three are kept.
- **Better change between games.** The two pictures pass each other in the direction of the step, with depth (far, middle, near), in 350 ms. Racing along the row shows stills only.
- **The slow setting slows it down instead of stopping it:** fewer pictures a second and fewer layers. Only reduced motion and "Background motion: off" stand still.
- **More life:** each scene reacts to the mouse or the stick, to the time of day, and to something you did in that game (your fish on the jetty, your team's colors in the stadium). UPCYCLE and the builder get scenes as good as the others.

**Done when:** a step along the row holds 60 pictures a second on a normal laptop and 30 on the slow machine, the still is up within 50 ms, every scene is seen moving on both, and there are pictures of all 11 games in light and dark.

### Z4. Between 10 and 30 trophies for every game, with missable and hard ones

Six of the eleven games have only 4 today and Jeopardy has 5; UPCYCLE has 62. Every game ends up with **10 to 30**, its one platinum included.

| Game | Now | Goal | New ones about |
|---|---|---|---|
| Gridiron GM | 8 | 30 | Playing it yourself, drafts, records, trophies for the new physics, press and coach features |
| Tidewater | 24 | 28 | Every biome, gear sets, weather catches |
| Kithward | 11 | 24 | Every kith type, quests, no-loss trials, hidden places |
| UPCYCLE | 62 | 30 | Keeps the best 30, see below |
| Jeopardy | 5 | 14 | Daily doubles, comebacks, perfect final, hosting, building a board |
| Headbands | 4 | 12 | Fastest guess, fewest questions, streaks, big rooms |
| LIAR | 4 | 14 | Spotting lies as well as telling them, one vote away, a perfect night |
| Rock Paper Gamble | 4 | 14 | All-in wins, streaks, a comeback from one chip |
| Blackjack | 4 | 14 | Naturals, doubles, splits, beating a dealer 20 |
| Draw It | 4 | 12 | Guessed in five seconds, everybody guesses, one color only |
| Survey Feud | 4 | 12 | Number one answers, steals, a perfect final round |

- **A good mix in each game:** about 40% bronze, 30% silver, 30% gold, and exactly one platinum for all the others. Two to four are hidden.
- **Missable ones in every game,** party games too: 2 to 5 each, marked "Missable" before it is too late.
  - Solo games: one chance per save. Win the title in your first season; land your first legendary without a snapped line; finish a trial with the kith you started with.
  - Party games: one chance per night, which is everything played in one room. Never miss a question all night; fool everybody in the first round; lead from the first hand to the last.
  - There is always a way back (a new save, a new night), so no platinum is ever lost for good. When one is missed, the list says so and how to get another try.
- **Harder ones in every game:** at least a quarter are really hard, and 1 to 3 are for the very best ("Only a few will have this"). Hard by skill, never by hours or luck alone. For example: an unbeaten season in Gridiron GM on the top difficulty; every biome's rarest fish in one save; a whole trial in Kithward without losing a kith; a Jeopardy board with no wrong answer; five wins in a row from the last chip in Rock Paper Gamble.
- **The God trophy** ("God of Zuno", every other trophy in Zuno) exists now, with its own show. It asks for the new ones too as they are added; whoever already has it keeps it.
- **They count for more:** a very hard gold is worth twice the points of a normal one towards the level, and its notice says how rare it is. Trophies that are already earned keep their metal.
- God Mode, easier rules and admin gifts never earn a hard one by themselves; one the admin gave is marked as given.
- **For things worth remembering,** not for counting: at most a third are "do it N times". Some for a first hour, some for skill, some for luck, one funny one.
- **Party games** can be finished by a normal group in a few evenings, on one screen or online. Nothing needs strangers or a friend to lose on purpose.
- **Every trophy has its own picture** that no other trophy has (the test for that stays), and its name and text fit the notice.
- **UPCYCLE goes down to 30:** steps of the same ladder become one trophy, the rest stay in the game as milestones. **Nobody loses anything:** a trophy that was earned stays on the shelf as "Retired" and still counts for the level.
- **A platinum stays a platinum.** Whoever has one keeps it when a game gets new trophies; the new ones simply show as still to earn.
- Trophies a save already deserves are given quietly. The admin page can give all of the new ones, and the database rules already allow it.

**Done when:** a test holds every game to 10 to 30 with one platinum, every trophy is earned once by a test through the real game event, an old account loads with nothing missing, each picture has been looked at in the notice, every game has its missable and hard ones, and each hard one has been shown to be possible by a test or a played game.

### Z5. New names for every trophy

All 143 of today's, and every new one from Z4: a name that is **funny, cool, or could only belong to that game.** No more "Regular", "Marathon" or "Win 10 games" names.

| Today | Could be |
|---|---|
| First game | Well, That's Started |
| Marathon | Touch Grass Later |
| Host with the most | My House, My Rules |
| Red zone regular (Gridiron) | Six Points and a Dance |
| Comeback kid (Gridiron) | Never Turned the TV Off |
| Winning streak (Gridiron) | Clear Some Wall Space |
| Getting the Hang of It (Tidewater) | Smells Like Progress |
| Epic Tale (Tidewater) | It Was THIS Big |
| Good company (Kithward) | Five's a Crowd, a Good One |
| Clean sweep (Jeopardy) | What Is "Everything"? |
| Mind reader (Headbands) | It's Written on My Face |
| Silver tongue (LIAR) | Trust Me, I'm Lying |
| High roller (Rock Paper Gamble) | Paper Beats Rent |
| House edge (Blackjack) | Card Counting Is Just Math |
| Picasso (Draw It) | It's Clearly a Horse |
| Full board (Survey Feud) | Survey Says: You |

- These show the tone; better ones are welcome. Names that already have it stay ("Asked to leave", "Someone else's problem", most of UPCYCLE).
- **At most 28 letters,** so it fits the notice on a phone. No two alike. Kind to everybody: no insults, nothing about real people, nothing a school would mind.
- **The line under the name always says plainly what to do.** The joke never hides the task, except for hidden ones.
- Platinums sound like the end of a story. "God of Zuno" stays.
- Only the words change: the ids stay, so nobody loses a trophy. Everywhere a name is written (tests, notices, UPCYCLE's own list, the admin page) follows.
- The whole list is written out in one table first, to be read and changed by the owner before it goes in.

**Done when:** every name has been said yes to, a test holds the length and that no two are the same, and none is cut off at phone width.

### Z6. Trophies redesigned, the PS5 way, with sounds

Today every trophy is the same flat cup in a square, with a small line icon on it. From a distance they all look alike. All bronze, silver and gold ones share one sound.

**What PlayStation does** (sources below), **and what Zuno does with it:**

| On PlayStation | In Zuno |
|---|---|
| The four metals are told apart at a glance, and the same clean icon is used everywhere | One set of shapes for the metals, used in the notice, the lists, the levels and the profile |
| The level has a badge of its own, which gets richer every 100 levels and changes metal: bronze, silver, gold, and platinum only for the very last | A **level badge** beside your name that grows with every 5 levels and changes metal; platinum near the top, and a badge of its own for God |
| Bronze 15, silver 30, gold 90, platinum 300 points | The same already |
| Progress is on the game's card, in each list and in the menu during a game | The ring on the game card stays; add a percentage in every list, and **trophy progress in the control center while playing**, with up to five you choose to follow |
| A platinum has its own sound, and since 2023 its own animation | Every kind gets its own of both |

**How they look**
- **Smooth, solid metal** with soft studio light, few details and clean edges, instead of a flat drawing.
- **A shape for each metal:** bronze a small sturdy cup, silver taller with wide handles, gold with wings or leaves, platinum cut like a crystal, secret in netherite blocks, God with its halo. The metal is clear from the outline alone, also without color.
- **The picture beside it:** a square, painted scene from the game for every trophy, big and full of color, as in the notice now (picture, small metal and name, "Trophy earned!"). No two are the same.
- **A look for each game** in its pictures and its list: turf, water, lantern light, scrap metal, a spotlight, cards and felt.
- The shapes and pictures are Zuno's own: like PlayStation in quality, not a copy of its icons or its sounds.

**What you can do with them**
- **Press one to pick it up:** it opens large in 3D, can be turned with a finger, the mouse or the stick, and shows its name, how it was earned, the date, how rare it is, and a button to watch its animation again.
- **The list of a game:** its picture on top, a bar with the percentage, how many of each metal, then the trophies. Sort by metal, date, rarity or what is closest. Hidden ones can be uncovered on purpose.
- **How rare** each one is among Zuno players: Common, Rare, Very rare, Ultra rare.
- **The shelf:** a cabinet with a row for each game, light on the ones earned and a dark outline where one is missing. Pick three favorites for your profile and the Welcome page.
- **A picture is kept** of the moment a trophy pops, where the game allows it, to look at and save.

**The sounds**
One family: the same few notes, so everybody knows "that was a trophy", and more of them the rarer it is.

| Trophy | Length | Sound |
|---|---|---|
| Bronze | 1 s | Two warm notes and a soft tap of metal |
| Silver | 1.3 s | Three notes, brighter, with a ring to it |
| Gold | 1.8 s | The whole phrase, with a shimmer and a low note under it |
| Platinum | 4 s | It builds, stops, and lands on a big chord (exists, to be made better) |
| Secret | 5 s | Stone, lava, an anvil (exists) |
| God | 9 s | The galaxy, the heartbeats, the supernova (exists) |

- Also: a tiny tick when a trophy you follow moves forward, a rising note at half way, and a short fanfare for a new level.
- **Ultra rare** adds a glassy echo at the end. Several in a row climb one note each, so a streak sounds like one.
- Each sound hits on the same frame as its picture. The game's sound and the music step back for it and return softly.
- Heard in every game and over every kind of music, on small phone speakers too. A volume and an off switch of its own in the settings; off never hides the notice.
- With a controller, a short rumble in the same rhythm.

**Kept in check**
- Sharp at 24 pixels in a list and at 600 in the large view; readable in all six themes.
- One 3D view at a time and plain pictures everywhere else, so a list of 200 still scrolls smoothly. **Never an animated `filter`** (see Priority 7).

**Done when:** somebody can tell metal and game apart from a small picture in black and white, and bronze, silver, gold and platinum apart with their eyes closed; all have been looked at and heard side by side; and the longest list scrolls at 60 pictures a second.

**Sources:** [PlayStation: trophy levels and icons](https://blog.playstation.com/2020/10/07/upcoming-trophy-levelling-changes-detailed/), [the trophy system explained](https://psnprofiles.com/guide/18274-the-trophy-system-explained), [the platinum animation](https://www.pushsquare.com/news/2023/03/ps5-firmware-update-adds-fancy-new-animation-for-earning-a-platinum-trophy), [PS5 trophy sounds](https://forum.psnprofiles.com/topic/103647-playstation-5-trophy-sound-effects-platinum-non-platinum-video/), [where progress is shown](https://www.digitaltrends.com/gaming/ps4-trophies-everything-you-need-to-know/).

### Z7. The Zuno Radio card on the Welcome page

Today it is a striped disc that turns, with three bars. It moves the same way for every song.

- **It dances to the real music.** The disc, the bars and the light follow the bass, the voice and the high notes of the song that is playing, not a fixed loop.
- **A proper record player:** a record with grooves that catch the light, a label in the song's own colors with its name around it, and an arm that swings over and drops when you press play, and lifts when you pause.
- **Changing songs:** the record slides out, turns over and the next one drops in, from the side you skipped to. A small crackle and the new name rolls in.
- **A ring around the record shows how far the song is.** Drag it to move through the song, like a DJ, with the picture and sound following your hand.
- **The card fills with the song:** waves of its colors behind the record, soft notes that float up on the beat, and a gentle push of the whole card on the strong ones.
- **Paused** it is asleep: the record slows down like a real one, the light dims, a slow breath. Nothing playing yet: an empty player that invites you to press.
- Arriving on Welcome, it plays its part in the entrance: the record drops, the arm swings, the light comes on.
- The loop state and the PG / 13+ switch from Z1 are on it. The Media page and the control center use the same record, larger and smaller.
- Drawn on one small canvas, still when it is off the screen, half speed on a slow computer. With reduced motion: no turning and no bouncing, only the ring.

**Done when:** it visibly follows three very different songs, play, pause and skip each look right when pressed fast, it costs under 2 ms a picture on a normal laptop, and it looks right in all six themes and on a phone.

### Z8. Opening a game

Asked for by the owner while this update was being built. Pressing Play used to grow the icon inside the row of tiles, which cut its lower half off, and then slid the rest away.

- The icon lifts out of the row **over everything**, flies to the middle and grows. Nothing can cut it off.
- A curtain that belongs to the game closes behind it (board columns, doors, a wave, pixel blocks, a fan of cards), and there it does one thing of its own: Jeopardy turns over like a tile, Blackjack is dealt, Gridiron GM is snapped and kicked, Tidewater bobs like a float.
- The page changes behind the closed curtain, which then opens on the game. About 1.2 seconds, and any press hurries it along.
- With reduced motion it opens with a plain press, as before.

**Done when:** a film of all 11 games shows the whole icon on every frame, on a computer and a phone.

---

## Priority 1. Player models and the physics engine

The biggest job. Do it in this order: the picture depends on the skeleton, and the football depends on both.

### 1A. A skeleton with many more joints
- **From 14 to about 24 simulated parts:** pelvis, lower and upper spine, chest, neck, head, two collarbones, upper arms, forearms, hands, thighs, shins, feet, toes.
- **Another 30 or so drawn only** (not simulated): fingers in three groups and a thumb, jaw, eyes, forearm twist, thigh twist, shoulder pads that ride on the collarbones. They follow the simulated ones, so they cost almost nothing.
- Real limits for each joint (a knee bends one way, a neck turns about 80 degrees) with softness near the end instead of a hard stop.
- Weight and size from the player's own height, weight and position: a 330 lb guard and a 190 lb corner fall, turn and stop differently.
- Move the play log to a versioned format that names its parts, so older films and saved replays still open.

### 1B. A better engine under them
- **Muscles, not springs:** each joint has a strength from his ratings, tires over a drive, and gives way when it is overpowered. This is what makes a block or a tackle look earned.
- **Feet that plant:** a foot on the ground stays there. No sliding in the huddle, the stance, a cut or a drag. Toes push off.
- **Balance:** he steps to catch himself, stumbles, puts a hand down, and only then falls.
- **Contact by area:** shoulder, helmet, forearm and hand each act differently. Wrap tackles close both arms, ankle tackles take the legs, two tacklers fold a man in half, a stiff-arm really holds distance.
- **Hands and ball:** fingers close on the ball, it is tucked away from the nearest tackler, and it comes out where it was hit.
- **Blocking:** hands inside, leverage from pad height, a pocket that bends, double teams that pass a man on.
- **Piles** that settle without shaking, and men who get off each other one at a time.
- Fixed small steps, and only the men near the ball at full detail. Target: a whole play worked out in under 1.5 s on the slow machine.

### 1C. Every layer of the model
Work from the inside out. Each layer is reviewed alone, then together.
1. **Body:** muscle shape by position, neck, traps, calves, belly; it bulges when a joint bends.
2. **Skin:** pores, veins on forearms, sweat that builds up, dirt and turf burns, tattoos.
3. **Face:** eyes that look at something, blinking, mouth, breathing, effort and pain; hair, braids and beards that move.
4. **Under layer:** sleeves, tights, hand tape.
5. **Pads:** real shapes under the jersey that shift on contact.
6. **Jersey and pants:** cloth folds that follow the body, stitched numbers and name, stretch, a tug when it is grabbed, wet and muddy versions.
7. **Helmet:** clear shell over paint, padding inside, facemask types, visor with reflections, chin strap, scratches.
8. **Extras:** gloves with grip, towels and tails that swing, wristbands, cleats with studs, mouthguard, knee brace.

### 1D. Movement
- Stances, starts, cuts, backpedal, hip turn, throwing, catching, blocking and tackling rebuilt on the new skeleton. The movement editor's settings carry over.
- **Every existing animation is redone or replaced for the new skeleton,** and new ones added: hands, necks, collarbones and toes take part in all of them.
- Weight before direction: he sinks before he cuts.
- His own way of moving stays recognizable (gait, throwing style, celebrations).

**Done when:** no foot slides more than 2 cm while planted; no limb goes through another body for more than two frames in a normal play; the same play is the same twice; every football average is in range; it is no slower than the baseline.

---

## Priority 1R. Referees

Same skeleton and layers as the players, so they come right after them.

- **Models:** seven different officials for each crew (the rules already use seven spots; the field shows three). Different ages, builds, faces and hair. Fitted striped shirt with their letter and number, white hat for the referee, whistle, belt pack, flag and bean bag in the pocket, headset, cold and rain wear, gloves.
- **Movement:** they get to their real spots, backpedal with a deep route, straddle the goal line, point, mark the spot with a foot, sprint in to a pile and dig for the ball, and jump out of the way of a play.
- **Signals:** all the real ones, made with proper hands: touchdown, holding, pass interference, false start, offside, first down, incomplete, safety, timeout and the rest. The flag is really thrown, lands, and is picked up.
- **Judgment:** a call comes from the official who could see it. A close play brings two or three together to talk. A crew's habits show over a season, with a page for each crew: flags a game, what they call, how often they are overturned.
- **Replay review:** he goes to the monitor, puts the headset on, we see what he sees, and he comes back to announce it.
- **Announcements:** clear voice, lips that match, name and number of the foul, microphone click, crowd reaction.
- **Life:** the coin toss, separating fights, helping a man up, being yelled at by a coach, measuring with the chains, putting the ball down for the next snap.

**Done when:** every flag in a full game has a thrown flag, a signal and an announcement that match the ruling, and nobody runs through an official.

---

## Priority 2. Coaches, press conferences, cutscenes

### 2A. Coach models and creator
- A creator as deep as Madden 27's: face shape, skin, age, hair, beard, glasses, build, height; hat, visor, headset, hoodie, polo, jacket, suit, shoes, play card, watch; colors from the club; a voice; a sideline manner (calm, loud, stern, joker). Presets, a random button, undo, and a live 3D view that turns.
- **Coaches are built from the same layers as the players** (body, skin, face, clothes, extras; see 1C), on the same skeleton, and the creator changes them layer by layer.
- The same creator for coordinators and rivals. All 32 NFL clubs and every Zuno club get a fitting staff.
- Your coach is then everywhere: sideline, headset, handshake after the game, halftime, draft room, signings, trophy.

### 2B. Press conferences
- A real room: backdrop with sponsors and club marks, table, microphones, reporters with names, outlets and memories, cameras flashing.
- **You see both** the player and yourself. After a game: you, then the star or the man who made the mistake. Also after trades, signings, a losing streak, a big injury, and before rivals and playoffs.
- Questions come from what really happened. Four kinds of answer (back him, honest, deflect, fire back) plus staying silent, on a short timer you can turn off.
- Answers matter and are remembered: morale, trust, the owner, the fans, a rival's mood, and headlines that quote you. A reporter brings up what you said weeks ago.
- Skip any time; let an assistant do it.

### 2C. Cutscene, opponent and broadcast polish
From this and earlier pull requests:
- **Many more animations and scenes for coaches,** also asked for on their own: signaling a play in, arguing a call, clapping a man on, pacing, kneeling with a clipboard, talking into the headset, a talk with the quarterback, the walk off at halftime.
- More scenes with coaches: headset slam, play-card talk, hug, a chat with a rookie, a Gatorade-style bath. The helmet taps get real contact with the new hands.
- More for tempers: a shove after the whistle, a captain calming things down, an ejection.
- Every scene checked for: people in place at the first frame, nobody at the sideline who belongs on the field, no camera behind a crowd, and it ends exactly where the next play begins.
- Opponents that adapt at halftime, use tempo, disguise coverages and go after a weak man.

**Done when:** a full season has no press question about something that did not happen, and no scene repeats within three games.

---

## Priority 3. Draft day and signing days

- **Draft night:** a stage in the host city, crowd in club colors, the clock, a commissioner. **Every pick has a scene:** the phone call, the hug with family, the walk, the hat, the jersey with his number and name, the photo. Length by round (about 20 s in round 1, 5 s late), with real variety: joy, tears, nerves, a surprise pick, a long wait in the green room. Fast forward to your pick.
- Your draft room: board, scouts who disagree, calls with trade offers while the clock runs.
- After the pick: grade, how he compares, highlights from college.
- **Signing day:** every player who signs gets a scene **with the coach**: he comes in, they talk, he signs, handshake, jersey, photo. Different for a star, a veteran on his last deal, a returning favorite and a practice-squad kid. Free agency's first day has a live wire and visits.
- Better in general: clearer needs, better trade logic, undrafted scramble, rookie camp follow-up.

**Done when:** a seven-round draft can be watched in full or skipped in under ten seconds, and no two first-round scenes are the same.

---

## Priority 4. Broadcast packages

For **all 15** (Zuno Sports, Prime, Classic, One, Vision, Press, Arcade, Chalk, Varsity, Gala; CBS, Fox, NBC, Prime Video, ESPN):
- One checklist each: opening, scorebug and all its states, down and distance, lower thirds, replay wipe, stat boards, starting lineups, drive chart, injury, flag, review, turnover, touchdown, two-minute, halftime, final, sponsor read, music sting. Fill every gap.
- Each has a look, a type style, a way of moving and a sound that no other one has.
- New: pre-game desk, sideline reporter with a report from the game, coach interview at the half, player of the game with a trophy, matchup cards, win chance line, around the league with moving scores, weather, a rivalry package, playoffs and final-game dressing.
- Nothing covers the ball or the players' feet. Long names fit. Every number is checked against the game.

---

## Priority 5. Game day

- **Next Gen Stats during replays**, drawn in the 3D scene and attached to the men: speed trail and top speed, yards of separation as a closing line, route path with time to throw, catch chance that moves with the ball in the air, pocket map, blocker win or loss, tackle force, expected against actual yards, kick arc with room to spare. Each appears with its moment, holds, and leaves; at most two at once. Each broadcast draws them its own way.
- Player spotlight after a big play, and compare two players side by side.
- Playing it yourself: better passing touch, clearer receiver icons, more ball-carrier and tackling choices, coaching tips that react, a practice mode.
- The crowd reacts to the situation: noise on third down, silence for the home side, chants, people leaving a blowout.
- Halftime changes you can feel, and a post-game page worth reading.

### Asked for on the way
- **Every penalty on the other team is your call.** Accept or decline, always: also before the snap, on kicks, after a score and after a takeaway. The staff only advises, unless you hand it over yourself.
- **From the huddle to the line, every time.** The way Madden 27 does it: each play starts in the huddle and they walk up to the line. No other scene in between.
- **More after a touchdown than helmet taps.** Joy on one side, anger on the other, and the picture shows both: a different celebration and a different reaction nearly every time.
- **It has to feel like Madden with the best physics there is,** when you hold the controller and when you coach. This is what the skeleton, the layers and the movement are judged by:
  - *Playing:* he answers the stick at once (seen within a tenth of a second), but with weight: a plant before a cut, a lean into a turn, a few steps to stop. Hits, stiff-arms and spins are felt in the hands, the picture and the sound.
  - *Coaching:* pick a play, see the huddle break, watch something that looks like a real game. No waiting on anything that is not football.
  - *Looking:* bodies, cloth, faces and movement that hold up in a close replay.

---

## Priority 6. 200 more things

Picked by Claude. Do the smaller ones first; each is finished properly or left for later, never half in. With this many, take ten or so at a time, starting with the ones that touch what the earlier phases just rebuilt.

**On the field** (34)
1. Footprints, divots and torn turf that stay all game
2. Chain gang with a real measurement
3. Loose helmets, lost shoes and torn jerseys, fixed on the sideline
4. Grass, mud and snow that stick to the men who fell in it
5. Fumble scrambles with several men fighting for the ball
6. Goal-line dives judged by the pylon camera
7. Cramps: a man stretched out by a teammate, and back in a play later
8. Kickers who warm up into a net before a big kick
9. Long snaps that can go wrong, and holders who save them
10. Onside kick with a hands team that looks like one
11. Trick plays that defenders remember
12. A captain who sets the defense by pointing and shouting
13. Receivers who slip on a hard cut in the wet
14. Linemen who point out a blitz before the snap
15. Late substitutions that run on and off
16. A quarterback who pats his line after a sack
17. Defenders who celebrate a stop together
18. A runner who gets up slowly and waves off help
19. Hand signals between quarterback and receiver
20. A punt downed at the one by a diving man
21. A returner who lets it bounce, and regrets it
22. Blocked kicks that are picked up and run back
23. Two-point tries with their own look and tension
24. Kneel-downs with both teams shaking hands
25. Balls thrown away into the bench
26. Tipped passes that hang in the air
27. A lineman who catches one and has no idea what to do
28. Quarterback sneaks with a real push
29. Players who argue for a flag
30. Taunts that can cost fifteen yards
31. A star who asks for the ball
32. Tired men with hands on hips and slower steps
33. Wind that visibly bends a kick
34. Gloves changed when it starts to rain

**Sideline and stadium** (35)
35. Breath in the cold and steam off helmets
36. Towels, water bottles and benches that get used
37. Sideline tablet: look at the last drive
38. Heaters, fans and capes by the weather
39. Mascots and cheer teams that react
40. Player arrivals in their own clothes
41. Retired numbers and banners on the wall
42. Ball kids, photographers and security with jobs to do
43. A crowd that fills up before kickoff and empties in a blowout
44. Fans with signs about your team and your players
45. Flyovers, anthem and a giant flag before big games
46. Stadium food, shops and halls seen on the way in
47. Sunset during the game, and lights that come on
48. Coordinators in the box, seen through the glass
49. Backup quarterback with a headset and a tablet
50. Trainers who tape an ankle on the bench
51. Equipment staff who swap a broken helmet
52. Cheer routines for a score, a stop and a timeout
53. Mascot races and halftime games
54. T-shirt cannons
55. Fans on the big screen
56. The wave, when the game is quiet
57. A student section with its own songs
58. Hats and coats that match the weather
59. Snow shoveled off the lines by the crew
60. Rain covers rolled off before kickoff
61. Roofs that open and close
62. Fireworks and smoke for the home entrance
63. A bell, horn or drum for each club
64. Statues and murals outside
65. Parking lots with cookouts before the game
66. Skylines that match the city
67. A blimp, and its view of the field
68. Neutral-site games with both colors in the stands
69. Throwback days with old signs and logos

**Before and after the game** (26)
70. Handshake line and jersey swaps
71. Locker-room speech in your own words
72. Game ball handed to a player you choose
73. Post-game page with the story of the game
74. Team flight home after a win and after a loss
75. Injury report during the week, with doubtful men tested before kickoff
76. Weekly film session that gives a small edge
77. Practice you can walk around in
78. Coaches who meet at midfield
79. A walk through the tunnel with the camera behind you
80. Warm-ups with each position in its own corner
81. The coin toss with guests of honor
82. A pre-game prediction from three experts
83. Keys to the game that are checked afterwards
84. A locker room that is loud after a win and silent after a loss
85. A captain who speaks when you choose not to
86. The bus ride through the city after a title
87. A parade with every star on a float
88. Rings handed out before the next opener
89. Banner raising night
90. Letters and messages from fans
91. Grades for every player, with a reason
92. A short list of what to work on next week
93. Next opponent preview right after the final whistle
94. Travel days that cost a little energy
95. Walkthrough the day before, with a last change of plan

**Franchise** (42)
96. Hall of Fame with a ceremony
97. Record chase tracker with a stoppage when one falls
98. Rivalry history page
99. Weekly awards
100. Season awards night with a stage
101. All-star game with its own look
102. Player mentors: a veteran helps a rookie
103. Agents with a style and a memory
104. Trade deadline day with a live wire
105. Owner meetings with goals you can bargain over
106. Relocation and new uniforms with a public reveal
107. Coaching tree: your assistants get head jobs
108. Retirement speeches and one-day contracts
109. Fan mood map of the city
110. League news that remembers last season
111. Import and share draft classes
112. A scouting trip to a college game
113. Interviews with prospects before the draft
114. Medical red flags you can gamble on
115. Pro days with a workout to watch
116. Holdouts, and how you end them
117. Contract incentives a player chases late in the season
118. Restructured deals with a clear before and after
119. Waiver claims with a deadline
120. A practice squad that other clubs can raid
121. Position changes that take time to learn
122. Captains voted by the team
123. Leadership groups and quiet troublemakers
124. Rookies who hit a wall in December
125. Veterans who slow down in a believable way
126. Comeback seasons after a big injury
127. Brothers and sons of former players
128. A job offer from another club
129. Being fired, and starting again somewhere else
130. Staff interviews before you hire
131. Ticket prices, attendance and money
132. A new practice building in stages
133. Expansion teams with their own draft
134. Rule-change votes in the spring
135. Franchise tag with a player's reaction
136. A team history book that writes itself
137. Your own career page, with every record you hold

**Watching and listening** (26)
138. Photo mode
139. Save any play as a short clip
140. Highlights of the week, made by itself
141. Commentary with twice the lines and no repeat within a game
142. Player-specific crowd chants
143. Sounds that change with where the camera stands
144. Radio call as another way to listen
145. Coach and quarterback on the headset between plays
146. Full replay control: any angle, any speed
147. A camera you can fly yourself
148. Slow motion with real sound of the hit
149. Two games side by side
150. Red-zone channel that jumps to the best moment
151. Condensed games in five minutes
152. Season film with music at the end
153. A top-ten list after every week
154. Different announcer pairs with their own manner
155. Announcers who disagree
156. Stories told over several games
157. A moment of quiet before a huge kick
158. Players with microphones, once a game
159. Crowd noise that shakes the picture on a big third down
160. Music for each club after a score
161. Stadium announcer with local color
162. Captions for everything that is said
163. Volume for the crowd, the voices and the field on their own

**Menus and comfort** (37)
164. Better loading: no blank moments, ever
165. Search across players, teams and settings
166. Undo for depth chart, trades in progress and playbooks
167. Compare any two players side by side
168. Colorblind-safe team and route colors
169. Larger text everywhere without anything cut off
170. Every controller button can be changed
171. A first-hour guide for people new to football
172. Short tips that appear once, when they help
173. Save slots with a picture, and a backup you can go back to
174. Gridiron trophies for the new features, a few of them missable
175. Quick play: a full game in fifteen minutes
176. A settings page half as long
177. Resume exactly where you left, even in the middle of a drive
178. Offline play that never complains
179. Automatic backups before a season rolls over
180. A calendar of the whole year on one page
181. Notes you can pin to a player
182. Favorites list for prospects and targets
183. Filters that are remembered
184. Batch actions for the practice squad
185. A clear warning before anything that cannot be undone
186. Depth chart by dragging, on a mouse, a finger or a controller
187. Play art that can be made larger
188. Playbooks shared with a code
189. Difficulty that explains itself
190. Hints for why a play failed
191. One-handed controls
192. Left-handed layout on a phone
193. Vibration for hits and snaps
194. Less motion without losing information
195. High-contrast field lines and markers
196. Screen reader names for every play and player
197. Dates, heights and weights in your own units
198. Much smaller saves
199. Faster season simulation, with a stop button
200. A what's new page after each update

---

## Priority 7. The picture

One look that is fast and beautiful, so that **the quality setting goes away**. The game measures the machine in the first second, chooses, and keeps adjusting without anybody noticing. Old saved settings are ignored.

| Technique | Where it is used | How it stays cheap |
|---|---|---|
| Procedural noise | Turf blades and wear, cloth weave, skin, clouds, mud | Made once into small tiles, then reused |
| Normal mapping | Jersey weave and folds, skin, grass, pads, ball laces | Small shared tiles |
| Roughness map | Sweat, wet shirts, helmet scratches, trampled grass | Packed with other maps in one picture |
| Ambient occlusion | Under helmets and pads, between bodies in a pile, stands | Baked on models, plus a half-size screen pass |
| Soft directional shadows | Sun and floodlights; sharp at the feet, soft farther away | One good shadow near the ball, simple ones elsewhere |
| Subsurface scattering | Ears, noses, fingers against the light | A cheap wrap-light trick in the skin material |
| Planar reflection | Wet field, puddles, visor, trophy | Quarter size, only when wet or close up |
| Water and snow caustics | Puddles, melting snow, sparkle on fresh snow | An animated tile, only in that weather |
| Fresnel rim light | Edges of helmets and shoulders under floodlights | A few operations in the material |
| Volumetric fog and wind | Light beams, mist, blown snow, flags, grass and jerseys that lean with the wind | Layered planes and one shared wind value |
| Emissive bloom | Boards, floodlights, pyro | The glow that is there now, tuned |

- **What gives way first on a slow machine:** crowd detail, then reflections, then screen-size, then shadow size. Never the players, the ball or the frame rate.
- Time one small picture before asking a machine for a full-size one (`ZunoField.tsx` does).
- **Never animate a CSS `filter` on something that also moves.** It killed the page in Safari's engine in one opening out of four. Use a light behind it, or opacity.

**Done when:** the setting is gone; the slow machine holds 30 pictures a second and a normal laptop 60; and side-by-side pictures with today's version are clearly better in all four kinds of weather.

---

## Priority 8. Every other game gets its Gridiron moment

**The very last item, and a huge one.** Gridiron GM went from an old franchise menu to a system of its own: its own screens, look, sound and motion. Now the other ten get the same jump. Not new colors on the old layout: each interface is thought out again from the first screen to the last.

**What "drastically" means**
- Put yesterday's screenshot beside the new one, and nobody would think it is the same version.
- Every screen is designed again: title, setup, lobby, joining, playing, scores, results, pause, settings, help, empty, waiting, error and lost connection.
- **One big idea for each game**, and everything on the screen belongs to it. No two games share a layout, a button or a way of moving. With the name covered, you still know which game it is.
- What was learned with Gridiron carries over: the main thing is big, one clear next step, a bar that is always in the same place, every menu works with a controller, nothing to scroll for in the middle of play.

**Very, very animated** (rule 8, with nothing held back)
- Screens turn into each other inside the game's world: a camera moves, cards are dealt, a page is torn off, a curtain falls. Never a plain cut or fade.
- Every score, turn, choice, mistake and win has its own moment, and the big ones take the whole screen.
- Things have weight: they are thrown, land, bounce, bend and get in each other's way.
- The interface is alive while it waits, reacts to the pointer and the stick, and gets nervous when time runs out.
- Each game has its own start, its own way out, its own winning show and its own set of sounds, on the same frame as the picture.

| Game | The idea | A few of its moments |
|---|---|---|
| **Jeopardy** | A live TV studio | The board flies in tile by tile; a clue comes at you out of its square; lights drop for a Daily Double; desks that rise with the money; a final round with the hall going dark |
| **LIAR** | An interrogation room at night | A swinging lamp, files thrown on the table, red string between suspects, a lie detector that draws your vote, the door slamming on the liar |
| **Headbands** | A party in a living room | Cards stuck on real heads that wobble, questions as speech balloons that pile up, confetti cannons, a photo strip of the night at the end |
| **Rock Paper Gamble** | A neon back-alley arena | Giant hands that crash together, chips that pour, items that change the ring, slow motion on the last throw |
| **Blackjack** | A private high table | Cards with real weight sliding over felt, chips stacked by hand, a dealer with a face, the room holding its breath on a double |
| **Draw It** | A messy artist's desk | Everything drawn by hand and still wet, tools that roll and spill, guesses pinned on as notes, the best pictures hung in a gallery |
| **Survey Feud** | A loud Saturday-night show | Answers that flip with a bang, two families that jump and groan, a giant X that shakes the screen, a race against the clock in the last round |
| **Tidewater** | A life on the water | Menus kept in a tackle box and a wet logbook, a map that unrolls, a reel you feel, a catch that bursts out of the water, a home that fills up with what you have done |
| **Kithward** | A storybook lit by a lamp | Pages that light up as you open them, a journal the kith walk about in, battles where the menu is part of the stage; still pixel by pixel |
| **UPCYCLE** | A machine you are building | The interface *is* the machine: belts carry the numbers, buttons are levers, each act bolts a new part on, a crash rattles all of it |

**How it is done**
1. **Look first.** Every screen of every game as it is, side by side, with what is slow, crowded, confusing or dull written down.
2. **Three different directions** for each game as pictures of its two most important screens. The owner picks one before it is built.
3. **One game at a time, one commit or more each,** finished before the next one starts. Order: Jeopardy, LIAR, Headbands, Rock Paper Gamble, Blackjack, Draw It, Survey Feud, Tidewater, Kithward, UPCYCLE.
4. Tidewater and Kithward keep their art (`docs/tidewater/ART_STYLE.md`, `docs/kithward/ART_STYLE.md`); the way it is used is new.

**What must not break**
- The rules, the scores, online rooms, game files, the builder and every save.
- Phones, where most people join party games: big buttons, one thumb, and the big screen and the phone feel like one game.
- Text can be read from a sofa and by a screen reader; color is never the only sign; no more than three flashes a second.
- Speed: 60 pictures a second on a normal laptop, fewer moving parts on a slow one, and reduced motion respected. No game loads slower than today.

**Done when:** for each game, before and after pictures of every screen are beside each other on a computer and a phone; the motion audit finds nothing that stands still; a full round has been played on one screen, online and with a controller; its tests pass; and the owner has said yes to it.

## Order of commits

0. Zuno (basic): music loops (Z1), the moving backgrounds (Z3), the Welcome radio (Z7), the startup (Z2), the trophies (Z4), their names (Z5), and their looks and sounds (Z6)
1. Baseline numbers and the versioned play log
2. Skeleton and engine (1A, 1B)
3. Model layers and movement (1C, 1D), with normal maps, roughness, skin and rim light from Priority 7, because they belong to the same materials
4. Referees (1R)
5. Coaches and the creator, press conferences (2A, 2B)
6. Cutscenes and opponents (2C), draft and signings (3)
7. Broadcast packages (4), Next Gen Stats and game day (5)
8. The rest of the picture and one quality for everybody (7)
9. The 200 more things (6), about ten to a commit, full playthroughs in both leagues, release notes
10. **Last:** the other ten games, one at a time (8)

## Biggest risks

- **More joints cost time.** If the slow machine misses its target after step 2, cut simulated parts back toward 18 and keep the rest drawn only.
- **New physics changes the scores.** Re-tune before adding anything on top.
- **It is far more than a day.** Steps 1 to 4 are the update, and the long list in Priority 6 is a backlog for many; whatever is not finished moves on as it is, in this order, rather than being rushed.

## Carried over: not checked in this update

A real phone and a real controller; how sounds sound; the walk-on, the ducking sideline and the new catches watched in a full game; timeouts at the line in a full game; giving trophies with a real account.
