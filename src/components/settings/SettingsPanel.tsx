import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CircleOff, Clapperboard, Leaf, LogOut, Monitor, Moon, ScrollText, SkipForward, Smartphone, Star, Sun, Sunset, Trophy, Volume2, VolumeX, Waves, Zap } from "lucide-react";
import { ReleaseNotesDialog } from "./ReleaseNotes";
import { loadBoot, saveBoot } from "../intro/boot/plan";
import { THEMES } from "../../app/themes";
import { applyA11y, applyMotion, loadA11y, loadMotion, loadSfxOn, loadTrophyPop, saveA11y, saveMotion, saveSfxOn, saveTrophyPop, type A11y, type Device, type Motion, type Theme, type TrophyPop } from "../../app/storage";
import { getVolume, isMenuMusicOn, isMuted, menuSongNow, nextMenuSong, setMenuMusicOn, setMuted, setVolume, subscribeMuted } from "../../lib/audio";
import { getTrophyVolume, playTrophy, setSfxEnabled, setTrophyVolume } from "../../lib/sfx";
import { logOut, useProfile } from "../../lib/profile";
import "./settings.css";

interface Props {
  theme: Theme;
  onTheme: (theme: Theme) => void;
  device: Device;
  onDevice: (device: Device) => void;
  onTour?: () => void;
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

function Card({ id, title, children, className = "" }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section id={`st-${id}`} className={`st-card ${className}`} aria-labelledby={`st-${id}-h`}>
      <h2 id={`st-${id}-h`} className="st-card-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`st-switch${on ? " is-on" : ""}`} onClick={() => onChange(!on)}>
      <span>{label}</span>
      <span className="st-switch-track" aria-hidden="true">
        <span className="st-switch-dot" />
      </span>
    </button>
  );
}

const BOOT_OPTIONS = [["full", "Full", Clapperboard], ["short", "Short", Zap], ["off", "Off", CircleOff]] as const;
function Segmented<T extends string>({ label, value, options, onChange, row }: { label: string; value: T; options: ReadonlyArray<readonly [T, string, typeof Moon]>; onChange: (v: T) => void; row: string }) {
  return (
    <div className="st-field">
      <span className="field-label">{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label} data-nav-row={row}>
        {options.map(([v, text, Icon]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} className={`segment${value === v ? " is-on" : ""}`} onClick={() => onChange(v)}>
            <Icon size={16} strokeWidth={1.75} />
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const THEME_ICONS: Record<Theme, typeof Moon> = { dark: Moon, light: Sun, vice: Sunset, ocean: Waves, "zuno-special": Star, anthropical: Leaf };
const DEVICE_OPTIONS = [
  ["desktop", "Desktop", Monitor],
  ["mobile", "Mobile", Smartphone],
] as const;

/** The Settings page, a section of the launcher. Profile editing lives on the Profile page. */
export function SettingsPage({ theme, onTheme, device, onDevice, onTour }: Props) {
  const muted = useSyncExternalStore(subscribeMuted, isMuted);
  const menuMusic = useSyncExternalStore(subscribeMuted, isMenuMusicOn);
  const song = useSyncExternalStore(subscribeMuted, menuSongNow);
  const [volume, setVol] = useState(getVolume);
  const [sfxOn, setSfxOn] = useState(loadSfxOn);
  const [motion, setMotion] = useState<Motion>(loadMotion);
  const [boot, setBoot] = useState(loadBoot);
  const [trophyVol, setTrophyVol] = useState(getTrophyVolume);
  const [trophyPop, setTrophyPop] = useState<TrophyPop>(loadTrophyPop);
  const profile = useProfile();
  const [a11y, setA11y] = useState<A11y>(loadA11y);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null), [notes, setNotes] = useState(false);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    const done = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  const changeA11y = (patch: Partial<A11y>) => {
    const next = { ...a11y, ...patch };
    setA11y(next);
    saveA11y(next);
    applyA11y(next, motion);
  };

  const chooseMotion = (m: Motion) => {
    setMotion(m);
    saveMotion(m);
    applyMotion(m);
  };
  const chooseSfx = (on: boolean) => {
    setSfxOn(on);
    saveSfxOn(on);
    setSfxEnabled(on);
  };

  return (
    <main className="lx-page st">
      <header className="lx-head st-head">
        <h1 className="lx-title">Settings</h1>
      </header>
      <div className="st-cards">
        <Card id="look" title="Look">
          <div className="st-themes" role="radiogroup" aria-label="Theme" data-nav-row="20">
            {THEMES.map(({ id, label, swatch }) => {
              const Icon = THEME_ICONS[id];
              return (
                <button key={id} type="button" role="radio" aria-checked={theme === id} className={`st-theme st-theme-${id}${theme === id ? " is-on" : ""}`} style={{ "--sw-bg": swatch.bg, "--sw-panel": swatch.panel, "--sw-accent": swatch.accent } as React.CSSProperties} onClick={() => onTheme(id)}>
                  <span className="st-theme-preview" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="st-theme-label">
                    <Icon size={15} strokeWidth={1.75} />
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
          <Segmented label="Layout" value={device} options={DEVICE_OPTIONS} onChange={onDevice} row="21" />
        </Card>

        <div className="st-pair st-pair-cards">
          <Card id="sound" title="Sound">
            <div className="st-list" data-nav-row="30">
              <Toggle on={!muted} label="Music" onChange={(on) => setMuted(!on)} />
              <Toggle on={menuMusic && !muted} label="Menu music" onChange={(on) => { if (on && muted) setMuted(false); setMenuMusicOn(on); }} />
              <Toggle on={sfxOn} label="Sound effects" onChange={chooseSfx} />
            </div>
            <label className="settings-range" data-nav-row="33">
              <Trophy size={18} aria-hidden="true" />
              <input type="range" min={0} max={100} step={10} value={Math.round(trophyVol * 100)} aria-label="Trophy sounds" aria-valuetext={trophyVol ? `${Math.round(trophyVol * 100)} percent` : "Off"} onChange={(e) => { const v = Number(e.target.value) / 100; setTrophyVol(v); setTrophyVolume(v); }} onPointerUp={() => playTrophy("silver")} onKeyUp={() => playTrophy("silver")} />
              <span className="settings-range-value">{trophyVol ? `${Math.round(trophyVol * 100)}%` : "Off"}</span>
            </label>
            <Segmented label="Startup" value={boot} options={BOOT_OPTIONS} onChange={(v) => { setBoot(v); saveBoot(v); }} row="32" />
            <div className="st-field">
              <span className="field-label">Trophy pop-ups</span>
              <div className="segmented" role="radiogroup" aria-label="Trophy pop-ups" data-nav-row="34">
                {([["full", "Full show"], ["short", "Plate only"], ["off", "Off"]] as const).map(([v, text]) => (
                  <button key={v} type="button" role="radio" aria-checked={trophyPop === v} className={`segment${trophyPop === v ? " is-on" : ""}`} onClick={() => { setTrophyPop(v); saveTrophyPop(v); if (v === "full") playTrophy("gold"); }}>{text}</button>
                ))}
              </div>
              <p className="field-hint">Off still earns them. A pop-up can also be skipped, or all of them at once.</p>
            </div>
            <p className="field-hint">Full plays once a day, and a short one after that.</p>
            {song && (
              <div className="st-song">
                <span>Now playing: <strong>{song}</strong></span>
                <button type="button" className="btn btn-quiet st-action" onClick={nextMenuSong}><SkipForward size={16} aria-hidden="true" /> Next song</button>
              </div>
            )}
            <label className="settings-range" data-nav-row="31">
              {volume === 0 || muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(volume * 100)}
                aria-label="Volume"
                disabled={muted}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100;
                  setVol(v);
                  setVolume(v);
                }}
              />
              <span className="settings-range-value">{Math.round(volume * 100)}%</span>
            </label>
          </Card>

          <Card id="motion" title="Background motion">
            <div className="st-motion" role="radiogroup" aria-label="Background motion" data-nav-row="40">
              {(
                [
                  ["full", "Full 3D", "Everything moves."],
                  ["calm", "Calm", "Gradients drift."],
                  ["off", "Still", "A frozen backdrop."],
                ] as const
              ).map(([value, label, hint]) => (
                <button key={value} type="button" role="radio" aria-checked={motion === value} className={`st-option${motion === value ? " is-on" : ""}`} onClick={() => chooseMotion(value)}>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <Card id="a11y" title="Accessibility">
          <div className="st-field">
            <span className="field-label">Motion</span>
            <div className="segmented" role="radiogroup" aria-label="Motion" data-nav-row="45">
              {(
                [
                  ["system", "System"],
                  ["reduced", "Reduced"],
                  ["full", "Full"],
                ] as const
              ).map(([v, text]) => (
                <button key={v} type="button" role="radio" aria-checked={a11y.motion === v} className={`segment${a11y.motion === v ? " is-on" : ""}`} onClick={() => changeA11y({ motion: v })}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          <div className="st-field">
            <span className="field-label">Text size</span>
            <div className="segmented" role="radiogroup" aria-label="Text size" data-nav-row="46">
              {([100, 115, 130] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={a11y.text === v} className={`segment${a11y.text === v ? " is-on" : ""}`} onClick={() => changeA11y({ text: v })}>
                  {v}%
                </button>
              ))}
            </div>
          </div>
          <div className="st-list" data-nav-row="47">
            <Toggle on={a11y.contrast} label="High contrast" onChange={(on) => changeA11y({ contrast: on })} />
            <Toggle on={a11y.cvd} label="Color-blind-safe accents" onChange={(on) => changeA11y({ cvd: on })} />
          </div>
        </Card>

        <Card id="app" title="App">
          <div className="st-actions" data-nav-row="48">
            {onTour && (
              <button type="button" className="btn btn-quiet st-action" onClick={onTour}>
                Show the tour again
              </button>
            )}
            <button type="button" className="btn btn-quiet st-action" onClick={() => setNotes(true)}>
              <ScrollText size={16} /> Release notes
            </button>
            {installEvent && (
              <button
                type="button"
                className="btn btn-quiet st-action"
                onClick={() => {
                  void installEvent.prompt();
                  setInstallEvent(null);
                }}
              >
                Install Zuno
              </button>
            )}
          </div>
        </Card>

        <footer id="st-about" className="st-strip" aria-label="About">
          <span className="settings-version">Zuno v{__APP_VERSION__}</span>
          <span className="st-strip-note">Look, layout and sound are saved on this device{profile ? " and with your profile" : ""}.</span>
          {profile && (
            <button type="button" className="btn btn-quiet st-signout" onClick={() => void logOut()} data-nav-row="50">
              <LogOut size={16} />
              Sign out
            </button>
          )}
        </footer>
      </div>
      {notes && <ReleaseNotesDialog onClose={() => setNotes(false)} />}
    </main>
  );
}
