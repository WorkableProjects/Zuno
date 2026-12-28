import { describe, expect, it } from "vitest";
import { STICKERS, stickerName } from "../src/components/social/bits";
import { PALS } from "../src/components/cosmetics/pals";
import { ACHIEVEMENTS, GOD, SOCIAL } from "../src/lib/achievements";
import { cleanChat, cleanMessage, cleanPresence, dayOf, dmId, gameOfRoom, gifFrom, gist, isGifLink, linkify, nextStreak, onlyEmoji, rowsOf, sendMoments, streakNow, wasGhosted, type Chat, type Message } from "../src/lib/socialCore";
import { TROPHY_ROWS } from "../src/lib/trophyData";

const DAY = 86_400_000, noon = new Date(2027, 2, 10, 12).getTime();
const msg = (by: string, at: number, k: Message["k"] = "text", t = "x"): Message => ({ id: `m${at}${by}`, by, at, k, t });
const dm: Chat = { id: "d_a_b", kind: "dm", name: "", at: 1, members: { a: 1, b: 1 }, pins: {}, other: "b" };
const send = (o: Partial<Parameters<typeof sendMoments>[0]>) => sendMoments({ chat: dm, m: msg("a", noon), before: [msg("b", 1)], me: "a", now: noon, seen: noon - 1000, streak: 1, ...o });

describe("messages", () => {
  it("two people have one chat, whoever starts it", () => {
    expect(dmId("b", "a")).toEqual(dmId("a", "b"));
    expect(dmId("Zed", "amy").id).toBe("d_Zed_amy"); // The order the database compares in.
  });
  it("lets only well-formed things in from the network", () => {
    const ok = { by: "a", at: 5, k: "text", t: "hi" };
    expect(cleanMessage("m1", ok)).toEqual({ id: "m1", ...ok });
    for (const bad of [null, 3, {}, { ...ok, k: "html" }, { ...ok, t: "" }, { ...ok, t: "x".repeat(1001) }, { ...ok, by: "" }, { by: "a", at: 5, k: "gif", gif: "https://evil.example/x.gif" }, { by: "a", at: 5, k: "sticker", sticker: "../x" }, { by: "a", at: 5, k: "invite", room: "rpg/x" }]) expect(cleanMessage("m1", bad)).toBeNull();
    expect(cleanMessage("m1", { ...ok, k: "gone" })).toEqual({ id: "m1", by: "a", at: 5, k: "gone" });
    expect(cleanChat("d_a_b", { kind: "dm", at: 1, members: { a: 1, b: 1 } }, "a")).toMatchObject({ other: "b" });
    expect(cleanChat("d_a_b", { kind: "dm", at: 1, members: { b: 1 } }, "a")).toBeNull();
    expect(cleanPresence({ on: "yes", game: "<b>", say: "x".repeat(61) })).toEqual({ on: false, at: 0 });
  });
  it("makes links of web addresses only, and says where they go", () => {
    expect(linkify("see https://www.zuno.example/a?b=1, ok")).toEqual([{ t: "see " }, { href: "https://www.zuno.example/a?b=1", host: "zuno.example", t: "https://www.zuno.example/a?b=1" }, { t: ", ok" }]);
    for (const s of ["javascript:alert(1)", "data:text/html,x", "https://bank.example@evil.example/login"]) expect(linkify(s).some((b) => "href" in b), s).toBe(false);
    expect(linkify("just words")).toEqual([{ t: "just words" }]);
  });
  it("takes GIFs from three places, and turns a Giphy page into its GIF", () => {
    expect(gifFrom("https://giphy.com/gifs/cat-funny-JIX9t2j0ZTN9S")).toBe("https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif");
    expect(gifFrom("https://i.imgur.com/abc.gifv")).toBe("https://i.imgur.com/abc.gif");
    expect(gifFrom("https://media.tenor.com/x/y.gif")).toBe("https://media.tenor.com/x/y.gif");
    expect(gifFrom("https://tenor.com/view/cat-123")).toBeNull();
    for (const bad of ["http://giphy.com/a.gif", "https://giphy.com.evil.example/a.gif", "https://evilgiphy.com/a.gif"]) expect(isGifLink(bad), bad).toBe(false);
  });
  it("knows an emoji from a word", () => {
    for (const e of ["🔥", "👍🏽", "👨‍👩‍👧", "🇺🇸 🏈"]) expect(onlyEmoji(e), e).toBe(true);
    for (const e of ["ok 🔥", "123", "", "🔥🔥🔥🔥", "!"]) expect(onlyEmoji(e), e).toBe(false);
  });
  it("sets runs of messages together and marks each new day", () => {
    const r = rowsOf([msg("a", noon), msg("a", noon + 1000), msg("b", noon + 2000), msg("b", noon + 400_000), msg("b", noon + DAY)]);
    expect(r.map((x) => x.head)).toEqual([true, false, true, true, true]);
    expect(r.map((x) => x.day)).toEqual([true, false, false, false, true]);
    expect(gist(msg("a", 1, "text", "a\n b".repeat(80))).length).toBeLessThanOrEqual(120);
    expect(gameOfRoom("bj/ABCDE")).toBe("blackjack");
  });
});

describe("days in a row", () => {
  it("counts a day once, goes on the day after, and starts again after a gap, across a change of the clocks", () => {
    let m = { streak: 0, day: 0 };
    // Two weeks around the night the clocks go forward in the United States.
    for (let i = 0; i < 14; i++) { const at = new Date(2027, 2, 8 + i, 23, 30).getTime(), n = nextStreak(m, at); expect(n.streak).toBe(i + 1); expect(nextStreak(n, at + 1000).fresh).toBe(false); m = n; }
    expect(streakNow(m, new Date(2027, 2, 22, 9).getTime())).toBe(14);
    expect(streakNow(m, new Date(2027, 2, 23, 9).getTime())).toBe(0);
    expect(nextStreak(m, new Date(2027, 2, 24, 9).getTime()).streak).toBe(1);
    expect(dayOf(new Date(2027, 2, 15).getTime()) - dayOf(new Date(2027, 2, 14).getTime())).toBe(1);
  });
});

describe("social trophies", () => {
  it("come from the message that earns them, and from no other", () => {
    expect(send({})).toEqual(["sent", "dm"]);
    expect(send({ before: [], m: msg("a", noon, "sticker") })).toContain("wave");
    expect(send({ before: [], m: msg("a", noon, "text", "🔥") })).toContain("wave");
    expect(send({ before: [], m: msg("a", noon, "text", "hello") })).not.toContain("wave");
    const at = (h: number) => new Date(2027, 2, 10, h, 30).getTime();
    expect(send({ now: at(3) })).toContain("night"); expect(send({ now: at(6) })).toContain("dawn"); expect(send({ now: at(1) })).toEqual(["sent", "dm"]);
    const mine = [1, 2, 3, 4].map((i) => msg("a", i));
    expect(send({ before: mine })).toContain("five-row"); expect(send({ before: [...mine.slice(1), msg("b", 9), msg("a", 10)] })).not.toContain("five-row");
    expect(send({ seen: noon - 91 * DAY, m: msg("a", noon, "text", "Hey.") })).toContain("hey");
    expect(send({ seen: noon - 80 * DAY, m: msg("a", noon, "text", "Hey.") })).not.toContain("hey"); expect(send({ seen: 0, m: msg("a", noon, "text", "hey") })).not.toContain("hey");
    const g: Chat = { ...dm, id: "g_1", kind: "group", other: undefined };
    expect(send({ chat: { ...g, members: { a: 1 } } })).toContain("alone"); expect(send({ chat: g })).toEqual(["sent"]);
    expect(send({ streak: 7 })).toContain("streak-7"); expect(send({ streak: 30 })).toEqual(expect.arrayContaining(["streak-7", "streak-30"]));
  });
  it("being left on read takes two days and no answer", () => {
    const l = [msg("b", 1), msg("a", noon)];
    expect(wasGhosted(l, "a", noon + 1000, noon + 49 * 3_600_000 + 1000)).toBe(true);
    expect(wasGhosted(l, "a", noon + 1000, noon + 40 * 3_600_000)).toBe(false);
    expect(wasGhosted(l, "a", noon - 1000, noon + 9 * DAY)).toBe(false);
    expect(wasGhosted([...l, msg("b", noon + 5)], "a", noon + 1000, noon + 9 * DAY)).toBe(false);
  });
  it("are 30, with one platinum, and the God trophy does not ask for them", () => {
    const own = ACHIEVEMENTS.filter((a) => a.gameType === SOCIAL), n = (t: string) => own.filter((a) => a.tier === t).length;
    expect([own.length, n("bronze"), n("silver"), n("gold"), n("platinum")]).toEqual([30, 16, 10, 3, 1]);
    expect(TROPHY_ROWS.social.map((r) => r[1])).toEqual(expect.arrayContaining(["dm", "sent", "doors"]));
    expect(GOD.goal).toBe(ACHIEVEMENTS.length - own.length - 1);
  });
});

it("every sticker is somebody who can be drawn, with a name of its own", () => {
  const names = STICKERS.map(([p, m]) => { expect(PALS[p], p).toBeTruthy(); return stickerName(`${p}:${m}`); });
  expect(new Set(names).size).toBe(STICKERS.length);
});
