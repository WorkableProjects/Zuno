# Gridiron GM: everything left to finish

One list of what is still open, in the order to do it. "Check" means it is built but nobody has looked at it (or listened to it) yet, not that it is broken. Ticked items were finished in polish pass 2. The per-wave notes, with finished items ticked, are in [UNFINISHED.md](../gridiron/UNFINISHED.md).

## 1. Fix first: players will notice

- [x] **Kicking motion.** Kickers and punters run through the ball. They need a plant, a leg swing and a follow-through, with the ball leaving off the foot. Punters need a drop.
- [x] **Phones: the game can slide sideways.** The closed side drawer makes `.gd` 778 px wide. Try `overflow: clip` on `.gd`.
- [ ] **Phones: coin toss captains are partly off screen** at 390 px.
- [ ] **Phones: the Skip button can touch the Zuno Bowl status line.**
- [ ] **Raised arms can show a small gap in the mesh.**
- [ ] **Players on their feet overlap players on the ground.**
- [ ] The Wild Card title sits tight to the top at 1280x720.

## 2. Balance of 3D plays

Measure on 180 or more runs and 400 or more passes.

| Number | Last sample | Target |
|---|---|---|
| Yards per pass attempt | 8.1 | 6.5 to 8 |
| Catches of 40 yards or more | 10 of 239 | Fewer |
| Interceptions | 1.6% | 2 to 3% |
| Yards per carry | 3.96 (100 runs) | 4.3 to 4.8 |
| Sacks | 5.8% | 6 to 8% |
| Fumbles | 2 to 4 in 100 plays | Not looked into, seems high |

- [ ] Runners never step out of bounds to stop the clock.
- [x] The quick simulation takes 4 yards off kicks in wind. That was tuned for 18 to 30 mph; windy games are now 6 to 10.

## 3. Physics accuracy

- [ ] One tackle pushes a body part 7 cm into the ground. Fix it, then put the test limit back from 7.5 to 5 cm. The plan's final target is 3 cm.
- [ ] A receiver catching at arm's length can have the ball 1.2 yards from his hips for a few frames (one play in 500).

## 4. Features not built

- [x] RPO and option plays are decided when called. The quarterback should read the defense live.
- [x] Computer halftime adjustments only happen on watched game days, not in simulated games.
- [ ] Accepting or declining penalties: the engine decides. Drawing plays and optional player talks can't be handed to the computer.
- [x] College overtime in the rules.
- [x] Custom rosters: God Mode can load them, but there is no import screen.

## 5. Tests to write

- [x] Player moves, the text that names them, and the balance numbers above.
- [ ] Kick returns with moves.
- [ ] A round intro scene. Only the crown scene is covered.
- [ ] Skipping ahead while a snap is being worked out. Fixed and checked in a browser, with no automatic test.
- [ ] Field goals in a crosswind. Fixed and measured (48 of 48 good from 42 and 49 yards at 10 mph), with no automatic test.

## 6. Look and listen

- [ ] **Sound:** the recorded stadium (crowd, weather, hits, whistle, horn) was chosen by spectrogram and level, not by ear. Menu sounds too. Clips and sources are in [CREDITS.md](../../public/sounds/gridiron/CREDITS.md).
- [ ] **3D:** every player move, how often huge hits go limp, getting up seen close, where players look during full plays and kicks.
- [ ] **Sidelines:** turnover, injury, bad-call, late-game and rain reactions, reduced motion, and sidelines together with playoff ceremonies.
- [ ] **Playoffs:** 8-team bracket and Championship header on phones, and game ceremonies without 3D.
- [ ] **Playbook:** offense picker, trick tab, the new defense editor controls.
- [ ] **Automation:** most job mixes, halftime, challenges, late kickoffs, the draft room with computer picks.

## 7. Needs a real device or person

- [ ] Frame rate on a real graphics card, phone and tablet.
- [ ] Safari, Firefox and phones by hand.
- [ ] A physical controller, including Timeout, the play picker and menus.
- [ ] Keyboard-only play and a screen reader.
- [ ] One whole 3D game to the final whistle in a browser.
