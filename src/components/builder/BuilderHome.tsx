import { useState } from "react";
import { ArrowLeft, ClipboardList, FilePlus2, FileText, PencilRuler } from "lucide-react";
import { listEngines } from "../../games/registry";
import { useEscape } from "../navigation/spatialNav";
import { useAutoFocus } from "../ui/useAutoFocus";
import { hasDraft, startBlank, startFromSample } from "./startDraft";
import "./builder.css";

interface Props {
  /** The game to highlight, such as the one whose page opened the builder. */
  gameType: string;
  onBack: () => void;
  onEditor: (gameType: string) => void;
  onAiBuilder: (gameType: string) => void;
}

export function BuilderHome({ gameType, onBack, onEditor, onAiBuilder }: Props) {
  const engines = listEngines().filter((e) => e.hasBuilder);
  const root = useAutoFocus<HTMLElement>();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ gameType: string; text: string } | null>(null);
  useEscape(onBack);

  const sample = async (type: string) => {
    setBusy(type);
    setError(null);
    const problem = await startFromSample(type);
    setBusy(null);
    if (problem) setError({ gameType: type, text: problem });
    else onEditor(type);
  };

  return (
    <main className="screen" ref={root}>
      <header className="screen-bar" data-nav-row="0">
        <button type="button" className="icon-btn" aria-label="Back to dashboard" onClick={onBack}>
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <span className="screen-bar-title">Build</span>
      </header>
      <div className="builder-home">
        <h1 className="page-title">Build a game</h1>
        <p className="page-lede">Every route ends in the same .zuno.json file, ready to load and host.</p>
        <ul className="bh-list" aria-label="Games you can build">
          {engines.map((e, i) => {
            const draft = hasDraft(e.gameType);
            return (
              <li key={e.gameType} className={`bh-row card${e.gameType === gameType ? " is-current" : ""}`} data-nav-row={i + 1} data-game={e.gameType}>
                <div className="bh-info">
                  <h2 className="bh-title">{e.title}</h2>
                  <p className="meta">{e.aiGuide ? "Visual editor or AI guide" : "Visual editor"}</p>
                </div>
                <div className="bh-actions">
                  {draft && (
                    <button type="button" className="btn btn-primary bh-btn" data-autofocus={e.gameType === gameType ? "" : undefined} onClick={() => onEditor(e.gameType)}>
                      <PencilRuler size={18} strokeWidth={1.5} />
                      Continue draft
                    </button>
                  )}
                  <button
                    type="button"
                    className={`btn ${draft ? "btn-secondary" : "btn-primary"} bh-btn`}
                    data-autofocus={!draft && e.gameType === gameType ? "" : undefined}
                    onClick={() => {
                      startBlank(e.gameType);
                      onEditor(e.gameType);
                    }}
                  >
                    <FilePlus2 size={18} strokeWidth={1.5} />
                    Start blank
                  </button>
                  <button type="button" className="btn btn-secondary bh-btn" disabled={busy !== null} onClick={() => void sample(e.gameType)}>
                    <FileText size={18} strokeWidth={1.5} />
                    {busy === e.gameType ? "Loading sample" : "Start from sample"}
                  </button>
                  {e.aiGuide && (
                    <button type="button" className="btn btn-quiet bh-btn" onClick={() => onAiBuilder(e.gameType)}>
                      <ClipboardList size={18} strokeWidth={1.5} />
                      AI guide
                    </button>
                  )}
                </div>
                {draft && <p className="meta bh-note">Start blank and Start from sample replace your saved draft.</p>}
                {error?.gameType === e.gameType && (
                  <p className="bh-error" role="alert">
                    {error.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
