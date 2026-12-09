import "katex/dist/katex.min.css";
import "./styles.css";
import { init } from "./ui/app.js";

// Zeigt dem Hinweis in index.html (#noApp), dass das Modul geladen wurde.
document.documentElement.setAttribute("data-app", "");
init();
