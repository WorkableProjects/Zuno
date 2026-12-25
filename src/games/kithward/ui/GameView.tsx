import { claimPad } from "../../../components/navigation/padNav";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Input } from "../engine/input";
import { browserLoopDeps, startLoop } from "../engine/loop";
import { drawWorld } from "../engine/render";
import { integerScale, VIEW_H, VIEW_W } from "../engine/scale";
import { itemById } from "../data/items";
import { speciesById } from "../data/kith";
import { MAPS, mapById } from "../data/maps";
import { createKith, heal, statsOf } from "../kith/instance";
import { mulberry32 } from "../engine/rng";
import { addItem, addKith, hasFlag, markBefriended, newUid, setFlag, timePhase, type KwSave } from "../state/save";
import { resolveNode } from "../world/dialogue";
import { World, type WorldEvent } from "../world/world";
import { isReducedMotion } from "../../../lib/reducedMotion";
import { KithwardVista } from "../KithwardVista";
import { Dialogue, type DialogueView } from "./Dialogue";
import { Starter } from "./Starter";
import { Touch } from "./Touch";
import { Shop } from "./Shop";
import { trainerById } from "../data/trainers";
import { BattleHud } from "./BattleHud";
import { sfx } from "../audio/kwSfx";
import { SKILL_TEXT } from "../world/fieldSkills";
import { weatherFor } from "../world/weather";
import { drawBattle, newAnim, type StageAnim } from "./battleStage";
import { startBattle, trainerTeam, type Battle } from "../battle/battle";

export interface GameHooks {
  /** Debounced autosave (map warp, after battle, Accord, shop/heal). */
  autosave: (why: string) => void;
  menu: () => void;
  saveStatus: ReactNode;
  /** Set while a battle is open, so timed autosaves wait. */
  busy?: { current: boolean };
}
export type BattleRequest = { kind: "trainer"; trainerId: string } | { kind: "wild"; species: string; level: number; partner?: { species: string; level: number } };

type Overlay = { kind: "dialogue"; view: DialogueView; done: (next?: string) => void } | { kind: "starter" } | { kind: "shop"; done: () => void } | null;

/** Speaker name → character sprite, from every map's NPC list (for dialogue portraits). */
const SPEAKERS = new Map(MAPS.flatMap((m) => m.npcs.map((n) => [n.name, n.sprite] as const)));

const LANTERN_ORDER = ["lantern-w", "lantern-e", "lantern-h"];

/** The overworld screen: one canvas, integer scaled, plus DOM overlays for dialogue and choices. */
export function GameView({ save, hooks, onChange, paused = false }: { save: KwSave; hooks: GameHooks; onChange: () => void; paused?: boolean }) {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const inputRef = useRef(new Input());
  // Integer pixel scale, plus a logical view that fills the available space (at least 320x192).
  const [view, setView] = useState({ scale: 2, w: VIEW_W, h: VIEW_H });
  const scale = view.scale;
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [area, setArea] = useState(save.area);
  const overlayRef = useRef<Overlay>(null);
  overlayRef.current = overlay;
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;
  if (!worldRef.current) worldRef.current = new World(save);
  const world = worldRef.current;
  const [touch] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);

  const logRef = useRef<string[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const say = useCallback(
    (view: DialogueView): Promise<string | undefined> =>
      new Promise((res) => {
        logRef.current = [...logRef.current, ...view.pages.map((p) => (view.speaker ? `${view.speaker}: ${p}` : p))].slice(-40);
        return  setOverlay({ kind: "dialogue", view, done: (next?: string) => { setOverlay(null); res(next); } });
      }),
    [],
  );

  const [battle, setBattle] = useState<{ id: number; b: Battle; done: (r: Battle["result"]) => void } | null>(null);
  const battleIds = useRef(0);
  const battleRef = useRef<Battle | null>(null);
  battleRef.current = battle?.b ?? null;
  if (hooks.busy) hooks.busy.current = !!battle;
  const anim = useRef<StageAnim>(newAnim());
  const frameRef = useRef(0);
  const [barEl, setBarEl] = useState<HTMLDivElement | null>(null);

  /** Opens a battle in the same canvas; resolves with the result once the victory/defeat panel closes. */
  const fight = useCallback(
    (req: BattleRequest): Promise<Battle["result"]> =>
      new Promise((resolve) => {
        if (!save.party.some((k) => k.hp > 0)) {
          void say({ pages: ["Your kith are too worn out to battle. Rest at a Hearth first."] }).then(() => resolve("fled"));
          return;
        }
        const seed = (save.rngSeed = (Math.imul(save.rngSeed ^ 0x9e3779b9, 2654435761) >>> 0) || 1);
        const rng = mulberry32(seed);
        const foes =
          req.kind === "trainer"
            ? trainerTeam(req.trainerId, seed)
            : [req, ...(req.partner ? [req.partner] : [])].map((f, i) => createKith(f.species, f.level, rng, `w${i}`, save.area));
        const b = startBattle({ party: save.party, foes, kind: req.kind, trainerId: req.kind === "trainer" ? req.trainerId : undefined, seed: seed ^ 0x51ed, difficulty: save.difficulty, weather: mapById(save.area)?.indoor ? "clear" : weatherFor(save), bonds: save.bonds });
        anim.current = newAnim();
        setBattle({
          id: ++battleIds.current,
          b,
          done: (r) => {
            setBattle(null);
            if (r === "lost") {
              worldRef.current!.enter(save.area, save.pos, save.facing);
              setArea(save.area);
            }
            hooksRef.current.autosave("battle");
            onChange();
            resolve(r);
          },
        });
      }),
    [save, onChange],
  );

  const runDialogue = useCallback(
    async (id: string): Promise<void> => {
      let next: string | undefined = id;
      while (next) {
        const node = resolveNode(save, next);
        if (!node) return;
        const picked = await say({ speaker: node.speaker, portrait: node.speaker ? SPEAKERS.get(node.speaker) ?? (node.speaker.startsWith("Hearthkeeper") ? "miller" : undefined) : undefined, pages: node.text, choices: node.choices });
        for (const f of node.sets ?? []) setFlag(save, f);
        next = picked ?? node.next;
        const act = node.action;
        if (act === "shop") {
          await new Promise<void>((res) => setOverlay({ kind: "shop", done: () => { setOverlay(null); res(); } }));
          hooksRef.current.autosave("shop");
        }
        if (act?.startsWith("join:")) {
          const [, sp, lv] = act.split(":");
          const k = createKith(sp, Number(lv) || 5, mulberry32(save.rngSeed ^ 0x2222), newUid(save), save.area, { lamplit: false });
          const where = addKith(save, k);
          markBefriended(save, sp, false);
          await say({ pages: [`${speciesById(sp)?.name} joins you${where === "commons" ? " and waits in the Commons" : ""}.`] });
          hooksRef.current.autosave("accord");
        } else if (act === "heal") {
          save.party.forEach(heal);
          hooksRef.current.autosave("heal");
        } else if (act === "starter") {
          await new Promise<void>((res) => {
            pickStarter.current = (sp) => {
              const k = createKith(sp, 5, mulberry32(save.rngSeed ^ 0x5151), newUid(save), "brookfield", { lamplit: false });
              addKith(save, k);
              markBefriended(save, sp, false);
              setFlag(save, "story.starter");
              world.refreshNpcs();
              setOverlay(null);
              res();
            };
            setOverlay({ kind: "starter" });
          });
          const sp = save.party[0];
          await say({ pages: [`${speciesById(sp.species)!.name} chooses you too.`] });
          hooksRef.current.autosave("starter");
        } else if (act?.startsWith("battle:")) {
          const tid = act.slice(7);
          const r = await fight({ kind: "trainer", trainerId: tid });
          if (r === "won") {
            setFlag(save, `trainer.${tid}`);
            const tr = trainerById(tid);
            if (tr?.won) next = tr.won;
            if (tr?.seal) save.seals = Math.max(save.seals, tr.seal);
          } else if (r === "lost") next = "defeat";
          world.refreshNpcs();
        }
        onChange();
      }
    },
    [save, say, world, onChange, fight],
  );
  const pickStarter = useRef<(id: string) => void>(() => {});

  const handle = useCallback(
    async (e: WorldEvent) => {
      const w = worldRef.current!;
      w.frozen = true;
      inputRef.current.releaseAll();
      try {
        if (e.type === "warp") {
          sfx("warp", save);
          w.enter(e.warp.to, e.warp.spawn, e.warp.facing);
          setFlag(save, `visit.${e.warp.to}`);
          setArea(e.warp.to);
          hooksRef.current.autosave("warp");
        } else if (e.type === "sign") await say({ pages: [e.text] });
        else if (e.type === "npc") await runDialogue(e.npc.def.dialogue);
        else if (e.type === "trigger") await runDialogue(e.dialogue);
        else if (e.type === "trainer") {
          setExclaim({ x: e.npc.x, y: e.npc.y });
          sfx("exclaim", save);
          await new Promise((r) => setTimeout(r, isReducedMotion() ? 150 : 600));
          setExclaim(null);
          await runDialogue(e.npc.def.dialogue);
        } else if (e.type === "item") {
          const it = w.map.def.items[e.index];
          setFlag(save, it.flag);
          addItem(save, it.item, it.n);
          sfx("item", save);
          await say({ pages: [`Found ${itemById(it.item)?.name ?? "something"}${it.n > 1 ? ` ×${it.n}` : ""}.`] });
          onChange();
        } else if (e.type === "object") {
          if (LANTERN_ORDER.includes(e.id)) await lantern(e.id);
          else if (e.dialogue) await runDialogue(e.dialogue);
        } else if (e.type === "rustle") {
          await say({ pages: ["The long grass rustles…"] });
          await fight({ kind: "wild", species: e.species, level: e.level });
        } else if (e.type === "wanderer") {
          const r = await fight({ kind: "wild", species: e.w.species, level: e.w.level, partner: e.w.partner });
          if (r !== "fled") w.wanderers = w.wanderers.filter((x) => x !== e.w);
          else e.w.wait = 240;
        }
      } finally {
        w.frozen = false;
      }
    },
    [runDialogue, say, save, onChange, fight],
  );
  const handleRef = useRef(handle);
  handleRef.current = handle;

  const lantern = async (id: string) => {
    const flag = (x: string) => `area.waystone-1.${x}`;
    if (hasFlag(save, "area.waystone-1.lit") || hasFlag(save, flag(id))) return runDialogue("w1.lantern.already");
    const expected = LANTERN_ORDER.find((x) => !hasFlag(save, flag(x)));
    if (id !== expected) {
      save.flags = save.flags.filter((f) => !LANTERN_ORDER.some((x) => f === flag(x)));
      return runDialogue("w1.lantern.wrong");
    }
    setFlag(save, flag(id));
    if (LANTERN_ORDER.every((x) => hasFlag(save, flag(x)))) await runDialogue("w1.lantern.done");
    else await runDialogue("w1.lantern.lit");
  };

  const [exclaim, setExclaim] = useState<{ x: number; y: number } | null>(null);
  const exclaimRef = useRef(exclaim);
  exclaimRef.current = exclaim;


  // Area name toast on entry (2 s).
  useEffect(() => {
    const name = mapById(area)?.name;
    if (!name) return;
    setToast(name);
    const id = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(id);
  }, [area]);

  // Integer scale from the available space.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      const sc = integerScale(el.clientWidth, el.clientHeight, VIEW_W, VIEW_H);
      const w = Math.max(VIEW_W, Math.floor(el.clientWidth / sc));
      const h = Math.max(VIEW_H, Math.floor(el.clientHeight / sc));
      setView((v) => (v.scale === sc && v.w === w && v.h === h ? v : { scale: sc, w, h }));
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  // Input + the one RAF loop. Everything is torn down on unmount.
  useEffect(() => {
    const input = inputRef.current;
    input.attach(window);
    const free = claimPad();
    const g = canvas.current?.getContext("2d") ?? null;
    let still = isReducedMotion() || document.documentElement.dataset.motionAuto === "still";
    let last = performance.now();
    const loop = startLoop(
      (frame) => {
        const w = worldRef.current!;
        input.pollGamepad(navigator);
        if (frame % 60 === 0) still = isReducedMotion() || document.documentElement.dataset.motionAuto === "still";
        const now = performance.now();
        if (!overlayRef.current && !pausedRef.current) save.playMs += Math.min(100, now - last);
        last = now;
        // Something outside the world moved the apprentice (a new chapter, a defeat): re-enter that map.
        if (save.area !== w.map.def.id && !w.frozen) {
          w.enter(save.area, save.pos, save.facing);
          setArea(save.area);
        }
        if (overlayRef.current || w.frozen || pausedRef.current || battleRef.current) {
          // Menus, dialogue and battles are DOM: hand gamepad presses to them as keys or clicks.
          forwardPad(input);
          input.endFrame();
          return;
        }
        // A game without a starter always opens (or reopens) Elder Bryn's intro, wherever the player is.
        if (!hasFlag(save, "story.starter") && frame > 36) {
          void handleRef.current({ type: "trigger", dialogue: "bf.intro" });
          input.endFrame();
          return;
        }
        if (input.pressed.has("log")) {
          input.endFrame();
          setLogOpen((x) => !x);
          return;
        }
        if (input.pressed.has("menu")) {
          input.endFrame();
          input.releaseAll();
          hooksRef.current.menu();
          return;
        }
        const dir = input.dir();
        const pressed = (["up", "down", "left", "right"] as const).find((d) => input.pressed.has(d)) ?? null;
        const ev = w.update({ dir, pressed, run: input.isHeld("run") || (!!dir && input.isHeld("back")), confirm: input.pressed.has("confirm") });
        input.endFrame();
        for (const e of ev) {
          if (e.type === "step") {
            save.phaseSteps++;
            if (save.quietSteps > 0) save.quietSteps--;
            continue;
          }
          if (e.type === "bump") {
            const need = w.gateAhead();
            if (need && !overlayRef.current) {
              void say({ pages: [`A ${need[0].toUpperCase() + need.slice(1)} kith at level 8 or higher could ${SKILL_TEXT[need as "tide"]}.`] });
              break;
            }
            if (w.frame % 16 === 0) sfx("bump", save);
            continue;
          }
          void handleRef.current(e);
          break;
        }
      },
      () => {
        const w = worldRef.current;
        frameRef.current++;
        const b = battleRef.current;
        if (g && b) drawBattle(g, b, anim.current, frameRef.current, timePhase(save), still);
        else if (g && w) drawWorld(g, w, save, w.frame, { phase: timePhase(save), still, exclaim: exclaimRef.current, weather: still ? "clear" : weatherFor(save) });
      },
      browserLoopDeps(),
    );
    return () => {
      free();
      loop.stop();
      input.detachAll();
    };
  }, [save]);

  useEffect(() => {
    inputRef.current.enabled = !overlay && !paused;
    if (overlay || paused) inputRef.current.releaseAll();
  }, [overlay, paused]);

  const def = mapById(area);
  const nearby = describeNearby(world);
  return (
    <div className={`kw-game${touch ? " has-touch" : ""}`}>
      <KithwardVista scene={def?.vista} className="kw-letterbox" />
      <div className="kw-stage" ref={wrap}>
        <div className="kw-screen" style={{ width: view.w * scale, height: view.h * scale }}>
          <canvas ref={canvas} width={view.w} height={view.h} style={{ width: view.w * scale, height: view.h * scale }} role="img" aria-label={`${def?.name ?? "Hollowvale"}, ${timePhase(save)}. ${nearby}`} />
          {toast && <div className="kw-areatoast" role="status">{toast}</div>}
          {!battle && <span className="kw-phase" title={`Time: ${timePhase(save)}`}>{timePhase(save)}{!def?.indoor && weatherFor(save) !== "clear" ? ` · ${weatherFor(save)}` : ""}</span>}
          {!battle && save.party.some((k) => k.hp < statsOf(k).hp * 0.25) && <span className="kw-lowhp" role="img" aria-label="A kith in your party is badly hurt">♥</span>}
          {overlay?.kind === "dialogue" && <Dialogue view={overlay.view} paused={paused} speed={save.settings.textSpeed} onDone={() => overlay.done()} onChoice={(n) => overlay.done(n)} />}
          {overlay?.kind === "shop" && <Shop save={save} onClose={overlay.done} />}
          {overlay?.kind === "starter" && <Starter onPick={(id) => pickStarter.current(id)} />}
          {logOpen && !battle && (
            <div className="kw-panel kw-blog kw-dlog" role="log" aria-label="Dialogue log">
              <button className="kw-btn" onClick={() => setLogOpen(false)}>Close log (L)</button>
              {logRef.current.length ? logRef.current.map((l, i) => <p key={i}>{l}</p>) : <p className="kw-muted">Nothing said yet.</p>}
            </div>
          )}
          {battle && <BattleHud compact={scale < 2} bar={barEl} key={battle.id} b={battle.b} save={save} anim={anim} frame={() => frameRef.current} onEnd={(r) => battle.done(r)} />}
        </div>
      </div>
      <div className="kw-battlebar" ref={setBarEl} hidden={!battle} />
      <div className="kw-hudbar" hidden={!!battle || !!overlay}>
        <button className="kw-btn" onClick={() => hooks.menu()}>Journal</button>
        {hooks.saveStatus}
      </div>
      {touch && !battle && <Touch input={inputRef.current} side={save.settings.touchSide} />}
    </div>
  );
}

/** Gamepad → DOM: confirm clicks the focused button (or presses Z for dialogue), back is Escape, the d-pad is arrows. */
function forwardPad(input: Input): void {
  const target = (document.activeElement as HTMLElement | null) ?? document.body;
  const key = (code: string, k: string) => target.dispatchEvent(new KeyboardEvent("keydown", { code, key: k, bubbles: true, cancelable: true }));
  if (input.pressed.has("confirm")) {
    if (target.tagName === "BUTTON") (target as HTMLButtonElement).click();
    else key("KeyZ", "z");
  }
  if (input.pressed.has("back")) key("Escape", "Escape");
  for (const [a, code] of [["up", "ArrowUp"], ["down", "ArrowDown"], ["left", "ArrowLeft"], ["right", "ArrowRight"]] as const) {
    if (!input.pressed.has(a)) continue;
    key(code, code);
    // Plain lists (journal, shop) move focus with the d-pad too.
    if (!target.closest(".kw-battlebar-in, .kw-tabs, .kw-starter-row")) {
      const scope = target.closest(".kw-overlay, .kw-dialogue") ?? document.querySelector(".kw-overlay, .kw-dialogue");
      const btns = [...(scope?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
      const i = btns.indexOf(target as HTMLButtonElement);
      if (btns.length) btns[(i + (a === "down" || a === "right" ? 1 : -1) + btns.length) % btns.length]?.focus();
    }
  }
}

function describeNearby(w: World): string {
  const near = w.npcs.filter((n) => !n.hidden && Math.abs(n.x - w.player.x) + Math.abs(n.y - w.player.y) <= 3).map((n) => n.def.name);
  return near.length ? `Nearby: ${near.join(", ")}.` : "";
}
