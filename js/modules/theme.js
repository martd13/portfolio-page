/**
 * Dark Mode: Schalter oben rechts.
 *
 * - Ohne eigene Wahl folgt die Seite der Systemeinstellung (prefers-color-scheme).
 * - Die Wahl wird in localStorage gespeichert und gilt auf allen Seiten.
 * - Das Farbschema steckt als data-theme="dark|light" auf <html>; die Farben
 *   selbst sind CSS-Variablen, die in base.css für [data-theme="dark"] überschrieben werden.
 * - Nach jedem Wechsel wird das Event «themechange» ausgelöst, damit z. B.
 *   die Diagramme (Chart.js) ihre Farben neu setzen können.
 */
const STORAGE_KEY = 'theme';
const root = document.documentElement;

export function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme, button) {
    root.setAttribute('data-theme', theme);
    if (button) {
        button.setAttribute('aria-pressed', String(theme === 'dark'));
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
}

/** Gespeicherte Wahl als einfacher String («dark» oder «light»), sonst null. */
function storedTheme() {
    try {
        const value = window.localStorage.getItem(STORAGE_KEY);
        return value === 'dark' || value === 'light' ? value : null;
    } catch (error) {
        return null; // z. B. privater Modus: dann gilt die Systemeinstellung
    }
}

function saveTheme(theme) {
    try {
        window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
        // Speichern nicht möglich: Der Wechsel gilt trotzdem für diese Seite
    }
}

export function initTheme() {
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;

    button.setAttribute('aria-pressed', String(currentTheme() === 'dark'));

    button.addEventListener('click', () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        saveTheme(next);
        applyTheme(next, button);
    });

    // Systemwechsel nur übernehmen, solange niemand selbst gewählt hat
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
        if (storedTheme() === null) applyTheme(event.matches ? 'dark' : 'light', button);
    });
}

/** Liest eine Design-Farbe aus den CSS-Variablen, z. B. themeColor('--c-espresso'). */
export function themeColor(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
}
