/** The workshop on the front page: plays and gear that belong to you and not to one save. */
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { newCareer } from "../gmCareer";
import type { CustomPlay } from "../gmCustomPlays";
import { savePlays, shopNow, useShop } from "../gmShop";
import type { Pos } from "../gmTypes";
import { useProfile } from "../../../lib/profile";
import { Ctx, DirtyCtx, type GmCtx } from "../screens/ui";
import { Playbook } from "../screens/Playbook";
import { GearTab } from "./GearTab";
import { PieceBench } from "./PieceBench";
import { HexColor } from "./HexColor";
import { Btn } from "./parts";
import { teamVars } from "./theme";
import { uiSize } from "./size";
import "./workshop.css";

const MEN: Array<[Pos, string]> = [["QB", "Quarterback"], ["RB", "Running back"], ["WR", "Receiver"], ["TE", "Tight end"], ["OT", "Lineman"], ["DE", "Pass rusher"], ["MLB", "Linebacker"], ["CB", "Cornerback"], ["K", "Kicker"]];
export default function Workshop({ tab: first, onExit }: { tab: "plays" | "gear"; onExit: () => void }) {
  const [tab, setTab] = useState<"plays" | "pieces" | "gear">(first === "gear" ? "pieces" : "plays"), [dirty, setDirty] = useState(false), [ask, setAsk] = useState<(() => void) | null>(null), [rev, setRev] = useState(0), [pos, setPos] = useState<Pos>("WR"), me = useProfile(), shop = useShop();
  // A league nobody plays in: the benches need a field to draw on and a man to dress.
  const c = useMemo(() => { const c = newCareer({ seed: 1, teamId: 0, coachName: "Coach", slot: 0 }); for (const p of Object.values(c.players)) if (p.teamId === 0) delete p.gear; return c; }, []);
  c.customPlays = shop.plays;
  const ctx = useMemo<GmCtx>(() => ({ c, update: () => { if (c.customPlays !== shopNow().plays) savePlays(c.customPlays as CustomPlay[]); setRev((n) => n + 1); } }) as GmCtx, [c, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const man = Object.values(c.players).find((p) => p.teamId === 0 && p.pos === pos)!, team = c.teams[0];
  const leave = (go: () => void) => (dirty ? setAsk(() => go) : go());
  return (
    <div className="gx gx-front gx-work" data-size={uiSize()} style={teamVars(team)}>
      <div className="gx-front-in">
        <header>
          <Btn look="quiet" onClick={() => leave(onExit)}><ArrowLeft size={18} aria-hidden="true" />Gridiron GM</Btn>
          <h1 tabIndex={-1} data-screen-title className="gx-logo">Your workshop</h1>
          <p>{me ? `Saved to your Zuno profile, ${me.username}. It is there wherever you sign in.` : "Saved on this device. Sign in to Zuno and it goes to your profile, on every device."}</p>
          <div className="gx-work-tabs" role="tablist" aria-label="What to make">{([["plays", `Plays, ${shop.plays.length}`], ["pieces", `Gear, ${shop.pieces.length}`], ["gear", `Outfits, ${shop.outfits.length}`]] as const).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => tab !== k && leave(() => { setTab(k); setDirty(false); })}>{t}</button>)}</div>
        </header>
        {ask && <div className="gx-slab gx-row" role="alertdialog" aria-label="Leave without saving"><p>What you are drawing has not been saved.</p><Btn autoFocus onClick={() => setAsk(null)}>Keep working</Btn><Btn look="bad" onClick={() => { const go = ask; setAsk(null); setDirty(false); go(); }}>Leave it</Btn></div>}
        <Ctx.Provider value={ctx}><DirtyCtx.Provider value={setDirty}>
          {tab === "plays" ? <Playbook home /> : (
            <>
              <div className="gx-work-man">
                <label>{tab === "pieces" ? "Show it on a" : "Dress a"}<select value={pos} onChange={(e) => setPos(e.target.value as Pos)}>{MEN.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                <label>Team color<HexColor label="Team color" value={team.colors[0]} onSet={(x) => { team.colors = [x, team.colors[1]]; setRev(rev + 1); }} /></label>
                <label>Second color<HexColor label="Second color" value={team.colors[1]} onSet={(x) => { team.colors = [team.colors[0], x]; setRev(rev + 1); }} /></label>
                <p>{tab === "pieces" ? "Build a piece and save it, then put it on anybody" : "Dress him from head to toe and save the whole outfit, then put it on anybody"}: in a franchise from a player's Gear page, in Road to Glory from Your look.</p>
              </div>
              {tab === "pieces" ? <PieceBench p={man} team={team} /> : <GearTab key={pos} p={man} canEdit />}
            </>)}
        </DirtyCtx.Provider></Ctx.Provider>
      </div>
    </div>
  );
}
