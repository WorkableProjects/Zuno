import { beforeEach, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { matchesQuery } from "../src/lib/gameSearch";
import { listEngines } from "../src/games/registry";
import { loadA11y, motionAttr, saveA11y, loadTourDone, saveTourDone } from "../src/app/storage";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe("search matcher", () => {
  it("matches substrings, tokens and subsequences case-insensitively", () => {
    expect(matchesQuery("JEOP", "Jeopardy", "A quiz board")).toBe(true);
    expect(matchesQuery("jpdy", "Jeopardy", "")).toBe(true);
    expect(matchesQuery("quiz board", "Jeopardy", "A quiz board")).toBe(true);
    expect(matchesQuery("zzz", "Jeopardy", "A quiz board")).toBe(false);
    expect(matchesQuery("  ", "x")).toBe(true);
  });
  it("finds registry games by title", () => {
    const e = listEngines()[0];
    expect(matchesQuery(e.title.toUpperCase(), e.title, e.description)).toBe(true);
  });
});

describe("settings persistence", () => {
  it("defaults then round-trips", () => {
    expect(loadA11y()).toEqual({ motion: "system", text: 100, contrast: false, cvd: false });
    saveA11y({ motion: "reduced", text: 130, contrast: true, cvd: true });
    expect(loadA11y()).toEqual({ motion: "reduced", text: 130, contrast: true, cvd: true });
  });
  it("rejects bad stored values", () => {
    store.set("zuno.a11y.text", "77");
    store.set("zuno.a11y.motion", "weird");
    expect(loadA11y().text).toBe(100);
    expect(loadA11y().motion).toBe("system");
  });
  it("maps motion to the root attribute", () => {
    expect(motionAttr("reduced", "full")).toBe("reduced");
    expect(motionAttr("full", "off")).toBe("full");
    expect(motionAttr("system", "full")).toBe("system");
    expect(motionAttr("system", "calm")).toBe("calm");
  });
  it("remembers the tour", () => {
    expect(loadTourDone()).toBe(false);
    saveTourDone();
    expect(loadTourDone()).toBe(true);
  });
});

describe("PWA files", () => {
  it("sw.js versions its cache and skips Firebase", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toMatch(/CACHE_NAME\s*=\s*`zuno-cache-v\$\{VERSION\}`/);
    expect(sw).toContain("caches.delete");
    expect(sw).toMatch(/firebase/);
  });
  it("manifest is valid with 192 and 512 icons", () => {
    const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(m.name).toBe("Zuno");
    expect(m.short_name).toBe("Zuno");
    for (const size of ["192x192", "512x512"]) {
      const icon = m.icons.find((i: { sizes: string }) => i.sizes === size);
      expect(icon).toBeTruthy();
      expect(existsSync(`public/${icon.src}`)).toBe(true);
    }
  });
});
