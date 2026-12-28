/**
 * All style sheets of Zuno end up on one page. A game's class that is also the name of something in the console gets dressed as that: a season's
 * mark once became a friend's notification and lay as a grey card over a whole replay. So a plain name belongs to one side only, and the name of
 * an animation to one sheet.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("../src/", import.meta.url).pathname, GAME = "games/gridiron/";
const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(".css")).map((f) => ({ name: f.replaceAll("\\", "/"), css: readFileSync(join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));
describe("the names in the style sheets", () => {
  it("of Gridiron GM are not names of the rest of Zuno", () => {
    const plain = (css: string) => [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(",")).map((s) => s.trim().match(/^\.([\w-]+)$/)?.[1]).filter((x): x is string => !!x);
    const ours = new Set(files.filter((f) => f.name.startsWith(GAME)).flatMap((f) => plain(f.css))), theirs = new Set(files.filter((f) => !f.name.startsWith(GAME)).flatMap((f) => plain(f.css)));
    expect(ours.size).toBeGreaterThan(500); expect(theirs.size).toBeGreaterThan(300);
    expect([...ours].filter((x) => theirs.has(x))).toEqual([]);
  });
  it("of registered variables are used by nobody else: one that is a length somewhere throws away every plain number", () => {
    const all = (readdirSync(root, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(css|tsx?)$/.test(f)).map((name) => ({ name, text: readFileSync(join(root, name), "utf8") }));
    const own = all.flatMap((f) => (f.name.endsWith(".css") ? [...f.text.matchAll(/@property\s+(--[\w-]+)/g)].map((m) => ({ v: m[1], dir: f.name.startsWith(GAME) ? GAME : f.name.slice(0, f.name.lastIndexOf("/") + 1) })) : []));
    expect(own.length).toBeGreaterThan(1);
    for (const { v, dir } of own) expect(all.filter((f) => !f.name.startsWith(dir) && new RegExp(`${v}(?![\\w-])`).test(f.text)).map((f) => f.name), v).toEqual([]);
  });
  it("of animations mean one thing", () => {
    const seen = new Map<string, Map<string, string>>();
    for (const f of files) for (const m of f.css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)) { const at = seen.get(m[1]) ?? new Map(); at.set(f.name, m[2].replace(/[\s;]+/g, "")); seen.set(m[1], at); }
    expect(seen.size).toBeGreaterThan(300);
    expect([...seen].filter(([, at]) => new Set(at.values()).size > 1).map(([name, at]) => `${name}: ${[...at.keys()].join(", ")}`)).toEqual([]);
  });
});
