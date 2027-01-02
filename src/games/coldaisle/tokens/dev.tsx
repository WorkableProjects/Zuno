/** Standalone dev page for Cold Aisle inline capability tokens. Not linked anywhere. */
import "@fontsource-variable/figtree";
import "@fontsource-variable/saira/wdth.css";
import "./tokens.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { DEMO_STEPS } from "./demos";
import { TOKEN_ORDER } from "./ids";
import { TOKENS } from "./registry";
import { TokenText } from "./TokenText";

const SIZES = [14, 18, 24, 48];
const SEED = 4219;

function Surface({ tone, step }: { tone: "paper" | "ink"; step: number }) {
  return (
    <section className={`ca-tok-surface ca-tok-surface-${tone}`}>
      <h2>On {tone}</h2>
      {TOKEN_ORDER.map((id) => {
        const { label, Icon, Demo } = TOKENS[id];
        return (
          <div className="ca-tok-row" key={id}>
            <span className="ca-tok-id">:{id}:<br />{label}</span>
            <span className="ca-tok-sizes">
              {SIZES.map((size) => (
                <span className="ca-tok-size-cell" key={size}>
                  <Icon size={size} />
                  <span>{size}</span>
                </span>
              ))}
            </span>
            <span className="ca-tok-demo-cell">
              <Demo seed={SEED + TOKEN_ORDER.indexOf(id) * 17} step={step} size={152} />
            </span>
          </div>
        );
      })}
    </section>
  );
}

function DevPage() {
  const [step, setStep] = useState(DEMO_STEPS);
  return (
    <main className="ca-tok-page">
      <header className="ca-tok-head">
        <h1>Cold Aisle capability tokens</h1>
        <p>25 icons on a 24 grid, 2 px stroke, square caps</p>
      </header>
      <div className="ca-tok-controls">
        <label>
          Demo step
          <input
            type="range"
            min={0}
            max={DEMO_STEPS}
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
          />
          <strong>{step}/{DEMO_STEPS}</strong>
        </label>
        <span>Hover, focus or press an icon below for its live plate.</span>
      </div>
      <div className="ca-tok-sample">
        <TokenText
          text="Fit :tools: parts, wire :power: and :heat:, then run :reason: with :gpu: and :memory:. Ask :agent: to draw with :imageGen:, speak with :speech: and film with :video:."
        />
      </div>
      <div className="ca-tok-surfaces">
        <Surface tone="paper" step={step} />
        <Surface tone="ink" step={step} />
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<DevPage />);
