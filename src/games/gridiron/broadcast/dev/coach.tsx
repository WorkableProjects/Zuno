/** Dev page: coaches side by side. ?look=<json over the preset>&n=<preset>&turn=  or ?nfl=1&from=&to= for the real ones. */
import { createRoot } from "react-dom/client";
import "../../shell/shell.css";
import "../../shell/gear.css";
import { PRESETS, readLook, type CoachLook } from "../../gmCoachLook";
import { DEFAULT_TEAMS } from "../../gmLeague";
import GearView from "../../field3d/GearView";
import type { Team } from "../../gmTypes";

const q = new URLSearchParams(location.search);
let list: Array<{ look: CoachLook; team: Team; name: string }> = [];
if (q.has("nfl")) {
  const { nflLeague, loadNfl } = await import("../../nfl/league"), L = nflLeague(await loadNfl(), 7), { headLook } = await import("../../gmCoachLook");
  list = L.teams.slice(Number(q.get("from") ?? 0), Number(q.get("to") ?? 8)).map((t) => ({ team: t, name: `${t.abbr} ${t.coach?.name}`, look: headLook({ coachName: "", seed: 7, userTeam: -1 }, t) }));
} else {
  const over = JSON.parse(q.get("look") ?? "{}"), t = { ...DEFAULT_TEAMS[Number(q.get("team") ?? 3)], id: 3, uniform: undefined, logo: { shape: "shield", glyph: "Z" } } as unknown as Team;
  list = PRESETS.filter((_, i) => !q.has("n") || q.get("n")!.split(",").includes(String(i))).map((p) => ({ look: readLook({ ...p.look, ...over }, 1), team: t, name: p.name }));
}
createRoot(document.getElementById("root")!).render(<div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(list.length, Number(q.get("cols") ?? 4))}, 1fr)`, gap: 4 }}>{list.map((x) => <div key={x.name} style={{ position: "relative", height: Number(q.get("h") ?? 440), color: "#fff", font: "14px sans-serif" }}><GearView man={{ num: 0, heightIn: x.look.heightIn, weightLb: 200 }} wear={null as never} team={x.team as never} away={false} look={(q.get("at") ?? "whole") as never} coach={x.look} /><b style={{ position: "absolute", left: 6, top: 6 }}>{x.name}</b></div>)}</div>);
document.title = "ready";
