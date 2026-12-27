import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { isOlderAgreed, isRadioPlaying, nextLoop, nextMenuSong, playSong, previousSong, RADIO, radioClock, radioList, radioLoop, radioSong, seekRadio, setRadioList, setRadioLoop, subscribeMuted, toggleRadio, type LoopMode, type Song } from "../../lib/audio";
import { playSfx } from "../../lib/sfx";
import "./radio.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function useRadio() {
  const file = useSyncExternalStore(subscribeMuted, radioSong, radioSong);
  const playing = useSyncExternalStore(subscribeMuted, isRadioPlaying, isRadioPlaying);
  return { file, playing, song: RADIO.find((s) => s.file === file) };
}

export const Bars = ({ live }: { live: boolean }) => <span className={`zr-bars${live ? " is-live" : ""}`} aria-hidden="true"><i /><i /><i /></span>;

const LOOP_SAYS: Record<LoopMode, string> = { off: "Loop: off", all: "Loop: all songs", song: "Loop: song" };
const LOOP_SHORT: Record<LoopMode, string> = { off: "Off", all: "Loop", song: "Song" };

/** The loop key. One set of arrows for all three states: each press turns them half way round, and a 1 lands in the middle for a song. */
function LoopKey({ size }: { size: number }) {
  const loop = useSyncExternalStore(subscribeMuted, radioLoop, radioLoop);
  const [turns, setTurns] = useState(0);
  return (
    <button
      type="button"
      className="icon-btn zr-loop"
      data-loop={loop}
      aria-label={LOOP_SAYS[loop]}
      title={LOOP_SAYS[loop]}
      data-sfx="none"
      onClick={() => {
        const next = nextLoop(loop);
        setTurns((n) => n + 1);
        playSfx(next === "off" ? "toggleOff" : "toggleOn");
        setRadioLoop(next);
      }}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className="zr-loop-arrows" style={{ transform: `rotate(${turns * 180}deg)` }}><path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" /></g>
        <path className="zr-loop-one" d="M11 10.5 12.4 9.6v4.9" />
      </svg>
      <span className="zr-loop-word" aria-hidden="true"><b key={loop}>{LOOP_SHORT[loop]}</b></span>
      <span className="sr-only" role="status">{turns ? LOOP_SAYS[loop] : ""}</span>
    </button>
  );
}

/** Which songs the loop goes through. The first time, 13+ says what it is and asks, in the place of the keys. */
function ListSwitch({ onAsk }: { onAsk: () => void }) {
  const list = useSyncExternalStore(subscribeMuted, radioList, radioList);
  const older = list === "older";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={older}
      aria-label="13+ songs"
      className="zr-rate"
      data-sfx="none"
      onClick={() => {
        if (!older && !isOlderAgreed()) return onAsk();
        playSfx(older ? "toggleOff" : "toggleOn");
        setRadioList(older ? "pg" : "older");
      }}
    >
      <i aria-hidden="true" /><span aria-hidden="true">PG</span><span aria-hidden="true">13+</span>
    </button>
  );
}

function AskOlder({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }), []);
  return (
    <span ref={box} className="zr-ask" role="group" aria-label="Turn on the 13+ songs?">
      <small>Crude humor. Plays out loud.</small>
      <span>
        <button type="button" className="zr-ask-no" data-sfx="dismiss" onClick={onDone}>Keep PG</button>
        <button type="button" data-sfx="none" onClick={() => { playSfx("toggleOn"); setRadioList("older"); onDone(); }}>Play 13+</button>
      </span>
    </span>
  );
}

/** Loop, its list, and the question that comes with it. */
function LoopControls({ size, children }: { size: number; children: React.ReactNode }) {
  const loop = useSyncExternalStore(subscribeMuted, radioLoop, radioLoop);
  const [ask, setAsk] = useState(false);
  const back = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (loop !== "all") setAsk(false); }, [loop]);
  const done = () => {
    setAsk(false);
    requestAnimationFrame(() => back.current?.querySelector<HTMLElement>(".zr-rate")?.focus({ preventScroll: true }));
  };
  return (
    <span ref={back} className={`zr-controls${ask ? " is-asking" : ""}`}>
      <span className="zr-front" inert={ask}>
        {children}
        <LoopKey size={size} />
        <span className="zr-rate-slot" inert={loop !== "all"} data-open={loop === "all" || undefined}><ListSwitch onAsk={() => { playSfx("open"); setAsk(true); }} /></span>
      </span>
      {ask && <AskOlder onDone={done} />}
    </span>
  );
}

/** Back, play or pause, on, and the loop. */
export function RadioKeys({ size = 20 }: { size?: number }) {
  const { playing } = useRadio();
  return (
    <span className="zr-mini"><LoopControls size={size}>
      <button type="button" className="icon-btn" aria-label="Previous song" data-sfx="none" onClick={previousSong}><SkipBack size={size} aria-hidden="true" /></button>
      <button type="button" className="icon-btn" aria-label={playing ? "Pause music" : "Play music"} data-sfx="none" onClick={toggleRadio}>{playing ? <Pause size={size + 2} aria-hidden="true" /> : <Play size={size + 2} aria-hidden="true" />}</button>
      <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={size} aria-hidden="true" /></button>
    </LoopControls></span>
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
        <div className="zr-keys"><LoopControls size={22}>
          <button type="button" className="icon-btn" aria-label="Previous song" data-sfx="none" onClick={previousSong}><SkipBack size={22} aria-hidden="true" /></button>
          <button type="button" className="icon-btn zr-play" aria-label={playing ? "Pause" : "Play"} data-sfx="none" data-autofocus="" onClick={toggleRadio}>{playing ? <Pause size={26} aria-hidden="true" /> : <Play size={26} aria-hidden="true" />}</button>
          <button type="button" className="icon-btn" aria-label="Next song" data-sfx="none" onClick={nextMenuSong}><SkipForward size={22} aria-hidden="true" /></button>
        </LoopControls></div>
      </section>
      <div className="zr-list">
        <ul aria-label="Songs">{list(false)}</ul>
        <button type="button" className="zr-more" aria-expanded={older} aria-controls="zr-older" onClick={() => setOlder(!older)}>
          <span><strong>13+</strong><small>Crude humor. Only when you pick one, or loop them.</small></span>
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        <ul id="zr-older" hidden={!older}>{list(true)}</ul>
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
