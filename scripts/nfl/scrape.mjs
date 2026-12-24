/**
 * Reads every Madden NFL 27 player rating from EA's public ratings page, once, and keeps a checked snapshot.
 *
 *   node scripts/nfl/scrape.mjs [--out=dir] [--label=2026-W15] [--fresh]
 *   node scripts/nfl/scrape.mjs --out=dir --add=madden-ratings-week-8     adds men who were on that week's list and are not on this one (hurt, mostly)
 *
 * INIT, DISCOVER (page 1: week, count, pages), FETCH (one page a second or so, retried with backoff), PARSE, VALIDATE,
 * then PROMOTE: the snapshot is written beside the old one and swapped in, so a bad run never replaces a good file.
 * The page's own data block is read, not a private endpoint. Raw pages are archived gzipped in `--out`, outside git.
 * scripts/nfl/build.mjs turns the snapshot into the game's data.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = arg("out", ".nfl-cache"), PAGE = "https://www.ea.com/games/madden-nfl/ratings";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const run = { id: randomUUID(), started: new Date().toISOString(), status: "RUNNING", errors: 0, warnings: [] };
mkdirSync(join(OUT, "raw"), { recursive: true });
const lock = join(OUT, "lock");
if (existsSync(lock)) { console.error(`Another run holds ${lock}. Delete it if that run is dead.`); process.exit(1); }
writeFileSync(lock, run.id);
const finish = (status, note) => {
  Object.assign(run, { status, note, ended: new Date().toISOString() });
  writeFileSync(join(OUT, "last-run.json"), JSON.stringify(run, null, 1));
  rmSync(lock, { force: true });
  console.log(status, note ?? "");
  process.exit(status === "SUCCEEDED" ? 0 : 1);
};

let bad = 0;
const older = arg("add", "");
async function fetchPage(n) {
  const file = join(OUT, "raw", `${older ? `${older}-` : ""}page-${n}.html.gz`);
  if (!process.argv.includes("--fresh") && existsSync(file)) return gunzipSync(readFileSync(file)).toString();
  for (let go = 0; go < 5; go++) {
    let after = 0;
    try {
      const r = await fetch(`${PAGE}?page=${n}${older ? `&iteration=${older}` : ""}`, { headers: { "user-agent": "Mozilla/5.0 (compatible; ratings-snapshot/1.0)", accept: "text/html" }, signal: AbortSignal.timeout(30000) });
      if (r.ok) { const t = await r.text(); writeFileSync(file, gzipSync(t)); bad = 0; await wait(700 + Math.random() * 500); return t; }
      after = Number(r.headers.get("retry-after")) || 0;
      if (![429, 502, 503, 504].includes(r.status)) go = 9;
      run.warnings.push(`page ${n}: HTTP ${r.status}`);
    } catch (e) { run.warnings.push(`page ${n}: ${e.message}`); }
    run.errors++;
    if (++bad >= 5 || go >= 4) break;
    await wait(after * 1000 || 2 ** (go + 1) * 1000 * (0.5 + Math.random() / 2));
  }
  throw new Error(`page ${n} could not be read`);
}
/** The page's own data: everything the table shows, as JSON. */
function dataOf(html) {
  const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html);
  const d = m && JSON.parse(m[1]).props?.pageProps?.ratingDetails;
  if (!d?.items?.length) throw new Error("the page no longer carries its data");
  return { total: d.totalItems, items: d.items, week: /Ratings - (.*?)<\/title>/.exec(html)?.[1] ?? "" };
}

try {
  const first = dataOf(await fetchPage(1)), pages = Math.ceil(first.total / first.items.length);
  console.log(`${first.week}: ${first.total} players on ${pages} pages`);
  const seen = new Map(), sums = [];
  for (let n = 1; n <= pages; n++) {
    const d = n === 1 ? first : dataOf(await fetchPage(n));
    if (d.total !== first.total || d.week !== first.week) finish("FAILED_SAFE", "The ratings changed while they were being read. Run it again with --fresh.");
    sums.push(createHash("sha256").update(JSON.stringify(d.items)).digest("hex").slice(0, 12));
    for (const x of d.items) {
      const stats = {};
      for (const [k, v] of Object.entries(x.stats ?? {})) stats[k] = v?.value;
      seen.set(x.id, {
        id: x.id, first: x.firstName, last: x.lastName, team: x.team?.label ?? null, pos: x.position?.shortLabel ?? x.position?.id ?? null, archetype: x.archetype?.label ?? null,
        ovr: x.overallRating, born: x.birthdate?.slice(0, 10), age: x.age, height: x.height, weight: x.weight, college: x.college, num: x.jerseyNum, years: x.yearsPro, left: x.handedness === 0,
        abilities: (x.playerAbilities ?? []).map((a) => ({ id: a.id, name: a.label, does: a.description, xf: a.type?.id === "xFactor" })), portrait: x.avatarUrl, stats,
      });
    }
  }
  const players = [...seen.values()], teams = new Set(players.map((p) => p.team).filter(Boolean));
  const fails = [];
  if (Math.abs(players.length - first.total) > first.total * 0.02) fails.push(`${players.length} players read, ${first.total} expected`);
  if (older) {
    if (fails.length) finish("FAILED_SAFE", fails.join("; "));
    const file = join(OUT, "snapshot.json"), snap = JSON.parse(readFileSync(file, "utf8")), have = new Set(snap.players.map((p) => p.id));
    const extra = players.filter((p) => !have.has(p.id) && p.pos && p.team).map((p) => ({ ...p, from: older }));
    writeFileSync(`${file}.new`, JSON.stringify({ ...snap, players: [...snap.players, ...extra] }));
    renameSync(`${file}.new`, file);
    finish("SUCCEEDED", `${extra.length} added: ${extra.sort((a, b) => b.ovr - a.ovr).slice(0, 25).map((p) => `${p.first} ${p.last} ${p.ovr}`).join(", ")}`);
  }
  if (teams.size < 32) fails.push(`${teams.size} teams`);
  const holes = players.filter((p) => !p.first && !p.last || !p.pos || !(p.ovr > 0 && p.ovr <= 99) || !(p.height > 60) || !(p.weight > 140) || Object.keys(p.stats).length < 40);
  if (holes.length > 10) fails.push(`${holes.length} players with holes, e.g. ${JSON.stringify(holes[0]).slice(0, 300)}`);
  const xf = players.filter((p) => p.abilities.some((a) => a.xf)).length;
  if (xf < 20) fails.push(`only ${xf} X-Factors`);
  if (fails.length) finish("FAILED_SAFE", fails.join("; "));
  const old = join(OUT, "snapshot.json");
  writeFileSync(`${old}.new`, JSON.stringify({ label: arg("label", first.week), run: run.id, taken: run.started, sums, players }));
  renameSync(`${old}.new`, old);
  Object.assign(run, { players: players.length, teams: teams.size, xFactors: xf, holes: holes.length });
  finish("SUCCEEDED", `${players.length} players, ${teams.size} teams, ${xf} X-Factors, ${holes.length} with holes`);
} catch (e) { finish("FAILED_SAFE", e.message); }
