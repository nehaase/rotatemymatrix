/* Reiter im Panel: Drehen · Werkzeuge · Lernen · Info.
   - ARIA-Tabs: Pfeiltasten links/rechts, Pos1/Ende; nur der gewählte Reiter ist per Tab-Taste erreichbar.
   - Die Wahl wird in localStorage gemerkt (mit try/catch).
   - Läuft eine Lektion oder Übungsaufgabe, wandert ihr Bereich in den Reiter „Drehen“ (#learnSlot, zwischen
     Winkeln und Matrizen), damit Aufgabe, Regler und Matrix zusammen sichtbar sind. Die Lektionstexte sprechen
     von „Matrix unten“ und „Einstellungen oben“; genau das gilt an dieser Stelle. */
import { prefersReducedMotion } from "./motion.js";
import { $ } from "./state.js";

export const TABS = ["rotate", "tools", "learn", "info"];
const STORE = "rmm-tab";
const load = () => { try { const v = localStorage.getItem(STORE); return TABS.includes(v) ? v : null; } catch (e) { return null; } };
const save = v => { try { localStorage.setItem(STORE, v); } catch (e) { /* ohne Speicher: nur für diese Sitzung */ } };

export function createTabs({ lessonActive, quizActive }) {
  let current = load() || "rotate";
  const buttons = () => [...document.querySelectorAll("#tabs [role=tab]")];

  function show(name, { focus = false, persist = true } = {}) {
    if (!TABS.includes(name)) return;
    current = name;
    buttons().forEach(b => {
      const on = b.dataset.tab === name;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      $(`#pane-${b.dataset.tab}`).hidden = !on;
      if (on && focus) b.focus();
    });
    if (persist) save(name);
    // Ist man weit unten, an den Anfang des neuen Reiters springen (die Reiterleiste klebt oben)
    const bar = $("#tabs");
    if (bar.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar).top || 0) + 1) {
      $(`#pane-${name}`).scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  }

  function onKey(e) {
    const bs = buttons(), i = bs.indexOf(e.target); if (i < 0) return;
    const j = e.key === "ArrowRight" ? (i + 1) % bs.length : e.key === "ArrowLeft" ? (i - 1 + bs.length) % bs.length
      : e.key === "Home" ? 0 : e.key === "End" ? bs.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault(); show(bs[j].dataset.tab, { focus: true });
  }

  /** Lektion/Übung je nach Zustand in „Drehen“ oder „Lernen“ einhängen. Fokus bleibt erhalten. */
  function placeLearn() {
    for (const [sec, active] of [[$("#lessonSec"), lessonActive()], [$("#quizSec"), quizActive()]]) {
      const target = active ? $("#learnSlot") : $("#learnHome");
      if (sec.parentElement === target) continue;
      const had = sec.contains(document.activeElement) ? document.activeElement : null;
      if (sec === $("#lessonSec")) target.prepend(sec); else target.append(sec);
      if (active) {
        // Gerade gestartet: zur Aufgabe springen
        if (current !== "rotate") show("rotate", { persist: false });
        sec.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      } else if (had && current === "rotate") {
        // Aus der Karte heraus beendet: zurück zur Übersicht
        show("learn", { persist: false });
      }
      if (had && had.isConnected) had.focus({ preventScroll: true });
      else if (had) sec.querySelector(".ltitle, .lcount, button")?.focus({ preventScroll: true });
    }
  }

  function init() {
    $("#tabs").addEventListener("click", e => { const b = e.target.closest("[role=tab]"); if (b) show(b.dataset.tab); });
    $("#tabs").addEventListener("keydown", onKey);
    show(current, { persist: false });
    placeLearn();
  }

  return { init, show, placeLearn, current: () => current };
}
