/** The ten networks: another one every game, each wearing every season, and all of it readable. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { newCareer } from "../src/games/gridiron/gmCareer";
import { bugState, type Seen } from "../src/games/gridiron/broadcast/bugState";
import { drawNetBurst, NET_COVER } from "../src/games/gridiron/broadcast/fx/network";
import { seeds, type Ctx, type Kit } from "../src/games/gridiron/broadcast/fx/covers";
import { contrast, NETWORK_IDS, NETWORKS, pickNetwork } from "../src/games/gridiron/broadcast/networks/networks";
import { Scorebug } from "../src/games/gridiron/broadcast/Scorebug";
import { matchupColors } from "../src/games/gridiron/broadcast/situation";
import { conditions, getTheme, THEME_IDS } from "../src/games/gridiron/broadcast/themes";

const c = newCareer({ seed: 5, teamId: 0, coachName: "T", slot: 9 });
const teams: [typeof c.teams[0], typeof c.teams[0]] = [c.teams[0], c.teams[1]];
const seen: Seen = { phase: "play", quarter: 2, clock: 512, down: 2, dist: 7, ballOn: 38, poss: 1, score: [20, 17], timeouts: [2, 1], challenges: [2, 2], periodOver: false } as Seen;

describe("networks", () => {
  it("never puts two games in a row on the same one, and uses all ten", () => {
    for (const seed of [1, 7, 99]) for (const year of [2026, 2027, 2031]) {
      const season = Array.from({ length: 22 }, (_, w) => pickNetwork({ seed, year, week: w + 1 }));
      season.slice(1).forEach((id, i) => expect(id, `${seed} ${year} week ${i + 2}`).not.toBe(season[i]));
      expect(new Set(season).size).toBe(10);
    }
    expect(pickNetwork({ seed: 1, year: 2026, week: 3, setting: "classic" })).toBe("classic");
  });
  it("wears every season on every network, always readable and always its own", () => {
    for (const id of THEME_IDS) {
      const looks = NETWORK_IDS.map((n) => getTheme(id, 0, n));
      expect(new Set(looks.map((t) => `${t.plate}${t.trim}${t.ink}`)).size, id).toBeGreaterThanOrEqual(9);
      for (const t of looks) for (const [ink, on] of [[t.plateInk, t.plate], [t.plateSoft, t.plate], [t.inkText, t.ink], [t.inkSoft, t.ink], [t.lineText, t.line], [t.flagText, t.flag]]) expect(contrast(ink, on), `${id} on ${t.net}: ${ink} on ${on}`).toBeGreaterThanOrEqual(4.4);
    }
    for (const n of NETWORK_IDS) expect(new Set(THEME_IDS.map((id) => JSON.stringify([getTheme(id, 0, n).trim, getTheme(id, 0, n).plate, getTheme(id, 0, n).ink]))).size, n).toBeGreaterThanOrEqual(8);
  });
  it("tells the same facts on every scorebug", () => {
    for (const n of NETWORK_IDS) for (const event of [null, { id: 3, rank: 1, ms: 5000, hold: true, queuedAt: 0, payload: { kind: "touchdown", size: "takeover", ms: 5000, side: 0, title: "Touchdown", how: "L. Bishop, 7-yard run", detail: "7 plays", scoreFrom: [14, 17] } }]) {
      const html = renderToStaticMarkup(<Scorebug bug={bugState({ seen, teams, records: ["4-2", "3-3"], playClock: 12 })} teams={teams} colors={matchupColors(...teams)} theme={getTheme("christmas", 0, n)} cond={conditions("Clear", 1, 3)} event={event as never} reduced={false} />);
      for (const t of teams) expect(html, `${n} ${t.abbr}`).toContain(t.abbr);
      expect(html).toContain("2nd");
      expect(html).toContain('aria-label="Scorebug"');
      if (event) expect(html).toContain("L. Bishop, 7-yard run");
      expect(NETWORKS[n].about.length).toBeGreaterThan(10);
    }
  });
  it("draws every transition and celebration without a bad number", () => {
    const bad: string[] = [];
    let at = "";
    const check = (...v: unknown[]) => { if (v.some((x) => typeof x === "number" && !Number.isFinite(x))) bad.push(at); };
    const g = { addColorStop: check };
    const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? (...v: unknown[]) => (check(...v), g) : k === "isPointInPath" ? () => true : k in o ? o[k as string] : (...v: unknown[]) => check(...v)), set: (o, k, v) => { check(v); o[k as string] = v; return true; } }) as unknown as Ctx;
    const kit: Kit = { w: 1280, h: 720, r: seeds(400, 20261), shape: {} as Path2D, p: { a: "#0B5B3F", b: "#1D3E9E", trim: "#FFC629", trim2: "#FFFFFF", flag: "#B3151F", ink: "#0C0F0D", paper: "#FFFFFF" } };
    for (const n of NETWORK_IDS) if (n !== "zuno") {
      for (let p = 0; p <= 1; p += 0.05) { at = `${n} cover ${p}`; NET_COVER[n](ctx, Math.min(1, p / 0.4), Math.max(0, (p - 0.6) / 0.4), p * 3.2, kit); }
      for (const kind of ["touchdown", "interception", "field-goal", "missed-field-goal", "big-play", "sack", "final"] as const) for (const take of [0, 1, 2]) for (let t = 0; t < 7; t += 0.7) { at = `${n} ${kind} ${t}`; drawNetBurst(n, ctx, { kind, take, dir: 1, theme: "christmas" }, t, 7, kit); }
    }
    expect(bad).toEqual([]);
  });
});
