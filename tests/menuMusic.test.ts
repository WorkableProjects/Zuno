import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENU_TRACKS, RADIO, shuffled, songUrl } from "../src/lib/audio";

const DIR = "public/music/background";
describe("menu music", () => {
  it("has a file and a public domain credit for every song the shuffle plays", () => {
    const credits = readFileSync(`${DIR}/CREDITS.md`, "utf8");
    for (const f of MENU_TRACKS) expect(credits, f).toContain(`| ${f.replace("background/", "")} | https://freemusicarchive.org/`);
    expect(credits).toContain("publicdomain/zero/1.0");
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
  it("is asked for on the main menu, library and settings only", () => {
    const app = readFileSync("src/app/App.tsx", "utf8");
    expect(app).toContain('screen.name === "dashboard" && (section === "home" || section === "library" || section === "settings")');
    expect(app.match(/setMenuMusic\(/g)).toHaveLength(1);
  });
});
