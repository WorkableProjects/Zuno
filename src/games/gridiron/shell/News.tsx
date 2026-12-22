/** The news center: every story from something that happened, filtered, each opening what is behind it. */
import { useMemo, useState } from "react";
import { Btn, Choice, Empty, Mark, Portrait, Sheet, useShell } from "./parts";
import { NEWS_FILTERS, stories, type NewsKind, type Story } from "./selectors";
import { SCREENS } from "./nav";
import { useGm } from "../screens/ui";

export function NewsCenter({ onClose }: { onClose: () => void }) {
  const { c, update, go, openPlayer } = useGm();
  const { openGame, origin } = useShell();
  const all = useMemo(() => stories(c), [c, c.inbox.length, c.updatedAt, c.week]); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState<NewsKind | "all">("all");
  const list = all.filter((s) => f === "all" || s.kind === f);
  const [sel, setSel] = useState<string | null>(list.find((s) => s.unread)?.id ?? list[0]?.id ?? null);
  const open = list.find((s) => s.id === sel) ?? list[0];
  const unread = c.inbox.filter((m) => !m.read).length;
  const read = (s: Story) => {
    setSel(s.id);
    if (s.mail && !s.mail.read) { s.mail.read = true; update(); }
  };
  const leave = (then: () => void) => { onClose(); window.setTimeout(then, 0); };
  const p = open?.playerId !== undefined ? c.players[open.playerId] : undefined;
  const isUnread = (s: Story) => !!s.mail && !s.mail.read;
  return (
    <Sheet title="News" onClose={onClose} className="gx-newsroom" note={unread > 0 ? <Btn small look="quiet" onClick={() => { c.inbox.forEach((m) => (m.read = true)); update(); }}>Mark all {unread} read</Btn> : undefined}>
      <Choice small label="Filter news" value={f} options={NEWS_FILTERS} onChange={setF} />
      <div className="gx-news-split">
        <ul className="gx-story-list" aria-label="Stories">
          {list.map((s) => (
            <li key={s.id}>
              <button type="button" data-autofocus={s.id === open?.id || undefined} aria-current={s.id === open?.id || undefined} className={isUnread(s) ? "is-new" : ""} onClick={() => read(s)}>
                <span>{s.when} from {s.from}{isUnread(s) && <em>New</em>}</span>
                <b>{s.title}</b>
              </button>
            </li>
          ))}
          {!list.length && <li><Empty>Nothing here yet. Stories appear when something happens.</Empty></li>}
        </ul>
        {open && (
          <article className="gx-story" key={open.id}>
            {p ? <Portrait player={p} size={148} plate /> : open.game ? <span className="gx-story-marks"><Mark team={c.teams[open.game.away]} size={92} /><Mark team={c.teams[open.game.home]} size={92} /></span> : null}
            <span className="gx-dim">{open.when} from {open.from}</span>
            <h3>{open.title}</h3>
            <p>{open.body}</p>
            <div className="gx-row">
              {open.game?.result && <Btn onClick={() => leave(() => openGame(open.game!))}>Open box score</Btn>}
              {p && !c.prospects.some((x) => x.playerId === p.id) && <Btn onClick={() => leave(() => { origin.current = null; openPlayer(p.id); })}>Open {p.last}</Btn>}
              {open.go && <Btn onClick={() => leave(() => go(open.go!))}>Go to {SCREENS[open.go]?.title.toLowerCase() ?? "it"}</Btn>}
              {isUnread(open) && <Btn look="quiet" onClick={() => read(open)}>Mark as read</Btn>}
            </div>
          </article>
        )}
      </div>
    </Sheet>
  );
}
