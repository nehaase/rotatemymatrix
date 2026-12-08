/* Zweisprachigkeit: alle Texte liegen in de.json und en.json.
   t("bereich.schluessel", {platzhalter}) liefert den Text der aktuellen Sprache.
   Texte dürfen HTML enthalten (<sub>, <b>), Platzhalter haben die Form {name}. */
import de from "./de.json";
import en from "./en.json";

export const DICTS = { de, en };
export const LANGS = ["de", "en"];
export const DEFAULT_LANG = "en"; // wenn die Browsersprache weder Deutsch noch Englisch ist
const STORE_KEY = "rotatemymatrix.lang";

let cur = "de";

export const lookup = (dict, key) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), dict);
export const format = (str, params) => str.replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? String(params[k]) : m));

export function t(key, params) {
  let s = lookup(DICTS[cur], key);
  if (typeof s !== "string") s = lookup(DICTS.de, key);
  if (typeof s !== "string") return key;
  return format(s, params);
}

export const getLang = () => cur;
export function setLang(l) { if (LANGS.includes(l)) cur = l; return cur; }

/** Erste unterstützte Sprache aus der Browserliste (z. B. navigator.languages), sonst DEFAULT_LANG. */
export function detectLang(list) {
  for (const x of list || []) {
    const p = String(x).toLowerCase().slice(0, 2);
    if (LANGS.includes(p)) return p;
  }
  return DEFAULT_LANG;
}

/** Reihenfolge: Link > localStorage > Browsersprache. */
export const resolveLang = (fromLink, stored, browserList) =>
  (LANGS.includes(fromLink) && fromLink) || (LANGS.includes(stored) && stored) || detectLang(browserList);

export function loadStoredLang() {
  try { const v = localStorage.getItem(STORE_KEY); return LANGS.includes(v) ? v : null; } catch (e) { return null; }
}
export function storeLang(l) {
  try { localStorage.setItem(STORE_KEY, l); } catch (e) { /* z. B. privater Modus: Wahl gilt nur für diese Sitzung */ }
}

/** Füllt statische Elemente: data-i18n (Text), data-i18n-html (HTML), data-i18n-title, data-i18n-aria. */
export function applyStatic(root) {
  root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll("[data-i18n-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
}
