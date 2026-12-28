import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChartNoAxesColumn, UserRoundCheck, House, LayoutGrid, MessageCircle, Music2, Radio, Settings, Trophy, UsersRound, Volume1, Volume2, VolumeX, Volume, type LucideIcon } from "lucide-react";
import { getEngine } from "../../games/registry";
import { getVolume, isMuted, setMuted, setVolume, subscribeMuted } from "../../lib/audio";
import { usingKeys } from "../../lib/audioManager";
import { useChat } from "../../lib/chat";
import { playedFor, usePlayStats } from "../../lib/playStats";
import { useProfile } from "../../lib/profile";
import { useRoom } from "../../lib/room";
import { socialAvailable, unreadCount, useSocial } from "../../lib/social";
import { FriendsPanel } from "../social/FriendsPanel";
import { isSfxEnabled, playSfx, setSfxEnabled, subscribeSfx } from "../../lib/sfx";
import { saveSfxOn } from "../../app/storage";
import { preloadBoardClips, useSoundboardListener } from "../../lib/soundboard";
import { closeSystemMenu, openSystemMenu, setSystemPanel, useSystemMenuOpen, useSystemPanel, type SystemPanel } from "../../lib/systemMenu";
import { trophyCase } from "../../lib/trophies";
import { Avatar } from "../avatar/AvatarView";
import { TileCover } from "../dashboard/GameTile";
import { movePad, type Dir } from "../navigation/padNav";
import { SoundBoard } from "../ui/SoundBoard";
import { ChatFeedItem, ChatPanel } from "./Chat";
import { Clock } from "./ConsoleShell";
import { Meter, TrophyCounts, useProgress } from "./HomeScreen";
import { TrophyArt } from "./TrophyArt";
import { TrophyPanel } from "./TrophyPanel";
import { defsOf, useMarked } from "../../lib/following";
import { Leaving, usePullDown } from "./motion";
import { guestAvatar, localName } from "./people";
import { RadioKeys, RadioPlayer, useRadio } from "./RadioPlayer";
import { Record } from "./Record";
import "./controlCenter.css";

interface Props {
  /** False on the profile screen, where there is nobody to open it yet. */
  enabled: boolean;
  /** On a launcher page: the top bar has its own button, and there is no game to leave. */
  inMenus: boolean;
  /** The game being played, or the lobby being waited in. */
  gameType: string | null;
  onHome: () => void;
  onStats: () => void;
  onSettings: () => void;
  onProfile: () => void;
  onSwitchUser: () => void;
  /** Friends: into a room, open one, or their page. */
  onJoin: (room: string) => void;
  onHost: (gameType: string) => void;
  onFriends: () => void;
}

const HOTKEY = "v";
const DIRS: Record<string, Dir> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const isText = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el?.tagName) return false;
  if (el instanceof HTMLInputElement) return !/^(range|checkbox|radio|button|submit|color|file)$/.test(el.type);
  return el.isContentEditable || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
};
const CLOSE_MS = 380;

/**
 * The control center: V, or the middle button of a controller, over any screen. Cards for what is going on, and a strip along the
 * bottom for the radio, the soundboard, the volume and the way home. It also owns the small button in the corner of a game (for
 * touch, and for unread chat) and the chat messages that pop up on their own.
 */
export function ControlCenter(props: Props) {
  const { enabled, inMenus } = props;
  const open = useSystemMenuOpen() && enabled;
  const panel = useSystemPanel();
  const room = useRoom();
  useSoundboardListener();
  // Kept here, so an unsent message survives closing the chat.
  const [draft, setDraft] = useState("");
  const chatOpen = open && panel === "chat" && !!room;
  const chat = useChat(room, chatOpen);
  const { feed, unread, dismiss } = chat;
  const root = useRef<HTMLDivElement>(null);
  const live = useRef({ open, enabled });
  live.current = { open, enabled };

  useEffect(() => { if (!enabled) closeSystemMenu(); }, [enabled]);
  useEffect(() => { if (!room && panel === "chat") setSystemPanel(null); }, [room, panel]);

  // First in line for every key, so that nothing reaches the game underneath while this is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey, hot = plain && !e.repeat && e.key.toLowerCase() === HOTKEY && !isText(e.target);
      if (!live.current.open) {
        if (!hot || !live.current.enabled) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        openSystemMenu();
        return;
      }
      e.stopImmediatePropagation();
      usingKeys();
      if (hot || e.key === "Escape") {
        e.preventDefault();
        // Back out of a panel first; V always closes.
        if (!hot && root.current?.querySelector(".cc-panel:not(.is-ghost)")) back();
        else closeSystemMenu();
        return;
      }
      const el = root.current;
      if (!el || !plain) return;
      // Nothing gets past here, so a message is sent from here. With Shift it is a new line.
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target instanceof HTMLTextAreaElement) {
        e.preventDefault();
        e.target.form?.requestSubmit();
        return;
      }
      const dir = DIRS[e.key];
      if (dir && !(isText(e.target) && (dir === "left" || dir === "right"))) {
        e.preventDefault();
        movePad(dir, el);
      } else if (e.key === "Tab") {
        const stops = Array.from(el.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [tabindex='0']")).filter((x) => x.getClientRects().length);
        const at = stops.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const back = () => {
    const was = root.current?.querySelector<HTMLElement>('.cc-icon[aria-expanded="true"]');
    setSystemPanel(null);
    playSfx("back");
    was?.focus();
  };

  // A new message pops up on screen with a soft chime.
  const lastFeed = useRef<string | null>(null);
  useEffect(() => {
    const top = feed[feed.length - 1]?.key ?? null;
    if (top && top !== lastFeed.current) playSfx("open");
    lastFeed.current = top;
  }, [feed]);

  // It stays a moment longer than it is open, to leave.
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) return setShown(true);
    const t = window.setTimeout(() => setShown(false), CLOSE_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  // The launcher steps back while the sheet is up. A running game stays exactly where it is.
  useLayoutEffect(() => {
    if (!open || !inMenus) return;
    const d = document.documentElement;
    d.style.setProperty("--cc-y", `${Math.round(window.scrollY + window.innerHeight * 0.4)}px`);
    d.dataset.cc = "";
    return () => { delete d.dataset.cc; };
  }, [open, inMenus]);

  const badge = !!room && unread > 0 && !chatOpen;
  return (
    <>
      {enabled && !inMenus && !open && (
        <div className="corner">
          <button type="button" className="icon-btn corner-main" aria-haspopup="dialog" aria-label={badge ? `Control center, ${unread} unread message${unread === 1 ? "" : "s"}` : "Control center"} title="Control center (V)" onClick={() => openSystemMenu(badge ? "chat" : null)}>
            <LayoutGrid size={20} strokeWidth={1.5} />
            {badge && <span className="corner-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
          </button>
        </div>
      )}
      {(open || shown) && (
        <div ref={root} className={`cc${open ? "" : " is-leaving"}`} data-in-game={inMenus ? undefined : ""} inert={!open}>
          <Center {...props} panel={panel === "chat" && !room ? null : panel} unread={badge ? unread : 0} online={!!room} chat={<ChatPanel chat={chat} value={draft} onChange={setDraft} />} />
        </div>
      )}
      {room && !chatOpen && feed.length > 0 && (
        <ul className="chat-feed" aria-label="New chat messages">
          {feed.map((m) => (
            <ChatFeedItem key={m.key} m={m} onTimeout={() => dismiss(m.key)} onOpen={() => { dismiss(m.key); openSystemMenu("chat"); }} />
          ))}
        </ul>
      )}
    </>
  );
}

function useSound() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const volume = useSyncExternalStore(subscribeMuted, getVolume, () => 0.7);
  const sfx = useSyncExternalStore(subscribeSfx, isSfxEnabled, () => true);
  const percent = Math.round(volume * 100), silent = muted || percent === 0;
  const Icon: LucideIcon = silent ? VolumeX : percent < 34 ? Volume : percent < 67 ? Volume1 : Volume2;
  return { muted, percent, silent, sfx, Icon };
}

function Center({ inMenus, gameType, panel, unread, online, chat, onHome, onStats, onSettings, onProfile, onSwitchUser, onJoin, onHost, onFriends }: Props & { panel: SystemPanel | null; unread: number; online: boolean; chat: React.ReactNode }) {
  const profile = useProfile();
  const name = profile?.username || localName() || "Guest";
  const social = useSocial(), news = unreadCount(social);
  const engine = gameType ? getEngine(gameType) : undefined;
  const stats = usePlayStats();
  const progress = useProgress();
  const { song, playing } = useRadio();
  const sound = useSound();
  const box = useRef<HTMLDivElement>(null);
  const pull = usePullDown(box, closeSystemMenu);
  // A panel opens out of the button that called it.
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>(".cc-panel:not(.is-ghost)"), by = box.current?.querySelector<HTMLElement>('.cc-icon[aria-expanded="true"]');
    if (el && by) el.style.setProperty("--ox", `${Math.round(by.getBoundingClientRect().left + by.offsetWidth / 2 - el.offsetLeft)}px`);
  }, [panel]);

  // Focus comes in with it and goes back where it was.
  useEffect(() => {
    const from = document.activeElement;
    playSfx("wake");
    void preloadBoardClips();
    return () => {
      playSfx("rest");
      if (from instanceof HTMLElement && from.isConnected && from !== document.body) from.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const el = box.current;
    (el?.querySelector<HTMLElement>(".cc-panel:not(.is-ghost) [data-autofocus]") ?? (el?.contains(document.activeElement) ? null : el?.querySelector<HTMLElement>("button")))?.focus({ preventScroll: true });
  }, [panel]);

  const leave = (then: () => void) => () => { closeSystemMenu(); then(); };
  const strip: Array<{ id: string; label: string; Icon?: LucideIcon; face?: React.ReactNode; panel?: SystemPanel; run?: () => void; mark?: number }> = [
    { id: "home", label: "Home", Icon: House, run: leave(onHome) },
    ...(engine ? [{ id: "game", label: `Back to ${engine.title}`, face: <TileCover gameType={engine.gameType} />, run: closeSystemMenu }] : []),
    { id: "radio", label: "Zuno Radio", Icon: Radio, panel: "radio" },
    { id: "board", label: "Soundboard", Icon: Music2, panel: "board" },
    { id: "volume", label: sound.silent ? "Sound is off" : `Volume ${sound.percent}%`, Icon: sound.Icon, panel: "volume" },
    ...(profile && socialAvailable() ? [{ id: "friends", label: "Friends", Icon: UserRoundCheck, panel: "friends" as const, mark: news }] : []),
    { id: "trophies", label: "Trophies", Icon: Trophy, panel: "trophies" },
    ...(online ? [{ id: "chat", label: online && profile ? "Room chat" : "Chat", Icon: MessageCircle, panel: "chat" as const, mark: unread }] : []),
    ...(inMenus ? [
      { id: "stats", label: "Your stats", Icon: ChartNoAxesColumn, run: leave(onStats) },
      { id: "settings", label: "Settings", Icon: Settings, run: leave(onSettings) },
      { id: "me", label: name, face: <Avatar name={name} avatar={profile?.avatar ?? guestAvatar()} size={34} />, run: leave(onProfile) },
      { id: "switch", label: "Switch player", Icon: UsersRound, run: leave(onSwitchUser) },
    ] : []),
  ];
  const own = trophyCase(progress, engine?.gameType);
  // The ones that are followed: this game's first.
  const followed = defsOf(useMarked("follow")).filter((d) => !progress[d.id]?.at).sort((a, b) => Number(b.gameType === engine?.gameType) - Number(a.gameType === engine?.gameType));
  const mine = engine ? stats[engine.gameType] : undefined;
  return (
    <>
      <button type="button" className="cc-shade" tabIndex={-1} aria-label="Close the control center" data-sfx="none" onClick={closeSystemMenu} />
      <div ref={box} className="cc-box" role="dialog" aria-modal="true" aria-label="Control center">
        {/* On a launcher page the top bar's own clock shows through. */}
        {!inMenus && <Clock />}
        {panel ? (
          <Leaving as="section" key={panel} className="cc-panel" data-panel={panel} aria-label={strip.find((s) => s.panel === panel)?.label}>
            {panel === "radio" && <><h2>Zuno Radio</h2><RadioPlayer /></>}
            {panel === "board" && <><h2>Soundboard</h2><SoundBoard /><p className="cc-hint">{sound.silent ? "Sound is off, so you will not hear the board." : !sound.sfx ? "Sound effects are off, so you will not hear the board." : online ? "Plays for everyone in this room." : "Plays on this device."}</p></>}
            {panel === "volume" && <VolumePanel sound={sound} />}
            {panel === "chat" && <><h2>Chat</h2>{chat}</>}
            {panel === "trophies" && <TrophyPanel gameType={engine?.gameType ?? null} onStats={inMenus ? leave(onStats) : undefined} />}
            {panel === "friends" && <FriendsPanel onJoin={(r) => leave(() => onJoin(r))()} onHost={(g) => leave(() => onHost(g))()} onPage={inMenus ? leave(onFriends) : undefined} />}
          </Leaving>
        ) : (
          <Leaving key="cards" className="cc-cards">
            {engine && (
              <button type="button" className="cc-card" data-note="0" style={{ "--game": engine.appearance.accentColor } as React.CSSProperties} data-sfx="none" onClick={closeSystemMenu}>
                <span className="cc-card-art" aria-hidden="true"><TileCover gameType={engine.gameType} /></span>
                <small>{mine?.secs ? `${playedFor(mine.secs)} played` : "Now playing"}</small>
                <strong>Back to {engine.title}</strong>
              </button>
            )}
            <div className="cc-card cc-now">
              <Record />
              <button type="button" className="cc-now-open" data-note="2" onClick={() => setSystemPanel("radio")}>
                <small>{playing ? "Zuno Radio" : "Zuno Radio is paused"}</small>
                <strong>{song?.title ?? "Pick a song"}</strong>
                {song && <small>{song.artist}</small>}
              </button>
              <RadioKeys />
            </div>
            <button type="button" className="cc-card cc-board" data-note="4" onClick={() => setSystemPanel("board")}>
              <Music2 className="cc-card-icon" strokeWidth={1.5} aria-hidden="true" />
              <small>{online ? "Everyone hears it" : "Eight sounds"}</small>
              <strong>Soundboard</strong>
            </button>
            {own.total > 0 && (inMenus ? (
              <button type="button" className="cc-card" data-note="6" onClick={() => setSystemPanel("trophies")}><TrophyCounts own={own} size={40} /><small>Level {own.level}</small><strong>Trophies</strong></button>
            ) : (
              <button type="button" className="cc-card" data-note="6" onClick={() => setSystemPanel("trophies")}>{followed.length ? <ul className="cc-follow" aria-label="Trophies you follow">{followed.map((d) => { const n = Math.min(d.goal, progress[d.id]?.count ?? 0); return <li key={d.id}><TrophyArt def={d} /><span><b>{d.label}</b>{d.goal > 1 ? <Meter value={n / d.goal} label={`${d.label}: ${n} of ${d.goal}`} /> : <small>{d.description}</small>}</span></li>; })}</ul> : <TrophyCounts own={own} size={40} />}<small>{own.earned.length} of {own.total} earned</small><strong>Trophies</strong></button>
            ))}
            {!engine && inMenus && (
              <button type="button" className="cc-card" data-note="7" onClick={leave(onSwitchUser)}><Avatar name={name} avatar={profile?.avatar ?? guestAvatar()} size={64} /><small>Playing as {name}</small><strong>Switch player</strong></button>
            )}
          </Leaving>
        )}
        <button type="button" className="cc-grip" tabIndex={-1} data-sfx="none" aria-label="Pull down to close" {...pull}><i aria-hidden="true" /></button>
        <nav className="cc-strip" aria-label="Controls">
          {strip.map(({ id, label, Icon, face, panel: to, run, mark }, i) => (
            <button key={id} type="button" className="cc-icon" data-note={i} data-sfx={run === closeSystemMenu ? "none" : undefined} aria-label={mark ? `${label}, ${mark} unread` : label} aria-expanded={to ? panel === to : undefined} onClick={() => (to ? setSystemPanel(panel === to ? null : to) : run!())}>
              {Icon ? <Icon strokeWidth={2} aria-hidden="true" /> : <span className="cc-face">{face}</span>}
              {!!mark && <span className="corner-badge" aria-hidden="true">{mark > 9 ? "9+" : mark}</span>}
              <span className="cc-tip" aria-hidden="true">{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}

function VolumePanel({ sound: { muted, percent, silent, sfx, Icon } }: { sound: ReturnType<typeof useSound> }) {
  return (
    <>
      <h2>Volume</h2>
      <div className="cc-volume">
        <Icon key={Icon.displayName} size={24} aria-hidden="true" />
        <input type="range" min={0} max={100} step={1} value={muted ? 0 : percent} data-autofocus="" aria-label="Volume" aria-valuetext={silent ? "Off" : `${percent} percent`} style={{ "--level": `${muted ? 0 : percent}%` } as React.CSSProperties} onChange={(e) => setVolume(Number(e.target.value) / 100)} />
        <output key={silent ? "off" : percent}>{silent ? "Off" : `${percent}%`}</output>
      </div>
      <div className="cc-switches">
        <button type="button" role="switch" aria-checked={!silent} className="cc-switch" onClick={() => {
          // Turning it on at 0% would still be silent, so the level comes back too.
          if (silent && percent === 0) setVolume(0.7);
          setMuted(!silent);
        }}>All sound<i aria-hidden="true" /></button>
        <button type="button" role="switch" aria-checked={sfx} className="cc-switch" onClick={() => { saveSfxOn(!sfx); setSfxEnabled(!sfx); }}>Sound effects<i aria-hidden="true" /></button>
      </div>
    </>
  );
}
