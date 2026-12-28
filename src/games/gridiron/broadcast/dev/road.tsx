/** Dev page: Road to Glory at any point. ?at=hs|after|signing|college|transfer|draft|drafted|summer|pro|yearend|done  &page=week|you|people|money|stock|season|phone  &seed=  &trust=  &games= */
import { createRoot } from "react-dom/client";
import "../../../../styles/tokens.css";
import "../../../../styles/base.css";
import "../../../../styles/themes.css";
import "../../../../styles/a11y.css";
import "../../gridiron.css";
import "../../shell/shell.css";
import "../../shell/scenes.css";
import { rngFor } from "../../gmRandom";
import * as L from "../../rtg/life";
import { saveLife } from "../../rtg/save";
import { rollSchool } from "../../rtg/schools";
import RoadPlay from "../../rtg/ui/RoadPlay";

const q = new URLSearchParams(location.search), want = q.get("at"), seed = Number(q.get("seed") ?? 5);
if (want && want !== "new") {
  const l = L.createLife({ seed, ...(q.has("nfl") ? { league: await import("../../nfl/league").then(async (m) => m.nflLeague(await m.loadNfl(), seed)) } : {}), first: "Marcus", last: "Rivers", num: 12, kind: "Gunslinger", origin: "small", school: rollSchool(rngFor(seed, "s"), 2), heightIn: 76, weightLb: 214, skin: 5, hair: "fade" });
  const there = () => (want === "stop" ? l.step === "stop" && L.stopNow(l)?.id === (q.get("stop") ?? "allstar") : want === "hs" ? l.week === 2 && l.step === "week" : want === "college" ? l.chapter === "college" && l.week === 4 && l.step === "week" : want === "pro" ? l.chapter === "pro" && l.step === "week" && l.week === 2 : want === "draft" ? l.step === "stop" : want === "night" ? l.step === "stop" && !L.stopNow(l) : l.step === want);
  for (let n = 0; n < 400 && !there(); n++) {
    if (l.step === "week") { if (L.nextGame(l)) { L.doJob(l, "throw"); L.finish(l, null); } else L.goOn(l); }
    else if (l.step === "after") L.goOn(l);
    else if (l.step === "signing") L.sign(l, l.offers[0].school);
    else if (l.step === "transfer") L.secondYear(l, null);
    else if (l.step === "stop") { if (L.stopNow(l)) L.doStop(l, 60, "Solid"); else { L.draftNight(l); l.step = "drafted"; } }
    else if (l.step === "drafted") L.turnPro(l, null);
    else if (l.step === "summer") L.endSummer(l, 60);
    else if (l.step === "yearend") { if (want === "done") L.retire(l); else break; }
  }
  if (!q.has("bridge")) l.bridge = null;
  // &night=70: the skills night of all-star week is over, and the game is next.
  if (q.has("night")) l.star = { night: Number(q.get("night")) };
  // &trust=80&games=6: how well his coach knows him.
  if (q.has("trust")) { l.trust = Number(q.get("trust")); l.together = Number(q.get("games") ?? 0); }
  if (q.has("god")) { const { setGod } = await import("../../rtg/god"); setGod(l, true); }
  await saveLife(1, l);
}
createRoot(document.getElementById("root")!).render(<div className="gr-app"><RoadPlay onExit={() => undefined} /></div>);
document.title = "ready";
