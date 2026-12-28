import { useEffect, useState } from "react";
import { ChevronLeft, Gamepad2, MessageCircle } from "lucide-react";
import { getEngine } from "../../games/registry";
import { playSfx } from "../../lib/sfx";
import { useRoom } from "../../lib/room";
import { chatList, friendList, invite, openDm, personOf, setDesk, useDesk, useSocial } from "../../lib/social";
import { ROOM_RE } from "../../lib/socialCore";
import { TileCover } from "../dashboard/GameTile";
import { doing, Face, Name } from "./bits";
import { ChatRow, useAsk } from "./SocialPage";
import { ThreadView } from "./ThreadView";
import "./social.css";

/** The games a room can be opened for from here. */
export const ROOM_GAMES = ["rpg", "blackjack", "drawit", "feud", "liar", "headbands"] as const;

/** Friends in the control center: write to them, or bring them into the game you are in. Nothing underneath is left for it. */
export function FriendsPanel({ onJoin, onHost, onPage }: { onJoin: (room: string) => void; onHost: (gameType: string) => void; onPage?: () => void }) {
  const s = useSocial(), { chat, invite: waiting } = useDesk(), room = useRoom(), { problem, busy, ask } = useAsk(), [asked, setAsked] = useState<ReadonlySet<string>>(new Set()), [pick, setPick] = useState<string | null>(null);
  const here = room && ROOM_RE.test(room.path) ? room.path : null;
  useEffect(() => setAsked(new Set()), [here]);
  if (chat && s.chats[chat]) return <ThreadView key={chat} cid={chat} small onJoin={onJoin} head={<button type="button" className="icon-btn" aria-label="All friends" onClick={() => setDesk({ chat: null })}><ChevronLeft size={20} /></button>} />;
  const call = (uid: string) => void ask(async () => { await invite(uid, here!); setAsked((x) => new Set(x).add(uid)); }, "arrive");
  const friends = friendList(s), groups = chatList(s).filter((c) => c.kind === "group" || (c.other && !s.friends[c.other])).slice(0, 6);
  if (pick) return (
    <div className="fp">
      <header className="so-top"><button type="button" className="icon-btn" aria-label="Back" onClick={() => setPick(null)}><ChevronLeft size={20} /></button><div className="so-title"><strong>Play what with {personOf(s, pick).name}?</strong><small>A room opens, and they get the invite.</small></div></header>
      <div className="fp-games">{ROOM_GAMES.map((g, i) => <button key={g} type="button" data-autofocus={i ? undefined : ""} onClick={() => { setDesk({ invite: pick }); onHost(g); }}><span className="so-cover" aria-hidden="true"><TileCover gameType={g} /></span><strong>{getEngine(g)?.title}</strong></button>)}</div>
    </div>
  );
  return (
    <div className="fp">
      <h2>Friends</h2>
      {here && <p className="cc-hint">You are in room {here.split("/")[1]}. Whoever you invite can join with one press.</p>}
      {waiting && !here && <p className="cc-hint">{personOf(s, waiting).name} gets an invite as soon as the room is open.</p>}
      {problem && <p role="alert">{problem}</p>}
      {friends.length ? (
        <ul>{friends.map((f, i) => (
          <li key={f.uid}><Face p={f.person} presence={f.p} size={44} /><span><strong><Name p={f.person} /></strong><small>{f.p?.say || doing(f.p)}</small></span>
            <button type="button" className="btn btn-secondary" data-autofocus={i ? undefined : ""} disabled={busy} onClick={() => void ask(async () => setDesk({ chat: await openDm(f.uid) }), "open")}><MessageCircle size={16} /> Message</button>
            <button type="button" className="btn btn-primary" disabled={busy || asked.has(f.uid)} onClick={() => { if (here) call(f.uid); else { playSfx("open"); setPick(f.uid); } }}><Gamepad2 size={16} /> {asked.has(f.uid) ? "Invited" : "Invite"}</button></li>
        ))}</ul>
      ) : <p className="so-none">Nobody on your list yet. {onPage ? "Add friends on the Friends page." : "Add friends on the Friends page, when you are out of the game."}</p>}
      {groups.length > 0 && <ul className="fp-chats">{groups.map((c) => <ChatRow key={c.id} s={s} c={c} on={false} onOpen={() => { playSfx("open"); setDesk({ chat: c.id }); }} />)}</ul>}
      {onPage && <button type="button" className="btn btn-quiet" onClick={onPage}>Open the Friends page</button>}
    </div>
  );
}
