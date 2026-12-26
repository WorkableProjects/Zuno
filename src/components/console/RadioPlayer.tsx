import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { isRadioPlaying, nextMenuSong, playSong, previousSong, RADIO, radioClock, radioSong, seekRadio, subscribeMuted, toggleRadio, type Song } from "../../lib/audio";
import "./radio.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function useRadio() {
  const file = useSyncExternalStore(subscribeMuted, radioSong, radioSong);
  const playing = useSyncExternalStore(subscribeMuted, isRadioPlaying, isRadioPlaying);
  return { file, playing, song: RADIO.find((s) => s.file === file) };
}

export const Bars = ({ live }: { live: boolean }) => <span className={`zr-bars${live ? " is-live" : ""}`} aria-hidden="true"><i /><i /><i /></span>;

/** Back, play or pause, and on. */
export function RadioKeys({ size = 20 }: { size?: number }) {
  const { playing } = useRadio();
  return (
    <span className="zr-mini">
      <button type="button" className="icon-btn" aria-label="Previous song" data-sfx="none" onClick={previousSong}><SkipBack size={size} aria-hidden="true" /></button>
      <button type="button" className="icon-btn" aria-label={playing ? "Pause music" : "Play music"} data-sfx="none" onClick={toggleRadio}>{playing ? <Pause size={size + 2} aria-hidden="true" /> : <Play size={size + 2} aria-hidden="true" />}</button>
      <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={size} aria-hidden="true" /></button>
    </span>
  );
}

function Row({ song, i, on, playing }: { song: Song; /** Its place in the list, for when it comes in. */ i: number; on: boolean; playing: boolean }) {
  const live = on && playing;
  return (
    <li style={{ "--i": i } as React.CSSProperties}>
      <button type="button" className={`zr-song${on ? " is-on" : ""}`} aria-current={on || undefined} aria-label={`${live ? "Pause" : "Play"} ${song.title} by ${song.artist}`} data-sfx="none" onClick={() => (on ? toggleRadio() : playSong(song.file))}>
        {live ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        <span><strong>{song.title}</strong><small>{song.artist}</small></span>
        <time>{clock(song.secs)}</time>
      </button>
    </li>
  );
}

/** Zuno Radio: what is on, the keys, and every song. The Media page and the control center both show it. */
export function RadioPlayer() {
  const { file, playing, song } = useRadio();
  const [time, setTime] = useState(radioClock);
  const [older, setOlder] = useState(!!song?.mature);
  useEffect(() => {
    setTime(radioClock());
    const id = window.setInterval(() => setTime(radioClock()), 250);
    return () => window.clearInterval(id);
  }, [file]);
  const list = (mature: boolean) => RADIO.filter((s) => !!s.mature === mature).map((s, i) => <Row key={s.file} i={i} song={s} on={s.file === file} playing={playing} />);
  return (
    <div className="zr">
      <section className="zr-now" aria-label="Now playing">
        <p key={file} className="is-song"><strong>{song?.title ?? "Nothing on yet"}</strong><small>{song?.artist ?? "Pick a song or press play."}</small></p>
        <div className="zr-seek">
          <input type="range" min={0} max={Math.max(1, Math.round(time.secs))} step={1} value={Math.round(time.at)} disabled={!song} aria-label="Place in the song" aria-valuetext={`${clock(time.at)} of ${clock(time.secs)}`} data-sfx="none" onChange={(e) => { seekRadio(Number(e.target.value)); setTime(radioClock()); }} />
          <time>{clock(time.at)}</time>
          <time>{clock(time.secs)}</time>
        </div>
        <div className="zr-keys">
          <button type="button" className="icon-btn" aria-label="Previous song" data-sfx="none" onClick={previousSong}><SkipBack size={22} aria-hidden="true" /></button>
          <button type="button" className="icon-btn zr-play" aria-label={playing ? "Pause" : "Play"} data-sfx="none" data-autofocus="" onClick={toggleRadio}>{playing ? <Pause size={26} aria-hidden="true" /> : <Play size={26} aria-hidden="true" />}</button>
          <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={22} aria-hidden="true" /></button>
        </div>
      </section>
      <div className="zr-list">
        <ul aria-label="Songs">{list(false)}</ul>
        <button type="button" className="zr-more" aria-expanded={older} aria-controls="zr-older" onClick={() => setOlder(!older)}>
          <span><strong>13+</strong><small>Crude humor. These play only when you pick one.</small></span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        <ul id="zr-older" hidden={!older} key={String(older)}>{list(true)}</ul>
      </div>
    </div>
  );
}

export function MediaPage() {
  return (
    <main className="lx-page cx-media">
      <header className="lx-head"><h1 className="lx-title">Zuno Radio</h1></header>
      <RadioPlayer />
    </main>
  );
}
