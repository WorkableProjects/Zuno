import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Pause, Play, Radio as RadioIcon, SkipBack, SkipForward, X } from "lucide-react";
import { isRadioPlaying, nextMenuSong, playSong, previousSong, RADIO, radioClock, radioSong, seekRadio, subscribeMuted, toggleRadio, type Song } from "../../lib/audio";
import { Dialog } from "../ui/Dialog";
import "./radio.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The way into Zuno Radio: a wide button on the home screen that says what is on, and an icon in the menu bar (`rail`). */
export function RadioButton({ rail, children }: { rail?: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const file = useSyncExternalStore(subscribeMuted, radioSong, radioSong);
  const playing = useSyncExternalStore(subscribeMuted, isRadioPlaying, isRadioPlaying);
  const song = playing ? RADIO.find((s) => s.file === file) : undefined;
  return (
    <>
      <button type="button" className={rail ? `lx-nav-btn lx-radio${playing ? " is-live" : ""}` : "btn btn-secondary zr-open"} aria-label={rail ? "Zuno Radio" : undefined} aria-haspopup="dialog" data-nav-row={rail ? undefined : "1"} onClick={() => setOpen(true)}>
        <RadioIcon size={20} strokeWidth={rail ? 1.75 : 2} aria-hidden="true" />
        {!rail && <span>ZUNO RADIO</span>}
        {!rail && song && <small>{song.title}</small>}
        {children}
      </button>
      {open && createPortal(<RadioDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** The bar along the bottom of the main menu: what is on, in full, and the way to stop it, skip it or pick another. */
export function NowPlaying() {
  const [open, setOpen] = useState(false);
  const file = useSyncExternalStore(subscribeMuted, radioSong, radioSong);
  const playing = useSyncExternalStore(subscribeMuted, isRadioPlaying, isRadioPlaying);
  const [time, setTime] = useState(radioClock);
  useEffect(() => {
    setTime(radioClock());
    if (!playing) return;
    const id = window.setInterval(() => setTime(radioClock()), 1000);
    return () => window.clearInterval(id);
  }, [file, playing]);
  const song = RADIO.find((s) => s.file === file);
  if (!song) return null;
  return (
    <aside className={`np${playing ? " is-live" : ""}`} aria-label="Now playing">
      <button type="button" className="np-song" aria-haspopup="dialog" aria-label={`${playing ? "Now playing" : "Paused"}: ${song.title} by ${song.artist}. Open Zuno Radio`} onClick={() => setOpen(true)}>
        <span className="np-eq" aria-hidden="true"><i /><i /><i /></span>
        <span className="np-text"><strong>{song.title}</strong><small>{song.artist}</small></span>
      </button>
      <button type="button" className="icon-btn" aria-label={playing ? "Pause music" : "Play music"} data-sfx="none" onClick={toggleRadio}>{playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>
      <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={18} aria-hidden="true" /></button>
      <span className="np-line" aria-hidden="true"><i style={{ transform: `scaleX(${time.secs ? Math.min(1, time.at / time.secs) : 0})` }} /></span>
      {open && createPortal(<RadioDialog onClose={() => setOpen(false)} />, document.body)}
    </aside>
  );
}

function Row({ song, on, playing }: { song: Song; on: boolean; playing: boolean }) {
  const live = on && playing;
  return (
    <li>
      <button type="button" className={`zr-song${on ? " is-on" : ""}`} aria-current={on || undefined} aria-label={`${live ? "Pause" : "Play"} ${song.title} by ${song.artist}`} data-sfx="none" onClick={() => (on ? toggleRadio() : playSong(song.file))}>
        {live ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        <span><strong>{song.title}</strong><small>{song.artist}</small></span>
        <time>{clock(song.secs)}</time>
      </button>
    </li>
  );
}

function RadioDialog({ onClose }: { onClose: () => void }) {
  const file = useSyncExternalStore(subscribeMuted, radioSong, radioSong);
  const playing = useSyncExternalStore(subscribeMuted, isRadioPlaying, isRadioPlaying);
  const [time, setTime] = useState(radioClock);
  const song = RADIO.find((s) => s.file === file);
  const [older, setOlder] = useState(!!song?.mature);
  useEffect(() => {
    setTime(radioClock());
    const id = window.setInterval(() => setTime(radioClock()), 250);
    return () => window.clearInterval(id);
  }, [file]);
  const list = (mature: boolean) => RADIO.filter((s) => !!s.mature === mature);
  return (
    <Dialog title="Zuno Radio" onClose={onClose}>
      {(close) => (
        <div className="zr">
          <header className="zr-head">
            <h2 className="dialog-title">Zuno Radio</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={close}><X size={18} aria-hidden="true" /></button>
          </header>
          <section className="zr-now" aria-label="Now playing">
            <p><strong>{song?.title ?? "Nothing on yet"}</strong><small>{song?.artist ?? "Pick a song or press play."}</small></p>
            <div className="zr-keys">
              <button type="button" className="icon-btn" aria-label="Previous song" data-sfx="none" onClick={previousSong}><SkipBack size={20} aria-hidden="true" /></button>
              <button type="button" className="icon-btn zr-play" aria-label={playing ? "Pause" : "Play"} data-sfx="none" data-autofocus onClick={toggleRadio}>{playing ? <Pause size={24} aria-hidden="true" /> : <Play size={24} aria-hidden="true" />}</button>
              <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={20} aria-hidden="true" /></button>
            </div>
            <div className="zr-seek">
              <time>{clock(time.at)}</time>
              <input type="range" min={0} max={Math.max(1, Math.round(time.secs))} step={1} value={Math.round(time.at)} disabled={!song} aria-label="Place in the song" aria-valuetext={`${clock(time.at)} of ${clock(time.secs)}`} data-sfx="none" onChange={(e) => { seekRadio(Number(e.target.value)); setTime(radioClock()); }} />
              <time>{clock(time.secs)}</time>
            </div>
          </section>
          <div className="zr-list">
            <h3>Songs</h3>
            <ul>{list(false).map((s) => <Row key={s.file} song={s} on={s.file === file} playing={playing} />)}</ul>
            <button type="button" className="zr-more" aria-expanded={older} aria-controls="zr-older" onClick={() => setOlder(!older)}>
              <span><strong>13+</strong><small>Crude humor. These play only when you pick one.</small></span>
              <ChevronDown size={18} aria-hidden="true" />
            </button>
            <ul id="zr-older" hidden={!older}>{list(true).map((s) => <Row key={s.file} song={s} on={s.file === file} playing={playing} />)}</ul>
          </div>
        </div>
      )}
    </Dialog>
  );
}
