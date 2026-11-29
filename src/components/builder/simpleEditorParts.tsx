import { CircleAlert, CircleCheck } from "lucide-react";
import { BACKGROUND_PRESETS, LIMITS, type BackgroundPreset, type GameFile } from "../../game-files/schema/common";
import "./builder.css";
import "./simpleEditor.css";

export const SWATCHES = ["#79B8FF", "#6FD3C1", "#9BD772", "#FFD166", "#FFB36B", "#F06A9A", "#C58BFF", "#8266E8"];
const PRESET_LABELS: Record<BackgroundPreset, string> = { aurora: "Aurora", horizon: "Horizon", tide: "Tide", spotlight: "Spotlight", vegas: "Vegas" };

/** Reads a JSON draft from this browser. Storage can be blocked, so every failure just means no draft. */
export function readLocalDraft(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function writeLocalDraft(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* drafts are a convenience only */
  }
}
export function clearLocalDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Title, description, author, accent and background: the same for every simple editor. */
export function DetailsAside({ file, onChange }: { file: GameFile; onChange: (next: GameFile) => void }) {
  const { accentColor, backgroundPreset } = file.appearance;
  const setMeta = (key: "title" | "description" | "author", value: string) => onChange({ ...file, metadata: { ...file.metadata, [key]: value } });
  const custom = !SWATCHES.includes(accentColor.toUpperCase());
  return (
    <>
      <section className="aside-block card">
        <h2 className="aside-title">Game</h2>
        <label className="field">
          <span className="field-label">Title</span>
          <input className="input" value={file.metadata.title} maxLength={LIMITS.maxTitleLength} onChange={(e) => setMeta("title", e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Description</span>
          <textarea className="textarea" rows={2} value={file.metadata.description} maxLength={400} onChange={(e) => setMeta("description", e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Author</span>
          <input className="input" value={file.metadata.author} maxLength={80} onChange={(e) => setMeta("author", e.target.value)} />
        </label>
      </section>
      <section className="aside-block card">
        <h2 className="aside-title">Appearance</h2>
        <div className="field">
          <span className="field-label" id="simple-accent-label">Accent color</span>
          <div className="swatches" role="radiogroup" aria-labelledby="simple-accent-label">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={accentColor.toUpperCase() === c}
                aria-label={c}
                className={`swatch${accentColor.toUpperCase() === c ? " is-on" : ""}`}
                style={{ "--swatch": c } as React.CSSProperties}
                onClick={() => onChange({ ...file, appearance: { ...file.appearance, accentColor: c } })}
              />
            ))}
            <label className={`swatch swatch-custom${custom ? " is-on" : ""}`} title="Custom color">
              <span className="sr-only">Custom accent color</span>
              <input type="color" value={accentColor} onChange={(e) => onChange({ ...file, appearance: { ...file.appearance, accentColor: e.target.value.toUpperCase() } })} />
            </label>
          </div>
        </div>
        <label className="field">
          <span className="field-label">Background</span>
          <select className="select" value={backgroundPreset} onChange={(e) => onChange({ ...file, appearance: { ...file.appearance, backgroundPreset: e.target.value as BackgroundPreset } })}>
            {BACKGROUND_PRESETS.map((p) => <option key={p} value={p}>{PRESET_LABELS[p]}</option>)}
          </select>
        </label>
      </section>
    </>
  );
}

/** The export-readiness block: either a calm confirmation or the first few messages. */
export function ReadyBlock({ errors }: { errors: string[] }) {
  return (
    <section className="aside-block card" aria-live="polite">
      <h2 className="aside-title">Ready to export</h2>
      {errors.length === 0 ? (
        <div className="notice notice-ok">
          <CircleCheck size={18} strokeWidth={1.5} />
          <p>Everything required is filled in</p>
        </div>
      ) : (
        <div className="notice notice-error">
          <CircleAlert size={18} strokeWidth={1.5} />
          <div>
            <p className="notice-title">{errors.length} {errors.length === 1 ? "thing" : "things"} to fix</p>
            <ul className="error-list">
              {errors.slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}
              {errors.length > 5 && <li>And {errors.length - 5} more</li>}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
