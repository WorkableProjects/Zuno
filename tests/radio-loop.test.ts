import { beforeEach, describe, expect, it, vi } from "vitest";

/** A player that does what it is told: the tests decide when a song ends, breaks or runs out. */
class FakeAudio extends EventTarget {
  static all: FakeAudio[] = [];
  preload = ""; volume = 0; muted = false; loop = false; paused = true; currentTime = 0; duration = 100;
  constructor(public src = "") { super(); FakeAudio.all.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() {}
}
const store = new Map<string, string>();
type Audio = typeof import("../src/lib/audio");
let a: Audio;
const load = async () => { FakeAudio.all = []; vi.resetModules(); a = await import("../src/lib/audio"); a.setMenuMusic(true); };
const radio = () => FakeAudio.all.find((x) => x.src.includes("music/background") || x.src.includes("music/gridiron") || x.src.includes("Background"))!;
const end = () => { radio().dispatchEvent(new Event("playing")); radio().dispatchEvent(new Event("ended")); };
const older = (f: string) => a.OLDER_TRACKS.includes(f);

beforeEach(async () => {
  store.clear();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => setTimeout(() => f(1e9), 0));
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  await load();
});

describe("the radio's loop", () => {
  it("starts off, goes round its three states, and is remembered on the device", async () => {
    expect(a.radioLoop()).toBe("off");
    expect([a.nextLoop("off"), a.nextLoop("all"), a.nextLoop("song")]).toEqual(["all", "song", "off"]);
    a.setRadioLoop("song");
    await load();
    expect(a.radioLoop()).toBe("song");
  });
  it.each(["off", "all"] as const)("%s: plays every song for everybody once a round, never one twice running, never a 13+ one", (mode) => {
    a.setRadioLoop(mode);
    const heard = [a.radioSong()];
    for (let i = 1; i < a.MENU_TRACKS.length * 20; i++) { end(); heard.push(a.radioSong()); }
    const n = a.MENU_TRACKS.length;
    for (let r = 0; r < 20; r++) expect(new Set(heard.slice(r * n, r * n + n)).size).toBe(n);
    heard.forEach((f, i) => { expect(older(f)).toBe(false); if (i) expect(f).not.toBe(heard[i - 1]); });
  });
  it("13+: goes through all eight, round after round, and nothing else", () => {
    a.setRadioLoop("all");
    a.setRadioList("older");
    const heard: string[] = [];
    for (let i = 0; i < 40; i++) { end(); heard.push(a.radioSong()); }
    for (let r = 0; r < 5; r++) expect([...heard.slice(r * 8, r * 8 + 8)].sort()).toEqual([...a.OLDER_TRACKS].sort());
    heard.forEach((f, i) => { if (i) expect(f).not.toBe(heard[i - 1]); });
  });
  it("back to PG: a 13+ song is skipped at once, one for everybody plays on", () => {
    a.setRadioLoop("all");
    a.setRadioList("older");
    end();
    a.setRadioList("pg");
    expect(older(a.radioSong())).toBe(false);
    const now = a.radioSong();
    a.setRadioList("older"); a.setRadioList("pg");
    expect(a.radioSong()).toBe(now);
  });
  it("13+ is never on by itself: not on the next visit, not with Loop off or on one song", async () => {
    expect(a.isOlderAgreed()).toBe(false);
    a.setRadioLoop("all");
    a.setRadioList("older");
    expect(a.isOlderAgreed()).toBe(true);
    for (const m of ["off", "song"] as const) { a.setRadioLoop(m); a.nextMenuSong(); expect(older(a.radioSong())).toBe(false); }
    await load();
    a.setRadioLoop("all");
    expect(a.radioList()).toBe("pg");
    for (let i = 0; i < 60; i++) { end(); expect(older(a.radioSong())).toBe(false); }
  });
  it("Song: repeats whatever was picked, 13+ or not, without a gap; Next moves on and that one repeats", () => {
    for (const f of [a.MENU_TRACKS[3], a.OLDER_TRACKS[2]]) {
      a.playSong(f);
      a.setRadioLoop("song");
      expect(radio().loop).toBe(true);
      end(); end();
      expect(a.radioSong()).toBe(f);
    }
    a.nextMenuSong();
    const on = a.radioSong();
    expect(older(on)).toBe(false);
    expect(radio().loop).toBe(true);
    end();
    expect(a.radioSong()).toBe(on);
    a.setRadioLoop("off");
    expect(radio().loop).toBe(false);
  });
  it("a song that will not load is passed over, and a list that will not load at all goes quiet, not wild", () => {
    a.setRadioLoop("all");
    a.setRadioList("older");
    end();
    const bad = a.radioSong();
    radio().dispatchEvent(new Event("error"));
    expect(a.radioSong()).not.toBe(bad);
    expect(older(a.radioSong())).toBe(true);
    for (let i = 0; i < 12; i++) radio().dispatchEvent(new Event("error"));
    expect(a.isRadioPlaying()).toBe(false);
    // The other list still gets its chance.
    FakeAudio.all = [];
    a.setRadioList("pg");
    a.toggleRadio();
    expect(a.MENU_TRACKS).toContain(a.radioSong());
    expect(a.isRadioPlaying()).toBe(true);
  });
  it("a list of one plays that one again", () => {
    expect(a.shuffled(["x"], "x")).toEqual(["x"]);
  });
  it("fetches the next song before this one is over", () => {
    a.setRadioLoop("all");
    const r = radio();
    r.currentTime = 95;
    r.dispatchEvent(new Event("timeupdate"));
    const warm = FakeAudio.all.at(-1)!;
    expect(warm).not.toBe(r);
    end();
    expect(r.src).toBe(warm.src);
  });
});
