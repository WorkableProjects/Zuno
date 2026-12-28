/** NFL mode: the data, the league it builds, its looks, its stations and its playbooks. */
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { advance, capSpace, newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, runPlay, step } from "../src/games/gridiron/gmEngine";
import { DEFAULT_TEAMS, starters, teamPlayers } from "../src/games/gridiron/gmLeague";
import { pictureUrl, readLogoImage } from "../src/games/gridiron/gmLogoImage";
import { CLOCK_CATALOG, DEF_CATALOG, OFF_CATALOG, TRICK_CATALOG } from "../src/games/gridiron/gmPlayCatalog";
import { ovr } from "../src/games/gridiron/gmPlayers";
import { exportableCareer, migrateCareer } from "../src/games/gridiron/gmSave";
import { stadiumOf } from "../src/games/gridiron/gmStadium";
import type { Career } from "../src/games/gridiron/gmTypes";
import { seeds } from "../src/games/gridiron/broadcast/fx/covers";
import { drawNetBurst, NET_COVER } from "../src/games/gridiron/broadcast/fx/network";
import { arrange } from "../src/games/gridiron/gmShowSfx";
import { TrophyIntro } from "../src/games/gridiron/broadcast/segments/Pregame";
import { speak } from "../src/games/gridiron/gmWords";
import { Scorebug } from "../src/games/gridiron/broadcast/Scorebug";
import { bugState } from "../src/games/gridiron/broadcast/bugState";
import { pickStation, STATION_IDS } from "../src/games/gridiron/broadcast/networks/stations";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { conditions, getTheme, THEME_IDS, type ThemeId } from "../src/games/gridiron/broadcast/themes";
import { kitsFor } from "../src/games/gridiron/field3d/kit";
import { readUniform } from "../src/games/gridiron/field3d/uniforms";
import { bookFor } from "../src/games/gridiron/nfl/books";
import { loadNfl, nflLeague, type NflData } from "../src/games/gridiron/nfl/league";
import { NFL_SETS } from "../src/games/gridiron/nfl/uniforms";
import { abilityOf } from "../src/games/gridiron/sim/abilities/defs";
import { UnitCard } from "../src/games/gridiron/broadcast/segments/Unit";
import { PickLeague, Saves } from "../src/games/gridiron/shell/Saves";
import Matchup from "../src/games/gridiron/shell/Matchup";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { kitOf } from "../src/games/gridiron/field3d/kit";

let data: NflData, c: Career;
const who = (last: string, first: string) => Object.values(c.players).find((p) => p.last === last && p.first === first)!;
beforeAll(async () => { data = await loadNfl(); c = newCareer({ seed: 11, teamId: 13, coachName: "T", slot: 1, league: nflLeague(data, 11) }); });

describe("the league", () => {
  it("has 32 real clubs with full, legal rosters under the cap and a starter at every spot", () => {
    expect(c.mode).toBe("nfl");
    expect(c.teams.map((t) => t.abbr)).toHaveLength(new Set(c.teams.map((t) => t.abbr)).size);
    for (const t of c.teams) {
      const active = teamPlayers(t.id, c.players), all = teamPlayers(t.id, c.players, true);
      expect(active.length, t.abbr).toBe(53);
      expect(all.length - active.length, t.abbr).toBeLessThanOrEqual(16);
      expect(capSpace(c, t.id), t.abbr).toBeGreaterThanOrEqual(0);
      for (const slot of ["QB", "RB", "WR", "TE", "LT", "LG", "C", "RG", "RT", "LE", "DT", "RE", "MLB", "LOLB", "ROLB", "CB", "FS", "SS", "K", "P", "LS"] as const) expect(starters(t, slot, c.players).length, `${t.abbr} ${slot}`).toBeGreaterThan(0);
      expect(t.staff.OC!.name && t.staff.DC!.name && t.coach!.name, t.abbr).toBeTruthy();
    }
  });
  it("keeps ratings, sizes, takeovers and the gifts past 99", () => {
    const mahomes = who("Mahomes", "Patrick"), skattebo = who("Skattebo", "Cam");
    expect(mahomes.attrs.thp).toBeGreaterThan(99);
    expect(skattebo.attrs.str).toBeGreaterThan(99);
    expect([mahomes.heightIn, mahomes.weightLb]).toEqual([74, 225]);
    expect(mahomes.abilities!.filter((a) => abilityOf(a)!.tier === "takeover")).toHaveLength(1);
    expect(mahomes.motion).toBeTruthy();
    expect(who("Penix Jr", "Michael").gear!.throws).toBe("left");
    const takeovers = Object.values(c.players).filter((p) => p.teamId !== null && p.id <= data.players.length && p.abilities!.some((a) => abilityOf(a)!.tier === "takeover"));
    expect(takeovers.length).toBe(data.players.filter((r) => r[13] === 2).length);
    for (const r of data.players) { expect(r[11].every((v) => v >= 15 && v <= 120), r[1]).toBe(true); expect(r[12].every((a) => abilityOf(a)?.pos.includes(r[3])), `${r[0]} ${r[1]}`).toBe(true); }
    expect(ovr(who("Garrett", "Myles"))).toBeGreaterThanOrEqual(99);
  });
  it("plays on, saves and loads like any career", () => {
    const x = structuredClone(c);
    for (let i = 0; i < 3; i++) advance(x);
    const r = migrateCareer(JSON.parse(JSON.stringify(exportableCareer(x))));
    if (!r.ok) throw new Error(r.error);
    const back = r.career;
    expect(back.mode).toBe("nfl");
    expect(back.teams[13].nfl).toBe(true);
    expect(back.teams[13].logo.image!.data).toBe("nfl/KC.webp");
  }, 60000);
});

describe("looks", () => {
  it("has a logo file, home, road and other uniforms, and a building for every club", () => {
    for (const t of c.teams) {
      expect(readLogoImage(t.logo.image), t.abbr).toEqual({ data: `nfl/${t.abbr}.webp` });
      expect(existsSync(`public/nfl/${t.abbr}.webp`), t.abbr).toBe(true);
      expect(pictureUrl(t.logo.image!)).toContain("nfl/");
      expect(NFL_SETS[t.abbr].length, t.abbr).toBeGreaterThanOrEqual(3);
      for (const s of NFL_SETS[t.abbr]) { expect(readUniform(s), `${t.abbr} ${s.name}`).not.toBeNull(); if (s.crest) expect(existsSync(`public/nfl/${s.crest}.webp`), s.crest).toBe(true); }
      expect(stadiumOf(t)).toBeTruthy();
    }
    expect(stadiumOf(c.teams[13])).not.toEqual(stadiumOf({ ...c.teams[13], nfl: undefined, name: "Monarchs" }));
  });
  it("never sends two sides out in the same colour", () => {
    for (const h of c.teams) for (const a of [c.teams[(h.id + 5) % 32], c.teams[(h.id + 17) % 32]]) { const [x, y] = kitsFor(h, a); expect(x.jersey, `${a.abbr} at ${h.abbr}`).not.toBe(y.jersey); }
  });
  it("draws every station's scorebug for every kind of day", () => {
    const teams = [c.teams[13], c.teams[7]] as [typeof c.teams[0], typeof c.teams[0]];
    for (const tv of STATION_IDS) for (const id of ["regular", "halloween", "thanksgiving", "christmas", "stpatricks", "july4", "wildcard", "divisional", "conference", "bowl"] as ThemeId[]) {
      const html = renderToString(<Scorebug bug={bugState({ seen: { quarter: 2, clock: 90, down: 3, dist: 7, ballOn: 40, poss: 1, phase: "play", score: [14, 10], timeouts: [3, 2], challenges: [2, 2], perHalf: 3, periodOver: false } as never, teams, records: ["9-2", "7-4"], playClock: 9 })} teams={teams} colors={matchupColors(...teams)} theme={getTheme(id, 0, "zuno", tv)} cond={conditions("Clear", 1, 3)} event={null} reduced={false} />);
      expect(html, `${tv} ${id}`).toContain(`data-tv="${tv}"`);
      const mark = { wildcard: "playoffs", divisional: "playoffs", conference: "afc", bowl: "bowl" }[id as "bowl"];
      if (mark) expect(html, `${tv} ${id}`).toContain(`nfl/${mark}.webp`);
    }
  });
  it("gives games to the station that would have them", () => {
    const p = { seed: 1, year: 2026, theme: "regular" as ThemeId, slot: "late" as const, game: { week: 5, id: 3 } };
    expect(pickStation({ ...p, awayConf: 0 })).toBe("cbs");
    expect(pickStation({ ...p, awayConf: 1 })).toBe("fox");
    expect(["nbc", "espn", "tnf"]).toContain(pickStation({ ...p, slot: "night", awayConf: 0 }));
    expect(pickStation({ ...p, awayConf: 0, game: { week: 22, id: 9, round: "BOWL" } })).toBe("espn");
    expect(pickStation({ ...p, awayConf: 0, setting: "yt" })).toBe("yt");
  });
});

describe("every station is a broadcast of its own", () => {
  const calls = (draw: (c: CanvasRenderingContext2D) => void) => {
    const log: string[] = [];
    const c = new Proxy({} as Record<string, unknown>, {
      get: (_t, k: string) => (/^create/.test(k) ? () => ({ addColorStop: () => undefined }) : (...a: unknown[]) => { log.push(`${k}(${a.map((x) => (typeof x === "number" ? x.toFixed(1) : "")).join()})`); if (a.some((x) => typeof x === "number" && !Number.isFinite(x))) throw new Error(`${k} ${a.join()}`); if ((k === "arc" && Number(a[2]) < 0) || (k === "ellipse" && (Number(a[2]) < 0 || Number(a[3]) < 0))) throw new Error(`${k} radius ${a.join()}`); }),
      set: () => true,
    });
    draw(c as never);
    return log;
  };
  const kit = { w: 1280, h: 720, r: seeds(400, 1), shape: null, p: { a: "#E31837", b: "#0B2265", trim: "#FFC93C", trim2: "#FFFFFF", flag: "#FFC93C", ink: "#081223", paper: "#12233B" } };
  it("covers the picture and celebrates in a way of its own on every station, at every moment of it", () => {
    const covers = STATION_IDS.map((n) => { let all = ""; for (let p = 0; p <= 1.001; p += 0.05) all += calls((c) => NET_COVER[n](c, Math.min(1, p / 0.4), Math.max(0, Math.min(1, (p - 0.6) / 0.4)), p * 3.2, kit)).join(); return all; });
    expect(new Set(covers).size).toBe(STATION_IDS.length);
    for (const kind of ["touchdown", "interception", "sack", "field-goal", "missed-field-goal", "big-play", "safety", "final"] as const) {
      const all = STATION_IDS.map((n) => { let out = ""; for (const take of [0, 1, 2]) for (const dir of [1, -1] as const) for (let t = 0; t < 7.4; t += 0.23) out += calls((c) => drawNetBurst(n, c, { kind, take, dir, theme: "regular" }, t, 7.4, kit)).join(); return out; });
      expect(new Set(all).size, kind).toBe(STATION_IDS.length);
    }
  });
  it("wears every holiday and every round of the playoffs its own way, transitions and celebrations both", () => {
    const seen = new Set<string>();
    for (const theme of THEME_IDS) for (const n of STATION_IDS) {
      const t = getTheme(theme, 0, "zuno", n), k = { ...kit, theme, shape: {} as Path2D, p: { ...kit.p, trim: t.trim, trim2: t.trim2, ink: t.ink, paper: t.plate } };
      let cover = "", burst = "";
      for (let p = 0; p <= 1.001; p += 0.1) cover += calls((c) => NET_COVER[n](c, Math.min(1, p / 0.4), Math.max(0, Math.min(1, (p - 0.6) / 0.4)), p * 3.2, k)).join();
      for (const kind of ["touchdown", "sack", "field-goal"] as const) for (let at = 0; at < 7; at += 0.7) burst += calls((c) => drawNetBurst(n, c, { kind, take: 1, dir: 1, theme }, at, 7.4, k)).join();
      seen.add(cover); seen.add(burst);
    }
    expect(seen.size).toBe(THEME_IDS.length * STATION_IDS.length * 2);
  });
  it("calls the last game the Super Bowl, on the boards and in the news", () => {
    const s = { teams: [c.teams[13], c.teams[7]], show: { c }, colors: matchupColors(c.teams[13], c.teams[7]) } as never;
    const word = () => renderToString(<TrophyIntro s={s} d={{} as never} />).replace(/<[^>]+>/g, " ");
    speak("nfl"); expect(word()).toMatch(/Super\s+Bowl/); expect(getTheme("bowl", 0, "zuno", "cbs").name).toBe("Super Bowl");
    speak(undefined); expect(word()).toMatch(/Zuno\s+Bowl/);
    speak("nfl");
  });
  it("has its own sound, boards, cards, replay and scorebug takeover", () => {
    const css = ["tvboards", "airshow", "air"].map((f) => readFileSync(`src/games/gridiron/broadcast/networks/${f}.css`, "utf8")).join("\n");
    const tune = { voice: "brass" as const, root: 220, notes: [[0, 0, 0.3], [4, 0.3, 0.3], [7, 0.6, 0.5]] as Array<[number, number, number]> };
    expect(new Set(STATION_IDS.map((n) => JSON.stringify(arrange(tune, n)))).size).toBe(STATION_IDS.length);
    for (const id of THEME_IDS) for (const n of STATION_IDS) { const t = arrange(getTheme(id).sting, n); for (const [note, at, len] of t.notes) { const f = t.root * 2 ** (note / 12); expect(f, `${id} ${n}`).toBeGreaterThan(40); expect(f, `${id} ${n}`).toBeLessThan(6000); expect(at + len, `${id} ${n}`).toBeLessThan(9); } }
    const moves = (find: (n: string) => RegExp) => new Set(STATION_IDS.map((n) => css.match(find(n))?.[1] ?? `none for ${n}`));
    for (const f of [(n: string) => new RegExp(`\\.sg\\[data-net="${n}"\\] \\.bd-head h2 \\{[^}]*animation: ([\\w-]+)`), (n: string) => new RegExp(`\\.sg\\[data-net="${n}"\\] \\.sg-card \\.cd \\{[^}]*animation: ([\\w-]+)`), (n: string) => new RegExp(`\\[data-net="${n}"\\] \\.rp-wipe \\{[^}]*animation-name: ([\\w-]+)`)]) {
      const m = moves(f);
      expect(m.size).toBe(STATION_IDS.length);
      expect([...m].filter((x) => x.startsWith("none"))).toEqual([]);
    }
    for (const n of STATION_IDS) expect(css, n).toContain(`.nb-tv[data-tv="${n}"]`);
  });
  it("prints both clubs' letters wherever there is room beside the logo", () => {
    const teams = [c.teams[13], c.teams[7]] as [typeof c.teams[0], typeof c.teams[0]];
    for (const tv of ["nbc", "tnf", "espn", "nfln", "netflix", "yt"] as const) {
      const html = renderToString(<Scorebug bug={bugState({ seen: { quarter: 1, clock: 358, down: 1, dist: 10, ballOn: 40, poss: 1, phase: "play", score: [7, 0], timeouts: [3, 3], challenges: [2, 2], perHalf: 3, periodOver: false } as never, teams, records: ["9-2", "7-4"], playClock: 9 })} teams={teams} colors={matchupColors(...teams)} theme={getTheme("regular", 0, "zuno", tv)} cond={conditions("Clear", 1, 3)} event={null} reduced={false} />);
      for (const t of teams) expect(html, tv).toContain(`<b>${t.abbr}</b>`);
    }
  });
});

describe("the quarterback's introduction", () => {
  it("shows the man himself on every station: name, number, season, age, height and weight", () => {
    const t = c.teams[13], p = teamPlayers(t.id, c.players).find((x) => x.pos === "QB")!;
    for (const tv of STATION_IDS) {
      const s = { teams: [t, c.teams[7]], show: { c }, colors: matchupColors(t, c.teams[7]), theme: getTheme("regular", 0, "zuno", tv) } as never;
      const text = renderToString(<UnitCard s={s} d={{ kind: "unit", lane: "show", side: 0, qb: { id: p.id, season: "3rd NFL Season" } } as never} />).replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ");
      for (const x of [p.first, p.last, `QB ${p.num}`, "3rd NFL Season", String(p.age), "lbs"]) expect(text, tv).toContain(x);
    }
  });
});

describe("plays", () => {
  it("every club's book holds plays that exist", () => {
    const off = new Set([...OFF_CATALOG, ...TRICK_CATALOG, ...CLOCK_CATALOG].map((p) => p.id)), def = new Set(DEF_CATALOG.map((p) => p.id));
    for (const t of c.teams) { const b = bookFor(t)!; expect(b.off.length, t.abbr).toBeGreaterThan(6); expect(b.off.filter((i) => !off.has(i)), t.abbr).toEqual([]); expect(b.def.filter((i) => !def.has(i)), t.abbr).toEqual([]); }
    expect(bookFor({ abbr: "KC" })).toBeUndefined();
  });
  it("every team in either league has the push, the Philly Special, the heave, the spike and the kneel", () => {
    const all = [...OFF_CATALOG, ...TRICK_CATALOG, ...CLOCK_CATALOG].map((p) => p.name);
    for (const n of ["Tush Push", "Philly Special", "Hail Mary", "Quarterback Spike", "Quarterback Kneel"]) expect(all).toContain(n);
  });
  it("a spike stops the clock and costs a down; a kneel loses a yard and lets it run", () => {
    const start = () => { const g = createGame({ home: c.teams[0], away: c.teams[1], players: c.players, seed: 5, week: 2 }); while (g.phase !== "play") step(g, {}); g.down = 1; g.dist = 10; g.ballOn = 40; g.running = true; return g; };
    const call = (id: string) => CLOCK_CATALOG.find((p) => p.id === id)!.call;
    const s = start(); runPlay(s, { id: "qb-spike", call: call("qb-spike") });
    expect([s.down, s.ballOn, s.running]).toEqual([2, 40, false]);
    const k = start(); runPlay(k, { id: "qb-kneel", call: call("qb-kneel") });
    expect([k.down, k.ballOn, k.running]).toEqual([2, 39, true]);
  });
});

it("the screen before a game lists the network, the sides and the jerseys, for a club of either league", () => {
  for (const nfl of [true, false]) {
    const c = newCareer({ seed: 5, teamId: 0, coachName: "Coach", slot: 1, ...(nfl ? { league: nflLeague(data, 5) } : {}) }), game = c.schedule[0];
    const html = renderToString(<Ctx.Provider value={{ c, update: () => undefined } as never}><Matchup game={game} side={0} onPick={() => undefined} onClose={() => undefined} /></Ctx.Provider>);
    for (const word of ["Ready", "Network", "Sides", "Jerseys", "Players to watch", "Controls", c.teams[game.home].name, c.teams[game.away].name]) expect(html).toContain(word);
  }
});
it("a uniform that was picked is a different outfit, so the player really changes", () => {
  const c = newCareer({ seed: 5, teamId: 0, coachName: "Coach", slot: 1 }), t = c.teams[0];
  expect(kitOf({ ...t, wear: 2 }, false).kit).not.toEqual(kitOf(t, false).kit);
});
it("a new career asks which league first, with a panel for each", () => {
  const front = renderToString(<Saves file={{ content: {} } as never} onExit={() => undefined} onLoad={() => undefined} />);
  expect(front).toContain("the Zuno league or the NFL");
  for (const own of [true, false]) {
    const html = renderToString(<PickLeague teams={DEFAULT_TEAMS} own={own} state={null} onBack={() => undefined} onPick={() => undefined} />);
    expect(html).toContain("Choose your league");
    expect(html).toContain(own ? "<b>Zuno league</b>" : "league</b>");
    expect(html).toContain("<b>NFL</b>");
    expect(html).toContain("nfl/KC.webp");
  }
  expect(renderToString(<PickLeague teams={DEFAULT_TEAMS} own state="failed" onBack={() => undefined} onPick={() => undefined} />)).toContain("could not be loaded");
});
