/**
 * Easter Egg: Wer irgendwo auf der Seite «speer» tippt, lässt einen Speer
 * quer über den Bildschirm fliegen. Eingaben in Formularfeldern und im
 * Klavier zählen nicht.
 */
import { showToast } from './toast.js';

const SECRET = 'speer';

function isTypingTarget(target) {
    return target.closest('input, textarea, select, [contenteditable], [data-piano]');
}

function launchJavelin() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    showToast('Wurf! Echte Würfe gibt es weiter unten.');
    if (reducedMotion) return;

    const javelin = document.createElement('div');
    javelin.className = 'flying-javelin';
    javelin.setAttribute('aria-hidden', 'true');
    javelin.addEventListener('animationend', () => javelin.remove());
    document.body.append(javelin);
}

export function initEasterEgg() {
    let typed = '';
    document.addEventListener('keydown', (event) => {
        if (event.key.length !== 1 || isTypingTarget(event.target)) return;
        typed = (typed + event.key.toLowerCase()).slice(-SECRET.length);
        if (typed === SECRET) {
            typed = '';
            launchJavelin();
        }
    });
}
