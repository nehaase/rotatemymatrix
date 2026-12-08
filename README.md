# Rotationsmatrizen verstehen

Interaktives Lernwerkzeug im Browser, das Rotationsmatrizen und Koordinatensystemtransformationen im 3D-Raum veranschaulicht. Winkel einstellen, Matrix ablesen, Rotation im 3D-Bild verfolgen.

Eine einzelne HTML-Datei, kein Build-Schritt, keine Installation.

## Starten

`index.html` im Browser öffnen (Doppelklick genügt). Für three.js und die Schriften wird eine Internetverbindung benötigt (CDN).

Ist GitHub Pages aktiviert, läuft die Seite unter `https://nehaase.github.io/rotatemymatrix/`.

## Funktionen

**Grundlagen**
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
- **Export** der Matrix als NumPy, MATLAB, LaTeX oder Text und **Link** zur aktuellen Einstellung

## Konventionen

- Rechtssystem, z-Achse zeigt nach oben, Drehsinn nach der Rechte-Hand-Regel
- Spaltenvektoren: p′ = R · p. Die Spalten von R sind die Achsen x′, y′, z′ des gedrehten Systems B in Koordinaten von A
- Extrinsisch: R = R₃ · R₂ · R₁, intrinsisch: R = R₁ · R₂ · R₃
- Aktiv: p_A = R · p_B, passiv: p_B = Rᵀ · p_A
- Kette: R_AC = R_AB · R_BC, die Winkel φ₁..₃ von C sind relativ zu B gemessen

## Technik

HTML, CSS und JavaScript mit [three.js](https://threejs.org/) (r128, per CDN) für die 3D-Darstellung. Die gesamte Matrizenrechnung steht im eigenen Code und nutzt keine Rotationsfunktionen der Bibliothek. Die Rückrechnung wurde für alle zwölf Drehfolgen mit Zufallswinkeln gegen die Vorwärtsrechnung geprüft.
