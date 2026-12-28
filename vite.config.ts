import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

// Relative base so the static build works from any path (e.g. GitHub Pages).
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    // The app shell is one bundle by design (every game opens instantly offline); vendor code is split out below.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      // The second page is the Gridiron GM physics proof. Nothing in the app links to it or loads its code.
      input: { index: "index.html", "gridiron-lab": "gridiron-lab.html" },
      output: {
        // Vendor code changes far less often than the app, so it gets its own long-lived, parallel-loaded files.
        codeSplitting: {
          groups: [
            { name: "firebase", test: /node_modules[\\/](@firebase|firebase)[\\/]/, priority: 20 },
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 15 },
            // Only 3D games need these, so they must never land in the shared vendor file.
            { name: "three", test: /node_modules[\\/]three[\\/]/, priority: 12 },
            { name: "jolt", test: /node_modules[\\/]jolt-physics[\\/]/, priority: 12 },
            { name: "jolt-simd", test: /src[\\/]vendor[\\/]jolt[\\/]/, priority: 12 },
            { name: "vendor", test: /node_modules[\\/]/, priority: 5 },
          ],
        },
      },
    },
  },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
