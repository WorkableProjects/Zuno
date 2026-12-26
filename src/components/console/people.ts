import { AVATAR_COLORS, parseAvatar, saveAvatar, type AvatarSpec } from "../avatar/avatarData";
import type { Profile } from "../../lib/profile";

/** The key every join and lobby screen reads the player's name from. */
const NAME_KEY = "zuno.hb.name", AVATAR_KEY = "zuno.avatar", KNOWN_KEY = "zuno.users";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* lasts for this visit only */ } };

/** The name a signed-out player goes by on this device, if they have picked one. */
export const localName = () => get(NAME_KEY)?.trim() ?? "";
/** Their picture. Until they choose one it is always the same, so it never changes under them. */
export const guestAvatar = (): AvatarSpec => parseAvatar(get(AVATAR_KEY)) ?? { color: AVATAR_COLORS[5], emoji: null, photo: null };
export function saveGuest(name: string, avatar: AvatarSpec) {
  put(NAME_KEY, name.trim());
  saveAvatar({ color: avatar.color, emoji: avatar.emoji, photo: avatar.photo });
}

/** Accounts that have signed in on this device, so the profile screen can offer them. Name and picture only, never the email. */
export interface KnownUser { uid: string; name: string; avatar: AvatarSpec }
const MAX_KNOWN = 4;
export function knownUsers(): KnownUser[] {
  try {
    const list = JSON.parse(get(KNOWN_KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((u) => {
      const avatar = parseAvatar(u?.avatar);
      return typeof u?.uid === "string" && typeof u?.name === "string" && avatar ? [{ uid: u.uid, name: u.name.slice(0, 24), avatar }] : [];
    }).slice(0, MAX_KNOWN);
  } catch {
    return [];
  }
}
export function rememberUser(p: Profile) {
  put(KNOWN_KEY, JSON.stringify([{ uid: p.uid, name: p.username, avatar: p.avatar }, ...knownUsers().filter((u) => u.uid !== p.uid)].slice(0, MAX_KNOWN)));
}
export function forgetUser(uid: string) {
  put(KNOWN_KEY, JSON.stringify(knownUsers().filter((u) => u.uid !== uid)));
}
