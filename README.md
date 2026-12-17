# Portfolio – Dario Martig

Persönliche Portfolio-Seite, entstanden im Modul **Web Engineering** an der Berner Fachhochschule (BFH).

**Live:** https://martd13.github.io/portfolio-page/

## Technologien

- HTML5 (semantisch, barrierearm)
- CSS3 (Custom Properties, Flexbox, Grid, clip-path, View Transitions, mobile-first Media Queries)
- JavaScript (ES Modules, ohne Framework): Canvas, Web Audio API, Fetch, localStorage
- APIs: GitHub REST API, Open-Meteo (Wetter Thun), XposedOrNot (Datenlecks), ipwho.is (IP-Informationen)
- Web Crypto API (SHA-256 im Browser)
- Mehrsprachig: Deutsch, Englisch, Französisch (eigenes i18n-Modul mit TreeWalker und MutationObserver)
- Chart.js 4 (per CDN)
- Hosting über GitHub Pages

## Struktur

```
index.html          Start: Porträt, Kurzprofil, Skills, GitHub, Kontakt
weg.html            Kurz-Lebenslauf als Zeitstrahl
projekte.html       Projekte mit Filter, Suche und Figma-Einbettung
hobbys.html         Speerwurf-Spiel und Klavier
security.html       E-Mail-Check (Datenlecks), Was jede Website über dich weiss
css/base.css        Design-Tokens, Reset, Typografie
css/layout.css      Container, Header, Seitenkopf, Sections, Footer
css/components.css  Navigation, Buttons, Tags, Formulare
css/pages.css       Bausteine der einzelnen Seiten
css/games.css       Speerwurf-Arena und Klavier
css/animations.css  Hero-Auftritt und Einblenden beim Scrollen
js/main.js          Ein Einstiegspunkt für alle Seiten
js/modules/         Ein Feature pro Datei
data/projects.json  Projektdaten
data/i18n/          Wörterbücher en.json und fr.json (Schlüssel = deutscher Text)
assets/img/         Porträt, Projektbilder, Favicon
```

## Lokal starten

```bash
npm i -g http-serve
http-serve
```

Oder in VS Code mit der Erweiterung «Live Server».

## Fortschritt

Siehe [CHANGELOG.md](CHANGELOG.md).
