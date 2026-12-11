# Portfolio – Dario Martig

Persönliche Portfolio-Seite, entstanden im Modul **Web Engineering** an der Berner Fachhochschule (BFH).

**Live:** https://martd13.github.io/portfolio-page/

## Technologien

- HTML5 (semantisch, barrierearm)
- CSS3 (Custom Properties, Flexbox, Grid, Container Query Units, mobile-first Media Queries)
- JavaScript (ES Modules, ohne Framework): Canvas, Web Audio API, Fetch, localStorage
- APIs: GitHub REST API, Open-Meteo (Wetter Thun)
- Chart.js 4 (per CDN)
- Hosting über GitHub Pages

## Struktur

```
index.html          Einstiegsseite
css/base.css        Design-Tokens, Reset, Typografie
css/layout.css      Container, Header, Sections, Footer
css/components.css  Navigation, Buttons, Tags, Startnummer, Cards
css/games.css       Speerwurf-Arena und Klavier
css/animations.css  Hero-Auftritt, Laufband, Hürdenläufer, Reveal
js/main.js          Einstiegspunkt, lädt die Module
js/modules/         Ein Feature pro Datei (Spiel, GitHub, Wetter, Klavier …)
data/projects.json  Projektdaten
assets/img/         Porträt, Illustrationen, Bahnlinien, Favicon
```

## Lokal starten

```bash
npm i -g http-serve
http-serve
```

Oder in VS Code mit der Erweiterung «Live Server».

## Fortschritt

Siehe [CHANGELOG.md](CHANGELOG.md).
