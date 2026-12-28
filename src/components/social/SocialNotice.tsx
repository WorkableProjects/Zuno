import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import { getEngine } from "../../games/registry";
import { playSfx } from "../../lib/sfx";
import { acceptFriend, dropRequest, onSocial, personOf, react, IN, runSocial, setPlaying, invite, isWatching, setDesk, useDesk, useSocial, type SocialEvent } from "../../lib/social";
import { useRoom } from "../../lib/room";
import { cleanMessage, gameOfRoom, ROOM_RE } from "../../lib/socialCore";
import { useProfile } from "../../lib/profile";
import { isLaunching, onCurtain } from "../ui/launchShow";
import { TileCover } from "../dashboard/GameTile";
import { Avatar } from "../avatar/AvatarView";
import { Name } from "./bits";
import "./socialNotice.css";

const STAY: Record<SocialEvent["kind"], number> = { request: 9000, accepted: 5600, message: 5200, group: 6000, ping: 9000, invite: 12000 };
const SOUND: Record<SocialEvent["kind"], Parameters<typeof playSfx>[0]> = { request: "welcome", accepted: "win", message: "open", group: "join", ping: "airhorn", invite: "arrive" };

/**
 * What friends do, shown over anything at the lower left, one at a time, each its own way: a request comes as a letter that opens,
 * a yes brings two faces together, a message unrolls from a face, a group gathers, a call for who is in beats like a drum, and an
 * invite is a ticket with a stub to tear. Also keeps the live part running for whoever is signed in.
 */
export function Social({ hold, playing, onChat, onPerson, onJoin }: { hold: boolean; /** The game being played, for friends to see. */ playing: string | null; onChat: (cid: string) => void; onPerson: (uid: string) => void; onJoin: (room: string) => void }) {
  const profile = useProfile(), id = profile?.uid ?? null;
  useEffect(() => { if (profile !== undefined) runSocial(profile); }, [id, profile === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPlaying(playing), [playing, id]);
  const [queue, setQueue] = useState<Array<{ key: number; e: SocialEvent }>>([]), n = useRef(0), over = useRef(false);
  useEffect(() => onSocial((e) => setQueue((q) => {
    // A run of messages in one chat is one notice, with the newest words on it.
    const rest = e.kind === "message" ? q.filter((x, i) => i === 0 || !(x.e.kind === "message" && x.e.chat === e.chat)) : q;
    return [...rest, { key: ++n.current, e }].slice(-8);
  })), []);
  useEffect(() => setQueue([]), [id]);
  // Answered or read somewhere else: it has nothing left to say.
  const s = useSocial();
  useEffect(() => setQueue((q) => { const left = q.filter(({ e }) => ("chat" in e ? !isWatching(e.chat) : e.kind === "accepted" || !!s.requests[e.who])); return left.length === q.length ? q : left; }), [s]);
  // Somebody was picked before there was a room: now there is one.
  const room = useRoom(), { invite: waiting } = useDesk();
  useEffect(() => { if (!waiting || !room || !ROOM_RE.test(room.path)) return; setDesk({ invite: null }); void invite(waiting, room.path).then(() => playSfx("arrive"), () => playSfx("wrong")); }, [room, waiting]);
  const curtain = useSyncExternalStore(onCurtain, isLaunching, () => false), now = hold || curtain ? undefined : queue[0];
  const done = () => setQueue((q) => q.slice(1));
  useEffect(() => {
    if (!now) return;
    playSfx(SOUND[now.e.kind]);
    let left = STAY[now.e.kind] * (queue.length > 2 ? 0.6 : 1), last = performance.now();
    // It waits while it is pointed at.
    const t = window.setInterval(() => { const x = performance.now(); if (!over.current) left -= x - last; last = x; if (left <= 0) done(); }, 200);
    return () => { window.clearInterval(t); over.current = false; };
  }, [now?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="sn-place" role="status" aria-live="polite" onPointerEnter={() => (over.current = true)} onPointerLeave={() => (over.current = false)}>
      {now && <SocialCard key={now.key} e={now.e} done={done} onChat={onChat} onPerson={onPerson} onJoin={onJoin} />}
    </div>
  );
}

export function SocialCard({ e, done, onChat, onPerson, onJoin }: { e: SocialEvent; done: () => void; onChat: (cid: string) => void; onPerson: (uid: string) => void; onJoin: (room: string) => void }) {
  const s = useSocial(), p = personOf(s, e.who), me = personOf(s, s.me ?? undefined);
  const chat = "chat" in e ? s.chats[e.chat] : undefined, group = chat?.kind === "group" ? chat.name : "", game = e.kind === "invite" ? gameOfRoom(e.room) : undefined;
  const go = (f: () => void) => () => { done(); f(); };
  const face = <Avatar name={p.name} avatar={p.avatar} size={52} />;
  return (
    <div className={`sn sn-${e.kind}`}>
      {e.kind === "request" && (<>
        <span className="sn-letter" aria-hidden="true"><i className="sn-paper">{face}</i><i className="sn-front" /><i className="sn-flap" /><i className="sn-seal" /></span>
        <button type="button" className="sn-text" onClick={go(() => onPerson(e.who))}><strong><Name p={p} /></strong><small>{s.requests[e.who]?.hi || "Wants to be friends"}</small></button>
        <span className="sn-do"><button type="button" className="icon-btn is-yes" aria-label="Accept" onClick={go(() => void acceptFriend(e.who).then(() => playSfx("win"), () => undefined))}><Check size={20} /></button><button type="button" className="icon-btn" aria-label="Decline" onClick={go(() => void dropRequest(e.who, true).catch(() => undefined))}><X size={20} /></button></span>
      </>)}
      {e.kind === "accepted" && (<>
        <span className="sn-pair" aria-hidden="true"><i><Avatar name={me.name} avatar={me.avatar} size={52} /></i><i>{face}</i><b /><b /><b />{Array.from({ length: 10 }, (_, i) => <u key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} />)}</span>
        <button type="button" className="sn-text" onClick={go(() => onPerson(e.who))}><strong>You and <Name p={p} /></strong><small>are friends now</small></button>
      </>)}
      {e.kind === "message" && (<>
        <span className="sn-face" aria-hidden="true">{face}</span>
        <button type="button" className="sn-text sn-bubble" onClick={go(() => onChat(e.chat))}><strong><Name p={p} />{group && <em>{group}</em>}</strong><small>{e.text}</small></button>
      </>)}
      {e.kind === "group" && (<>
        <span className="sn-ring" aria-hidden="true">{Object.keys(chat?.members ?? { [e.who]: 1 }).slice(0, 6).map((u, i, l) => { const x = personOf(s, u); return <i key={u} style={{ "--a": `${(i / l.length) * 360}deg`, "--i": i } as React.CSSProperties}><Avatar name={x.name} avatar={{ ...x.avatar, deco: null }} size={24} /></i>; })}</span>
        <button type="button" className="sn-text" onClick={go(() => onChat(e.chat))}><strong>{e.text}</strong><small>{p.name} added you to the group</small></button>
      </>)}
      {e.kind === "ping" && (<>
        <span className="sn-drum" aria-hidden="true"><b /><b /><b />{face}</span>
        <button type="button" className="sn-text" onClick={go(() => onChat(e.chat))}><strong>Who is in?</strong><small>{p.name}{group && `, ${group}`}</small></button>
        <button type="button" className="btn btn-primary" onClick={go(() => { const m = cleanMessage(e.mid, { by: e.who, at: Date.now(), k: "ping" }); if (m) void react(e.chat, m, IN).then(() => playSfx("join"), () => undefined); })}>I'm in</button>
      </>)}
      {e.kind === "invite" && (<>
        <span className="sn-ticket" aria-hidden="true">{game && <TileCover gameType={game} />}</span>
        <button type="button" className="sn-text" onClick={go(() => onChat(e.chat))}><strong>{getEngine(game ?? "")?.title ?? "A game"}</strong><small>{p.name} wants you in</small></button>
        <button type="button" className="sn-stub" onClick={go(() => e.room && onJoin(e.room))}>Join</button>
      </>)}
      {e.kind !== "request" && <button type="button" className="icon-btn sn-x" aria-label="Close" onClick={done}><X size={15} /></button>}
    </div>
  );
}
