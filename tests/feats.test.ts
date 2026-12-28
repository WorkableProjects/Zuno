import { describe, expect, it } from "vitest";
import { blackjackFeats, drawFeats, feudFeats, headbandsFeats, jeopardyFeats, liarFeats, rpgFeats, type FeudView, type HbView, type LiarView, type Night, type RpgView } from "../src/lib/feats/party";
import type { BjOnline, Hand } from "../src/games/blackjack/bjEngine";
import type { DrawOnline } from "../src/games/drawit/drawEngine";
import { createSession, sessionReducer, type SessionAction } from "../src/games/jeopardy/jeopardyEngine";
import { TROPHY_ROWS } from "../src/lib/trophyData";
import { GM_TROPHIES } from "../src/games/gridiron/gmTrophies";
import { NFL_CLUBS } from "../src/games/gridiron/nfl/clubs";
import { KW_TROPHIES } from "../src/games/kithward/kwTrophies";
import { FEATS } from "../src/games/tidewater/twData";

const seen: Record<string, Set<string>> = {};
const note = (game: string, ids: string[]) => { (seen[game] ??= new Set()); ids.forEach((i) => seen[game].add(i)); return ids; };

describe("blackjack", () => {
  const hand = (cards: string[], result: Hand["result"], o: Partial<Hand> = {}): Hand => ({ cards: cards as Hand["cards"], bet: 10, done: true, doubled: false, split: false, result, payout: result === "win" ? 20 : result === "blackjack" ? 25 : result === "push" ? 10 : 0, ...o });
  const table = (o: Partial<BjOnline>): BjOnline => ({ phase: "betting", timeLeft: 0, round: 1, rounds: 10, minBet: 10, pays: "3:2", hitsSoft17: false, players: [{ id: "a", name: "A", chips: 100 }, { id: "b", name: "B", chips: 100 }], bets: {}, hands: {}, dealer: [], dealerTotal: 18, turn: null, canSplit: false, log: [], endedEarly: false, shuffles: 0, ...o });
  const n: Night = {};
  const round = (r: number, hands: Hand[], chips: number, o: Partial<BjOnline> = {}, night = n, before = chips) => {
    const a = table({ round: r, players: [{ id: "a", name: "A", chips: before }, { id: "b", name: "B", chips: 90 }] });
    blackjackFeats(null, a, "a", night);
    return note("blackjack", blackjackFeats(a, table({ round: r, phase: "results", hands: { a: hands }, players: [{ id: "a", name: "A", chips }, { id: "b", name: "B", chips: 90 }], ...o }), "a", night));
  };
  it("knows a natural, a double, a split, a small win and a big one", () => {
    expect(round(1, [hand(["AS", "KS"], "blackjack")], 115)).toContain("bj-natural");
    expect(round(2, [hand(["5S", "6S", "KS"], "win", { doubled: true })], 125)).toContain("bj-double");
    expect(round(3, [hand(["8S", "KS"], "win", { split: true }), hand(["8D", "KD"], "win", { split: true })], 135)).toContain("bj-split");
    expect(round(4, [hand(["2S", "KS"], "win")], 145)).toContain("bj-twelve");
    expect(round(5, [hand(["2S", "3S", "4S", "5S", "6S"], "win")], 155, { dealerTotal: 20 })).toEqual(expect.arrayContaining(["bj-five", "bj-beat-20"]));
    expect(round(6, [hand(["9S", "KS"], "win")], 400)).toContain("bj-triple");
    for (let r = 7; r < 10; r++) expect(round(r, [hand(["9S", "KS"], "win")], 410)).not.toContain("bj-no-bust");
    expect(round(10, [hand(["9S", "KS"], "win")], 420)).toEqual(expect.arrayContaining(["bj-no-bust", "bj-lead"]));
  });
  it("brings somebody back from the last bet, and only without a loss on the way", () => {
    const back: Night = {};
    round(1, [hand(["9S", "KS"], "win")], 20, {}, back, 10);
    for (let r = 2; r < 5; r++) expect(round(r, [hand(["9S", "KS"], "win")], 60, {}, back, 40)).not.toContain("bj-last-chip");
    expect(round(5, [hand(["9S", "KS"], "win")], 90, {}, back, 70)).toContain("bj-last-chip");
    const no: Night = {};
    round(1, [hand(["9S", "KS"], "win")], 20, {}, no, 10);
    round(2, [hand(["9S", "KS"], "lose")], 30, {}, no, 40);
    for (let r = 3; r < 8; r++) expect(round(r, [hand(["9S", "KS"], "win")], 60, {}, no, 40)).not.toContain("bj-last-chip");
  });
});

describe("jeopardy", () => {
  const cats = Array.from({ length: 3 }, (_, c) => ({ id: `c${c}`, name: `C${c}`, questions: Array.from({ length: 5 }, (_, q) => ({ id: `c${c}q${q}`, value: (q + 1) * 200, prompt: "p", answer: "a", dailyDouble: c === 2 && q === 4 })) }));
  const file = { content: { categories: cats, finalJeopardy: { mode: "always", enabled: true, category: "x", clue: "p", answer: "a" }, settings: {} }, settings: {} } as never;
  const play = (winner: (i: number) => number, o: { wrongFirst?: number; allIn?: boolean; finalRight?: boolean } = {}) => {
    const n: Night = {}, out: string[] = [];
    let s = createSession([{ name: "A", members: [] }, { name: "B", members: [] }], true);
    const go = (a: SessionAction) => { const was = s; s = sessionReducer(file, s, a); out.push(...jeopardyFeats(was, s, null, n, 15)); };
    out.push(...jeopardyFeats(null, s, null, n, 15));
    cats.flatMap((c) => c.questions.map((q) => [c.id, q.id] as const)).forEach(([categoryId, questionId], i) => {
      go({ type: "open", categoryId, questionId });
      const t = winner(i);
      if (s.dailyDouble) { go({ type: "ddTeam", team: t }); go({ type: "ddWager", wager: o.allIn ? 1e6 : 200 }); go({ type: "ddLock" }); }
      if (o.wrongFirst === i) go({ type: "mark", team: 1 - t, mark: -1 });
      go({ type: "mark", team: t, mark: 1 });
      go({ type: "revealAnswer" });
      go({ type: "backToBoard" });
    });
    go({ type: "startFinal" });
    if (s.phase === "final") {
      s.teams.forEach((x, i) => go({ type: "finalWager", team: i, wager: o.allIn ? Math.max(0, x.score) : 0 }));
      go({ type: "finalNext" }); go({ type: "finalNext" });
      s.teams.forEach((_, i) => go({ type: "finalMark", team: i, mark: o.finalRight === false ? 0 : 1 }));
    }
    go({ type: "finish" });
    return note("jeopardy", out);
  };
  it("sees a perfect board, a category, a lead and a Daily Double", () => {
    const all = play(() => 0, { allIn: true });
    expect(all).toEqual(expect.arrayContaining(["jeo-opener", "jeo-perfect", "jeo-category", "jeo-lead", "jeo-daily", "jeo-true-daily", "jeo-all-in"]));
    expect(all).not.toContain("jeo-comeback");
  });
  it("sees a comeback, and no perfect board after a wrong answer", () => {
    const r = play((i) => (i < 6 ? 0 : 1), { wrongFirst: 1, finalRight: false });
    expect(r).toContain("jeo-comeback");
    for (const x of ["jeo-perfect", "jeo-opener", "jeo-lead"]) expect(r).not.toContain(x);
  });
});

describe("headbands", () => {
  const man = (id: string, o = {}) => ({ id, solved: false, solvedOrder: null as number | null, byHost: false, removed: false, questions: 9, guesses: 0, ...o });
  const game = (n: Night, me: object, others = 2, all = true) => {
    const rest = Array.from({ length: others }, (_, i) => man(`x${i}`)), a: HbView = { phase: "play", players: [man("a"), ...rest] };
    const b: HbView = { phase: "play", players: [man("a", { solved: true, solvedOrder: 1, guesses: 2, ...me }), ...rest] }, c: HbView = { phase: "over", players: b.players.map((p) => ({ ...p, solved: all || p.solved })) };
    return note("headbands", [...headbandsFeats(null, a, "a", n), ...headbandsFeats(a, b, "a", n), ...headbandsFeats(b, c, "a", n)]);
  };
  it("sees how somebody got there", () => {
    const n: Night = {};
    expect(game(n, { guesses: 1, questions: 3 })).toEqual(expect.arrayContaining(["head-one-guess", "head-five", "head-opener"]));
    expect(game(n, { guesses: 1, questions: 0 })).toContain("head-no-questions");
    expect(game(n, { guesses: 1, questions: 6 })).toEqual(expect.arrayContaining(["head-three-row", "head-clean-night"]));
    expect(game({}, { questions: 22 }, 5)).toEqual(expect.arrayContaining(["head-long-way", "head-everybody"]));
    expect(game({}, { byHost: true, guesses: 0, questions: 0 })).not.toContain("head-no-questions");
  });
  it("loses the clean night with one that was not", () => {
    const n: Night = {};
    game(n, { guesses: 4 });
    for (let i = 0; i < 4; i++) expect(game(n, { guesses: 1, questions: 2 })).not.toContain("head-clean-night");
  });
});

describe("liar", () => {
  const view = (o: Partial<LiarView>): LiarView => ({ phase: "vote", round: 0, turnIndex: 0, rounds: 1, storytellerId: null, lieIndex: null, votes: null, scores: {}, scoring: true, endedEarly: false, ...o });
  const turn = (n: Night, i: number, teller: string, votes: Record<string, number>, me = "a") => note("liar", liarFeats(view({ turnIndex: i }), view({ phase: "reveal", turnIndex: i, storytellerId: teller, lieIndex: 1, votes }), me, n));
  it("sees both sides of a lie", () => {
    const n: Night = {};
    expect(turn(n, 0, "a", { b: 0, c: 2, d: 0 })).toContain("liar-opener");
    expect(turn(n, 1, "b", { a: 1, c: 0, d: 0 })).toEqual(expect.arrayContaining(["spottedLie", "liar-only-one"]));
    turn(n, 2, "c", { a: 1, b: 1 });
    expect(turn(n, 3, "d", { a: 1, b: 1 })).toContain("liar-three-row");
    expect(turn(n, 4, "a", { b: 0, c: 2, d: 0 })).toContain("liar-twice");
    expect(note("liar", liarFeats(view({ phase: "reveal" }), view({ phase: "done", scores: { a: 5, b: 1 } }), "a", n))).toEqual(expect.arrayContaining(["liar-winner", "liar-perfect"]));
    expect(turn({}, 0, "a", { b: 1, c: 0, d: 0 })).toContain("liar-one-away");
    const caught: Night = {};
    expect(turn(caught, 0, "a", { b: 1, c: 1, d: 1 })).toContain("liar-all-caught");
    turn(caught, 1, "b", { a: 1, c: 1 }); turn(caught, 2, "a", { b: 0, c: 0 });
    expect(liarFeats(view({ phase: "reveal" }), view({ phase: "done", scores: { a: 5, b: 1 } }), "a", caught)).not.toContain("liar-perfect");
  });
});

describe("rock paper gamble", () => {
  const view = (o: Partial<RpgView>): RpgView => ({ phase: "select", players: [{ id: "a", name: "A", coins: 100 }, { id: "b", name: "B", coins: 100 }, { id: "c", name: "C", coins: 50 }], startingMoney: 100, result: null, bomb: null, event: null, endedEarly: false, match: 1, duel: null, ...o });
  const at = (a: number, b = 100) => [{ id: "a", name: "A", coins: a }, { id: "b", name: "B", coins: b }, { id: "c", name: "C", coins: 50 }];
  const duel = (score: Record<string, number>, o = {}) => ({ challenger: "a", challengee: "b", wager: 0, score, last: null, round: 1, ...o });
  const fight = (n: Night, winner: "a" | "b", o: { behind?: boolean; loser?: number; allIn?: boolean; after?: number; backers?: string[] } = {}) => {
    const loser = winner === "a" ? "b" : "a", out: string[] = [];
    const steps = [view({}), view({ phase: "betting", duel: duel({}, { wager: o.allIn ? 100 : 0 }), players: at(o.allIn ? 0 : 100) }), view({ phase: "duel", duel: duel(o.behind ? { [loser]: 2 } : {}) }),
      view({ phase: "results", duel: duel({ [winner]: 3, [loser]: o.loser ?? 0 }), players: at(o.after ?? 200), result: { winner, loser, void: false, pool: 0, delta: {}, backers: o.backers ?? [] } }), view({ players: at(o.after ?? 200) })];
    for (let i = 1; i < steps.length; i++) out.push(...rpgFeats(steps[i - 1], steps[i], "a", n));
    return note("rpg", out);
  };
  it("sees how a duel was won", () => {
    const n: Night = {};
    expect(fight(n, "a")).toEqual(expect.arrayContaining(["rpg-duel", "rpg-clean"]));
    expect(fight(n, "a", { behind: true, loser: 2 })).toContain("rpg-from-two");
    expect(fight(n, "a", { allIn: true })).toContain("rpg-all-in");
    expect(fight(n, "a")).toContain("rpg-unbeaten");
    expect(note("rpg", rpgFeats(view({}), view({ phase: "over", players: at(400) }), "a", n))).toContain("rpg-lead");
    expect(fight({}, "b", { backers: ["a"] })).toContain("rpg-bet");
  });
  it("climbs out of a hole, cuts a wire and thinks alike", () => {
    const n: Night = {};
    fight(n, "b", { after: 5 });
    for (let i = 0; i < 4; i++) expect(fight(n, "a", { after: 9 })).not.toContain("rpg-last-chip");
    expect(fight(n, "a")).toContain("rpg-last-chip");
    expect(note("rpg", rpgFeats(view({ phase: "bomb", bomb: { by: "b", target: "a" } as never }), view({ event: { id: 1, kind: "bomb", tone: "good", title: "", text: "" } }), "a", {}))).toEqual(["rpg-bomb"]);
    const t: Night = {}, out: string[] = [];
    let was = view({});
    for (let r = 1; r <= 3; r++) { const now = view({ phase: "duel", duel: duel({}, { round: r, last: { winner: null, picks: {}, reason: "same" } }) }); out.push(...rpgFeats(was, now, "a", t)); was = now; }
    expect(note("rpg", out)).toEqual(["rpg-ties"]);
  });
});

describe("draw it", () => {
  const view = (o: Partial<DrawOnline>): DrawOnline => ({ phase: "draw", round: 1, rounds: 3, drawer: "a", timeLeft: 80, drawSeconds: 80, mask: [], reveal: null, turnPoints: {}, turnKey: 1, players: ["a", "b", "c", "d"].map((id) => ({ id, name: id, score: 0 })), chat: [], endedEarly: false, ...o });
  const turn = (n: Night, k: number, drawer: string, who: string[], me = "a", left = 60, colors = 3) => {
    const out: string[] = [], pts = (l: string[]) => Object.fromEntries(l.map((x) => [x, 10]));
    let was = view({ turnKey: k, drawer, timeLeft: 79 });
    who.forEach((_, i) => { const now = view({ turnKey: k, drawer, timeLeft: left - i, turnPoints: pts(who.slice(0, i + 1)) }); out.push(...drawFeats(was, now, me, n, colors)); was = now; });
    out.push(...drawFeats(was, { ...was, phase: "reveal" }, me, n, colors));
    return note("drawit", out);
  };
  it("sees good drawings, and the other kind", () => {
    const n: Night = {};
    expect(turn(n, 1, "a", ["b", "c", "d"], "a", 77, 1)).toEqual(expect.arrayContaining(["draw-everybody", "draw-five-seconds", "draw-one-color"]));
    turn(n, 2, "a", ["b", "c", "d"]);
    expect(turn(n, 3, "a", ["b", "c", "d"])).toEqual(expect.arrayContaining(["draw-clean-night", "draw-perfect-night"]));
    expect(turn({}, 1, "a", [])).toContain("draw-nobody");
    const g: Night = {};
    expect(turn(g, 1, "b", ["a", "c"])).toContain("draw-guess");
    turn(g, 2, "c", ["a"]);
    expect(turn(g, 3, "d", ["a", "b"])).toContain("draw-first-always");
  });
});

describe("survey feud", () => {
  const board = (open: number[], n = 4) => Array.from({ length: n }, (_, i) => (open.includes(i) ? { text: "x", points: 10, by: "a" } : null));
  const view = (open: number[], o: Partial<FeudView> = {}): FeudView => ({ phase: "guess", strikes: 0, maxStrikes: 3, round: 1, board: board(open), ...o });
  const play = (n: Night, round: number, order: number[], strikes = 0) => {
    const out: string[] = [];
    let was = view([], { round });
    order.forEach((_, i) => { const now = view(order.slice(0, i + 1), { round, strikes: i ? strikes : 0 }); out.push(...feudFeats(was, now, "a", n)); was = now; });
    out.push(...feudFeats(was, view([0, 1, 2, 3], { phase: "roundEnd", round, strikes }), "a", n));
    return note("feud", out);
  };
  it("sees good answers, close calls and a good night", () => {
    const n: Night = {};
    expect(play(n, 1, [0, 1, 2, 3])).toEqual(expect.arrayContaining(["feud-top", "feud-first-try", "feud-opener", "feud-three-row"]));
    expect(play(n, 2, [1, 0, 2, 3])).toContain("feud-twice-clean");
    expect(play(n, 3, [1, 0, 2, 3], 2)).toEqual(expect.arrayContaining(["feud-last-strike", "feud-every-board"]));
    expect(play({}, 1, [1, 2, 3], 3)).toContain("feud-one-left");
  });
});

describe("every trophy", () => {
  /** Reported by the screens themselves, in moments that were there before. */
  const OLD: Record<string, string[]> = { jeopardy: ["boardCleared", "finalPlayed", "jeo-built"], headbands: ["guessedIdentity"], liar: ["fooledRoom"], rpg: ["wonLocal"], blackjack: ["hit21"], drawit: ["guessed"], feud: ["cleared", "sweep"] };
  it("of a party game has been earned above, by its own moment", () => {
    for (const [g, old] of Object.entries(OLD)) for (const [, moment, label] of TROPHY_ROWS[g]) expect([...(seen[g] ?? []), ...old], `${g}: ${label}`).toContain(moment);
  });
  it("of a game with saves has something that says when it is earned", () => {
    const live = ["touchdown", "gameWon", "comebackWin", "titleWon", "rookieTitle", "mythicCaught", "archiveLegendary", "collectionClaimed"], has = new Set([...live, ...Object.keys(GM_TROPHIES), ...NFL_CLUBS.map((c) => `nfl-${c.abbr.toLowerCase()}`), ...Object.keys(KW_TROPHIES), ...FEATS.map((f) => `feat:${f.id}`)]);
    for (const g of ["gridiron", "tidewater", "kithward"]) for (const [, moment, label] of TROPHY_ROWS[g]) expect(has.has(moment), `${g}: ${label}`).toBe(true);
    // And nothing is reported that no trophy listens for.
    for (const id of Object.keys(GM_TROPHIES)) expect(TROPHY_ROWS.gridiron.some((r) => r[1] === id), id).toBe(true);
    for (const id of Object.keys(KW_TROPHIES)) expect(TROPHY_ROWS.kithward.some((r) => r[1] === id), id).toBe(true);
  });
});

describe("the shelf", () => {
  it("sorts by what is newest, rarest and closest, and follows five at most", async () => {
    const { sortTrophies } = await import("../src/components/console/TrophyList");
    const { ACHIEVEMENTS } = await import("../src/lib/achievements");
    const { FOLLOW_MAX, marked, toggleMark } = await import("../src/lib/following");
    const defs = ACHIEVEMENTS.filter((a) => a.gameType === "gridiron"), p = { "gridiron-win": { count: 1, at: 5 }, "gm-snow": { count: 1, at: 9 }, "gridiron-td-50": { count: 49 } };
    expect(sortTrophies(defs, p, "date").slice(0, 2).map((a) => a.id)).toEqual(["gm-snow", "gridiron-win"]);
    expect(sortTrophies(defs, p, "closest")[0].id).toBe("gridiron-td-50");
    expect(sortTrophies(defs, p, "rarity").slice(0, 4).every((a) => a.hard || a.tier === "platinum")).toBe(true);
    for (const a of defs.slice(0, 7)) toggleMark("follow", a.id);
    expect(marked("follow")).toEqual(defs.slice(2, 7).map((a) => a.id));
    expect(marked("follow").length).toBe(FOLLOW_MAX);
    toggleMark("follow", defs[3].id);
    expect(marked("follow")).not.toContain(defs[3].id);
  });
});
