import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/* Zwei Builds:
   - normal (`vite build`): dist/ für GitHub Pages, relative Pfade (base "./"), läuft in jedem Unterordner.
   - single (`vite build --mode single`): dist/offline/index.html, alles inline in einer Datei,
     damit das Tool weiter als eine Datei offline weitergegeben werden kann. */
/* KaTeX listet je Schrift woff2, woff und ttf. Alle heutigen Browser laden woff2; die anderen beiden würden
   die Offline-Datei nur aufblähen (sie werden dort eingebettet). Daher werden sie aus dem KaTeX-CSS entfernt. */
const katexWoff2Only = {
  name: "katex-woff2-only",
  enforce: "pre",
  transform(code, id) {
    if (!/katex[\\/]dist[\\/]katex(\.min)?\.css/.test(id)) return null;
    return code.replace(/,url\([^)]+\.woff\) format\("woff"\)/g, "").replace(/,url\([^)]+\.ttf\) format\("truetype"\)/g, "");
  }
};

export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    plugins: single ? [katexWoff2Only, viteSingleFile()] : [katexWoff2Only],
    build: single
      ? { outDir: "dist/offline", emptyOutDir: false, chunkSizeWarningLimit: 2000 }
      : { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 1000 },
    test: {
      include: ["test/**/*.test.js"],
      environment: "node"
    }
  };
});
