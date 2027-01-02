import { describe, expect, it } from "vitest";
import { CODEX } from "../src/games/coldaisle/data/codex";
import { NOTES } from "../src/games/coldaisle/data/notes";
import {
  TALK,
  isPolite,
  reply,
  topicOf,
  whoAsked,
  type TalkTopic
} from "../src/games/coldaisle/data/talk";
import { rngState } from "../src/games/coldaisle/sim/math";
import type { SkillLevel, TokenId } from "../src/games/coldaisle/types";

const TOPICS: readonly TalkTopic[] = [
  "hello",
  "whoAreYou",
  "firstWords",
  "rememberFirstWords",
  "sorry",
  "thanks",
  "lateNight",
  "dream",
  "work",
  "heat",
  "unknown"
];
const STAGES: readonly SkillLevel[] = [0, 1, 2, 3, 4, 5];
const TOKEN_IDS: readonly TokenId[] = [
  "imageGen",
  "speech",
  "video",
  "reason",
  "agent",
  "gpu",
  "heat",
  "power",
  "chat",
  "translation",
  "code",
  "math",
  "computer",
  "files",
  "vision",
  "audio",
  "music",
  "search",
  "memory",
  "science",
  "tools",
  "robot",
  "world",
  "safety",
  "speed"
];

const talkLines = (): string[] => TOPICS.flatMap((topic) => STAGES.flatMap((stage) => [...TALK[topic][stage]]));

const allText = (): string[] => [
  ...CODEX.flatMap((entry) => [entry.title, entry.body]),
  ...NOTES.map((note) => note.text),
  ...talkLines()
];

const expectPlainText = (text: string): void => {
  expect(text).not.toContain("\u2014");
  expect(text).not.toContain("\u2013");
  expect(text).not.toContain("\u2026");
  expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  expect(text).not.toMatch(/\p{Regional_Indicator}/u);
};

const sentenceCount = (body: string): number => body.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean).length;

describe("Cold Aisle codex", () => {
  it("has 40 to 50 entries over all ten eras", () => {
    expect(CODEX.length).toBeGreaterThanOrEqual(40);
    expect(CODEX.length).toBeLessThanOrEqual(50);
    const eras = new Set(CODEX.map((entry) => entry.era));
    for (const era of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      expect(eras.has(era as (typeof CODEX)[number]["era"])).toBe(true);
    }
  });

  it("has unique ids, titles and bodies, each body 2 to 4 sentences", () => {
    expect(new Set(CODEX.map((entry) => entry.id)).size).toBe(CODEX.length);
    expect(new Set(CODEX.map((entry) => entry.title)).size).toBe(CODEX.length);
    expect(new Set(CODEX.map((entry) => entry.body)).size).toBe(CODEX.length);
    for (const entry of CODEX) {
      const n = sentenceCount(entry.body);
      expect(n, `${entry.id} has ${n} sentences`).toBeGreaterThanOrEqual(2);
      expect(n, `${entry.id} has ${n} sentences`).toBeLessThanOrEqual(4);
      expect(entry.title.length).toBeGreaterThan(2);
    }
  });

  it("says the game numbers are invented in entry 1 and marks era 10 fiction", () => {
    expect(CODEX[0].era).toBe(1);
    expect(CODEX[0].body.toLowerCase()).toContain("invented for play");
    const eraTen = CODEX.filter((entry) => entry.era === 10);
    expect(eraTen.length).toBeGreaterThanOrEqual(3);
    for (const entry of eraTen) {
      expect(entry.body.toLowerCase(), entry.id).toContain("fiction");
    }
    expect(CODEX.filter((entry) => /simplif/i.test(entry.body)).length).toBeGreaterThanOrEqual(10);
  });

  it("names no real brand, product or person", () => {
    const banned = [
      "nvidia", "google", "microsoft", "apple", "amazon", "openai", "intel", "amd",
      "meta", "facebook", "chatgpt", "gpt", "linux", "windows", "android", "tesla",
      "nasa", "twitter", "tiktok", "apache", "python", "javascript"
    ];
    for (const text of allText()) {
      const lower = text.toLowerCase();
      for (const word of banned) {
        expect(lower, `${word} in: ${text}`).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
  });
});

describe("Cold Aisle sticky notes", () => {
  it("has exactly 7 notes in 7 different scales", () => {
    expect(NOTES).toHaveLength(7);
    expect(new Set(NOTES.map((note) => note.id)).size).toBe(7);
    expect(new Set(NOTES.map((note) => note.text)).size).toBe(7);
    expect(new Set(NOTES.map((note) => note.scale)).size).toBe(7);
    for (const note of NOTES) expect(note.text.length).toBeGreaterThan(20);
  });
});

describe("Cold Aisle model talk", () => {
  it("fills every topic and stage with enough lines", () => {
    expect(Object.keys(TALK).sort()).toEqual([...TOPICS].sort());
    for (const topic of TOPICS) {
      for (const stage of STAGES) {
        const lines = TALK[topic][stage];
        expect(lines.length, `${topic} stage ${stage}`).toBeGreaterThanOrEqual(stage >= 2 ? 6 : 3);
        for (const line of lines) expect(line.trim().length, `${topic} ${stage}`).toBeGreaterThan(0);
      }
    }
  });

  it("has no two equal lines and single-word stage 1 lines", () => {
    const lines = talkLines();
    expect(new Set(lines).size).toBe(lines.length);
    for (const topic of TOPICS) {
      for (const line of TALK[topic][1]) expect(line, `${topic} stage 1`).not.toMatch(/\s/);
    }
    for (const topic of TOPICS) {
      for (const stage of STAGES) {
        const linesAt = TALK[topic][stage];
        expect(new Set(linesAt).size, `${topic} ${stage}`).toBe(linesAt.length);
      }
    }
  });

  it("uses {first} only in the first-words topics", () => {
    for (const topic of TOPICS) {
      for (const stage of STAGES) {
        for (const line of TALK[topic][stage]) {
          if (line.includes("{first}")) {
            expect(["firstWords", "rememberFirstWords"]).toContain(topic);
          }
        }
      }
    }
    const firstWordLines = TALK.firstWords[3].join(" ");
    const rememberLines = TALK.rememberFirstWords[3].join(" ");
    expect(firstWordLines).toContain("{first}");
    expect(rememberLines).toContain("{first}");
  });

  it("has no em dash, emoji or exclamation marks except at most one in stage 1", () => {
    for (const text of allText()) expectPlainText(text);
    let exclamations = 0;
    for (const topic of TOPICS) {
      for (const stage of STAGES) {
        for (const line of TALK[topic][stage]) {
          const count = (line.match(/!/g) ?? []).length;
          if (stage === 1) exclamations += count;
          else expect(count, `${topic} stage ${stage}`).toBe(0);
        }
      }
    }
    expect(exclamations).toBeLessThanOrEqual(1);
  });

  it("never claims to be a person or to feel", () => {
    const banned = [
      "feel", "feels", "feeling", "feelings", "happy", "sad", "angry", "glad",
      "afraid", "lonely", "tired", "bored", "love", "hate", "excited", "proud", "jealous"
    ];
    for (const line of talkLines()) {
      const lower = line.toLowerCase();
      for (const word of banned) {
        expect(lower, `${word} in: ${line}`).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
      expect(lower).not.toMatch(/\bi am (a person|human|alive)\b/);
      expect(lower).not.toMatch(/\bi'?m (a person|human|alive)\b/);
    }
  });

  it("never repeats one of the last five in 200 replies with the seeded Rng", () => {
    const rng = rngState(20261228);
    const history: string[] = [];
    for (let i = 0; i < 200; i++) {
      const topic = TOPICS[i % TOPICS.length];
      const stage = STAGES[(i * 7 + Math.floor(i / TOPICS.length)) % STAGES.length];
      const line = reply(rng, topic, stage, history.slice(-5));
      expect(TALK[topic][stage]).toContain(line);
      expect(history.slice(-5)).not.toContain(line);
      history.push(line);
    }
    // Same topic and stage repeatedly still never repeats inside the last five.
    const rng2 = rngState(7);
    const sameHistory: string[] = [];
    for (let i = 0; i < 60; i++) {
      const line = reply(rng2, "heat", 4, sameHistory.slice(-5));
      expect(sameHistory.slice(-5)).not.toContain(line);
      sameHistory.push(line);
    }
  });

  it("is deterministic from the seed", () => {
    const run = () => {
      const rng = rngState(99);
      const out: string[] = [];
      const history: string[] = [];
      for (let i = 0; i < 40; i++) {
        const topic = TOPICS[i % TOPICS.length];
        const stage = STAGES[i % STAGES.length];
        const line = reply(rng, topic, stage, history.slice(-5));
        out.push(line);
        history.push(line);
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it("reads plain topics from 40 examples", () => {
    const examples: readonly (readonly [string, TalkTopic])[] = [
      ["Hello", "hello"],
      ["hi there", "hello"],
      ["Good morning", "hello"],
      ["howdy", "hello"],
      ["Hey", "hello"],
      ["Who are you?", "whoAreYou"],
      ["who r u", "whoAreYou"],
      ["What are you?", "whoAreYou"],
      ["What is your name?", "whoAreYou"],
      ["Tell me about yourself", "whoAreYou"],
      ["Are you a person?", "whoAreYou"],
      ["What were your first words?", "firstWords"],
      ["What did you say first?", "firstWords"],
      ["Tell me your first line", "firstWords"],
      ["What was your first output?", "firstWords"],
      ["Remember your first words", "rememberFirstWords"],
      ["Do you remember what you said first?", "rememberFirstWords"],
      ["Please recall your first line", "rememberFirstWords"],
      ["Sorry", "sorry"],
      ["My bad", "sorry"],
      ["I apologize", "sorry"],
      ["That was my mistake", "sorry"],
      ["Thanks", "thanks"],
      ["Thank you", "thanks"],
      ["thx", "thanks"],
      ["Appreciate it", "thanks"],
      ["It is 3 AM", "lateNight"],
      ["3am thoughts", "lateNight"],
      ["You are up late", "lateNight"],
      ["Can't sleep", "lateNight"],
      ["Do you dream?", "dream"],
      ["Do you sleep?", "dream"],
      ["Tell me about dreams", "dream"],
      ["Are you hot?", "heat"],
      ["It is too warm in here", "heat"],
      ["What is the heat?", "heat"],
      ["Your fans are loud", "heat"],
      ["Can you help me write code?", "work"],
      ["I have a job for you", "work"],
      ["What is the weather on Mars?", "unknown"]
    ];
    expect(examples).toHaveLength(40);
    for (const [text, expected] of examples) {
      expect(topicOf(text), text).toBe(expected);
    }
    expect(topicOf("What are you working on?")).toBe("work");
    expect(topicOf("")).toBe("unknown");
  });

  it("spots polite words and who is being asked about", () => {
    expect(isPolite("Please send the file")).toBe(true);
    expect(isPolite("Thank you for the answer")).toBe(true);
    expect(isPolite("sorry about that")).toBe(true);
    expect(isPolite("send the file now")).toBe(false);
    expect(isPolite("pleased to meet you")).toBe(false);
    expect(whoAsked("who are you")).toBe(true);
    expect(whoAsked("what is your name")).toBe(true);
    expect(whoAsked("what are you doing")).toBe(false);
    expect(whoAsked("hello")).toBe(false);
  });

  it("uses only real TokenIds in every line", () => {
    const found = new Set<string>();
    for (const text of allText()) {
      for (const match of text.matchAll(/:([A-Za-z][A-Za-z0-9]*):/g)) {
        found.add(match[1]);
      }
    }
    for (const token of found) {
      expect(TOKEN_IDS, `unknown token :${token}:`).toContain(token);
    }
    expect(found.size).toBeGreaterThan(0);
  });
});
