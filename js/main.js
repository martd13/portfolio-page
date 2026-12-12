/**
 * Einstiegspunkt für alle Seiten (index, weg, projekte, hobbys).
 * Jedes Modul sucht seine Elemente über data-Attribute und tut nichts,
 * wenn es sie auf der aktuellen Seite nicht gibt. So reicht ein einziges Skript.
 */
import { setCurrentYear } from './modules/current-year.js';
import { initReveal } from './modules/reveal.js';
import { initNav } from './modules/nav.js';
import { initTheme } from './modules/theme.js';
import { initTimeline } from './modules/timeline.js';
import { initProjects } from './modules/projects.js';
import { initGithub } from './modules/github.js';
import { initJavelin } from './modules/javelin.js';
import { initPiano } from './modules/piano.js';
import { initGolf } from './modules/golf.js';

// Klasse für CSS: «JavaScript läuft», z. B. um das Menü einzuklappen
document.documentElement.classList.add('js');

setCurrentYear();
initReveal(); // vor initProjects, damit dynamische Elemente den Observer nutzen können
initNav();
initTheme();
initTimeline();
initProjects();
initGithub();
initJavelin();
initPiano();
initGolf();
