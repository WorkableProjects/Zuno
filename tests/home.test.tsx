import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import GridironHub from "../src/games/gridiron/hub/GridironHub";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

const state: { profile: unknown } = { profile: null };
vi.mock("../src/lib/profile", () => ({ useProfile: () => state.profile, profilesAvailable: () => true, logOut: async () => {}, resetPassword: async () => {}, signIn: async () => {}, signInWithGoogle: async () => {}, signUp: async () => {}, updateProfile: async () => {} }));


const { HomeScreen, WELCOME_ID, byRecent } = await import("../src/components/console/HomeScreen");
const { StatsPage } = await import("../src/components/console/StatsPage");
const { LoginGate } = await import("../src/components/console/LoginGate");
const { buildRailItems } = await import("../src/components/dashboard/railItems");
const { DECORATIONS, NAME_STYLES, canEquip } = await import("../src/lib/cosmetics");
const { DecorationFrame, StyledUsername } = await import("../src/components/cosmetics/Cosmetics");

const noop = () => {};
const items = buildRailItems([]);
const html = (selectedId = WELCOME_ID, more = {}) => renderToString(createElement(HomeScreen, { items, selectedId, onSelect: noop, onPlay: noop, onBuild: noop, onFile: noop, onForget: noop, onPage: noop, onLibrary: noop, onStats: noop, ...more })).replace(/<!-- -->/g, "");
const tess = { uid: "u", username: "Tess", avatar: { color: "#456456", emoji: null, photo: null, deco: "qa", style: "qa" }, worn: { decoration: "qa", nameStyle: "qa" } };

describe("Home screen", () => {
  it("has a tile for every game, one for building and one for the library, with Welcome first", () => {
    const h = html();
    const tiles = [...h.matchAll(/class="cx-tile[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(tiles[0]).toBe("Welcome");
    expect(tiles.at(-1)).toBe("Library");
    for (const i of items) expect(tiles, i.title).toContain(i.title);
  });
  it("Welcome: a block with you in it, signed in or not, and the radio", () => {
    state.profile = null;
    expect(html()).toContain("Your stats. Guest, level 1, 0 trophies");
    expect(html()).toContain("Zuno Radio");
    state.profile = tess;
    const h = html();
    for (const t of ["Your stats. Tess", "deco-qa", "uname-qa"]) expect(h, t).toContain(t);
  });
  it("a chosen game shows its name, Play, and how it works; joining only where it can be joined", () => {
    const g = html("engine:gridiron", { onJoin: noop });
    for (const t of ["Play Gridiron GM", "Single player", "Trophies"]) expect(g, t).toContain(t);
    // Its own page is fetched when it is looked at, and holds how it is played.
    expect(g).toContain('id="about-game"');
    expect(renderToString(createElement(GridironHub, { saves: null }))).toContain("How it is played");
    expect(g).not.toContain("Join a game");
    expect(html("engine:headbands", { onJoin: noop })).toContain("Join a game");
    expect(html("engine:headbands")).not.toContain("Join a game");
  });
  it("never holds a game's scene at the first, invisible frame of its entrance", () => {
    const css = readFileSync("src/components/dashboard/backdrop.css", "utf8");
    // Whatever pauses the backdrop leaves the entrances alone; the still setting drops them.
    for (const rule of css.match(/^.*\.backdrop[^{]* \*:not\([^)]*\)/gm) ?? []) expect(rule).toContain(".bg-slide");
    expect(css).toMatch(/motion="off"\] :is\(\.bg-layer, \.bg-slide\) \{ animation: none/);
    // On a slow computer the entrance still plays, so it must not be pinned half-way.
    expect(readFileSync("src/lib/motionGovernor.ts", "utf8")).toContain('el.matches(".bg-layer, .bg-slide, .bg-near")) continue');
  });
  it("keeps a file on its game's page and never as a tile", () => {
    const file = { ...items.find((i) => i.kind === "engine" && i.gameType === "jeopardy")!, id: "file:x", kind: "file" as const, title: "Biology week 3", description: "Board\n5 categories" };
    const h = html("engine:jeopardy", { items: [...items, file] });
    expect(h).not.toMatch(/class="cx-tile[^>]*aria-label="Biology week 3"/);
    for (const x of ["Your files", "Play Biology week 3", "Remove Biology week 3 from your files"]) expect(h, x).toContain(x);
    expect(html("engine:liar", { items: [...items, file] })).not.toContain("Biology week 3");
  });
  it("puts the games played last first and leaves the rest in order", () => {
    const e = items.filter((i) => i.kind === "engine"), at = (last: number) => ({ secs: 1, sessions: 1, last });
    const out = byRecent(e, { tidewater: at(5), gridiron: at(9) }).map((i) => i.gameType);
    expect(out.slice(0, 2)).toEqual(["gridiron", "tidewater"]);
    expect(out.slice(2)).toEqual(e.map((i) => i.gameType).filter((t) => t !== "gridiron" && t !== "tidewater"));
  });
  it("the stats page works with nothing played yet", () => {
    state.profile = null;
    const h = renderToString(createElement(StatsPage, { onBack: noop, onProfile: noop }));
    for (const t of ["Time played", "Closest trophies", "Play a game to earn your first one."]) expect(h, t).toContain(t);
  });
});

describe("Profile screen", () => {
  const gate = (opening = false) => renderToString(createElement(LoginGate, { onLeave: noop, onEnter: noop, opening }));
  it("offers a guest to somebody new, and waits while an account loads", () => {
    state.profile = null;
    expect(gate()).toContain("Play as a guest");
    state.profile = undefined;
    expect(gate()).toContain("Finding your profile");
    expect(gate()).not.toContain("Play as a guest");
  });
  it("never shows the profiles before the opening, and the opening waits for the device question", () => {
    state.profile = null;
    expect(gate(true)).not.toContain("gate-users");
    const app = readFileSync("src/app/App.tsx", "utf8");
    expect(app).toContain("{gate && device !== null && <LoginGate");
    // The tour waits for the home screen: it used to open on top of the opening.
    expect(app).toContain("{tourOpen && device !== null && !gate && <Tour");
  });
  it("offers Google first on the login form", async () => {
    const { AuthForm } = await import("../src/components/profile/AccountForms");
    const h = renderToString(createElement(AuthForm));
    expect(h).toContain("Continue with Google");
    expect(h.indexOf("Continue with Google")).toBeLessThan(h.indexOf('type="email"'));
  });
  it("greets whoever is signed in, with the way to log out", () => {
    state.profile = tess;
    for (const t of ["Welcome back to Zuno", "Tess", "Options"]) expect(gate(), t).toContain(t);
  });
});

describe("QA tester cosmetics", () => {
  it("exist as gifts the admin grants, like the other team items", () => {
    const d = DECORATIONS.find((c) => c.id === "qa")!;
    const n = NAME_STYLES.find((c) => c.id === "qa")!;
    expect(d.unlock).toBe("grant");
    expect(n.unlock).toBe("grant");
    const inv = { granted: { decoration: ["qa"], nameStyle: ["qa"] }, achievements: [], admin: false };
    expect(canEquip(d, inv)).toBe(true);
    expect(canEquip(d, { ...inv, granted: {} })).toBe(false);
  });
  it("render the orbiting QA mark and the mark before the name", () => {
    const deco = renderToString(createElement(DecorationFrame, { id: "qa", size: 40, children: createElement("span") }));
    expect(deco).toContain("deco-orbit");
    const name = renderToString(createElement(StyledUsername, { name: "Tess", styleId: "qa" }));
    expect(name).toContain("<svg");
  });
});
