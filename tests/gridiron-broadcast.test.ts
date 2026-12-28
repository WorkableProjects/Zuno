import { parseSoundLevel } from "../src/games/gridiron/gmAmbience";
import { bothHalftimes } from "../src/games/gridiron/gmHalftime";
import { describe, expect, it, vi } from "vitest";
import { gameSeed, newCareer } from "../src/games/gridiron/gmCareer";
import { createGame, fgDistance, step, type GameState, simulateGame } from "../src/games/gridiron/gmEngine";
import { FIELD_H, project, targetCamera } from "../src/games/gridiron/fieldRender";
import { DEFAULT_TEAMS } from "../src/games/gridiron/gmLeague";
import type { Career, ScheduledGame } from "../src/games/gridiron/gmTypes";
import { watch } from "../src/games/gridiron/broadcast/dev/watch";
import { eventItem, finalEvent, rulingEvent, shownScore, timeoutEvent, type BugEvent } from "../src/games/gridiron/broadcast/bugEvents";
import { bugState, liveClock, seenAtPeriod, seenAtSnap, seenLive, type Seen } from "../src/games/gridiron/broadcast/bugState";
import {
  clearSide, isSegment, makeShow, needText, playoffRace, stakes, standingsAfter, teamRows, threeKeys, timeoutCard, twoMinute, type OnAir, type Segment,
} from "../src/games/gridiron/broadcast/director";
import { advanceQueue, clearQueue, emptyQueue, enqueue, queueBusy, queueHolds, queueWake, RANK, skipItem, type NewItem, type Queue } from "../src/games/gridiron/broadcast/eventQueue";
import { leagueGame, scoreAt } from "../src/games/gridiron/broadcast/league";
import { parseSettings, type Level } from "../src/games/gridiron/broadcast/settings";
import { contrast, inkOn, matchupColors } from "../src/games/gridiron/broadcast/situation";
import { airDate, conditions, fieldMarks, gameDate, getTheme, laborDay, pickThemeId, thanksgiving, THEME_IDS, weekHas } from "../src/games/gridiron/broadcast/themes";
import { currentDrive, driveOf, performers, pointsOffTurnovers, quarterYards, redZone, SIDES, snapView, type View } from "../src/games/gridiron/broadcast/view";

// Whole games are played here, hundreds of them; a busy machine needs the time.
vi.setConfig({ testTimeout: 180000 });

const career: Career = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 });
const gameOf = (c: Career, sg: ScheduledGame, over: Partial<Parameters<typeof createGame>[0]> = {}): GameState => createGame({ home: c.teams[sg.home], away: c.teams[sg.away], players: c.players, seed: gameSeed(c, sg), week: sg.week, playoff: !!sg.round, ...over });
const records: [string, string] = ["0-0", "0-0"];

/** Small seeded generator for the tests themselves. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe("event queue", () => {
  const it3 = (rank: 0 | 1 | 2 | 3, ms = 1000, name = String(rank), hold = false): NewItem<string> => ({ rank, ms, hold, payload: name });
  it("plays bigger events first and lets them interrupt smaller ones", () => {
    let q: Queue<string> = enqueue(emptyQueue<string>(), [it3(1, 900, "small")], 0);
    expect(q.active?.item.payload).toBe("small");
    q = enqueue(q, [it3(3, 2500, "big"), it3(2, 1800, "mid")], 100);
    expect(q.active?.item.payload).toBe("big");
    q = enqueue(q, [it3(1, 900, "late")], 200);
    expect(q.active?.item.payload).toBe("big");
    q = advanceQueue(q, 2700);
    expect(q.active?.item.payload).toBe("mid");
    q = advanceQueue(q, 99999);
    expect(queueBusy(q)).toBe(false);
  });
  it("drops old news, skips and clears", () => {
    let q = enqueue(emptyQueue<string>(), [it3(3, 3000, "big", true), { ...it3(1, 900, "stale"), within: 1000 }, it3(0, 500, "card", true)], 0);
    expect(queueHolds(q)).toBe(true);
    q = skipItem(q, 1500);
    expect(q.active?.item.payload).toBe("card");
    expect(queueWake(q)).toBe(2000);
    expect(queueBusy(clearQueue(q))).toBe(false);
  });
  it("clears the on-air segment for an immediate timeout and accepts no duplicate queue spend", () => {
    let q = enqueue(emptyQueue<string>(), [it3(0, 5000, "broadcast", true)], 0);
    expect(q.active?.item.payload).toBe("broadcast");
    q = clearQueue(q);
    expect(q.active).toBeNull();
    expect(queueBusy(q)).toBe(false);
  });
});

describe("scorebug state", () => {
  it("reads as halftime at the end of the 2nd quarter, not 3rd 15:00", () => {
    const c = career;
    const sg = c.schedule.find((g) => g.round === null && g.week === c.week) ?? c.schedule[0];
    const g = createGame({ home: c.teams[sg.home], away: c.teams[sg.away], players: c.players, seed: 3, week: sg.week, playoff: !!sg.round });
    g.quarter = 2;
    g.clock = 0;
    g.phase = "kickoff";
    const seen = seenAtPeriod(g, 3);
    expect(seen.quarter).toBe(3);
    expect(seen.clock).toBeGreaterThan(0);
    const periodOver = bugState({ seen: { ...seen, quarter: 2, clock: 0, periodOver: true }, teams: [g.home, g.away], records: ["0-0", "0-0"] });
    expect(periodOver.period).toBe("2nd");
    expect(periodOver.clock).toBe("0:00");
    expect(periodOver.down).toBe("Halftime");
  });
  it("ends on the true score, clock and down after 1,000 random event sequences", () => {
    const rnd = random(11);
    const pool: Array<{ g: GameState; seen: Seen; events: BugEvent[]; view: View }> = [];
    for (const sg of career.schedule.slice(0, 6)) {
      watch(career, sg, {}, "full", false, (b) => {
        const events = b.items.map((i) => i.payload).filter((p): p is BugEvent => !isSegment(p));
        pool.push({ g: { ...b.g, score: [...b.g.score] } as GameState, seen: b.to, events, view: b.view });
      });
    }
    const all = pool.flatMap((p) => p.events);
    expect(new Set(all.map((e) => e.kind)).size).toBeGreaterThan(10);
    for (let n = 0; n < 1000; n++) {
      const end = pool[Math.floor(rnd() * pool.length)];
      let q: Queue<BugEvent> = emptyQueue();
      let now = 0;
      const extra = [timeoutEvent(0, 2, end.view), rulingEvent("Call stands", "", 1), finalEvent(end.seen, end.view)];
      for (let k = 0, steps = 1 + Math.floor(rnd() * 14); k < steps; k++) {
        const roll = rnd();
        if (roll < 0.65) q = enqueue(q, Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => eventItem(rnd() < 0.15 ? extra[Math.floor(rnd() * 3)] : all[Math.floor(rnd() * all.length)], [1, 2, 4][Math.floor(rnd() * 3)])), now);
        else if (roll < 0.75) q = skipItem(q, now);
        else if (roll < 0.8) q = clearQueue(q);
        now += rnd() * 2500;
        q = advanceQueue(q, now);
        // Whatever is on air, a held score is only ever one the viewer had already seen.
        if (q.active) {
          const shown = shownScore(end.seen.score, q.active.item.payload, (now - q.active.since) / q.active.item.ms);
          expect([end.seen.score, q.active.item.payload.scoreFrom]).toContainEqual(shown);
        }
      }
      q = advanceQueue(q, now + 1e6);
      expect(q.active).toBeNull();
      const bug = bugState({ seen: end.seen, teams: end.view.teams, records });
      expect(shownScore(end.seen.score, q.active, 1)).toEqual(end.g.score);
      expect(bug.teams.map((t) => t.score)).toEqual(end.g.score);
      const a = end.view.plays[end.view.plays.length - 1].after!;
      const rolled = a.quarter !== end.seen.quarter;
      expect(end.seen.clock).toBe(rolled ? 0 : a.clock);
      if (end.seen.phase === "play" && !rolled) expect(bug.down).toBe(`${["", "1st", "2nd", "3rd", "4th"][a.down]} & ${a.ballOn + a.dist >= 100 ? "Goal" : a.dist}`);
    }
  });

  it("never shows a result, a later clock or a new period while a play is running", () => {
    let plays = 0;
    let rolled = 0;
    for (const sg of career.schedule.slice(0, 40)) {
      watch(career, sg, { seed: sg.id * 7919 }, "off", false, ({ before, r, at, vBefore }) => {
        plays++;
        const teams = vBefore.teams;
        const bug = bugState({ seen: at, teams, records });
        expect(bug.teams.map((t) => t.score)).toEqual(before.score);
        expect(bug.final).toBe(false);
        expect(at.quarter).toBe(r.quarter);
        for (const s of SIDES) expect(at.timeouts[s]).toBeLessThanOrEqual(before.timeouts[s]);
        // Swap in a different ending: what is on screen at the snap must not move.
        const twin = { ...r, score: [99, 99] as [number, number], wp: 0, text: "", scoring: !r.scoring, big: !r.big, after: { ...r.after!, score: [99, 99] as [number, number], phase: "final" as const, down: 4, poss: 1 as const } };
        expect(bugState({ seen: seenAtSnap(before, twin, at.timeouts), teams, records })).toEqual(bug);
        // The running clock never passes the real one, and never runs backwards.
        let last = r.clock;
        for (let t = 0; t < 14; t += 0.5) {
          const c = liveClock(r, t);
          expect(c).toBeLessThanOrEqual(last);
          expect(c).toBeGreaterThanOrEqual(r.after!.quarter === r.quarter ? r.after!.clock : 0);
          last = c;
        }
        if (r.after!.quarter !== r.quarter) rolled++;
      });
    }
    expect(plays).toBeGreaterThan(5000);
    expect(rolled).toBeGreaterThan(20);
  });

  it("holds a finished period at 0:00 until its break has been shown", () => {
    let seenBreaks = 0;
    for (const sg of career.schedule.slice(0, 12)) {
      watch(career, sg, {}, "full", false, () => {}, (due, _items, v, seen) => {
        if (due < 2 || due > 5) return;
        seenBreaks++;
        const bug = bugState({ seen: { ...seen, quarter: due - 1, clock: 0, periodOver: true }, teams: v.teams, records });
        expect(bug.clock).toBe("0:00");
        expect(bug.down).toBe(due === 3 ? "Halftime" : due === 5 ? "End of regulation" : due === 2 ? "End of 1st" : "End of 3rd");
        expect(bug.spot).toBe("");
      });
    }
    expect(seenBreaks).toBeGreaterThanOrEqual(36);
  });

  it("marks the play clock, red zone, two-minute look and direction", () => {
    const g = gameOf(career, career.schedule[0]);
    const teams: View["teams"] = [g.home, g.away];
    const s: Seen = { down: 3, dist: 6, ballOn: 84, poss: 1, quarter: 2, clock: 95, score: [3, 7], phase: "play", timeouts: [1, 3], challenges: [2, 2], periodOver: false };
    const b = bugState({ seen: s, teams, records, playClock: 4 });
    expect(b).toMatchObject({ down: "3rd & 6", redZone: true, twoMinute: true, playClockLow: true, playClock: 4, dir: 1, ballX: 94, gainX: 100, clock: "1:35" });
    expect(b.spot).toBe(`${g.home.abbr} 16`);
    expect(b.teams[1].hasBall).toBe(true);
    expect(bugState({ seen: { ...s, quarter: 3 }, teams, records }).dir).toBe(-1);
    expect(bugState({ seen: { ...s, phase: "final" }, teams, records })).toMatchObject({ final: true, down: "", clock: "", ballX: null });
  });
});

describe("director", () => {
  const texts = (s: Segment) => JSON.stringify({ ...s, script: undefined, rec: undefined });

  it("puts every moment of the running order on air across a set of games", () => {
    const kinds = new Set<string>();
    // Overtime comes to about one game in forty: enough of them that it has to happen.
    for (const sg of career.schedule.slice(0, 220)) {
      watch(career, sg, { seed: sg.id * 31, playoff: sg.id % 3 === 0 }, "full", false, (b) => b.items.forEach((i) => kinds.add(i.payload.kind)), (_d, items) => items.forEach((i) => kinds.add(i.payload.kind)));
    }
    for (const k of ["hook", "stakes", "keys", "walkout", "toss", "tradition", "player", "drive", "matchup", "rates", "drive-start", "turnovers", "win-prob", "injury", "replay", "quarter", "half-score", "team-stats", "performers", "overtime", "final-player", "standings", "touchdown", "defensive-touchdown", "safety", "interception", "fumble", "field-goal", "missed-field-goal", "downs", "first-down", "sack", "flag", "red-zone", "lead", "takeover"]) expect(kinds, k).toContain(k);
  });

  it("shows numbers that match the box score, and nothing before it happened, over 200 games", () => {
    let cards = 0;
    for (let n = 0; n < 200; n++) {
      const sg = career.schedule[n];
      watch(career, sg, { seed: 5000 + n }, "full", false, ({ g, r, to, view, items }) => {
        for (const i of items) {
          const s = i.payload;
          if (!isSegment(s)) {
            if (s.scoreFrom) expect(s.scoreFrom[0] + s.scoreFrom[1]).toBeLessThan(g.score[0] + g.score[1]);
            continue;
          }
          cards++;
          expect(texts(s)).not.toMatch(/undefined|NaN|Infinity/);
          if (s.kind === "player") {
            const x = g.stats[s.player.id];
            expect(s.player.line.length).toBeGreaterThan(0);
            for (const m of s.player.line.matchAll(/(-?\d+) yds/g)) expect([x.pYds, x.rYds, x.recYds]).toContain(Number(m[1]));
            const tk = /(\d+) tackle/.exec(s.player.line);
            if (tk) expect(Number(tk[1])).toBe(x.tkl);
          }
          if (s.kind === "win-prob") expect([Math.round(r.wp * 100), Math.round((1 - r.wp) * 100)]).toContain(s.to);
          if (s.kind === "rates" && s.title.startsWith("3rd")) expect(s.rows[0]).toMatchObject({ made: g.team[s.side].thirdConv, of: g.team[s.side].thirdAtt });
          if (s.kind === "drive") expect(s.drive.yards).toBe(to.ballOn - g.drives[g.drives.length - 1].start);
          if (s.kind === "replay") expect(s.rec.n).toBeLessThanOrEqual(r.n);
          if (s.kind === "turnovers") for (const row of s.rows) expect(row.points).toBeLessThanOrEqual(g.score[row.side]);
          if (s.kind === "injury") expect(g.injuries.some((x) => x.playerId === s.player.id && x.name === s.name)).toBe(true);
          if (s.kind === "matchup") expect(s.caught.made).toBeLessThanOrEqual(g.stats[s.off.id].rec);
        }
        expect(view.score).toEqual(g.score);
      }, (_due, items, v, seen) => {
        for (const i of items) {
          const s = i.payload as Segment;
          expect(texts(s)).not.toMatch(/undefined|NaN|Infinity/);
          if (s.kind === "quarter" || s.kind === "half-score") {
            expect(s.total).toEqual(seen.score);
            for (const x of SIDES) expect(s.scores[x].reduce((p, q) => p + q, 0)).toBe(seen.score[x]);
          }
          if (s.kind === "team-stats") expect(s.rows).toEqual(teamRows(v));
        }
      });
    }
    expect(cards).toBeGreaterThan(3000);
  });

  it("counts yards, drives and red zone trips the same way the engine does", () => {
    for (const sg of career.schedule.slice(0, 30)) {
      const { g, view } = watch(career, sg, {}, "off", false, () => {});
      for (const s of SIDES) {
        const qs = Array.from({ length: g.quarter }, (_, q) => quarterYards(view, s, q + 1));
        expect(qs.reduce((a, b) => a + b, 0)).toBe(g.team[s].totalYds);
        const rz = redZone(view, s);
        expect(rz.made).toBeLessThanOrEqual(rz.of);
        expect(pointsOffTurnovers(view, s).won).toBe(g.team[s === 0 ? 1 : 0].turnovers);
      }
      const snaps = view.plays.filter((r) => r.spec.special === null).length;
      expect(view.drives.reduce((n, d) => n + d.plays, 0)).toBe(snaps);
      for (const r of view.plays) if (r.spec.special === null) expect(view.drives[driveOf(r)].team).toBe(r.poss);
      expect(currentDrive(view, seenLive(g))).not.toBeNull();
      expect(performers(view, 3).length).toBe(3);
    }
  });

  it("keeps quiet: Full adds at most twelve minutes, Short at most 5, Off only the scorebug's own events", () => {
    // Flags and injuries stay up long enough to read, so they are counted on their own.
    const notice = (i: NewItem<OnAir>) => ["flag", "injury"].includes(i.payload.kind);
    const added = (level: Level, quick: boolean) => {
      const totals: number[] = [];
      for (let n = 0; n < 40; n++) {
        let ms = 0;
        const add = (items: NewItem<OnAir>[]) => items.forEach((i) => (ms += i.hold && !notice(i) ? i.ms : 0));
        watch(career, career.schedule[n], { seed: 900 + n }, level, quick, (b) => add(b.items), (_d, items) => add(items));
        totals.push(ms / 60000);
      }
      return totals;
    };
    const full = added("full", false);
    // Every board opens with a full transition now, and stays up long enough to be read out loud.
    expect(Math.max(...full)).toBeLessThanOrEqual(12);
    expect(Math.min(...full)).toBeGreaterThan(2);
    expect(Math.max(...added("short", false))).toBeLessThanOrEqual(5);
    expect(Math.max(...added("off", false))).toBeLessThanOrEqual(3); // only scores and turnovers: the highest-scoring game sets it
    const read: number[] = [];
    watch(career, career.schedule[0], { seed: 900 }, "off", false, (b) => b.items.filter(notice).forEach((i) => read.push(i.ms)));
    expect(read.length).toBeGreaterThan(3);
    expect(Math.min(...read)).toBeGreaterThanOrEqual(3000);
    expect(read.reduce((x, y) => x + y, 0) / 60000).toBeLessThanOrEqual(2);
    // Quick mode: nothing between snaps holds up the next call.
    for (const sg of career.schedule.slice(0, 10)) watch(career, sg, {}, "full", true, (b) => expect(b.items.filter((i) => isSegment(i.payload) && i.hold)).toEqual([]));
  });

  it("keeps cards off the ball on every spot, camera and screen size", () => {
    // Stage sizes at 1440, 1024 and 390 px, with the largest card each can show (see segments.css).
    for (const [w, h, cw, ch] of [[1440, 787, 560, 122], [1024, 655, 471, 122], [390, 703, 378, 104]] as const) {
      const vertical = h > w * 1.15;
      const phone = w <= 720;
      const edge = phone ? 6 : Math.min(24, w * 0.016);
      const low = phone ? 6 : Math.min(18, h * 0.02);
      for (const mode of ["follow", "all22", "broadcast"] as const) {
        for (let x = 11; x <= 109; x++) {
          for (let y = 23.58; y <= FIELD_H - 23.58; y += 1) {
            const [sx, sy] = project(targetCamera(mode, w, h, vertical, x, y), w, h, mode, vertical, x, y);
            const left = clearSide(x) === "left" ? edge : w - edge - cw;
            const covered = sx > left - 8 && sx < left + cw + 8 && (phone && clearSide(x) === "right" ? sy > 52 && sy < 60 + ch + 8 : sy > h - low - ch - 8 && sy < h - low + 8);
            expect(covered, `${w} ${mode} ball at ${x}, ${y}`).toBe(false);
          }
        }
      }
    }
  });

  it("never changes the game: the same seed plays out the same at every level", () => {
    const run = (level: Level) => {
      const { g } = watch(career, career.schedule[3], {}, level, false, () => {});
      return { score: g.score, plays: g.plays.length, rs: g.rs, clock: g.clock, stats: g.stats };
    };
    expect(run("full")).toEqual(run("off"));
  });

  it("states stakes, keys and needs that are true", () => {
    const sg = career.schedule[0];
    const show = makeShow(career, sg, getTheme("regular"), conditions("Clear", 1, 1), null);
    const rows = threeKeys(show);
    expect(rows).toHaveLength(3);
    for (const r of rows) expect(r.side === 0 || r.side === 1).toBe(true);
    expect(rows.map((r) => Math.abs(r.a.value - r.b.value))).toEqual([...rows.map((r) => Math.abs(r.a.value - r.b.value))].sort((a, b) => b - a));
    expect(stakes(show).length).toBeGreaterThan(0);
    expect(needText(-3)).toBe("A field goal ties it");
    expect(needText(-7)).toMatch(/tie/);
    expect(needText(-8)).toMatch(/two-point/);
    expect(needText(4)).toBeNull();
    expect(playoffRace(show)).toBeNull();
    const g = gameOf(career, sg);
    const v = snapView(g);
    const seen: Seen = { ...seenLive(g), quarter: 4, clock: 118, score: [20, 24], phase: "play", ballOn: 30, down: 1, dist: 10, poss: 0, timeouts: [2, 0] };
    const tm = twoMinute(show, v, seen, "full")[0].payload as Segment;
    expect(tm).toMatchObject({ kind: "two-minute", needSide: 0, need: "Needs a touchdown", timeouts: [2, 0] });
    expect(timeoutCard(show, seen, 0, 1, "full")).toHaveLength(1);
    expect(timeoutCard(show, { ...seen, quarter: 1 }, 0, 1, "full")).toHaveLength(0);
    const after = standingsAfter(show, { ...seen, phase: "final", score: [27, 24] })!;
    expect(after.rows.find((r) => r.side === 0)?.record).toBe("1-0");
    expect(fgDistance(70)).toBe(47);
  });

  it("gives other games the score they will be recorded with", () => {
    const sg = career.schedule[0];
    const lg = leagueGame(career, sg);
    // The same call the career makes when it plays the rest of the week.
    const g = simulateGame({ home: career.teams[sg.home], away: career.teams[sg.away], players: career.players, seed: gameSeed(career, sg), playoff: !!sg.round, neutral: sg.neutral, week: sg.week, rules: career.rules, halftime: bothHalftimes }).state;
    expect(lg.final).toEqual(g.score);
    expect(scoreAt(lg, 0)).toMatchObject({ score: [0, 0], state: "Q1", final: false });
    expect(scoreAt(lg, 1800).state).toBe("Half");
    expect(scoreAt(lg, 1e6)).toMatchObject({ score: g.score, final: true });
  });
});

describe("packages", () => {
  const years = Array.from({ length: 15 }, (_, i) => 2026 + i);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  it("dates the season from the Thursday after Labor Day", () => {
    expect(iso(gameDate(2026, 1))).toBe("2026-09-10");
    expect(iso(thanksgiving(2026))).toBe("2026-11-26");
    expect(iso(airDate(2026, 12))).toBe("2026-11-26");
    expect(iso(airDate(2026, 1))).toBe("2026-09-13");
    for (const y of years) {
      expect(laborDay(y).getUTCDay()).toBe(1);
      expect(laborDay(y).getUTCDate()).toBeLessThanOrEqual(7);
      expect(gameDate(y, 1).getUTCDay()).toBe(4);
      const bowl = airDate(y, 22);
      expect(bowl.getUTCMonth()).toBe(1);
      expect(bowl.getUTCDate()).toBeLessThanOrEqual(14);
    }
  });
  it("picks the right package for every week from 2026 to 2040", () => {
    const got = { halloween: new Set<number>(), thanksgiving: new Set<number>(), christmas: new Set<number>() };
    for (const year of years) {
      const weeks = Array.from({ length: 18 }, (_, i) => pickThemeId({ year, week: i + 1, today: new Date(2026, 8, 1) }));
      for (const id of ["halloween", "thanksgiving", "christmas"] as const) {
        expect(weeks.filter((x) => x === id), `${id} ${year}`).toHaveLength(1);
        got[id].add(weeks.indexOf(id) + 1);
      }
      expect(weekHas(year, weeks.indexOf("halloween") + 1, new Date(Date.UTC(year, 9, 31)))).toBe(true);
      expect(iso(gameDate(year, weeks.indexOf("thanksgiving") + 1))).toBe(iso(thanksgiving(year)));
      expect(weekHas(year, weeks.indexOf("christmas") + 1, new Date(Date.UTC(year, 11, 25)))).toBe(true);
      expect(weeks.filter((x) => x === "regular")).toHaveLength(15);
      expect((["WC", "DIV", "CONF", "BOWL"] as const).map((round, i) => pickThemeId({ year, week: 19 + i, round }))).toEqual(["wildcard", "divisional", "conference", "bowl"]);
    }
    expect([...got.halloween].sort()).toEqual([8, 9]);
    expect([...got.thanksgiving].sort()).toEqual([12, 13]);
    expect([...got.christmas].sort()).toEqual([16, 17]);
  });
  it("shows St. Patrick's by the device's date, and any package by choice", () => {
    const today = new Date(2027, 2, 17);
    expect(pickThemeId({ year: 2026, week: 3, today })).toBe("stpatricks");
    expect(pickThemeId({ year: 2026, week: 3, today: new Date(2027, 2, 18) })).toBe("regular");
    expect(pickThemeId({ year: 2026, week: 22, round: "BOWL", today })).toBe("bowl");
    for (const id of THEME_IDS) expect(pickThemeId({ year: 2026, week: 3, setting: id })).toBe(id);
    const view = { network: "auto", field: "3d", camera: "behind", zoom: "standard", callKicks: true, callFlags: true, stars: true, tracking: true, around: "all", impact: true, control: "auto", part: "both", rest: "ahead", playCam: "close", hints: true, station: "auto", kickMeter: "multi" };
    expect(parseSettings('{"kickMeter":"classic"}')).toMatchObject({ kickMeter: "classic" });
    expect(parseSettings('{"kickMeter":"none"}')).toMatchObject({ kickMeter: "multi" });
    expect(parseSettings(null)).toEqual({ level: "full", commentary: false, booth: "both", difficulty: "regular", quick: false, ...view });
    // The seasonal dress is not a setting: an old choice of one is let go.
    expect(parseSettings('{"level":"off","quick":true,"theme":"bowl","network":"classic"}')).toEqual({ level: "off", commentary: false, booth: "both", difficulty: "regular", quick: true, ...view, network: "classic" });
    expect(parseSettings('{"level":"x","network":"y","field":"4d","camera":"moon","zoom":1,"quality":null}')).toEqual({ level: "full", commentary: false, booth: "both", difficulty: "regular", quick: false, ...view });
    expect(parseSettings('{"field":"2d","camera":"all22","zoom":"wide","quality":"low"}')).toEqual({ level: "full", commentary: false, booth: "both", difficulty: "regular", quick: false, ...view, field: "2d", camera: "all22", zoom: "wide" });
    expect(parseSettings('{"callKicks":false}')).toMatchObject({ callKicks: false, callFlags: true, stars: true });
    expect(parseSettings("{")).toEqual({ level: "full", commentary: false, booth: "both", difficulty: "regular", quick: false, ...view });
    // How the picture is drawn is not a setting any more: one saved long ago is let go.
    for (const q of ["high", "medium", "low"]) expect(parseSettings(`{"quality":"${q}","v":3}`)).not.toHaveProperty("quality");
    expect(parseSoundLevel(null)).toBe("full");
  });
  it("keeps text readable for all 32 teams in every package", () => {
    const themes = [...THEME_IDS.map((id) => getTheme(id)), getTheme("conference", 1)];
    for (const t of themes) {
      for (const [fg, bg, min] of [[t.plateInk, t.plate, 7], [t.plateSoft, t.plate, 4.5], [t.inkText, t.ink, 7], [t.inkSoft, t.ink, 4.5], [t.lineText, t.line, 4.5], [t.flagText, t.flag, 4.5]] as const) expect(contrast(fg, bg), `${t.name} ${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
      // The line to gain is read against the ink plate and the turf.
      expect(contrast("#FAD63C", t.ink)).toBeGreaterThanOrEqual(7);
      const m = fieldMarks(t);
      for (const turf of ["#2F6B3A", "#2A6134"]) for (const paint of [m.paint, m.numbers, m.lineToGain]) expect(contrast(paint, turf), `${t.name} ${paint}`).toBeGreaterThanOrEqual(3);
    }
    for (const a of DEFAULT_TEAMS) {
      expect(contrast(inkOn(a.colors[0]), a.colors[0]), a.abbr).toBeGreaterThanOrEqual(4.5);
      expect(contrast(inkOn(a.colors[1]), a.colors[1]), a.abbr).toBeGreaterThanOrEqual(4.5);
      for (const b of DEFAULT_TEAMS) {
        if (a === b) continue;
        const [h, v] = matchupColors(a, b);
        for (const p of [h, v]) expect(contrast(p.ink, p.bg), `${a.abbr} ${b.abbr}`).toBeGreaterThanOrEqual(4.5);
        expect(h.bg).not.toBe(v.bg);
      }
    }
  });
  it("gives weather readings that suit the weather", () => {
    for (let s = 0; s < 50; s++) {
      expect(conditions("Snow", s, 15).temp).toBeLessThanOrEqual(32);
      expect(conditions("Rain", s, 15).temp).toBeGreaterThan(32);
      expect(conditions("Wind", s, 5).wind!.mph).toBeGreaterThanOrEqual(6);
      expect(conditions("Wind", s, 5).wind!.mph).toBeLessThanOrEqual(10);
      expect(conditions("Dome", s, 5).wind).toBeNull();
    }
    expect(RANK.takeover).toBeGreaterThan(RANK.segment);
  });
});

describe("time to read", () => {
  it("gives a graphic more time the more there is on it, and the snap waits for it", async () => {
    const { item, readMs } = await import("../src/games/gridiron/broadcast/director");
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ team: i, label: `AAA at BBB${i}`, value: "21-17", note: "4th quarter, 3:12" }));
    const around = (n: number) => ({ kind: "around", lane: "card", side: 0, around: { topic: "scores", title: "Around the league", note: "Right now", rows: rows(n), say: "" }, say: "" }) as never;
    expect(readMs(around(5))).toBeGreaterThan(readMs(around(2)));
    expect(item(around(4), 5200).ms).toBeGreaterThanOrEqual(9000);
    expect(item(around(4), 5200).ms).toBeLessThanOrEqual(11_000);
    expect(item(around(4), 5200).hold).toBe(true);
  });
});

describe("the 3D package", () => {
  it("is a station you can choose, and never the one a game is given by itself", async () => {
    const { STATION_IDS, pickStation } = await import("../src/games/gridiron/broadcast/networks/stations");
    expect(STATION_IDS[0]).toBe("d3");
    const at = (week: number, slot: "early" | "late" | "evening" | "night", setting: "auto" | "d3") => pickStation({ seed: 7, year: 2026, game: { week, id: `g${week}` } as never, slot: slot as never, awayConf: 0, theme: "regular", setting });
    for (let week = 1; week <= 18; week++) for (const slot of ["early", "late", "evening", "night"] as const) {
      expect(at(week, slot, "auto")).not.toBe("d3");
      expect(at(week, slot, "d3")).toBe("d3");
    }
  });
});
