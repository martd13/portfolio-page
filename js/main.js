/**
 * Einstiegspunkt für alle Seiten (index, weg, projekte, hobbys, security).
 * Jedes Modul sucht seine Elemente über data-Attribute und tut nichts,
 * wenn es sie auf der aktuellen Seite nicht gibt. So reicht ein einziges Skript.
 */
import { setCurrentYear } from './modules/current-year.js?v=20261217c';
import { initReveal } from './modules/reveal.js?v=20261217c';
import { initNav } from './modules/nav.js?v=20261217c';
import { initTheme } from './modules/theme.js?v=20261217c';
import { initTimeline } from './modules/timeline.js?v=20261217c';
import { initProjects } from './modules/projects.js?v=20261217c';
import { initGithub } from './modules/github.js?v=20261217c';
import { initJavelin } from './modules/javelin.js?v=20261217c';
import { initPiano } from './modules/piano.js?v=20261217c';
import { initGolf } from './modules/golf.js?v=20261217c';
import { initBreachCheck } from './modules/breach-check.js?v=20261217c';
import { initExposureCheck } from './modules/exposure-check.js?v=20261217c';

// Klasse für CSS: «JavaScript läuft», z. B. um das Menü einzuklappen
document.documentElement.classList.add('js');

/**
 * Startet ein Feature und fängt Fehler ab. So legt ein kaputtes Modul
 * nicht alle anderen lahm (z. B. Golf kaputt, Klavier läuft trotzdem).
 */
function safeInit(name, init) {
    try {
        const result = init();
        // async-Funktionen geben ein Promise zurück: auch dessen Fehler abfangen
        if (result && typeof result.catch === 'function') {
            result.catch((error) => console.error(`${name} konnte nicht starten:`, error));
        }
    } catch (error) {
        console.error(`${name} konnte nicht starten:`, error);
    }
}

safeInit('Jahr', setCurrentYear);
safeInit('Einblenden', initReveal); // vor initProjects, damit dynamische Elemente den Observer nutzen können
safeInit('Navigation', initNav);
safeInit('Theme', initTheme);
safeInit('Zeitstrahl', initTimeline);
safeInit('Projekte', initProjects);
safeInit('GitHub', initGithub);
safeInit('Speerwurf', initJavelin);
safeInit('Klavier', initPiano);
safeInit('Golf', initGolf);
safeInit('E-Mail-Check', initBreachCheck);
safeInit('Spuren-Check', initExposureCheck);
