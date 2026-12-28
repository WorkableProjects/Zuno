import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bandsFile, lookOf, readBands } from "../src/components/console/songLook";
import { HOME_THEME, MENU_TRACKS, RADIO, shuffled, songUrl } from "../src/lib/audio";

const DIR = "public/music/background";
describe("menu music", () => {
  it("has a file and a credit under an open license for every song the shuffle plays", () => {
    const credits = readFileSync(`${DIR}/CREDITS.md`, "utf8");
    const gridiron = readFileSync("public/music/gridiron/CREDITS.md", "utf8");
    expect(gridiron).toContain("creativecommons.org/licenses/by/4.0");
    for (const f of MENU_TRACKS) if (f.startsWith("gridiron/")) expect(gridiron, f).toContain(`| ${f.replace("gridiron/", "")} | https://incompetech.com/`);
    for (const f of MENU_TRACKS) if (f !== HOME_THEME && !f.startsWith("gridiron/")) expect(credits, f).toContain(`| ${f.replace("background/", "")} | https://freemusicarchive.org/`);
    expect(credits).toContain("publicdomain/zero/1.0");
    // Zuno's own theme is made by a script in this repository, so it needs no license.
    expect(credits).toContain("scripts/zuno-home-theme.py");
    expect(existsSync("scripts/zuno-home-theme.py")).toBe(true);
  });
  it("puts every song that is not a game's own on Zuno Radio, once", () => {
    const files = (readdirSync("public/music", { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => f.includes("/") && f.endsWith(".mp3"));
    expect(RADIO.map((s) => s.file).sort()).toEqual(files.sort());
    for (const s of RADIO) { expect(existsSync(`public/music/${s.file}`), s.file).toBe(true); expect(s.secs).toBeGreaterThan(30); }
  });
  it("asks for each song by an address every server understands", () => {
    for (const s of RADIO) { const u = songUrl(s.file); expect(u, s.file).not.toMatch(/%2B|%26|[ #?]/); expect(decodeURI(u)).toContain(s.file); }
  });
  it("never shuffles into a 13+ song", () => {
    for (const s of RADIO) expect(MENU_TRACKS.includes(s.file), s.title).toBe(!s.file.includes("13+"));
  });
  it("plays every song once a round and never the same one twice running", () => {
    for (let n = 0; n < 60; n++) {
      const last = MENU_TRACKS[n % MENU_TRACKS.length], order = shuffled(MENU_TRACKS, last);
      expect(new Set(order).size).toBe(MENU_TRACKS.length);
      expect(order[order.length - 1]).not.toBe(last);
    }
  });
  it("is asked for on the launcher's own pages only, and not before somebody is through the profile screen", () => {
    const app = readFileSync("src/app/App.tsx", "utf8");
    expect(app).toContain('const inMenus = screen.name === "dashboard" && gate !== "up";');
    expect(app.match(/setMenuMusic\(/g)).toHaveLength(1);
  });
  it("knows how every song moves, so that the record can follow it", () => {
    const shapes = new Set<string>();
    for (const s of RADIO) {
      const d = new Uint8Array(readFileSync(`public/music/bands/${bandsFile(s.file)}.bin`));
      // Four numbers, twenty times a second, for as long as the song is.
      expect(Math.abs(d.length / 80 - s.secs), `${s.title}: run scripts/radio-bands.mjs`).toBeLessThan(3);
      const at = Array.from({ length: 200 }, (_, i) => readBands(d, 20 + i * 0.2, { bass: 0, voice: 0, high: 0, beat: 0 }));
      for (const k of ["bass", "voice", "high"] as const) { const v = at.map((x) => x[k]); expect(Math.max(...v) - Math.min(...v), `${s.title} ${k}`).toBeGreaterThan(0.1); }
      shapes.add(at.map((x) => Math.round(x.bass * 9)).join(""));
      expect(lookOf(s.file)[0]).toMatch(/^(#|hsl)/);
    }
    expect(shapes.size).toBe(RADIO.length);
    expect(readBands(null, 3, { bass: 1, voice: 1, high: 1, beat: 1 })).toEqual({ bass: 0, voice: 0, high: 0, beat: 0 });
  });
});
