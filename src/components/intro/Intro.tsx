import { Monitor, Smartphone } from "lucide-react";
import type { Device } from "../../app/storage";
import "./intro.css";

/** Asked once at first launch. The answer picks the initial layout and can be changed in Settings. */
export function DevicePrompt({ onChoose }: { onChoose: (d: Device) => void }) {
  return (
    <div className="device-prompt" role="dialog" aria-modal="true" aria-labelledby="device-title">
      <div className="card device-card">
        <h2 id="device-title" className="dialog-title">
          Which device are you on?
        </h2>
        <p className="meta">Zuno adapts its layout to fit. You can change this later in Settings.</p>
        <div className="device-options">
          <button type="button" className="btn btn-secondary" data-autofocus ref={(el) => el?.focus()} onClick={() => onChoose("desktop")}>
            <Monitor size={20} strokeWidth={1.5} />
            Desktop or laptop
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onChoose("mobile")}>
            <Smartphone size={20} strokeWidth={1.5} />
            Phone or tablet
          </button>
        </div>
      </div>
    </div>
  );
}
