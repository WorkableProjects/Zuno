# Cold Aisle: rules for this game

The rules of the repository (`/CLAUDE.md`) hold here too. These are the owner's rules for this game.

- **Every step is done by hand first.** The player does the work itself in the room: carries a part to its place, rubs on the paste, pulls each
  plug into its socket, presses the lid shut, puts the USB stick in, presses the power button on the case, unpacks what was delivered, strikes
  junk out of the text, stops the training. A row in a list with a "Fit" button is not a step.
- **Helpers come later.** An era may unlock a helper for a step (blueprints, auto-buyers, see the table in `docs/datacentre`). It is never there from
  the start, it can be switched off, and doing it by hand stays possible.
- **By hand is not the same as fiddly.** One job at a time, and one line says which. The place lights up. Near enough is enough: things are pulled in.
  A press picks up and the next press puts down, so nobody has to hold a button. Keys, a pad and a finger do the same moves.
- **Small is big.** Every small thing is a feature: it looks right up close and it works. An outlet has holes, a limit and something plugged in. A thing
  has a state you can see, a use for the hand, a sound, and a number in the simulation. Better a few finished ones than many props.
- **Graphics are a main point of this game,** never at the cost of frame rate.
- **The pull request of `coldaisle/v1` is not merged before release 1.0 is done.** It stays a draft.
- The simulation (`sim/`) decides, the page asks, the stage (`field3d/`) shows. Old saves keep working: new fields are optional.

| What | Where |
|---|---|
| Which job is next at the bench, and its words | `ui/build.ts` (pure, tested) |
| The hands at the bench | `ui/BenchDesk.tsx`, `field3d/benchMachine.ts` (`BenchControls` in `field3d/api.ts`) |
| Deliveries | `deliver`, `unpackAction` in `sim/fleet.ts`; `GameState.crates` |
| Training, one step at a time | `Terminal` in `ui/programs.tsx`, `ui/CleanByHand.tsx` |
| Tutorial and hints | `ui/Coach.tsx`, `ui/guide.ts` |
| The plan, and the quality rules it took from the prompt pack | `docs/datacentre/` |
| Playing it in a browser | `scripts/coldaisle/`: `play01`, `play01b`, `cam-check`; `hands.mjs` builds with a real mouse or finger |

A device without WebGL2 cannot show the room. Only there the bench is a list (`ui/WorkDrawer.tsx`).
