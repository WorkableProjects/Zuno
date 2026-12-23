/** A test run on the real field: the same bodies, stadium and cameras as game day. */
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Field3D } from "../field3d/Field3D";
import type { Film, FilmCamera } from "../field3d/film";
import { weatherFor } from "../field3d/weather";
import type { Career } from "../gmTypes";
import type { PlayPlan } from "../sim/plan/types";
import type { Played } from "../sim/play/run";

const CAMERAS: Array<[FilmCamera, string]> = [["behind", "Behind"], ["sideline", "Broadcast"], ["all22", "High"], ["orbit", "Free"]];

export default function Run3D({ played, plan, ballY, seed, career, mine, onLost, los = 35 }: { los?: number; played: Played; plan: PlayPlan; ballY: number; seed: number; career: Career; mine: "offense" | "defense"; onLost: () => void }) {
  const [camera, setCamera] = useState<FilmCamera>("behind");
  const [seek, setSeek] = useState<{ key: number; t: number } | undefined>();
  const home = career.teams[career.userTeam];
  const away = career.teams[(career.userTeam + 1) % career.teams.length];
  const film = useMemo<Film>(() => ({ key: `test-${seed}`, log: played.log, snap: played.snap, plan, dir: 1, los, ballY, sides: mine === "offense" ? [0, 1] : [1, 0] }), [played, plan, ballY, seed, mine, los]);
  const weather = useMemo(() => weatherFor("clear", 1), []);
  return (
    <div className="gp-run3d">
      <div className="gp-run3d-field"><Field3D film={film} home={home} away={away} weather={weather} timeOfDay="day" quality="auto" speed={1} paused={false} camera={camera} routes situation={null} offense={mine === "offense" ? 0 : 1} seek={seek} onLost={onLost} label={`${plan.name} on the field`} /></div>
      <div className="gp-watch">
        <button type="button" className="gp-tool" onClick={() => setSeek({ key: Date.now(), t: 0 })}><RotateCcw size={16} aria-hidden="true" />Again</button>
        {CAMERAS.map(([k, l]) => <button key={k} type="button" className="gp-tool" aria-pressed={camera === k} onClick={() => setCamera(k)}>{l}</button>)}
      </div>
    </div>
  );
}
