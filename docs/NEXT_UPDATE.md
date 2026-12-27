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

**Asked for on the way: more from around the league during a game.** Pop-ups between plays, never over one, and never the same two in a row:
- Scores of the games going on now, with who has the ball and how long is left
- Standings of either club's division and the playoff picture as it would be if everything ended now
- League leaders, and where the men on this field stand among them
- Streaks, records in reach, injuries and big plays elsewhere, next week's opponent
- All of it true to the career that is being played, and one switch to see less of it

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
- **Passing with the controller, rebuilt.** A meter with a gold band for a lob, a touch pass and a bullet. Let go in the gold and an open man has it. The receiver runs his route until you take him over on purpose.
- **Kickers and punters have no distance limit.** How far it goes is his power, and nothing else.
- **Xbox controllers** play it too, with their own buttons on screen, and the front of the game says so.
- **Sounds of the game.** The quarterback's cadence ("hut!"), linemen and linebackers calling things out, coaches screaming from the sideline, grunts and pads, and more of it the closer the camera is.
- **It has to feel like Madden with the best physics there is,** when you hold the controller and when you coach. This is what the skeleton, the layers and the movement are judged by:
  - *Playing:* he answers the stick at once (seen within a tenth of a second), but with weight: a plant before a cut, a lean into a turn, a few steps to stop. Hits, stiff-arms and spins are felt in the hands, the picture and the sound.
  - *Coaching:* pick a play, see the huddle break, watch something that looks like a real game. No waiting on anything that is not football.
  - *Looking:* bodies, cloth, faces and movement that hold up in a close replay.

---

## Priority 6. Taken out

The list of 200 more things is off this update, at the owner's word. Its place went to Road to Glory (Priority 9).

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

**A huge one, second to last.** Gridiron GM went from an old franchise menu to a system of its own: its own screens, look, sound and motion. Now the other ten get the same jump. Not new colors on the old layout: each interface is thought out again from the first screen to the last.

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

## Priority 9. Road to Glory

**After everything else,** because it is made of what comes before it: signing day, draft night, press conferences, the broadcast packages, the coaches, the new bodies. You are one man, from your last year of high school to the Hall of Fame.

**Quarterback only, for now.** It is the one position the game already plays well by hand, and one done fully beats eight done halfway. Everything below that names other positions (drills, trees, gear, talks) is written for the quarterback first. The life file has room for the rest, and they come later, one at a time.

### 9.0A The other 21 men are never worse because of you

A tester's worry, and a rule of this mode: **being locked to one player must not make anybody else stupid.** It is coach mode with one man in your hands, not a different game.

- **One mind for every mode.** Coach mode, control mode in a franchise and Road to Glory run the same blocking, routes, coverage, pursuit and play calling, with the same ratings. No "player locked" switch that makes teammates or opponents simpler, no hidden help and no hidden handicap. The only thing taken over is your own man, and only while you are steering him.
- **Your side plays for itself.** Linemen pass rushers on to each other and pick up the blitz, backs check the protection before they go out, receivers sit down in a zone, come back when you are in trouble, and turn into blockers when you run.
- **They answer to you like people.** An open man shows his hands; one who ran the wrong route says so. They follow your checks and hot routes at the line, as well as they know the plan (9.10) and trust you.
- **Your coach calls a real game.** The same play caller the other clubs have: score, clock, down, wind and snow, what is working, and what you do well. As trust grows you get two plays to pick from, then audibles, then a script of your own. He takes the points when he should, and he can be wrong for a reason you can read, never by chance.
- **Your defense and special teams play the same way** while you are on the bench, whether you watch or skip. Skipping changes nothing about how good they are.
- **Opponents do not cheat.** They learn from your habits on film as they do in coach mode, and they never read your stick or your buttons.
- **When a teammate fails it is his rating, his tiredness or the man across from him,** and the replay can say which.

**Held by a test:** the same 2,000 games in coach mode and player locked, with the computer holding the stick, come out the same: sacks, time to throw, how often receivers are open, yards a run, points on both sides, right down to blown blocks and coverage busts. A gap bigger than chance stops the release. A second run with a person's recorded throws checks that only the quarterback's own numbers move.

### 9.0 What it learns from others

- College Football 27: five high school games of four preset "moments" each, a Tape Score that brings offers, a weekly agenda, coach trust, a draft projection on a graph, caps that awards can break.
- Madden 27 Superstar: what you did in college sets your draft position. Five kinds of skill (core, mental, physical, specialty, X-factor), trees that branch, a circle of people around you whose trust opens doors, caps that only great feats break.
- Madden 21 Face of the Franchise had the road this mode wants (high school, college, combine, draft, pros), and reviewers said why it failed: **the games did not change the story, one or two choices mattered, college was rushed, and you could be benched after a dominant game because the script said so.**
- NCAA 14 and before: real high school games, one after another.
- The loudest complaint about moments: a checklist instead of football. Run 50 yards on the first try and you score but fail the task.
- Real teams make 80 to 85% of a man's grade during the season, and rarely move him a whole round for a workout.

**So, four rules for all of it:**
1. Every game is a whole game, and nothing is ever failed for doing too well.
2. No script overrules a result. Every story beat is picked from what really happened.
3. One man, one save, one body and one memory from the first day to the last. Nothing is reset between chapters.
4. Every number that changes says why, in one line you can tap.

### 9.1 The road, and how one part leads into the next

| Chapter | Length | You arrive with | You leave with |
|---|---|---|---|
| Creation | 5 minutes | Nothing | A man, a town, a school |
| High school, senior year | 4 games, a 5th for the title | Your body and potential | Stars, tape, offers |
| Signing day | 1 scene | 3 to 12 offers | A school, a role, promises made to you |
| College, junior year | 12 games and what follows | Your place on the depth chart | A name, a first stock report |
| College, senior year | 12 games and what follows | A job to keep | Awards, a body of work |
| The road to the draft | 5 stops | A range ("2nd to 4th round") | A narrower range, clubs that like you |
| Draft night and signing | 1 evening | Your table, your people | A club, a contract, a number |
| Rookie summer | Camp, 3 preseason games | A place to win | A role for week 1 |
| The pros | As long as you last | Everything above | A legacy |

**What carries over, always:** ratings, abilities and traits; injuries and the wear on your body; every stat, with a line for each year; relationships (the high school coach still writes, a college teammate can be your opponent); promises, kept or broken; your gear, celebrations, hut and number; your reputation; your clips.

**What makes it feel like one life instead of six modes**
- **A bridge between chapters, about a minute, made of your own plays.** Leaving high school: your best throws, the bus, the coach's hand on your shoulder, your school's colors fading into the next one's. No bridge shows anything you did not do.
- **The same screen everywhere:** Home, This week, You, People, Stock, Season. Only the paint, the badge and the names change, so there is nothing to learn again.
- **The step up is felt in the football.** Windows close sooner, rushers arrive sooner, the crowd is louder. Your ratings stay what they are; the men around you are better. A 78 owns a high school field, is a good college starter and a pro backup.
- **People follow you.** One rival comes up again in each chapter. A teammate from high school is drafted the same night, or is not.
- **No dead ends.** No offers: a small school takes you as a walk-on. Not drafted: undrafted free agent, then practice squad, then another way in. Hurt in your senior year: a medical range, and a longer spring. Cut: other clubs call.
- **Go in anywhere:** start at high school, at college or on draft night. The years you skip are simulated by the same rules and shown in one page.
- You can leave a chapter by simulating it, never by being thrown out of it.

### 9.2 High school

- Make your school: name, town, mascot, logo (made here or your own picture) and uniforms, with the studio the clubs have. Or let it roll one.
- Make your man: quarterback (other positions later), what kind of one, body, face, gait, throwing style. His potential is a fixed amount to spread, so nobody is good at everything.
- **Where you come from:** one of six beginnings (the coach's kid, the late bloomer, the quarterback who moved in, two sports, the small town, the famous name). Each gives something and costs something, and people bring it up for years.
- **Four normal games** with a rival and a homecoming. Win enough (3-1, or 2-2 with the better points) and you go **straight to the championship game.**
- It looks like high school: smaller grounds, a track around some, bands, a plain scoreboard, wide hash marks, 12-minute quarters (yours to shorten), one foot in bounds.
- Stars from one to five, and a tape that grows with every play. Schools watch it, and offers come in during the season.

### 9.3 Signing day

- The scene from Priority 3: three hats on the table, family beside you, the cameras.
- Offers differ in real ways: your place on the depth chart, how they play, the coach, how good they are, how far from home, how many pros they made, what they pay.
- Coaches **promise** things ("you start by October", "we will throw it 35 times"). The game writes them down. A broken one costs that coach your trust, and lets you leave.

### 9.4 College

- **About 100 made-up schools** in the shape of the real top division: conferences, regions, rivalries, big names and small ones. No real school's name, mark, mascot or song.
- Two seasons with a schedule, a **Top 25** that moves every week, conference championships, a playoff (12 or 24 teams, a setting), a national championship and bowls for the rest.
- You win your job and can lose it: practice, game grades and the coach's trust decide, and the screen shows how close the man behind you is.
- One transfer window, between the two seasons, if you want out.
- Awards, a trophy for the best player in the land, records with your name on them.

### 9.5 The road to the draft

After the last game, five stops. **Together they can move you by about half a round; the two seasons moved you the rest.** You can train for each one or let it go by.

1. **All-star week.** Three practices and a game against the best of your class, with pro coaches. One on ones count more than the score.
2. **The combine.** You really do it: the forty (start, drive, lean), bench, vertical, broad jump, three-cone, shuttle and the drills of your position. Timing and rhythm decide how much of your real rating shows, within a small band. Nobody turns into someone else in Indianapolis.
3. **The interviews.** Fifteen minutes with each club that asks. They draw up a play **you really ran** and ask what you saw. They ask about the loss, the injury, the thing you told the press.
4. **Pro day,** at your own school with your own receivers. A second try at whatever went wrong.
5. **Visits.** Up to a handful of clubs fly you in. You see the building, the coach, who plays your position now. Not every club that visits you likes you, and one that does may never call.

**Your stock with the pros** runs all through college and these stops:
- **Every pro club rates you and changes its mind after each game,** all on one screen: the made-up clubs in the Zuno league, the NFL's if you chose the NFL.
- A range and an arrow, never a certain number: "late 1st to mid 2nd, going up". Clubs want different things, know you to a different degree, and some are wrong. The range narrows and never closes.
- A graph with the games that moved it. Tap one to see why.

### 9.6 Draft night, signing, rookie summer

- The draft from Priority 3, from your own table. The phone rings when it rings. You may fall, and you may be taken by a club that never showed its hand.
- Then the signing scene: your agent, the coach, your number (if a veteran has it, you can ask, and he has a price), the first press conference.
- Rookie camp, training camp and three preseason games. You are given a **role**, not a promise: starter, rotation, special teams, practice squad.

### 9.7 The pros

- Your career goes on in the league as it is: contract, depth chart, injuries, press, trades, awards, the Hall of Fame.
- **Your word grows with your standing:** first your own touches, then a say in the plays, then in who is signed. A rookie who asks for a trade is laughed at. A three-time champion is not.
- Second contract, tag, free agency with visits, a trade demand, a holdout. All through your agent, and he can be good or bad at it.
- The body: wear adds up, rehab is a choice between soon and right, and the years take speed first and the mind last.
- When to stop is yours. Then the ceremony, the number in the rafters, the Hall of Fame vote with its reasons, and if you like, a coach's job with the same face and the same name.

### 9.8 Impact before stats

**The heart of the mode.** 320 yards in a game that was over at halftime are worth less than one drive that won it. The best were the best because of what they saw, what they chose and what they did when it counted.

**Every play you are in gets an Impact score,** from the film and the numbers the game already has:
- **What it did to the chance of winning** (the win probability the broadcast uses), so a third down in the fourth quarter weighs more than a long run at 35-3.
- **What you decided, not only what came of it.** The right read that was dropped counts for you. The wrong read that was caught anyway counts a little against you. Taking the sack in field goal range costs; throwing it away does not.
- **What you did without the ball:** the block that opened it, the route that took the safety with it, the coverage nobody threw at, the rush that made him throw early.
- **What was asked of you:** the assignment on that play, against the men who were really there.

At the end of each game: one grade, the five plays that made it, and a sentence for each. **Stats are the smaller part: about 30% stats, 70% impact.** They still win awards, bring sponsors and move the fans, as they do in life.

**Situations are a thing you get better at.** Seven of them, each with its own rating, earned only by being in them: third down, the red zone, two minutes, behind by a score, under pressure, on the road, the big game. Real studies say that "clutch" jumps around from year to year, so nothing here is a magic boost: what grows is how much of your ability is left when it is loud. A calm man plays to his rating; a nervous one plays below it.

### 9.9 Getting better

**Three kinds of points, each from its own place**

| Points | From | Spent on |
|---|---|---|
| Skill | Impact in games, practice | Ratings |
| Mind | Film study, right decisions, situations | Awareness, reads, composure, what you are shown before the snap |
| Body | Training, sleep, rest, rehab | Strength, speed, stamina, how much wear you can take |

- A rating costs more the higher it is and the less it fits his body. A 330 lb man can buy speed; it is not cheap.
- **High school and college come in jumps and are not promised:** he may grow over a summer, or have a year that goes nowhere.
- **The pros are certain.** The screen says what the next point costs, what it gives in the game ("throws of 20 yards miss by 4 inches less") and when age begins to take it back. Nothing is rolled in secret.

**Over 99**
- **99 is not the end.** 99 is as good as anybody in the league. Above it is where nobody has been.
- The road past 99 is opened, not bought: each rating has a **gate** at 99, 105, 110, 120 and so on, and each gate opens for one thing done in a real game that fits it. Accuracy: a perfect two-minute drive to win. Speed: run away from a man who is faster on paper. Hit power: end a drive in a playoff game. Titles, awards and records open a gate of your choice.
- **There is no top.** Every step costs more than the one before, so 103 is a great career, 110 is a legend, and 125 is somebody's life work.
- It really works on the field: a 112 arm throws farther and faster than a 99 (the physics takes any number already). What 99 did not solve, 110 does not either: the coverage can still be right.
- Age takes back what is above 99 first. Mind ratings hold longest, so an old quarterback can still be the best one.
- It shows: the number changes color, the broadcast says so, clubs plan for him, and he sees more double teams.
- Made only here. A franchise with old saves stays exactly as it is.

**Abilities**
- Built on the ones the game has (traits, abilities, takeovers), not beside them.
- **A tree for each position with three branches that change how you play,** for example a quarterback: *Surgeon* (short, on time), *Gunslinger* (deep, off platform), *General* (the line, checks, the clock).
- **An ability is found before it is bought.** Throw on the run and win with it, and "On the move" appears. You cannot buy a habit you do not have.
- Three levels each. The third needs its feat in a game that counts.
- Two traits at first, room for more with standing, up to six abilities and one signature. The signature is named after you: you choose the name, the look and what sets it off, from what you are really good at.
- Weak sides come too, from what you do: hold the ball too long too often and you get a habit to break.

### 9.10 The week

**A week has 10 hours to give, and takes one to two minutes.** Practice and meetings are already in it. The rest is yours, and nothing you leave out is punished by surprise: what each choice gives and costs is on the button. "Do what I did last week" is one press, and it can all be left to the game.

**People you can see.** Each has a mood, a memory and something he wants. Talks are short (one thing they say, three or four things you can answer), in the scenes from Priority 2 and 3, and come from what happened.

| Who | What it is about | What it changes |
|---|---|---|
| **Coach** | Your role, the plan, a mistake, a promise | Snaps, plays called for you, trust |
| **Position coach** | One thing to work on | Which rating grows faster |
| **Coordinator** | Plays you like and hate | Your own page in the playbook |
| **Agent** | Contract, sponsors, a trade, your name | Offers, money, what clubs hear |
| **Teammates** | Dinner, extra throws, an argument | Chemistry: timing with him, blocks held longer |
| **The rival for your job** | Respect or war | The locker room, how hard he pushes you |
| **Sponsors** (from college on) | A shoot, a shirt, a promise to smile | Money, fans, gear; costs hours, and some want things |
| **Press** | Interviews and the podium (Priority 2B) | Fans, clubs, next week's opponent |
| **Family and friends** | Home, a birthday, a loan | Composure, energy; the oldest friend is not always the best one |
| **Trainer and doctor** | Pain, rest, "can you go?" | Wear, injury risk, how honest your body is with you |
| **Teachers** (school) | A test, a tutor, a deadline | Whether you may play |
| **Community** | A hospital, your old school, a camp | Your name, awards for it |

**Training, short and played by hand:** throwing on the move, timing routes with one receiver, footwork ladders, tackling form, hand fighting, ball security, film (you are shown a look and say what is coming), and the weight room as a rhythm. Each is 20 to 40 seconds, has its own best mark, and can be simulated at your usual level.

**Film study shows in the game:** study this week's opponent and one of his habits is marked before the snap on Sunday.

**A week looks different everywhere**
- School: class, practice, a Friday game, a bus, a job at the garage.
- College: class, tutoring, sponsors small and big, visits from scouts, Saturday.
- The road to the draft: a trainer you hire, travel, interviews.
- The pros: Monday film, Wednesday plan, Friday rest, Sunday. A night game or a short week takes hours away.

**Three things that can happen each week, never more,** drawn from your own life: a teammate in trouble, a video of you, a sponsor who wants you on the day before a game, an old coach who is ill. They come back later, and the game remembers how.

**Money** has a part of its own, next.

### 9.10B Money, gear and a life of your own

**The point of the whole mode: you are not steering a career, you are living one.** What you earn, where you sleep, what you drive and who calls you is different at 16, at 20 and at 27, and you can see it. **All of it is game money. Nothing here can ever be bought with real money.**

**Every program has a prestige level, and it decides what you are given.** One to five stars, for high schools, colleges and pro clubs alike.

| Stars | High school | College | Pro club |
|---|---|---|---|
| 1 | Shared helmets, last year's jerseys, a gravel lot | Bus trips, one weight room for every sport | Old building, few extras, but you play at once |
| 3 | Own gear, one pair of cleats a season | A proper locker, new cleats and gloves each month | Everything you need, a good training staff |
| 5 | A stadium, a film room, gear with your number on it | Charter flights, a players' lounge, a wall of shoes to choose from | The best of everything, on your seat before you ask |

- **It moves.** A title brings money and a star closer; a playoff run, a sold-out season and players in the pros help; losing seasons, scandals and coaches leaving cost. A poor school you carry to a title is richer when you leave it, and you see the new building.
- **Free gear comes from there:** a drop at the start of the season and after big wins, more and better the higher the stars. The equipment manager is a person with a mood: be good to him and there is a second pair.
- **It pulls both ways when you choose.** Five stars give more and make you wait behind better men. One star gives little and hands you the ball.
- Money of the club is not yours: a rich club gives gear and care, your contract gives cash.

**Where your own money comes from**

| Stage | Income | Out of it |
|---|---|---|
| **High school** | A job (the garage, mowing, a camp), allowance, birthdays. Tens of dollars, and every one counts | Lunch, gas, helping at home if you choose to |
| **College** | **Sponsors begin here:** the pizza place and the car dealer first, then a regional name, then a national one. A share from the school if it is rich enough | Rent, food, a tutor, tax set aside or not |
| **Road to the draft** | An advance from your agent, card signings | Trainer, travel, a suit. It is a loan until you are picked |
| **The pros** | Signing bonus, weekly pay by your real contract, incentives, sponsors | Tax, agent, house, staff, family |

Pay is on the screen as a pay slip, with what was taken off and why. **A bigger contract is a bigger life.** You can save, lend, give, put it into something safe, or listen to a cousin with a restaurant. You can run low; you can never lose the career by it: the club finds you a room and the agent a plan.

**Sponsors are people, starting in college**
- They come because of what happened: a play everybody saw, a rivalry won, a good interview, your city. Each has a name, somebody who calls you, and an opinion of you.
- **You talk before you sign:** ask for more, ask for fewer hours, ask for gear or a car instead of cash, say no kindly, or play two against each other. Your agent advises, and is not always right.
- What a deal asks: shoots, posts, showing up, wearing it. A cleat deal means that cleat in games. **Missing a shoot or a scandal costs it.** Two that hate each other cannot both be on your shirt.
- **From a flyer to a signature line:** local ad, regional spot, national film you act in, a shoe with your name you design in the locker. Rookies see it on other players and kids in the stands wear it.
- All makers are invented.

**What you can buy, and what it does**

| | Examples, from cheap to dear | What it gives |
|---|---|---|
| **Equipment** | Cleats by surface (dry, wet, frozen), gloves by weather, a better fitted helmet, a custom rib guard, visor | A little grip, catching in the wet, comfort late in games, softer hits. It wears out |
| **Body** | Foam roller, ice bath, massage chair, own trainer, own cook | Energy back faster, wear down, fewer small injuries |
| **Head** | Tablet for film, a study room, a coach for the mind | One more tendency marked, composure |
| **Phone and tech** | Cracked phone, a new one, a computer, a camera, a console | Which people can reach you, more fans per post, a calm evening with teammates |
| **Getting around** | Bike, your uncle's truck, a used car, the first new one, something silly | Hours back each week |
| **A place** | Your room at home, dorm, shared flat, house, a house for your mother, a second home by a lake | Sleep, home gym, room for the line to come over |
| **Fun** | Fishing boat, golf clubs, a dog, a pool table, a trip in the off-season | Mood, and mood is composure |
| **Style** | Suits for the walk in, a watch, chains, art | Fans and sponsors, and nothing at all on the field |
| **Giving** | Gloves for your old team, a scholarship, a field in your town | Your name, a school that gains a star, people who remember |

- **Boosts are real, small and capped.** Everything together is worth about 3 points on the ratings it touches, never moves a gate past 99 (9.9), and what you do on the field stays far bigger. The button says what it does before you pay.
- The same kind does not add up: two cars save no more time than one.
- Things have a cost beyond the price: upkeep, hours, a teammate who thinks you have changed, a coach who saw the boat on a Friday.
- **You see it.** The house is your home screen and you walk it; the car is in the lot on Sunday; the phone in your hand is the one you bought; the dog is at the door after a loss.

**In their shoes: what a day is at each stage**
- **High school:** you wake in your own room with posters you chose. Class, a bell, a hallway where people talk about Friday, the bus, pads that smell. Your mother in row six. Homework counts. The first letter from a college is on the kitchen table, and the family reads it together.
- **College:** a dorm and a roommate who is a real teammate, a class you may fail, a campus that knows you more each week, your first deal and what to do with it, home for the holidays, the choice to stay or go.
- **The pros:** the drive to the building, a locker between two men, one old and kind, one who wants your job. Cameras. Tuesday off, and whether it is. Friends who ask for money. A city that eats breakfast reading about you. A trade call while you are cooking.
- **Your phone is the way in to all of it** and works like one: messages, calls that ring when they ring, a feed about the real game you just played, the bank, the shop, the calendar, your highlights, the map. In high school it has three people in it.
- **Days that only come once:** first varsity start, prom or film, signing day with your family at the table, moving out, first pay, buying your mother something, draft day, the first game against your old roommate, a jersey you see on a child, the last time you take the tape off.

### 9.11 Your look, all of it

Built on the layers of Priority 1 and the locker the game has. **Everything is seen in 3D while you choose, in every light, and in the game exactly as it was there.**

- **Helmet:** eight shells of different shape and age (no real maker's names), finish (gloss, matte, satin, metal, chrome, carbon, pearl), side bumps and vents, scratches that stay or are polished off, a personal decal under the flap, merit stickers in school and college.
- **Facemask:** twenty or more by position, thickness, finish and color, plus one you bend yourself from bars.
- **Visor:** clear to black in twelve tints, mirror and fade, how much it reflects, stickers on the corners.
- **Chin strap, mouthpiece** (fifteen, with your own words on it), **eye black** (drawn by hand if you like).
- **Hair and face:** the creator from Priority 2: braids and locs that move, beards that grow over a season, grills, contact lenses, scars that come from real injuries. Tattoos placed one by one: arms, neck, legs, hands.
- **Pads and jersey:** shoulder pad size, collar, back plate, rib guard, how tight it fits, sleeves long, short or rolled, tucked or not, name on the back (accents, "Jr.", numerals).
- **Arms:** sleeves per arm in any pattern, length and two colors, biceps and forearm bands, tape by the finger, elbow pads and braces, wrist cards, cast after an injury.
- **Hands:** gloves per hand, cuff, palm print that shows when you hold them up, no gloves in the cold if you dare.
- **Legs:** sock height per leg, tights, knee and thigh pads, braces, spats, **cleats made from sole to laces** with your own colors and a message on game day for a cause.
- **Extras:** towel in five places with your own words, hand warmer, undershirt hood for the snow, a play card, a rubber band because your grandfather wore one.
- **Outfits:** save up to twelve and give them a day: home, road, cold, rain, big games, warm-up, and what you wear to walk in. Suit, hoodie or your high school jacket.
- **How you move:** stance, gait, throwing style, celebrations (three, by when they happen), how you leave the tunnel, how you carry the ball.
- **What you are allowed:** each level has its rules (school color masks in high school, no dark visor without a doctor's note). They can be switched off. Some pieces are earned, never sold, and none makes you better.

### 9.12 Broadcast

- High school and college games get packages of their own with everything the pros have, and championship versions.
- **Ranking and record beside every name:** #1, 11-1 (or 9-1-1), in the scorebug, the opening, the scores from elsewhere and the final.
- Around the country: scores, upsets, rankings, the race for the big award.
- They talk about **you** with what is true: your school, your last meeting with this corner, the coach who did not recruit you, sitting in the stands.

### 9.13 Your own "hut"

- A quarterback can record his cadence: "set", "hut" and "hut, hut", up to two seconds each. Hear it, do it again or throw it away, and it is what the line hears before every snap of his.
- Asked for once, with the reason, and only when he presses record. **It stays on this device:** never sent, never in an exported career unless he ticks a box.
- Works in Chrome, Firefox and Safari; without a microphone the recorded voices are used. He can record it again when his voice has changed.

### 9.14 How it is built, in this order

Each part is finished and playable before the next one starts.
0. **The test in 9.0A,** before anything else: coach mode against player locked. Whatever it finds is repaired in the shared code, so franchise gets better too.
1. **The life file:** one save format for man, people, promises, years and clips, with its own version and slot. Franchise saves are never touched.
2. **Impact** (9.8) worked out from the play log, tuned on 2,000 simulated games until the best players by impact are the ones who win.
3. **Growth** (9.9): points, gates past 99, trees. Forty simulated careers for each kind of quarterback: no best way that everybody would take, no dead ends.
4. **High school,** from creation to signing day. This alone is a game.
5. **The week** (9.10) with coach, agent, teammates and training, then the rest of the people. Then money, prestige, the phone, sponsors and the shop (9.10B).
6. **College:** schools, rankings, playoff, stock with the pros.
7. **The road to the draft,** draft night, rookie summer.
8. **The pros,** the end of a career, the Hall of Fame.
9. **The look** (9.11). The locker grows with each part; this finishes it.
10. The bridges, the broadcast, the hut, and whole lives played from end to end.

**Done when**
- A whole life can be played from the first high school game to retirement without a dead end, and simulated from any point.
- In simulated careers, a man with great stats in lost causes grows less than one with ordinary stats who wins games, and the end-of-game page says why.
- A rating can pass 99 in a real career, by about year four of the pros for a great one, and the difference is measured on the field.
- Every pro club's opinion moves after every game for a reason that can be read.
- A week takes under two minutes, and no two weeks in a season offer the same three things.
- No scene shows or says something that did not happen.
- No real school's or maker's name or mark is anywhere; an old franchise save is untouched.
- Winning a title raises a program's stars and what it gives you, and everything money can buy adds no more than the cap in 9.10B, held by a test.
- A stranger shown three minutes of high school, college and the pros can tell which is which with the scoreboard covered.
- The other 21 men play exactly as well as in coach mode, by the test in 9.0A, and a tester who knows football has watched a full game and agrees.
- It has been played through once with each kind of quarterback.

**Sources:** [Road to Glory deep dive, EA](https://www.ea.com/games/ea-sports-college-football/college-football-27/news/college-football-27-road-to-glory), [Superstar deep dive, EA](https://www.ea.com/en/games/madden-nfl/madden-nfl-27/news/madden-27-superstar-mode), [review: moments instead of games](https://tech.yahoo.com/gaming/articles/ea-college-football-27-road-153317597.html), [complaints gathered](https://www.iggm.com/news/college-football-27-dynasty-recruiting-system-road-to-glory-issues), [asking for full high school games, EA Forums](https://forums.ea.com/discussions/college-football-27-discussion-en/add-fulll-high-school-to-rtg/13542047), [how skill points worked in Madden 24](https://www.madden-school.com/how-progression-xp-and-skill-points-work-in-madden-24-franchise-mode/), [how clubs build a draft board, ESPN](https://www.espn.com/nfl/story/_/id/31209852/nfl-draft-board-building-101-secretive-yearlong-grind), [how the playoff works, NCAA](https://www.ncaa.com/news/football/article/2026-08-11/how-college-football-playoff-works-schedule-selections-rankings-byes-and-more), [rules by level](https://www.wissports.net/news_article/show/691986-behind-the-stripes-rules-differences-between-high-school-football-and-college-nfl), [recording in the browser, WebKit](https://webkit.org/blog/11353/mediarecorder-api/), [Superstar guide, EA Help](https://help.ea.com/en/articles/madden-nfl/how-superstar-works/), [Superstar in Madden 27, ClutchPoints](https://clutchpoints.com/gaming/madden-27-superstar-features), [Face of the Franchise in Madden 21: the good, the bad, the ugly](https://www.operationsports.com/madden-21-face-of-the-franchise-review-the-good-the-bad-and-the-ugly/), [Madden 21 review, GameSpot](https://gamespot.com/amp-reviews/madden-21-review-feels-more-like-an-update/1900-6417550), [Brady and weighted value, FiveThirtyEight](https://fivethirtyeight.com/features/tom-bradys-statistical-place-in-the-pantheon-of-nfl-qbs/), [what "clutch" means and that it does not last, Bleacher Report](https://bleacherreport.com/articles/1594313-what-really-defines-a-clutch-nfl-player), [win probability and quarterbacks, Football Perspective](http://www.footballperspective.com/quarterbacks-win-probability-added-and-the-super-bowl-part-1/), [the road to the draft, dates](https://www.atlantafalcons.com/news/important-2026-nfl-offseason-dates-combine-draft-free-agency).

---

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
9. Full playthroughs in both leagues, release notes
10. The other ten games, one at a time (8)
11. **Last:** Road to Glory (9), in the ten parts of 9.14, which needs the signing days, draft night, press conferences and packages of steps 5 to 7

## Biggest risks

- **More joints cost time.** If the slow machine misses its target after step 2, cut simulated parts back toward 18 and keep the rest drawn only.
- **New physics changes the scores.** Re-tune before adding anything on top.
- **It is far more than a day.** Steps 1 to 4 are the update; whatever is not finished moves on as it is, in this order, rather than being rushed.

## Carried over: not checked in this update

A real phone and a real controller; how sounds sound; the walk-on, the ducking sideline and the new catches watched in a full game; timeouts at the line in a full game; giving trophies with a real account.
