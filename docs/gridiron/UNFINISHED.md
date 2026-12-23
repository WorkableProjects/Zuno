# Gridiron GM: unfinished work

The ordered list of everything left is [FINISH.ALL.md](../Gridiron%20GM%203D%20Improvement%20Plan%20V2/FINISH.ALL.md).

Polish pass 2 (December 2026) ticked off what it finished. Left over from the wave merged in December 2026. "Unchecked" means nobody has looked at it yet, not that it is broken.

## Player moves and passing (3D plays)
- [x] Sacks: 5.8% of pass plays in the last sample (400 passes), from 1.6%. Just under the 6 to 8% target.
- [ ] Yards per pass attempt are 8.2 in the last sample (105 passes), target 6.5 to 8. Gains of 40 or more are down to 2 in 105 plays. Interceptions 3.2%, target 2 to 3%. Sacks 6.7%. Completions 55%, a little low.
- [x] Yards per carry: 4.41 on 170 runs, target 4.3 to 4.8.
- [x] Hurdles and QB slides now happen in samples with a real down, clock and score.
- [ ] Runners look for the sideline harder when the clock has to stop. Still not seen in a sample.
- [x] Commentary and play text mention the move that mattered.
- [x] The quarterback's moves, the text that names them and kicks have tests (gridiron-pocket.test.ts). Kick returns with moves are still unchecked.
- [x] The full gridiron tests and the build pass.
- [x] Fumbles on runs were 5 in 170; the odds of a hit knocking the ball out are nearly halved. Measure again.
- [ ] Look at every move in 3D. Seen as stick figures from the real recording: the throw, place kick, punt and slide.

## Bodies, sight and limbs
- [ ] The ground now pushes back on a body part that sinks in. The test limit is still 7.5 cm: measure and lower it to 5.
- [x] The ball now changes hands at the runner's belt, and the test has one flat limit of 1.15 yards.
- [x] A held ball is kept within a metre of a standing man's hips.
- [ ] After the whistle, men on their feet step off anyone lying under them. During a play they can still overlap.
- [ ] Unchecked: how often huge hits go limp, sight during full plays and kicks, getting up seen close, frame rate.

## Plays and playbook
- [x] Read option, speed option and RPOs are read live: the end, the pitch man, or the count in the box.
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
- [x] Both staffs adjust at halftime in simulated games too.

## Playoffs and Zuno Bowl
- [ ] On phones the coin toss camera stands further back. Playoff coin toss not viewed again at 390px.
- [x] After simulating to halftime, the scorebug says "3rd 15:00".
- [ ] Raised arms can show a small gap in the mesh. Only the crowd sprites were changed, not viewed. Player meshes not checked.
- [ ] Round intros and "champions crowned" look right at 390px and with reduced motion. Small: at 1280x720 the Wild Card title is tight to the top, and on phones the Skip button can touch the Zuno Bowl status line. Flat (no 3D) game ceremonies not viewed.
- [ ] Look again at the 8-team bracket and Championship header on phones after the last style fixes.
- [ ] The new styles and scenes are only lightly covered by the shell style tests (playoffs.css animation check, crown scene render; no round scene render).

- [x] Phones: `.gd` clips its overflow, so the closed drawer can no longer shift the game sideways.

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
- [x] Kickers plant and swing through the ball, punters drop it onto the foot.
- [x] The quick simulation takes 1.5 yards off kicks in wind, not 4.
- [x] College overtime: turns from the 25 with no clock, two-point tries from the second round, single plays from the third. In Rules, and in the College preset.
- [x] Custom rosters: God Mode, League can save the league as a file and load one back.

## Polish pass 2: built, and not fully looked at
- [ ] Walkouts and traditions for all 32 clubs: seen for New England, Buffalo, Detroit and Cincinnati. The other props are built from the same parts and not viewed one by one.
- [ ] The fourth-quarter tradition and the burst after a home touchdown have not been seen in a browser.
- [ ] Holiday boards: Christmas and Halloween viewed. Thanksgiving, St. Patrick's Day and the 4th of July only as scorebugs.
- [ ] The quick simulation prices a read option as its older play: it does not know about the reads, the pump fake or your orders to the quarterback.
- [ ] Scrambles are about 2% of pass plays (pro teams: 4 to 5%).
- [ ] Motion: receivers who cross the ball keep a route drawn for the side they came from.
