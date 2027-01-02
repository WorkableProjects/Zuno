# Zuno: how we build it

Zuno is a browser game console (React, TypeScript, Vite, three.js, Jolt physics). The largest game is **Gridiron GM** in
`src/games/gridiron`. These are the rules the owner has set, collected from pull requests 73 to 77, and how things are built today.
When a rule here and an old document disagree, this file wins. When the owner says something new, that wins, and this file is updated.

## 1. Working rules

- **Do not use subagents** unless the owner asks for one.
- **Finish the implementation first, test last, and let CI do the testing.** Locally: `npx tsc --noEmit`, and at most the few tests that
  cover what changed. The full suite, the build and five browser runs are CI's job (`.github/workflows/test.yml`).
- **Never merge without the owner's OK.** Pull requests start as drafts. "Merge once CI is green" is an OK for that pull request only.
  After a merge, watch "Deploy to GitHub Pages" on `main` and check the live site.
- **Never weaken, skip or delete a test to get green.** If a request changes a rule on purpose, state the new rule in the test and say so.
- A failure in CI is real until it is explained. "Flaky" and "slow machine" are not explanations.
- **Say what was not tested.** No made-up claims in release notes, pull requests or chat. Frame rate on a real graphics card, sound by ear
  and how something looks cannot be judged from a test.
- Every change that a player can notice gets a line in `docs/release-notes/`.
- Keep answers short and plain: no fluff, no hype.
- The owner's name, email and other private details never go into the repository or to an outside service.

## 2. Rules for everything we build

- **Old saves keep working.** New fields are optional and get a default. Nothing a player earned is lost.
- **The same seed gives the same play.** Simulation code (`sim/`) never uses `Math.random`, `Date`, `Math.sin/cos/atan2/hypot/exp/pow` or
  anything a browser may round its own way. Use `sim/math.ts` and seeded random numbers. A test enforces it.
- **What is on screen is what the simulation says.** Never invent a number, and never give away a snap that is still in the air: read
  from what has been *seen*, not from the finished play.
- **One picture for everybody.** There is no "Detail" setting for the player. A governor (`Pace` and `STEPS` in `field3d/stage.ts`) steps
  down by itself, and very slow devices drop straight to the lightest step.
- **Better graphics must not cost frame rate.** Draw things in instanced or merged batches, create nothing per frame, skip what is out of
  view, use simpler bodies for what is tiny on screen, and put heavy effects behind `quality`. Compare before and after. Never lower
  the resolution or remove something to win speed. Never share one material between a body with bones and a stiff piece (`field3d/rigid.ts`), give clear
  two-sided surfaces `forceSinglePass`, write a changing CSS number only to the part that uses it, and build only the list rows that are in sight.
- **Every UI addition, revamp or new screen is animation heavy, and the animations are smart.** In, out, on hover, on press, on change and
  at rest. A motion has to say something: the title flies into the menu where it will live, a marker glides to what was picked, a player
  spins round while his jersey changes, a list comes from the side you moved to. The same fade everywhere is not animation.
  - Only position, size, turn and opacity move, never a CSS `filter` on something that moves.
  - A press always works during an animation, everyday ones are over in under half a second, and long ones can be skipped.
  - Reduced motion gets the same screen without the travel.
- **New broadcast packages follow the same principle.** Every page of a package is as animation heavy as the menus, in that package's own way of
  moving, and all the other rules of section 3 still hold: unique in every part, no wipes on tickers, nothing flickers, time to read.
- **Nothing flickers.** No `steps(1)` or `steps(2)` blinking, no loop that restarts while it is still visible, no stack of full-screen
  scaled layers. Something lit swells and dims (`ease-in-out ... infinite alternate`). Never more than three flashes a second.
- **Parts of the app that load later go through `again()`** (`src/lib/again.ts`): one failed download must never leave somebody stuck.
- **Reduced motion, a controller, a keyboard, a phone and all six Zuno themes** work in every new screen.
- Text in the interface is plain and short: no em dashes, no hype.
- **Voices may be synthetic, never a copy of a real person.** The booths of Twitch, SportsCenter and Colossus are spoken by Kokoro
  (`scripts/gridiron/booth.py`). Commentary is off until the player turns it on, at the very top
  of the settings and on the versus page, for the packages that have a booth.
- **Sound and music are real recordings** with an open license, listed with their source. No generated music, no real network themes, no
  copies of real people's voices.
- NFL mode may use the club logos, uniforms and the NFL shield. The generic 3D package is called **"3D"**. No EA or Madden logos.
- Improve and add. Do not throw away old models, animations or plays to make room for new ones.

## 3. Broadcast packages

There are 24: ten of our own (`NetworkId` in `broadcast/networks/networks.ts`: zuno, prime, classic, one, vision, press, arcade, chalk,
varsity, gala), nine stations for NFL games, three guests that carry any league (tw, sc, colossus: `GUESTS`) and two for the way up (`Station` in `broadcast/networks/stations.ts`: d3, cbs, fox, nbc, tnf, espn,
nfln, netflix, yt, and hs, college).

### The one rule

**Every package is unique in every part.** A new package is one idea, carried through every page: its own shape, type, material, way of
moving and sound. Recoloring another package is not a package. If you cover the logo, somebody must still know which one it is.

- **One signature element each** that no other package has (Vision is only lamps, Chalk is drawn by hand, Press is a newspaper, Arcade is a
  two-player game, ESPN is slices at one angle).
- **Movement follows the shape.** A slanted plate slides along its slant, pennants drop one after another, a solid plate moves in one piece.
- **A real station is matched 1:1 to its source pictures**, not to a memory of it. What belongs to one package stays there: nothing made for
  "3D" leaks into others. Prefix CSS classes per package (`xtf-`, `xvs-`) so that styles cannot leak.
- **Same facts everywhere.** Packages change how a fact looks, never what it says.

### What a package must have, and where it lives

Paths are under `src/games/gridiron/`. The `Record<Package, ...>` types make the compiler ask for most of these.

| Part | What is expected | Where |
|---|---|---|
| Identity | Name, one-line description, colors, type, how many pixels the scorebug covers | `broadcast/networks/networks.ts` or `stations.ts`, `broadcast/themes.ts` |
| Versus page | The page before a game (`Matchup.tsx`) wears the package that is picked: its own place, type, plates and way of moving, taken straight from its scorebug. **Every package has one, always** | `shell/versus.tsx` (`VERSUS`), `versus.css` |
| Scorebug | Every state: down and distance, clock, play clock, timeouts, flag, red zone, try, final. Never covers the ball or the players' feet. One that hangs at the top is in `TOPS` (`broadcast/useBugLow.ts`), so that the control bar and the button hints start under it | `networks/NetworkBug.tsx`, `Fresh.tsx`, `Real.tsx` and the package's CSS |
| Opening | One bar that says its own name, over exactly on the beat | `broadcast/hook/Openings.tsx`, `openings.css` |
| Show before the game | Stakes, player stories, coin toss, starters in its own 3D studio with its own way of revealing them | `broadcast/hook/sets.ts`, `room.ts`, `films.ts`, `Hook.tsx` |
| Touchdown | A full-screen scene of its own, with the scorer's face, name and the drive. **It covers everything**, the scorebug and the ticker too, and the scorebug is hidden for as long as it is on. This is the one exception to the rule that nothing lies over the scorebug; only the controls stay above it | `networks/TdShow.tsx`, `tdShow.css` |
| Replay | Its own way into and out of a replay. The film cuts while the picture is covered; out is in, backwards | `segments/Gates.tsx`, `gates.css` |
| Tracking numbers | Its own name for them and its own way of showing them | `segments/Gen.tsx`, `gen.css` |
| Other games (ticker) | Its own measurements in `TICKERS`, see below | `broadcast/tickers.ts`, `segments/Around.tsx`, `around.css` |
| Boards and cards | Halftime, quarter, two-minute, lineups, drive, injury, flag, review, turnover, sponsor, final | `segments/`, `networks/boards.css`, `tvboards.css`, `school.css` |
| Celebrations and covers | Turnover, sack, big play bursts and transitions | `broadcast/fx/` |
| Seasons | Halloween, Thanksgiving, Christmas, St. Patrick's Day, 4th of July and every playoff round, **in the package's own material** | `networks/Season.tsx`, `season.css`, `fx/seasons.ts` |
| Sound | Its own hits for tiles, boards and replays, and its music | `gmShowSfx.ts`, `broadcast/hook/plan.ts` (`SCORE`) |

### The guests: a scorebug with an engine

Twitch, SportsCenter and Colossus (`networks/Air.tsx`) never open a box beside themselves: a flag, a try, a fact or the final is said by a part of the
machine. Each has an engine (`broadcast/air/engine.ts`, pure and tested) that is fed by bug events and by `pulse.ts`, and writes `--heat`, `--beat`,
`--voice` and `--pull` to the scorebug. Whoever adds a moment to PLAYS gives it a worth in `WORTH` and a line in `SAID`. Colossus alone has the acts of the
hall (`segments/Hall.tsx`; Twitch has the poll, the clips and the raid, SportsCenter the rundown and the sign-off): the Oath, the Saga, the Weighing, the Last Fire, the Turning, the Relic and the Closing of the Gates.

Their 3D is one engine (`broadcast/hook/air3d.ts`): a world per channel for boards (`calm`) and touchdowns (`score`), and `MOMENTS`, one line per kind of
play, for everything thrown over the picture (`hit`). A new kind of play gets a line there in all three. It lies on the field, under every control, never
over a live ball, and stops by itself on a slow device. A renderer gets its size through `fit()` (`field3d/fit.ts`), never with `setSize` in every frame.

**Beats** (`broadcast/air/beats.ts`, pure and tested) are what a scorebug notices beyond the single play. One line in `BEATS` is a family (how each machine
moves), a rank and three names, one per channel; the fact is the same everywhere. Counts come from `countOf` (`broadcast/view.ts`), never from what a
component happened to see. Look at one with `&beat=<id>&show=none` on the dev page, at the 3D without a graphics card with `&patient`.

### How it has to behave

- **Animation heavy, and its own.** Every board, card, ticker line, takeover and replay gate arrives, lives and leaves with motion that belongs to
  the package's shape and material. A page that only fades in is unfinished.
- **Tickers.** Each package has its own card width, gap, count, timing, slant and settling in `TICKERS`; how many fit is worked out from the
  real width. There is **no wipe**: the line that is up slides down and away, and only then the next comes down from above. No other
  games: statistics only. A few games: a page of statistics between the scores. A full Sunday: scores, with one page of statistics per
  round. Only a score that really changed lights up.
- **Around the league** is a presentation piece: about three seconds per game, the last one as long as the first, then all of them at once.
  Its clock starts when the map is there, and game speed does not shorten it.
- **Time to read.** `readMs` decides how long a board stays. Full may add at most twelve minutes to a game, Short five (tested). Cards and
  replays share `AIR_MS`.
- **Nothing lies over the scorebug, with one exception: the touchdown scene.** What covers the picture for a replay goes down behind the scorebug to the edge of
  the screen (`--lift` says how much a scorebug keeps free), so that the film is never seen cutting.
- **One name, one owner.** All style sheets end up on one page, so a class or an animation of the game must not have the name of anything else in Zuno
  (`tests/style-names.test.ts`). A season's mark once wore the card of a friend's notification that way.
- Never two cards in a row about the same thing, and never one over a live play.
- Long names fit. Every number is checked against the game.

### Adding one

1. Write the idea in one sentence, and its signature element.
2. Add the id and follow the compiler through every `Record<Package, ...>`.
3. Fill every row of the table above. An empty row is an unfinished package.
4. Give every page its own way in, its life while it stands, and its way out, then dress it for every season and playoff round.
5. Look at it on the dev page: `src/games/gridiron/broadcast/dev/index.html?nfl&home=0&away=31&show=touchdown&tv=<station>` (or `&net=<network>`,
   `&ticker=3`).
6. Step through its animations and make sure nothing goes out and comes back.
7. `tests/gridiron-networks.test.tsx` and `tests/gridiron-nfl.test.tsx` hold it to readable colors, equal facts and a look of its own.

## 4. How the football engine is put together

| Part | What it does | Where |
|---|---|---|
| Physics and play | Jolt bodies, blocking, running, passing | `sim/physics`, `sim/play` |
| AI | Reads, zones, trades in coverage, learns your habits | `sim/brain` |
| Referees | A foul needs an official who saw it. **No flag, sound or indicator for a foul the league's settings let go** (`letGo`) | `sim/rules` |
| Quick games | Games nobody watches, held to the same averages | `gmEngine.ts`, `sim/fast` |
| **PLAYS** | What every play means. See below | `gmPlays.ts` |
| Pulse | One moment, felt by stands, benches, camera and grass at once | `field3d/pulse.ts` |
| Drawing | Stadium, turf, players, weather | `field3d/` |
| Personalities | DNA, mindset, morale | `gmPersona.ts` |
| Abilities | Traits, abilities, takeovers | `sim/abilities` |

### PLAYS

PLAYS is an official part of the engine and the owner's name for it. Every snap is judged once, by `playDone`, and everything else asks it.

- **A mark**: what the play is called, how big (four tiers), whose it was. Big hits are part of PLAYS, not a system beside it.
- **Composure**, 0 to 100, for every player: up with big plays, down with mistakes and with the clock in a close game. Personality decides
  how much of that a man feels. A timeout before a kick ices the kicker.
- **Form** is carried from week to week. It moves price, play and mood. Losing eats a team up faster every week; one win gives a lot back.
- **Abilities** fit a player's ratings and go bronze, silver, gold, platinum through what he does in games. **Never on the Road to Glory**
  (`career.road`).
- **Takeovers**: one for each style of a position, picked from ratings (`STYLES` in `sim/abilities/tiers.ts`). Two levels: standard, and
  maximum, which does 100% more.
- A new feature that makes a moment (a move, a call, a scene) belongs in PLAYS: give it a word and a worth in `NERVY` or `judge`, a line
  in `pulse.ts`, and let the rest follow. It has to be **seen, heard, and felt in the game**.
- It is a real factor and never decides a game alone: a side gains or loses at most about five in a hundred.

### On the field

- The ball goes in the arm by the nearer sideline and the free hand holds people off. In the middle it stays where it is. Whoever may still
  throw keeps it in his throwing hand. Changes are written to the play log (`hand`), so old films stay as they were.
- Holding Square (X) or Triangle (Y) makes a dive or a hurdle bigger; a tap is the normal one.
- Dives leave the ground and hurdles go over people. Nobody flops, nobody slides on planted feet.
- No random flag before the snap in games played by hand.
- Kick blocks are rare and come from the edge.
- Every club has a different, long playbook. New plays are tested so that the back gets the ball in stride.
- Weather is common enough to be seen: well over half of the games outdoors have some, by city and time of year (`pickWeather`).
- Every franchise can pick its uniform before a game, or leave it to the club.
- Color on the turf may vary, brightness may not: patches of light and dark look like the shadow of something.

## 5. Branches, commits, CI

- Work on the branch you were given, one pull request at a time. No force-push over somebody else's work and no empty commits.
- Commit titles say what a player gets: `Gridiron GM: ...`.
- CI: `test (1..6)`, `build`, and browsers on chromium, firefox, webkit, Pixel 7 and iPhone 13. WebKit has no graphics card there and does not
  say so: anything 3D outside a game measures the device first (`shell/stillness.ts`) and gives way to a drawing.
- Deploying the site does not publish `database.rules.json`: that is done in the Firebase console.

## 6. Model roster and routing

Route tasks to the right model to protect paid quotas while keeping quality high. Remember: the owner's private details never go into the repository or to an outside service.

### Quick routing table

| Role | Model | Tier | Use it for |
|---|---|---|---|
| Deep architecture & hardest bugs | **Claude Opus** | Primary (Team) | Multi-file architecture, physics/sim invariants, hard bugs, final review |
| Balanced coding & PR polish | **Claude Sonnet 5.6** | Primary (Team) | Feature implementation, UI/broadcast animations, clean PR diffs |
| Fast primary workhorse | **GPT 6 Luna** | Primary | Everyday coding, quick iterations, structured edits |
| Low-latency 1M context | **Gemini Helium** | Primary | Broad repo scans, long-context analysis, cross-file checks |
| Default free coder | `opencode/opencode/deepseek-v4.1-flash-free` | Free (OpenCode) | Day-to-day coding, bug fixing, refactoring to save paid limits |
| Fast private edits | `opencode/groq/openai/gpt-oss-120b` | Free (Groq) | Rapid iteration, tests, quick refactors |
| Massive files & UI screenshots | `opencode/opencode/hy4-flash-free` | Free (OpenCode) | Large directories/logs (1M context) and UI/broadcast screenshot fixes |
| Lightweight speedster (fallback only) | `opencode/groq/qwen/qwen3.8-27b` | Free (Groq) | Helpers, commits, types — **only when `gpt-oss-120b` hits a rate limit** |

### Primary models (paid / account)

- **Claude Opus (Team):** Deep architecture, tricky Jolt physics / `sim/` determinism bugs, and final review before opening or merging a PR.
- **Claude Sonnet 5.6 (Team):** Strong everyday coding, complex broadcast package work, smart UI animations, and clean refactors.
- **GPT 6 Luna:** Fast, reliable primary workhorse for everyday feature edits and structured code changes.
- **Gemini Helium:** Low-latency 1M-context model for scanning large parts of the repo, checking `Record<Package, ...>` coverage, and cross-file reviews.

### Free models (OpenCode + Groq)

Use these to continue coding without burning Claude Opus, Sonnet 5.6, or GPT 6 Luna limits:

#### `model:opencode/opencode/deepseek-v4.1-flash-free` — Best Overall Free Coder
- **Why:** Strongest all-around coding logic, multi-file debugging, and tool-calling reliability in the free list, with a 200K context window and zero data retention (safe for private repos).
- **Use it for:** Default day-to-day feature work, bug fixing, and refactoring when saving Claude Opus / GPT 6 Luna limits.

#### `model:opencode/groq/openai/gpt-oss-120b` (Groq) — Best Fast Reasoning & Private Edits
- **Why:** Runs at Groq's near-instant token speeds while still carrying 120B-class reasoning for complex logic, and Groq does not train on inputs by default.
- **Use it for:** Rapid back-and-forth iteration, writing tests, and quick refactors where waiting on a slower model breaks flow. Keep an eye on Groq's free daily token cap if pasting huge files.

#### `model:opencode/opencode/hy4-flash-free` — Best for Massive Files & UI Screenshots
- **Why:** 1M-token context window plus native image/vision input, with zero data retention.
- **Use it for:** Dumping large directories/logs into context at once, or pasting a screenshot of a broken UI / design mockup and asking it to fix the CSS/components.

#### `model:opencode/groq/qwen/qwen3.8-27b` — Best Lightweight Speedster
- **Why:** Very fast, strong at clean syntax/TypeScript/Python boilerplate, and provides a second high-throughput Groq quota pool once `gpt-oss-120b` hits a rate limit.
- **Use it for:** Small helper functions, git commit messages, types/interfaces, and quick script generation. **ONLY use when `gpt-oss-120b` hits a rate limit.**