import { useCallback, useEffect, useRef, useState } from "react";
import type { KithwardFile } from "../../game-files/schema/kithward";
import { gameFontStyle } from "../gameFont";
import { listSlots, loadSave, migrateSave, writeSave, type SlotInfo } from "./persist/kwSave";
import type { KwSave } from "./state/save";
import { NewGame, Slots, Title, type Pending } from "./ui/screens/Front";
import { KithwardVista } from "./KithwardVista";
import "./kithward.css";

interface Props {
  file: KithwardFile;
  onExit: () => void;
}

type View = { name: "title" } | { name: "slots" } | { name: "new"; slot: number } | { name: "game" };
export type SaveStatus = { kind: "saved" | "unsaved" | "saving" | "error"; error?: string };

/** Root: title ⇄ slots ⇄ game. Owns the save and its writes; everything else is pure rules or presentation. */
export function KithwardPlay({ file, onExit }: Props) {
  const [view, setView] = useState<View>({ name: "title" });
  const [save, setSave] = useState<KwSave | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [latest, setLatest] = useState<SlotInfo | null | undefined>(undefined);
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const [notes, setNotes] = useState<string[]>([]);
  const saveRef = useRef<KwSave | null>(null);
  saveRef.current = save;

  // A file opened from the importer that already holds a save goes straight to the slot picker with it.
  useEffect(() => {
    if (!file.content.save) return;
    const m = migrateSave(file.content.save);
    if (m.ok) {
      setPending({ save: m.save, warnings: m.notes });
      setView({ name: "slots" });
    }
  }, [file]);

  useEffect(() => {
    if (view.name !== "title") return;
    let live = true;
    void listSlots().then((list) => {
      if (!live) return;
      const ok = list.filter((x): x is SlotInfo => !!x && !x.corrupt).sort((a, b) => b.updatedAt - a.updatedAt);
      setLatest(ok[0] ?? null);
    });
    return () => {
      live = false;
    };
  }, [view.name]);

  const persist = useCallback(async () => {
    const s = saveRef.current;
    if (!s) return { ok: true };
    setStatus({ kind: "saving" });
    const r = await writeSave(s);
    setStatus(r.ok ? { kind: "saved" } : { kind: "error", error: r.error });
    return r;
  }, []);

  // Save on the way out (tab close or unmount).
  useEffect(() => {
    const before = () => {
      if (saveRef.current) void writeSave(saveRef.current);
    };
    window.addEventListener("beforeunload", before);
    return () => {
      window.removeEventListener("beforeunload", before);
      before();
    };
  }, []);

  const play = (s: KwSave, n: string[] = []) => {
    setSave(s);
    setNotes([...n, ...s.notices]);
    s.notices = [];
    setView({ name: "game" });
    void writeSave(s);
  };

  const continueLatest = async () => {
    if (!latest) return;
    const r = await loadSave(latest.slot);
    if (r.status === "ok") play(r.save, r.notes);
    else setView({ name: "slots" });
  };

  return (
    <div className="kw-root" style={gameFontStyle("kithward")}>
      {view.name !== "game" && <KithwardVista caption={view.name === "title"} />}
      {view.name !== "game" && <div className="kw-scrim" aria-hidden="true" />}
      {view.name === "title" && <Title latest={latest} onContinue={() => void continueLatest()} onNew={() => setView({ name: "slots" })} onLoad={() => setView({ name: "slots" })} onExit={onExit} />}
      {view.name === "slots" && <Slots pending={pending} clearPending={() => setPending(null)} onPlay={play} onNew={(slot) => setView({ name: "new", slot })} onBack={() => setView({ name: "title" })} />}
      {view.name === "new" && <NewGame slot={view.slot} onBegin={(s) => play(s)} onBack={() => setView({ name: "slots" })} />}
      {view.name === "game" && save && (
        <div className="kw-front">
          <div className="kw-panel is-primary" role="status">
            <h2>{save.name}'s journal</h2>
            {notes.map((n) => <p key={n} className="kw-muted">{n}</p>)}
            <p className="kw-muted">{status.kind === "error" ? status.error : "The valley is still being drawn."}</p>
            <button className="kw-btn" onClick={async () => { await persist(); setSave(null); setView({ name: "title" }); }}>Save and quit to title</button>
          </div>
        </div>
      )}
    </div>
  );
}
