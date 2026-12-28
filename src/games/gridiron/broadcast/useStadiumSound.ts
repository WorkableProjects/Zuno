/** Keeps the stadium's sound in step with what is on screen. It listens to the game; it never moves it. */
import { soundOf } from "../gmSky";
import { useEffect, useRef, useState } from "react";
import { loadSoundLevel, saveSoundLevel, StadiumSound, type Scene, type SoundLevel } from "../gmAmbience";
import { cuesFor, type View } from "../gmFieldSfx";
import type { PlayRecord } from "../gmEngine";
import type { PlayScript, Team, Weather } from "../gmTypes";
import { felt, impactsOf } from "../sim/log/impacts";
import type { PlayLog } from "../sim/log/playlog";
import type { Seen } from "./bugState";

interface Heard {
  weather: Weather;
  /** Whose ground it is. */
  home: Team;
  market: Team["market"];
  playoff: boolean;
  neutral: boolean;
  seen: Seen;
  phase: Scene["phase"];
  /** 0 to 1: how close the stands are. Pauses, sheets and cards push them back. */
  near: number;
  script: PlayScript | null;
  rec: PlayRecord | null | undefined;
  log: PlayLog | null;
  /** The picture catches for an instant on a big hit. */
  catches: boolean;
  /** False for replays and reviews, where the crowd has already had its say. */
  live: boolean;
  /** The weather to be heard now. */
  sky: ReturnType<typeof soundOf>;
  seek?: { key: number; t: number };
  speed: number;
  view: View;
}

export function useStadiumSound(h: Heard) {
  const [sound] = useState(() => new StadiumSound());
  const [level, setLevelState] = useState<SoundLevel>(loadSoundLevel);
  const now = useRef(h);
  now.current = h;
  const setLevel = (v: SoundLevel) => {
    setLevelState(v);
    saveSoundLevel(v);
    sound.setLevel(v);
  };
  const { seen, phase, script, live, seek, near, speed, view } = h;
  useEffect(() => {
    sound.setHome(now.current.home);
    sound.enter(now.current.weather, loadSoundLevel());
    return () => sound.leave();
  }, [sound]);
  useEffect(() => {
    const { market, playoff, neutral } = now.current;
    sound.setScene({ phase, kick: seen.phase !== "play", poss: seen.poss, down: seen.down, ballOn: seen.ballOn, quarter: seen.quarter, clock: seen.clock, score: seen.score, market, playoff, neutral });
  }, [sound, seen, phase]);
  const { sky } = h;
  useEffect(() => sound.setSky(sky), [sound, sky]);
  useEffect(() => sound.duck(near), [sound, near]);
  useEffect(() => sound.playback(speed, view), [sound, speed, view]);
  const { log, catches } = h;
  useEffect(() => sound.catches(catches && log ? felt(impactsOf(log)) : []), [sound, log, catches]);
  useEffect(() => {
    const { rec, log, neutral } = now.current;
    sound.load(script && rec ? cuesFor({ script, spec: rec.spec, poss: rec.poss, down: rec.spec.special ? 0 : rec.down, neutral, log }) : [], now.current.seek?.t ?? 0, { live, dir: rec?.spec.dir ?? 1 });
  }, [sound, script, live, seek?.key]);
  return { sound, level, setLevel };
}
