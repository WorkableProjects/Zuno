import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

const state: { profile: unknown } = { profile: null };
vi.mock("../src/lib/profile", () => ({ useProfile: () => state.profile }));

const { HomeView } = await import("../src/components/launcher/HomeView");
const { DECORATIONS, NAME_STYLES, canEquip } = await import("../src/lib/cosmetics");
const { DecorationFrame, StyledUsername } = await import("../src/components/cosmetics/Cosmetics");

const props = { items: [], engines: [], files: [], selectedId: "", onSelect: () => {}, onOpen: () => {}, onForget: () => {}, onSection: () => {}, gridRef: { current: null } };
const html = () => renderToString(createElement(HomeView, props)).replace(/<!-- -->/g, "");

describe("Home screen", () => {
  it("signed out: only the Library and Zuno Radio buttons", () => {
    state.profile = null;
    const h = html();
    expect(h).toContain("Library");
    expect(h).not.toContain("Achievements");
    expect(h).not.toContain("Edit profile");
    expect((h.match(/<button/g) ?? []).length).toBe(2);
    expect(h).toContain("ZUNO RADIO");
  });
  it("still loading: nothing yet", () => {
    state.profile = undefined;
    expect(html()).not.toContain("Library");
  });
  it("signed in: name, picture, cosmetics, achievements and Library", () => {
    state.profile = { uid: "u", username: "Tess", avatar: { color: "#456", emoji: null, photo: null, deco: "qa", style: "qa" }, decoration: "qa", nameStyle: "qa" };
    const h = html();
    for (const t of ["Tess", "QA tester", "Achievements", "Library", "Edit profile", "deco-qa", "uname-qa"]) expect(h, t).toContain(t);
  });
});

describe("Now playing", () => {
  it("shows the whole song name and artist, says when it is paused, and opens the radio", async () => {
    const { NowPlaying } = await import("../src/components/launcher/Radio");
    const { RADIO, radioSong } = await import("../src/lib/audio");
    const h = renderToString(createElement(NowPlaying)), song = RADIO.find((s) => s.file === radioSong());
    if (!song) return expect(h).toBe("");
    expect(h).toContain(song.title);
    expect(h).toContain(song.artist);
    expect(h).toContain("Paused: ");
    expect(h).toContain('aria-haspopup="dialog"');
  });
});

describe("QA tester cosmetics", () => {
  it("exist as gifts the admin grants, like the other team items", () => {
    const d = DECORATIONS.find((c) => c.id === "qa")!;
    const n = NAME_STYLES.find((c) => c.id === "qa")!;
    expect(d.unlock).toBe("grant");
    expect(n.unlock).toBe("grant");
    const inv = { grantedDecorations: ["qa"], grantedNameStyles: ["qa"], achievements: [], admin: false };
    expect(canEquip(d, inv)).toBe(true);
    expect(canEquip(d, { ...inv, grantedDecorations: [] })).toBe(false);
  });
  it("render the orbiting QA mark and the mark before the name", () => {
    const deco = renderToString(createElement(DecorationFrame, { id: "qa", size: 40, children: createElement("span") }));
    expect(deco).toContain("deco-orbit");
    const name = renderToString(createElement(StyledUsername, { name: "Tess", styleId: "qa" }));
    expect(name).toContain("<svg");
  });
});
