import { readFileSync } from "node:fs";
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseAvatar } from "../src/components/avatar/avatarData";
import { PALS } from "../src/components/cosmetics/pals";
import { ReadyMark, seatClass, Sidekick, Victory, VICTORY_IDS } from "../src/components/cosmetics/Party";
import { Standings } from "../src/games/party/PartyBits";
import { ACHIEVEMENTS } from "../src/lib/achievements";
import { ALL_COSMETICS, canEquip, cleanCosmeticId, KINDS, readWorn, wornSpec } from "../src/lib/cosmetics";

const css = ["cosmetics.css", "party-cosmetics.css"].map((f) => readFileSync(new URL(`../src/components/cosmetics/${f}`, import.meta.url), "utf8")).join("\n");
const av = (x: object) => ({ color: "#112233", emoji: null, photo: null, ...x });

describe("the catalog", () => {
  it("has no id twice in a kind, and every trophy reward names a trophy that can be earned", () => {
    const trophies = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const k of KINDS) {
      expect(new Set(k.items.map((c) => c.id)).size, k.kind).toBe(k.items.length);
      for (const c of k.items) {
        expect(c.kind).toBe(k.kind);
        expect(cleanCosmeticId(c.id), c.id).toBe(c.id);
        if (c.unlock === "achievement") expect(trophies.has(c.id), `${k.kind} ${c.id}`).toBe(true);
      }
    }
    expect(ALL_COSMETICS.length).toBeGreaterThan(90);
  });
  it("draws every one of them", () => {
    const has = (id: string) => new RegExp(`${id}[^a-z0-9-]`).test(css);
    for (const k of KINDS) for (const c of k.items) {
      if (k.kind === "sidekick") expect(PALS[c.id], c.id).toBeTruthy();
      else if (k.kind === "stamp") expect(html(<ReadyMark avatar={av({ stamp: c.id })} ready />), c.id).toContain("<svg");
      else if (k.kind === "victory") { expect(VICTORY_IDS, c.id).toContain(c.id); expect(has(`vic-${c.id}`), c.id).toBe(true); }
      else expect(has(`${{ decoration: "deco", nameStyle: "uname", plate: "plate", entrance: "enter" }[k.kind]}-${c.id}`), `${k.kind} ${c.id}`).toBe(true);
    }
  });
  it("gives a gift only to whoever was given it, kind by kind", () => {
    const foil = KINDS.find((k) => k.kind === "plate")!.items.find((c) => c.id === "foil")!;
    expect(canEquip(foil, { granted: { plate: ["foil"] }, achievements: [], admin: false })).toBe(true);
    expect(canEquip(foil, { granted: { decoration: ["foil"] }, achievements: [], admin: false })).toBe(false);
  });
});

describe("in a room", () => {
  it("travels inside the avatar, and junk is dropped", () => {
    const spec = wornSpec(readWorn({ equippedPlate: "foil", equippedSidekick: "cat", equippedVictory: "<b>", equippedStamp: 4 }));
    expect(parseAvatar(JSON.stringify(av(spec)))).toEqual(av({ plate: "foil", pal: "cat" }));
  });
  it("arrives only in a lobby, and shows nothing for somebody who wears nothing", () => {
    expect(seatClass(av({ plate: "foil", enter: "drop" }))).toBe(" plate plate-foil");
    expect(seatClass(av({ plate: "foil", enter: "drop" }), true)).toBe(" plate plate-foil enter enter-drop");
    expect(seatClass(null, true)).toBe("");
    expect(html(<Sidekick avatar={av({ pal: "no-such" })} />)).toBe("");
    expect(html(<Victory avatar={av({})} name="A" />)).toBe("");
  });
  it("still says ready to a screen reader when a stamp is drawn, and never before", () => {
    expect(html(<ReadyMark avatar={av({ stamp: "wax" })} ready />)).toContain('<span class="sr-only">Ready</span>');
    expect(html(<ReadyMark avatar={av({ stamp: "wax" })} ready={false} />)).toBe("Not ready");
  });
  it("plays the winner's victory, not anybody else's, and none for a tie", () => {
    const wear: Record<string, object> = { a: { win: "ufo" }, b: { win: "confetti" } }, of = (id: string) => av(wear[id]) as never;
    const show = (a: number, b: number, final = true) => /class="(vic [^"]*)"/.exec(html(<Standings final={final} players={[{ id: "a", name: "Ana", score: a }, { id: "b", name: "Bo", score: b }]} me="a" avatarOf={of} />))?.[1] ?? "";
    expect(show(5, 3)).toContain("vic-ufo");
    expect(show(3, 5)).toContain("vic-confetti");
    expect(show(5, 5)).toBe("");
    expect(show(0, 0)).toBe("");
    expect(show(5, 3, false)).toBe("");
  });
});
