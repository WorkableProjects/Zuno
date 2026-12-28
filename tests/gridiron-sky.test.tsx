/** Picking the weather: before a game by anybody, and during one with God Mode. */
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { gameSeed, newCareer, playOut } from "../src/games/gridiron/gmCareer";
import { createGame, OPEN_SKIES, pickWeather, pickedSky } from "../src/games/gridiron/gmEngine";
import { applyEdit, setGodMode } from "../src/games/gridiron/gmGod";
import { setSky } from "../src/games/gridiron/gmGodGame";
import type { Weather } from "../src/games/gridiron/gmTypes";
import { SkyPick } from "../src/games/gridiron/shell/SkyPick";
import { forecast } from "../src/games/gridiron/shell/selectors";

const c = newCareer({ seed: 21, teamId: 0, coachName: "T", slot: 1 });
const out = c.schedule.find((g) => !c.teams[g.home].dome)!, roof = c.schedule.find((g) => c.teams[g.home].dome)!;
const start = (g: typeof out, sky?: Weather) => createGame({ home: c.teams[g.home], away: c.teams[g.away], players: c.players, seed: gameSeed(c, g), week: g.week, sky, rules: c.rules });
describe("the weather that was picked", () => {
  it("is the weather of that game, in the forecast, on the field and when it is played out", () => {
    for (const sky of OPEN_SKIES) {
      expect(start(out, sky).weather).toBe(sky);
      const g = { ...out, sky }; expect(playOut(c, g).result.weather).toBe(sky);
      expect(forecast(c, g).sky).not.toBe("Indoors");
    }
  });
  it("without a pick everything is as it was, also in an old save", () => { expect(start(out).weather).toBe(pickWeather(c.teams[out.home], gameSeed(c, out), out.week)); expect(out.sky).toBeUndefined(); });
  it("never comes through a roof, and nonsense in a save is nothing", () => { expect(start(roof, "Snow").weather).toBe("Dome"); expect(pickedSky("Dome", c.teams[out.home])).toBeNull(); expect(pickedSky("Frogs" as never, c.teams[out.home])).toBeNull(); });
  it("lists all of them with what they would mean, and says so under a roof", () => {
    const list = (r: boolean) => renderToString(<SkyPick value="Snow" seed={5} week={3} roof={r} forecast="Clear" onPick={() => undefined} />);
    for (const s of OPEN_SKIES) expect(list(false)).toContain(`>${s}<`);
    expect(list(false)).toContain("Forecast"); expect(list(true)).toContain("roof"); expect(list(true)).not.toContain("radio");
  });
});
describe("God Mode in a game", () => {
  it("turns the sky at any point before the end, but not under a roof", () => {
    const g = start(out, "Clear"); expect(g.phase).toBe("kickoff"); expect(setSky(g, "Snow")).toBeNull(); expect(g.weather).toBe("Snow");
    expect(setSky(g, "Dome")).not.toBeNull(); g.phase = "final"; expect(setSky(g, "Rain")).not.toBeNull(); expect(g.weather).toBe("Snow");
    const inside = start(roof); expect(setSky(inside, "Rain")).toContain("roof"); expect(inside.weather).toBe("Dome");
  });
  it("is the same God Mode as in Options, and leaves the players of a running game alone", () => {
    const k = newCareer({ seed: 3, teamId: 0, coachName: "T", slot: 1 }), men = k.players;
    setGodMode(k, true); expect(k.players).toBe(men); expect(k.god).toMatchObject({ on: true, since: k.year });
    const r = applyEdit(k, { op: "god.mode", on: false }); expect(r.ok && r.career.god).toMatchObject({ on: false, since: k.year });
  });
});
