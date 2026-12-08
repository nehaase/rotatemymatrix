# Rotationsmatrizen verstehen

Interaktives Lernwerkzeug im Browser, das Rotationsmatrizen und Koordinatensystemtransformationen im 3D-Raum veranschaulicht. Winkel einstellen, Matrix ablesen, Rotation im 3D-Bild verfolgen.

## Starten

- **Online:** Ist GitHub Pages aktiviert, läuft die Seite unter `https://nehaase.github.io/rotatemymatrix/`.
- **Offline als eine Datei:** `npm run build` erzeugt `dist/offline/index.html`. Diese Datei enthält alles (auch three.js) und lässt sich per Doppelklick öffnen und weitergeben. Nur die Schriften kommen weiter aus dem Netz; ohne Verbindung wird eine Systemschrift verwendet. Auf GitHub liegt die Datei nach jedem Lauf als Artefakt `rotatemymatrix-offline` beim Workflow „Tests“, auf Pages unter `…/rotatemymatrix/offline/`.

## Funktionen

**Grundlagen**
- Zweisprachig (Deutsch/Englisch) mit Umschalter im Kopf; Wahl wird im Link und im Browser gespeichert, beim ersten Besuch gilt die Browsersprache
- Drei Winkel per Regler und Zahlenfeld, Grad oder Radiant
- Acht Euler-Drehreihenfolgen (XYZ, ZYX, ZYZ u. a.)
- Umschalter extrinsisch/intrinsisch und aktiv/passiv
- Live-Anzeige der Einzelmatrizen und der Gesamtmatrix, Spalten farbig als Achsen des gedrehten Systems
- Koordinatentransformation eines frei wählbaren Punktes p mit ausgeschriebener Rechnung
- Prüfung der Eigenschaften RᵀR = I, det R = +1 und R⁻¹ = Rᵀ sowie eingebaute Selbsttests
- Quaternion und Achse-Winkel-Darstellung
- 3D-Ansicht mit Koordinatensystemen, Beispielobjekt, Zwischenstellungen, Drehachse mit Bogen und animierter Drehung
- Presets und Button zum Umkehren der Reihenfolge (zeigt R₁·R₂ ≠ R₂·R₁)

**Erweiterungen**
- **Rückrechnung Matrix → Winkel** für alle Drehfolgen, extrinsisch und intrinsisch, inklusive beider Lösungen und Behandlung des Gimbal Locks
- **Matrix selbst eingeben** mit Prüfung auf gültige Rotation (Orthogonalität, Determinante, Spiegelung), Orthonormalisierung und Übernahme als Winkel
- **Kette A→B→C** mit zweitem System C relativ zu B, R_AC = R_AB · R_BC und schrittweiser Punktumrechnung
- **Kardanringe** als 3D-Darstellung der Drehfolge, Gimbal Lock ist sichtbar, wenn zwei Ringe in einer Ebene liegen
- **Geführte Lektionen** (acht Stück): Eine Achse, Matrix lesen, Nichtkommutativität, Aktiv und passiv, Intrinsisch und extrinsisch, Punkt umrechnen, Gimbal Lock, Kette A→B→C. Jeder Schritt prüft sein Ziel automatisch und gibt Rückmeldung; Tipp und „Lösung zeigen“ helfen weiter.
- **Lageaufgaben** („Bringe das Objekt in diese Lage“): Die Ziellage erscheint halbtransparent, geprüft wird der Drehwinkel zwischen Ist- und Ziellage (Toleranz einstellbar, Standard 3°), nicht die Gleichheit der Winkel. Jede Winkelkombination, die dieselbe Lage ergibt, zählt.
- **Lernfortschritt** pro Lektion im Browser gespeichert, mit Übersicht der erledigten Lektionen
- **Üben** mit Zufallsaufgaben: Lage erreichen, Matrix erzeugen, Punkt umrechnen, Matrix erkennen (oder gemischt), in drei Stufen (eine Achse; zwei Achsen mit 90°-Schritten; beliebige Winkel). Jede Aufgabe hat eine Nummer (Seed) und steht im Link (`q=Typ,Stufe,Seed`), lässt sich also genau wiederholen. Anzeige von Versuchen, Fehlern, Zeit und Serie; drei gestufte Tipps; nach dem Lösen eine Musterlösung mit Rechenweg. Geprüft wird über die Matrix: Jede Reihenfolge und jeder Winkelsatz mit derselben Matrix zählt.
- **Export** der Matrix als NumPy, MATLAB, LaTeX oder Text und **Link** zur aktuellen Einstellung

## Konventionen

- Rechtssystem, z-Achse zeigt nach oben, Drehsinn nach der Rechte-Hand-Regel
- Spaltenvektoren: p′ = R · p. Die Spalten von R sind die Achsen x′, y′, z′ des gedrehten Systems B in Koordinaten von A
- Extrinsisch: R = R₃ · R₂ · R₁, intrinsisch: R = R₁ · R₂ · R₃
- Aktiv: p_A = R · p_B, passiv: p_B = Rᵀ · p_A
- Kette: R_AC = R_AB · R_BC, die Winkel φ₁..₃ von C sind relativ zu B gemessen

## Entwicklung

Voraussetzung: Node.js ab 22.12 und npm.

```sh
npm install        # Abhängigkeiten installieren
npm run dev        # Entwicklungsserver mit Live-Reload (http://localhost:5173)
npm test           # alle Tests einmal ausführen (Vitest)
npm run test:watch # Tests bei jeder Änderung neu ausführen
npm run build      # dist/ (für GitHub Pages) und dist/offline/index.html (Einzeldatei)
npm run preview    # den Build lokal ansehen
```

### Aufbau

```
index.html          Markup der Seite (Einstiegspunkt für Vite)
src/main.js         Start: Styles laden, App initialisieren
src/styles.css      Gestaltung
src/math/           reine Mathematik, ohne DOM und ohne three.js
  matrix.js           3×3-Grundoperationen (mul, tr, det, inv, …)
  rotation.js         Elementardrehungen, compose, Quaternion, Rodrigues, Orthonormalisierung
  euler.js            Drehfolgen, Rückrechnung Matrix → Winkel, Gimbal Lock
  gimbal.js           Achsen und Stellungen der Kardanringe, Beweglichkeit
  compare.js          Drehwinkel zwischen zwei Lagen, Punkt- und Vektorvergleich
  frames.js           Einstellungen -> alle Matrizen und Punktkoordinaten
  random.js           Zufall mit Seed (reproduzierbar)
  quiz.js             Übungsaufgaben erzeugen und prüfen
  selftest.js         Selbsttest, der im Panel angezeigt wird
src/render/scene.js three.js-Szene: zeichnet nur, setzt die Matrizen aus src/math direkt
src/ui/             Panel und Steuerung (Zustand, Anzeige, Matrix-Editor, Export, Permalink, Übungsmodus)
src/lessons/        Lektionssystem (engine.js), Lektionen (catalog.js, gimbalLock.js), Fortschritt (progress.js)
src/i18n/           Zweisprachigkeit: de.json, en.json und t() zum Nachschlagen
test/               Vitest-Tests für src/math und den Permalink
```

### Texte und Übersetzungen

Kein sichtbarer Text steht im Code oder in `index.html`. Statische Elemente tragen `data-i18n="schluessel"` (Text), `data-i18n-html`, `data-i18n-title` oder `data-i18n-aria`; im JavaScript holt `t("bereich.schluessel", { platzhalter })` den Text. Neue Texte kommen immer in **beide** Dateien `src/i18n/de.json` und `src/i18n/en.json`. `test/i18n.test.js` prüft, dass beide Dateien dieselben Schlüssel, Platzhalter und HTML-Tags haben, dass jeder benutzte Schlüssel existiert und dass weder `index.html` noch der UI-Code Fließtext enthält.

Sprachwahl: Link-Parameter `l=de|en` vor gespeicherter Wahl (localStorage) vor Browsersprache; ist diese weder Deutsch noch Englisch, gilt Englisch.

Regeln: Die gesamte Matrizenrechnung liegt in `src/math` und hat Tests; three.js wird nur zum Zeichnen benutzt, nicht für Rotationsberechnungen. Das Format des Permalinks bleibt kompatibel, ältere Links müssen weiter funktionieren (siehe `test/permalink.test.js`).

### Lektionen schreiben

Eine Lektion ist ein Objekt in `src/lessons/catalog.js` mit `id`, `title`, `summary`, `setup` und `steps`. Ein Schritt hat `title` und `text`, optional `hint`, `setup` (Zustand beim Betreten), `acts` (Buttons) und ein Ziel: `target` (Ziellage als Matrix), `goal` (Funktion oder `"action"`) oder beides. Jede Aufgabe braucht eine `solution`; `test/lessons.test.js` spielt alle Lektionen durch und prüft, dass das Ziel beim Betreten offen ist und die Lösung es erfüllt. Der Aufbau ist in `src/lessons/engine.js` beschrieben.

### Continuous Integration

- `.github/workflows/test.yml`: bei jedem Push und Pull Request Tests und Build, die Einzeldatei wird als Artefakt hochgeladen.
- `.github/workflows/deploy.yml`: bei Push auf `main` Tests, Build und Deploy auf GitHub Pages. Dafür muss unter *Settings → Pages* als Quelle „GitHub Actions“ eingestellt sein.

## Technik

Vite mit ES-Modulen, [three.js](https://threejs.org/) r128 (npm-Paket `three@0.128.0`) für die 3D-Darstellung, Vitest für Tests, `vite-plugin-singlefile` für die Offline-Datei. Die gesamte Matrizenrechnung steht im eigenen Code und nutzt keine Rotationsfunktionen der Bibliothek. Die Rückrechnung wird für alle zwölf Drehfolgen mit 10.000 Zufallsfällen gegen die Vorwärtsrechnung geprüft.
