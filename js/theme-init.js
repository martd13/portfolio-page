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
