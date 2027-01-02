import { Fragment, useMemo } from "react";
import { X } from "lucide-react";
import { RELEASE_NOTES } from "../../lib/releaseNotes";
import { Dialog } from "../ui/Dialog";
import { MessageText } from "../ui/RichText";

/** One note file as blocks: headings, lists (one level nested) and paragraphs. The marks inside a line are MessageText's. */
function Blocks({ body }: { body: string }) {
  const out = useMemo(() => {
    type B = { k: "h2" | "h3" | "p"; t: string } | { k: "list"; items: Array<{ t: string; kids: string[] }> };
    const blocks: B[] = [];
    let skippedTitle = false, para = "", list: Extract<B, { k: "list" }> | null = null;
    const flushPara = () => { if (para.trim()) blocks.push({ k: "p", t: para.trim() }); para = ""; };
    const flushList = () => { if (list) blocks.push(list); list = null; };
    for (const raw of body.split("\n")) {
      const line = raw.trimEnd(), head = /^(#{1,6})\s+(.+)$/.exec(line.trim());
      const item = /^(\s*)-\s+(.+)$/.exec(line);
      if (!line.trim()) { flushPara(); flushList(); continue; }
      if (line.trim() === "---") { flushPara(); flushList(); continue; }
      if (head) {
        flushPara(); flushList();
        const text = head[2].trim();
        if (head[1].length === 1 && !skippedTitle) { skippedTitle = true; continue; } // the version heading is the section title
        blocks.push({ k: head[1].length >= 3 ? "h3" : "h2", t: text });
        continue;
      }
      if (item) {
        flushPara();
        list ??= { k: "list", items: [] };
        const nested = item[1].length >= 2 && list.items.length > 0;
        if (nested) list.items[list.items.length - 1].kids.push(item[2].trim());
        else list.items.push({ t: item[2].trim(), kids: [] });
        continue;
      }
      flushList();
      para += `${para ? " " : ""}${line.trim()}`;
    }
    flushPara(); flushList();
    return blocks;
  }, [body]);
  return (
    <>
      {out.map((b, i) =>
        b.k === "list" ? (
          <ul key={i} className="zrn-list">
            {b.items.map((it, j) => (
              <li key={j}>
                <MessageText text={it.t} />
                {it.kids.length > 0 && (
                  <ul className="zrn-list is-nested">
                    {it.kids.map((kid, k) => (
                      <li key={k}>
                        <MessageText text={kid} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ) : b.k === "p" ? (
          <p key={i} className="zrn-p">
            <MessageText text={b.t} />
          </p>
        ) : (
          <Fragment key={i}>
            {b.k === "h2" ? (
              <h4 className="zrn-h2">
                <MessageText text={b.t} />
              </h4>
            ) : (
              <h5 className="zrn-h3">
                <MessageText text={b.t} />
              </h5>
            )}
          </Fragment>
        ),
      )}
    </>
  );
}

/** All the release notes, newest first, exactly as they are written in docs/release-notes. */
export function ReleaseNotesDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Release notes" onClose={onClose} wide>
      {(close) => (
        <div className="zrn">
          <div className="zrn-head">
            <h2 className="dialog-title">Release notes</h2>
            <button type="button" className="icon-btn" aria-label="Close release notes" data-autofocus onClick={close}>
              <X size={19} />
            </button>
          </div>
          <p className="dialog-text">Everything that has changed in Zuno, newest first. The top set is what is on its way.</p>
          {RELEASE_NOTES.map((n) => (
            <section key={n.id} className="zrn-set" aria-label={n.title}>
              <h3 className="zrn-version">{n.title}</h3>
              <div className="zrn-body">
                <Blocks body={n.body} />
              </div>
            </section>
          ))}
        </div>
      )}
    </Dialog>
  );
}
