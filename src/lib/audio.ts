/**
 * Hover music, from the tracks in public/music. Resting the mouse on a game
 * tile for a few seconds fades that game's track in from the start; moving off
 * fades it out. Everything is optional: a missing file, a blocked player or a
 * muted toggle simply means silence. Nothing here can throw into the app.
 */

export type SoundTheme = "jeopardy" | "headbands" | "liar" | "rpg" | "blackjack" | "drawit" | "feud" | "gridiron" | "tidewater" | "kithward" | "upcycle" | "coldaisle";

/**
 * Each game's track. A missing or broken file means silence: a game never
 * borrows another game's theme.
 */
const TRACKS: Record<SoundTheme, string[]> = {
  jeopardy: ["Jeopardy.mp3"],
  headbands: ["Headbands.mp3"],
  liar: ["LIAR.mp3"],
  rpg: ["Rock Paper Gamble.mp3"],
  blackjack: ["Blackjack.mp3"],
  drawit: ["Draw It.mp3"],
  feud: ["Survey Feud.mp3"],
  gridiron: ["Gridiron GM.mp3"],
  tidewater: ["Tidewater.mp3"],
  kithward: ["Kithward.mp3"],
  upcycle: ["UPCYCLE.mp3"],
  coldaisle: ["Cold Aisle.mp3"],
};

/** A song on Zuno Radio. `file` is its place under public/music. */
export interface Song { file: string; title: string; artist: string; /** Seconds. */ secs: number; /** Played only when somebody picks it, never by the shuffle. */ mature?: true }
const calm = (title: string, secs: number): Song => ({ file: `background/${title}.mp3`, title, artist: "HoliznaCC0", secs });
const older = (file: string, title: string, artist: string, secs: number): Song => ({ file: `Background Music/13+/${file}.mp3`, title, artist, secs, mature: true });
/** The menus of Gridiron GM. By Kevin MacLeod (incompetech.com), CC BY 4.0: public/music/gridiron/CREDITS.md. */
export const GRIDIRON_SONGS: readonly Song[] = [{ file: "gridiron/MTA.mp3", title: "MTA", artist: "Kevin MacLeod", secs: 177 }, { file: "gridiron/RetroFuture Dirty.mp3", title: "RetroFuture Dirty", artist: "Kevin MacLeod", secs: 206 }, { file: "gridiron/Basic Implosion.mp3", title: "Basic Implosion", artist: "Kevin MacLeod", secs: 190 }, { file: "gridiron/Organic Grunge.mp3", title: "Organic Grunge", artist: "Kevin MacLeod", secs: 209 }];
/** Zuno's own theme, made for the home screen (scripts/zuno-home-theme.py). It opens every visit; the shuffle follows. */
export const HOME_THEME = "background/Zuno Home.mp3";
/** Every song in Zuno that is not a game's own. A new one needs its file and a line here. */
export const RADIO: readonly Song[] = [
  { file: HOME_THEME, title: "Home", artist: "Zuno", secs: 128 },
  calm("Bubbles", 148), calm("One Night In France", 195), calm("Tranquil Mindscape", 154), calm("Tokyo Sunset", 139), calm("Doodles", 138), calm("Warm Fuzz", 173),
  calm("Calm Currents", 148), calm("Lucid", 145), calm("Walking Away", 156), calm("Shimmer", 181), calm("Still Life", 135), calm("Theta Frequency", 127),
  ...GRIDIRON_SONGS,
  older("1-01 Everything Is Racist", "Everything Is Racist", "Rucka Rucka Ali", 159),
  older("1-02 Peein' on the French", "Peein' on the French", "Rucka Rucka Ali", 205),
  older("1-09 Full of Crap", "Full of Crap", "Rucka Rucka Ali", 89),
  older("1-12 Talking Chinese (feat. DJ Not Nice)", "Talking Chinese", "Rucka Rucka Ali, DJ Not Nice", 227),
  older("1-16 Feel the Bern (When You Pee)", "Feel the Bern (When You Pee)", "Rucka Rucka Ali", 221),
  older("1-22 Can't Stop Stealing", "Can't Stop Stealing", "Rucka Rucka Ali", 242),
  older("Arthur Morgan - Not Like Dutch (ft. John & Dutch) [Official Music Video]", "Not Like Dutch (ft. John & Dutch)", "SurplusPotatoes", 183),
  older("Baby Baby Baby Oil ~ Rucka Rucka Ali", "Baby Baby Baby Oil", "Rucka Rucka Ali", 231),
];
/**
 * Menu music: the home screen, the library and settings, and nowhere else. The songs for everybody play one after another in a
 * new order each visit. They step aside for hover and game-page music and pick up where they left off.
 */
export const MENU_TRACKS: readonly string[] = RADIO.filter((x) => !x.mature).map((x) => x.file);
/** The songs marked 13+. Only the 13+ loop, or somebody picking one, plays them. */
export const OLDER_TRACKS: readonly string[] = RADIO.filter((x) => x.mature).map((x) => x.file);

/** Off: the shuffle, as always. All: the chosen list, round after round. Song: the one that is on, over and over. */
export type LoopMode = "off" | "all" | "song";
export type LoopList = "pg" | "older";
const LOOP_KEY = "zuno.radio.loop";
const OLDER_OK_KEY = "zuno.radio.older-ok";
const MENU_KEY = "zuno.menumusic";
/** It sits under the game tracks. */
const MENU_LEVEL = 0.5;

export const SOUND_THEMES = Object.keys(TRACKS) as SoundTheme[];
export const isSoundTheme = (t: string): t is SoundTheme => t in TRACKS;

/** On a game's page its music keeps playing, softer than on the tiles. */
const HOLD_LEVEL = 0.45;

const MUTE_KEY = "zuno.muted";
const VOLUME_KEY = "zuno.level";
/** Loudest real gain for music, at 100% on the meter. */
const MUSIC_MAX = 0.75;
const DEFAULT_VOLUME = 0.7;
/** Quick fades used when switching games or nudging the volume. */
const CROSSFADE_MS = 900;
/** Gap allowed between tiles before the music counts as left. */
const LEAVE_GRACE_MS = 1500;
/** How long the pointer rests on a tile before its music starts. */
const HOVER_DELAY_MS = 700;
const FADE_IN_MS = 1800;
const FADE_OUT_MS = 700;

let muted = readMuted();
let volume = readVolume();
let theme: SoundTheme = "jeopardy";
let playing: HTMLAudioElement | null = null;
let hoverTimer: number | undefined;
/** Set when the browser refused to play; the next click or key press retries. */
let blocked = false;
let hoveringTile = false;
/** Set while a game page holds its music: hovering elsewhere cannot stop it. */
let held = false;
let level = 1;
/**
 * Somebody put the radio on by hand while a game's music had the floor (on its page, or inside the game from the control center).
 * The radio keeps it until it is paused or the person moves between the menus and a game.
 */
let pinned = false;
const gain = () => perceptualGain(volume) * MUSIC_MAX * level;
let menuOn = false;
let menuAudio: HTMLAudioElement | null | undefined;
let menuWanted = readMenuWanted();
/** The songs still to come, next one last, and the one that is on. */
let menuQueue: string[] = [];
let menuSong = "";
let songWay = 1;
/** What played before, newest last, for going back. */
let menuPast: string[] = [];
/** Songs that would not load, in a row: after a whole round of them the menu gives up and stays silent. */
let menuMisses = 0;
let loopMode: LoopMode = readLoop();
/** Everybody's list at the start of every visit: the 13+ one is never on until somebody turns it on. */
let loopList: LoopList = "pg";
/** The next song, fetched while this one ends, so that there is no gap between them. */
let warmed: HTMLAudioElement | null = null;
const players = new Map<SoundTheme, HTMLAudioElement | null>();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function readLoop(): LoopMode {
  try {
    const v = localStorage.getItem(LOOP_KEY);
    return v === "all" || v === "song" ? v : "off";
  } catch {
    return "off";
  }
}

function readMenuWanted(): boolean {
  try {
    return localStorage.getItem(MENU_KEY) !== "0";
  } catch {
    return true;
  }
}

function readVolume(): number {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

/**
 * Maps the 0-1 meter onto amplitude so the slider tracks perceived loudness
 * (loudness halves every 10 dB): 70% on the meter sounds about 70% as loud as
 * 100%. Shared by music and sound effects.
 */
export function perceptualGain(v: number): number {
  if (v <= 0) return 0;
  return Math.pow(Math.min(1, v), 1.66);
}

export const isMuted = () => muted;
/** Meter level from 0 to 1, as shown to the person. */
export const getVolume = () => volume;

export function setVolume(next: number) {
  volume = Math.max(0, Math.min(1, next));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    /* storage unavailable: the level lasts for this visit */
  }
  if (playing) fadeTo(playing, gain(), 120);
  if (menuAudio && !menuAudio.paused) fadeTo(menuAudio, menuGain(), 120);
  // Dragging the level up from zero turns sound back on.
  if (muted && volume > 0) setMuted(false);
  else listeners.forEach((l) => l());
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
  if (next) stopMusic(FADE_OUT_MS, true);
  syncMenu(next ? FADE_OUT_MS : FADE_IN_MS);
  if (!next && held) startMusic();
  listeners.forEach((l) => l());
}

export function subscribeMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** How loud music under a menu is, 0 to 1. */
export const underMenus = () => (muted ? 0 : menuGain());
const menuGain = () => perceptualGain(volume) * MUSIC_MAX * MENU_LEVEL;

/** Every song once in a new order, and never the one that just played again first. */
export function shuffled(songs: readonly string[], last: string, random: () => number = Math.random): string[] {
  const out = [...songs];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [out[i], out[k]] = [out[k], out[i]];
  }
  if (out.length > 1 && out[out.length - 1] === last) out.unshift(out.pop()!);
  return out;
}
/** What plays on its own right now. The 13+ songs only with Loop on and the switch at 13+. */
export const autoTracks = (): readonly string[] => (loopMode === "all" && loopList === "older" ? OLDER_TRACKS : MENU_TRACKS);
function fillQueue() {
  if (!menuQueue.length) {
    menuQueue = shuffled(autoTracks(), menuSong);
    // The very first song of a visit is Zuno's own.
    if (!menuSong && menuQueue.includes(HOME_THEME)) menuQueue = [...menuQueue.filter((x) => x !== HOME_THEME), HOME_THEME];
  }
}
function cueSong(a: HTMLAudioElement) {
  fillQueue();
  tune(a, menuQueue.pop()!);
}
/** Its address. Plus signs and ampersands stay as they are: not every server turns them back. */
export const songUrl = (file: string) => `${import.meta.env.BASE_URL}music/${encodeURI(file).replace(/[#?]/g, encodeURIComponent)}`;
function tune(a: HTMLAudioElement, file: string) {
  menuSong = file;
  a.src = songUrl(file);
  // The browser's own loop goes round without a gap.
  a.loop = loopMode === "song";
  warmed = null;
}
/** The last seconds of a song: the next one is fetched already. */
function warmNext(a: HTMLAudioElement) {
  if (warmed || loopMode === "song" || !(a.duration - a.currentTime < 12)) return;
  fillQueue();
  warmed = new Audio(songUrl(menuQueue[menuQueue.length - 1]));
  warmed.preload = "auto";
}
const menuHeard = () => !muted && (pinned || (menuOn && menuWanted && !playing && !held));

function menuPlayer(): HTMLAudioElement | null {
  if (menuAudio !== undefined) return menuAudio;
  try {
    const a = new Audio();
    a.preload = "auto";
    a.volume = 0;
    a.addEventListener("playing", () => {
      menuMisses = 0;
      // A song that was still loading when he went into a game, or a media key: not in there.
      if (!menuHeard()) a.pause();
    });
    a.addEventListener("ended", () => {
      // A browser that did not go round by itself.
      if (loopMode === "song") {
        a.currentTime = 0;
        syncMenu(60);
      } else advance(loopMode === "all" ? 60 : FADE_IN_MS);
    });
    a.addEventListener("timeupdate", () => warmNext(a));
    a.addEventListener("error", () => {
      if (++menuMisses >= autoTracks().length) {
        menuAudio = null;
        menuSong = "";
        listeners.forEach((l) => l());
      } else advance(FADE_IN_MS);
    });
    cueSong(a);
    menuAudio = a;
  } catch {
    menuAudio = null;
  }
  return menuAudio;
}

const remember = () => { if (menuSong) menuPast = [...menuPast, menuSong].slice(-30); };
/** On to the next song. */
export function nextMenuSong() {
  advance(FADE_IN_MS);
}
function advance(fadeMs: number) {
  const a = menuAudio;
  if (!a) return;
  songWay = 1;
  a.pause();
  remember();
  cueSong(a);
  syncMenu(fadeMs);
  listeners.forEach((l) => l());
}
/** The song that can be heard now, or null. */
export const menuSongNow = (): string | null => (menuAudio && menuHeard() ? songOf(menuSong)?.title ?? null : null);
const songOf = (file: string) => RADIO.find((x) => x.file === file);

// ---------- Zuno Radio: the same player, with somebody at the dial ----------

/** The file of the song that is on the dial, playing or not. */
export const radioSong = (): string => menuSong;
export const isRadioPlaying = () => !!menuAudio && menuHeard();
/** Where it is and how long it is, in seconds. */
export const radioClock = (): { at: number; secs: number } => ({ at: menuAudio?.currentTime ?? 0, secs: Number.isFinite(menuAudio?.duration) ? menuAudio!.duration : songOf(menuSong)?.secs ?? 0 });
/** Turns on whatever would keep a song that was asked for from being heard. */
function soundOn() {
  if (volume === 0) setVolume(DEFAULT_VOLUME);
  if (muted) setMuted(false);
  if (menuOn && !menuWanted) setMenuMusicOn(true);
  if (!menuOn || playing || held) {
    pinned = true;
    stopMusic(FADE_OUT_MS, true);
  }
}
/** Gives the floor back to the game's own music. */
function unpin() {
  if (!pinned) return;
  pinned = false;
  if (held) startMusic(CROSSFADE_MS);
}
/** Plays one song now. When it ends the shuffle goes on. */
export function playSong(file: string) {
  if (!songOf(file)) return;
  const a = menuPlayer();
  if (!a) return;
  if (file !== menuSong) {
    songWay = RADIO.findIndex((x) => x.file === file) < RADIO.findIndex((x) => x.file === menuSong) ? -1 : 1;
    a.pause();
    remember();
    tune(a, file);
    menuQueue = menuQueue.filter((x) => x !== file);
  }
  soundOn();
  syncMenu(250);
  listeners.forEach((l) => l());
}
export function toggleRadio() {
  if (isRadioPlaying()) {
    unpin();
    if (menuOn) setMenuMusicOn(false);
    else syncMenu(FADE_OUT_MS);
    listeners.forEach((l) => l());
  } else {
    menuPlayer();
    soundOn();
    syncMenu(250);
    listeners.forEach((l) => l());
  }
}
/** Back to the start of the song, or, in its first seconds, to the one before. */
export function previousSong() {
  const a = menuAudio;
  if (!a) return;
  const before = menuPast.at(-1);
  if (a.currentTime > 3 || !before) {
    a.currentTime = 0;
    return;
  }
  songWay = -1;
  menuPast = menuPast.slice(0, -1);
  a.pause();
  tune(a, before);
  syncMenu(250);
  listeners.forEach((l) => l());
}
export const radioLoop = (): LoopMode => loopMode;
export const radioList = (): LoopList => loopList;
export function setRadioLoop(mode: LoopMode) {
  if (mode === loopMode) return;
  const before = autoTracks();
  loopMode = mode;
  try {
    localStorage.setItem(LOOP_KEY, mode);
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
  if (menuAudio) menuAudio.loop = mode === "song";
  if (autoTracks() !== before) relist();
  listeners.forEach((l) => l());
}
export const nextLoop = (mode: LoopMode): LoopMode => (mode === "off" ? "all" : mode === "all" ? "song" : "off");
/** Has somebody on this device said yes to the 13+ songs before? */
export function isOlderAgreed(): boolean {
  try {
    return localStorage.getItem(OLDER_OK_KEY) === "1";
  } catch {
    return false;
  }
}
/** Which way the last change of song went: 1 on, -1 back. The record comes in from that side. */
export const radioWay = () => songWay;
/** Which songs the loop goes through. Choosing 13+ is the yes; PG moves on from a 13+ song at once. */
export function setRadioList(list: LoopList) {
  if (list === "older") {
    try {
      localStorage.setItem(OLDER_OK_KEY, "1");
    } catch {
      /* storage unavailable: it asks again next time */
    }
  }
  if (list === loopList) return;
  loopList = list;
  relist();
  if (list === "pg" && songOf(menuSong)?.mature) nextMenuSong();
  listeners.forEach((l) => l());
}
/** Another list: its round starts with the next song. */
function relist() {
  menuQueue = [];
  menuMisses = 0;
  warmed = null;
  // A player that gave up on the other list gets another try.
  if (menuAudio === null) menuAudio = undefined;
}
export function seekRadio(at: number) {
  if (menuAudio && Number.isFinite(menuAudio.duration)) menuAudio.currentTime = Math.max(0, Math.min(menuAudio.duration - 0.25, at));
}
export const isMenuMusicOn = () => menuWanted;
/** The person's own choice about menu music. Game music keeps its own rules. */
export function setMenuMusicOn(on: boolean) {
  menuWanted = on;
  try {
    localStorage.setItem(MENU_KEY, on ? "1" : "0");
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
  syncMenu(on ? FADE_IN_MS : FADE_OUT_MS);
  listeners.forEach((l) => l());
}

/** Play the menu music when it should be heard; otherwise fade it out (keeping its place). */
function syncMenu(fadeMs = CROSSFADE_MS) {
  if (typeof window === "undefined") return;
  const want = menuHeard();
  const a = want ? menuPlayer() : menuAudio;
  if (!a) return;
  if (!want) {
    const quiet = () => { if (!menuHeard()) a.pause(); };
    if (!a.paused) {
      fadeTo(a, 0, fadeMs, quiet);
      // A fade needs pictures to be drawn, and a game that is starting draws few. It is quiet by then either way.
      window.setTimeout(quiet, fadeMs + 250);
    }
    return;
  }
  try {
    if (a.paused) {
      a.volume = 0;
      a.play()?.catch(() => {
        blocked = true;
      });
    }
    fadeTo(a, menuGain(), fadeMs);
  } catch {
    /* ignore */
  }
}

/** The main menu, library and settings turn it on; every other screen turns it off. */
export function setMenuMusic(on: boolean) {
  if (menuOn === on) return;
  menuOn = on;
  unpin();
  syncMenu(on ? FADE_IN_MS : FADE_OUT_MS);
  listeners.forEach((l) => l());
}

export function setSoundTheme(next: SoundTheme) {
  theme = next;
}

/** A game's page: play its music softly and keep it going until released. */
export function holdMusic(t: SoundTheme) {
  held = true;
  level = HOLD_LEVEL;
  if (theme !== t || !playing) {
    theme = t;
    startMusic(CROSSFADE_MS);
  } else fadeTo(playing, gain(), CROSSFADE_MS);
}

/**
 * Duck a held game track under a big moment (a market crash, a finale), then bring it back.
 * Only affects a track that a game page is holding; the saved volume is untouched.
 */
let duckTimer: number | undefined;
export function duckMusic(ms: number, depth = 0.25) {
  if (!held || !playing) return;
  const p = playing;
  fadeTo(p, gain() * depth, 150);
  if (typeof window === "undefined") return;
  window.clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => {
    if (held && playing === p) fadeTo(p, gain(), 600);
  }, ms);
}

/** Whatever music is on steps back for a trophy and returns softly. */
let yieldTimer: number | undefined;
export function yieldMusic(ms: number) {
  duckMusic(ms, 0.3);
  const a = menuAudio;
  // On its way out already: a new fade here would take the place of that one, and it would never be stopped.
  if (!a || a.paused || !menuHeard() || typeof window === "undefined") return;
  fadeTo(a, menuGain() * 0.3, 180);
  window.clearTimeout(yieldTimer);
  yieldTimer = window.setTimeout(() => { if (menuAudio === a && !a.paused && menuHeard()) fadeTo(a, menuGain(), 900); }, ms);
}

/** Leaving a game's page: fade its music out and hand control back to hovering. */
export function releaseMusic() {
  held = false;
  level = 1;
  stopMusic(CROSSFADE_MS, true);
}

function player(t: SoundTheme, choice = 0): HTMLAudioElement | null {
  if (players.has(t)) return players.get(t) ?? null;
  const file = TRACKS[t][choice];
  if (!file) {
    players.set(t, null);
    return null;
  }
  let audio: HTMLAudioElement | null = null;
  try {
    audio = new Audio(`${import.meta.env.BASE_URL}music/${encodeURIComponent(file)}`);
    // Load ahead so the music starts the moment the hover delay ends.
    audio.preload = "auto";
    audio.loop = true;
    audio.volume = 0;
    audio.addEventListener("error", () => {
      // Missing file: try the game's fallback track, or stay silent.
      if (players.get(t) !== audio) return;
      players.delete(t);
      const next = player(t, choice + 1);
      if (playing === audio) {
        playing = null;
        if (next && theme === t) startMusic(CROSSFADE_MS);
      }
    });
  } catch {
    audio = null;
  }
  players.set(t, audio);
  return audio;
}

/** Ramp a player's volume over a short time. Used for both fade in and fade out. */
const fadeIds = new WeakMap<HTMLAudioElement, number>();
export function fadeTo(audio: HTMLAudioElement, target: number, ms: number, done?: () => void) {
  const from = audio.volume;
  const start = performance.now();
  const id = (fadeIds.get(audio) ?? 0) + 1;
  fadeIds.set(audio, id); // A newer fade on the same track replaces this one.
  const step = (now: number) => {
    if (fadeIds.get(audio) !== id) return;
    const k = Math.min(1, (now - start) / ms);
    try {
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
    } catch {
      return;
    }
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

/** Fade the current game's track in from the beginning. */
export function startMusic(fadeMs = FADE_IN_MS) {
  if (muted || pinned || typeof window === "undefined") return;
  const audio = player(theme);
  if (!audio) return;
  if (playing === audio && !audio.paused) return;
  if (playing) stopMusic(CROSSFADE_MS, true);
  try {
    audio.volume = 0;
    audio.currentTime = 0;
    playing = audio;
    syncMenu(CROSSFADE_MS);
    audio.play()?.catch(() => {
      // The browser refused: no click or key press on the page yet. Try again on the next one.
      if (playing === audio) playing = null;
      blocked = true;
    });
    fadeTo(audio, gain(), fadeMs);
  } catch {
    /* ignore */
  }
}

/** Fade out whatever is playing. */
export function stopMusic(fadeMs = FADE_OUT_MS, force = false) {
  window.clearTimeout(hoverTimer);
  // A game page's music only stops when the page lets go of it.
  if (held && !force) return;
  const audio = playing;
  playing = null;
  if (!audio) return;
  syncMenu(fadeMs + 300);
  fadeTo(audio, 0, fadeMs, () => {
    if (playing !== audio) audio.pause();
  });
}

/**
 * Called from a click or key press. Browsers only let a page play sound after
 * one, so each track is started silently and stopped inside that gesture;
 * from then on hovering can start the music.
 */
export function unlockAudio() {
  blocked = false;
  SOUND_THEMES.forEach((t) => {
    const a = player(t);
    if (!a || a === playing) return;
    try {
      a.muted = true;
      const started = a.play();
      const reset = () => {
        if (a === playing) return;
        a.pause();
        a.currentTime = 0;
        a.muted = false;
      };
      if (started) started.then(reset, () => (a.muted = false));
      else reset();
    } catch {
      a.muted = false;
    }
  });
  // The menu song was refused before this press. It is allowed now.
  syncMenu(FADE_IN_MS);
}

/** Warm up every track so none has to load when the music starts. */
function preloadAll() {
  SOUND_THEMES.forEach((t) => {
    const a = player(t);
    try {
      a?.load();
    } catch {
      /* ignore */
    }
  });
}

const TILE_SELECTOR = ".tile, .lib-tile";

/** One delegated listener for the whole app. Mouse only; touch gets no music. */
export function installHoverSounds(): () => void {
  preloadAll();
  let current: Element | null = null;
  let leaveTimer: number | undefined;
  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || held) return;
    const target = e.target as Element | null;
    // Adjusting the volume keeps the music going so the level can be heard.
    if (target?.closest?.(".corner")) {
      window.clearTimeout(leaveTimer);
      return;
    }
    const tile = target?.closest?.(TILE_SELECTOR) ?? null;
    if (tile === current) return;
    current = tile;
    hoveringTile = !!tile;
    window.clearTimeout(hoverTimer);
    window.clearTimeout(leaveTimer);
    if (!tile) {
      if (playing) leaveTimer = window.setTimeout(() => stopMusic(), LEAVE_GRACE_MS);
      return;
    }
    // The tile selects itself on hover, which sets the theme; wait a moment for that.
    // Music already playing crossfades straight to the new game; otherwise it waits.
    hoverTimer = playing ? window.setTimeout(() => startMusic(CROSSFADE_MS), 120) : window.setTimeout(() => startMusic(), HOVER_DELAY_MS);
  };
  // Browsers only allow sound after the person clicks or types on the page.
  const onGesture = () => {
    if (!blocked) return;
    blocked = false;
    if (hoveringTile || held) startMusic();
    else syncMenu(FADE_IN_MS);
  };
  document.addEventListener("pointerdown", onGesture, true);
  document.addEventListener("keydown", onGesture, true);
  const onLeave = () => {
    window.clearTimeout(leaveTimer);
    if (held) return;
    hoveringTile = false;
    current = null;
    stopMusic();
  };
  document.addEventListener("pointerover", onOver, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    document.removeEventListener("pointerover", onOver);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("pointerdown", onGesture, true);
    document.removeEventListener("keydown", onGesture, true);
    stopMusic();
  };
}
