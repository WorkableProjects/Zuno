import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));
it("has no two modules whose names differ only in capitals: a Mac and Windows take them for one file", () => {
  const seen = new Map<string, string>(), twins: string[] = [];
  for (const f of files("src").filter((x) => /\.tsx?$/.test(x))) {
    const name = f.replace(/\.tsx?$/, ""), was = seen.get(name.toLowerCase());
    if (was && was !== name) twins.push(`${was} and ${name}`);
    seen.set(name.toLowerCase(), name);
  }
  expect(twins).toEqual([]);
});
