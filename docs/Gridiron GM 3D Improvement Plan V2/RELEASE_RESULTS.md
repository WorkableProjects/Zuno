# Release results: Gridiron GM 6.0

What was measured on the build machine, and what still needs a real device.

## Watched games (physics)

Sampled from partial and full games run through the real engine and the physics together.

| Number | Real football | Measured while tuning |
|---|---|---|
| Completions | 64% | 58 to 64% |
| Interceptions | 2.3% of attempts | 2 to 3% |
| Yards per attempt | 7.0 | 6 to 9 |
| Yards per carry | 4.3 | 3.7 to 4.7 |
| Sacks | 6.5% | 4 to 5%, from about 170 passes |

Samples are 200 to 450 plays, so treat each figure as a range.

## Skipped games (quick model), 3,000 games

64.4% completions, 6.91 yards an attempt, 4.25 a carry, 6.8% sacks, 2.70 turnovers and 44.8 points a game.

- The new staff beats the old one in 84% of equal-roster games.
- One play called all game drops from 4.65 to 2.39 yards.
- A simulated game costs about 1.7 times the old engine once warmed up. The target was 1.5. The first week after loading is slower, about 0.65 s here.

## Not checked here

- Frame rate on a real graphics card, phone or tablet. This machine draws 3D in software.
- Safari, Firefox and phones by hand. CI plays the first snaps of the built game in Chromium, Firefox and WebKit, and at iPhone 13 and Pixel 7 screen sizes.
- A whole 3D game to the final whistle in a browser. The longest run went from kickoff to late in the third quarter without an error.
- A physical controller and a screen reader.
- The same film in every browser engine was confirmed in Phase 1 (V8, JavaScriptCore, SpiderMonkey) and not repeated on the final code. A test still bans the maths functions that differ between them.
