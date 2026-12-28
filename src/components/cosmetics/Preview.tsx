import { useState } from "react";
import type { CosmeticKind } from "../../lib/cosmetics";
import type { AvatarSpec } from "../avatar/avatarData";
import { Avatar, UserAvatar } from "../avatar/AvatarView";
import { StyledUsername } from "./Cosmetics";
import { ReadyMark, seatClass, Sidekick, Victory } from "./Party";

/** What an item looks like before it is worn. Point at an entrance, a stamp or a victory to see it happen again. */
export function CosmeticPreview({ kind, id, name, avatar }: { kind: CosmeticKind; id: string; name: string; avatar: AvatarSpec | null }) {
  const [n, setN] = useState(0), again = () => setN((x) => x + 1);
  const as = (x: Partial<AvatarSpec>): AvatarSpec => ({ color: avatar?.color ?? "#8A94A6", emoji: avatar?.emoji ?? null, photo: avatar?.photo ?? null, ...x });
  if (kind === "decoration") return <UserAvatar name={name} avatar={avatar} decoration={id} size={44} />;
  if (kind === "nameStyle") return <StyledUsername name={name} styleId={id} />;
  if (kind === "sidekick") return <span className="cos-big" onPointerEnter={again}><Sidekick avatar={as({ pal: id })} mood={n % 2 ? "win" : "idle"} size={48} /></span>;
  if (kind === "stamp") return <span className="cos-big" onPointerEnter={again}><ReadyMark key={n} avatar={as({ stamp: id })} ready /></span>;
  if (kind === "victory") return <span className="cos-stage" onPointerEnter={again}><b>1</b><Victory key={n} avatar={as({ win: id })} name={name} preview /></span>;
  return <span className="cos-row-wrap" onPointerEnter={again}><span key={n} className={`cos-row${seatClass(as(kind === "plate" ? { plate: id } : { enter: id }), true)}`}><Avatar name={name} avatar={as({})} size={22} /><i /></span></span>;
}
