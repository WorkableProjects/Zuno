import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { newCareer } from "../src/games/gridiron/gmCareer";
import type { Career } from "../src/games/gridiron/gmTypes";
import { Ctx } from "../src/games/gridiron/screens/ui";
import { Contracts } from "../src/games/gridiron/shell/Contracts";
import { DraftRoom } from "../src/games/gridiron/shell/Draft";
import { Market } from "../src/games/gridiron/shell/Market";
import { Trades } from "../src/games/gridiron/shell/Trades";

const make = (phase?: Career["phase"]) => { const c = newCareer({ seed: 7, teamId: 2, coachName: "T", slot: 1 }); if (phase) c.phase = phase; return c; };
const render = (el: Parameters<typeof createElement>[0], c: Career = make(), props: object = {}) =>
  renderToString(createElement(Ctx.Provider, { value: { c, update: () => {}, openPlayer: () => {}, go: () => {} } }, createElement(el as never, props))).replace(/<!-- -->/g, "");

describe("front office screens render", () => {
  it("trade table shows both sides, the partner, the scale and the way to send it", () => {
    const html = render(Trades);
    for (const t of ["You give", "You receive", "Partner:", "Deal summary", "Review trade", "Clear deal", "Players and draft picks", "Draft picks", "Cap space", "Thin at"]) expect(html).toContain(t);
    expect(html).toMatch(/role="img" aria-label="[^"]*Their asking price/);
  });
  it("opens on the club that was asked for", () => {
    const c = make();
    expect(render(Trades, c, { start: "9" })).toContain(`Partner: ${c.teams[9].name}`);
  });
  it("lists incoming offers with both answers and what each side is worth", () => {
    const c = make();
    const mine = Object.values(c.players).find((p) => p.teamId === 2 && !p.ps)!, theirs = Object.values(c.players).find((p) => p.teamId === 9 && !p.ps)!;
    c.offers.push({ id: 1, fromTeam: 9, give: { players: [mine.id], picks: [] }, get: { players: [theirs.id], picks: [] } });
    const html = render(Trades, c);
    for (const t of ["Accept", "Decline", mine.last, theirs.last, "Worth"]) expect(html).toContain(t);
  });
  it("says why trades are closed", () => {
    expect(render(Trades, make("playoffs"))).toContain("closed during the playoffs");
    const c = make();
    c.week = 10;
    expect(render(Trades, c)).toContain("Trades closed after week 9");
  });
  it("renders contracts, free agency and the draft room", () => {
    const now = make(), later = make("fa"), html = render(Contracts, now), cap = render(Contracts, now, { start: "cap" }), market = render(Market, later), room = render(DraftRoom, now);
    for (const t of ["Dead money", "Committed", "Guaranteed left", "expiring this year"]) expect(html).toContain(t);
    for (const t of ["Free", "Where it goes", "Roster spots", "Already committed"]) expect(cap).toContain(t);
    for (const t of ["Free agents", "Negotiate", "Fits my cap", "Position"]) expect(market).toContain(t);
    for (const t of ["draft class", "Scouting points", "Scout (10)", "Star ", "Scouting report", "Shuttle"]) expect(room).toContain(t);
  });
  it("puts a free agent at the table with the agent's ask and the cap room it leaves", () => {
    const c = make("fa");
    const p = Object.values(c.players).find((x) => x.teamId === null && !c.prospects.some((q) => q.playerId === x.id))!;
    const html = render(Market, c, { start: `${p.id}` });
    for (const t of ["His agent asks", "Send offer", "Match his ask", "Patience", "Interest", "of cap room"]) expect(html).toContain(t);
  });
  it("is honest when no club holds a pick", () => {
    const c = make("draft");
    c.picks = c.picks.filter((p) => p.year !== c.year);
    expect(render(DraftRoom, c)).toContain("No club holds a pick");
  });
});
