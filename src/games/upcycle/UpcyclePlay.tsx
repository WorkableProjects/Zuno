/**
 * UPCYCLE play shell (PLAN.md §9.3, §13, §14, §15). Owns the save, the 10 Hz settlement clock, the command
 * queue, autosave cadence, offline return, the global keyboard map and the screen layout. The engine
 * (upEngine.step) is the only thing that changes economic state; minigames only send commands.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { ArrowLeft, Award, Download, Gem, Keyboard, Orbit, Settings as SettingsIcon, Trash2, Upload, Wrench, X } from "lucide-react";
import type { UpcycleFile } from "../../game-files/schema/upcycle";
import { duckMusic, holdMusic, releaseMusic } from "../../lib/audio";
import { reportEvent } from "../../lib/achievements";
import { gameFontStyle } from "../gameFont";
import { ACTS, CONSTELLATION, FLOORS, INDUSTRY_BY_ID, QTE_BY_FLOOR, LEGACY_MAX_RANK, LEGACY_TOOLS, SMUGGLED_TOOLS, TOOLS, industriesOfAct, legacyRankCost, type IndustryDef } from "./upData";
import type { BuyMode, UpCommand, UpEvent } from "./upCommands";
import { TIME_SCALES, formatMoney, formatNumber, formatSpoken, speedPenalty, totalIncome } from "./upEconomy";
import { applyOffline, compressionOpen, finaleReady, newSave, step, type OfflineReport } from "./upEngine";
import { ACHIEVEMENTS, TIERS, TIER_LABEL, checkAchievements, loadAchievements, saveAchievements } from "./upAchievements";
import { AchievementsPanel } from "./AchievementsPanel";
import { COSMETICS, isUnlocked, loadCosmetics, requirementText, resolveCosmetics, saveCosmetics, type CosmeticChoice, type CosmeticSlot } from "./upCosmetics";
import { UnlockBurst } from "./UnlockBurst";
import { LiquidationFinale } from "./LiquidationFinale";
import { deleteSave, download, exportFileName, exportText, firstFreeSlot, formatPlayed, importText, listSlots, loadSave, overwriteLabel, writeSave, SETTINGS_KEY, SLOTS, type SlotId, type SlotInfo } from "./upSave";
import type { UpSave } from "./upTypes";
import { validateUpSave } from "./upValidate";
import { ActRail, FloorCard, Ledger, Num, SupplyRibbon, SystemPanel, nextGoalText, roman } from "./UpcycleHud";
import { UpcycleScene } from "./UpcycleScene";
import { Minigame } from "./minigames/Minigame";
import { QteOverlay } from "./qte/QteOverlay";
import type { QteDef } from "./upData";
import type { UpgradeTrack } from "./upCommands";
import type { MinigameInput } from "./minigames/types";
import { prefersReducedMotion } from "./upFrame";
import { setUpSfx, upSfx } from "./upSfx";
import "./upcycle.css";

interface Props {
  file: UpcycleFile;
  onExit: () => void;
}

interface Settings { assist: 0 | 1 | 2 | 3; sfx: boolean }
function readSettings(): Settings {
  try {
    const r = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<Settings>;
    return { assist: ([0, 1, 2, 3] as const).includes(r.assist as 0) ? (r.assist as Settings["assist"]) : 0, sfx: r.sfx !== false };
  } catch {
    return { assist: 0, sfx: true };
  }
}
function writeSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* settings are best effort */
  }
}

const randomSeed = () => {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return (Date.now() * 2654435761) >>> 0;
  }
};

/** Loads a save from a slot and applies time away. */
async function openSlot(slot: SlotId): Promise<{ save: UpSave; report: OfflineReport | null; warnings: string[] } | null> {
  const r = await loadSave(slot);
  if (r.status !== "ok") return null;
  const off = applyOffline(r.save, Date.now());
  return { save: off.save, report: off.report.secondsCounted >= 60 ? off.report : null, warnings: r.warnings };
}

export function UpcyclePlay({ file, onExit }: Props) {
  const [run, setRun] = useState<{ save: UpSave; report: OfflineReport | null } | null>(null);
  useEffect(() => {
    holdMusic("upcycle");
    return () => releaseMusic();
  }, []);
  if (!run) return <Slots file={file} onExit={onExit} onPlay={(save, report) => setRun({ save, report })} />;
  return <Game key={`${run.save.slotId}:${run.save.createdAt}`} initial={run.save} report={run.report} onSlots={() => setRun(null)} />;
}

// ---------------------------------------------------------------------------
// Slots

function Slots({ file, onExit, onPlay }: { file: UpcycleFile; onExit: () => void; onPlay: (s: UpSave, r: OfflineReport | null) => void }) {
  const [slots, setSlots] = useState<Array<SlotInfo | null> | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<{ save: UpSave; warnings: string[] } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SlotId | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => setSlots(await listSlots()), []);
  useEffect(() => void refresh(), [refresh]);
  // A file opened from the importer that holds a run goes straight into the import flow.
  useEffect(() => {
    if (!file.content.save) return;
    const v = validateUpSave(file.content.save);
    if (v.ok) setPending({ save: v.save, warnings: v.warnings });
  }, [file]);

  const placeImport = useCallback(
    async (save: UpSave, warnings: string[], slot: SlotId) => {
      const s = { ...save, slotId: slot };
      const w = await writeSave(s);
      if (!w.ok) return setNote(w.error ?? "The import could not be saved.");
      setPending(null);
      setNote(`Imported into slot ${slot}.${warnings.length ? ` Repaired: ${warnings.slice(0, 3).join(" ")}${warnings.length > 3 ? ` (+${warnings.length - 3} more)` : ""}` : ""}`);
      void refresh();
    },
    [refresh],
  );
  // Free slot: import goes straight there. All full: the picker below opens.
  useEffect(() => {
    if (!pending || !slots) return;
    const free = firstFreeSlot(slots);
    if (free) void placeImport(pending.save, pending.warnings, free);
  }, [pending, slots, placeImport]);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = importText(await f.text());
    if (!r.ok) return setNote(r.errors.join(" "));
    setPending({ save: r.save, warnings: r.warnings });
  };

  const start = async (slot: SlotId) => {
    const s = newSave(slot, new Date().toISOString(), randomSeed());
    const w = await writeSave(s);
    if (!w.ok) setNote(w.error ?? "Saving is blocked in this browser; the run still works but won't keep.");
    onPlay(s, null);
  };
  const resume = async (slot: SlotId) => {
    const r = await openSlot(slot);
    if (!r) return setNote("That save couldn't be read.");
    onPlay(r.save, r.report);
  };

  const picker = pending && slots && firstFreeSlot(slots) === null;
  return (
    <main className="up-slots" style={gameFontStyle("upcycle")}>
      <header className="up-slots-head">
        <button type="button" className="btn btn-quiet" onClick={onExit}>
          <ArrowLeft size={16} strokeWidth={2} /> Back
        </button>
        <h1>UPCYCLE</h1>
        <p className="up-muted">Three save slots. Autosaves stay in this browser; export any run to a file.</p>
      </header>
      <ul className="up-slot-list">
        {(slots ?? SLOTS.map(() => undefined)).map((info, k) => {
          const slot = SLOTS[k];
          return (
            <li key={slot} className="up-slot">
              <h2>Slot {slot}</h2>
              {info === undefined ? (
                <p className="up-muted">Reading…</p>
              ) : info === null ? (
                <>
                  <p className="up-muted">Empty. A bent penny and a pair of tongs.</p>
                  <button type="button" className="btn btn-primary" onClick={() => void start(slot)}>
                    New run
                  </button>
                </>
              ) : info.corrupt ? (
                <>
                  <p className="up-warn">Damaged: {info.corrupt}</p>
                  <div className="up-slot-actions">
                    <button type="button" className="btn btn-secondary" onClick={async () => { const r = await loadSave(slot); if (r.status === "corrupt") download(`upcycle-slot${slot}-raw.json`, r.raw); }}>
                      <Download size={16} strokeWidth={1.75} /> Export raw
                    </button>
                    <button type="button" className="btn btn-danger" onClick={async () => { await deleteSave(slot); void refresh(); }}>
                      <Trash2 size={16} strokeWidth={1.75} /> Delete
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Act {info.act} · {info.actName}
                    {info.finished ? " · finished" : ""}
                    {info.ngPlus ? ` · NG+${info.ngPlus}` : ""}
                  </p>
                  <p className="up-muted up-num">
                    {formatPlayed(info.playedS)} played · {formatMoney(info.lifetimeEarnings)} earned
                  </p>
                  <div className="up-slot-actions">
                    <button type="button" className="btn btn-primary" onClick={() => void resume(slot)}>
                      Continue
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={async () => { const r = await loadSave(slot); if (r.status === "ok") download(exportFileName(r.save), exportText(r.save)); }}>
                      <Download size={16} strokeWidth={1.75} /> Export
                    </button>
                    {confirmDelete === slot ? (
                      <>
                        <button type="button" className="btn btn-danger" onClick={async () => { await deleteSave(slot); setConfirmDelete(null); void refresh(); }}>
                          Delete slot {slot}
                        </button>
                        <button type="button" className="btn btn-quiet" autoFocus onClick={() => setConfirmDelete(null)}>
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(slot)} aria-label={`Delete slot ${slot}`}>
                        <Trash2 size={16} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <div className="up-slots-foot">
        <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
          <Upload size={16} strokeWidth={1.75} /> Import a save
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        {note && (
          <p className="up-note" role="status">
            {note}
          </p>
        )}
      </div>
      {picker && (
        <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-pick-h">
          <div className="up-modal-card">
            <h2 id="up-pick-h">All three slots are full</h2>
            <p className="up-muted">Choose a slot to overwrite with the imported run, or cancel.</p>
            <div className="up-pick">
              {(slots as SlotInfo[]).map((i) => (
                <button key={i.slot} type="button" className="btn btn-danger" onClick={() => void placeImport(pending.save, pending.warnings, i.slot)}>
                  {overwriteLabel(i)}
                </button>
              ))}
              <button type="button" className="btn btn-secondary" autoFocus onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Game

type Status = "saved" | "saving" | "unsaved" | "error";
const BUY_MODES: BuyMode[] = [1, 10, 100, "max"];
/** Heavy tools (§8.2): a burst of strong manual actions on a cooldown. The rest add manual quality in their own Act. */
const BURST_TOOLS: Record<string, { actions: number; cooldownS: number }> = { tool_physics_crane: { actions: 10, cooldownS: 30 }, tool_wrecking_ball: { actions: 20, cooldownS: 45 } };
const toolBonus = (toolAct: number, floorAct: number) => (toolAct === floorAct || (toolAct === 1 && floorAct <= 2) ? 0.05 : 0);
const emptyInput = (): MinigameInput => ({ spaceHeld: false, spacePresses: 0, enterPresses: 0, arrow: { dir: null, presses: 0 } });

function frontierOf(s: UpSave, act: number): IndustryDef {
  const floors = industriesOfAct(act).filter((d) => FLOORS.includes(d));
  return floors.find((d) => s.industries[d.id].unlocked && !s.industries[d.id].automated) ?? [...floors].reverse().find((d) => s.industries[d.id].unlocked) ?? floors[0];
}

function Game({ initial, report: initialReport, onSlots }: { initial: UpSave; report: OfflineReport | null; onSlots: () => void }) {
  const saveRef = useRef(initial);
  const [, render] = useReducer((x: number) => x + 1, 0);
  const queue = useRef<UpCommand[]>([]);
  const [activeId, setActiveId] = useState(() => frontierOf(initial, initial.currentAct).id);
  const [mode, setMode] = useState<BuyMode>(1);
  const [tool, setTool] = useState(0);
  const [status, setStatus] = useState<Status>("saved");
  const [toast, setToast] = useState("");
  const [announce, setAnnounce] = useState("");
  const [report, setReport] = useState(initialReport);
  const [overlay, setOverlay] = useState<null | "constellation" | "settings" | "keys" | "equity" | "achievements">(null);
  const [burst, setBurst] = useState<{ key: number; tier: 1 | 2 | 3 | 4; label: string } | null>(null);
  const [finale, setFinale] = useState(false);
  const [achievements, setAchievements] = useState<Record<string, number>>({});
  const [looks, setLooks] = useState<CosmeticChoice>(loadCosmetics);
  const [toolReadyAt, setToolReadyAt] = useState(0);
  const indexHistory = useRef<number[]>([]);
  const [crashFlash, setCrashFlash] = useState(0);
  const [peek, setPeek] = useState(false);
  const [settings, setSettings] = useState<Settings>(readSettings);
  const [input, setInput] = useState<MinigameInput>(emptyInput);
  // QTEs (Phase 6): Shift and letter keys go to the overlay while one is up.
  const [qte, setQte] = useState<{ def: QteDef; key: number } | null>(null);
  const [qteKeys, setQteKeys] = useState({ shiftHeld: false, keyPresses: { key: "", n: 0 } });
  const nextQteAt = useRef(0);
  const [wash, setWash] = useState(0);
  const heat = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const dirty = useRef({ discrete: false, passive: false });
  const lastWall = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const toastTimer = useRef<number | undefined>(undefined);
  const saveTimer = useRef<number | undefined>(undefined);
  const opener = useRef<HTMLElement | null>(null);

  const s = saveRef.current;
  const active = INDUSTRY_BY_ID.get(activeId) ?? FLOORS[0];

  useEffect(() => {
    setUpSfx(settings.sfx);
  }, [settings.sfx]);

  const flash = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  useEffect(() => setAchievements(loadAchievements()), []);
  // Achievements are global per browser (§14): checked once a second against the live save.
  useEffect(() => {
    const id = window.setInterval(() => {
      setAchievements((have) => {
        const r = checkAchievements(saveRef.current, have, Date.now());
        if (!r.fresh.length) return have;
        saveAchievements(r.have);
        // Zuno profile achievements (src/lib/achievements.ts) count UPCYCLE trophies and the Platinum.
        for (const a of r.fresh) reportEvent("upcycle", a.tier === "platinum" ? "platinum" : "trophy");
        const top = [...r.fresh].sort((x, y) => TIERS.indexOf(y.tier) - TIERS.indexOf(x.tier))[0];
        flash(`${TIER_LABEL[top.tier]} trophy: ${top.name}${r.fresh.length > 1 ? ` (+${r.fresh.length - 1} more)` : ""}`);
        setAnnounce(`Trophy unlocked: ${r.fresh.map((a) => `${TIER_LABEL[a.tier]}, ${a.name}`).join("; ")}.`);
        upSfx(top.tier === "normal" ? "chime" : "stamp");
        return r.have;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [flash]);

  const persist = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setStatus("saving");
    const r = await writeSave(saveRef.current, nowIso);
    if (r.ok) {
      saveRef.current = { ...saveRef.current, lastSavedAt: nowIso };
      dirty.current = { discrete: false, passive: false };
      setStatus("saved");
    } else {
      setStatus("error");
      flash(r.error ?? "Saving failed. Your progress is still here; export it to keep it.");
    }
  }, [flash]);

  const send = useCallback((c: UpCommand, discrete = true) => {
    queue.current.push(c);
    if (discrete) dirty.current.discrete = true;
  }, []);

  const handleEvents = useCallback(
    (events: UpEvent[], hadPlayerCommand: boolean) => {
      let warned = false;
      for (const e of events) {
        if (e.type === "milestone") {
          if (e.id.startsWith("ms_unlock_")) {
            const d = FLOORS[Number(e.id.slice(10)) - 1];
            if (d) {
              setBurst({ key: Date.now(), tier: d.tier, label: d.name });
              setAnnounce(`${d.name} unlocked.`);
            }
          } else if (e.id.startsWith("act_unlocked_")) {
            const n = Number(e.id.slice(13));
            upSfx("chime");
            setAnnounce(`Act ${n}, ${ACTS[n - 1].name}, is open.`);
          } else if (e.id.startsWith("act_cleared_")) {
            const n = Number(e.id.slice(12));
            reportEvent("upcycle", "actCleared");
            flash(`Act ${roman(n)} cleared. Its floors now pay the ledger dividend.`);
          } else if (e.id === "universal_liquidation") {
            setAnnounce("Universal Liquidation complete.");
            reportEvent("upcycle", "finale");
            setFinale(true);
            duckMusic(4200, 0.15);
          } else if (e.id.startsWith("compressed_")) setAnnounce(`Act ${e.id.slice(11)} compressed into the singularity.`);
          else if (e.id.startsWith("level_")) {
            const [, g, lv] = e.id.split("_");
            const d = FLOORS[Number(g) - 1];
            if (d) {
              upSfx("stamp");
              flash(`${d.name} reached level ${lv}`);
              setAnnounce(`${d.name} reached level ${lv}.`);
            }
          }
        } else if (e.type === "anomalySpawned") {
          upSfx("chime");
          setAnnounce("An anomaly crate appeared. Press X to claim it.");
        } else if (e.type === "marketPhase") {
          setAnnounce(`Market: ${e.phase}.`);
          if (e.phase === "crash") {
            setCrashFlash((c) => c + 1);
            upSfx("clunk");
            duckMusic(1500);
          }
        }
        else if (e.type === "warning" && hadPlayerCommand && !warned && !/ceiling|not a number/.test(e.message)) {
          warned = true;
          upSfx("buzz");
          flash(e.message);
        }
      }
    },
    [flash],
  );

  // The 10 Hz settlement clock. A hidden tab stops stepping; time away is applied as offline on return.
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      if (document.hidden) {
        lastWall.current = now;
        return;
      }
      let due = Math.floor((now - lastWall.current) / 100);
      if (due <= 0 && queue.current.length === 0) return;
      lastWall.current += due * 100;
      due = Math.min(due, 600);
      const cmds = queue.current;
      queue.current = [];
      const before = saveRef.current;
      // Time speed: more engine ticks per wall-clock tick; the engine applies the profit penalty.
      const r = step(before, cmds, due * (before.timeScale || 1));
      saveRef.current = r.save;
      if (due > 0) dirty.current.passive = true;
      handleEvents(r.events, cmds.some((c) => c.type !== "manualAction"));
      if (r.save.currentAct !== before.currentAct) setWash((w) => w + 1);
      if (r.save.stats.liquidations > before.stats.liquidations) reportEvent("upcycle", "liquidated");
      if (r.save.unlockedActs >= 7 && Math.floor(r.save.tick / 10) !== Math.floor(before.tick / 10)) {
        indexHistory.current.push(r.save.market.index);
        if (indexHistory.current.length > 120) indexHistory.current.shift();
      }
      render();
    }, 100);
    return () => window.clearInterval(id);
  }, [handleEvents]);

  // Autosave cadence (§14): discrete actions after 300 ms, passive ticks every 7 s, flush on hide.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (dirty.current.discrete) {
        window.clearTimeout(saveTimer.current);
        dirty.current.discrete = false;
        saveTimer.current = window.setTimeout(() => void persist(), 300);
        setStatus("unsaved");
      }
    }, 100);
    const passive = window.setInterval(() => {
      if (dirty.current.passive) void persist();
    }, 7000);
    const flush = () => void writeSave(saveRef.current);
    const onVis = () => {
      if (document.hidden) void persist();
      else {
        const off = applyOffline(saveRef.current, Date.now());
        saveRef.current = off.save;
        lastWall.current = performance.now();
        if (off.report.secondsCounted >= 60) setReport(off.report);
        render();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(id);
      window.clearInterval(passive);
      window.clearTimeout(saveTimer.current);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [persist]);

  const pickFloor = useCallback(
    (d: IndustryDef) => {
      if (d.act !== saveRef.current.currentAct) send({ type: "selectAct", act: d.act }, false);
      setActiveId(d.id);
      requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    },
    [send],
  );
  const pickAct = useCallback(
    (act: number) => {
      const cur = saveRef.current;
      if (act < 1 || act > cur.unlockedActs) return;
      send({ type: "selectAct", act }, false);
      setActiveId(frontierOf(cur, act).id);
      setAnnounce(`Act ${act}, ${ACTS[act - 1].name}.`);
    },
    [send],
  );
  const cycleMode = useCallback(() => setMode((m) => BUY_MODES[(BUY_MODES.indexOf(m) + 1) % BUY_MODES.length]), []);
  const unlockedTools = TOOLS.filter((t) => t.act <= s.unlockedActs);

  const openOverlay = (o: "constellation" | "settings" | "keys" | "equity" | "achievements") => {
    opener.current = document.activeElement as HTMLElement | null;
    setOverlay(o);
  };
  const closeOverlay = useCallback(() => {
    setOverlay(null);
    requestAnimationFrame(() => opener.current?.focus?.());
  }, []);

  const currentTool = unlockedTools[tool % Math.max(1, unlockedTools.length)];
  const burstSpec = currentTool ? BURST_TOOLS[currentTool.id] : undefined;
  const useBurst = useCallback(() => {
    if (!burstSpec || Date.now() < toolReadyAt) return;
    const cur = saveRef.current;
    const d = INDUSTRY_BY_ID.get(activeId);
    if (!d || !cur.industries[d.id].unlocked || d.act !== cur.currentAct) return;
    // The engine accepts 5 manual actions per floor per second, so the burst lands over a few seconds.
    for (let k = 0; k < burstSpec.actions; k++) window.setTimeout(() => send({ type: "manualAction", tick: saveRef.current.tick, industryId: d.id, quality: 0.95, meta: { hitStop: true } }, false), Math.floor(k / 5) * 1050);
    setToolReadyAt(Date.now() + burstSpec.cooldownS * 1000);
    heat.current = 1;
    upSfx("clunk");
    setAnnounce(`${currentTool?.name} cleared the floor.`);
  }, [burstSpec, toolReadyAt, activeId, send, currentTool?.name]);

  const qteRef = useRef(false);
  qteRef.current = qte !== null;
  // QTE scheduler: on a QTE floor, 25–45 s into active hands-on play, a prompt interrupts the minigame.
  useEffect(() => {
    const id = window.setInterval(() => {
      const cur = saveRef.current;
      const def = QTE_BY_FLOOR.get(activeId);
      if (!def || qteRef.current || overlay !== null || document.hidden) return;
      const d = INDUSTRY_BY_ID.get(activeId);
      if (!d || d.act !== cur.currentAct || !cur.industries[d.id].unlocked) return;
      const now = Date.now();
      if (nextQteAt.current === 0) nextQteAt.current = now + 25000 + Math.random() * 20000;
      // Only while the player is actually working this floor (an action in the last 4 s).
      const recent = cur.tick - (cur.lastActionTick[d.id] ?? -1e9) <= 40;
      if (now >= nextQteAt.current && recent) setQte({ def, key: now });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeId, overlay]);

  // Global keyboard map (Appendix B).
  useEffect(() => {
    let tabTimer: number | undefined;
    const isField = (el: Element | null) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
    const onControl = (el: Element | null) => !!el && (el.tagName === "BUTTON" || el.tagName === "A") && !el.closest(".up-viewport");
    const inViewport = (el: Element | null) => !!el && !!el.closest(".up-viewport");
    const down = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (isField(el) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        if (overlay) {
          e.preventDefault();
          closeOverlay();
        }
        return;
      }
      if (overlay && overlay !== "constellation") return;
      if (e.key === "Shift") setQteKeys((q) => ({ ...q, shiftHeld: true }));
      if (qteRef.current && /^[a-z]$/i.test(e.key) && !e.repeat) {
        e.preventDefault();
        setQteKeys((q) => ({ ...q, keyPresses: { key: e.key.toLowerCase(), n: q.keyPresses.n + 1 } }));
        return;
      }
      if (e.key === "Tab" && !e.repeat) {
        tabTimer = window.setTimeout(() => setPeek(true), 350);
        return;
      }
      if (e.key === " ") {
        if (onControl(el)) return;
        e.preventDefault();
        if (!e.repeat) setInput((i) => ({ ...i, spaceHeld: true, spacePresses: i.spacePresses + 1 }));
        return;
      }
      if (e.key === "Enter") {
        if (onControl(el)) return;
        e.preventDefault();
        setInput((i) => ({ ...i, enterPresses: i.enterPresses + 1 }));
        return;
      }
      const arrows: Record<string, "up" | "down" | "left" | "right"> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
      if (arrows[e.key]) {
        const dir = arrows[e.key];
        if (inViewport(el) || input.spaceHeld) {
          e.preventDefault();
          setInput((i) => ({ ...i, arrow: { dir, presses: i.arrow.presses + 1 } }));
          return;
        }
        if (onControl(el)) return;
        e.preventDefault();
        const cur = saveRef.current;
        if (dir === "left" || dir === "right") pickAct(cur.currentAct + (dir === "left" ? -1 : 1));
        else {
          const floors = industriesOfAct(cur.currentAct).filter((d) => FLOORS.includes(d) && cur.industries[d.id].unlocked);
          const k = floors.findIndex((d) => d.id === activeId);
          const next = floors[Math.max(0, Math.min(floors.length - 1, k + (dir === "up" ? -1 : 1)))];
          if (next) pickFloor(next);
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (/^[1-5]$/.test(k)) {
        const cur = saveRef.current;
        const d = industriesOfAct(cur.currentAct)[Number(k) - 1];
        if (d && FLOORS.includes(d)) pickFloor(d);
      } else if (k === "b") cycleMode();
      else if (k === "c") useBurst();
      else if (k === "q" || k === "e") setTool((t) => (t + (k === "q" ? -1 : 1) + unlockedTools.length) % Math.max(1, unlockedTools.length));
      else if (k === "x") {
        const a = saveRef.current.anomalies.active[0];
        if (a) send({ type: "claimAnomaly", anomalyId: a.id });
      } else if (k === "l") send({ type: "liquidateMarket" });
      else if (k === "r") {
        const cur = saveRef.current;
        setAnnounce(`${formatSpoken(totalIncome(cur), "dollars", true)}. Next goal: ${nextGoalText(cur)}.`);
      } else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") setInput((i) => ({ ...i, spaceHeld: false }));
      if (e.key === "Shift") setQteKeys((q) => ({ ...q, shiftHeld: false }));
      if (e.key === "Tab") {
        window.clearTimeout(tabTimer);
        setPeek(false);
      }
    };
    const blur = () => setInput((i) => ({ ...i, spaceHeld: false }));
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.clearTimeout(tabTimer);
    };
  }, [overlay, closeOverlay, pickAct, pickFloor, cycleMode, send, activeId, input.spaceHeld, unlockedTools.length, useBurst]);

  const actions = useMemo(
    () => ({
      buy: (d: IndustryDef) => {
        send({ type: "buyFloor", industryId: d.id, mode });
        upSfx("clink");
      },
      bot: (d: IndustryDef, bot: "haul" | "feeder" | "sorter") => {
        send({ type: "assignBot", industryId: d.id, bot });
        upSfx("clunk");
      },
      retune: (d: IndustryDef) => {
        send({ type: "retuneFloor", industryId: d.id });
        upSfx("clunk");
      },
      upgrade: (d: IndustryDef, track: UpgradeTrack) => {
        send({ type: "buyFloorUpgrade", industryId: d.id, track });
        upSfx("clink");
      },
    }),
    [send, mode],
  );

  const onAction = useCallback(
    (r: { quality: number; meta?: { heatRun?: number; overheat?: boolean; hitStop?: boolean; assist?: boolean } }) => {
      const cur = saveRef.current;
      const t = unlockedTools[tool % Math.max(1, unlockedTools.length)];
      const q = Math.min(1, r.quality + (t ? toolBonus(t.act, active.act) : 0));
      send({ type: "manualAction", tick: cur.tick, industryId: activeId, quality: q, meta: { ...r.meta, ...(settings.assist ? { assist: true } : {}) } }, false);
      heat.current = Math.min(1, heat.current + 0.15);
    },
    [send, activeId, settings.assist, tool, active.act],
  );


  const act = ACTS[s.currentAct - 1];
  const locked = (s.locks[active.id] ?? -1) > s.tick;
  const total = totalIncome(s);
  const canReach = s.industries[active.id].unlocked && active.act === s.currentAct;
  const showConstellation = overlay === "constellation" || peek;
  const worn = resolveCosmetics(looks, achievements);

  return (
    <div className="up-root" style={{ ...gameFontStyle("upcycle"), "--up-act": act.palette.accent, "--up-frame": worn.frame.colour } as React.CSSProperties} data-act={s.currentAct} data-frame={worn.frame.id}>
      <UpcycleScene act={s.currentAct} heat={heat} tint={worn.particles.colour || undefined} />
      {!reduced && wash > 0 && <div key={wash} className="up-wash" aria-hidden="true" />}
      <header className="up-top">
        <button type="button" className="btn btn-quiet" onClick={async () => { await persist(); onSlots(); }}>
          <ArrowLeft size={16} strokeWidth={2} /> Slots
        </button>
        <span className="up-brand">UPCYCLE</span>
        <span className="up-cash">
          <Num v={s.currency} />
          <small>
            <Num v={total} perSecond />
          </small>
        </span>
        {s.resources.mass > 0 && <span className="up-chip up-num">{formatNumber(s.resources.mass)} Mass</span>}
        <button type="button" className="up-chip up-chip-btn" onClick={() => openOverlay("constellation")} aria-label={`Constellation, ${s.constellationPoints} points. Hold Tab to peek.`}>
          <Orbit size={14} strokeWidth={1.75} /> <span className="up-num">{s.constellationPoints}</span> CP
        </button>
        {burstSpec ? (
          <button type="button" className="up-chip up-chip-btn" onClick={useBurst} disabled={Date.now() < toolReadyAt} aria-label={`${currentTool?.name}: clear the floor. Press C. Q and E change tool.`}>
            <Wrench size={14} strokeWidth={1.75} /> {currentTool?.name} {Date.now() < toolReadyAt ? <span className="up-num">{Math.ceil((toolReadyAt - Date.now()) / 1000)}s</span> : "(C)"}
          </button>
        ) : (
          <span className="up-chip" aria-label={`Tool ${currentTool?.name}. Q and E change it.`}>
            <Wrench size={14} strokeWidth={1.75} /> {currentTool?.name}
          </span>
        )}
        {(s.equity > 0 || s.unlockedActs >= 7) && (
          <button type="button" className="up-chip up-chip-btn" onClick={() => openOverlay("equity")} aria-label={`Equity shop, ${formatNumber(s.equity)} Equity`}>
            <Gem size={14} strokeWidth={1.75} /> <span className="up-num">{formatNumber(s.equity)}</span>
          </button>
        )}
        <button type="button" className="btn btn-quiet up-icon" onClick={() => openOverlay("achievements")} aria-label={`Achievements, ${Object.keys(achievements).length} of ${ACHIEVEMENTS.length}`}>
          <Award size={16} strokeWidth={1.75} />
        </button>
        <div className="up-speed" role="group" aria-label="Time speed. Faster time pays less on every profit.">
          {TIME_SCALES.map((x) => (
            <button
              key={x}
              type="button"
              className={`up-speed-btn${(s.timeScale || 1) === x ? " is-on" : ""}`}
              aria-pressed={(s.timeScale || 1) === x}
              title={x === 1 ? "Normal speed, full profit" : `${x}× time, ${Math.round(speedPenalty(x) * 100)}% of every profit`}
              onClick={() => {
                send({ type: "setTimeScale", scale: x });
                setAnnounce(x === 1 ? "Normal speed, full profit." : `${x} times speed. Profits are ${Math.round(speedPenalty(x) * 100)} percent.`);
              }}
            >
              {x}×
            </button>
          ))}
          {(s.timeScale || 1) > 1 && <span className="up-speed-penalty up-num">−{Math.round((1 - speedPenalty(s.timeScale)) * 100)}% profit</span>}
        </div>
        <span className={`up-save is-${status}`} role="status">
          {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : status === "unsaved" ? "Unsaved" : "Save failed"}
        </span>
        <button type="button" className="btn btn-quiet up-icon" onClick={() => openOverlay("keys")} aria-label="Keyboard controls">
          <Keyboard size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className="btn btn-quiet up-icon" onClick={() => openOverlay("settings")} aria-label="Settings">
          <SettingsIcon size={16} strokeWidth={1.75} />
        </button>
      </header>

      <div className="up-layout">
        <ActRail save={s} onAct={pickAct} />
        <section className="up-viewport" aria-label={`${active.name} floor`}>
          <div className="up-stage">
            {canReach ? (
              <Minigame industry={active} accent={act.palette.accent} disabled={locked || overlay !== null || peek || qte !== null} reducedMotion={reduced} assist={settings.assist} input={input} onAction={onAction} skill={{ precision: s.industries[active.id].upgrades.precision }} />
            ) : (
              <div className="up-stage-locked">
                <p>{s.industries[active.id].unlocked ? "Switch to this floor's Act to work it." : "Locked floor."}</p>
              </div>
            )}
            {locked && <p className="up-overheat" role="status">Overheated. Cooling down…</p>}
            {qte && canReach && (
              <QteOverlay
                key={qte.key}
                qte={qte.def}
                accent={act.palette.accent}
                reducedMotion={reduced}
                assist={settings.assist}
                input={{ ...input, ...qteKeys }}
                onDone={(ok) => {
                  const cur = saveRef.current;
                  send({ type: "manualAction", tick: cur.tick, industryId: qte.def.industryId, quality: ok ? 1 : 0, meta: { qte: ok ? "success" : "fail" } }, false);
                  flash(ok ? "Nailed it. Burst payout and bonus XP" : "Missed. The floor carries on");
                  upSfx(ok ? "chime" : "buzz");
                  if (ok) heat.current = 1;
                  nextQteAt.current = Date.now() + 25000 + Math.random() * 20000;
                  setQte(null);
                }}
              />
            )}
          </div>
        </section>
        <div className="up-side">
          <FloorCard save={s} d={active} mode={mode} onMode={cycleMode} actions={actions} headingRef={headingRef} />
          <SupplyRibbon save={s} />
        </div>
        <SystemPanel
          save={s}
          history={indexHistory.current}
          crash={crashFlash}
          onClaim={(id) => send({ type: "claimAnomaly", anomalyId: id })}
          onLiquidate={() => send({ type: "liquidateMarket" })}
          onCompress={compressionOpen(s) ? (a) => send({ type: "compressAct", act: a }) : undefined}
          onFinale={finaleReady(s) ? () => send({ type: "triggerUniversalLiquidation" }) : undefined}
        />
        <p className="up-goal">
          <span className="up-goal-label">Next goal</span> {nextGoalText(s)}
        </p>
        <details className="up-ledger-drawer" open>
          <summary>Floor ledger</summary>
          <Ledger save={s} activeId={active.id} onPick={pickFloor} />
        </details>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {toast && (
        <p className="up-toast" role="status">
          {toast}
        </p>
      )}

      {report && (
        <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-return-h">
          <div className="up-modal-card">
            <h2 id="up-return-h">While you were away</h2>
            <p>
              Your floors earned <Num v={report.earned} /> in {formatPlayed(report.secondsCounted)}
              {report.secondsAway > report.secondsCounted ? ` (capped; you were gone ${formatPlayed(report.secondsAway)})` : ""}.
            </p>
            {report.bestFloor && <p className="up-muted">Best floor: {INDUSTRY_BY_ID.get(report.bestFloor)?.name}</p>}
            <button type="button" className="btn btn-primary" autoFocus onClick={() => setReport(null)}>
              Back to work
            </button>
          </div>
        </div>
      )}

      {showConstellation && <Constellation save={s} pinned={overlay === "constellation"} onBuy={(id) => send({ type: "buyConstellation", nodeId: id })} onClose={closeOverlay} />}
      {overlay === "settings" && (
        <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-set-h">
          <div className="up-modal-card">
            <header className="up-modal-head">
              <h2 id="up-set-h">Settings</h2>
              <button type="button" className="btn btn-quiet up-icon" onClick={closeOverlay} aria-label="Close" autoFocus>
                <X size={16} strokeWidth={2} />
              </button>
            </header>
            <label className="up-field">
              Timing assist
              <select
                value={settings.assist}
                onChange={(e) => {
                  const next = { ...settings, assist: Number(e.target.value) as Settings["assist"] };
                  setSettings(next);
                  writeSettings(next);
                }}
              >
                <option value={0}>Off</option>
                <option value={1}>Wider sweet spot (×1.5)</option>
                <option value={2}>Slower meters (50%)</option>
                <option value={3}>Hold Space to auto-hit</option>
              </select>
            </label>
            <p className="up-muted">Assist costs nothing, but manual quality is capped at 80% while it is on.</p>
            <label className="up-check">
              <input
                type="checkbox"
                checked={settings.sfx}
                onChange={(e) => {
                  const next = { ...settings, sfx: e.target.checked };
                  setSettings(next);
                  writeSettings(next);
                }}
              />
              Sound effects
            </label>
            <h3 className="up-panel-title">Cosmetics</h3>
            <p className="up-muted">Earn trophies to unlock new looks. They change nothing in the economy.</p>
            {(["lever", "frame", "particles"] as CosmeticSlot[]).map((slot) => (
              <label key={slot} className="up-field">
                {slot === "lever" ? "Play lever" : slot === "frame" ? "Panel frames" : "Backdrop particles"}
                <select
                  value={worn[slot].id}
                  onChange={(e) => {
                    const next = { ...looks, [slot]: e.target.value };
                    setLooks(next);
                    saveCosmetics(next);
                  }}
                >
                  {COSMETICS.filter((c) => c.slot === slot).map((c) => {
                    const open = isUnlocked(c, achievements);
                    return (
                      <option key={c.id} value={c.id} disabled={!open}>
                        {c.name}
                        {open ? "" : ` (locked: ${requirementText(c)})`}
                      </option>
                    );
                  })}
                </select>
              </label>
            ))}
            <button type="button" className="btn btn-secondary" onClick={() => download(exportFileName(saveRef.current), exportText(saveRef.current))}>
              <Download size={16} strokeWidth={1.75} /> Export this run
            </button>
          </div>
        </div>
      )}
      {overlay === "keys" && (
        <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-keys-h">
          <div className="up-modal-card">
            <header className="up-modal-head">
              <h2 id="up-keys-h">Keyboard</h2>
              <button type="button" className="btn btn-quiet up-icon" onClick={closeOverlay} aria-label="Close" autoFocus>
                <X size={16} strokeWidth={2} />
              </button>
            </header>
            <dl className="up-keys">
              {[
                ["← →", "Previous or next Act"],
                ["↑ ↓", "Previous or next floor (inside the minigame: direction)"],
                ["1–5", "Pick a floor in this Act"],
                ["Space", "Primary action; hold for hold games"],
                ["Enter", "Confirm a choice in the minigame"],
                ["Q E", "Change tool"],
                ["B", "Cycle buy mode ×1, ×10, ×100, Max"],
                ["X", "Claim the oldest anomaly"],
                ["C", "Heavy tool burst (crane, wrecking ball)"],
                ["L", "Liquidate (Act 7 on)"],
                ["Tab (hold)", "Peek at the constellation"],
                ["R", "Read income and the next goal"],
                ["Esc", "Close this panel"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>
                    <kbd>{k}</kbd>
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
      {overlay === "equity" && <EquityShop save={s} onBuy={(id) => send({ type: "buyLegacyTool", toolId: id })} onClose={closeOverlay} />}
      {overlay === "achievements" && <AchievementsPanel have={achievements} onClose={closeOverlay} />}
      {burst && <UnlockBurst key={burst.key} tier={burst.tier} label={burst.label} reducedMotion={reduced} onDone={() => setBurst(null)} />}
      {finale && <LiquidationFinale reducedMotion={reduced} onDone={() => setFinale(false)} />}
      {s.finished && !finale && !report && <Credits save={s} onNgPlus={() => send({ type: "startNgPlus" })} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Equity shop: Legacy tools (all runs) and Smuggled Tools (NG+)

function EquityShop({ save, onBuy, onClose }: { save: UpSave; onBuy: (id: string) => void; onClose: () => void }) {
  return (
    <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-eq-h">
      <div className="up-modal-card up-modal-wide">
        <header className="up-modal-head">
          <h2 id="up-eq-h">
            Equity · <span className="up-num">{formatNumber(save.equity)}</span>
          </h2>
          <button type="button" className="btn btn-quiet up-icon" onClick={onClose} aria-label="Close" autoFocus>
            <X size={16} strokeWidth={2} />
          </button>
        </header>
        <p className="up-muted">Liquidate the Act 7 market before it crashes to earn Equity. Legacy tools keep their ranks through NG+.</p>
        <ul className="up-shop">
          {LEGACY_TOOLS.map((t) => {
            const r = save.legacyTools[t.id] ?? 0;
            const cost = legacyRankCost(r + 1);
            return (
              <li key={t.id}>
                <button type="button" className="up-node" disabled={r >= LEGACY_MAX_RANK || save.equity < cost} onClick={() => onBuy(t.id)}>
                  <span>
                    {t.name} <span className="up-num">{"●".repeat(r)}{"○".repeat(LEGACY_MAX_RANK - r)}</span>
                  </span>
                  <small>{t.effect}</small>
                  <small className="up-num">{r >= LEGACY_MAX_RANK ? "Full rank" : `${cost} Equity`}</small>
                </button>
              </li>
            );
          })}
        </ul>
        {save.ngPlus.count > 0 && (
          <>
            <h3 className="up-panel-title">Smuggled Tools</h3>
            <ul className="up-shop">
              {SMUGGLED_TOOLS.map((t) => {
                const owned = (save.ngPlus.smuggledTools[t.id] ?? 0) > 0;
                return (
                  <li key={t.id}>
                    <button type="button" className={`up-node${owned ? " is-on" : ""}`} disabled={owned || save.equity < t.cost} onClick={() => onBuy(t.id)} aria-pressed={owned}>
                      <span>{t.name}</span>
                      <small>{t.effect}</small>
                      <small className="up-num">{owned ? "Owned" : `${t.cost} Equity`}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Constellation and credits

function Constellation({ save, pinned, onBuy, onClose }: { save: UpSave; pinned: boolean; onBuy: (id: string) => void; onClose: () => void }) {
  const acts = ACTS.filter((a) => a.n <= save.unlockedActs);
  return (
    <div className="up-modal up-constellation" role="dialog" aria-modal={pinned} aria-labelledby="up-con-h">
      <div className="up-modal-card up-modal-wide">
        <header className="up-modal-head">
          <h2 id="up-con-h">
            Constellation · <span className="up-num">{save.constellationPoints}</span> CP
          </h2>
          {pinned && (
            <button type="button" className="btn btn-quiet up-icon" onClick={onClose} aria-label="Close" autoFocus>
              <X size={16} strokeWidth={2} />
            </button>
          )}
        </header>
        <p className="up-muted">Earn 1 CP per automated floor and 5 per cleared Act. The game keeps running while this is open.</p>
        {acts.map((a) => (
          <section key={a.n} className="up-con-act">
            <h3>
              Act {roman(a.n)} · {a.name}
            </h3>
            <ul>
              {CONSTELLATION.filter((n) => n.act === a.n).map((n) => {
                const owned = save.constellationNodes.includes(n.id);
                const blocked = !!n.excludes && save.constellationNodes.includes(n.excludes);
                return (
                  <li key={n.id}>
                    <button type="button" className={`up-node${owned ? " is-on" : ""}`} disabled={!pinned || owned || blocked || save.constellationPoints < n.cost} onClick={() => onBuy(n.id)} aria-pressed={owned}>
                      <span>{n.label}</span>
                      <small className="up-num">{owned ? "Owned" : blocked ? "Other choice taken" : `${n.cost} CP`}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function Credits({ save, onNgPlus }: { save: UpSave; onNgPlus: () => void }) {
  return (
    <div className="up-modal" role="dialog" aria-modal="true" aria-labelledby="up-credits-h">
      <div className="up-modal-card">
        <h2 id="up-credits-h">Universal Liquidation</h2>
        <p>The universe is one Pure Equity cube. Nothing is lost.</p>
        <dl className="up-floorstats">
          <div>
            <dt>Played</dt>
            <dd className="up-num">{formatPlayed(save.tick / 10)}</dd>
          </div>
          <div>
            <dt>Earned</dt>
            <dd>
              <Num v={save.lifetimeEarnings} />
            </dd>
          </div>
          <div>
            <dt>Equity</dt>
            <dd className="up-num">{formatNumber(save.equity)}</dd>
          </div>
        </dl>
        <button type="button" className="btn btn-primary" autoFocus onClick={onNgPlus}>
          Start Smuggled Tool NG+
        </button>
      </div>
    </div>
  );
}
