import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Gamepad2, LogOut, Menu, Plus, UserRoundPen, X } from "lucide-react";
import { logOut, profilesAvailable, useProfile } from "../../lib/profile";
import { isReducedMotion } from "../../lib/reducedMotion";
import { playSfx, unlockSfx } from "../../lib/sfx";
import { Avatar, AvatarPicker } from "../avatar/AvatarView";
import type { AvatarSpec } from "../avatar/avatarData";
import { ZunoLogo, ZunoMark, ZunoWordmark } from "../brand/Logo";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { AuthForm } from "../profile/AccountForms";
import { Leaving, useGhost } from "./motion";
import { forgetUser, guestAvatar, knownUsers, localName, rememberUser, saveGuest } from "./people";
import "./gate.css";

type View = { name: "pick" } | { name: "login"; as?: string } | { name: "guest" };
/** How long an account may take to load before the screen stops waiting for it. */
const PATIENCE_MS = 5000;
const LEAVE_MS = 620;
/** The opening: how long before the profiles come in, and how long its logo takes to go. */
const OPEN_MS = 2500, OPEN_OUT_MS = 500;
/** How much faster it runs when somebody only switches player. */
const QUICK = 1.9;
let opened = false;

/** A press this soon after the start was meant for whatever came before it, not to skip. */
const SKIP_AFTER_MS = 450;

/**
 * The opening. In the dark the halves of the mark come in from both sides and lock; that lights the room (ZunoField draws the
 * light, on the same clock, while `data-opening` is set), the name slides out, and the profiles follow. It waits until the page
 * is really in front of somebody, and any press after its first moments goes straight to the profiles. With reduced motion the
 * logo only fades in and out.
 */
function useOpening(show: boolean): { phase: "wait" | "play" | "out" | null; speed: number; calm: boolean } {
  const [speed] = useState(() => (opened ? QUICK : 1));
  const [calm] = useState(isReducedMotion);
  const [phase, setPhase] = useState<"wait" | "play" | "out" | null>(show ? "wait" : null);
  const end = useCallback(() => setPhase((p) => (p === "play" ? "out" : p)), []);
  // Not in a tab in the background, and not in the busy frames in which the app itself is starting.
  useEffect(() => {
    if (phase !== "wait") return;
    let raf = 0, late = 0;
    const go = () => {
      if (document.visibilityState !== "visible") return;
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      // A browser too busy to draw two frames still gets to the profiles.
      late = window.setTimeout(() => setPhase("play"), 500);
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setPhase("play"))));
    };
    go();
    document.addEventListener("visibilitychange", go);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      document.removeEventListener("visibilitychange", go);
    };
  }, [phase]);
  useLayoutEffect(() => {
    if (phase !== "wait" && phase !== "play") return;
    // Dark from the first frame, and running from the moment it plays.
    document.documentElement.dataset.opening = calm ? "" : phase === "wait" ? "0" : String(speed);
    return () => { delete document.documentElement.dataset.opening; };
  }, [phase, speed, calm]);
  useEffect(() => {
    if (phase !== "play") return;
    // Only somebody who has pressed something here (the device question, Switch player) can be played to.
    if (navigator.userActivation?.hasBeenActive && speed === 1 && !calm) playSfx("boot");
    const from = performance.now();
    const t = window.setTimeout(end, OPEN_MS / speed);
    const skip = (e: Event) => {
      if (performance.now() - from < SKIP_AFTER_MS) return;
      if (e instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      end();
    };
    window.addEventListener("keydown", skip, true);
    window.addEventListener("pointerdown", skip, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", skip, true);
      window.removeEventListener("pointerdown", skip, true);
    };
  }, [phase, speed, calm, end]);
  useEffect(() => {
    if (phase !== "out") return;
    opened = true;
    const t = window.setTimeout(() => setPhase(null), OPEN_OUT_MS);
    return () => window.clearTimeout(t);
  }, [phase]);
  return { phase, speed, calm };
}

/**
 * The first screen: who is playing? One picture per person this device knows, and a way to log in. Picking one is also the press
 * that lets the browser play sound.
 */
export function LoginGate({ onLeave, onEnter, opening: show = true }: { /** Somebody was picked: the home screen may arrive underneath. */ onLeave: () => void; /** It has. */ onEnter: () => void; /** Play the opening first. */ opening?: boolean }) {
  const account = useProfile();
  const [late, setLate] = useState(false);
  const profile = account === undefined && late ? null : account;
  const online = profilesAvailable();
  const [view, setView] = useState<View>({ name: "pick" });
  const [options, setOptions] = useState<string | null>(null);
  const [known, setKnown] = useState(knownUsers);
  const [guest, setGuest] = useState(() => ({ name: localName(), avatar: guestAvatar() }));
  const [leaving, setLeaving] = useState(false);
  const returning = !!profile || !!guest.name;
  const root = useRef<HTMLDivElement>(null);
  const { phase: opening, speed, calm } = useOpening(show), before = opening === "wait" || opening === "play";

  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), PATIENCE_MS);
    document.documentElement.classList.add("intro-playing");
    return () => {
      window.clearTimeout(id);
      document.documentElement.classList.remove("intro-playing");
    };
  }, []);

  const enter = () => {
    if (leaving) return;
    unlockSfx();
    playSfx("welcome");
    setLeaving(true);
    onLeave();
    window.setTimeout(onEnter, LEAVE_MS);
  };
  // Remember who signs in here.
  const uid = profile?.uid ?? null;
  useEffect(() => {
    if (!profile) return;
    rememberUser(profile);
    setKnown(knownUsers());
  }, [profile]);
  const logIn = (as?: string) => {
    setOptions(null);
    setView({ name: "login", as });
  };
  const pick = () => setView({ name: "pick" });

  // Focus starts on whoever was here last.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>("[data-autofocus], .st-google")?.focus({ preventScroll: true });
  }, [view.name, profile === undefined, before]);

  // On the window: after a view changes, the focus may be nowhere for a moment.
  const back = useRef(() => {});
  back.current = () => {
    if (options) setOptions(null);
    else if (view.name !== "pick") pick();
    else return;
    playSfx("back");
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      back.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const others = known.filter((u) => u.uid !== uid);
  return (
    <div ref={root} className={`gate${leaving ? " is-leaving" : ""}`} role="dialog" aria-modal="true" aria-label="Who's playing?" data-nav-scope="">
      {(opening === "play" || opening === "out") && (
        <div className={`gate-open${opening === "out" ? " is-out" : ""}${calm ? " is-calm" : ""}`} style={{ "--speed": speed } as React.CSSProperties} aria-hidden="true">
          <ZunoMark size={48} />
          <span><ZunoWordmark height={24} /></span>
        </div>
      )}
      {!before && <div className="gate-logo"><ZunoLogo /></div>}
      {view.name === "pick" && !before && (
        <Leaving className="gate-pick">
          <h1>{returning ? "Welcome back to Zuno" : "Welcome to Zuno"}</h1>
          <p>Who's playing?</p>
          <ul className="gate-users" data-nav-row="0">
            {online && (
              <li>
                <button type="button" className="gate-user is-add" data-note="2" onClick={() => logIn()}>
                  <span className="gate-face"><Plus strokeWidth={2} aria-hidden="true" /></span>
                  <span className="gate-name">Log in</span>
                </button>
              </li>
            )}
            {profile === undefined ? (
              <li><span className="gate-user is-wait" role="status"><span className="gate-face" /><span className="gate-name">Finding your profile</span></span></li>
            ) : (
              <li className="is-main">
                <Gamepad2 className="gate-pad" strokeWidth={2} aria-hidden="true" />
                <button type="button" className="gate-user" data-note="4" data-autofocus="" data-nav-default="" data-sfx={returning ? "none" : undefined} onClick={returning ? enter : () => setView({ name: "guest" })}>
                  <span className="gate-face"><Avatar name={profile?.username ?? guest.name} avatar={profile?.avatar ?? guest.avatar} size={132} /></span>
                  <span className="gate-name">{profile ? <StyledUsername name={profile.username} styleId={profile.nameStyle} /> : guest.name || "Play as a guest"}</span>
                </button>
                {returning && (
                  <div className="gate-more">
                    <button type="button" className="gate-options" aria-expanded={options === "me"} onClick={() => setOptions(options === "me" ? null : "me")}><Menu size={18} strokeWidth={2.25} aria-hidden="true" /> Options</button>
                    {options === "me" && (
                      <Leaving className="gate-menu" role="group" aria-label="Options">
                        {profile ? (
                          <button type="button" data-sfx="back" onClick={() => { setOptions(null); void logOut(); }}><LogOut size={18} aria-hidden="true" /> Log out</button>
                        ) : (
                          <button type="button" onClick={() => { setOptions(null); setView({ name: "guest" }); }}><UserRoundPen size={18} aria-hidden="true" /> Change name and picture</button>
                        )}
                      </Leaving>
                    )}
                  </div>
                )}
              </li>
            )}
            {online && others.map((u, i) => (
              <li key={u.uid}>
                <button type="button" className="gate-user" data-note={6 + i} aria-label={`Log in as ${u.name}`} onClick={() => logIn(u.name)}>
                  <span className="gate-face"><Avatar name={u.name} avatar={u.avatar} size={104} /></span>
                  <span className="gate-name">{u.name}</span>
                </button>
                <button type="button" className="gate-forget" data-sfx="dismiss" onClick={() => { forgetUser(u.uid); setKnown(knownUsers()); }} aria-label={`Remove ${u.name} from this device`} title="Remove from this device"><X size={16} strokeWidth={2.25} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </Leaving>
      )}
      {view.name === "login" && (
        <Leaving as="section" className="gate-panel" aria-labelledby="gate-login">
          <Head id="gate-login" title={view.as ? `Log in as ${view.as}` : "Log in to Zuno"} onBack={pick} />
          <AuthForm onDone={enter} />
        </Leaving>
      )}
      {view.name === "guest" && <GuestForm start={guest} onBack={pick} onDone={(name, avatar) => { saveGuest(name, avatar); setGuest({ name, avatar }); enter(); }} />}
    </div>
  );
}

function Head({ id, title, onBack }: { id: string; title: string; onBack: () => void }) {
  return (
    <header className="gate-head">
      <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></button>
      <h1 id={id}>{title}</h1>
    </header>
  );
}

function GuestForm({ start, onBack, onDone }: { start: { name: string; avatar: AvatarSpec }; onBack: () => void; onDone: (name: string, avatar: AvatarSpec) => void }) {
  const [name, setName] = useState(start.name);
  const [avatar, setAvatar] = useState(start.avatar);
  const page = useRef<HTMLFormElement>(null);
  useGhost(page);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onDone(name.trim(), avatar);
  };
  return (
    <form ref={page} className="gate-panel" aria-labelledby="gate-guest" onSubmit={submit}>
      <Head id="gate-guest" title="Choose your picture" onBack={onBack} />
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={name} maxLength={24} autoComplete="nickname" required data-autofocus="" onChange={(e) => setName(e.target.value)} />
      </label>
      <AvatarPicker name={name} value={avatar} onChange={setAvatar} />
      <p className="field-hint">Guests are kept on this device. Log in to take your name, picture and trophies anywhere.</p>
      <button type="submit" className="btn btn-primary" data-sfx="none" disabled={!name.trim()}>Start</button>
    </form>
  );
}
