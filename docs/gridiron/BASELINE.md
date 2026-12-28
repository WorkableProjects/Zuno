# Gridiron GM: the baseline

Measured with `scripts/gridiron-bench.mjs` before the new skeleton, on the slow machine of the plan: four processor cores and no graphics card (everything drawn in software), 960 by 540, quality Low. No later phase may be slower here.

| What | Milliseconds | Pictures a second |
|---|---|---|
| Snap | 260 | 3.8 |
| Pile | 259 | 3.9 |
| Replay, close | 296 | 3.4 |
| Wide, the whole crowd | 242 | 4.1 |
| One play worked out (middle of 9) | 2041 | |
| The slowest of them | 4386 | |

Not measured: a machine with a graphics card. There was none to measure on.

## Football before the new skeleton

`node scripts/gridiron-averages.mjs 240`: the same 240 snaps of the core playbook against a defense that is not told what is coming. Two runs of 240 different snaps would differ by about 0.7 yards a run and 5 points of completions, so only larger changes mean something.

```
Yards a run                            5.50
Runs for nothing or a loss, %         14.71
Runs of 10 or more, %                  9.80
Completions, %                        55.20
Yards a completion                    12.81
Run after the catch                    6.45
Interceptions, %                       3.20
Sacks, % of passes                     2.17
Fumbles, %                             3.33
Holds broken a play                    1.63
Hands laid on a play                   3.85
Seconds of film                        5.66
Planted foot slides, cm               25.50
Slide, worst 5%, cm                   68.66
Time to work out, ms (middle)       1617.97
Per second of film, ms               305.87
240 snaps in 143 s
```
