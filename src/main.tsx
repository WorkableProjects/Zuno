import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/figtree";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/motion.css";
import "./styles/polish.css";
import "./styles/vice.css";
import "./styles/themes.css";
import "./styles/a11y.css";
import { App } from "./app/App";
import { applyA11y } from "./app/storage";
import { installAudioManager } from "./lib/audioManager";

applyA11y();
installAudioManager();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support. Only in a production build, and never on a local dev host.
if (import.meta.env.PROD && "serviceWorker" in navigator && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}
