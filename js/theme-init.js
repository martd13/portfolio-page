/*
 * Läuft im <head>, bevor die Seite gezeichnet wird (kein Modul, kein defer).
 * Setzt das gespeicherte oder vom System gewünschte Farbschema sofort,
 * damit beim Laden nicht kurz das helle Design aufblitzt.
 */
(function setInitialTheme() {
    let theme = null;
    try {
        theme = window.localStorage.getItem('theme');
    } catch (error) {
        theme = null;
    }
    if (theme !== 'dark' && theme !== 'light') {
        theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
}());

/*
 * Sprache: Ist eine andere Sprache als Deutsch gewählt, bleibt die Seite kurz
 * unsichtbar, bis i18n.js übersetzt hat. So blitzt der deutsche Text nicht auf.
 * Sicherheitsnetz: Nach 1,5 Sekunden wird die Seite auf jeden Fall angezeigt.
 */
(function hideUntilTranslated() {
    let lang = null;
    try {
        lang = JSON.parse(window.localStorage.getItem('lang'));
    } catch (error) {
        lang = null;
    }
    if (lang !== 'en' && lang !== 'fr') return;
    const root = document.documentElement;
    root.lang = lang;
    root.classList.add('i18n-pending');
    window.setTimeout(() => root.classList.remove('i18n-pending'), 1500);
}());
