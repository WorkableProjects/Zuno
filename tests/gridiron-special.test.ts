/** Special teams plays: the book, the coach's own, fakes, returns, and flags the coach decides. */
import { describe, expect, it } from "vitest";
import { createCustomPlay, customPlaysOf, draftFromBuiltIn, duplicateCustomPlay, exportCustomPlaysJson, importCustomPlaysJson, newCustomPlayDraft, parseCustomPlays, SPECIAL_CATALOG, type CustomSpecialPlay } from "../src/games/gridiron/gmCustomPlays";
import { createGame, decideFlag, flagChoice, nextDecision, step, type GameState, type PlayRecord, type StepInput } from "../src/games/gridiron/gmEngine";
import { generateLeague } from "../src/games/gridiron/gmLeague";
import { getSpecialPlays } from "../src/games/gridiron/gmPlaybook";
import { lineup } from "../src/games/gridiron/gmPhysics";
import { sanitizeCustomPlays } from "../src/game-files/schema/gridiron";
import { snapInput } from "../src/games/gridiron/gmSnap";
import { callOf, fakeSnap, kickEdge, pickSpecial, rankSpecial, type KickSit } from "../src/games/gridiron/gmSpecial";
import { checkPlan } from "../src/games/gridiron/sim/plan/build";
import { bookFor, checkSpecial, flipSpecial, kicks, specialById, standard, USES, type SpecialPlan } from "../src/games/gridiron/sim/plan/special";
import { giveJob, jobsFor, moveTo, repairSpecial, setAim, setFake, setSwap } from "../src/games/gridiron/plays/editSpecial";
import { readSpecial } from "../src/games/gridiron/plays/specialData";
import { runPlay } from "../src/games/gridiron/sim/play/run";
import type { PlayResult } from "../src/games/gridiron/sim/play/result";
import { auditLog, fake, jolt, kick, sampled } from "./gridironSim";

const L = generateLeague(11);
const game = (seed: number, more: Partial<Parameters<typeof createGame>[0]> = {}) => createGame({ home: L.teams[1], away: L.teams[2], players: L.players, seed, ...more });
/** Play on until a decision of this kind comes up. */
function until(kind: string, seed = 5, more = {}): GameState {
  for (let s = seed; s < seed + 40; s++) { const g = game(s, more); for (let i = 0; i < 300 && g.phase !== "final"; i++) { if (nextDecision(g).kind === kind) return g; step(g); } }
  throw new Error(`no ${kind}`);
}

describe("the book", () => {
  it("has a legal choice for every kind, and turned round they are still legal", () => {
    for (const use of USES) {
      expect(bookFor(use).length, use).toBeGreaterThan(3);
      for (const { plan } of bookFor(use)) {
        expect(checkSpecial(plan), plan.id).toEqual([]);
        expect(checkSpecial(flipSpecial(plan)), `${plan.id} flipped`).toEqual([]);
        expect(flipSpecial(flipSpecial(plan))).toEqual(plan);
        expect(readSpecial(JSON.parse(JSON.stringify(plan))), plan.id).toEqual(plan);
        if (plan.fake) expect(checkPlan(fakeSnap(plan, standard("puntret")).off.plan).filter((i) => i.code !== "noball"), plan.id).toEqual([]);
      }
    }
    expect(new Set(SPECIAL_CATALOG.map((p) => p.id)).size).toBe(SPECIAL_CATALOG.length);
  });
  const sit: KickSit = { down: 4, dist: 8, ballOn: 40, quarter: 2, clock: 500, lead: 0, aggression: 50, onside: false, fakes: true };
  it("calls what the moment asks for", () => {
    expect(rankSpecial("punt", { ...sit, ballOn: 58 })[0].plan.aim?.kind).toMatch(/high|corner/);
    expect(rankSpecial("punt", { ...sit, ballOn: 5 })[0].plan.id).toBe("st-punt-max");
    expect(rankSpecial("punt", sit).some((x) => x.plan.fake)).toBe(false);
    expect(rankSpecial("punt", { ...sit, dist: 2 }).some((x) => x.plan.fake)).toBe(true);
    expect(rankSpecial("kickret", { ...sit, onside: true })[0].plan.id).toBe("st-kickret-hands");
    expect(rankSpecial("kickoff", sit).some((x) => x.plan.aim?.kind === "onside")).toBe(false);
    const share = (shown: number) => { const l = rankSpecial("fgblock", { ...sit, ballOn: 70, shown }); return l.find((x) => x.plan.id === "st-fgblock-safe")!.weight / l.reduce((n, x) => n + x.weight, 0); };
    expect(share(1)).toBeGreaterThan(share(0) * 3);
    let fakes = 0;
    for (let s = 0; s < 600; s++) if (pickSpecial("punt", { ...sit, dist: 1 + (s % 10) }, s).plan.fake) fakes++;
    expect(fakes).toBeGreaterThan(0);
    expect(fakes / 600).toBeLessThan(0.03);
    expect(kickEdge(standard("punt"), standard("puntret"))).toMatchObject({ yards: 0, back: 0, spread: 0, blocked: 0 });
  });
});

describe("your own", () => {
  it("can be made for every kind, saved, copied, shared and read back", () => {
    let plays: ReturnType<typeof customPlaysOf> = [];
    for (const use of USES) {
      const r = createCustomPlay(plays, newCustomPlayDraft("special", plays, use));
      if (!r.ok) throw new Error(JSON.stringify(r.errors));
      expect(r.play.id).toMatch(/^custom-st-/);
      plays = r.plays;
    }
    const d = createCustomPlay(plays, draftFromBuiltIn("st-punt-fake-pass", plays)!);
    if (!d.ok) throw new Error(JSON.stringify(d.errors));
    plays = d.plays;
    const back = parseCustomPlays(JSON.parse(JSON.stringify(plays)));
    expect(back.dropped).toEqual([]);
    expect(back.changed).toBe(false);
    expect(back.plays).toEqual(plays);
    expect(sanitizeCustomPlays(JSON.parse(JSON.stringify(plays))).problems).toEqual([]);
    expect(importCustomPlaysJson(exportCustomPlaysJson(plays)).merged.length).toBe(plays.length);
    expect(duplicateCustomPlay(plays, plays[0].id).ok).toBe(true);
    const listed = getSpecialPlays({ customPlays: plays });
    expect(listed.filter((p) => p.origin === "custom").length).toBe(plays.length);
    expect(listed.filter((p) => p.origin === "custom" && p.use === "punt").length).toBe(2);
  });
  it("turns away damaged ones and broken rules", () => {
    const p = standard("punt");
    expect(readSpecial({ ...p, players: p.players.slice(1) })).toBeNull();
    expect(readSpecial({ ...p, use: "dropkick" })).toBeNull();
    const bad: SpecialPlan = { ...p, players: p.players.map((m, i) => (i === 9 || i === 10 || i === 6 ? { ...m, at: { x: m.at.x, y: -4 } } : m)) };
    const issue = checkSpecial(bad)[0];
    expect(issue.code).toBe("line");
    expect(checkSpecial(repairSpecial(bad, issue)!.plan)).toEqual([]);
    expect(createCustomPlay([], { ...newCustomPlayDraft("special"), special: bad }).ok).toBe(false);
  });
  it("lets every man be told every job he may have, and stays playable", () => {
    for (const use of USES) for (let i = 0; i < 11; i++) for (const k of jobsFor(standard(use), i)) expect(giveJob(standard(use), i, k).players[i].job.do).toBe(k);
    for (const use of ["punt", "fg", "pat"] as const) for (const kind of ["run", "pass"] as const) {
      const f = setFake(standard(use), kind);
      expect(checkSpecial(f), `${use} ${kind}`).toEqual([]);
      expect(f.fake!.passer === null).toBe(kind === "run");
      expect(checkSpecial(setFake(f, "none"))).toEqual([]);
      expect(setFake(f, "none").fake).toBeUndefined();
    }
    expect(checkSpecial(setAim(standard("kickoff"), { kind: "onside" }))).toEqual([]);
    expect(checkSpecial(setAim(setAim(standard("kickoff"), { kind: "onside" }), { kind: "deep" }))).toEqual([]);
    const rev = setSwap(standard("kickret"), "reverse");
    expect(checkSpecial(rev)).toEqual([]);
    expect(setSwap(rev, null).swap).toBeUndefined();
    expect(moveTo(standard("kickoff"), 3, { x: 0, y: 10 }).players[3].at.y).toBe(25);
  });
});

describe("in a game", () => {
  it("runs the play that was called, for both sides", () => {
    const g = until("fourth");
    const [k, r] = [callOf(specialById("st-punt-high")!), callOf(specialById("st-puntret-wall")!)];
    const rec = step(g, { fourth: "punt", kick: k, ret: r })!;
    expect(rec.spec.kick).toEqual(k);
    expect(rec.spec.ret).toEqual(r);
    const own = createCustomPlay([], { ...newCustomPlayDraft("special"), name: "Moon Ball" });
    if (!own.ok) throw new Error("no play");
    const p = (own.play as CustomSpecialPlay).plan;
    const g2 = until("fourth", 9);
    const rec2 = step(g2, { fourth: "punt", kick: callOf(p) })!;
    expect(rec2.spec.playName).toBe("Moon Ball");
    const input = snapInput(g2, rec2.spec, 1)!;
    expect(input.input.kicks?.kick.id).toBe(p.id);
  });
  it("scores a fake as the snap it is", () => {
    const seen = new Set<string>();
    for (const id of ["st-punt-fake-run", "st-punt-fake-pass", "st-fg-fake-pass", "st-fg-fake-run"]) for (let s = 0; s < 14; s++) {
      const g = until("fourth", 100 + s * 3);
      const [team, from, dist] = [g.poss, g.ballOn, g.dist];
      const rec = step(g, { fourth: id.includes("fg") ? "fg" : "punt", kick: callOf(specialById(id)!) })!;
      if (rec.spec.outcome.kind === "penalty") continue;
      expect(rec.spec.special).toBeNull();
      expect(rec.spec.fake).toBe(id.includes("fg") ? "fg" : "punt");
      const y = rec.spec.outcome.yards;
      seen.add(rec.spec.outcome.kind);
      if (rec.spec.outcome.touchdown || rec.after!.phase !== "play") continue;
      const got = y >= dist && rec.spec.outcome.kind !== "interception";
      expect(rec.after!.poss, rec.text).toBe(got ? team : 1 - team);
      if (got) expect(rec.after!.ballOn).toBe(from + y);
    }
    expect(seen.size).toBeGreaterThan(2);
    for (let s = 0; s < 12; s++) {
      const g = until("pat", 60 + s * 5);
      const [k, was] = [g.poss, g.score[g.poss]];
      const rec = step(g, { pat: "kick", kick: callOf(specialById("st-pat-fake-run")!) })!;
      expect(rec.spec.outcome.kind).toBe("twopoint");
      expect(g.score[k] - was).toBe(rec.spec.outcome.good ? 2 : 0);
    }
  });
  it("shows what they line up in without giving away the call or moving the game", () => {
    const g = until("fourth", 5);
    const before = JSON.stringify([g.rs, g.plays.length, g.clock, g.down]);
    const look = lineup(g)!;
    expect(["go", "punt", "fg"]).toContain(look.kind);
    expect(JSON.stringify([g.rs, g.plays.length, g.clock, g.down])).toBe(before);
  });
});

describe("a flag that is yours", () => {
  const result = (yards: number, flag: { name: string; on: "off" | "def"; yards: number }): PlayResult => ({
    outcome: { kind: "run", yards, carrierIdx: 6, tacklerIdx: 5 }, seconds: 5, outOfBounds: false, spotY: 26, ruling: null, alt: null, check: null, assist: -1,
    facts: { flags: [{ by: 2, ...flag }], move: null, carrier: 6 } as unknown as PlayResult["facts"],
  });
  const at = (side: 0 | 1, seed = 3): GameState => { const g = until("play", seed); g.userTeam = side; g.down = 2; g.dist = 10; g.ballOn = 40; g.running = false; return g; };
  const run: StepInput["off"] = { formation: "Singleback", personnel: "11", type: "run", concept: "Inside Zone", gap: "A", side: 1 };
  const snapIt = (g: GameState, r: PlayResult): PlayRecord => step(g, { off: run, def: { pkg: "Base", call: "Zone", shell: "Cover 3" }, forced: r })!;
  it("asks the side that was wronged, and does what it says", () => {
    for (const take of [true, false]) {
      const g = at(0);
      g.poss = 1;
      snapIt(g, result(12, { name: "Offensive holding", on: "off", yards: 10 }));
      const ask = flagChoice(g)!;
      expect(ask).toMatchObject({ side: 0, on: "off", advice: "accept" });
      const rec = decideFlag(g, take ? "accept" : "decline")!;
      expect(flagChoice(g)).toBeNull();
      expect(g.plays[g.plays.length - 1]).toBe(rec);
      expect([g.down, g.dist, g.ballOn]).toEqual(take ? [2, 20, 30] : [1, 10, 52]);
      expect(!!rec.spec.outcome.declined).toBe(!take);
      expect(g.team[1].penalties).toBe(take ? 1 : 0);
    }
  });
  it("never asks about the other side's choice, or when nobody is coaching", () => {
    const g = at(0);
    g.poss = 0;
    snapIt(g, result(12, { name: "Offensive holding", on: "off", yards: 10 }));
    expect(flagChoice(g)).toBeNull();
    const w = at(0);
    w.userTeam = null;
    w.poss = 1;
    snapIt(w, result(12, { name: "Offensive holding", on: "off", yards: 10 }));
    expect(flagChoice(w)).toBeNull();
  });
  it("asks about every flag on the other side: before the snap, after a score, after a takeaway, on kicks", () => {
    // Offside: turned down, it is the same down at the same place, and he keeps his dice.
    let seen = 0;
    for (let seed = 1; seed < 400 && seen < 6; seed++) {
      for (const take of [true, false]) {
        const g = at(0, seed);
        g.poss = 0;
        g.rules = { ...g.rules, penaltyRate: 3 };
        const rec = step(g, { off: run, def: { pkg: "Base", call: "Zone", shell: "Cover 3" }, ask: true })!;
        const pen = rec.spec.outcome.penalty;
        if (!pen || pen.on !== "def" || !["Offside", "Encroachment", "Neutral zone infraction"].includes(pen.name)) { if (pen?.on === "off") expect(flagChoice(g)).toBeNull(); break; }
        expect(flagChoice(g)).toMatchObject({ side: 0, on: "def", advice: "accept" });
        const said = decideFlag(g, take ? "accept" : "decline")!;
        expect([g.down, g.dist, g.ballOn]).toEqual(take ? [2, 5, 45] : [2, 10, 40]);
        expect(!!said.spec.outcome.penalty?.waved).toBe(!take);
        if (!take) seen++;
      }
    }
    expect(seen).toBeGreaterThan(2);
    // On a touchdown the staff would keep the points. Taunting after one is walked off on the kickoff.
    const score = (name: string, on: "off" | "def", more: object) => { const r = result(60, { name, on, yards: 15 }); (r.outcome as { touchdown?: boolean }).touchdown = true; Object.assign(r.facts.flags[0], more); return r; };
    const td = at(0); td.poss = 0;
    snapIt(td, score("Facemask", "def", { autoFirst: true }));
    expect(flagChoice(td)).toMatchObject({ advice: "decline" });
    const talk = at(1); talk.poss = 0;
    snapIt(talk, score("Taunting", "off", { after: true }));
    expect(flagChoice(talk)).toMatchObject({ side: 1, advice: "accept" });
    const said = decideFlag(talk, "accept")!;
    expect(said.spec.outcome.penalty).toMatchObject({ later: true });
    expect(talk.kickShift).toBe(-15);
    while (talk.phase !== "kickoff") step(talk);
    expect(step(talk)!.ballOn).toBe(talk.rules.kickoffSpot - 15);
    expect(talk.kickShift).toBe(0);
  });
  it("keeps one record and carries on as if the other never happened", () => {
    const g = at(0);
    g.poss = 1;
    const n = g.plays.length;
    snapIt(g, result(2, { name: "Offensive holding", on: "off", yards: 10 }));
    expect(flagChoice(g)!.advice).toBe("accept");
    decideFlag(g, "decline");
    expect(g.plays.length).toBe(n + 1);
    for (let i = 0; i < 400 && g.phase !== "final"; i++) step(g);
    expect(g.phase).toBe("final");
  });
});

describe("in the physics", () => {
  it("plays every one through with the ball accounted for", async () => {
    const J = await jolt();
    const bad: string[] = [];
    let n = 0;
    for (const use of USES) for (const { plan } of sampled(bookFor(use), (d) => d.weight <= 0.5)) {
      const s = 3 + (n++ % 4);
      const ours = kicks(use);
      const kind = plan.aim?.kind === "onside" || plan.id === "st-kickret-hands" ? "onside" : use === "puntret" ? "punt" : use === "kickret" ? "kickoff" : use === "fgblock" ? "fg" : use;
      if (use === "pat" && !plan.fake) continue;
      const { log, result } = runPlay(J, plan.fake ? fake(plan, standard(use === "punt" ? "puntret" : "fgblock"), s) : kick(kind, s, use === "fg" || use === "fgblock" ? 70 : 35, ours ? { kick: plan } : { ret: plan }), 0);
      if (result.facts.stuck) bad.push(`${plan.id} stuck`);
      for (const x of auditLog(log)) bad.push(`${plan.id} ${x}`);
      if (!log.events.some((e) => e.kind === "whistle")) bad.push(`${plan.id} no whistle`);
    }
    expect(bad).toEqual([]);
  }, 300_000);
});

