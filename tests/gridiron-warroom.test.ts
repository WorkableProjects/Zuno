import { describe, expect, it } from "vitest";
import { advance, executeTrade, marketHour, newCareer } from "../src/games/gridiron/gmCareer";
import { aiPick, currentPick, draftPlayer } from "../src/games/gridiron/gmDraft";
import { validateTrade } from "../src/games/gridiron/gmTrade";
import { callFor, marketBoard, viewsOn } from "../src/games/gridiron/gmWarRoom";
import type { Career } from "../src/games/gridiron/gmTypes";

const to = (phase: string): Career => { const c = newCareer({ seed: 7, teamId: 2, coachName: "Test", slot: 1 }); for (let i = 0; i < 60 && c.phase !== phase; i++) advance(c); return c; };
const clubs = (c: Career) => Object.values(c.players).map((p) => `${p.id}:${p.teamId}`).join();

describe("the draft room", () => {
  const market = to("fa");
  it("signs the same men whether the first day is watched or not", () => {
    const watched = structuredClone(market), skipped = structuredClone(market);
    expect(marketBoard(watched).length).toBe(8);
    let n = 0;
    for (let i = 0; i < 5; i++) n += marketHour(watched).length;
    expect(watched.market!.hour).toBe(3);
    expect(watched.market!.done.length).toBe(n);
    advance(watched); advance(skipped);
    expect(clubs(watched)).toBe(clubs(skipped));
  });
  it("only ever puts a fair and legal deal on the phone", () => {
    const c = structuredClone(market);
    advance(c);
    expect(c.phase).toBe("draft");
    const seen = { wants: 0, sells: 0 };
    for (let i = 0; i < 128; i++) {
      const pk = currentPick(c); if (!pk) break;
      const call = callFor(c);
      expect(callFor(c)).toEqual(call);
      if (call) {
        seen[call.kind]++;
        expect(validateTrade(c, call.team, call.give, call.get)).toEqual([]);
        expect(call.kind === "wants" ? call.getValue / call.giveValue : call.giveValue / call.getValue).toBeGreaterThanOrEqual(1);
        expect(call.getValue / call.giveValue).toBeLessThanOrEqual(1.25);
        if (seen.wants + seen.sells === 2) { executeTrade(c, call.team, call.give, call.get); expect(currentPick(c)!.owner).toBe(call.kind === "wants" ? call.team : c.userTeam); }
      }
      const pr = c.prospects[0];
      expect(viewsOn(c, pr).every((v) => v.says.length > 8 && !/undefined|NaN/.test(v.says))).toBe(true);
      draftPlayer(c, aiPick(c, currentPick(c)!.owner)!);
    }
    expect(seen.wants + seen.sells).toBeGreaterThan(0);
  });
});
