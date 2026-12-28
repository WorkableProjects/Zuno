/** The music of the menus: on or off, the next song, or one of your own. */
import { useRef } from "react";
import { forget, nextGmSong, pickOwn, setGmMusic, useGmMusic } from "../gmMenuMusic";
import "./menuSong.css";

export function MenuSong() {
  const m = useGmMusic(), file = useRef<HTMLInputElement>(null);
  return (
    <div className="gm-song" role="group" aria-label="Menu music">
      <label><input type="checkbox" role="switch" checked={m.on} onChange={(e) => setGmMusic(e.target.checked)} /> Menu music{m.on && m.song && <small>{m.song}</small>}</label>
      <span>
        {m.on && !m.own && <button type="button" onClick={nextGmSong}>Next song</button>}
        <button type="button" onClick={() => file.current?.click()}>{m.own ? "Change your song" : "Use your own song"}</button>
        {m.own && <button type="button" onClick={forget}>Back to the game's songs</button>}
      </span>
      <input ref={file} type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickOwn(f); }} />
      <small>Your song stays on this device. Nobody else hears it.</small>
      {m.said && <p role="alert">{m.said}</p>}
    </div>
  );
}
