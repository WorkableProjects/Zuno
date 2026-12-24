import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENU_TRACKS, shuffled } from "../src/lib/audio";

const DIR = "public/music/background";
describe("menu music", () => {
  it("has a file and a public domain credit for every song, and no song without them", () => {
    const credits = readFileSync(`${DIR}/CREDITS.md`, "utf8");
    for (const t of MENU_TRACKS) {
      expect(existsSync(`${DIR}/${t}.mp3`), t).toBe(true);
      expect(credits, t).toContain(`| ${t}.mp3 | https://freemusicarchive.org/`);
    }
    expect(readdirSync(DIR).filter((f) => f.endsWith(".mp3"))).toHaveLength(MENU_TRACKS.length);
    expect(credits).toContain("publicdomain/zero/1.0");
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
