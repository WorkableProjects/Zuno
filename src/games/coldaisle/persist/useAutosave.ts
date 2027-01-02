import { useCallback, useEffect, useRef, useState } from "react";
import { writeSave, type SaveResult, type StoredSave } from "./caSave";

export type SaveStatus = { kind: "saved" | "unsaved" | "saving" | "error"; error?: string; at?: number };

/**
 * Debounced autosave hook for Cold Aisle. Writes on demand, on a calm timer, and on tab exit.
 */
export function useAutosave(record: StoredSave | null, active: boolean, intervalMs = 60_000) {
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const ref = useRef<StoredSave | null>(record);
  const timer = useRef<number | null>(null);
  ref.current = record;

  const saveNow = useCallback(async (override?: StoredSave): Promise<SaveResult> => {
    const target = override ?? ref.current;
    if (!target) return { ok: true };
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    setStatus({ kind: "saving" });
    const res = await writeSave(target);
    setStatus(res.ok ? { kind: "saved", at: target.updatedAt } : { kind: "error", error: res.error });
    return res;
  }, []);

  const schedule = useCallback(
    (delayMs = 500) => {
      if (!ref.current) return;
      setStatus((prev) => (prev.kind === "error" ? prev : { kind: "unsaved", at: prev.at }));
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        void saveNow();
      }, delayMs);
    },
    [saveNow],
  );

  useEffect(() => {
    if (!active) return;
    const onUnload = () => {
      if (ref.current) void writeSave(ref.current);
    };
    window.addEventListener("beforeunload", onUnload);
    const id = window.setInterval(() => {
      if (ref.current) void saveNow();
    }, intervalMs);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      window.clearInterval(id);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [active, intervalMs, saveNow]);

  return { status, saveNow, schedule };
}
