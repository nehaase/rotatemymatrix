import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/* Zwei Builds:
   - normal (`vite build`): dist/ für GitHub Pages, relative Pfade (base "./"), läuft in jedem Unterordner.
   - single (`vite build --mode single`): dist/offline/index.html, alles inline in einer Datei,
     damit das Tool weiter als eine Datei offline weitergegeben werden kann. */
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    plugins: single ? [viteSingleFile()] : [],
    build: single
      ? { outDir: "dist/offline", emptyOutDir: false, chunkSizeWarningLimit: 2000 }
      : { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 1000 },
    test: {
      include: ["test/**/*.test.js"],
      environment: "node"
    }
  };
});
