# Cold Aisle economy

The economy is deterministic apart from the seeded training stop. Costs, hardware, model growth, research, resets and the 193 tree tiles are
defined in `src/games/coldaisle/economy/`; `budgets.ts` is the single number table for data authors. The training anchors below are seconds
at half of the available training compute. Era 2 is 50 seconds so the simulated Garage gate lands inside its 12 to 30 minute window.

## Era gates

| Era | Model pM | II | Training anchor (s) |
|---:|---:|---:|---:|
| 1 | 0.001 | 0 | 60 |
| 2 | 1 | 3 | 50 |
| 3 | 100 | 15 | 600 |
| 4 | 1,000 | 28 | 2,400 |
| 5 | 10,000 | 40 | 7,200 |
| 6 | 70,000 | 55 | 25,000 |
| 7 | 400,000 | 70 | 50,000 |
| 8 | 2,000,000 | 90 | 70,000 |
| 9 | 20,000,000 | 110 | 100,000 |
| 10 | 100,000,000 | 140 | 130,000 |

Bulk type cost starts at $15 and multiplies by 8 per rank. Unit cost grows by 1.15; milestones at 25, 50, 100, 150, 200 and 300 double
output, and each era doubles it again. One TF-second earns $0.10 at reference price. Model size and compute demand follow logarithmic
curves through the era gates. Part, facility, campus, plot, research, skill, contract, and tree budgets are exposed in `BUDGETS`.

## Simulated curve

These are simulated players, not measured play. The simulator uses three 2-hour sessions each day, pays at most 8 hours offline per gap,
and uses 5-second decisions after its first two active hours. It is a greedy economy model, not a model of human choices or the rendered
game. One seed-2 run after the Garage change reached era 2 at 28.2 active minutes, bought first at 13 seconds, booted a hand-built server
at 3.9 minutes, and had a 2.6-minute longest first-hour gap. Later progress and constraint shares remain seed-sensitive and do not meet
all T02 targets; see `.claude/delegation/coldaisle/reports/T02b.md`.

## Model limits

This simulation does not model player skill, UI travel or build time, actual server reliability, the 3D room, real market demand, or
human decisions. Training uses one scalar compute budget and a seeded best-stop roll. Offline income is a fixed 0.8 rate times the
8-hour cap. The reported limit shares describe this simulator only.
