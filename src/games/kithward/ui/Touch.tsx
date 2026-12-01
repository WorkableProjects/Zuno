import type { Action, Input } from "../engine/input";

/** Virtual D-pad and A/B/menu buttons (UX §2). Pointer events feed the shared Input; never over the play area on narrow screens. */
export function Touch({ input, side }: { input: Input; side: "left" | "right" }) {
  const btn = (a: Action, label: string, cls: string) => (
    <button
      type="button"
      className={`kw-touch-btn ${cls}`}
      aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); input.down(a, `t:${a}`); }}
      onPointerUp={() => input.up(a, `t:${a}`)}
      onPointerCancel={() => input.up(a, `t:${a}`)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label.length <= 2 ? label : ""}
    </button>
  );
  return (
    <div className={`kw-touch is-${side}`}>
      <div className="kw-dpad">
        {btn("up", "Up", "is-up")}
        {btn("left", "Left", "is-left")}
        {btn("right", "Right", "is-right")}
        {btn("down", "Down", "is-down")}
      </div>
      <div className="kw-ab">
        {btn("menu", "Journal", "is-menu")}
        {btn("back", "B", "is-b")}
        {btn("confirm", "A", "is-a")}
      </div>
    </div>
  );
}
