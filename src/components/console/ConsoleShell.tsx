import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PanelBottomOpen, Search, Settings, ShieldCheck } from "lucide-react";
import { useProfile } from "../../lib/profile";
import { socialAvailable, unreadCount, useSocial } from "../../lib/social";
import { openSystemMenu } from "../../lib/systemMenu";
import { Avatar } from "../avatar/AvatarView";
import { Roll } from "./motion";
import { guestAvatar, localName } from "./people";
import "../dashboard/dashboard.css";
import "../launcher/launcher.css";
import "../launcher/library.css";
import "./console.css";

export type Section = "home" | "media" | "library" | "settings" | "profile" | "admin" | "stats" | "friends";

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 5000);
    return () => window.clearInterval(id);
  }, []);
  return <time className="cx-clock" dateTime={now.toISOString()}><Roll text={now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} /></time>;
}

/** The frame around every launcher page: sections on the left; search, settings, the control center, you and the time on the right. */
export function ConsoleShell({ section, onSection, onSearch, children, accent }: { section: Section | null; onSection: (s: Section) => void; onSearch: () => void; children: ReactNode; accent: string }) {
  const profile = useProfile();
  const name = profile?.username || localName() || "Guest";
  const tabs: Array<[Section, string]> = [["home", "Games"], ["media", "Media"], ...(socialAvailable() ? [["friends", "Friends"] as [Section, string]] : [])], news = unreadCount(useSocial());
  const at = (s: Section) => ({ "aria-current": section === s ? ("page" as const) : undefined });
  // The line under the section you are in slides to the next one.
  const nav = useRef<HTMLElement>(null), [line, setLine] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
      setLine((l) => (on ? { x: on.offsetLeft + 12, w: on.offsetWidth - 24 } : l && { ...l, w: 0 }));
    };
    place();
    void document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [section]);
  return (
    <div className="launcher cx game-scope" data-section={section ?? undefined} style={{ "--game": accent } as React.CSSProperties}>
      <header className="cx-top" data-nav-row="0">
        <nav ref={nav} className="cx-tabs" data-pad-tabs="" aria-label="Sections">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className="cx-tab" {...at(id)} onClick={() => onSection(id)}>{label}{id === "friends" && news > 0 && <span className="cx-news" aria-label={`, ${news} new`}>{news > 9 ? "9+" : news}</span>}</button>
          ))}
          <i className="cx-line" aria-hidden="true" style={line ? { translate: `${line.x}px 0`, scale: `${line.w / 100} 1` } : { scale: "0 1" }} />
        </nav>
        <div className="cx-tools">
          <button type="button" className="cx-icon" aria-label="Search the library" title="Search (/)" onClick={onSearch}><Search strokeWidth={2.25} aria-hidden="true" /></button>
          <button type="button" className="cx-icon" aria-label="Settings" title="Settings" {...at("settings")} onClick={() => onSection("settings")}><Settings strokeWidth={2} aria-hidden="true" /></button>
          {/* Shortcut only. The admin page and every admin write are guarded by the database rules. */}
          {profile?.admin && <button type="button" className="cx-icon" aria-label="Admin" title="Admin" {...at("admin")} onClick={() => onSection("admin")}><ShieldCheck strokeWidth={2} aria-hidden="true" /></button>}
          <button type="button" className="cx-icon" aria-label="Control center" title="Control center (V)" aria-haspopup="dialog" data-sfx="none" onClick={() => openSystemMenu()}><PanelBottomOpen strokeWidth={2} aria-hidden="true" /></button>
          <button type="button" className="cx-icon cx-me" aria-label={`${name}, open profile`} title={name} {...at("profile")} onClick={() => onSection("profile")}><Avatar name={name} avatar={profile?.avatar ?? guestAvatar()} size={40} /></button>
          <Clock />
        </div>
      </header>
      <div className="lx-main">{children}</div>
    </div>
  );
}
