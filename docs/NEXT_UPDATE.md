# Next update: Gridiron GM looks and moves like the real thing

The only active plan. Work top to bottom; the order is the priority. Everything is for both the Zuno league and NFL mode unless it says otherwise.

## Rules for the whole update

1. **One pull request per phase**, green and merged before the next starts. Each is playable on its own.
2. **Speed is a feature.** Before Phase 1, record frames per second and frame time for a snap, a pile, a replay and a wide crowd shot, on a fast machine and on a slow one (no graphics card, or 4x slowed CPU). No phase may end slower than that baseline on the slow one.
3. **The simulation stays fair and repeatable.** The same seed gives the same play. Season-average tests (completion %, yards a carry, sacks, flags, injuries, field goals) are re-tuned in the same pull request that moves them.
4. **Old saves keep working.** New fields are optional and get a default on load.
5. **Look at it.** Every visual item is finished only with before and after pictures from the same camera, day and night, clear and snow, and a short film checked frame by frame. Dev pages: `src/games/gridiron/broadcast/dev/index.html` (`?life=1`, `?show=`, `?game=`) and `gridiron-lab.html`.
6. **Reduced motion, a controller, a phone and all six Zuno themes** are checked in every phase.
7. No made-up claims in release notes: what was not tried is listed as not tried.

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

---

## Priority 6. Twenty more things

1. Handshake line and jersey swaps after the game
2. Locker-room speech, in your words
3. Chain gang with a real measurement
4. Sideline tablet: look at the last drive
5. Player tunnel arrivals in their own clothes
6. Footprints, divots and torn turf that stay all game
7. Breath in the cold, steam off helmets
8. Towels, water bottles and benches that get used
9. Mascots and cheer teams that react
10. Hall of Fame with a ceremony
11. Retired numbers on the stadium wall
12. Record chase tracker with a stoppage when it falls
13. Rivalry history page
14. Fantasy-style weekly awards
15. Photo mode
16. Save any play as a short clip
17. Better loading: no blank moments, ever
18. Commentary with twice the lines and no repeat within a game
19. Colorblind-safe team and route colors
20. A first-hour guide for people new to football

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
- Never ask a machine for a full-size picture before a small one has been timed. That locked up a browser in this update (`ZunoField.tsx` shows the fix).

**Done when:** the setting is gone; the slow machine holds 30 pictures a second and a normal laptop 60; and side-by-side pictures with today's version are clearly better in all four kinds of weather.

---

## Order of pull requests

1. Baseline numbers and the versioned play log
2. Skeleton and engine (1A, 1B)
3. Model layers and movement (1C, 1D), with normal maps, roughness, skin and rim light from Priority 7, because they belong to the same materials
4. Referees (1R)
5. Coaches and the creator, press conferences (2A, 2B)
6. Cutscenes and opponents (2C), draft and signings (3)
7. Broadcast packages (4), Next Gen Stats and game day (5)
8. The rest of the picture and one quality for everybody (7)
9. The twenty (6), full playthroughs in both leagues, release notes

## Biggest risks

- **More joints cost time.** If the slow machine misses its target after step 2, cut simulated parts back toward 18 and keep the rest drawn only.
- **New physics changes the scores.** Re-tune before adding anything on top.
- **It is more than a day.** Steps 1 to 4 are the update; whatever is not finished moves on as it is, in this order, rather than being rushed.

## Carried over: not checked in this update

A real phone and a real controller; how sounds sound; the walk-on, the ducking sideline and the new catches watched in a full game; timeouts at the line in a full game; giving trophies with a real account.
