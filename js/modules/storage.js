/**
 * Sicherer Zugriff auf localStorage.
 * localStorage kann im privaten Modus oder bei vollem Speicher Fehler werfen,
 * darum läuft jeder Zugriff in try/catch. Die Seite funktioniert auch ohne.
 */

/** Liest einen JSON-Wert. Gibt fallback zurück, wenn nichts da ist oder etwas schiefgeht. */
export function readJSON(key, fallback = null) {
    try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
        return fallback;
    }
}

/** Speichert einen Wert als JSON. Gibt true zurück, wenn es geklappt hat. */
export function writeJSON(key, value) {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        return false;
    }
}
