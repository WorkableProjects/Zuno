import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../src/games/gridiron/broadcast/scorebug.css", import.meta.url), "utf8");
/** The steps of a set of keyframes, as the transforms they set. */
function transforms(name: string): string[] {
  const from = css.indexOf(`@keyframes ${name} {`);
  expect(from, name).toBeGreaterThan(-1);
  let [depth, end] = [0, css.indexOf("{", from)];
  do { depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0; end++; } while (depth);
  return [...css.slice(from, end).matchAll(/transform: ([^;}]+)/g)].map((m) => m[1]);
}
it("keeps its lean through every move: no step of an animation may drop the skew", () => {
  for (const name of ["bug-quake", "bug-bump"]) for (const t of transforms(name)) expect(t, name).toContain("skewX(calc(var(--lean) * -1))");
  for (const name of ["bug-punch", "bug-stand", "bug-plus", "bug-score-pop", "bug-slam"]) for (const t of transforms(name)) expect(t, name).toContain("skewX(var(--lean))");
});
it("moves the bar itself only with animations that are checked here", () => {
  const used = [...css.matchAll(/\.bug-body \{ animation: ([\w-]+)/g)].map((m) => m[1]).filter((n) => !["none", "bc-in"].includes(n));
  expect(new Set(used)).toEqual(new Set(["bug-quake", "bug-bump"]));
});
