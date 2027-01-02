/**
 * Cold Aisle game root: manages title ⇄ slots ⇄ room, mounts the 3D stage (with an interactive
 * SVG fallback without WebGL2), wires pointer/touch/keyboard/pad input, autosave, and drawers.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ColdAisleFile } from "../../game-files/schema/coldaisle";
import { isReducedMotion } from "../../lib/reducedMotion";
import { watchPads } from "../../lib/pads";
import { useSystemMenuOpen } from "../../lib/systemMenu";
import { gameFontStyle } from "../gameFont";
import type { CaWalkStage, PickTarget, Reach } from "./field3d/api";
import { hasWebGL2 } from "./field3d/pace";
import { createStage } from "./field3d/stage";
import { listSlots, loadSave, migrateSave, newGameState, writeSave, type SlotInfo, type StoredSave } from "./persist/caSave";
import { useAutosave } from "./persist/useAutosave";
import { createSimClient } from "./sim";
import type { Action, ActionResult, SimClient, SimEvent, View } from "./sim/api";
import type { EraId, ScaleId } from "./types";
import { PARTS, PLOTS, HARDWARE, SKILLS } from "./data";
import { caEarned } from "./trophies";
import type { CaSound } from "./audio/caSound";
import { MUSIC_TRACKS, musicTrackGain, type HandSound, type MusicTrackMeta } from "./audio/plan";
import { getVolume, isMuted, perceptualGain, subscribeMuted } from "../../lib/audio";
import { GodModeDrawer } from "./ui/GodMode";
import { BOOT_WORDS, REFUSED, crateName, guide, type WorkTab } from "./ui/guide";
import { Computer } from "./ui/Computer";
import type { ProgramId, Sample } from "./ui/programs";
import { AimFrame, Coach, STEPS, TUTORIAL_OVER, aimsOf, type Input } from "./ui/Coach";
import { MomentPlate, flyToCash, type Moment } from "./ui/Moments";
import { again } from "../../lib/again";
import { reportEvent, syncTrophies } from "../../lib/achievements";
import { ColdAisleVista } from "./ColdAisleVista";
import { createFixturePulse, createFixtureView } from "./ui/fixtures";
import { formatMoney } from "./ui/format";
import { LimitsDrawer } from "./ui/Drawers";
import { SlotPicker, TitleScreen } from "./ui/Front";
import { Hud } from "./ui/Hud";
import { WorkDrawer, WorkTabs, type DrawerTab } from "./ui/WorkDrawer";
import { BenchDesk } from "./ui/BenchDesk";
import { ToastRail, type ToastItem } from "./ui/primitives";
import "./coldaisle.css";

interface Props {
  file: ColdAisleFile;
  onExit: () => void;
  /** Optional initial overrides used by dev/index.html. */
  initialScreen?: Screen;
  initialEra?: EraId;
  initialScale?: ScaleId;
  initialDrawer?: DrawerKind;
  forceNoWebGL?: boolean;
  autoTriggerPlot?: boolean;
}

type Screen = "title" | "slots" | "game";
type DrawerKind = "none" | "limits" | "work" | "computer" | "god";
/** Steps worth keeping at once; the rest is kept every 15 seconds. */
const KEEP = new Set<Action["type"]>(["power", "deploy", "stopTraining", "startTraining", "acceptContract", "buyPlot", "unpack"]);
/** Metres between two footsteps. */
/** How far a held arrow key turns, in pixels of mouse movement a millisecond: a little under half a circle a second. */
const TURN = 1;
const PACE = 0.75;
/** Pixels of look that a full stick is worth, per frame. */
const PAD_LOOK = 14;

export function ColdAislePlay({
  file,
  onExit,
  initialScreen = "title",
  initialEra = 1,
  initialScale = "bench",
  initialDrawer = "none",
  forceNoWebGL = false,
  autoTriggerPlot = false,
}: Props) {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [flying, setFlying] = useState(false);
  const [arriving, setArriving] = useState(false);
  const [drawer, setDrawer] = useState<DrawerKind>(initialDrawer);
  const [tab, setTab] = useState<DrawerTab>("bench");
  const [wanted, setWanted] = useState<{ id: ProgramId } | null>(null);
  const [input, setInput] = useState<Input>(() => (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? "touch" : "mouse"));
  const [moments, setMoments] = useState<readonly Moment[]>([]);
  const did = useRef<Partial<Record<Action["type"], number>>>({});
  const pressedAt = useRef({ x: 0, y: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const history = useRef<Sample[]>([]);
  const [record, setRecord] = useState<StoredSave | null>(null);
  const [incoming, setIncoming] = useState<{ record: StoredSave; warnings: string[] } | null>(null);
  const [latest, setLatest] = useState<SlotInfo | null | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [webglOk, setWebglOk] = useState(() => !forceNoWebGL && hasWebGL2());
  const [view, setView] = useState<View>(() => createFixtureView({ era: initialEra, scale: initialScale }));
  const [pulse, setPulse] = useState(() => createFixturePulse(view));
  const [reach, setReach] = useState<Reach | null>(null);
  const [musicTrack, setMusicTrack] = useState<MusicTrackMeta["id"] | "off">("midnight_meridian");

  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<CaWalkStage | null>(null);
  const clientRef = useRef<SimClient | null>(null);
  const recordRef = useRef<StoredSave | null>(null);
  const offlineShown = useRef(false);
  const toastId = useRef(1);
  const padBusy = useRef(false);
  padBusy.current = drawer !== "none";
  /** At the bench the pointer belongs to the hands, not to the view. */
  const atBench = webglOk && drawer === "work" && tab === "bench", handsBusy = useRef(false);
  handsBusy.current = atBench;
  const soundRef = useRef<CaSound | null>(null);
  const inSystemMenu = useSystemMenuOpen();
  const { status, saveNow } = useAutosave(record, screen === "game" && !inSystemMenu, 60_000);
  recordRef.current = record;

  const trophyFacts = {
    partIds: PARTS.map((part) => part.id),
    plotIds: PLOTS.map((plot) => plot.id),
    eraOneHardware: HARDWARE.filter((hardware) => hardware.era === 1).map((hardware) => hardware.id),
    continents: 0,
    skills: SKILLS.map((skill) => skill.id),
  } as const;

  const hint = guide(view);
  /** The bench and the shelves are in the room; everything else is on the computer. */
  const goTo = useCallback((where: WorkTab) => {
    if (where === "bench" || where === "machines") { setTab(where); setDrawer("work"); }
    else if (where === "crates") { setDrawer("none"); if (stageRef.current) stageRef.current.walkTo({ kind: "crates" }); else { setTab("machines"); setDrawer("work"); } }
    else { setWanted({ id: where === "terminal" ? "model" : where === "contracts" ? "jobs" : where === "shop" ? "shop" : "research" }); setDrawer("computer"); }
  }, []);

  /** The Bench button and B: step up to the bench, whatever was open before. Pressed again at the bench, step back. */
  const toBench = () => {
    if (drawer === "work" && tab === "bench") setDrawer("none");
    else goTo("bench");
  };
  const benchKey = useRef(toBench);
  useEffect(() => { benchKey.current = toBench; });

  const pushToast = useCallback((text: string, tone: ToastItem["tone"] = "paper") => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.filter((t) => t.text !== text).slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))), 3600);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
  }, []);
  const momentId = useRef(1);
  const pushMoment = useCallback((title: string, line: string, tone: Moment["tone"] = "copper") => setMoments((prev) => [...prev.slice(-2), { id: momentId.current++, title, line, tone }]), []);
  const dropMoment = useCallback((id: number) => setMoments((prev) => prev.filter((m) => m.id !== id)), []);

  // File imported from Zuno carrying a save goes straight to slot picker.
  useEffect(() => {
    if (!file.content.save) return;
    const m = migrateSave(file.content.save);
    if (m.ok) {
      setIncoming({ record: m.record, warnings: m.notes });
      setScreen("slots");
    }
  }, [file]);

  // Read slots for Continue button on title screen.
  useEffect(() => {
    if (screen !== "title") return;
    let alive = true;
    void listSlots().then((list) => {
      if (!alive) return;
      const ok = list.filter((x): x is SlotInfo => !!x && !x.corrupt).sort((a, b) => b.updatedAt - a.updatedAt);
      setLatest(ok[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, [screen]);

  const persistCurrent = useCallback(async () => {
    const client = clientRef.current;
    const current = recordRef.current;
    if (!client || !current) return { ok: true };
    const next: StoredSave = { ...current, updatedAt: Date.now(), state: await client.snapshot() };
    recordRef.current = next;
    setRecord(next);
    return saveNow(next);
  }, [saveNow]);

  const doAction = useCallback((asked: Action): Promise<ActionResult> => {
    const client = clientRef.current;
    if (!client) return Promise.resolve({ ok: false, reason: "invalid" });
    // What is bought comes in a crate and is unpacked by hand.
    const action: Action = asked.type === "buyHardware" || asked.type === "buildPower" || asked.type === "buildCooling" ? { ...asked, deliver: true } : asked;
    return client.send(action).then((result) => {
      if (!result.ok) {
        // The boot itself says what is wrong.
        if (action.type !== "power") pushToast(REFUSED[result.reason] ?? "That does not work yet.", "hot");
        return result;
      }
      did.current[action.type] = (did.current[action.type] ?? 0) + 1;
      if (action.type === "serve") flyToCash(rootRef.current, "$", pressedAt.current);
      if (KEEP.has(action.type)) void persistCurrent();
      return result;
    });
  }, [persistCurrent, pushToast]);

  const handlePlotExpand = useCallback((plotId: string) => {
    void doAction({ type: "buyPlot", plotId });
  }, [doAction]);

  const cratesRef = useRef(view.crates);
  cratesRef.current = view.crates;
  const handlePick = useCallback(
    (target: PickTarget) => {
      if (target.kind === "crates") {
        const crate = cratesRef.current[0];
        if (crate) void doAction({ type: "unpack", uid: crate.uid });
      } else if (target.kind === "secret" && target.secret === "basement") {
        setTab("machines");
        setDrawer("work");
      } else if ("serverUid" in target) {
        setTab("bench");
        setDrawer("work");
      } else if (target.kind === "model" || (target.kind === "secret" && target.secret === "oldLaptop")) {
        setDrawer("computer");
      } else if (target.kind === "plot") {
        handlePlotExpand(target.plotId);
      } else if (target.kind === "secret") {
        pushToast(target.secret === "duck" ? "Found the window duck." : target.secret === "thermostat" ? "The thermostat is stuck." : "Sunlight through the high window.", "cold");
      } else if (target.kind === "note") {
        pushToast("Checklist note: seat CPU, paste die, mind heat.", "paper");
      }
    },
    [handlePlotExpand, doAction, pushToast],
  );

  const handleUse = useCallback(() => {
    const stage = stageRef.current;
    const target = stage?.reach()?.target;
    if (!stage || !target) return;
    handlePick(target);
  }, [handlePick]);

  // Mount and cleanly dispose 3D stage.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !webglOk || forceNoWebGL) return;
    let stage: CaWalkStage | null = null;
    let stopReach = () => {};
    try {
      stage = createStage();
      stage.setReducedMotion(isReducedMotion());
      stage.mount(host);
      // For scripts/coldaisle/cam-check.mjs.
      if (import.meta.env.DEV) (window as { caStage?: CaWalkStage }).caStage = stage;
      stage.setView(view);
      stage.pulse(pulse);
      stage.setMode("walk");
      stageRef.current = stage;
      stopReach = stage.onReach(setReach);
    } catch {
      setWebglOk(false);
      return;
    }

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) stage?.resize(rect.width, rect.height);
    });
    ro.observe(host);

    const mo = new MutationObserver(() => stage?.setReducedMotion(isReducedMotion()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

    if (autoTriggerPlot) {
      window.setTimeout(() => stage?.event({ type: "plot", plotId: "plot-east" }), 180);
    }

    return () => {
      ro.disconnect();
      mo.disconnect();
      stage?.dispose();
      stopReach();
      stageRef.current = null;
    };
    // Mount once for the lifetime of ColdAislePlay; view updates flow through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk, forceNoWebGL]);

  // Push the current view and pulse into the room.
  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.setView(view);
    s.pulse(pulse);
  }, [view, pulse]);

  useEffect(() => {
    const client = clientRef.current;
    if (!client || screen !== "game") return;
    return client.subscribe({
      view(next) {
        setView(next);
        // One sample every two seconds of play, four minutes long.
        const h = history.current, last = h[h.length - 1];
        if (last && next.playedS < last.at) h.length = 0;
        if (!last || next.playedS - last.at >= 2) h.push({ at: next.playedS, cash: next.rates.cashPerS, tf: next.rates.computeTF, load: next.rates.utilisation });
        if (h.length > 120) h.shift();
        if (!offlineShown.current && next.offline && next.offline.paidS > 0) {
          offlineShown.current = true;
          if (next.offline.money >= 0.01 || next.offline.tokens >= 0.01 || next.offline.trainingS >= 1) {
            const elapsed = next.offline.paidS < 60 ? "under a minute" : `${Math.floor(next.offline.paidS / 60)} minutes`;
            pushToast(`While away: ${formatMoney(next.offline.money, next.settings.notation)} earned in ${elapsed}.`, "copper");
          }
        }
      },
      pulse(next) {
        setPulse(next);
      },
      events(events: SimEvent[]) {
        for (const event of events) {
          stageRef.current?.event(event);
          soundRef.current?.event(event);
          if (event.type === "predicted") flyToCash(rootRef.current, event.letter, pressedAt.current);
          else if (event.type === "unpacked") pushToast(`${crateName({ uid: 0, ...event })}: unpacked and running.`, "cold");
          else if (event.type === "boot" && event.code === "ok") pushMoment("It boots", "The fans turn and it joins the others.", "cold");
          else if (event.type === "boot") pushToast(`It does not start. ${BOOT_WORDS[event.code] ?? "Something is wrong"}.`, "hot");
          else if (event.type === "trainingDone") pushToast("Training complete. Check the model at the terminal.", "cold");
          else if (event.type === "contract" && event.status === "done") { pushMoment("Contract complete", "The customer has paid."); flyToCash(rootRef.current, "Paid", { x: window.innerWidth / 2, y: window.innerHeight / 2 }, true); }
          else if (event.type === "contract" && event.status === "failed") pushToast("A contract is lost.", "hot");
          else if (event.type === "era") pushMoment(event.era === 2 ? "The Garage is open" : `Era ${event.era} is open`, "Better parts and machines are for sale.");
          else if (event.type === "burned") pushToast("A part burned out. Take it out and fit another.", "hot");
        }
      },
    });
  }, [screen, record, pushToast, pushMoment]);

  useEffect(() => {
    if (screen !== "game") return;
    const id = window.setInterval(() => { void persistCurrent(); }, 15_000);
    const prizes = window.setInterval(() => {
      void clientRef.current?.snapshot().then((state) => { for (const won of caEarned(state, trophyFacts)) reportEvent("coldaisle", won); });
    }, 3_000);
    const onVisibility = () => { if (document.visibilityState === "hidden") void persistCurrent(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      window.clearInterval(prizes);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [screen, persistCurrent]);

  // The sound comes later than the picture, and a download that fails leaves the game silent, not stuck.
  useEffect(() => {
    if (screen !== "game") return;
    let gone = false;
    void again(() => import("./audio/caSound")).then((m) => {
      if (gone) return;
      soundRef.current = m.createCaSound();
      soundRef.current.place("bench", 1);
    }).catch(() => {});
    let last: { x: number; z: number } | null = null, walked = 0;
    const feet = window.setInterval(() => {
      const w = stageRef.current?.walkState(), sound = soundRef.current;
      if (!w || !sound) return;
      sound.listener(w.x, w.z, w.yaw);
      if (w.mode === "walk" && last) {
        const d = Math.hypot(w.x - last.x, w.z - last.z);
        walked += d;
        if (walked >= PACE) { walked = 0; sound.step("concrete", d > 0.3); }
      }
      last = { x: w.x, z: w.z };
    }, 100);
    return () => {
      gone = true;
      window.clearInterval(feet);
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [screen]);
  useEffect(() => { soundRef.current?.view(view); }, [view]);
  useEffect(() => { soundRef.current?.pulse(pulse); }, [pulse]);
  useEffect(() => { soundRef.current?.pause(inSystemMenu); }, [inSystemMenu]);
  // Gameplay music (Midnight Meridian with measured -13.1 dB trim by default), honoring Zuno mute/volume.
  useEffect(() => {
    if (screen !== "game" || musicTrack === "off" || typeof Audio === "undefined") return;
    const meta = MUSIC_TRACKS.find((t) => t.id === musicTrack);
    if (!meta) return;
    let disposed = false;
    const audio = new Audio(`${import.meta.env.BASE_URL}${encodeURI(meta.file)}`);
    audio.loop = true;
    const syncLevel = () => {
      const target = isMuted() || inSystemMenu ? 0 : musicTrackGain(musicTrack, perceptualGain(getVolume()) * 0.45);
      audio.volume = target;
      if (target === 0) audio.pause();
      else if (!disposed) audio.play().catch(() => {});
    };
    syncLevel();
    const unsub = subscribeMuted(syncLevel);
    const onGesture = () => { if (!disposed && !isMuted() && !inSystemMenu && audio.paused) audio.play().catch(() => {}); };
    window.addEventListener("pointerdown", onGesture, { once: true });
    return () => {
      disposed = true;
      unsub();
      window.removeEventListener("pointerdown", onGesture);
      audio.pause();
      audio.src = "";
    };
  }, [screen, musicTrack, inSystemMenu]);
  // A panel needs the mouse back.
  useEffect(() => {
    if (drawer !== "none" && document.pointerLockElement) document.exitPointerLock();
    // At the computer the chair is pulled up to the monitor; closing a panel steps back.
    if (drawer === "computer") stageRef.current?.stepUp({ kind: "secret", secret: "oldLaptop" });
    else if (drawer === "work" && tab === "bench") stageRef.current?.stepUp({ kind: "server", serverUid: 0 });
    else stageRef.current?.stepUp(null);
  }, [drawer, tab]);

  // The tutorial: where it stands is in the save.
  const step = view.settings.tutorial ?? TUTORIAL_OVER, lesson = screen === "game" ? STEPS[step] : undefined;
  const goStep = useCallback((next: number) => {
    doAction({ type: "settings", settings: { tutorial: next >= STEPS.length ? TUTORIAL_OVER : next } });
    if (next >= STEPS.length) pushMoment("You know the basics", "From here the copper line says what helps next.", "cold");
  }, [doAction, pushMoment]);
  useEffect(() => { stageRef.current?.mark(drawer === "none" ? lesson?.mark ?? null : null); }, [lesson, drawer]);
  useEffect(() => {
    if (lesson?.id !== "look") return;
    let last: number | null = null, turned = 0;
    const id = window.setInterval(() => {
      const w = stageRef.current?.walkState();
      if (!w) { goStep(step + 1); return; }
      if (last !== null) turned += Math.abs(w.yaw - last);
      last = w.yaw;
      if (turned > 0.9 || padBusy.current) goStep(step + 1);
    }, 150);
    return () => window.clearInterval(id);
  }, [lesson, step, goStep]);

  // One pointer map: overview gestures plan; first-person gestures look, walk and use stations.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !webglOk || screen !== "game") return;
    const pointers = new Map<number, { x: number; y: number; far: number }>();
    let lastPinch = 0;
    /** The browser may refuse to hold the mouse (a window behind another, a page inside an app). Dragging, swiping and the arrow keys never need it. */
    const holdMouse = (refused: () => void) => {
      try {
        const asked = host.requestPointerLock() as Promise<void> | undefined;
        asked?.catch(refused);
      } catch { refused(); }
    };
    const onDown = (e: PointerEvent) => {
      if (handsBusy.current || (e.target as HTMLElement).closest("button, aside, nav, header")) return;
      const stage = stageRef.current;
      if (!stage) return;
      try { host.setPointerCapture(e.pointerId); } catch { /* the drag still works inside the picture */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 });
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      const stage = stageRef.current;
      const p = pointers.get(e.pointerId);
      // A held mouse is read in onHeld.
      if (!stage || !p || document.pointerLockElement === host) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.far += Math.hypot(dx, dy);
      if (stage.walkState().mode === "walk") {
        p.x = e.clientX; p.y = e.clientY;
        if (p.far > 3) stage.look(dx, dy);
        return;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0 && dist > 0) stage.zoom(dist / lastPinch);
        lastPinch = dist;
      } else if (e.buttons === 2 || e.shiftKey) stage.pan(dx, dy);
      else stage.orbit(dx, dy);
    };
    /** The mouse is held by the room: every move turns the view, with or without a button. */
    const onHeld = (e: MouseEvent) => {
      if (document.pointerLockElement !== host) return;
      for (const p of pointers.values()) p.far += Math.hypot(e.movementX, e.movementY);
      // Some systems report one wild jump when the mouse is taken.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      stageRef.current?.look(e.movementX, e.movementY);
    };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
      // Turning the view is not a press.
      if (!p || p.far >= 7 || e.type === "pointercancel") return;
      const stage = stageRef.current;
      if (!stage) return;
      const walking = stage.walkState().mode === "walk", near = walking ? stage.reach() : null;
      if (document.pointerLockElement === host) { if (near) handlePick(near.target); return; }
      const rect = host.getBoundingClientRect();
      const hit = stage.pick(e.clientX - rect.left, e.clientY - rect.top);
      if (!walking) { if (hit) handlePick(hit); return; }
      if (hit && near) { handlePick(near.target); return; }
      if (e.pointerType === "mouse") holdMouse(() => { if (hit) stage.walkTo(hit); });
      else if (hit) stage.walkTo(hit);
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest("aside, nav")) return;
      e.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (stage.walkState().mode === "walk") {
        // Two fingers on a trackpad turn the head. A pinch arrives as a wheel with ctrl held and means nothing here.
        if (!e.ctrlKey) stage.look(dx, dy);
        return;
      }
      // By how far, not by how often: a trackpad sends sixty small ones a second, a mouse wheel one large one.
      stage.zoom(Math.exp(-Math.max(-120, Math.min(120, dy)) * (e.ctrlKey ? 0.01 : 0.0015)));
      if (!e.ctrlKey && dx) stage.orbit(-dx * 0.5, 0);
    };
    const onContext = (e: MouseEvent) => e.preventDefault();
    const onLockChange = () => { if (document.pointerLockElement !== host) stageRef.current?.release(); };
    const onPadDisconnect = () => stageRef.current?.release();
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("wheel", onWheel, { passive: false });
    host.addEventListener("contextmenu", onContext);
    document.addEventListener("mousemove", onHeld);
    document.addEventListener("pointerlockchange", onLockChange);
    window.addEventListener("gamepaddisconnected", onPadDisconnect);
    return () => {
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("contextmenu", onContext);
      document.removeEventListener("mousemove", onHeld);
      document.removeEventListener("pointerlockchange", onLockChange);
      window.removeEventListener("gamepaddisconnected", onPadDisconnect);
      if (document.pointerLockElement === host) document.exitPointerLock();
      stageRef.current?.release();
    };
  }, [webglOk, screen, handlePick]);

  // Keyboard and pad feed the same stride, look and use actions.
  useEffect(() => {
    if (screen !== "game" || inSystemMenu) return;
    const held = new Set<string>();
    const updateStride = () => {
      const stage = stageRef.current;
      if (!stage) return;
      if (stage.walkState().mode === "walk") {
        stage.setStride(Number(held.has("d")) - Number(held.has("a")), Number(held.has("w") || held.has("arrowup")) - Number(held.has("s") || held.has("arrowdown")), held.has("shift"));
      }
    };
    // The left and right arrows turn the head for as long as they are held.
    let turning = 0, turnedAt = 0;
    const turn = (now: number) => {
      const way = Number(held.has("arrowright")) - Number(held.has("arrowleft"));
      if (!way || padBusy.current) { turning = 0; return; }
      stageRef.current?.look(way * Math.min(50, now - turnedAt) * TURN, 0);
      turnedAt = now;
      turning = requestAnimationFrame(turn);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "Tab" && e.target instanceof HTMLElement && e.target.closest("button, [role=button]")) return;
      const key = e.key.toLowerCase();
      if ((key === " " || key === "enter") && e.target instanceof HTMLElement && e.target.closest("button, [role=button]")) return;
      // In a panel the keys belong to the panel, except the ones that open and close one.
      if (padBusy.current && key !== "c" && key !== "b" && key !== "g") return;
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift", " "].includes(key)) e.preventDefault();
      if (key === "tab" || key === "m" || key === "v") {
        e.preventDefault();
        const stage = stageRef.current;
        stage?.setMode(stage.walkState().mode === "walk" ? "overview" : "walk");
      } else if (key === "c") setDrawer((d) => d === "computer" ? "none" : "computer");
      else if (key === "b") benchKey.current();
      else if (key === "g") setDrawer((d) => d === "god" ? "none" : "god");
      else if (key === "e" || key === " ") handleUse();
      else if (key === "escape") stageRef.current?.release();
      else if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
        const stage = stageRef.current;
        if (stage?.walkState().mode === "walk") {
          held.add(key);
          updateStride();
          if (!turning && (key === "arrowleft" || key === "arrowright")) { turnedAt = performance.now(); turning = requestAnimationFrame(turn); }
        } else if (stage) {
          if (key === "a" || key === "arrowleft") stage.move("left");
          else if (key === "d" || key === "arrowright") stage.move("right");
          else if (key === "w" || key === "arrowup") stage.move("up");
          else if (key === "s" || key === "arrowdown") stage.move("down");
        }
      } else if (key === "+" || key === "=") stageRef.current?.move("in");
      else if (key === "-" || key === "_") stageRef.current?.move("out");
      else if (key === "home") stageRef.current?.move("home");
    };
    const onKeyUp = (e: KeyboardEvent) => { held.delete(e.key.toLowerCase()); updateStride(); };
    const onBlur = () => { held.clear(); stageRef.current?.release(); };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    let useWasDown = false;
    let viewWasDown = false;
    const stopPads = watchPads((pad) => {
      if (pad.buttons.some((b) => b.pressed) || pad.axes.some((a) => Math.abs(a) > 0.5)) setInput("pad");
      const stage = stageRef.current;
      // In a panel the pad belongs to the panel.
      if (!stage || padBusy.current) return;
      const dz = (n: number) => Math.abs(n) > 0.15 ? n : 0;
      const leftX = dz(pad.axes[0] ?? 0);
      const leftY = dz(pad.axes[1] ?? 0);
      if (stage.walkState().mode === "walk") {
        stage.setStride(leftX, -leftY, !!pad.buttons[4]?.pressed);
        stage.look(dz(pad.axes[2] ?? 0) * PAD_LOOK, dz(pad.axes[3] ?? 0) * PAD_LOOK);
      } else {
        if (leftX || leftY) stage.move(leftX < -0.4 ? "left" : leftX > 0.4 ? "right" : leftY < -0.4 ? "up" : "down");
      }
      const useDown = !!pad.buttons[0]?.pressed;
      if (useDown && !useWasDown) handleUse();
      useWasDown = useDown;
      const viewDown = !!pad.buttons[8]?.pressed;
      if (viewDown && !viewWasDown) stage.setMode(stage.walkState().mode === "walk" ? "overview" : "walk");
      viewWasDown = viewDown;
    });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      cancelAnimationFrame(turning);
      stopPads();
      held.clear();
      stageRef.current?.release();
    };
  }, [screen, inSystemMenu, handleUse]);

  const enterGame = useCallback((rec: StoredSave, notes: string[] = []) => {
    clientRef.current?.stop();
    offlineShown.current = false;
    const client = createSimClient(rec.state);
    clientRef.current = client;
    client.subscribe({ view: setView, pulse: setPulse })();
    setRecord(rec);
    recordRef.current = rec;
    syncTrophies(caEarned(rec.state, trophyFacts));
    void client.send({ type: "trophiesKnown", ids: rec.state.carried.trophies });
    const away = Math.max(0, (Date.now() - rec.updatedAt) / 1000);
    void client.send({ type: "wake", offlineSeconds: away, localHour: new Date().getHours() });
    if (isReducedMotion()) {
      setScreen("game");
    } else {
      setFlying(true);
      window.setTimeout(() => {
        setFlying(false);
        setScreen("game");
        setArriving(true);
        window.setTimeout(() => setArriving(false), 380);
      }, 260);
    }
    if (notes.length) pushToast(notes[0], "copper");
    void writeSave(rec);
  }, [pushToast]);

  useEffect(() => {
    if (initialScreen !== "game" || clientRef.current) return;
    enterGame({
      saveVersion: 1,
      slot: 1,
      updatedAt: Date.now(),
      label: "Room 1",
      state: newGameState(104729, "Bench-1"),
    });
  }, [enterGame, initialScreen]);

  const returnToTitle = useCallback(() => {
    void persistCurrent().finally(() => {
      clientRef.current?.stop();
      clientRef.current = null;
      setScreen("title");
    });
  }, [persistCurrent]);

  useEffect(() => () => {
    clientRef.current?.stop();
    clientRef.current = null;
  }, []);

  const continueLatest = async () => {
    // Pressed before the slots were read: read them now. A new game never goes over a room that is there.
    const slots = await listSlots(), newest = slots.filter((x): x is SlotInfo => !!x && !x.corrupt).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (newest) {
      const loaded = await loadSave(newest.slot);
      if (loaded.status === "ok") {
        enterGame(loaded.record, loaded.notes);
        return;
      }
    }
    const free = slots.findIndex((x) => !x) + 1;
    if (!free) { setScreen("slots"); return; }
    const fresh: StoredSave = {
      saveVersion: 1,
      slot: free,
      updatedAt: Date.now(),
      label: `Room ${free}`,
      state: newGameState(104729, "Bench-1"),
    };
    enterGame(fresh);
  };

  const hand = useCallback((name: HandSound) => soundRef.current?.hand(name), []);
  const closeDrawer = useCallback(() => setDrawer("none"), []);
  const inPanel = drawer === "work" || drawer === "computer" || (drawer === "limits" && !!lesson);
  const coachPanel = drawer === "god" ? "none" : drawer;
  const helper = lesson
    ? <Coach step={step} input={input} inside={inPanel} onNext={goStep} onSkip={() => doAction({ type: "settings", settings: { tutorial: TUTORIAL_OVER } })}
        watch={{ view, panel: coachPanel, did: (type) => did.current[type] ?? 0 }} />
    : hint ? <button type="button" key={hint.text.replace(/\d+/g, "")} className={`ca-tutorial-line${inPanel ? " is-inside" : ""}`} onClick={() => goTo(hint.tab)}>{hint.text}</button> : null;

  return (
    <div ref={rootRef} className="ca-root" style={gameFontStyle("coldaisle")} onPointerDownCapture={(e) => { pressedAt.current = { x: e.clientX, y: e.clientY }; setInput(e.pointerType === "touch" ? "touch" : "mouse"); }}>
      <div ref={hostRef} className="ca-stage-host">
        {!webglOk && (
          <div className="ca-fallback-wrap">
            <ColdAisleVista era={view.era} />
            <div className="ca-fallback-bar">2D view active (WebGL2 unavailable). Use the panels to play.</div>
          </div>
        )}
      </div>

      {screen === "title" && (
        <TitleScreen
          latest={latest}
          flying={flying}
          onContinue={() => void continueLatest()}
          onSlots={() => setScreen("slots")}
          onExit={onExit}
        />
      )}

      {screen === "slots" && (
        <SlotPicker
          incoming={incoming}
          clearIncoming={() => setIncoming(null)}
          onPlay={enterGame}
          onBack={() => setScreen("title")}
        />
      )}

      {screen === "game" && (
        <>
          <Hud
            view={view}
            saveStatus={status}
            arriving={arriving}
            onOpenLimits={() => setDrawer(drawer === "limits" ? "none" : "limits")}
            onOpenRoom={toBench}
            onOpenComputer={() => setDrawer(drawer === "computer" ? "none" : "computer")}
            onOpenGod={() => setDrawer(drawer === "god" ? "none" : "god")}
            onSave={() => void persistCurrent()}
            onExit={returnToTitle}
          />

          {!inPanel && helper}
          {lesson && <AimFrame aims={aimsOf(lesson, view, coachPanel)} />}
          <MomentPlate list={moments} onDone={dropMoment} />

          {webglOk && drawer === "none" && <div className={`ca-reach-prompt${reach ? "" : " is-idle"}`} role="status" aria-live="polite">
            {reach ? <><strong>{"serverUid" in reach.target ? "Bench" : reach.target.kind === "model" || (reach.target.kind === "secret" && reach.target.secret === "oldLaptop") ? "Terminal" : reach.target.kind === "crates" ? `Unpack: ${view.crates[0] ? crateName(view.crates[0]) : "crate"}` : reach.target.kind === "plot" ? "Open plot" : reach.target.kind === "secret" && reach.target.secret === "basement" ? "Power and cooling" : "Look"}</strong><span> E or pad A to use</span></> : <span>WASD to walk · Click, drag or swipe to look · E to use · Tab for overview · C for the computer</span>}
          </div>}

          {webglOk && drawer === "none" && <div className="ca-touch-controls" aria-label="Touch controls">
            <button type="button" className="ca-touch-stick" aria-label="Move" onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              const rect = event.currentTarget.getBoundingClientRect();
              const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.38);
              const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.38);
              stageRef.current?.setStride(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, -dy)), false);
            }} onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.38);
              const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.38);
              stageRef.current?.setStride(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, -dy)), false);
            }} onPointerUp={() => stageRef.current?.setStride(0, 0, false)} onPointerCancel={() => stageRef.current?.setStride(0, 0, false)}><span aria-hidden="true" /></button>
            <div className="ca-touch-actions">
              <button type="button" className="ca-btn" onClick={() => { const stage = stageRef.current; if (stage) stage.setMode(stage.walkState().mode === "walk" ? "overview" : "walk"); }}>Overview</button>
              <button type="button" className="ca-btn ca-btn-primary" onClick={handleUse}>Use</button>
            </div>
          </div>}

          <ToastRail items={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

          <LimitsDrawer open={drawer === "limits"} view={view} helper={lesson ? helper : null} onClose={() => setDrawer("none")} />
          <GodModeDrawer
            open={drawer === "god"}
            view={view}
            client={clientRef.current}
            musicTrack={musicTrack}
            onMusicTrack={setMusicTrack}
            onAction={doAction}
            onClose={() => setDrawer("none")}
          />
          {atBench && <BenchDesk
            view={view}
            host={hostRef}
            stage={stageRef}
            helper={lesson ? helper : null}
            tabs={<WorkTabs tab={tab} onTab={setTab} onComputer={() => setDrawer("computer")} />}
            onAction={doAction}
            onSay={pushToast}
            onHand={hand}
            onClose={closeDrawer}
          />}
          <WorkDrawer
            open={drawer === "work" && !atBench}
            view={view}
            tab={tab}
            helper={helper}
            onTab={setTab}
            onComputer={() => setDrawer("computer")}
            onClose={() => setDrawer("none")}
            onAction={doAction}
          />

          <Computer
            open={drawer === "computer"}
            view={view}
            wanted={wanted}
            helper={helper}
            glass={() => stageRef.current?.screenRect() ?? null}
            history={history.current}
            onClose={() => setDrawer("none")}
            onAction={doAction}
          />
        </>
      )}
    </div>
  );
}
