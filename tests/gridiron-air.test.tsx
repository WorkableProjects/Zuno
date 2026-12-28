/** Twitch, SportsCenter and Colossus: their engines, their booths, and the acts that only Colossus has. */
import { buildNextScript } from "../src/games/gridiron/gmPlayScript";
import { existsSync, readFileSync } from "node:fs";
import { NETWORK_IDS } from "../src/games/gridiron/broadcast/networks/networks";
import { STATIONS } from "../src/games/gridiron/broadcast/networks/stations";
import { VERSUS } from "../src/games/gridiron/shell/versus";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AIR_PACKS, COLD, cool, lineFor, stir, tension, tierOf, turnOf, WORTH } from "../src/games/gridiron/broadcast/air/engine";
import { BEATS, beatName, beatOfBoard, beatOfEvent, familyOf, freshMemory, type Beat, type BeatId } from "../src/games/gridiron/broadcast/air/beats";
import { eventsFor } from "../src/games/gridiron/broadcast/bugEvents";
import { MOMENTS } from "../src/games/gridiron/broadcast/hook/air3d";
import { CLIPS } from "../src/games/gridiron/broadcast/air/booth";
import { bugState, seenAfter, seenAtSnap, seenLive } from "../src/games/gridiron/broadcast/bugState";
import { finalShow, halftime, isSegment, makeShow, pregame, quarterBreak } from "../src/games/gridiron/broadcast/director";
import { Hall } from "../src/games/gridiron/broadcast/segments/Hall";
import { Scorebug } from "../src/games/gridiron/broadcast/Scorebug";
import { parseSettings } from "../src/games/gridiron/broadcast/settings";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { conditions, getTheme } from "../src/games/gridiron/broadcast/themes";
import { countOf, snapView } from "../src/games/gridiron/broadcast/view";
import { edge, harder, validateRules } from "../src/games/gridiron/gmRules";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { simulateGame } from "../src/games/gridiron/gmEngine";
import { AIR } from "../src/games/gridiron/gmShowSfx";

const c = newCareer({ seed: 21, teamId: 0, coachName: "T", slot: 1 }), game = c.schedule[0], cond = conditions("Clear", 4, 1);
const g = simulateGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed: 5 } as never).state;
const v = snapView(g), seen = seenLive(g), show = (tv: "tw" | "sc" | "colossus") => makeShow(c, game, getTheme("regular", 0, "zuno", tv), cond, null);
const kinds = (l: Array<{ payload: unknown }>) => l.map((x) => x.payload as never).filter(isSegment);

describe("difficulty", () => {
  it("is regular until asked, and hard counts the league's difficulty 1.7 times, against the coach's side only", () => {
    expect(parseSettings(null).difficulty).toBe("regular"); expect(parseSettings('{"difficulty":"hard"}').difficulty).toBe("hard");
    const usual = validateRules({}), hard = validateRules(harder(usual));
    expect(hard.difficulty).toBeCloseTo(1.7); expect(validateRules(harder({ ...usual, difficulty: 2 })).difficulty).toBeCloseTo(3.4);
    for (const unit of ["offense", "defense"] as const) { expect(edge(hard, 1, 0, unit)).toBeGreaterThan(edge(usual, 1, 0, unit)); expect(edge(hard, 0, 0, unit)).toBe(edge(usual, 0, 0, unit)); }
  });
});
describe("the versus page", () => {
  const light = (hex: string) => { const [a, b, d] = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * d; };
  const reads = (ink: string, on: string) => Math.min(...(on.match(/#[0-9A-F]{6}/gi) ?? ["#0A0F1F"]).map((h) => { const [x, y] = [light(ink), light(h)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }));
  it("is dressed by every package in its own way, and can be read in all of them", () => {
    const css = readFileSync(new URL("../src/games/gridiron/shell/versus.css", import.meta.url), "utf8"), all = Object.entries(VERSUS), ways = all.map(([k]) => css.match(new RegExp(`\\.mu\\[data-pack="${k}"\\] \\{ --v-in: ([\\w-]+)`))?.[1]);
    expect(all).toHaveLength(NETWORK_IDS.length + Object.keys(STATIONS).length);
    for (const [k, x] of all) { expect(reads(x.ink, x.plate), `${k} row`).toBeGreaterThanOrEqual(4.5); expect(reads(x.hotInk, x.hot), `${k} ready`).toBeGreaterThanOrEqual(4.5); }
    expect(ways.every(Boolean)).toBe(true); expect(new Set(ways).size).toBe(all.length);
    expect(new Set(all.map(([, x]) => x.sky)).size).toBe(all.length); expect(new Set(all.map(([, x]) => renderToString(<>{x.art([g.home, g.away])}</>))).size).toBe(all.length);
  });
});
describe("the engines", () => {
  it("take the same moment differently: a stream boils and forgets, a fire is slow and stays", () => {
    const [tw, sc, co] = AIR_PACKS.map((p) => stir(p, COLD, WORTH.touchdown, 0));
    expect(tw.heat).toBeGreaterThan(sc.heat); expect(sc.heat).toBeGreaterThan(co.heat);
    const after = AIR_PACKS.map((p, i) => cool(p, { heat: 0.9, pull: 1 }, 20).heat - [0.1, 0.2, 0.16][i]);
    expect(after[0]).toBeLessThan(after[1]); expect(after[1]).toBeLessThan(after[2]);
  });
  it("stay between 0 and 1 whatever happens, and lean to the side that did it", () => {
    for (const p of AIR_PACKS) { let h = COLD; for (let i = 0; i < 60; i++) h = stir(p, h, 1, 1); expect(h.heat).toBeLessThanOrEqual(1); expect(h.pull).toBe(-1); expect(tierOf(h.heat)).toBe(3); h = cool(p, h, 9999); expect(h.heat).toBeGreaterThan(0); expect(Math.abs(h.pull)).toBeLessThan(0.01); }
  });
  it("a close game late never goes cold", () => {
    const b = bugState({ seen, teams: [g.home, g.away], records: ["0-0", "0-0"], playClock: 9 });
    const late = { ...b, final: false, period: "4th", twoMinute: true, teams: [{ ...b.teams[0], score: 20 }, { ...b.teams[1], score: 17 }] as typeof b.teams };
    expect(cool("tw", COLD, 600, tension(late)).heat).toBeGreaterThan(0.5);
    expect(turnOf({ ...late, twoMinute: false }, late)).toBe("two");
  });
});
describe("the booths", () => {
  it("have a file and at least one line for everything they are asked to say, by two different voices", () => {
    const asked = new Set(Object.keys(WORTH).flatMap((k) => { const l = lineFor({ kind: k as never, title: "" }); return l ? [l.on] : []; }));
    for (const x of ["open", "half", "red", "fourth", "two"] as const) asked.add(x);
    for (const p of AIR_PACKS) {
      expect(existsSync(new URL(`../public/sounds/gridiron/booth-${p}.mp3`, import.meta.url))).toBe(true);
      for (const on of asked) expect(CLIPS[p].some((x) => x.on === on), `${p} ${on}`).toBe(true);
      expect(new Set(CLIPS[p].map((x) => x.who)).size).toBe(2);
      CLIPS[p].reduce((end, x) => { expect(x.at).toBeGreaterThanOrEqual(end); return x.at + x.len; }, 0);
      for (const plan of Object.values(AIR[p])) for (const h of plan) { expect(h.gain).toBeLessThanOrEqual(1); expect(h.f).toBeGreaterThan(20); }
    }
    expect(parseSettings(JSON.stringify({ booth: "voices", network: "colossus", station: "tw" }))).toMatchObject({ booth: "voices", network: "colossus", station: "tw" });
    expect(parseSettings("{}")).toMatchObject({ booth: "both", commentary: false }); expect(parseSettings('{"commentary":true}').commentary).toBe(true);
  });
});
describe("the moments in 3D", () => {
  it("have a line of their own for every kind of play in every channel, and no two channels throw the same thing", () => {
    const kinds = Object.keys(WORTH).filter((k) => !/touchdown|injury/.test(k));
    for (const k of kinds) { const three = AIR_PACKS.map((p) => MOMENTS[p][k as never] as [string, string, string, number, number, number]); three.forEach((m, i) => { expect(m, `${AIR_PACKS[i]} ${k}`).toBeDefined(); expect(m[3]).toBeLessThanOrEqual(90); expect(m[5]).toBeLessThanOrEqual(4); }); }
    for (const p of AIR_PACKS) expect(new Set(Object.values(MOMENTS[p]).map((m) => m!.slice(0, 3).join())).size, p).toBeGreaterThanOrEqual(kinds.length - 1);
  });
});
describe("beats", () => {
  const play = (seed: number) => {
    const g2 = simulateGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed } as never).state, full = snapView(g2), m = freshMemory(), got: Array<Beat & { n: number }> = [];
    let at = { ...seenLive(g2), score: [0, 0] as [number, number], quarter: 1, phase: "play" as const, periodOver: false, timeouts: [3, 3] as [number, number] }, was: ReturnType<typeof bugState> | null = null;
    const board = (seen: typeof at) => bugState({ seen, teams: [g2.home, g2.away], records: ["0-0", "0-0"], playClock: null });
    full.plays.forEach((r, i) => {
      const snap = seenAtSnap(at, r), after = seenAfter(snap, r), before = board(snap as typeof at), b = board(after as typeof at), n = i + 1;
      for (const x of [beatOfBoard(was, before, m), ...eventsFor(r, snap, after, { ...full, plays: full.plays.slice(0, n) }).map((e) => beatOfEvent(e, b)), beatOfBoard(before, b, m)]) if (x) got.push({ ...x, n });
      at = after as typeof at; was = b;
    });
    return { got, full };
  };
  const games = [5, 6, 7, 8].map(play);
  it("count what the plays say, and never twice the same", () => {
    for (const { got, full } of games) {
      expect(got.length).toBeGreaterThan(12);
      for (const b of got) {
        const k = countOf(full.plays.slice(0, b.n)), s = b.side!, num = Number(b.text.match(/^\d+/)?.[0]);
        if (/^td-/.test(b.id)) expect(num).toBe(k.tds[s]); if (/^sack-/.test(b.id)) expect(num).toBe(k.sacks[s]); if (/^takeaway-/.test(b.id)) expect(num).toBe(k.takes[s]);
        if (/^third-long/.test(b.id)) expect(num).toBeGreaterThanOrEqual(10);
        expect(b.text).not.toMatch(/undefined|null|NaN/);
      }
      for (const once of ["first-points", "sack-3", "fourth-quarter", "third-quarter", "one-score-late", "td-1"]) expect(got.filter((b) => b.id === once).length, once).toBeLessThanOrEqual(once === "td-1" ? 2 : once === "sack-3" ? 2 : 1);
    }
  });
  it("come up in real games in every family, and every channel has its own name for each", () => {
    expect(new Set(games.flatMap((x) => x.got.map((b) => familyOf(b.id)))).size).toBe(8);
    const ids = Object.keys(BEATS) as BeatId[];
    for (const p of AIR_PACKS) { const names = ids.map((i) => beatName(i, p)); expect(new Set(names).size, p).toBe(ids.length); for (const x of names) expect(x.length, x).toBeLessThanOrEqual(28); }
    for (const i of ids) expect(new Set(AIR_PACKS.map((p) => beatName(i, p))).size, i).toBe(3);
  });
});
describe("the scorebugs", () => {
  it("say a flag, a try, an event and the final inside the machine, with no box beside it", () => {
    const teams = [g.home, g.away] as [typeof g.home, typeof g.away], bug = bugState({ seen: { ...seen, phase: "play", quarter: 2, clock: 58, down: 3, dist: 4, ballOn: 85, periodOver: false } as never, teams, records: ["1-0", "0-1"], playClock: 24 });
    const draw = (tv: "tw" | "sc" | "colossus", more: object) => renderToString(<Scorebug bug={bug} teams={teams} colors={matchupColors(...teams)} theme={getTheme("regular", 0, "zuno", tv)} cond={cond} event={null} reduced={false} {...more} />).replace(/<!-- -->/g, "").replace(/<\/b><b[^>]*>/g, "");
    for (const tv of AIR_PACKS) {
      expect(draw(tv, { flag: true })).toContain("Flag");
      const news = draw(tv, { event: { id: 3, rank: 1, ms: 5000, queuedAt: 0, payload: { kind: "interception", size: "panel", side: 0, title: "Intercepted", how: "J. Barr, 20 yards" } } });
      expect(news).toContain("Intercepted"); expect(news).toContain("J. Barr, 20 yards");
      for (const box of ["tv-fact", "tv-big"]) expect(news).not.toContain(box);
      expect(draw(tv, { bug: { ...bug, final: true } })).toContain("Final");
    }
  });
});
describe("the acts", () => {
  const acts = (tv: "tw" | "sc" | "colossus") => { const s = show(tv); return [...kinds(pregame(s, v, "full")), ...kinds(halftime(s, v, seen, "full", [], (r) => buildNextScript(r.spec, null)).filter((x) => (x.payload as { lane?: string }).lane !== "replay")), ...kinds(quarterBreak(s, v, seen, 3, "full", [])), ...kinds(finalShow(s, v, seen, performersBest(), "full"))].filter((d) => d.kind === "hall"); };
  const performersBest = () => Number(Object.keys(v.stats)[0]);
  it("come in every part of the game, and on no other channel", () => {
    const all = acts("colossus").map((d) => d.kind === "hall" && d.act);
    for (const a of ["oath", "saga", "weigh", "fire", "relic", "gates"]) expect(all).toContain(a);
    expect(all[all.length - 1]).toBe("gates");
    // The other two have acts of their own, and none of these.
    const named = (tv: "tw" | "sc") => [...new Set(acts(tv).map((d) => d.kind === "hall" && d.act))];
    expect(named("tw")).toEqual(["poll", "clips", "raid"]); expect(named("sc")).toEqual(["rundown", "signoff"]);
  });
  it("only say what the game says", () => {
    for (const tv of AIR_PACKS) for (const d of acts(tv)) {
      const s = show(tv), stage = { show: s, teams: s.teams, colors: matchupColors(...s.teams) } as never;
      if (d.kind !== "hall") continue;
      if (d.score) expect(d.score).toEqual(g.score);
      const html = renderToString(<Hall s={stage} d={d} />).replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
      for (const l of d.lines) if (d.act === "poll") expect(l.weigh![0] + l.weigh![1]).toBe(100); else if (d.act !== "weigh") expect(html).toContain(l.text); else expect(l.weigh![l.side]).toBeGreaterThanOrEqual(l.weigh![l.side ? 0 : 1]);
    }
  });
});
