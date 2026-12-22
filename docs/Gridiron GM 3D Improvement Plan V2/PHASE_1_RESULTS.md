# Phase 1 results: physics proof

Run it with `npm run dev`, then open `/gridiron-lab.html`. Nothing in the app links to it.

**Recommendation: go.** One pass mark still needs a real phone.

| Pass mark | Result | |
|---|---|---|
| Players stay up when not hit | 200 of 200 runs with two hard cuts | Pass |
| They fall believably when hit | Your call: watch the scenes | You decide |
| A caught ball never leaves the hands, 1,000 repeats | 1,200 throws, 1,107 caught, 0 lost. 1,050 of those receivers were then tackled | Pass |
| Average step under 4 ms on a laptop | 2.4 ms with all 22 in contact, on a 2.3 GHz server core | Pass |
| 6 s play in under 10 s on a mid-range phone | All 22: 1.7 s here, 8.2 s slowed 4x, 13.3 s slowed 6x. Not tried on a phone | Needs a phone |
| Same seed, same play in Chrome, Firefox and Safari | 35 plays identical, byte for byte, in the three browsers' JavaScript engines (V8, SpiderMonkey, JavaScriptCore). The Firefox and Safari apps themselves were not run | Pass on engines |

Also checked:

- The no-air throw lands within 1% of 72.6 yards. With air, a good spiral goes 58 yards and the same throw with a quarter of the spin tumbles and goes 46.
- Size matters without being scripted. Out of 40 tries, a normal linebacker brings the runner down 40 times and a weak 150 lb one 17 times, with 83 broken grips.

## Known gaps, for Phase 3

- There are no fumbles yet, so a held ball cannot come out.
- On a catch, the ball can be up to 28 cm from the nearest palm when it is taken, then up to 19 cm while it is tucked. The final target is 5 cm.
- Body parts sink up to 8 cm into the grass at the bottom of a pile. The final target is 3 cm.
- An uncontested, slightly inaccurate throw is caught 92% of the time. Ratings are not connected yet.
- Players do not get up, dive or fight off blocks.

## Models

The player is Polyfork's Gridiron Player and the ball is vinish.dev's American Football, both CC BY 4.0. [Credits](../../src/games/gridiron/field3d/models/CREDITS.md) must stay visible wherever they are shown.
