# Changelog

Wöchentliche Updates der Portfolio-Seite. Neueste Einträge oben.

## 2026-12-17 – Sprachwahl: Deutsch, Englisch, Französisch

**Was**
- Neuer Umschalter **DE · EN · FR** im Kopf aller Seiten, direkt neben dem Dark-Mode-Schalter. Die Wahl wird gespeichert und gilt auf allen Seiten. Ohne eigene Wahl ist die Seite immer deutsch
- Übersetzt wird die ganze Seite: statische Texte, Seitentitel, Meta-Beschreibung, Bildbeschreibungen (`alt`), `aria-label`, Platzhalter, die Projekte aus `projects.json`, die GitHub-Liste, die Security-Checks, alle Spieltexte und die Beschriftungen in Canvas und Chart.js
- Wörterbücher `data/i18n/en.json` und `data/i18n/fr.json` (je 375 Einträge)
- Auf schmalen Handys (unter 420 px) zeigt der Menü-Knopf nur noch das Symbol, damit alle drei runden Knöpfe in den Kopf passen. «Menü» bleibt für Screenreader lesbar
- Tippfehler im Code korrigiert: «Kein Projekt passt zu diesem Bereich» (vorher «diesen»)
- Version der Dateien auf `?v=20261217d` erhöht

**Wie es funktioniert (Konzepte für die Prüfung)**
- **Deutsch als Schlüssel:** Der deutsche Text im HTML ist gleichzeitig der Schlüssel im Wörterbuch, z. B. `"Projekte ansehen": "View projects"`. Das HTML bleibt dadurch lesbar und funktioniert auch ohne JavaScript (auf Deutsch)
- **Wörterbuch per `fetch()`:** Erst wenn jemand Englisch oder Französisch wählt, wird die JSON-Datei geladen. Ein Wechsel zurück braucht keine neue Anfrage
- **TreeWalker:** `document.createTreeWalker(…, NodeFilter.SHOW_TEXT)` geht alle Textknoten durch und ersetzt sie. Das Original merkt sich eine `WeakMap` (Textknoten → deutscher Text), damit man jederzeit zurück auf Deutsch kann. Eine WeakMap hält Elemente nicht künstlich im Speicher, wenn sie aus dem DOM verschwinden
- **MutationObserver:** Alles, was JavaScript später einfügt (Projektkarten, GitHub-Repos, Ergebnisse, Spielmeldungen), wird automatisch übersetzt. Die anderen Module mussten dafür nicht umgebaut werden
- **Platzhalter mit regulären Ausdrücken:** Texte mit Zahlen wie `"Gefunden in {n} Datenlecks."` werden zu einem RegExp. `{n}` passt nur auf Zahlen, andere Platzhalter auf beliebigen Text. Was im Platzhalter steht, wird selbst wieder übersetzt (z. B. «3 über Par» in «Bogey. Runde fertig: 27 Schläge, 3 über Par.»)
- **`t()` für Canvas und Chart.js:** Text, der gezeichnet und nicht ins DOM geschrieben wird, holt sich die Übersetzung über `t('Runde fertig')`. Das Event `languagechange` aktualisiert die Achsentitel der Diagramme
- **Kein Aufblitzen:** `theme-init.js` versteckt die Seite kurz (`.i18n-pending`), bis übersetzt ist; nach spätestens 1,5 Sekunden wird sie in jedem Fall angezeigt
- **Barrierefreiheit:** `<html lang>` wechselt mit (wichtig für Screenreader und Silbentrennung), die Sprachwahl ist ein echtes `<select>` mit Label
- **Französische Typografie:** geschützte Leerzeichen vor `: ? !` und in `« »`

**Test**
- Alle Texte auf Englisch und Französisch automatisch geprüft (Durchklicken inkl. Projekte, Security-Checks, Klavier, Speerwurf): 0 deutsche Texte übrig. Bewusst nicht übersetzt: Namen, Fachbegriffe (z. B. Figma, Vue 3) und die englischen Beschreibungen der Datenlecks aus der API
- Alle Textvorlagen mit Zahlen gezielt getestet (Golf-Ergebnisse, Wind, Klaviernoten, GitHub-Status)
- 360, 768, 1024, 1920 px × 5 Seiten × EN und FR: keine horizontale Scrollleiste, Kopf passt, keine Konsolenfehler
- axe-core (Start, Hobbys, Security auf EN und FR): 0 Verstösse
- Wechsel DE → EN → FR → DE stellt den deutschen Originaltext exakt wieder her

## 2026-12-17 – Security-Seite: Kapitel «Was jede Website über dich weiss»

**Was**
- Neues Kapitel 02 auf `security.html`. Auf Knopfdruck zeigt es, was eine Website ohne jede Eingabe über einen erfährt:
  - **Netzwerk** über die API ipwho.is: IP-Adresse, ungefährer Ort, Provider, Zeitzone der IP
  - **Gerät** direkt aus dem Browser: Browser, Betriebssystem, Sprachen, Zeitzone, Bildschirm, Fenster, Prozessorkerne, Arbeitsspeicher, Touchscreen, Farbschema, Verbindung
  - **Browser-Fingerabdruck:** SHA-256-Hash aus den stabilen Geräte-Merkmalen
  - Hinweis, wenn die Zeitzone der IP nicht zur Zeitzone des Geräts passt (typisch bei VPN oder Firmennetz)
- Version der Dateien auf `?v=20261217c` erhöht

**Konzepte für die Prüfung**
- **Browser-APIs:** `navigator` (userAgent, languages, hardwareConcurrency, deviceMemory, maxTouchPoints, connection), `screen`, `devicePixelRatio`, `Intl.DateTimeFormat().resolvedOptions().timeZone`, `matchMedia('(prefers-color-scheme: dark)')`. Nicht jeder Browser liefert alles; fehlende Werte zeigt die Seite als «Gibt dein Browser nicht preis»
- **Fingerprinting:** Viele harmlose Merkmale zusammen machen einen Browser fast eindeutig. Darum fliessen nur stabile Merkmale in den Hash ein (Fenstergrösse, Farbschema und Verbindung nicht, Liste `UNSTABLE`)
- **Privacy by Design:** Die IP-Abfrage startet erst auf Knopfdruck, nichts wird gespeichert (bewusst kein Cache)
- **Fehlerfall:** Ist der IP-Dienst blockiert (z. B. durch einen Werbeblocker), erscheinen die Geräte-Daten trotzdem

**Test**
- 360, 768, 1024, 1920 px, hell und dunkel: keine horizontale Scrollleiste, keine Konsolenfehler
- axe-core auf der Security-Seite mit Ergebnissen: 0 Verstösse

## 2026-12-17 – Passwort-Check wieder entfernt

**Was**
- Kapitel «Passwort-Check» von der Security-Seite entfernt (HTML, `password-check.js`, zugehöriges CSS und die Animation)
- Version der Dateien auf `?v=20261217b` erhöht

**Warum**
Auch wenn das Passwort dank k-Anonymität den Browser nie verlässt: Ein Passwort gibt man nicht auf einer fremden Seite ein, und eine Seite sollte niemanden dazu auffordern. Der E-Mail-Check bleibt.

## 2026-12-17 – Neue Seite «Security»: E-Mail-Check und Passwort-Check

**Was**
- Neue Seite `security.html`, in Navigation und Fusszeile aller Seiten verlinkt
- **E-Mail-Check:** zeigt, in welchen bekannten Datenlecks eine Adresse steckt. Zusammenfassung, Balkendiagramm «Lecks pro Jahr» (Chart.js) und Liste mit «Weitere anzeigen». Knopf mit Beispieladresse `test@example.com` zum Ausprobieren
- **Passwort-Check:** prüft ein Passwort gegen «Pwned Passwords» von Have I Been Pwned und zeigt die vier Schritte der k-Anonymität sichtbar an
- Version der Dateien auf `?v=20261217` erhöht

**Warum XposedOrNot statt Have I Been Pwned für die E-Mail?**
Die E-Mail-Suche von HIBP braucht einen kostenpflichtigen API-Key. Ein Key gehört nicht in ein öffentliches Repo und bräuchte ein eigenes Backend. XposedOrNot ist frei, braucht keinen Key und erlaubt CORS. Die Passwort-Suche von HIBP ist dagegen frei.

**Konzepte für die Prüfung**
- **k-Anonymität:** Im Browser wird der SHA-1-Hash berechnet, nur die ersten 5 Zeichen gehen an die API. Zurück kommen rund 2000 Hashes mit diesem Anfang, verglichen wird lokal. Der Dienst erfährt nie, welches Passwort geprüft wurde
- **Header `Add-Padding`:** Die Antwort wird mit Fülleinträgen (Anzahl 0) aufgefüllt, damit nicht einmal ihre Grösse etwas verrät. Diese Zeilen filtert `parseRange()` heraus. Ein eigener Header löst einen CORS-Preflight (OPTIONS) aus, HIBP erlaubt ihn
- **Web Crypto API:** `crypto.subtle.digest()` ist asynchron und funktioniert nur in einem sicheren Kontext (HTTPS oder localhost)
- **Cache mit Hash als Schlüssel:** Das Ergebnis des E-Mail-Checks wird eine Stunde im localStorage gehalten. Der Schlüssel ist der SHA-256-Hash der Adresse, die Adresse selbst wird nie gespeichert. Passwort-Ergebnisse werden bewusst gar nicht gespeichert
- **Pagination im Browser:** Die API liefert alle Lecks auf einmal (bei der Beispieladresse über 200). Angezeigt werden je 6, «Weitere anzeigen» hängt die nächsten an
- **Formularvalidierung:** `novalidate` schaltet die Browser-Meldungen ab, eigene Meldungen mit `aria-invalid` und `aria-describedby`; Status über `aria-live`
- **Rate Limit:** HTTP 429 bekommt eine eigene, verständliche Meldung

**Test**
- 360, 768, 1024, 1920 px, hell und dunkel: keine horizontale Scrollleiste, keine Konsolenfehler, auch auf den anderen vier Seiten (neuer Nav-Punkt)
- axe-core auf der Security-Seite mit Ergebnissen: 0 Verstösse
- Beispieladresse: 218 Lecks, Pagination 6 → 12; Passwort «password»: über 52 Mio. Treffer

## 2026-12-16 – ChargeFit: 1. Platz von 14 Gruppen

**Was**
- Neues optionales Feld `award` in `projects.json`. Bei ChargeFit steht jetzt unter dem Titel eine Auszeichnung: «1. Platz von 14 Gruppen im Modul» mit kleinem Pokal-Icon
- Die Pille ist in Textfarbe (Espresso auf Creme, im Dark Mode umgekehrt) und hebt sich so vom babyblauen Rollen-Badge bei SkillSwap ab
- Die Suche findet die Auszeichnung auch (z. B. «Platz» oder «14 Gruppen»)
- Version der Dateien auf `?v=20261216` erhöht (Cache-Busting)

**Konzepte für die Prüfung**
- **Optionales Datenfeld:** Das Rendering prüft `if (project.award)`. Projekte ohne Auszeichnung bleiben unverändert, es braucht keinen Sonderfall im HTML
- **`createElementNS`:** SVG-Elemente gehören zu einem eigenen XML-Namespace. Mit `createElement('svg')` entsteht ein unbekanntes HTML-Element, das nichts zeichnet
- **Dekoratives Icon:** `aria-hidden="true"`, weil der Text «1. Platz» schon alles sagt

## 2026-12-14 – Fusszeile: Name verlinkt auf Start, kürzerer Hinweis

**Was**
- «Dario Martig» in der Fusszeile führt jetzt auf die Startseite (auf allen vier Seiten)
- Satz «Von Hand gebaut mit HTML, CSS und JavaScript, gehostet auf GitHub Pages.» entfernt; es bleibt «© 2026 Dario Martig.»
- Version der Dateien auf `?v=20261214d` erhöht (Cache-Busting)

## 2026-12-14 – Golf-Scorekarte: doppelte Markierung für Eagle und Doppel-Bogey

**Was**
- Wie auf einer echten Scorekarte: Birdie = ein Kreis, Eagle oder besser = zwei Kreise, Bogey = ein Quadrat, Doppel-Bogey oder schlechter = zwei Quadrate
- Version der Dateien auf `?v=20261214c` erhöht (Cache-Busting)

**Konzepte für die Prüfung**
- **Zwei Pseudo-Elemente:** `::after` zeichnet die innere, `::before` die äussere Form. Beide sind absolut positioniert und mit `translate(-50%, -50%)` in der Zelle zentriert
- **Modifier-Klasse (BEM):** `scorecard__under--double` ergänzt `scorecard__under`, statt sie zu ersetzen

## 2026-12-14 – Wind-Kompass auf dem Laptop wie auf dem Handy

**Was**
- Ab 900 px stand der Wind-Kompass bisher in der linken Spalte neben dem Button und war eng. Jetzt geht er wie auf dem Handy über die ganze Breite direkt unter dem Spielfeld
- Version der Dateien auf `?v=20261214b` erhöht (Cache-Busting)

**Konzept für die Prüfung**
- **`grid-column: 1 / -1`:** Das Element spannt von der ersten bis zur letzten Grid-Linie, also über alle Spalten

## 2026-12-14 – Fix: Golfplatz blieb leer (Browser-Cache)

**Was**
- Nach dem letzten Update blieb der Golfplatz bei manchen leer. Ursache: GitHub Pages lässt Dateien 10 Minuten im Browser-Cache. Beim Neuladen kam die neue `hobbys.html` (ohne Button «Nächstes Loch»), aber noch das alte `golf.js`. Das alte Skript suchte den Button, bekam `null` und brach mit einem Fehler ab, bevor es zeichnete
- Alle eigenen CSS- und JS-Dateien haben jetzt eine Versionsnummer (`?v=20261214`). Neue Nummer = neue URL = der Browser lädt sicher die neue Datei
- `main.js` startet jedes Feature über `safeInit()`: Fehler in einem Modul werden abgefangen und geloggt, die anderen Features laufen weiter

**Konzepte für die Prüfung**
- **Cache-Busting:** Der Browser speichert Dateien pro URL. Ein Query-Parameter wie `?v=…` ändert die URL, nicht die Datei
- **`Cache-Control: max-age=600`:** GitHub Pages erlaubt 10 Minuten Zwischenspeichern; in dieser Zeit fragt der Browser nicht nach
- **Fehler isolieren:** `try/catch` um jeden Start, bei async-Funktionen zusätzlich `.catch()` am Promise

## 2026-12-14 – Golf: nach dem Einlochen automatisch weiter

**Was**
- Nach dem Einlochen erscheint im Platz gross das Ergebnis, z. B. «2 / 3» mit «Birdie!», und nach 2,4 Sekunden startet automatisch das nächste Loch. Der Button «Nächstes Loch» fällt weg
- Nach dem letzten Loch bleibt das Ergebnis stehen («Runde fertig»), darunter die Gesamtwertung

**Konzepte für die Prüfung**
- **`setTimeout` / `clearTimeout`:** Der Wechsel wird zeitverzögert geplant. Startet man die Runde in dieser Zeit neu, löscht `loadHole()` den geplanten Wechsel, sonst würde ein Loch übersprungen
- **Zustand statt DOM:** Das Ergebnis liegt in `state.result`; `draw()` zeichnet es, solange die Phase `holed` ist
- **Overlay in Bildschirm-Pixeln:** wie die Kraftanzeige mit `setTransform(dpr, 0, 0, dpr, 0, 0)`, damit die Schrift auch im Hochformat waagrecht steht

## 2026-12-14 – Golf: Schlag startet nicht mehr perfekt eingestellt

**Was**
- Vor jedem Schlag zeigte die Ziellinie bisher genau aufs Loch, mit genau passender Stärke. Man musste nie selbst zielen
- Neu startet die Richtung zufällig 10° bis 26° links oder rechts daneben, die Stärke zufällig zu kurz (50–80 %) oder zu lang (120–145 %). Der Schläger wird weiterhin vorgeschlagen

**Konzepte für die Prüfung**
- **Zufall in einem Bereich:** `min + Math.random() * (max − min)`; das Vorzeichen per `Math.random() < 0.5 ? −1 : 1`
- **Winkel in Radiant:** 0,17 rad ≈ 10°, 0,45 rad ≈ 26° (Grad = rad · 180 / π)
- **Lücke um den Idealwert:** Die Stärke wird nie zufällig «fast richtig», weil der Bereich 80–120 % ausgespart ist

## 2026-12-14 – Mobile: Projekt-Reihenfolge, Wind-Kompass, Golf im Hochformat

**Was**
- Projekte: Auf dem Handy steht jetzt zuerst der Text, dann das Bild (SkillSwap direkt nach dem ChargeFit-Prototyp, PlantBuddy Text vor Mockup). Auf breiten Screens wechseln sich Bild links/rechts weiterhin ab
- Speerwurf: Die Wind-Anzeige liegt nicht mehr über dem Spielfeld, sondern darunter als Kompass. Norden oben ist die Wurfrichtung (wie im Stadion Lachen in Thun), der Pfeil zeigt, wohin der Wind bläst. Dazu Windstärke, Herkunft in Grad und Worten, Rücken-/Gegenwind und Seitenwind
- Golf auf dem Handy: Platz im Hochformat (Welt um 90° gedreht), dadurch fast doppelt so gross. Tippen setzt nur das Ziel, mit ↺ ↻ − + fein einstellen, dann «Schlagen». Senkrechtes Wischen scrollt die Seite weiter. Mit der Maus bleibt «klicken = schlagen»

**Konzepte für die Prüfung**
- **DOM-Reihenfolge = Lesereihenfolge:** Text steht im HTML vor dem Bild, das ist für Screenreader und Handy richtig. Auf dem Desktop holt `order: -1` das Bild bei jedem zweiten Projekt nach links
- **Windrichtung:** Messwert = woher der Wind kommt. Pfeil = wohin er bläst = Richtung + 180°. Anteil in Wurfrichtung `−v · cos(θ)`, Seitenwind `−v · sin(θ)`
- **SVG drehen ohne Inline-CSS:** `setAttribute('transform', 'rotate(Winkel 50 50)')` dreht um die Mitte der viewBox
- **Koordinaten-Transformation:** `setTransform(0, −k, k, 0, 0, 800·k)` dreht die Spielwelt um 90°. Für Zeiger wird umgekehrt gerechnet: `x = 800 − y_screen / k`, `y = x_screen / k`. Die Physik merkt davon nichts
- **CSS entscheidet, JS folgt:** Ist die Canvas höher als breit (Media Query), zeichnet `golf.js` gedreht
- **`pointerType`:** Maus und Finger bekommen unterschiedliches Verhalten; `touch-action: pan-y` lässt senkrechtes Scrollen zu

## 2026-12-12 – Hobbys als Geschichte in drei Kapiteln, neu mit Golf

**Was**
- Hobby-Seite neu aufgebaut als Geschichte: 01 Leichtathletik, 02 Klavier, 03 Golf. Oben ein Inhaltsverzeichnis, jedes Kapitel mit grosser Nummer, eigenem Text von Dario und darunter dem passenden Spiel
- Neues Spiel: Golf über sechs Löcher (Par 23) von oben, mit Abschlag, Fairway, Rough, Bunkern, Wasser, Bäumen und geneigten Greens. Sechs Schläger von Driver bis Putter mit Vorschlag passend zur Distanz, Flugkurve mit Höhe und Ausrollen je nach Boden, Streuung je nach Lage, Strafschläge bei Wasser und Out of Bounds. Scorekarte als Tabelle, beste Runde in localStorage. Steuerung per Tippen/Ziehen aufs Ziel oder per Tastatur
- Fix: Buttons mit `hidden`-Attribut wurden wegen `display: inline-flex` trotzdem angezeigt

**Konzepte für die Prüfung**
- **Boden bestimmen mit Geometrie:** Punkt in Ellipse (Bunker, Wasser), Abstand zu einer Strecke (Fairway als «Kapsel»), Abstand zum Kreismittelpunkt (Green). Die Reihenfolge der Prüfungen ist die Priorität
- **Flugkurve:** Position linear vom Start zum Ziel, Höhe als Parabel `4 · h · t · (1 − t)`; Schatten am Boden, Ball darüber gezeichnet
- **Rollen mit Vektoren:** Geschwindigkeit als (vx, vy); Reibung bremst entgegen der Bewegung, das Gefälle des Greens beschleunigt seitlich
- **Zufall für Realismus:** Streuung von Richtung und Weite, grösser aus Rough und Bunker
- **Mehrere kleine Physik-Schritte pro Bild:** verhindert, dass ein schneller Ball übers Loch oder durch einen Baum «springt»
- **Feste Spielwelt, skaliert gezeichnet:** Die Physik rechnet in 800 × 480 Einheiten, `setTransform` skaliert auf die echte Canvas-Grösse. Zeiger-Koordinaten werden zurückgerechnet
- **Spezifität:** `[hidden]` und `.button` haben die gleiche Spezifität, darum gewinnt die spätere Regel. Lösung: `.button[hidden]`

## 2026-12-12 – Dark Mode, Open Graph, Accessibility-Pass

**Was**
- Dark Mode mit Schalter oben rechts. Ohne eigene Wahl folgt die Seite der Systemeinstellung, die Wahl wird gespeichert und gilt auf allen Seiten. Diagramme passen ihre Farben beim Umschalten an
- Open-Graph- und Twitter-Tags, `canonical`-Link und ein eigenes Vorschaubild (`assets/img/og-image.jpg`, 1200 × 630) für LinkedIn, WhatsApp und Teams
- Accessibility-Pass mit axe-core (WCAG 2.1 AA und Best Practices) auf allen vier Seiten, hell und dunkel: 0 Verstösse. Behoben: zu wenig Kontrast der Navigation im Dark Mode, fehlender Absende-Button im Suchformular
- Design entschlackt: Punkte bei Name und Ort entfernt, Pfeile an Textlinks durch Unterstreichung ersetzt, «Aktuell»-Karte am Porträt entfernt, Skills als ruhige Zeilen statt Karten

**Konzepte für die Prüfung**
- **Design-Tokens mit Themes:** Dieselben CSS-Variablen bekommen unter `:root[data-theme="dark"]` andere Werte. Komponenten bleiben unverändert
- **Kein Aufblitzen beim Laden (FOUC):** `js/theme-init.js` läuft blockierend im `<head>` und setzt `data-theme`, bevor die Seite gezeichnet wird
- **`prefers-color-scheme` und `matchMedia`:** Systemeinstellung lesen und auf Änderungen reagieren
- **Custom Events:** `themechange` informiert andere Module (Chart.js) über den Wechsel, ohne dass sie sich kennen müssen
- **`aria-pressed`:** macht aus einem Button einen Umschalter, den Screenreader als «gedrückt / nicht gedrückt» vorlesen
- **Open Graph:** Metadaten, die soziale Netzwerke für die Linkvorschau lesen. Hier sind absolute URLs nötig, sonst findet der Crawler das Bild nicht

## 2026-12-12 – Feinschliff nach Rückmeldung

**Was**
- LinkedIn-Link im Kontaktbereich und im Footer
- Fallstudie Uber entfernt, jetzt drei Projekte: ChargeFit, SkillSwap, PlantBuddy
- Modulnamen: ChargeFit «Business Case Studies», SkillSwap «Software Engineering»
- SkillSwap mit echtem Screenshot der Webapp statt der Titelfolie
- Hobbys: keine Resultate mehr bei Speerwurf, Klavier «seit ich klein bin»
- Gedächtnisspiel nutzt jetzt auch die schwarzen Tasten

## 2026-12-11 – Neues Design «Editorial» und Aufteilung in vier Seiten

Auf Rückmeldung von Dario: Das Stadion-Design (Gelb/Blau) ist ersetzt, nicht mehr alles dreht sich um Speerwurf.

**Was**
- Neue Palette: Creme als Fläche, Espresso-Braun für Text, Taupe für Linien, Babyblau als sparsamer Akzent. Schriften: Bodoni Moda (Titel) und Manrope (Text)
- Vier Seiten statt einer langen: Start (`index.html`), Mein Weg (`weg.html`), Projekte (`projekte.html`), Hobbys (`hobbys.html`). Navigation markiert die aktuelle Seite mit `aria-current="page"`
- Start: Porträt in einem Bogen, Kurzprofil, Teaser zu den drei Bereichen, Skills, GitHub-Repos, Kontakt
- Mein Weg: Kurz-Lebenslauf als Zeitstrahl (Lehre, BMS, Tofwerk, RS, Studium, heutige Stelle), die Linie wächst beim Scrollen mit
- Projekte: ChargeFit neu mit dem klickbaren Figma-Handy-Prototyp (Startscreen, Ablauf durchklickbar, im Handy-Rahmen); IT-Support-Prozess, Me and My Planet und «Diese Seite» entfernt. Echte Bilder: App-Screens aus Figma (ChargeFit), aus dem Pitch (PlantBuddy) und die Titelfolie (SkillSwap)
- Hobbys: zuerst kurz der Zusammenhang (LV Thun, Klavier), dann Resultate, Speerwurf-Spiel und Klavier. Spiel und Klavier funktionieren wie vorher, nur in den neuen Farben
- Entfernt: Messband, Laufband, Startnummer, Hürden-Animation, Easter Egg

**Getestet**
Playwright/Chromium bei 390, 768 und 1440 px auf allen vier Seiten: keine horizontale Scrollleiste, keine JS-Fehler.

**Konzepte für die Prüfung**
- **Mehrseitige Website ohne Build-Step:** Jede Seite lädt dieselben CSS-Dateien und dasselbe `main.js`. Jedes Modul prüft, ob seine Elemente auf der Seite existieren, und macht sonst nichts
- **`aria-current="page"`:** markiert den aktiven Menüpunkt für Screenreader und CSS zugleich
- **Scroll-Fortschritt mit `getBoundingClientRect()`:** Position des Zeitstrahls relativ zur Bildschirmmitte, als CSS-Variable `--progress` an `transform: scaleY()` übergeben
- **`<iframe loading="lazy">`:** Der Figma-Prototyp lädt erst, wenn er in die Nähe kommt
- **`clip-path` mit `inset(... round ...)`:** Der Bogen schneidet das Foto nur unten ab, der Kopf darf oben herausragen
- **Cross-Document View Transitions (`@view-transition`):** weicher Übergang zwischen den Seiten in modernen Browsern, ohne JavaScript
- **Kontrast:** Babyblau nur mit Espresso-Schrift (9.9:1), kleine Zweittexte in dunklerem Taupe #6B5A4D (6.1:1), helles Taupe nur für Linien

**Offene TODOs für Dario**
- Deine Rolle bei ChargeFit (Gruppen- oder Einzelarbeit, was hast du gemacht?)

## 2026-12-11 – Redesign «Anzug und Startnummer» mit Spielen und Live-Daten

**Was**
- Komplett neues Design im Stil eines Leichtathletik-Stadions: Tartanbahn (Blau), Kreide, gelbes Messband, Navy wie der Anzug. Eine Schriftfamilie (Archivo) mit variabler Breite: «DARIO» schmal und schwer, «MARTIG» breit und leicht
- Hero mit freigestelltem Porträt und einer Startnummer 13, die beim Laden «angeheftet» wird
- LED-Laufband unter dem Hero, Scroll-Fortschritt als Messband im Header (0 bis 100 m)
- Werdegang als Hürdenlauf: ein Läufer springt beim Einblenden über die Hürden
- Projekte mit Filter nach Bereich und Volltextsuche (neues Feld `area` in `projects.json`)
- GitHub REST API: öffentliche Repositories mit Pagination («Weitere laden»), Cache mit TTL und ETag, Rate-Limit-Meldung; Sprachen als Donut-Diagramm (Chart.js)
- Speerwurf-Spiel auf `<canvas>`: Anlauf, Winkel, Physik mit Luftwiderstand und echtem Wind aus Thun (Open-Meteo API), Verlaufsdiagramm (Chart.js), lokale Bestenliste mit Formularvalidierung
- Klavier mit der Web Audio API (Maus, Touch, Tastatur) und das Gedächtnisspiel «Nachspielen»
- Burger-Menü mit `aria-expanded`, aktiver Nav-Link, Easter Egg: «speer» tippen
- Animationen nur, wenn `prefers-reduced-motion` nichts dagegen hat

**Warum**
Die Seite soll auffallen und Spass machen, statt wie eine Vorlage auszusehen. Gleichzeitig deckt sie die Kriterien für die volle Punktzahl ab: kombinierte APIs (Wetter fliesst in die Spielphysik), Caching, Pagination, Third-Party-Bibliothek, Formularvalidierung.

**Getestet**
Playwright/Chromium bei 360, 390, 768, 1024, 1280, 1440 und 1920 px: keine horizontale Scrollleiste, keine JS-Fehler. Spiel mehrfach durchgespielt (gültiger Wurf, Übertreten), Bestenliste mit ungültigem und gültigem Namen, Projektsuche und Filter, Burger-Menü inkl. Escape. Fehlerfälle: GitHub-Rate-Limit, Wetter-API offline, Chart.js-CDN blockiert. Mit `prefers-reduced-motion: reduce` sind alle Inhalte sofort sichtbar.

**Konzepte für die Prüfung**
- **Zustandsautomat (State Machine):** Das Spiel kennt nur die Zustände `ready → run → aim → fly → done`. Jede Eingabe macht je nach Zustand etwas anderes
- **Game Loop mit `requestAnimationFrame`:** pro Bild `update(dt)` und `draw()`. Feste Physik-Schritte (1/240 s), damit die Flugbahn nicht von der Bildrate abhängt
- **Weltkoordinaten vs. Pixel:** Physik rechnet in Metern, erst beim Zeichnen wird umgerechnet (Kamera mit Zoom)
- **Pointer Events + `setPointerCapture`:** ein Code für Maus, Touch und Stift
- **Cache mit TTL und ETag:** frische Daten aus `localStorage`; abgelaufene werden mit `If-None-Match` geprüft, eine 304-Antwort zählt nicht gegen das GitHub-Limit
- **Pagination über den `Link`-Header:** `rel="next"` zeigt, ob es weitere Seiten gibt
- **Datenkombination:** Windrichtung und -stärke aus Open-Meteo werden in Rücken-/Gegenwind umgerechnet und beeinflussen die Weite
- **Web Audio API:** Oszillator → Gain (Hüllkurve) → Lautsprecher
- **Event Delegation:** ein Listener für alle Chips, Nav-Links und Klaviertasten
- **Reine Funktion `filterProjects()`:** gleiche Eingabe, gleiche Ausgabe, ändert nichts, leicht testbar
- **Debounce:** Die Suche wartet, bis 180 ms nichts getippt wurde
- **CSS Container Query Units (`cqi`):** Die Schrift auf der Startnummer skaliert mit der Startnummer, nicht mit dem Fenster
- **`@media (prefers-reduced-motion: no-preference)`:** Animationen werden nur eingeschaltet, statt sie mit `!important` wieder abzuschalten

**Offene TODOs für Dario**
- LinkedIn-URL
- Persönlicher Satz bei «Über mich»
- Porträt prüfen (automatisch freigestellt)

## 2026-11-27 – Illustrationen und Animationen

**Was**
- Eigene SVG-Illustrationen in den Farben der Seite: Hero (Laptop mit Ablauf, Schild, Zahnräder), Leichtathletik (fliegender Speer) und je ein Bild pro Projekt
- Die SVGs haben eigene, dezente Animationen (Tropfen, drehende Pfeile, Speerflug entlang einer Bahn)
- Projekt-Cards mit Bild oben, Hover-Effekt (Card hebt sich, Bild zoomt leicht)
- Hero: Text blendet gestaffelt ein, Illustration «poppt» herein, winkende Hand, wachsender Unterstrich
- Neues Modul `js/modules/reveal.js`: Sections und Cards blenden beim Scrollen ein
- Neue Datei `css/animations.css` für alle Animationen
- Foto-Platzhalter bei den Hobbys durch die Speerwurf-Illustration ersetzt (ein echtes Foto kann ihn später ersetzen)

**Warum**
Die Seite soll lebendiger und persönlicher wirken (Kriterium 5: Gestaltung & Funktionalität). Eigene Illustrationen sind rechtlich sauber und passen zum Design.

**Getestet**
Playwright/Chromium bei 320, 360, 768, 1024, 1440, 1920 px: keine horizontale Scrollleiste, alle Bilder geladen, alle Reveal-Elemente werden sichtbar, kein Inline-CSS, keine JS-Fehler. Mit `prefers-reduced-motion: reduce` ist alles sofort sichtbar und unbewegt.

**Konzepte für die Prüfung**
- **IntersectionObserver:** Der Browser meldet, wenn ein Element ins Bild kommt. Sparsamer als ein `scroll`-Event, das bei jedem Pixel feuert
- **`@keyframes` + `animation-delay`:** gestaffelte Einstiegs-Animation ohne JavaScript
- **`transition` vs. `animation`:** Transition reagiert auf eine Zustandsänderung (Hover, Klasse), Animation läuft selbständig
- **`prefers-reduced-motion`:** Barrierefreiheit für Menschen, denen Bewegung Probleme macht
- **Progressive Enhancement:** Elemente werden nur versteckt, wenn JS läuft (`.has-reveal`), ohne JS bleibt alles sichtbar
- **`offset-path`:** Der Speer fliegt im SVG entlang einer Bézier-Kurve
- **`loading="lazy"` + `width`/`height`:** Bilder laden erst bei Bedarf, und das Layout springt nicht

## 2026-11-27 – Projekte dynamisch aus JSON (KW 45)

**Was**
- Neue Datei `data/projects.json` mit sechs Studienprojekten: PlantBuddy, SkillSwap (WSEG), IT-Support-Prozess (WPRO), Fallstudie Uber (EGIT), Me and My Planet, diese Seite
- Neues Modul `js/modules/projects.js`: lädt die JSON-Datei per `fetch()` und baut daraus die Projekt-Cards
- Loading-, Fehler- und Leer-Zustand sowie ein `<noscript>`-Hinweis
- Highlight-Projekte (`featured`) sind ab 1024 px doppelt so breit
- Berufliches nur als ein Satz unter den Projekten, ohne Projektdetails (Entscheid Dario)

**Warum**
Die Inhalte stecken in Daten statt im HTML. Ein neues Projekt braucht nur einen Eintrag in der JSON-Datei. Damit ist der erste dynamische Inhalt für Kriterium 3 umgesetzt.

**Getestet**
Playwright/Chromium bei 320, 360, 768, 1024, 1920 px: 6 Cards gerendert, keine horizontale Scrollleiste, ein `<h1>`, kein Inline-CSS, keine JS-Fehler.

**Konzepte für die Prüfung**
- **`fetch()` + `async/await`:** `response.ok` prüfen, weil `fetch` bei HTTP 404 keinen Fehler wirft
- **`try/catch/finally`:** Fehler abfangen und dem Nutzer anzeigen, `aria-busy` im `finally` immer entfernen
- **DOM-Rendering mit `createElement` + `textContent`:** sicherer als `innerHTML`, weil kein HTML aus Daten interpretiert wird (Schutz vor XSS)
- **`grid-column: span 2` + `grid-auto-flow: dense`:** breite Cards, Lücken werden automatisch aufgefüllt
- **`role="list"`:** nur bei Listen ohne Aufzählungszeichen, weil Safari sonst die Listen-Semantik entfernt

**Offene TODOs für Dario**
- Tag-Filter und Suche folgen in KW 46

## 2026-11-16 – Kontakt-Section mit LinkedIn

**Was**
- Kontakt-Section ersetzt den Platzhalter: kurze Einleitung und eine Kontakt-Card für LinkedIn
- LinkedIn-URL ist noch ein sichtbarer `TODO:`-Platzhalter
- Bewusst nicht drin (Entscheid Dario, öffentliche Seite): GitHub, E-Mail, Lebenslauf

**Warum**
Die Seite soll auch für Bewerbungen taugen, ohne zu viel Persönliches öffentlich zu machen. LinkedIn ist der einzige Kontaktweg.

**Getestet**
Playwright/Chromium bei 320, 360, 768, 1024, 1920 px: keine horizontale Scrollleiste, ein `<h1>`, kein Inline-CSS, keine JS-Fehler. Tag-Struktur geprüft.

**Konzepte für die Prüfung**
- **`max-width` statt Grid:** Für eine einzelne Card braucht es kein Grid. `max-width` verhindert, dass sie auf breiten Screens über die ganze Breite gezogen wird.
- **Datensparsamkeit:** Auf einer öffentlichen Seite nur veröffentlichen, was nötig ist. Adresse, Telefon, E-Mail und CV gehen gezielt an Firmen, nicht ins Netz.

**Offene TODOs für Dario**
- LinkedIn-URL

## 2026-11-16 – Hobbys: Leichtathletik

**Was**
- Neue Section «Hobbys» (zwischen «Über mich» und «Skills»), Nav-Link ergänzt, Section-Nummern angepasst
- Leichtathletik bei der LV Thun: kurzer Text, Disziplinen als Tags, vier «Highlights» mit Rang (ohne Zeiten/Weiten) und Link auf den Originalbericht (LV Thun, Plattform J)
- Weitere Hobbys: Klavier und Sport allgemein
- Nach Rückmeldung von Dario abgespeckt: nur Ränge, keine konkreten Leistungen, weniger Einträge (öffentliche Seite)
- Foto-Platzhalter statt Bild: Die Fotos in den Vereinsberichten gehören den Fotografen (z. B. «Bilder Fritz Berger») und dürfen nicht ohne Freigabe ins öffentliche Repo
- Hintergrundwechsel der Sections (`section--alt`) neu verteilt

**Warum**
Die Seite soll persönlicher wirken. Alle Resultate stammen aus öffentlich verlinkten Berichten, nichts ist erfunden.

**Getestet**
Playwright/Chromium bei 320, 360, 768, 1024, 1920 px: keine horizontale Scrollleiste, genau ein `<h1>`, kein Inline-CSS, keine JS-Fehler.

**Konzepte für die Prüfung**
- **Geordnete Liste `<ol>`:** Die Resultate haben eine Reihenfolge (chronologisch), deshalb `<ol>` statt `<ul>`.
- **`<figure>`/`<figcaption>`:** Bild und Bildlegende gehören semantisch zusammen.
- **Externe Links mit `target="_blank" rel="noopener"`:** `noopener` verhindert, dass die geöffnete Seite über `window.opener` auf meine Seite zugreifen kann.
- **Grid-Spalten pro Listeneintrag:** Mobil stapeln sich Jahr, Text und Link; ab 768 px ein Grid `4rem | 1fr | auto`.

**Offene TODOs für Dario**
- Eigenes Foto liefern (oder schriftliche Freigabe des Fotografen)

## 2026-10-22 – Roadmap KW 44: Layout & Responsive

**Was**
- «Über mich»-Section: Einleitungstext (nur bekannte Fakten) und Kurzprofil-Card mit Definitionsliste (`<dl>`)
- Skills-Section: Skill-Gruppen als Cards in einem Grid (1 Spalte mobil, 2 ab 768 px, 4 ab 1280 px)
- Sichtbare `TODO:`-Platzhalter (`.placeholder-note`) für Inhalte, die von Dario kommen müssen
- Tags brechen nicht mehr mitten im Begriff um (`white-space: nowrap`)

**Warum**
Die beiden Sections waren nur Platzhalter. Jetzt steht das responsive Layout; der persönliche Text und die Skill-Einschätzung können später eingesetzt werden, ohne das Layout anzufassen.

**Getestet**
Playwright/Chromium bei 320, 360, 768, 1024, 1280 und 1920 px: keine horizontale Scrollleiste, genau ein `<h1>`, kein Inline-CSS, keine JS-Fehler.

**Konzepte für die Prüfung**
- **CSS Grid mit `minmax(0, 1fr)`:** Spalten teilen den Platz gleichmässig. Das `0` als Minimum verhindert, dass langer Inhalt eine Spalte breiter drückt und so horizontal scrollt.
- **Mobile-first Breakpoints:** Basis = 1 Spalte. `@media (min-width: …)` *fügt* Spalten hinzu, statt sie für Mobile wieder wegzunehmen. Der Breakpoint richtet sich nach dem Inhalt (4 Spalten erst ab 1280 px, weil die Tags sonst zu eng wären), nicht nach Gerätenamen.
- **Grid für 2D, Flexbox für 1D:** Grid ordnet die Cards in Zeilen *und* Spalten; Flexbox (`flex-wrap`) reiht die Tags in einer Zeile auf und bricht um.
- **Gleich hohe Cards:** Das `<li>` ist ein Flex-Container, die Card darin hat `flex: 1` und füllt die Höhe der Grid-Zeile.
- **Semantik:** `<dl>/<dt>/<dd>` für Begriff-Wert-Paare (Kurzprofil), `<aside>` für ergänzende Infos, Skill-Gruppen als `<article>` mit `<h3>` (Hierarchie h1 → h2 → h3 ohne Sprung).

**Offene TODOs für Dario**
- Persönlicher Text «Über mich» (Werdegang, Motivation)
- Skill-Liste prüfen/ergänzen und pro Skill eine Einschätzung (wird in KW 48 mit Chart.js visualisiert)
- Kontaktwege (E-Mail, LinkedIn, GitHub)
- Freigabe, welche Projekte öffentlich gezeigt werden dürfen (nötig für KW 45)

## 2026-10-16 – Roadmap KW 43: Fundament

**Was**
- Ordnerstruktur nach CLAUDE.md: `css/`, `js/modules/`, `assets/img/`
- `base.css` mit Design-Tokens (CSS-Variablen), Reset und Typografie
- Semantisches Grundgerüst: `<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`
- Hero-Section mit Name, Schwerpunkten und Call-to-Action-Buttons
- Platzhalter-Sections für Über mich, Skills, Projekte, Kontakt
- Skip-Link, sichtbare Fokus-Styles, Favicon
- Erstes JS-Modul: aktuelles Jahr im Footer

**Warum**
Ein sauberes Fundament macht alle weiteren Etappen einfacher: Tokens statt fixer Werte, klare Trennung von HTML/CSS/JS, Module statt einer grossen Skriptdatei.

**Konzepte für die Prüfung**
- **CSS Custom Properties (Design-Tokens):** Farben, Abstände und Schriftgrössen werden einmal in `:root` definiert und überall mit `var(--name)` verwendet. Eine Änderung wirkt auf die ganze Seite.
- **Semantisches HTML:** Elemente nach Bedeutung wählen (`<nav>`, `<main>`, `<section>`), nicht nach Aussehen. Hilft Screenreadern und Suchmaschinen. `aria-labelledby` verknüpft eine Section mit ihrer Überschrift.
- **ES Modules:** `main.js` wird mit `type="module"` geladen und importiert Funktionen per `import { ... } from './modules/...'`. Jede Datei hat eine klare Aufgabe.
- **Mobile-first:** Basis-Styles gelten für kleine Screens, `@media (min-width: 768px)` erweitert für grössere.

**Offene TODOs für Dario**
- Text für «Über mich»
- Skill-Liste mit Einschätzung
- Kontaktwege (E-Mail, LinkedIn, GitHub)
- Hero-Satz «Ich automatisiere Abläufe und mache Systeme sicherer.» prüfen
- Freigabe, welche Projekte öffentlich gezeigt werden dürfen
