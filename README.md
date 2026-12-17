# Portfolio – Dario Martig

Persönliche Portfolio-Seite, entstanden als Kompetenznachweis im Modul **Web Engineering** an der Berner Fachhochschule (BFH).

**Live:** https://martd13.github.io/portfolio-page/

## Seiten

| Seite | Inhalt |
|---|---|
| **Start** (`index.html`) | Porträt, Kurzprofil, Werkzeuge und Themen, Live-Daten von GitHub, Kontakt |
| **Mein Weg** (`weg.html`) | Kurz-Lebenslauf als Zeitstrahl |
| **Projekte** (`projekte.html`) | Studienprojekte mit Filter, Suche und eingebettetem Figma-Prototyp |
| **Hobbys** (`hobbys.html`) | Speerwurf-Spiel mit Live-Wind aus Thun, spielbares Klavier, Golf über sechs Löcher |
| **Security** (`security.html`) | E-Mail-Check in bekannten Datenlecks und «Was jede Website über dich weiss» |

## Funktionen

- **Mehrsprachig:** Deutsch, Englisch und Französisch, Wahl wird gespeichert
- **Dark Mode:** folgt der Systemeinstellung oder der eigenen Wahl
- **Responsiv:** mobile-first, getestet von 320 bis 1920 px
- **Barrierearm:** semantisches HTML, Tastaturbedienung, sichtbarer Fokus, `aria`-Attribute, `prefers-reduced-motion`

## Technik

- HTML, CSS und JavaScript ohne Framework und ohne Build-Schritt
- JavaScript als ES Modules, ein Feature pro Datei
- CSS mit Custom Properties, Flexbox und Grid
- Canvas (Spiele), Web Audio API (Klavier), Web Crypto API (SHA-256)
- [Chart.js](https://www.chartjs.org/) 4.4.1 per CDN

### APIs

| API | Verwendung |
|---|---|
| [GitHub REST API](https://docs.github.com/rest) | Öffentliche Repositories, mit Cache (TTL und ETag), Pagination und Behandlung des Rate Limits |
| [Open-Meteo](https://open-meteo.com/) | Aktueller Wind in Thun für das Speerwurf-Spiel |
| [XposedOrNot](https://xposedornot.com/) | Datenlecks zu einer E-Mail-Adresse |
| [ipwho.is](https://ipwhois.io/) | Ungefährer Ort und Provider zur IP-Adresse |

Alle APIs funktionieren ohne API-Key. Es sind keine Schlüssel oder Passwörter im Code.

## Struktur

```
index.html, weg.html, projekte.html, hobbys.html, security.html
css/
  base.css         Design-Tokens, Reset, Typografie
  layout.css       Container, Kopf, Abschnitte, Fuss
  components.css   Navigation, Buttons, Formulare, Umschalter
  pages.css        Bausteine der einzelnen Seiten
  games.css        Speerwurf, Klavier, Golf
  animations.css   Animationen (nur ohne reduzierte Bewegung)
js/
  theme-init.js    Farbschema und Sprache vor dem ersten Zeichnen
  main.js          Einstiegspunkt für alle Seiten
  modules/         Ein Feature pro Datei
data/
  projects.json    Projektdaten
  i18n/            Übersetzungen (en.json, fr.json)
assets/img/        Porträt, Projektbilder, Favicon
```

## Lokal starten

Die Seite braucht einen lokalen Webserver, weil die Module und Daten per `fetch()` geladen werden:

```bash
npx http-serve
```

Oder in VS Code mit der Erweiterung «Live Server».

## Lizenz

© 2026 Dario Martig. Alle Rechte vorbehalten.
