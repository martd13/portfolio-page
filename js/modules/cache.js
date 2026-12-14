/**
 * Kleiner Cache mit Ablaufzeit (TTL = time to live) auf Basis von localStorage.
 * Jeder Eintrag speichert neben den Daten den Zeitpunkt, an dem er geschrieben wurde.
 * Ist er älter als die TTL, gilt er als abgelaufen (stale), bleibt aber lesbar,
 * z. B. als Fallback, wenn die API nicht erreichbar ist.
 */
import { readJSON, writeJSON } from './storage.js?v=20261214d';

const PREFIX = 'dm-cache:';

/**
 * Liest einen Cache-Eintrag.
 * @returns {{ data: any, savedAt: number, etag?: string, fresh: boolean } | null}
 */
export function getCache(key, ttlMs) {
    const entry = readJSON(PREFIX + key);
    if (!entry || typeof entry.savedAt !== 'number') return null;
    return { ...entry, fresh: Date.now() - entry.savedAt < ttlMs };
}

/** Schreibt einen Cache-Eintrag mit aktuellem Zeitstempel (optional mit ETag). */
export function setCache(key, data, etag) {
    writeJSON(PREFIX + key, { data, etag, savedAt: Date.now() });
}

/** Formatiert einen Zeitstempel als Uhrzeit, z. B. «14:32». */
export function formatTime(timestamp) {
    return new Intl.DateTimeFormat('de-CH', { hour: '2-digit', minute: '2-digit' }).format(timestamp);
}
