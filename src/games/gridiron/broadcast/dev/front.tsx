/** Dev only: the acts of Colossus (`?hall=saga`), the way in (`?front`) and the screen before a game (`?matchup&pack=fox`, with `&away` to be the visitors). */
import { buildNextScript } from "../../gmPlayScript";
import { Suspense, lazy } from "react";
import type { Root } from "react-dom/client";
import type { Career } from "../../gmTypes";
import { Saves } from "../../shell/Saves";
import { uiSize } from "../../shell/size";
import { Ctx } from "../../screens/ui";
import { Hall } from "../segments/Hall";
import { finalShow, halftime, makeShow, pregame, quarterBreak, type SegmentOf } from "../director";
import { seenLive } from "../bugState";
import { snapView } from "../view";
import { matchupColors } from "../situation";
import { conditions, getTheme } from "../themes";
import { themeVars } from "../bugParts";
import { simulateGame } from "../../gmEngine";
import "../../broadcast/gameday.css";
import { gameFontStyle } from "../../../gameFont";

const Matchup = lazy(() => import("../../shell/Matchup"));
export function front(root: Root, q: URLSearchParams, c: Career) {
  if (q.has("hall")) {
    const game = c.schedule[0], g = simulateGame({ home: c.teams[game.home], away: c.teams[game.away], players: c.players, seed: 5 } as never).state;
    const v = snapView(g), seen = seenLive(g), theme = getTheme("regular", 0, "zuno", "colossus"), s = makeShow(c, game, theme, conditions("Clear", 4, 1), null);
    const all = [...pregame(s, v, "full"), ...halftime(s, v, seen, "full", [], (r) => buildNextScript(r.spec, null)), ...quarterBreak(s, v, seen, 3, "full", []), ...finalShow(s, v, seen, Number(Object.keys(v.stats)[0]), "full")].map((x) => x.payload).filter((x): x is SegmentOf<"hall"> => x.kind === "hall"), d = all.find((x) => x.act === q.get("hall"));
    root.render(<div className="gr-app"><div className="gd"><div className="sg" data-tv="colossus" data-net="colossus" data-lane="show" style={{ ...themeVars(theme), position: "fixed", inset: 0, "--ms": "30000ms" } as never}><div className="sg-board">{d ? <Hall s={{ show: s, teams: s.teams, colors: matchupColors(...s.teams) }} d={d} /> : `None. There are: ${all.map((x) => x.act).join(", ")}`}</div></div></div></div>);
    return;
  }
  if (q.has("pack")) localStorage.setItem("gridiron.broadcast", JSON.stringify({ network: q.get("pack"), station: q.get("pack") }));
  const ctx = { c, update: () => draw() } as never;
  const draw = () => root.render(
    <div className="gr-app" style={gameFontStyle("gridiron")}>
      <Ctx.Provider value={ctx}>
        <div className="gx-root">{q.has("matchup") ? <Suspense fallback={null}><div className="gx gx-over" data-size={uiSize()}><Matchup game={c.schedule[0]} side={q.has("away") ? 1 : 0} onPick={() => undefined} onClose={() => undefined} /></div></Suspense>
          : <Saves file={{ content: {} } as never} onExit={() => undefined} onRoad={() => undefined} onShop={() => undefined} onLoad={() => undefined} />}</div>
      </Ctx.Provider>
    </div>);
  draw();
}
