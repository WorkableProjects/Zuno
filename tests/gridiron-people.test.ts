import { describe, expect, it } from "vitest";
import { advance, newCareer, simWeek } from "../src/games/gridiron/gmCareer";
import { answerPress, closePress, conferenceOf, factsOf, pressState } from "../src/games/gridiron/gmPress";
import { clothInk, COACH_SHELVES, headLook, inventLook, myLook, PRESETS, readLook, weightOfLook } from "../src/games/gridiron/gmCoachLook";
import { Bosses } from "../src/games/gridiron/field3d/bosses";
import { acting, Body, type Act } from "../src/games/gridiron/field3d/life";
import { asItStands, nextAround } from "../src/games/gridiron/broadcast/around";
import { makeShow } from "../src/games/gridiron/broadcast/director";
import { leagueGame, otherGames, scoreAt } from "../src/games/gridiron/broadcast/league";
import { conditions, getTheme } from "../src/games/gridiron/broadcast/themes";
import { snapView } from "../src/games/gridiron/broadcast/view";
import { createGame, step } from "../src/games/gridiron/gmEngine";
import { computeStandings, recordText } from "../src/games/gridiron/gmLeague";
import { crewBook } from "../src/games/gridiron/shell/League";
import { BIT, BITS, bitShot } from "../src/games/gridiron/field3d/coachBits";
import { draftFilm, signingFilm, type Film } from "../src/games/gridiron/gmFilms";
import { Flag, followTo, lookOf, postAt, POSTS, signalsAt } from "../src/games/gridiron/field3d/referees";
import { FIELD } from "../src/games/gridiron/field3d/look";
import { refereeAct, REFEREE_SPEAKS, REVIEW, sceneLength } from "../src/games/gridiron/field3d/scenePlan";

describe("what a coach looks like", () => {
  it("is always the same for the same man, and different for others", () => {
    expect(inventLook(7, "Dutch")).toEqual(inventLook(7, "Dutch"));
    expect(new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(inventLook("x", i)))).size).toBeGreaterThan(55);
  });
  it("puts right whatever a save got wrong and keeps the rest", () => {
    const l = readLook({ skin: 99, age: "old", hair: "mohawk", hat: "beanie", card: false, voice: 3.4 }, 1);
    expect(l.skin).toBe(7);
    expect(l.hat).toBe("beanie");
    expect(l.card).toBe(false);
    expect(l.voice).toBe(3);
    expect(l.hair).toBe(inventLook(1).hair);
    expect(readLook(PRESETS[0].look, 5)).toEqual(PRESETS[0].look);
    expect(readLook(null, 5)).toEqual(inventLook(5));
  });
  it("can be changed everywhere, and every choice has a name", () => {
    const keys = COACH_SHELVES.flatMap((s) => s.pieces.flatMap((p) => (p.tint ? [p.key, p.tint] : [p.key])));
    expect(new Set(keys).size).toBe(Object.keys(inventLook(1)).length);
    for (const p of COACH_SHELVES.flatMap((s) => s.pieces)) for (const o of p.options ?? []) expect(p.names?.[o], `${p.key} ${o}`).toBeTruthy();
    for (let i = 0; i < 40; i++) { const w = weightOfLook(inventLook("w", i)); expect(w).toBeGreaterThan(130); expect(w).toBeLessThan(330); }
    expect(clothInk("first", ["#112233", "#445566"])).toBe("#112233");
  });
  it("gives every club its own man, and yours to you", () => {
    const c = newCareer({ seed: 3, teamId: 2, coachName: "Dutch", slot: 1 });
    expect(headLook(c, c.teams[2])).toEqual(myLook(c));
    expect(headLook(c, c.teams[3])).not.toEqual(headLook(c, c.teams[4]));
    c.coachLook = PRESETS[3].look;
    expect(headLook(c, c.teams[2])).toBe(PRESETS[3].look);
  });
  it("moves like a man whatever he does", () => {
    for (const act of ["ear", "card", "sign", "nod", "chin", "palms", "fist", "shrug", "poke", "shoulder", "slam", "write", "shake"] as Act[]) for (const t of [0, 0.5, 1.7, 9]) {
      const q = acting(act, t, 0.4);
      expect(q.flat().every(Number.isFinite)).toBe(true);
      for (const x of q) expect(Math.hypot(...x)).toBeCloseTo(1, 5);
    }
    expect(Bosses).toBeTruthy();
  });
});

describe("seven officials", () => {
  const s = { x: 50, z: 24, dir: 1 as const };
  it("are seven different people, the same in every game that crew works", () => {
    expect(new Set(POSTS.map((p) => JSON.stringify(lookOf(p, 3)))).size).toBe(7);
    expect(lookOf("line", 3)).toEqual(lookOf("line", 3));
  });
  it("stand where they belong, and on the goal line when it is close", () => {
    expect(postAt(s, "ref").x).toBeLessThan(50);
    expect(postAt(s, "down").z).toBeLessThan(0);
    expect(postAt(s, "line").z).toBeGreaterThan(FIELD.wide);
    for (const dir of [1, -1] as const) {
      const goal = dir > 0 ? 110 * 0.9144 : 10 * 0.9144, near = { x: goal - dir * 5, z: 24, dir };
      expect(followTo(near, "down", { x: near.x, z: 24 }).x).toBeCloseTo(goal, 5);
      for (const ball of [goal - dir * 30, goal, goal + dir * 5]) for (const p of ["down", "line", "side", "field"] as const) expect((followTo(near, p, { x: ball, z: 10 }).x - goal) * dir).toBeLessThan(0.01);
    }
  });
  it("keep the play in front of them", () => {
    const men = POSTS.map((p) => { const b = new Body(p, 0, 1, p), g = postAt(s, p); b.put(g.x, g.z, g.yaw); return { p, b }; });
    for (let t = 0; t < 5; t += 1 / 60) for (const { p, b } of men) { b.go({ ...followTo(s, p, { x: 50 + t * 7, z: 24 }), watch: true }, 0); b.update(1 / 60, []); }
    expect(men.find((m) => m.p === "back")!.b.x).toBeGreaterThan(85);
    expect(men.find((m) => m.p === "ref")!.b.x).toBeLessThan(85);
  });
  it("signal what happened", () => {
    const men = POSTS.map((post) => ({ post, x: postAt(s, post).x, z: postAt(s, post).z })), at = { x: 60, z: 2 };
    const says = (kind: string) => signalsAt([{ t: 1, kind: kind as never }], at, men);
    expect([...says("touchdown").values()]).toEqual(["score", "score", "score", "score"]);
    expect(says("incomplete").get("ref")).toBe("wave");
    expect(says("good").get("back")).toBe("score");
    expect([...says("out")]).toEqual([["side", "clock"]]);
    expect([...says("down").values()]).toEqual(["dead"]);
  });
  it("throw a flag that comes down on the field and stays there", () => {
    const f = new Flag();
    f.throw("line", { x: 50, z: 49.5 }, { x: 55, z: 30 });
    let top = 0;
    for (let i = 0; i < 180; i++) { f.update(1 / 60); top = Math.max(top, f.mesh.position.y); }
    expect(top).toBeGreaterThan(2);
    expect(f.mesh.position.y).toBeCloseTo(0.05, 3);
    expect(f.mesh.position.z).toBeLessThan(FIELD.wide);
    f.pick();
    expect(f.out).toBe(false);
  });
  it("look at the screen first, then say it, then show it", () => {
    const c = { key: 1, kind: "review" as const, signal: "wave" as const, words: 12 };
    expect(refereeAct(c, 1)).toBe("monitor");
    expect(refereeAct(c, REVIEW.back + REFEREE_SPEAKS + 1)).toBe("mic");
    expect(refereeAct(c, sceneLength(c) - 0.3)).toBe("wave");
  });
});

describe("press conferences", () => {
  it("only ask about things that happened, for a whole season", () => {
    const c = newCareer({ seed: 11, teamId: 4, coachName: "Dutch", slot: 1 }), seen = new Set<string>(), back: string[] = [];
    let n = 0;
    while (c.phase === "regular" || c.phase === "playoffs") {
      simWeek(c);
      if (c.pressPending) {
        const f = factsOf(c)!, conf = conferenceOf(c)!, mine = f.g.result!.score[f.g.home === c.userTeam ? 0 : 1], theirs = f.g.result!.score[f.g.home === c.userTeam ? 1 : 0];
        expect([f.mine, f.theirs]).toEqual([mine, theirs]);
        expect(conf.questions.length).toBeGreaterThan(0);
        expect(new Set(conf.questions.map((q) => q.id)).size).toBe(conf.questions.length);
        for (const q of conf.questions) {
          expect(q.text).not.toMatch(/undefined|NaN|\{|\bnull\b/);
          expect(q.answers).toHaveLength(4);
          if (q.topic === "win") expect(mine).toBeGreaterThan(theirs);
          if (q.topic === "loss" || q.topic === "goat" || q.topic === "slide") expect(mine).toBeLessThan(theirs);
          if (q.topic === "star" || q.topic === "goat") { const l = f.g.result!.players[q.about!]; expect(c.players[q.about!].teamId).toBe(c.userTeam); expect(l).toBeTruthy(); if (q.topic === "goat") expect(l.pInt + l.fum + (l.fga - l.fgm)).toBeGreaterThan(0); }
          if (q.topic === "injury") expect(f.g.result!.injuries.some((x) => x.playerId === q.about)).toBe(true);
          if (q.topic === "said") back.push(q.text);
          seen.add(q.topic);
        }
        const given = conf.questions.map((q, i) => ({ q, tone: (["fire", "back", "honest", "deflect", "silent"] as const)[(n + i) % 5] }));
        for (const x of given) { const a = answerPress(c, x.q, x.tone); expect(a.effects.length).toBeGreaterThan(0); }
        expect(closePress(c, given)).toBeTruthy();
        expect(c.pressPending).toBe(false);
        n++;
      }
      advance(c);
      if (n > 22) break;
    }
    expect(n).toBeGreaterThan(14);
    expect(seen.size).toBeGreaterThan(4);
    expect(pressState(c).said.length).toBeLessThanOrEqual(60);
    for (const p of Object.values(c.players)) expect(p.morale).toBeLessThanOrEqual(100);
  }, 60000);
});

describe("draft night and signing day", () => {
  const sane = (f: Film) => {
    expect(f.cuts[0].t).toBe(0);
    for (let i = 1; i < f.cuts.length; i++) expect(f.cuts[i].t).toBeGreaterThanOrEqual(f.cuts[i - 1].t);
    for (const s of f.steps) { expect(f.cast).toContain(s.who); expect(s.t * 1000).toBeLessThan(f.ms); }
    for (const w of f.cast) expect(f.steps.some((s) => s.who === w && s.cut)).toBe(true);
    expect(f.cuts.at(-1)!.t * 1000).toBeLessThan(f.ms - 1000);
  };
  it("never shows the same first-round night twice, in any draft", () => {
    for (const seed of [1, 2, 77, 4096]) {
      const all = Array.from({ length: 32 }, (_, i) => draftFilm({ seed, year: 2028, overall: i + 1, round: 1 }));
      expect(new Set(all.map((f) => f.style)).size).toBe(32);
      for (const f of all) { sane(f); expect(f.ms).toBeGreaterThan(16000); expect(f.ms).toBeLessThan(23000); }
    }
  });
  it("gets shorter as the night goes on", () => {
    for (let n = 33; n < 256; n += 7) { const round = Math.ceil(n / 32), f = draftFilm({ seed: 5, year: 2028, overall: n, round }); sane(f); expect(f.ms).toBeLessThan(round > 3 ? 7000 : 13500); }
    expect(draftFilm({ seed: 5, year: 2028, overall: 9, round: 1 })).toEqual(draftFilm({ seed: 5, year: 2028, overall: 9, round: 1 }));
  });
  it("signs every kind of man his own way", () => {
    const all = (["star", "veteran", "favorite", "kid", "solid"] as const).map((mood) => signingFilm({ mood, seed: 3 }));
    all.forEach(sane);
    expect(new Set(all.map((f) => f.cuts[0].line)).size).toBe(5);
    expect(all.every((f) => f.steps.some((s) => s.act === "write") && f.steps.some((s) => s.jersey))).toBe(true);
  });
  it("has a camera and a place for everybody in every coach scene", () => {
    for (const b of BITS) {
      expect(BIT[b].at).toHaveLength(1 + BIT[b].men);
      for (const x of BIT[b].beats) { expect(x.who).toBeLessThanOrEqual(BIT[b].men); expect(x.t).toBeLessThan(BIT[b].long); }
      for (const out of [1, -1] as const) for (const t of [0, 1, 9]) { const s = bitShot(b, t, { x: 50, z: 0 }, out, 1); expect([...s.eye, ...s.target].every(Number.isFinite)).toBe(true); expect((s.eye[2] - 0) * out).toBeGreaterThan(1); }
    }
  });
});

describe("around the league", () => {
  it("adds up, and never tells the same thing twice running", () => {
    const c = newCareer({ seed: 21, teamId: 3, coachName: "Dutch", slot: 1 });
    while (c.week < 9) { simWeek(c); advance(c); }
    const game = c.schedule.find((g) => g.week === c.week && (g.home === 3 || g.away === 3))!, g = createGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed: 5, rules: c.rules });
    for (let i = 0; i < 60; i++) step(g);
    const v = snapView(g), show = makeShow(c, game, getTheme("regular"), conditions(g.weather, 5, 3), 0), league = otherGames(c, game).map((x) => scoreAt(leagueGame(c, x), 1500));
    const table = computeStandings(c.teams, asItStands(c, game, g.score, league));
    let before = "";
    const seen = new Set<string>();
    for (let turn = 0; turn < 30; turn++) {
      const a = nextAround(show, v, g.score, league, turn, before)!;
      expect(a.topic).not.toBe(before);
      before = a.topic;
      seen.add(a.topic);
      expect(a.rows.length).toBeGreaterThan(0);
      expect(`${a.title} ${a.note} ${a.rows.map((r) => `${r.label} ${r.value} ${r.note ?? ""}`).join(" ")}`).not.toMatch(/undefined|NaN|null/);
      if (a.topic === "division" || a.topic === "picture") for (const r of a.rows) expect(r.value).toBe(recordText(table[r.team]));
      if (a.topic === "leaders") { const n = a.rows.map((r) => Number(r.value)); expect([...n].sort((x, y) => y - x)).toEqual(n); }
      if (a.topic === "scores") for (const r of a.rows) expect(league.some((x) => `${x.away} at ${x.home}` === r.label && `${x.score[1]} - ${x.score[0]}` === r.value)).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(5);
    // Nothing the pop-ups do may touch the career.
    expect(c.schedule.find((x) => x.id === game.id)!.result).toBeUndefined();
    const book = crewBook(c);
    expect(book.reduce((n, b) => n + b.games, 0)).toBe(c.schedule.filter((x) => x.result).length);
  }, 60000);
});
