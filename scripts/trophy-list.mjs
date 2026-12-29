/** Writes docs/TROPHIES.md from src/lib/trophyData.ts, to be read and changed:  node --experimental-strip-types scripts/trophy-list.mjs */
import { writeFileSync } from "node:fs";
import { GENERAL_NAMES, PLATINUM_ROWS, RETIRED_ROWS, TROPHY_ROWS } from "../src/lib/trophyData.ts";

const GAMES = { gridiron: "Gridiron GM", tidewater: "Tidewater", kithward: "Kithward", upcycle: "UPCYCLE", jeopardy: "Jeopardy", headbands: "Headbands", liar: "LIAR", rpg: "Rock Paper Gamble", blackjack: "Blackjack", drawit: "Draw It", feud: "Survey Feud", social: "Friends and messages", coldaisle: "Cold Aisle" };
const cap = (s) => s[0].toUpperCase() + s.slice(1), marks = (m = "") => [m.includes("m") && "Missable", m.includes("h") && "Hidden", m.includes("x") && "Only a few"].filter(Boolean).join(", ");
const out = ["# Every trophy", "", "Written by `scripts/trophy-list.mjs` from `src/lib/trophyData.ts`. To change a name or a text, change it there and run the script again. A name has at most 28 letters.", "",
  "**Missable:** one chance for each save, or for each night in a party game. **Only a few:** worth twice its metal towards the level.", ""];
for (const [g, name] of Object.entries(GAMES)) {
  const rows = TROPHY_ROWS[g];
  out.push(`## ${name} (${rows.length + 1})`, "", "| Name | What to do | Metal | |", "|---|---|---|---|", ...rows.map(([, , label, text, , tier, m]) => `| ${label} | ${text} | ${cap(tier)} | ${marks(m)} |`), `| ${PLATINUM_ROWS[g][1]} | Earn every other ${name} trophy. | Platinum | |`, "");
}
out.push("## Zuno itself", "", ...Object.values(GENERAL_NAMES).map((n) => `- ${n}`), "- God of Zuno", "", `## Retired (${RETIRED_ROWS.length})`, "", "UPCYCLE's old steps. Nobody gets them any more; whoever has one keeps it, and it still counts for the level.", "", RETIRED_ROWS.map(([, l]) => l).join(", ") + ".", "");
writeFileSync("docs/TROPHIES.md", out.join("\n"));
