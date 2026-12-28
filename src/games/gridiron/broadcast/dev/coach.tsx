/** Dev page: coaches side by side. ?look=<json over the preset>&n=<preset>, ?looks=<list of them, each over the first preset>, or ?nfl=1&from=&to= for the real ones. */
import { createRoot } from "react-dom/client";
import "../../shell/shell.css";
import "../../shell/gear.css";
import { PRESETS, readLook, type CoachLook } from "../../gmCoachLook";
import { DEFAULT_TEAMS } from "../../gmLeague";
import GearView from "../../field3d/GearView";
import type { Team } from "../../gmTypes";

const q = new URLSearchParams(location.search);
let list: Array<{ look: CoachLook; team: Team; name: string; face?: string }> = [];
if (q.has("nfl")) {
  const { nflLeague, loadNfl } = await import("../../nfl/league"), L = nflLeague(await loadNfl(), 7), { headLook } = await import("../../gmCoachLook");
  list = L.teams.slice(Number(q.get("from") ?? 0), Number(q.get("to") ?? 8)).map((t) => ({ team: t, name: `${t.abbr} ${t.coach?.name}`, look: headLook({ coachName: "", seed: 7, userTeam: -1 }, t) }));
} else if (q.has("faces")) {
  // Players next to their own portraits: ?faces=0,1,2 of these cuts.
  const { dressedUp } = await import("../../shell/people"), { portraitUrl } = await import("../../shell/portrait"), t = { ...DEFAULT_TEAMS[3], id: 3, logo: { shape: "shield", glyph: "Z" } } as unknown as Team;
  const cuts = ["locs", "afro", "fade", "waves", "bun", "rows", "swept", "flat", "long", "curls", "buzz", "bald"], beards = ["full", "strap", "goatee", "moustache", "heavy", "boxed", "stubble", "none"], tints = ["#16110e", "#2b1d14", "#6d4626", "#c29a5b", "#7c3b1c"];
  list = q.get("faces")!.split(",").map(Number).map((i) => { const p = { id: 900 + i, pos: "WR", first: "A", last: cuts[i % 12], look: { hair: cuts[i % 12], beard: beards[i % 8], skin: [6, 7, 4, 5, 1, 6, 0, 5, 2, 3, 1, 7][i % 12], tint: tints[i % 5] } } as never, s = dressedUp(p); return { team: t, name: cuts[i % 12], look: { ...s.look, skin: [6, 7, 4, 5, 1, 6, 0, 5, 2, 3, 1, 7][i % 12] }, face: portraitUrl(p, t.colors, "neutral") }; });
} else if (q.has("looks")) {
  const t = { ...DEFAULT_TEAMS[Number(q.get("team") ?? 3)], id: 3, uniform: undefined, logo: { shape: "shield", glyph: "Z" } } as unknown as Team;
  list = (JSON.parse(q.get("looks")!) as Array<Partial<CoachLook> & { name?: string }>).map((x, i) => ({ look: readLook({ ...PRESETS[0].look, ...x }, 1), team: t, name: x.name ?? `Coach ${i + 1}` }));
} else {
  const over = JSON.parse(q.get("look") ?? "{}"), t = { ...DEFAULT_TEAMS[Number(q.get("team") ?? 3)], id: 3, uniform: undefined, logo: { shape: "shield", glyph: "Z" } } as unknown as Team;
  list = PRESETS.filter((_, i) => !q.has("n") || q.get("n")!.split(",").includes(String(i))).map((p) => ({ look: readLook({ ...p.look, ...over }, 1), team: t, name: p.name }));
}
createRoot(document.getElementById("root")!).render(<div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(list.length, Number(q.get("cols") ?? 4))}, 1fr)`, gap: 4 }}>{list.map((x) => <div key={x.name} style={{ position: "relative", height: Number(q.get("h") ?? 440), color: "#fff", font: "14px sans-serif" }}>{x.face && <img src={x.face} alt="" style={{ position: "absolute", right: 4, bottom: 4, width: "38%", zIndex: 2 }} />}<GearView man={{ num: 0, heightIn: x.look.heightIn, weightLb: 200 }} wear={null as never} team={x.team as never} away={false} look={(q.get("at") ?? "whole") as never} coach={x.look} /><b style={{ position: "absolute", left: 6, top: 6 }}>{x.name}</b></div>)}</div>);
document.title = "ready";
