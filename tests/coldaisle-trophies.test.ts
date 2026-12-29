import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLATINUM_ROWS, TROPHY_ROWS } from "../src/lib/trophyData";

const design = readFileSync(new URL("../docs/datacentre/Zuno Datacentre game plan.md", import.meta.url), "utf8");
const table = design.split("## 200 trophies")[1].split("## Look, UI")[0];
const expected = [...table.matchAll(/^\| (\d+) \| (.*?) \| (.*?) \| (Bronze|Silver|Gold) \|$/gm)].map(([, number, sourceName, text, metal]) => {
  const flags = sourceName.match(/\((hidden|missable)(?:, (?:hidden|missable))*\)/)?.[0] ?? "";
  const marks = flags.replace(/[()]/g, "").split(", ").filter(Boolean);
  const name = sourceName.replace(/ \((?:hidden|missable)(?:, (?:hidden|missable))*\)/, "").replace(":imageGen:", "Image Gen");
  const hard = ["Know It All", "Jack of All Trades", "Every Time Zone", "Signal From Orbit", "The Original"].includes(name);
  return { number: Number(number), name: name === "Hands On" ? "Hands On Deck" : name, text, metal: metal.toLowerCase(), marks: `${marks.includes("hidden") ? "h" : ""}${marks.includes("missable") ? "m" : ""}${hard ? "x" : ""}` };
});
const rows = TROPHY_ROWS.coldaisle;

describe("Cold Aisle trophies", () => {
  it("matches the design in order and has the specified totals", () => {
    expect(expected).toHaveLength(199);
    expect(rows).toHaveLength(199);
    expect(PLATINUM_ROWS.coldaisle).toEqual(["ca-platinum", "Technological Singularity"]);
    expect(rows.map(([, , name, description, , tier, marks = ""], i) => ({ number: i + 1, name, text: description, metal: tier, marks }))).toEqual(expected);
    expect(rows.filter((row) => row[5] === "bronze")).toHaveLength(100);
    expect(rows.filter((row) => row[5] === "silver")).toHaveLength(77);
    expect(rows.filter((row) => row[5] === "gold")).toHaveLength(22);
    expect(rows.filter((row) => row[6]?.includes("h"))).toHaveLength(24);
    expect(rows.filter((row) => row[6]?.includes("m"))).toHaveLength(16);
  });

  it("uses permanent valid unique ids, names, moments, and plain punctuation", () => {
    const ids = rows.map(([id]) => id);
    expect(ids.every((id) => /^ca-[a-z0-9-]{1,21}$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(199);
    expect(rows.every(([id, moment, , description, goal]) => id === moment && goal === 1 && !description.includes("—"))).toBe(true);
    expect(new Set(rows.map(([, , name]) => name.toLowerCase())).size).toBe(199);
  });
});
