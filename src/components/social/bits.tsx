import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getEngine } from "../../games/registry";
import { playedAgo } from "../../lib/playStats";
import { isOnline, onlyEmoji, type Chat, type Person, type Presence } from "../../lib/socialCore";
import { personOf, picture, type SocialState } from "../../lib/social";
import { Avatar } from "../avatar/AvatarView";
import { ZunoMark } from "../brand/Logo";
import { StyledUsername } from "../cosmetics/Cosmetics";
import { Sidekick, type Mood } from "../cosmetics/Party";

export const time = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export const day = (at: number) => { const d = playedAgo(at); return /ago$/.test(d) ? new Date(at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : d; };
export const soon = (at: number) => { const n = Date.now() - at; return n < 60_000 ? "Now" : n < 3_600_000 ? `${Math.floor(n / 60_000)} min` : playedAgo(at) === "Today" ? time(at) : playedAgo(at); };

export const Name = ({ p }: { p: Person }) => <StyledUsername name={p.name} styleId={p.avatar.style} />;
/** What a friend is doing. */
export function doing(p: Presence | undefined): string {
  if (!p) return "Offline";
  if (isOnline(p)) return p.game ? `Playing ${getEngine(p.game)?.title ?? "a game"}` : "On Zuno";
  return p.at ? `Last here ${playedAgo(p.at).toLowerCase()}` : "Offline";
}
export function Face({ p, presence, size = 40 }: { p: Person; presence?: Presence; size?: number }) {
  return <span className="so-face" data-on={isOnline(presence) ? (presence?.game ? "playing" : "here") : undefined}><Avatar name={p.name} avatar={p.avatar} size={size} /></span>;
}
/** Zuno itself: the Zuno mark on an official message, so it never reads as one player's words. */
export function ZunoFace({ size = 40 }: { size?: number }) {
  return (
    <span className="so-zuno-face" style={{ width: size, height: size }} role="img" aria-label="Zuno">
      <ZunoMark size={Math.round(size * 0.68)} flat />
    </span>
  );
}
/** One picture for a chat: the other one's, or up to three of a group's, or the dress the group wears. */
export function ChatFace({ s, c, size = 44 }: { s: SocialState; c: Chat; size?: number }) {
  if (c.kind === "dm") return <Face p={personOf(s, c.other)} presence={c.other ? s.presence[c.other] : undefined} size={size} />;
  const who = Object.keys(c.members).filter((u) => u !== s.me).slice(0, 3);
  const stack = <span className="so-stack" style={{ width: size, height: size }} data-n={who.length}>{(who.length ? who : [s.me!]).map((u) => <Avatar key={u} name={personOf(s, u).name} avatar={{ ...personOf(s, u).avatar, deco: null }} size={Math.round(size * (who.length > 1 ? 0.6 : 0.9))} />)}</span>;
  if (!c.look?.color && !c.look?.icon) return stack;
  return <span className="so-lookface" style={{ width: size, height: size, background: c.look.color ?? undefined }} data-icon={!!c.look.icon}>{c.look.icon ? <span style={{ fontSize: Math.round(size * 0.55) }} aria-hidden>{c.look.icon}</span> : <span style={{ scale: ".8" }}>{stack}</span>}</span>;
}

/** The stickers: every sidekick, in four moods. They move, and weigh nothing. */
export const STICKERS: ReadonlyArray<[string, string]> = ["cat", "duck", "snail", "first-game", "liar-twice", "tide-legend", "up-act-07-cleared", "kw-friends-16", "dragon"].flatMap((p) => [[p, "win"], [p, "ready"], [p, "out"]] as Array<[string, string]>);
const NAMES: Record<string, string> = { cat: "Cat", duck: "Duck", snail: "Snail", "first-game": "Ghost", "liar-twice": "Fox", "tide-legend": "Fish", "up-act-07-cleared": "Robot", "kw-friends-16": "Moss kith", dragon: "Dragon" };
const MOODS: Record<string, string> = { win: "dancing", ready: "hopping", out: "asleep" };
export const stickerName = (s: string) => { const [p, m] = s.split(":"); return `${NAMES[p] ?? "Somebody"} ${MOODS[m] ?? "waving"}`; };
export function Sticker({ id, size = 84 }: { id: string; size?: number }) {
  const [p, m] = id.split(":");
  return <span className="so-sticker" role="img" aria-label={stickerName(id)}><Sidekick avatar={{ color: "#888888", emoji: null, photo: null, pal: p }} mood={(m in MOODS ? m : "idle") as Mood} size={size} /></span>;
}

/** A sent picture. Its place is kept from the start, and it is only fetched once it is near. */
export function Picture({ cid, mid, w, h, mine, onOpen }: { cid: string; mid: string; w: number; h: number; mine: boolean; onOpen: (src: string) => void }) {
  const box = useRef<HTMLButtonElement>(null), [src, setSrc] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let live = true;
    const see = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; see.disconnect(); void picture(cid, mid).then((x) => live && setSrc(x)); }, { rootMargin: "300px" });
    see.observe(el);
    return () => { live = false; see.disconnect(); };
  }, [cid, mid]);
  return (
    <button ref={box} type="button" className="so-pic" style={{ "--ratio": (w / h).toFixed(3) } as CSSProperties} disabled={!src} aria-label={mine ? "Your picture. Open it large." : "A picture. Open it large."} onClick={() => src && onOpen(src)}>
      {src ? <img src={src} alt="" /> : <span>{src === null ? "This picture is gone." : ""}</span>}
    </button>
  );
}
/** A GIF from one of the three places they may come from. It says nothing to that place about this page. */
export const Gif = ({ src }: { src: string }) => { const [bad, setBad] = useState(false); return bad ? <span className="so-gone">This GIF is gone.</span> : <img className="so-gif" src={src} alt="GIF" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />; };
export { onlyEmoji };

/** A picture made small enough to send: at most 1,280 across, and lighter until it fits. A GIF goes as it is, or not at all. */
export async function shrinkToSend(file: File, max: number): Promise<{ data: string; w: number; h: number }> {
  const read = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("That file could not be read.")); r.readAsDataURL(f); });
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file is not a picture.")); i.src = url; });
    const w = img.naturalWidth || 4, h = img.naturalHeight || 3;
    if (file.type === "image/gif") {
      const data = await read(file);
      if (data.length > max) throw new Error("That GIF is too large to send. Up to 300 KB works, or paste its link from Giphy, Tenor or Imgur.");
      return { data, w, h };
    }
    for (const side of [1280, 1000, 760, 560]) {
      const k = Math.min(1, side / Math.max(w, h)), c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      if (!g) break;
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.62]) { const data = c.toDataURL("image/webp", q); if (data.length <= max) return { data, w: c.width, h: c.height }; }
    }
    throw new Error("That picture is too large to send.");
  } finally { URL.revokeObjectURL(url); }
}
