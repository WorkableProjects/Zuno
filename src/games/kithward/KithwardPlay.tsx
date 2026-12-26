import { reportEvent, syncTrophies } from "../../lib/achievements";
import { kwEarned } from "./kwTrophies";
import { useSystemMenuOpen } from "../../lib/systemMenu";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KithwardFile } from "../../game-files/schema/kithward";
import { gameFontStyle } from "../gameFont";
import { listSlots, loadSave, migrateSave, writeSave, type SlotInfo } from "./persist/kwSave";
import type { KwSave } from "./state/save";
import { NewGame, Slots, Title, type Pending } from "./ui/screens/Front";
import { KithwardVista } from "./KithwardVista";
import { GameView } from "./ui/GameView";
import { Journal, SaveGlyph } from "./ui/Journal";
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

  // Trophies follow the save: what is new since the last look is reported, and what a loaded save already had joins quietly.
  const [tick, setTick] = useState(0);
  const looked = useRef<KwSave | null>(null);
  useEffect(() => {
    if (view.name !== "game" || !save) return;
    const earned = kwEarned(save);
    if (looked.current !== save) syncTrophies(earned);
    else earned.forEach((id) => reportEvent("kithward", id));
    looked.current = save;
  }, [tick, view.name, save]);

  const [journal, setJournal] = useState(false);
  const inSystemMenu = useSystemMenuOpen();
  const timer = useRef<number | null>(null);
  const lastAuto = useRef(0);
  const busy = useRef(false);
  /** Debounced autosave; never mid-battle (battles call it only after they end). */
  const autosave = useCallback((_why: string) => {
    setStatus((st) => (st.kind === "error" ? st : { kind: "unsaved" }));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      lastAuto.current = Date.now();
      void persist();
    }, 400);
  }, [persist]);
  // Every 2 minutes of play.
  useEffect(() => {
    if (view.name !== "game") return;
    const id = window.setInterval(() => {
      if (!busy.current) autosave("timer");
    }, 120_000);
    return () => {
      window.clearInterval(id);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [view.name, autosave]);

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
        <>
          <GameView
            save={save}
            paused={journal || inSystemMenu}
            onChange={() => setTick((t) => t + 1)}
            hooks={{ autosave, busy, menu: () => setJournal(true), saveStatus: <SaveGlyph status={status} /> }}
          />
          {journal && (
            <Journal
              save={save}
              notes={notes}
              status={status}
              onClose={() => setJournal(false)}
              onSave={() => void persist()}
              onQuit={async () => { await persist(); setJournal(false); setSave(null); setView({ name: "title" }); }}
              onChange={() => setTick((t) => t + 1)}
            />
          )}
        </>
      )}
    </div>
  );
}
