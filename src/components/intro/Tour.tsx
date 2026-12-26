import { useEffect, useState } from "react";
import { Dialog } from "../ui/Dialog";
import { saveTourDone } from "../../app/storage";
import "./tour.css";

const STEPS = [
  { title: "Pick a game", text: "Every game is a tile along the top. Point at one to see and hear it, scroll down to read about it, and press Play." },
  { title: "Build your own", text: "The plus tile makes a quiz or a word game. The Library, at the end of the row, also keeps the files people share with you." },
  { title: "The control center", text: "Press V anywhere, even in a game, for the volume, Zuno Radio, the soundboard and the way home. On a phone, use the button in the corner." },
  { title: "Play together", text: "Host a lobby and share the code. Friends join from their own phones or laptops." },
] as const;

/** Waits until the startup intro has finished, so the tour never sits underneath it. */
function useIntroGone(): boolean {
  const check = () => !document.documentElement.classList.contains("intro-playing");
  const [gone, setGone] = useState(check);
  useEffect(() => {
    const obs = new MutationObserver(() => setGone(check()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return gone;
}

/** The first-run tour. An accessible dialog: focus trap and Escape come from Dialog. */
export function Tour({ onClose }: { onClose: () => void }) {
  const ready = useIntroGone();
  const [step, setStep] = useState(0);
  if (!ready) return null;
  const last = step === STEPS.length - 1;
  const s = STEPS[step];
  const finish = () => {
    saveTourDone();
    onClose();
  };
  return (
    <Dialog title="Welcome to Zuno" onClose={finish}>
      {(close) => (
        <div className="tour">
          <p className="tour-count meta" aria-live="polite">
            Step {step + 1} of {STEPS.length}
          </p>
          <h2 className="tour-title">{s.title}</h2>
          <p className="tour-text">{s.text}</p>
          <div className="tour-actions">
            <button type="button" className="btn btn-quiet" data-sfx="page" onClick={() => setStep(step - 1)} disabled={step === 0}>
              Back
            </button>
            {last ? (
              <button type="button" className="btn" data-autofocus onClick={close}>
                Done
              </button>
            ) : (
              <button type="button" className="btn" data-sfx="page" data-autofocus onClick={() => setStep(step + 1)}>
                Next
              </button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
