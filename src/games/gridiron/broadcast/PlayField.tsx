import type { CoachLook } from "../gmCoachLook";
import type { Impact } from "../sim/log/impacts";
import { useEffect, useRef, useState } from "react";
import type { Team } from "../gmTypes";
import { Field3D } from "../field3d/Field3D";
import type { Film, FilmCamera } from "../field3d/film";
import type { Holiday } from "../field3d/traditionArt";
import type { Ornament } from "../field3d/holiday";
import type { Mark } from "../field3d/marks";
import type { Preset } from "../field3d/cameras";
import type { TimeOfDay, Quality } from "../field3d/look";
import type { Situation } from "../field3d/turf";
import type { Weather } from "../field3d/weather";
import type { News } from "../field3d/sideline";
import type { UnitCue } from "../field3d/between";
import type { SceneCue } from "../field3d/scenePlan";
import type { ShowCue, ShowRound } from "../field3d/ceremonyPlan";
import { FieldView, type FieldViewProps } from "../FieldView";

export interface Look3D {
  /** The two head coaches: home, then away. */
  coaches?: readonly [CoachLook, CoachLook];
  /** Which of the crews works this game. */
  crew?: number;
  home: Team;
  away: Team;
  weather: Weather;
  time: TimeOfDay;
  /** Where the sun is now. Left out, the light stays as `time` has it. */
  sun?: import("../gmSun").Sun;
  camera: FilmCamera;
  preset: Preset;
  quality: Quality | "auto";
  situation: Omit<Situation, "color"> | null;
  offense: 0 | 1;
  marks: Mark[];
  paint?: { ornament: Ornament; colour: string };
  round?: ShowRound;
  holiday?: Holiday;
  neutral?: boolean;
  show?: ShowCue | null;
  routes: boolean;
  stars: boolean;
  waiting: boolean;
  covered: number;
  minutes: number;
  alive?: boolean;
  scene?: SceneCue | null;
  cuts?: number;
  unit?: UnitCue | null;
  intro?: number;
  hurry?: boolean;
  tracking?: boolean;
  /** The picture reacts to big hits, and says when there is one. */
  impact?: boolean;
  onImpact?: (x: Impact) => void;
  cheer?: { key: number; level: number };
  news?: News & { key: number };
  tense?: boolean;
  loud?: string;
}
export type PlayFieldProps = FieldViewProps & {
  /** The snap on the field: the one being played, or the last one between plays. */
  film: Film | null;
  /** Somebody is playing this one: the film is still being made. */
  playing?: boolean;
  /** Whether the script being played is that film. Flags before the snap have none. */
  filmed: boolean;
  look: Look3D | null;
  onLost: () => void;
};

/**
 * The one place the game day screen draws the field: the 3D stadium, or the flat view when 3D is off or the device
 * cannot draw it. Both play the same recorded snap from the same clock.
 */
export function PlayField({ film, filmed, playing = false, look, onLost, ...flat }: PlayFieldProps) {
  const at = useRef(0);
  // A 3D view that gives up hands over to the flat one at the same moment of the play.
  const [resume, setResume] = useState<{ key: number; t: number } | undefined>();
  const script = flat.script;
  const cues = script?.events;
  const still = look !== null && script !== null && !filmed;

  // Flags before the snap have no film: hold the picture for a moment, then go on.
  const props = useRef(flat);
  props.current = flat;
  useEffect(() => {
    if (!still || flat.paused) return;
    const id = window.setTimeout(() => props.current.onEnd?.(), 1700 / Math.max(1, props.current.speed));
    return () => window.clearTimeout(id);
  }, [still, script, flat.paused]);

  if (!look) return <FieldView {...flat} seek={flat.seek ?? resume} />;
  return (
    <Field3D
      film={film}
      hold={!playing && (script === null || !filmed)}
      home={look.home}
      away={look.away}
      weather={look.weather}
      timeOfDay={look.time}
      sun={look.sun}
      quality={look.quality}
      speed={flat.speed}
      pace={flat.pace}
      tracking={look.tracking}
      impact={look.impact}
      onImpact={look.onImpact}
      alive={look.alive}
      cuts={look.cuts}
      scene={look.scene}
      crew={look.crew}
      coaches={look.coaches}
      unit={look.unit}
      intro={look.intro}
      hurry={look.hurry}
      paused={flat.paused}
      camera={look.camera}
      preset={look.preset}
      waiting={look.waiting}
      routes={look.routes}
      stars={look.stars}
      situation={look.situation}
      offense={look.offense}
      marks={look.marks}
      paint={look.paint}
      round={look.round}
      holiday={look.holiday}
      neutral={look.neutral}
      show={look.show}
      covered={look.covered}
      minutes={look.minutes}
      cheer={look.cheer}
      news={look.news}
      tense={look.tense}
              loud={look.loud}
      seek={flat.seek}
      cues={cues}
      onTime={(t, len) => {
        at.current = t;
        flat.onTime?.(t, len);
      }}
      onCue={flat.onEvent}
      onEnd={flat.onEnd}
      onLost={() => {
        setResume({ key: Date.now(), t: at.current });
        onLost();
      }}
      label={flat.label}
    />
  );
}
