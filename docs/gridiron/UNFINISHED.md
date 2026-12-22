# Gridiron GM: unfinished work

The ordered list of everything left is [FINISH.ALL.md](../Gridiron%20GM%203D%20Improvement%20Plan%20V2/FINISH.ALL.md).

Left over from the wave merged in December 2026. "Unchecked" means nobody has looked at it yet, not that it is broken.

## Player moves and passing (3D plays)
- [x] Sacks: 5.8% of pass plays in the last sample (400 passes), from 1.6%. Just under the 6 to 8% target.
- [ ] Yards per pass attempt are 8.1 in the last sample, target 6.5 to 8. Gains of 40 or more are still too common (10 of 239 catches). Interceptions are 1.6%, target 2 to 3%.
- [ ] Yards per carry were 3.96 in the last sample of 100 runs, target 4.3 to 4.8 (4.4 in the two samples before it). Weaker jukes and tighter zones came in between. Measure again on 180 or more.
- [x] Hurdles and QB slides now happen in samples with a real down, clock and score.
- [ ] Stepping out of bounds to stop the clock has still never come up in testing.
- [x] Commentary and play text mention the move that mattered.
- [ ] No tests for the moves, the move text or the balance. Kick returns with moves are unchecked.
- [ ] The full gridiron tests and the build have not been run since the balance changes.
- [ ] Fumbles look high (about 2 to 4 in 100 plays). Not looked into.
- [ ] Look at every move in 3D.

## Bodies, sight and limbs
- [ ] One tackle pushes a body part 7 cm into the ground. The test limit was raised from 5 to 7.5 cm to let it through. Fix it and put 5 cm back.
- [x] The ball now changes hands at the runner's belt, and the test has one flat limit of 1.15 yards.
- [ ] A receiver holding a catch at arm's length can have the ball 1.2 yards from his hips for a few frames (one play in 500).
- [ ] Standing players can overlap players on the ground.
- [ ] Unchecked: how often huge hits go limp, sight during full plays and kicks, getting up seen close, frame rate.

## Plays and playbook
- [ ] RPO and option plays are decided when called. The QB does not read the defense live.
- [x] The quick simulation prices new plays like the older play they resemble. They need their own tuning.
- [x] Custom copies of new defenses count as the basic call in the quick simulation, and the editor has no front, coverage, blitz or stunt controls.
- [ ] Unchecked in the real game: the offense picker, trick tab, desktop width, keyboard and controller.

- [x] Double Reverse, Reverse Flea Flicker and Halfback Pass work in 3D: every exchange connects and tosses are caught.
- [ ] Several trick plays are all or nothing: a loss or a touchdown, with little between (Double Reverse, Starburst, Reverse).
- [x] Every ability effect is read by the 3D plays, and a test keeps it that way.

## Flags
- [x] Fouls on watched plays are judged from contact, grips and timing (sim/rules/fouls.ts), not rolled. The lines were set from 941 snaps.
- [x] Fouls on punts, kickoffs and field goals, watched or not. Extra points and onside kicks are left alone.
- [ ] Kick catch interference is judged but never came up in 200 watched kicks: the coverage does not get there early enough.

## Automation
- [x] Computer halftime only keeps your current plan.
- [ ] Not automatable: accepting penalties (the engine decides), drawing plays, optional player talks.
- [x] Who calls the plays is a button in the game, not a job. Every coached game starts with you.
- [ ] Unchecked live: challenges, late kickoffs, the draft room with computer picks, phone size, controller.
- [ ] Computer halftime only runs on watched game days, not in simulated games. Its thresholds and the new defense editor controls have not been seen in a browser.

## Playoffs and Zuno Bowl
- [ ] On phones, the coin toss captains are partly off screen. Still true of the 3D coin toss at 390px (seen: only one player at the left edge). The flat board CSS was changed but not viewed.
- [x] After simulating to halftime, the scorebug says "3rd 15:00".
- [ ] Raised arms can show a small gap in the mesh. Only the crowd sprites were changed, not viewed. Player meshes not checked.
- [ ] Round intros and "champions crowned" look right at 390px and with reduced motion. Small: at 1280x720 the Wild Card title is tight to the top, and on phones the Skip button can touch the Zuno Bowl status line. Flat (no 3D) game ceremonies not viewed.
- [ ] Look again at the 8-team bracket and Championship header on phones after the last style fixes.
- [ ] The new styles and scenes are only lightly covered by the shell style tests (playoffs.css animation check, crown scene render; no round scene render).

- [ ] Phones: the closed side drawer (.gd-drawer) makes .gd 778px wide, so focusing or scrolling to something can shift the whole game sideways. Probably wants overflow: clip on .gd.

## Sidelines
- [ ] Unchecked on screen: turnover, injury, bad-call, late-game and rain reactions, and reduced motion.
- [ ] Check sidelines and playoff ceremonies together. They were built apart.

## Play page and home
- [ ] Unchecked: speed on real phones, keyboard and controller focus. The play page looks right at 390px.

## Timeouts
- [x] The Timeout, Skip and Next snap buttons keep clear of the Zuno button, and Timeout goes away on pregame, halftime, card and final screens.
- [ ] Timeout button not checked with a controller.

## Earlier work
- [ ] Nobody has listened to the new menu sounds. The stadium now uses recordings (public/sounds/gridiron/CREDITS.md), picked by spectrogram and measured for level, but not by ear.
- [ ] Kickers have no kicking motion: they run through the ball.
- [ ] The quick simulation still takes 4 yards off kicks in wind, tuned when windy games were 18 to 30 mph. They are now 6 to 10.
- [ ] College overtime is not in the rules.
- [ ] Custom rosters: the God Mode edit system can load them, but there is no import screen.
