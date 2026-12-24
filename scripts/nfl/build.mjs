/**
 * Turns the checked snapshot (scrape.mjs, looks.py) and the researched style and gear lists into the game's data file.
 *
 *   node scripts/nfl/build.mjs <dir>        writes src/games/gridiron/nfl/players.json
 *
 * Ratings keep EA's shape: raw attributes are read straight across, then the ones that are judgement (not speed, strength,
 * arm or leg) are nudged together until this game's overall equals EA's. After that, SPECIAL lifts one or two gifts past 99.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runnerImport } from "vite";
import { ABILITY_MAP, SPECIAL, XFACTOR_MAP } from "./map.mjs";

const mod = async (f) => (await runnerImport(new URL(`../../src/games/gridiron/${f}`, import.meta.url).pathname, { configFile: false, logLevel: "error" })).module;
const { overall, OVR_WEIGHTS } = await mod("gmPlayers.ts"), { ABILITY_BY_ID, traitFor } = await mod("sim/abilities/defs.ts"), { MOTION_KEYS, PRESETS, THROW_KEYS } = await mod("gmMotion.ts"), { NFL_CLUBS } = await mod("nfl/clubs.ts");

const D = process.argv[2], load = (f, or) => (existsSync(join(D, f)) ? JSON.parse(readFileSync(join(D, f), "utf8")) : or);
const snap = load("snapshot.json"), looks = new Map(load("looks.json", []).map((x) => [x.id, x]));
const styles = new Map(load("qb-styles.json", []).map((x) => [plain(x.name), x])), gears = new Map(load("gear.json", []).map((x) => [plain(x.name), x]));
function plain(s) { return s.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(/ (jr|sr|ii|iii|iv|v)$/, "").trim(); }
const KEYS = ["spd", "str", "agi", "awr", "cat", "rte", "thp", "tas", "tam", "tad", "rbk", "pbk", "prs", "tak", "mcv", "zcv", "bcv", "kpw", "kac"];
const FIXED = new Set(["spd", "str", "thp", "kpw", "agi"]);
const POS = { HB: "RB", LT: "OT", RT: "OT", LG: "OG", RG: "OG", MIKE: "MLB", SAM: "OLB", WILL: "OLB" };
const ARCH = {
  "Field General - QB": "Field General", "Strong Arm - QB": "Gunslinger", "Improviser - QB": "Scrambler", "Elusive Back - HB": "Elusive Back", "Power Back - HB": "Power Back", "Receiving Back - HB": "Receiving Back",
  "Utility - FB": "Utility FB", "Blocking - FB": "Blocking FB", "Deep Threat - WR": "Deep Threat", "Slot - WR": "Slot", "Vertical Threat - TE": "Vertical TE", "Possession - TE": "Possession TE", "Blocking - TE": "Blocking TE",
  "Pass Protector - OT": "Pass Protector", "Power - OT": "Road Grader", "Pass Protector - G": "Pass Protector", "Power - G": "Road Grader", "Agile - G": "Road Grader", "Agile - C": "Technician", "Power - C": "Anchor",
  "Smaller Speed Rusher - DE": "Edge Rusher", "Power Rusher - DE": "Run Stopper", "Power Rusher - DT": "Nose Tackle", "Speed Rusher - DT": "Interior Rusher", "Pass Coverage - OLB": "Coverage LB", "Run Stopper - OLB": "Edge Rusher",
  "Field General - MLB": "Field General", "Pass Coverage - MLB": "Field General", "Manto Man - CB": "Shutdown CB", "Zone - CB": "Zone CB", "Zone - S": "Center Fielder", "Hybrid - S": "Hybrid", "Run Support - S": "Box Safety",
  "Power - KP": "Power", "Accurate - KP": "Accurate", "Accurate - LS": "Snapper", "Power - LS": "Snapper",
};
const PLAIN = { QB: "Pocket Passer", RB: "Power Back", FB: "Blocking FB", WR: "Possession WR", TE: "Possession TE", OT: "Pass Protector", OG: "Road Grader", C: "Technician", DE: "Edge Rusher", DT: "Nose Tackle", OLB: "Coverage LB", MLB: "Thumper", CB: "Zone CB", FS: "Center Fielder", SS: "Box Safety", K: "Accurate", P: "Accurate", LS: "Snapper" };
const cap = (v) => Math.round(Math.min(99, Math.max(15, v)));

function attrsOf(s, pos) {
  const back = ["CB", "FS", "SS", "MLB", "OLB", "DE", "DT"].includes(pos), hi = Math.max(s.powerMoves, s.finesseMoves), lo = Math.min(s.powerMoves, s.finesseMoves);
  return {
    spd: s.speed, str: s.strength, agi: (s.agility + s.changeOfDirection + s.acceleration) / 3, awr: back ? (s.awareness + s.playRecognition) / 2 : s.awareness,
    cat: s.catching * 0.75 + s.catchInTraffic * 0.25, rte: (s.shortRouteRunning + s.mediumRouteRunning + s.deepRouteRunning) / 3, thp: s.throwPower, tas: s.throwAccuracyShort, tam: s.throwAccuracyMid, tad: s.throwAccuracyDeep,
    rbk: s.runBlock, pbk: s.passBlock, prs: hi * 0.6 + lo * 0.1 + s.blockShedding * 0.3, tak: s.tackle, mcv: s.manCoverage, zcv: s.zoneCoverage, bcv: s.bCVision * 0.45 + s.carrying * 0.2 + s.breakTackle * 0.35, kpw: s.kickPower, kac: s.kickAccuracy,
  };
}
/** Moves the judged ratings together until the overall is EA's. */
function fit(a, pos, want) {
  const w = OVR_WEIGHTS[pos], move = Object.keys(w).filter((k) => !FIXED.has(k));
  for (let i = 0; i < 80; i++) {
    const off = want - overall(pos, a);
    if (!off) break;
    let moved = false;
    for (const k of move) { const v = Math.min(99, Math.max(15, a[k] + Math.sign(off))); if (v !== a[k]) { a[k] = v; moved = true; } if (overall(pos, a) === want) break; }
    // Everything judged is at its limit: the body gives a little too.
    if (!moved) for (const k of Object.keys(w)) if (FIXED.has(k)) a[k] = Math.min(99, Math.max(15, a[k] + Math.sign(off)));
  }
  return a;
}
const SKIN_L = ["f0c9a8", "e3b48c", "cf9a6e", "b57e53", "96623f", "784a2e", "5d3822", "47291a"].map((h) => [0, 2, 4].reduce((n, i, k) => n + parseInt(h.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k], 0));
function lookOf(id) {
  const x = looks.get(id);
  if (!x) return 0;
  // Studio light flattens the range: stretch it a little before finding the nearest shade.
  const L = 118 + (x.l - 122) * 1.12;
  const skin = SKIN_L.map((v, i) => [Math.abs(v - L), i]).sort((a, b) => a[0] - b[0])[0][1];
  const beard = x.chin > 0.7 ? "full" : x.chin > 0.4 ? "boxed" : x.chin > 0.18 || x.lip > 0.3 ? "goatee" : x.chin > 0.08 ? "stubble" : "none";
  const hair = x.long > 0.42 ? (skin >= 3 ? "locs" : "long") : x.capped ? null : x.top < 0.12 ? "buzz" : skin >= 3 ? "fade" : "crop";
  return { s: skin, b: beard, ...(hair ? { h: hair } : {}) };
}

const missing = new Set(), used = { special: new Set(), style: new Set(), gear: new Set() };
// A three-four front has two ends who are really tackles: EA lists them all as tackles, so the lightest of the best six move out.
const ends = new Set();
NFL_CLUBS.forEach((t) => {
  if (t.def !== "3-4") return;
  snap.players.filter((p) => p.team === t.ea && p.pos === "DT").sort((a, b) => b.ovr - a.ovr).slice(0, 7).sort((a, b) => a.weight - b.weight).slice(0, 3).forEach((p) => ends.add(p.id));
});
const rows = snap.players.map((p) => {
  let pos = ends.has(p.id) ? "DE" : POS[p.pos] ?? p.pos;
  const club = NFL_CLUBS.findIndex((t) => t.ea === p.team);
  // Edge rushers stand up in a three-four and put a hand down in a four-three; the biggest always do.
  if (p.pos === "LEDG" || p.pos === "REDG") pos = NFL_CLUBS[club]?.def === "3-4" && p.weight < 268 ? "OLB" : "DE";
  const raw = attrsOf(p.stats, pos), a = {};
  for (const k of KEYS) a[k] = cap(raw[k]);
  fit(a, pos, p.ovr);
  const name = plain(`${p.first} ${p.last}`), gift = SPECIAL[name];
  if (gift && gift.team === NFL_CLUBS[club]?.abbr) { Object.assign(a, gift.a); used.special.add(name); }
  let arch = ARCH[p.archetype] ?? PLAIN[pos];
  if (ends.has(p.id)) arch = "Run Stopper";
  if (pos === "OLB" && /DE$/.test(p.archetype ?? "")) arch = "Edge Rusher";
  if (pos === "DE" && /OLB$/.test(p.archetype ?? "")) arch = "Edge Rusher";
  if (pos === "SS" && arch === "Center Fielder") arch = "Hybrid";
  if (pos === "FS" && arch !== "Center Fielder") arch = "Ballhawk";
  const own = new Set([traitFor(pos, arch).id]);
  let xf = null;
  for (const x of p.abilities) {
    const list = x.xf ? XFACTOR_MAP[x.name] : ABILITY_MAP[x.name], id = list?.find((k) => ABILITY_BY_ID.get(k)?.pos.includes(pos) && !own.has(k));
    if (!list) missing.add(x.name);
    if (id) { own.add(id); if (x.xf) xf = id; } else if (x.xf) missing.add(`${x.name} (${pos})`);
  }
  const extra = {};
  if (p.left && ["QB", "K", "P"].includes(pos)) extra.left = 1;
  const st = pos === "QB" ? styles.get(name) : null;
  if (st) {
    const base = PRESETS.find((x) => x.id === st.base).motion;
    extra.motion = MOTION_KEYS.map((k) => st.dials?.[k] ?? base[k]);
    if (st.kinds) extra.kinds = Object.fromEntries(Object.entries(st.kinds).map(([k, d]) => [k, Object.fromEntries(Object.entries(d).filter(([x]) => THROW_KEYS.includes(x)))]));
    used.style.add(name);
  }
  const g = gears.get(name);
  if (g && (g.team === p.team || !g.team)) { extra.gear = g.gear; used.gear.add(name); }
  return [p.first, p.last, club, pos, arch, p.age, p.years, p.num, p.college, p.height, p.weight, KEYS.map((k) => a[k]), [...own], xf ? 2 : own.size > 1 ? 1 : 0, Math.round(Math.min(99, Math.max(1, 108 - p.stats.injury))), lookOf(p.id), extra];
});
rows.sort((a, b) => a[2] - b[2] || (a[0] + a[1] < b[0] + b[1] ? -1 : 1));
writeFileSync(new URL("../../src/games/gridiron/nfl/players.json", import.meta.url), `{"week":${JSON.stringify(snap.label)},"source":"EA Madden NFL 27 player ratings","players":[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]}\n`);
console.log(`${rows.length} players, ${rows.filter((r) => r[13] === 2).length} with a takeover, ${rows.filter((r) => r[13] === 1).length} with abilities, looks ${rows.filter((r) => r[15]).length}, styles ${used.style.size}/${styles.size}, gear ${used.gear.size}/${gears.size}`);
console.log("no match for:", [...missing].join(", ") || "nothing", "| special not found:", Object.keys(SPECIAL).filter((k) => !used.special.has(k)).join(", ") || "none", "| styles unused:", [...styles.keys()].filter((k) => !used.style.has(k)).join(", ") || "none");
