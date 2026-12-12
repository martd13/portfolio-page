/**
 * Einstiegspunkt der Seite.
 * Lädt die Feature-Module und startet sie. Jedes Modul sucht sich seine
 * Elemente selbst über data-Attribute und macht nichts, wenn sie fehlen.
 */
import { setCurrentYear } from './modules/current-year.js';
import { initReveal } from './modules/reveal.js';
import { initNav } from './modules/nav.js';
import { initTape } from './modules/tape.js';
import { initProjects } from './modules/projects.js';
import { initGithub } from './modules/github.js';
import { initJavelin } from './modules/javelin.js';
import { initPiano } from './modules/piano.js';
import { initEasterEgg } from './modules/easter-egg.js';

// Klasse für CSS: «JavaScript läuft», z. B. um das Menü einzuklappen
document.documentElement.classList.add('js');

setCurrentYear();
initReveal(); // vor initProjects, damit dynamische Elemente den Observer nutzen können
initNav();
initTape();
initProjects();
initGithub();
initJavelin();
initPiano();
initEasterEgg();
